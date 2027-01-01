// Fixed 12-frame contact sheet. No microphone, display capture or disk cache.
import { point } from "./grid";
const size = 192,
  period = 333,
  frames = [];
const canvas = (w, h) =>
  Object.assign(document.createElement("canvas"), { width: w, height: h });
export function boardCrop({ map, photo }, side = 320) {
  const w = photo.width,
    h = photo.height;
  if (!w || !h) return;
  const src = new Uint32Array(
    photo.getContext("2d").getImageData(0, 0, w, h).data.buffer,
  );
  const out = canvas(side, side),
    ctx = out.getContext("2d"),
    im = ctx.createImageData(side, side),
    dest = new Uint32Array(im.data.buffer);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const [u, v] = point(map, ((x + 0.5) * 8) / side, ((y + 0.5) * 8) / side);
      if (!(u >= 0 && v >= 0 && u < w && v < h)) return;
      dest[y * side + x] = src[Math.floor(v) * w + Math.floor(u)];
    }
  ctx.putImageData(im, 0, 0);
  return out;
}
export function clearMoments() {
  frames.length = 0;
}
document.addEventListener("visibilitychange", clearMoments);
function panel(ctx, info) {
  const { turn, last, status, white, black, grade, line, action } = info;
  ctx.fillStyle = "#262520";
  ctx.fillRect(0, 0, size, size);
  function text(t, y, color = "#faf9ef", font = 15) {
    ctx.font = "bold " + font + "px sans-serif";
    ctx.fillStyle = color;
    ctx.fillText(t || "", 10, y, size - 20);
  }
  text(turn + " to move", 22, "#b5df86");
  text("White  " + white + "     Black  " + black, 46, "#d4d2cb", 13);
  text(status, 77);
  text(last, 104, "#faf9ef", 19);
  text(grade, 127, "#d6bf8c");
  text(line, 150, "#d4d2cb", 13);
  text(action, 177, "#b5df86", 14);
}
export function recordMoment(media, view, state) {
  const now = performance.now();
  if (!media || frames.at(-1)?.media !== media) clearMoments();
  if (!media) return;
  const board = media !== "ui",
    ui = media !== "board";
  const tile = canvas(size * (media === "both" ? 2 : 1), size),
    ctx = tile.getContext("2d");
  if (board) {
    const shot = view(),
      img = shot && boardCrop(shot, size);
    if (img) ctx.drawImage(img, 0, 0);
    else {
      ctx.fillStyle = "#bbb";
      ctx.font = "15px sans-serif";
      ctx.fillText("No board lock", 42, 98);
    }
    ctx.translate(size, 0);
  }
  if (ui) panel(ctx, state());
  frames.push({ tile, media, now });
  while (frames.length > 12 || now - frames[0].now > 4000) frames.shift();
}
export function recentMoments(media) {
  const now = performance.now();
  const items = frames.filter((f) => f.media === media && now - f.now <= 4000);
  if (items.length < 2) return;
  const w = items[0].tile.width;
  const sheet = canvas(w * 3, size * 4),
    ctx = sheet.getContext("2d");
  ctx.fillStyle = "#111";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  for (const { tile, now: t } of items) {
    const index =
      11 - Math.min(11, Math.round((items.at(-1).now - t) / period));
    ctx.drawImage(tile, (index % 3) * w, Math.floor(index / 3) * size);
  }
  return sheet;
}
