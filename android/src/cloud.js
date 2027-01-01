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
const guest = () =>
  api && !api.paired() && localStorage.getItem("guestSharing") === "yes";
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
  const anonymous = guest();
  if (!sharing() && !anonymous) return;
  let photo;
  try {
    if (pictures()) {
      const shot = frame();
      if (shot) photo = crop(shot);
    }
  } catch {}
  return async (after) => {
    if (
      (anonymous ? !guest() : !sharing()) ||
      before.every((s, i) => s === after[i])
    )
      return;
    const include = !!photo && pictures();
    const err = await send(anonymous ? "guest" : "report", {
      kind,
      before,
      after,
      mode,
      version: "3.6.1",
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
  function render(ask = false, create = false) {
    const linked = api.paired();
    if (!linked) off();
    btn.innerHTML =
      "<summary>Account</summary>" +
      (linked
        ? "<h3>" +
          (ask ? "Share board corrections?" : "Telemetry") +
          '</h3><label>Share corrections<input type="checkbox" id="ksReports"></label><small>Send both layouts, tracking mode and app version to the developer and their agent for review.</small><label>Include board photos<input type="checkbox" id="ksPhotos"></label><small>Board crop only. Hands may appear. Deleted on review, otherwise expires in 7 days.</small><button class="wide" id="ksDone" ' +
          (ask ? "" : "hidden") +
          '>Not now</button><button id="ksSave" class="wide primary">Save replay online</button><button class="wide" id="ksVisit">Manage account</button><button class="wide" id="ksUnlink">Sign out</button>'
        : '<div class="ksAuth"><input id="ksName" aria-label="Username" placeholder="Username" autocomplete="username" maxlength="24" autocapitalize="off" spellcheck="false"><input id="ksPass" type="password" aria-label="Password" placeholder="Password' +
          (create ? " (12 or more characters)" : "") +
          '" maxlength="128" autocomplete="' +
          (create ? "new" : "current") +
          '-password">' +
          (create
            ? "<small>No password recovery. Save your password.</small>"
            : "") +
          '<button class="primary wide" id="ksLogin">' +
          (create ? "Create account" : "Sign in") +
          '</button><button class="wide" id="ksVisit"><svg width="22" height="22" fill="currentColor" aria-hidden="true" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>OpenAI</title><path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"/></svg> Continue with ChatGPT</button><button class="wide" id="ksCreate">' +
          (create ? "Use existing account" : "Create account") +
          '</button><small>One linked phone per account.</small><div class="row"><input id="ksCode" aria-label="Pairing code" placeholder="Site pairing code" maxlength="16" autocomplete="off"><button id="ksPair">Pair</button></div></div><label>Anonymous corrections<input type="checkbox" id="ksGuest"></label><small>Share layouts, mode and app version for review. No photos. Cleared daily after 7 days.</small>') +
      '<small id="ksInfo" role="status"></small>';
    const info = get("ksInfo");
    get("ksVisit").onclick = () => {
      api.visit();
      if (!linked)
        info.textContent = "Get a pairing code in Account, then paste it here.";
    };
    if (!linked) {
      const guestBox = get("ksGuest");
      guestBox.checked = guest();
      guestBox.onchange = () =>
        localStorage.setItem("guestSharing", guestBox.checked ? "yes" : "no");
      get("ksCreate").onclick = () => render(false, !create);
      async function connect(action, data) {
        const fields = btn.querySelectorAll("input,button");
        fields.forEach((x) => (x.disabled = true));
        info.textContent = "Connecting…";
        const err = await send(action, data);
        fields.forEach((x) => (x.disabled = false));
        if (err) {
          info.textContent = err;
          toast(err);
          return;
        }
        localStorage.removeItem("guestSharing");
        off();
        render(true);
        btn.scrollIntoView({ block: "nearest" });
        toast("Signed in");
      }
      get("ksLogin").onclick = () => {
        const name = get("ksName").value.trim(),
          password = get("ksPass").value;
        if (!/^[a-zA-Z0-9_]{3,24}$/.test(name))
          return toast(
            "Username needs 3 to 24 letters, numbers or underscores",
          );
        if (password.length < 12) return toast("Use at least 12 characters");
        get("ksPass").value = "";
        connect(create ? "native-register" : "native-login", {
          name,
          password,
        });
      };
      get("ksPair").onclick = () => {
        const code = get("ksCode").value.toUpperCase().replace(/[- ]/g, "");
        if (!/^[A-F0-9]{12}$/.test(code))
          return toast("Enter the 12-character code");
        connect("pair", { code });
      };
      return;
    }
    get("ksDone").onclick = () => render();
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
      get("ksDone").disabled = reports.disabled = photos.disabled = true;
      const err = await send("privacy", {
        reports: reports.checked,
        photos: photos.checked,
      });
      if (!err && api.paired()) {
        if (reports.checked) localStorage.setItem("shareReports", "yes");
        if (photos.checked) localStorage.setItem("sharePhotos", "yes");
      } else reports.checked = photos.checked = false;
      get("ksDone").textContent = sharing() ? "Done" : "Not now";
      get("ksDone").disabled = reports.disabled = false;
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
