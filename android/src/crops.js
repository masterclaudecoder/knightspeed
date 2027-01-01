import { point } from "./grid";
import { predict, personalize } from "./classifier";
export const tools = [
  "wK",
  "wQ",
  "wR",
  "wB",
  "wN",
  "wP",
  "bK",
  "bQ",
  "bR",
  "bB",
  "bN",
  "bP",
];
const names = {
  P: "pawn",
  R: "rook",
  K: "king",
  Q: "queen",
  B: "bishop",
  N: "knight",
};
const get = (id) => document.getElementById(id);
export function ask(shot, i, label, title, accept, icons) {
  const { map, photo } = shot;
  const u = (i % 8) + 0.5,
    v = (i >> 3) + 0.5;
  const [x, y] = point(map, u, v),
    a = point(map, u + 1, v),
    b = point(map, u, v + 1);
  const pitch = Math.sqrt(
    Math.abs((a[0] - x) * (b[1] - y) - (a[1] - y) * (b[0] - x)),
  );
  const question = label
    ? "Is this a " +
      (label[0] === "w" ? "white " : "black ") +
      names[label[1]] +
      "?"
    : "Choose a piece";
  const root = get("cropCheck");
  root.hidden = false;
  root.innerHTML =
    '<canvas width="150" height="192"></canvas><div><b>' +
    title +
    question +
    '</b><div class="answers"><button id="yesCrop" aria-label="Yes">' +
    icons[0] +
    '</button><button id="noCrop" aria-label="Correct piece">' +
    icons[1] +
    '</button></div></div><div hidden id="correct"><div id="tools">' +
    tools
      .map(
        (p) =>
          '<button aria-label="' + p + '"><img src="' + p + '.png"></button>',
      )
      .join("") +
    '</div><button class="wide">Empty square</button></div>';
  const ctx = root.querySelector("canvas").getContext("2d");
  ctx.drawImage(
    photo,
    x - 0.73 * pitch,
    y - 1.36 * pitch,
    1.46 * pitch,
    1.87 * pitch,
    0,
    0,
    150,
    192,
  );
  ctx.strokeStyle = "#c1fa63";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(75, 140, 43, 33, 0, 0, Math.PI * 2);
  ctx.stroke();
  get("yesCrop").onclick = () => accept(label);
  get("noCrop").onclick = () => {
    root.querySelector(".answers").hidden = true;
    get("correct").hidden = false;
    root.querySelector("b").textContent = title + "Choose the piece";
  };
  if (!label) get("noCrop").onclick();
  get("correct")
    .querySelectorAll("button")
    .forEach((el, j) => (el.onclick = () => accept(tools[j] || "")));
}
export function closeup(modal, refs, save, icons) {
  const source = document.querySelector("#lens video");
  const w = source.videoWidth,
    h = source.videoHeight;
  if (!w || !h) return;
  modal(
    "Close-up",
    '<div id="near"><video muted autoplay playsinline></video><span></span></div><small>Center the base. Fit one square inside the guide.</small><input type="range" min="14" max="46" value="32" aria-label="Square size" id="pitch"><button class="primary" id="capture">Capture</button>',
  );
  const near = get("near"),
    video = near.querySelector("video");
  near.style.width = "min(100%, " + (45 * w) / h + "dvh)";
  video.srcObject = source.srcObject;
  let pitch;
  const resize = () => {
    pitch = (+get("pitch").value * Math.min(w, h)) / 100;
    near.querySelector("span").style.width = (pitch / w) * 100 + "%";
  };
  get("pitch").oninput = resize;
  resize();
  get("capture").onclick = () => {
    const photo = document.createElement("canvas");
    photo.width = w;
    photo.height = h;
    const ctx = photo.getContext("2d");
    ctx.drawImage(source, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;
    const gray = new Uint8Array(w * h);
    for (let j = 0; j < gray.length; j++)
      gray[j] = (data[4 * j] + 2 * data[4 * j + 1] + data[4 * j + 2]) >> 2;
    const map = [pitch, 0, (w - pitch) / 2, 0, pitch, (h - pitch) / 2, 0, 0];
    const p = personalize(predict(gray, w, h, map, 0), refs);
    modal(
      "Close-up",
      '<div id="cropCheck"></div><button class="wide" id="again">Retake</button>',
    );
    ask({ photo, map }, 0, p.piece, "", (label) => save(p, label), icons);
    get("again").onclick = () => closeup(modal, refs, save, icons);
  };
}
