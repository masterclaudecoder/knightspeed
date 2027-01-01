import { point } from "./grid";
import { Cloud, Smartphone } from "lucide";
const api = window.KnightCloud;
const get = (k) => document.getElementById(k);
const pending = new Map();
let next = 0;
window.ksReply = (id, error) => {
  const resolve = pending.get(id);
  pending.delete(id);
  resolve?.(error);
};
function send(action, data) {
  return new Promise((resolve) => {
    const n = ++next;
    pending.set(n, resolve);
    api.post(n, action, JSON.stringify(data));
  });
}
const sharing = () =>
  api?.paired() && localStorage.getItem("shareReports") === "yes";
const pictures = () =>
  sharing() && localStorage.getItem("sharePhotos") === "yes";
function off() {
  localStorage.removeItem("shareReports");
  localStorage.removeItem("sharePhotos");
}
// Render just the 64 squares in a8 to h1 order. No full frame, EXIF or video.
function crop({ map, photo }) {
  const w = photo.width,
    h = photo.height,
    side = 320;
  const src = new Uint32Array(
    photo.getContext("2d").getImageData(0, 0, w, h).data.buffer,
  );
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext("2d"),
    img = ctx.createImageData(side, side),
    dest = new Uint32Array(img.data.buffer);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const [u, v] = point(map, (x + 0.5) / 40, (y + 0.5) / 40);
      if (!(u >= 0 && v >= 0 && u < w && v < h)) return;
      dest[y * side + x] = src[Math.floor(v) * w + Math.floor(u)];
    }
  ctx.putImageData(img, 0, 0);
  const jpeg = canvas.toDataURL("image/jpeg", 0.76).split(",")[1];
  if (jpeg?.length < 87380) return jpeg;
}
export function capture(kind, before, frame, mode, toast) {
  if (!sharing()) return;
  let photo;
  try {
    if (pictures()) {
      const shot = frame();
      if (shot) photo = crop(shot);
    }
  } catch {}
  return async (after) => {
    if (!sharing() || before.every((s, i) => s === after[i])) return;
    const include = !!photo && pictures();
    const err = await send("report", {
      kind,
      before,
      after,
      mode,
      version: "3.2",
      consent: true,
      photoConsent: include,
      photo: include ? photo : undefined,
    });
    toast(
      err
        ? "Report not sent"
        : include
          ? "Correction and crop shared"
          : "Correction shared",
    );
  };
}
export function cloudPanel(icon, toast, game) {
  const btn = document.createElement("details");
  btn.id = "cloudPanel";
  btn.className = "fold";
  get("new").before(btn);
  if (!api) {
    btn.innerHTML =
      "<summary>" +
      icon(Cloud, 20) +
      "Telemetry & account</summary><small>Pair your phone in the Android app to share corrections. Sharing is off.</small>";
    return;
  }
  function render() {
    const linked = api.paired();
    if (!linked) off();
    btn.innerHTML =
      "<summary>" +
      icon(Cloud, 20) +
      'Telemetry & account<span id="sharingState">' +
      (sharing() ? "On" : "Off") +
      '</span></summary><button class="wide" id="ksVisit">' +
      icon(Smartphone, 19) +
      (linked ? "Manage account" : "Open site for pairing code") +
      "</button>" +
      (linked
        ? '<button id="ksSave" class="wide">Save replay online</button><small>Selected game only. Moves and time control.</small><label>Share corrections<input type="checkbox" id="ksReports"></label><small>Send board layouts before and after each camera correction, tracking mode and app version for review by the developer and their agent.</small><label>Include board photos<input type="checkbox" id="ksPhotos"></label><small>Board crop only. Hands may appear. Deleted on review, otherwise expires in 7 days. No video.</small><button class="wide" id="ksUnlink">Unpair phone</button>'
        : '<div class="row"><input id="ksCode" aria-label="Pairing code" placeholder="Pairing code" maxlength="16" autocomplete="off"><button id="ksPair">Pair</button></div><small>Pair to share corrections or save replays. Sharing is off by default.</small>') +
      '<small id="ksInfo" role="status"></small>';
    get("ksVisit").onclick = () => api.visit();
    const info = get("ksInfo");
    if (!linked) {
      get("ksPair").onclick = async (e) => {
        const code = get("ksCode").value.toUpperCase().replace(/[- ]/g, "");
        if (!/^[A-F0-9]{12}$/.test(code)) {
          info.textContent = "Enter the 12-character code";
          return;
        }
        const b = e.currentTarget;
        b.disabled = true;
        off();
        const err = await send("pair", { code });
        b.disabled = false;
        if (err) info.textContent = err;
        else {
          render();
          toast("Phone paired");
        }
      };
      return;
    }
    const save = get("ksSave"),
      reports = get("ksReports"),
      photos = get("ksPhotos");
    reports.checked = sharing();
    photos.checked = pictures();
    photos.disabled = !reports.checked;
    save.disabled = !game.rows.length;
    save.onclick = async () => {
      save.disabled = true;
      const err = await send("game", {
        fen: game.startFen || "",
        moves: game.rows.map((m) => m.lan),
        clock: game.minutes + " + " + game.inc,
        flag: game.times?.w === 0 ? "w" : game.times?.b === 0 ? "b" : "",
      });
      info.textContent = err || "Replay saved";
      save.disabled = false;
    };
    reports.onchange = photos.onchange = async () => {
      if (!reports.checked) photos.checked = false;
      off();
      reports.disabled = photos.disabled = true;
      const err = await send("privacy", {
        reports: reports.checked,
        photos: photos.checked,
      });
      if (!err && api.paired()) {
        if (reports.checked) localStorage.setItem("shareReports", "yes");
        if (photos.checked) localStorage.setItem("sharePhotos", "yes");
      } else reports.checked = photos.checked = false;
      get("sharingState").textContent = sharing() ? "On" : "Off";
      reports.disabled = false;
      photos.disabled = !reports.checked;
      info.textContent = err
        ? "Sharing off on this phone. " + err
        : "Preferences saved";
    };
    get("ksUnlink").onclick = async () => {
      off();
      const err = await send("unlink", {});
      render();
      toast(err ? "Unpaired locally. Remove phone on site." : "Phone unpaired");
    };
  }
  render();
}
