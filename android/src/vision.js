import { rearCamera, zoomSession } from "./lenses";
import { moveText } from "./notation";
import { normalize, resetLight, lamp, canLight } from "./lighting";
import { diagnose } from "./diagnosis";
import { frameLog, trace } from "./log";
import {
  exposed,
  resolveOrigin,
  bumped,
  retained,
  castleEvidence,
  alongRay,
  forcedPair,
  forcedArrival,
  overhangMove,
  projectedTransfer,
  shadowMove,
  rankedMove,
  surfaceMove,
  settledMove,
  occupancyMove,
  captureEvidence,
  faintPair,
  settledChanges,
  samePosition,
  covered,
  texture,
  localChanges,
  subtleMove,
} from "./evidence";
import { predict, assisted, personalize } from "./classifier";
import { readLabels, fingerprint, compareEdges } from "./labels";
import {
  diagonal,
  follow,
  anchor,
  trackGrid,
  startingTurn,
  openingGrid,
  recoverWindow,
  point,
  quad,
  fromCorners,
  distance,
  locate,
  rotate,
} from "./grid";
const video = document.querySelector("video"),
  canvas = document.querySelector("#lens canvas"),
  lens = document.querySelector("#lens");
const marker = document.getElementById("cameraGrade");
const ctx = canvas.getContext("2d"),
  buf = document.createElement("canvas"),
  reader = buf.getContext("2d", { willReadFrequently: true });
let border,
  forced = false,
  labelOffset = 0,
  labelTurn = null,
  currentGray,
  reference,
  feed,
  version = 0,
  job,
  grid,
  previous,
  baseline,
  priorFrame,
  stable,
  misses,
  taps,
  ui,
  turn = 0,
  frameNo = 0,
  manualGrid = false,
  oriented = false,
  candidate = "";
let zoom = 0,
  lenses,
  changingLens = false;
export function setZoom(value) {
  if (taps) return;
  lenses?.set(value);
}
function crop(value) {
  zoom = value;
  video.style.transform = zoom > 1 ? "scale(" + zoom + ")" : "";
  lens.style.transform = "";
  if (!feed) return;
  grid = reference = previous = recent = null;
  stable = weakFrames = 0;
  candidate = "";
  motionUntil = performance.now() + 360;
  if (baseline) {
    recovering = true;
    quietViews = 0;
  }
}
export const tracking = () => !!baseline;
export const active = () => !!feed;
export const frozen = () => !!taps;
let voteStart = 0,
  recent,
  holdUntil = 0,
  observer = null,
  weakFrames = 0,
  motionUntil = 0,
  lastClear;
window.cameraMoved = () => {
  if (feed) motionUntil = performance.now() + 260;
};
export function lastFrame() {
  return lastClear;
}
export function watch(fn) {
  observer = fn;
}
let relight = 0,
  lit = false;
const track = () => feed?.getVideoTracks()[0];
export const lampAvailable = () => canLight(track());
export const lampOn = () => lit;
export function exposureChanged() {
  resetLight();
  previous = recent = null;
  stable = weakFrames = 0;
  candidate = "";
  if (tracking()) relight = performance.now() + 700;
}
export async function setLamp(on) {
  const current = track();
  if (!(await lamp(current, on)) || track() !== current) return false;
  lit = on;
  exposureChanged();
  return true;
}
export function stop() {
  lenses?.close();
  lenses = null;
  changingLens = false;
  lit = false;
  relight = 0;
  resetLight();
  suggestion = undefined;
  confirmedCorners = null;
  recovering = false;
  lastBaseline = null;
  recent = null;
  observer = null;
  lastClear = null;
  holdUntil = 0;
  motionUntil = glareUntil = lostAt = 0;
  weakFrames = 0;
  version++;
  clearInterval(job);
  feed?.getTracks().forEach((t) => t.stop());
  priorFrame = feed = border = currentGray = null;
  video.style.filter = "";
  video.style.transform = "";
  zoom = 0;
  video.srcObject = null;
  grid = previous = baseline = taps = reference = null;
  stable = misses = turn = 0;
  manualGrid = oriented = forced = false;
  labelTurn = null;
  labelOffset = 0;
  candidate = "";
  marker.hidden = true;
  canvas.width = 0;
  lens.removeAttribute("style");
}
let suggestion,
  frameDiff,
  glareUntil = 0,
  lostAt = 0;
export function suggestedMove() {
  return ui?.mode() === "full" ? undefined : suggestion;
}
function report(text, ready = false) {
  if (text !== "Check position" && text !== "On hold") suggestion = undefined;
  frameLog(
    text,
    stable,
    misses,
    frameDiff,
    suggestion?.lan || candidate,
    weakFrames,
  );
  if (ui.mode() === "full" && text === "Check alignment") {
    ui.warn("");
    text = "View blocked";
  }
  if (
    (text === "View blocked" || text === "No match") &&
    performance.now() < glareUntil
  )
    text = "Check glare";
  ui.status(text, ready);
}
// Retain only square descriptors. The game keeps them off disk, keyed by move.
let lastBaseline,
  confirmedCorners,
  recovering = false,
  quietViews = 0;
export const preMove = () => lastBaseline;
export function restoreState(target, changed) {
  if (
    !tracking() ||
    !previous ||
    misses ||
    !grid ||
    stable < 4 ||
    performance.now() < Math.max(motionUntil, holdUntil)
  )
    return "wait";
  if (!target) return "check";
  const remaining = differences(target, previous);
  const original = differences(target, baseline);
  if (
    covered(remaining) ||
    remaining.some((d, i) => !changed.includes(i) && d > 24)
  )
    return "check";
  // Each affected square must look closer to its pre-move appearance.
  // Very faint changes need explicit verification.
  return changed.every(
    (i) => original[i] >= 3 && remaining[i] < Math.min(18, original[i] * 0.62),
  )
    ? "match"
    : "check";
}
export function start() {
  if (
    performance.now() < motionUntil ||
    !grid ||
    !previous ||
    stable < 2 ||
    misses ||
    taps
  )
    return false;
  border = fingerprint(currentGray, buf.width, buf.height, rotate(grid, turn));
  candidate = "";
  weakFrames = 0;
  lastBaseline = baseline;
  confirmedCorners = quad(rotate(grid, turn));
  recovering = false;
  baseline = previous;
  priorFrame = classifier(rotate(grid, turn));
  stable = 0;
  report("Tracking");
  return true;
}
export function rotateGrid() {
  if (tracking() || taps) return;
  lastClear = null;
  forced = oriented = true;
  labelOffset = (labelOffset + 1) % 4;
  turn = (turn + 1) % 4;
  previous = null;
  stable = 0;
  report("Aligning");
}
// Move only the preview. Detection always sees the full sensor image.
function centerPreview(points) {
  if (zoom) {
    lens.style.transform = "";
    lens.style.setProperty("--badgeScale", "1");
    return;
  }
  const frame = lens.parentElement;
  if (!lens.clientWidth) return;
  const x = points.map((p) => (p[0] * lens.clientWidth) / canvas.width);
  const y = points.map((p) => (p[1] * lens.clientHeight) / canvas.height);
  const dx = (Math.min(...x) + Math.max(...x) - lens.clientWidth) / 2;
  const dy = (Math.min(...y) + Math.max(...y) - lens.clientHeight) / 2;
  const fit = Math.max(
    1,
    Math.min(
      2,
      (frame.clientWidth * 0.89) / (Math.max(...x) - Math.min(...x)),
      (frame.clientHeight * 0.78) / (Math.max(...y) - Math.min(...y)),
    ),
  );
  lens.style.setProperty("--badgeScale", String(1 / fit));
  lens.style.transform =
    "scale(" + fit + ") translate(" + -dx + "px," + -dy + "px)";
}
function overlay(h) {
  // The live video is composited below this transparent annotation layer.
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!h) {
    marker.hidden = true;
    if (misses > 3) lens.style.transform = "";
    return;
  }
  const path = (a, b) => {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.stroke();
  };
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = tracking() ? "#edffd536" : "#ecffdb88";
  if (!tracking())
    for (let i = 1; i < 8; i++) {
      path(point(h, i, 0), point(h, i, 8));
      path(point(h, 0, i), point(h, 8, i));
    }
  const p = quad(h);
  if (tracking()) centerPreview(p);
  ctx.strokeStyle = tracking() ? "#edffd561" : "#b9ec89c2";
  ctx.lineWidth = tracking() ? 1 : 1.75;
  ctx.lineCap = "round";
  for (let i = 0; i < 4; i++) path(p[i], p[(i + 1) % 4]);
  ctx.strokeStyle = "#b6ed78";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  for (let i = 0; i < 4; i++) {
    const [x, y] = p[i];
    const arm = (j) => [x + (p[j][0] - x) * 0.061, y + (p[j][1] - y) * 0.061];
    ctx.beginPath();
    ctx.moveTo(...arm((i + 3) % 4));
    ctx.lineTo(x, y);
    ctx.lineTo(...arm((i + 1) % 4));
    ctx.stroke();
  }
  ctx.restore();
  // Project the checked king onto the same plane as the move arrow.
  const king = tracking() && ui.checkedKing?.();
  if (king) {
    const x = king.charCodeAt(0) - 97,
      y = 8 - Number(king[1]);
    ctx.save();
    ctx.fillStyle = "#f4383759";
    ctx.strokeStyle = "#ff7665";
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(
      2,
      distance(point(h, x, y), point(h, x + 1, y)) * 0.067,
    );
    ctx.beginPath();
    for (const [u, v] of [
      [0.06, 0.06],
      [0.94, 0.06],
      [0.94, 0.94],
      [0.06, 0.94],
    ])
      ctx.lineTo(...point(h, x + u, y + v));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  const guide = ui.guide?.();
  const last = guide || ui.last();
  let ends, bend;
  if (tracking() && last) {
    const cells = [last.slice(0, 2), last.slice(2, 4)].map((s) => [
      s.charCodeAt(0) - 97,
      8 - Number(s[1]),
    ]);
    const tint = guide ? "#ecc05c" : ui.tint();
    ctx.save();
    ctx.strokeStyle = tint;
    ctx.lineWidth = 1.65;
    ctx.lineJoin = "round";
    for (const [x, y] of cells) {
      ctx.fillStyle = tint + "50";
      ctx.beginPath();
      for (const [a, b] of [
        [0.055, 0.055],
        [0.945, 0.055],
        [0.945, 0.945],
        [0.055, 0.945],
      ])
        ctx.lineTo(...point(h, x + a, y + b));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ends = cells.map(([x, y]) => point(h, x + 0.5, y + 0.5));
    const [[ax, ay], [bx, by]] = cells;
    const jump = Math.abs((bx - ax) * (by - ay)) === 2;
    if (jump)
      bend = point(
        h,
        ...(Math.abs(bx - ax) === 2
          ? [bx + 0.5, ay + 0.5]
          : [ax + 0.5, by + 0.5]),
      );
    const tail = bend || ends[0],
      len = distance(tail, ends[1]),
      [dx, dy] = ends[1].map((v, i) => v - tail[i]);
    const pitch = distance(point(h, 4, 4), point(h, 5, 4));
    const head = Math.min(len * 0.32, pitch * 0.32);
    ctx.lineWidth = Math.max(3, Math.min(10, pitch * 0.155));
    if (bend) path(ends[0], bend);
    ctx.translate(...tail);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.lineCap = "round";
    ctx.fillStyle = tint;
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(
      bend ? 0 : head * 0.45,
      0,
      ctx.lineWidth * (bend ? 0.5 : 0.8),
      0,
      Math.PI * 2,
    );
    ctx.fill();
    path([head * 0.45, 0], [len - head * 0.96, 0]);
    ctx.beginPath();
    ctx.moveTo(len - head * 0.32, 0);
    ctx.lineTo(len - head * 1.35, -head * 0.61);
    ctx.lineTo(len - head * 1.35, head * 0.61);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  const highlights = tracking() && ui.highlighted();
  if (highlights?.length) {
    ctx.save();
    ctx.strokeStyle = ui.illegal() ? "#ff635b" : "#ffba48";
    ctx.fillStyle = ui.illegal() ? "#ff504449" : "#ffad322d";
    ctx.lineWidth = 3;
    for (const i of highlights) {
      ctx.beginPath();
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ])
        ctx.lineTo(...point(h, (i % 8) + u, (i >> 3) + v));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.font = "800 15px Nunito";
  ctx.textAlign = "center";
  const badge = tracking() && !guide && last && ui.badge();
  marker.hidden = !badge;
  if (tracking() && last) {
    if (badge) {
      const [x, y] = bend || ends[0].map((n, i) => (n + ends[1][i]) / 2);
      if (marker.dataset.mark !== badge || marker.dataset.move !== last) {
        marker.dataset.move = last;
        marker.innerHTML = badge;
        marker.dataset.mark = badge;
      }
      marker.style.left = (100 * x) / canvas.width + "%";
      marker.style.top = (100 * y) / canvas.height + "%";
    }
  }
  for (const [i, [u, v]] of [
    [0, [0.4, 0.4]],
    [1, [7.6, 0.4]],
    [2, [7.6, 7.6]],
    [3, [0.4, 7.6]],
  ]) {
    const outside = point(h, u < 4 ? -0.31 : 8.31, v < 4 ? -0.31 : 8.31);
    const [x, y] =
      outside[0] > 14 &&
      outside[0] < canvas.width - 14 &&
      outside[1] > 11 &&
      outside[1] < canvas.height - 11
        ? outside
        : point(h, u, v);
    ctx.fillStyle = "#191d16dc";
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(x - 13, y - 10, 26, 20, 6);
      ctx.fill();
    } else ctx.fillRect(x - 13, y - 10, 26, 20);
    ctx.fillStyle = "white";
    ctx.fillText(["a8", "h8", "h1", "a1"][i], x, y + 5);
  }
}
export function manual() {
  if (!feed || tracking() || !currentGray) return;
  reference = null;
  if (taps) {
    taps = null;
    grid = null;
    manualGrid = oriented = forced = false;
    report("Finding board");
    return;
  }
  taps = [];
  lastClear = null;
  forced = oriented = true;
  labelTurn = null;
  labelOffset = 0;
  turn = 0;
  previous = null;
  stable = 0;
  ctx.drawImage(buf, 0, 0);
  report("Tap a8");
}
canvas.onclick = (e) => {
  if (!taps) return;
  const r = canvas.getBoundingClientRect(),
    x = ((e.clientX - r.left) * canvas.width) / r.width,
    y = ((e.clientY - r.top) * canvas.height) / r.height;
  taps.push([x, y]);
  ctx.fillStyle = "#a9ec53";
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, 7);
  ctx.fill();
  if (taps.length < 4)
    return report("Tap " + ["a8", "h8", "h1", "a1"][taps.length]);
  const ok = taps.every(([x, y], i) => {
    const [a, b] = taps[(i + 1) % 4],
      [c, d] = taps[(i + 2) % 4];
    return (a - x) * (d - b) - (b - y) * (c - a) > 4000;
  });
  grid = ok ? fromCorners(taps) : null;
  manualGrid = !!grid;
  reference = grid ? { grid, gray: currentGray } : null;
  taps = null;
  report(grid ? "Aligning" : "Try again clockwise");
};
export function sample(h, pixels, w) {
  return Array.from({ length: 64 }, (_, i) => {
    const l = new Float32Array(49),
      c = new Float32Array(49);
    const blocks = [new Float32Array(81), new Float32Array(81)];
    let k = 0;
    for (let a = -4; a <= 4; a++)
      for (let b = -4; b <= 4; b++) {
        const [x, y] = point(
          h,
          (i % 8) + 0.5 + a * 0.078,
          (i >> 3) + 0.5 + b * 0.078,
        );
        const j = 4 * (Math.floor(x) + w * Math.floor(y));
        const red = pixels[j],
          green = pixels[j + 1],
          blue = pixels[j + 2];
        const at = (a + 4) * 9 + b + 4;
        blocks[0][at] = (red + 2 * green + blue) / 4;
        blocks[1][at] = red - blue;
        if (Math.abs(a) > 3 || Math.abs(b) > 3) continue;
        l[k] = (red + 2 * green + blue) / 4;
        c[k++] = red - blue;
      }
    // Compare colour distributions instead of individual pixels. Small
    // registration errors otherwise dominate high-contrast piece edges.
    l.sort();
    c.sort();
    const out = new Float32Array(70);
    for (let i = 0; i < 35; i++) {
      out[2 * i] = l[i + 7];
      out[2 * i + 1] = c[i + 7];
    }
    out.patch = blocks;
    out.texture = texture(blocks);
    return out;
  });
}
const square = (i) => "abcdefgh"[i % 8] + (8 - (i >> 3));
export function differences(a, b) {
  // Estimate the exposure and colour cast from the majority of squares.
  const bias = [0, 1].map(
    (k) => a.map((s, i) => s[34 + k] - b[i][34 + k]).sort((x, y) => x - y)[32],
  );
  const changes = a.map((s, i) => {
    let sum = 0;
    for (let k = 0; k < s.length; k += 2)
      sum +=
        Math.abs(s[k] - b[i][k] - bias[0]) +
        0.42 * Math.abs(s[k + 1] - b[i][k + 1] - bias[1]);
    return (2 * sum) / s.length;
  });
  const noise = [...changes].sort((a, b) => a - b)[32];
  return changes.map((n) => Math.max(0, n - noise));
}
export function rotatedSamples(samples, n) {
  return samples.map((_, index) => {
    let x = index % 8,
      y = index >> 3;
    for (let k = 0; k < n; k++) [x, y] = [7 - y, x];
    return samples[8 * y + x];
  });
}
// Compare the last verified position with all four possible orientations.
// Clip outliers so a single genuine move does not rotate a sparse board.
function matchPosition(samples) {
  const costs = [0, 1, 2, 3].map((n) => {
    const current = rotatedSamples(samples, n);
    let cost = 0;
    for (let i = 0; i < 64; i++) {
      let delta = 0;
      for (let k = 4; k < 70; k += 10)
        delta += Math.abs(baseline[i][k] - current[i][k]);
      cost += Math.min(85, delta / 7);
    }
    return cost;
  });
  const sorted = [0, 1, 2, 3].sort((a, b) => costs[a] - costs[b]);
  if (
    costs[sorted[1]] - costs[sorted[0]] >
    Math.max(50, costs[sorted[0]] * 0.18)
  )
    return sorted[0];
}
export function identify(diff, moves) {
  const changed = diff
    .map((n, i) => (n > 12 ? square(i) : null))
    .filter(Boolean);
  if (changed.length < 2 || changed.length > 6) return;
  let ranked = [];
  for (const m of moves) {
    const cells = [m.from, m.to];
    if (m.flags.includes("e")) cells.push(m.to[0] + m.from[1]);
    if (m.flags.includes("k")) cells.push("h" + m.from[1], "f" + m.from[1]);
    if (m.flags.includes("q")) cells.push("a" + m.from[1], "d" + m.from[1]);
    if (!cells.every((s) => changed.includes(s))) continue;
    const extra = diff.reduce(
      (v, n, i) => v + (cells.includes(square(i)) ? 0 : Math.max(0, n - 10)),
      0,
    );
    if (extra < 12) ranked.push(m);
  }
  if (
    ranked.length === 1 ||
    (ranked.length &&
      ranked.every(
        (m) =>
          m.promotion && m.from === ranked[0].from && m.to === ranked[0].to,
      ))
  )
    return ranked[0];
}
function snapshot(map) {
  const photo = document.createElement("canvas");
  photo.width = buf.width;
  photo.height = buf.height;
  photo.getContext("2d").drawImage(buf, 0, 0);
  return { map, photo, gray: currentGray, time: performance.now() };
}
function classifier(map) {
  const gray = currentGray,
    w = buf.width,
    h = buf.height,
    refs = ui.references(),
    cache = [];
  return (i) => (cache[i] ??= personalize(predict(gray, w, h, map, i), refs));
}
export async function scanPosition(saved = false, refs = ui.references()) {
  if (!feed || tracking() || taps) return;
  const shot = saved
    ? lastClear
    : grid && stable >= 2 && !misses && performance.now() >= motionUntil
      ? snapshot(rotate(grid, turn))
      : null;
  if (!shot) return;
  const { gray, map, photo } = shot;
  const read = (i) => {
    const classify = (scale) =>
      personalize(
        predict(gray, photo.width, photo.height, map, i, scale),
        refs,
      );
    const p = classify(1);
    if (p.confidence >= 0.75) return p;
    // Recheck ambiguous bases with tighter and wider crops. Keep the
    // nominal descriptor for training regardless of the scale vote.
    const a = classify(0.89),
      b = classify(1.11);
    if (
      a.piece === b.piece &&
      a.piece !== p.piece &&
      Math.min(a.confidence, b.confidence) > p.confidence
    )
      return {
        ...p,
        piece: a.piece,
        confidence: Math.min(0.7, a.confidence, b.confidence),
      };
    return p;
  };

  // Hold one frame for the whole scan, even if the camera shifts.
  const token = version,
    result = [];
  for (let i = 0; i < 64; i++) {
    if (i % 4 === 0)
      await new Promise((resolve) => requestAnimationFrame(resolve));
    if (token !== version || tracking() || taps) return;
    result.push(read(i));
  }
  result.shot = shot;
  result.saved = saved;
  return result;
}
function frame() {
  if (changingLens) return;
  frameDiff = undefined;
  // Review and training operate on frozen views. Pause the live detector
  // until the dialog closes, except during an active camera sweep.
  if (!observer && !tracking() && document.querySelector("dialog[open]")) {
    stable = 0;
    report("Aligning");
    return;
  }
  if (taps || video.readyState < 2 || !video.videoWidth) return;
  const ratio = video.videoWidth / video.videoHeight;
  const w = Math.round(Math.min(600, 680 * ratio)),
    h = Math.round(w / ratio);
  if (w !== buf.width || h !== buf.height || !canvas.width) {
    canvas.width = buf.width = w;
    canvas.height = buf.height = h;
    lens.style.setProperty("--ratio", w / h);
    grid = reference = null;
    previous = null;
    stable = 0;
  }
  const vw = video.videoWidth,
    vh = video.videoHeight,
    z = zoom || 1;
  reader.drawImage(
    video,
    (vw - vw / z) / 2,
    (vh - vh / z) / 2,
    vw / z,
    vh / z,
    0,
    0,
    w,
    h,
  );
  const rgba = reader.getImageData(0, 0, w, h).data,
    gray = new Uint8Array(w * h);
  const gain = ui.lowLight()
    ? normalize(rgba, w, h, tracking() && !relight)
    : 1;
  video.style.filter =
    gain > 1 ? "brightness(" + Math.sqrt(gain).toFixed(2) + ")" : "";
  for (let i = 0; i < gray.length; i++)
    gray[i] = (rgba[4 * i] + 2 * rgba[4 * i + 1] + rgba[4 * i + 2]) >> 2;
  currentGray = gray;
  const shaking = performance.now() < motionUntil;
  const scan = frameNo++ % 3 === 0;
  // Track between full detections. Fall back immediately after a large jump.
  const local = grid && !misses && trackGrid(grid, gray, w, h);
  const manual =
    !local && reference && grid && follow(reference, gray, w, h, grid);
  // A second global search can also recover a mid-game camera cut.
  // Only enable it with a recorded position to check the window against.
  const spread =
    !grid || (misses >= 3 && tracking() && !!ui.last() && !!baseline);
  const raw =
    !local &&
    (manual ||
      locate(gray, w, h, grid, scan, spread && misses >= 3 && frameNo % 6 < 3));
  const lock =
    local ||
    (raw && trackGrid(raw, gray, w, h)) ||
    anchor(raw, gray, w, h) ||
    (scan && !manualGrid && diagonal(gray, w, h, undefined, spread));
  const setup =
    lock &&
    !forced &&
    (observer ||
      (!ui.last() &&
        ui
          .position()
          .every((piece, i) =>
            i < 16
              ? piece?.color === "b"
              : i >= 48
                ? piece?.color === "w"
                : !piece,
          )));
  const opening = setup && openingGrid(lock, gray, w, h);
  let found =
    opening?.grid || lock?.grid || (manualGrid && manual ? manual : null);
  if (found && grid && tracking() && !manualGrid && !opening) {
    const old = quad(grid);
    if (misses || quad(found).some((p, i) => distance(p, old[i]) > w * 0.03))
      found = recoverWindow(found, gray, w, h, baseline);
  }
  if (
    !found ||
    quad(found).some(([x, y]) => x < 1 || y < 1 || x >= w - 1 || y >= h - 1)
  ) {
    recent = null;
    if (!misses) lostAt = performance.now();
    misses++;
    candidate = "";
    ui.warn("");
    stable = 0;
    previous = null;
    overlay(null);
    observer?.(buf, canvas, gray, null);
    report(
      tracking()
        ? performance.now() - lostAt > 1600
          ? "Show all corners"
          : "Reacquiring board"
        : manualGrid
          ? "Grid unclear"
          : "Finding board",
    );
    return;
  }
  const moved =
    grid && quad(grid).some((p, i) => distance(p, quad(found)[i]) > w * 0.03);

  const relock = !!misses || moved || !grid;
  grid = found;
  misses = 0;
  let labels, edgeMatch;
  if (!oriented || (relock && !local) || frameNo % 12 === 0) {
    if (border) edgeMatch = compareEdges(border, fingerprint(gray, w, h, grid));
    if (edgeMatch == null) labels = readLabels(gray, w, h, grid);
    // The top-left square must be light in standard orientation.
    if (labels && lock && (labels.turn % 2 === 0) !== lock.light) labels = null;
    if (labels) {
      if (forced && labelTurn === null)
        labelOffset = (turn - labels.turn + 4) % 4;
      labelTurn = labels.turn;
    }
  }
  // Compare occupied squares from the saved game against local
  // centre-to-corner contrast. A printed border need not be legible.
  if ((!oriented || (relock && !local)) && !tracking() && !forced) {
    const pieces = ui.position();
    const scores = [0, 1, 2, 3].map((n) => {
      const map = rotate(grid, n);
      function light(u, v) {
        const [x, y] = point(map, u, v);
        return gray[Math.floor(x) + w * Math.floor(y)];
      }
      let score = 0;
      pieces.forEach((piece, i) => {
        if (!piece) return;
        const u = (i % 8) + 0.5,
          v = (i >> 3) + 0.5;
        const center = [
          light(u, v),
          light(u - 0.12, v),
          light(u + 0.12, v),
          light(u, v - 0.12),
          light(u, v + 0.12),
        ];
        const mean = center.reduce((s, n) => s + n, 0) / 5;
        const edge = [-0.34, 0.34]
          .flatMap((a) => [-0.34, 0.34].map((b) => light(u + a, v + b)))
          .sort((a, b) => a - b);
        const contrast = mean - (edge[1] + edge[2]) / 2;
        score +=
          Math.abs(contrast) +
          0.45 * (Math.max(...center) - Math.min(...center)) +
          0.34 * (piece.color === "w" ? mean - 128 : 128 - mean);
      });
      return score;
    });
    if (lock)
      for (let n = 0; n < 4; n++)
        if ((n % 2 === 0) !== lock.light) scores[n] = -Infinity;
    turn = scores.indexOf(Math.max(...scores));
    oriented = true;
  }
  const rawSamples = sample(grid, rgba, w);
  const oldTurn = turn;
  if (!forced && !tracking()) {
    const compass =
      opening?.turn ?? (setup ? startingTurn(grid, gray, w, lock.light) : null);
    if (compass != null) turn = compass;
    else if (labels) turn = labels.turn;
  }
  if (tracking()) {
    const match = matchPosition(rawSamples);
    if (opening) turn = opening.turn;
    else if (edgeMatch != null) turn = edgeMatch;
    else if (match != null && (relock || (match !== turn && stable < 2)))
      turn = match;
    else if (labels && (relock || (match == null && labels.margin > 0.045)))
      turn = (labels.turn + labelOffset) % 4;
  }
  if (oldTurn !== turn || relock) {
    stable = 0;
    previous = null;
    candidate = "";
    ui.warn("");
  }
  const aligned = turn ? rotate(grid, turn) : grid;
  overlay(aligned);
  const now = rotatedSamples(rawSamples, turn);
  if (relight && tracking()) {
    const quiet =
      performance.now() >= relight &&
      !shaking &&
      !moved &&
      previous &&
      Math.max(...differences(previous, now)) < 14;
    previous = now;
    stable = quiet ? stable + 1 : 0;
    if (stable >= 3) {
      relight = 0;
      baseline = now;
      priorFrame = classifier(aligned);
      ui.warn("");
    }
    report("Adjusting light");
    return;
  }
  const diff = baseline
    ? settledChanges(baseline, now, differences(baseline, now))
    : null;
  frameDiff = diff;
  // A travelling highlight can brighten the top of a dark tile while its
  // dark pixels stay visible. Offer a lighting hint on unresolved views.
  if (
    diff &&
    ui.mode() === "full" &&
    diff.some((d, i) => {
      const s = now[i];
      return (
        d > 18 &&
        s[68] > 190 &&
        s[68] - s[0] > 82 &&
        Math.abs(s[35]) < 23 &&
        Math.abs(s[0] - baseline[i][0]) < 32
      );
    })
  )
    glareUntil = performance.now() + 1200;
  // Never run the move voter on a partial view. A new perspective must
  // settle before we compare it with the last confirmed board.
  if (
    baseline &&
    relock &&
    confirmedCorners &&
    !manualGrid &&
    quad(aligned).some((p, i) => distance(p, confirmedCorners[i]) > w * 0.105)
  ) {
    recovering = true;
    quietViews = 0;
  }
  if (recovering && baseline && ui.enabled()) {
    const still =
      !moved &&
      !shaking &&
      previous &&
      differences(previous, now).filter((d) => d > 17).length <= 2;
    quietViews = still ? quietViews + 1 : 0;
    previous = recent = now;
    candidate = "";
    weakFrames = stable = 0;
    ui.warn("");
    if (quietViews < 3) {
      report("Aligning");
      return;
    }
    recovering = false;
    if (
      matchPosition(rawSamples) === turn &&
      samePosition(ui.position(), ui.moves(), baseline, now, diff)
    ) {
      baseline = now;
      confirmedCorners = quad(aligned);
      priorFrame = classifier(aligned);
      trace("view recovered", {});
      report("Tracking");
      return;
    }
    // A real move may have happened off camera. Keep the old reference.
    previous = null;
  }
  // A motion event has a finite lifetime. Never extend it from the
  // difference to the pre-move reference alone.
  const motion =
    recent &&
    !relock &&
    !shaking &&
    oldTurn === turn &&
    differences(recent, now);
  recent = now;
  if (motion && covered(motion) && motion.filter((n) => n > 28).length >= 4)
    holdUntil = performance.now() + (baseline && !covered(diff) ? 75 : 210);
  if (performance.now() < holdUntil) {
    candidate = "";
    weakFrames = 0;
    stable = 0;
    previous = null;
    ui.warn("");
    observer?.(buf, canvas, gray, null);
    report("Hand in view");
    return;
  }
  const obstruction = diff && covered(diff);
  if (obstruction) {
    candidate = "";
    weakFrames = 0;
    ui.warn("Check board view", {
      detail:
        "Several adjacent squares changed. Clear the view and check that the grid still lines up.",
    });
    stable =
      previous &&
      !shaking &&
      !moved &&
      differences(previous, now).filter((n) => n > 20).length <= 2
        ? stable + 1
        : 0;
    previous = now;
    report("Check alignment");
    return;
  }
  observer?.(
    buf,
    canvas,
    gray,
    !shaking && oldTurn === turn && (!relock || local) ? aligned : null,
  );
  if (shaking) {
    candidate = "";
    weakFrames = 0;
    stable = 0;
    previous = null;
    report("Hold steady");
    return;
  }

  const delta = previous ? differences(previous, now) : [];
  if (
    moved ||
    !previous ||
    delta.filter((x) => x > 20).length > 2 ||
    Math.max(...delta) > 42
  )
    stable = 0;
  else stable++;
  previous = now;
  if (!tracking()) {
    if (
      stable >= 2 &&
      (!lastClear || performance.now() - lastClear.time > 400)
    ) {
      lastClear = snapshot(aligned);
    }
    report(stable >= 2 ? "Board found" : "Aligning", stable >= 2);
    return;
  }
  if (!ui.enabled()) {
    candidate = "";
    weakFrames = 0;
    if (
      !document.querySelector(
        "dialog[open] #confirmSync,dialog[open] #manualMove,dialog[open] #confirmUndo",
      )
    )
      stable = 0;
    report("On hold");
    return;
  }
  const spatial = localChanges(baseline, now);
  const peak = Math.max(...diff);
  const significant = diff.filter((n) => n >= 12).length;
  const subtle = significant < 2 && subtleMove(diff, spatial, ui.moves);
  const faint =
    significant < 2 &&
    !subtle &&
    peak >= 3.7 &&
    faintPair(diff, spatial, ui.moves);
  const full = ui.mode() === "full";
  const changing =
    (full && peak >= 14 && diff.filter((d) => d >= 3.5).length >= 2) ||
    significant >= 2 ||
    peak >= 18 ||
    subtle ||
    faint;
  const faintBase =
    !changing &&
    peak >= 2.2 &&
    stable >= 1 &&
    !moved &&
    Math.max(...spatial) > 6
      ? resolveOrigin(
          null,
          ui.moves(),
          ui.position(),
          baseline,
          now,
          diff,
          spatial,
        )
      : null;
  if (!changing && !faintBase) {
    candidate = "";
    weakFrames = 0;
    ui.warn("");
    report(stable < 1 ? "Aligning" : "Tracking");
    return;
  }
  if (diff.filter((n) => n > 15).length > 7) {
    candidate = "";
    weakFrames = 0;
    ui.warn("Check grid edges", {
      detail:
        "Too many squares changed for one move. Check the corners before syncing.",
    });
    report("Check alignment");
    return;
  }
  const moves = ui.moves();
  const castle =
    significant >= 2 && castleEvidence(moves, diff, spatial, baseline, now);
  let match = castle || faintBase || identify(diff, moves);
  let needed = faintBase ? 5 : castle ? 4 : 2;
  if (!match) {
    match = subtle || subtleMove(diff, spatial, () => moves);
    if (match) needed = 3;
    else if (faint) {
      match = faint;
      needed = 4;
    } else if (peak >= 12 && stable >= 1)
      match = assisted(diff, moves, priorFrame, classifier(aligned));
  }
  let surface, occupancy, pair;
  if (!match && peak >= 18 && stable >= 1 && !moved) {
    surface = surfaceMove(diff, moves, ui.position(), baseline, now);
    occupancy = occupancyMove(
      diff,
      spatial,
      moves,
      priorFrame,
      classifier(aligned),
    );
    if (occupancy && surface?.lan === occupancy.lan) {
      match = occupancy;
      needed = 4;
    }
  }
  let evidence;
  if (!match && stable >= 1 && significant >= 2 && !moved) {
    evidence = captureEvidence(diff, moves, ui.position(), baseline, now);
    if (evidence?.safe) {
      match = evidence.move;
      needed = 4;
    }
  }
  if (!match && !moved && stable >= 1 && ui.mode() !== "review") {
    const strong = diff.flatMap((n, i) =>
      n >= Math.max(12, peak * 0.2) ? [i] : [],
    );
    if (
      strong.length === 4 &&
      diff.every((n, i) => strong.includes(i) || n <= Math.max(9, peak * 0.12))
    ) {
      if (!ui.againstBot?.()) pair = ui.pair(strong);
    }
    match = pair?.[0] || settledMove(diff, surface, occupancy, evidence?.move);
    if (match) needed = 5;
  }
  if (!match && !moved && stable >= 2) {
    match = shadowMove(
      diff,
      spatial,
      moves,
      ui.position(),
      baseline,
      now,
      full,
    );
    if (match) needed = 4;
  }
  const problem =
    !match && stable >= 2 && diagnose(diff, ui.position(), ui.turn(), moves);
  if (
    !match &&
    !moved &&
    stable >= 2 &&
    !problem?.illegal &&
    ui.mode() !== "review"
  ) {
    match = rankedMove(diff, spatial, moves, ui.position(), full);
    if (match) needed = 4;
  }
  if (full && match && !pair) {
    const corrected = alongRay(match, moves, diff, spatial, baseline, now);
    if (corrected !== match) {
      match = corrected;
      needed = Math.max(needed, 4);
    }
  }
  if (full && !pair && !castle && !moved && stable >= 1) {
    const transfer = projectedTransfer(
      moves,
      aligned,
      diff,
      spatial,
      baseline,
      now,
    );
    if (transfer && transfer !== match) {
      match = transfer;
      needed = 4;
    }
  }
  if (pair && bumped(pair[1], baseline, now, diff, spatial, ui.position()))
    pair = undefined;
  if (
    match &&
    !moved &&
    bumped(match, baseline, now, diff, spatial, ui.position())
  ) {
    match = null;
    pair = undefined;
    surface = occupancy = evidence = undefined;
  }
  if (!match && !moved && full && stable >= 2) {
    match =
      forcedArrival(moves, diff, spatial, baseline, now) ||
      overhangMove(moves, ui.position(), diff, baseline, now);
    if (match) needed = 4;
  }
  if (
    !pair &&
    !castle &&
    !moved &&
    stable >= 1 &&
    (!match || !/[ekqp]/.test(match.flags))
  ) {
    const changed = resolveOrigin(
      match,
      moves,
      ui.position(),
      baseline,
      now,
      diff,
      spatial,
    );
    if (changed !== match) {
      match = changed;
      needed = 5;
    }
  }
  if (!match || moved || !delta.length) {
    candidate = "";
    weakFrames = 0;
    if (stable >= 6) {
      const board = ui.position();
      const strongest = diff.indexOf(peak);
      const single =
        peak >= 18 &&
        board[strongest] &&
        diff.every((d, i) => i === strongest || d < Math.max(18, peak * 0.25));
      if (
        single &&
        exposed(now, board, strongest) &&
        !retained(baseline[strongest], now[strongest])
      ) {
        suggestion = undefined;
        const s = square(strongest);
        ui.warn("Check " + s, {
          cells: [strongest],
          detail:
            "A piece moved away from " + s + ". Restore it or add the move.",
        });
        report("Piece displaced");
        return;
      }
      if (
        (single && !problem?.illegal && !exposed(now, board, strongest)) ||
        (problem?.cells?.length &&
          problem.cells.every((i) => board[i] && retained(baseline[i], now[i])))
      ) {
        ui.warn("");
        report("Tracking");
        return;
      }
      if (problem?.illegal) {
        suggestion = undefined;
        ui.warn(problem.summary, problem);
        report("Illegal move");
        return;
      }
      if (full) {
        ui.warn("");
        report(peak >= 25 ? "No match" : "Tracking");
        return;
      }
      suggestion = evidence?.move;
      if (suggestion && !suggestion.captured) {
        const strength = (s) =>
          diff[(8 - Number(s[1])) * 8 + s.charCodeAt(0) - 97];
        if (
          Math.min(strength(suggestion.from), strength(suggestion.to)) <
          peak * 0.5
        )
          suggestion = undefined;
      }
      suggestion = surface ?? occupancy ?? suggestion;
      const diagnostic = diagnose(
        diff,
        ui.position(),
        ui.turn(),
        moves,
        suggestion,
      );
      ui.warn(diagnostic.summary, diagnostic);
      report("Check position");
    } else {
      ui.warn("");
      report("Checking move");
    }
    return;
  }
  ui.warn("");
  // Check local motion independently of the global stability threshold.
  // A sliding pawn or fingers can change just one endpoint while the
  // rest of the board is still. Don't save those pixels as the next baseline.
  if (
    full &&
    !ui.againstBot?.() &&
    !pair &&
    match.san.endsWith("+") &&
    significant >= 3
  ) {
    pair = forcedPair(match, ui.replies(match), diff, spatial);
    if (pair) needed = 4;
  }
  if (ui.computer?.()) {
    pair = undefined;
    if (match.lan !== ui.guide()) {
      candidate = "";
      weakFrames = 0;
      ui.warn("Wrong piece or square", {
        detail: "Restore the position and follow the gold arrow.",
      });
      report("Follow gold arrow");
      return;
    }
  } else if (ui.againstBot?.()) pair = undefined;
  const pathMoves = pair || [match];
  const ends = pathMoves
    .flatMap((m) => [m.from, m.to])
    .map((s) => (8 - Number(s[1])) * 8 + s.charCodeAt(0) - 97);
  const settling =
    ends.some((i) => delta[i] > 9) ||
    delta.some((d, i) => !ends.includes(i) && d > 16);
  if (settling) {
    candidate = "";
    weakFrames = 0;
  }
  if (full && match.promotion)
    match =
      moves.find(
        (m) =>
          m.from === match.from && m.to === match.to && m.promotion === "q",
      ) || match;
  const review = ui.mode() === "review" || (!full && !!match.promotion);
  // A saved set can disagree on a single crop. Require more frames.
  if (
    !settling &&
    (review || (ui.references().length >= 64 && !/[ekqp]/.test(match.flags)))
  ) {
    const after = classifier(aligned),
      [a, b] = ends;
    if (
      review ||
      (priorFrame(a)[match.color] > 0.85 &&
        after(a)[match.color] > 0.93 &&
        after(a).empty < 0.04) ||
      (after(b).empty > 0.96 && after(b)[match.color] < 0.03)
    ) {
      needed = review ? Infinity : Math.max(needed, 6);
      if (review && stable >= 3) {
        candidate = "";
        weakFrames = 0;
        suggestion = match;
        const problem = diagnose(diff, ui.position(), ui.turn(), moves, match);
        ui.warn(problem.summary, problem);
        report("Check position");
        return;
      }
    }
  }
  const key = pathMoves.map((m) => m.lan).join(" ");
  // Only expedite isolated, legal two-square changes. Keep the extra
  // evidence for promotions, obstruction, weak contrast and recovery.
  const clean =
    needed === 2 &&
    significant === 2 &&
    !pair &&
    !match.promotion &&
    !moved &&
    !relock &&
    ends.every((i) => diff[i] >= 12);
  if (!settling && candidate !== key) ui.checking?.();
  if (candidate !== key || settling) voteStart = performance.now();
  weakFrames = candidate === key ? weakFrames + 1 : 1;
  candidate = settling ? "" : key;
  if (
    settling ||
    weakFrames < needed ||
    stable < 1 ||
    performance.now() - voteStart <
      (ui.mode() === "steady" ? 280 : clean ? 58 : 110)
  ) {
    report("Checking " + moveText(match, true));
    ctx.save();
    ctx.strokeStyle = "#ffbf48";
    ctx.lineWidth = 3;
    for (const s of pathMoves.flatMap((m) => [m.from, m.to])) {
      const x = s.charCodeAt(0) - 97,
        y = 8 - Number(s[1]);
      ctx.beginPath();
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ])
        ctx.lineTo(...point(aligned, x + a, y + b));
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  lastBaseline = baseline;
  confirmedCorners = quad(aligned);
  baseline = now;
  priorFrame = classifier(aligned);
  stable = 0;
  candidate = "";
  weakFrames = 0;
  trace("accepted", { move: key, needed });
  ui.play(pathMoves);
  if (tracking()) overlay(aligned);
}
export async function setup(callbacks) {
  stop();
  ui = callbacks;
  const token = version;
  try {
    const stream = await rearCamera();
    if (version !== token) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    feed = stream;
    video.srcObject = feed;
    await video.play();
    if (token !== version) return;
    stream.getVideoTracks()[0].onended = ui.lost;
    lenses = zoomSession(feed, {
      crop,
      lost: ui.lost,
      range: (min, failed) => ui.zoomRange?.(min, failed),
      wait(on) {
        changingLens = on;
        if (on) {
          canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
          priorFrame = lastClear = currentGray = null;
          report("Switching lens");
        } else {
          exposureChanged();
          report("Aligning");
        }
      },
      async swap(next) {
        feed = next;
        video.srcObject = next;
        const t = track();
        t.onended = ui.lost;
        await video.play();
        if (token !== version) return;
        if (lit && !(await setLamp(true)) && token === version) lit = false;
      },
    });
    report("Finding board");
    frame();
    // Do not count duplicate video frames as independent votes.
    let last = video.currentTime;
    job = setInterval(() => {
      if (video.currentTime === last) return;
      last = video.currentTime;
      frame();
    }, 33);
  } catch (e) {
    if (token === version) ui.lost();
  }
}

export function orientation() {
  if (!grid) return 0;
  const [a, b] = quad(rotate(grid, turn));
  return (
    (Math.round((Math.atan2(b[1] - a[1], b[0] - a[0]) * 2) / Math.PI) + 4) % 4
  );
}
export function currentView() {
  return grid && !misses && previous && stable >= 2
    ? snapshot(rotate(grid, turn))
    : null;
}

// Read only during this call, without copying or retaining the camera frame.
export function momentView() {
  return grid && !misses && feed && baseline
    ? { map: rotate(grid, turn), photo: buf }
    : null;
}
