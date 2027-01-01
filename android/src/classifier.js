import bytes from "./pieces.bin";
import { point } from "./grid";
const weights = new Float32Array(
  bytes.buffer,
  bytes.byteOffset,
  bytes.length / 4,
);
const classes = [
  "",
  "bB",
  "bK",
  "bN",
  "bP",
  "bQ",
  "bR",
  "wB",
  "wK",
  "wN",
  "wP",
  "wQ",
  "wR",
];

// Inference matches the exported PyTorch model. All training-time
// batch normalization layers have been merged into the preceding kernels.
export function infer(input, features) {
  let offset = 0,
    width = 48,
    height = 64,
    channels = 1;
  for (const count of [12, 20, 36, 64]) {
    const pool = channels === 12 || channels === 20;
    const w = (width - 1) >> 1,
      h = (height - 1) >> 1;
    const output = new Float32Array(w * h * count);
    const bias = offset + 9 * channels * count;
    for (let o = 0; o < count; o++) {
      const start = offset + o * channels * 9;
      for (let y = 0; y < height - 2; y += pool ? 1 : 2)
        for (let x = 0; x < width - 2; x += pool ? 1 : 2) {
          let sum = weights[bias + o],
            k = start;
          for (let c = 0; c < channels; c++) {
            let j = (c * height + y) * width + x;
            for (let row = 0; row < 3; row++, j += width) {
              sum +=
                input[j] * weights[k++] +
                input[j + 1] * weights[k++] +
                input[j + 2] * weights[k++];
            }
          }
          const dest = (o * h + (y >> 1)) * w + (x >> 1);
          if (sum > output[dest]) output[dest] = sum;
        }
    }
    offset = bias + count;
    input = output;
    width = w;
    height = h;
    channels = count;
  }
  for (const count of [96, 13]) {
    if (count === 13 && features) features.set(input);
    const output = new Float32Array(count);
    const bias = offset + input.length * count;
    for (let o = 0; o < count; o++) {
      let sum = weights[bias + o];
      for (let j = 0; j < input.length; j++)
        sum += input[j] * weights[offset++];
      output[o] = count === 13 ? sum : Math.max(0, sum);
    }
    offset += count;
    input = output;
  }
  return input;
}
export function predict(gray, w, h, map, index, scale = 1) {
  const u = (index % 8) + 0.5,
    v = (index >> 3) + 0.5;
  const [x, y] = point(map, u, v),
    a = point(map, u + 1, v),
    b = point(map, u, v + 1);
  const pitch =
    scale *
    Math.sqrt(Math.abs((a[0] - x) * (b[1] - y) - (a[1] - y) * (b[0] - x)));
  const data = new Float32Array(48 * 64);
  for (let r = 0; r < 64; r++)
    for (let c = 0; c < 48; c++) {
      const px = Math.min(
        w - 1.001,
        Math.max(0, x + pitch * ((c + 0.5) / 48 - 0.5) * 1.1656),
      );
      const py = Math.min(
        h - 1.001,
        Math.max(0, y + pitch * (((r + 0.5) / 64 - 0.5) * 1.736 - 0.46)),
      );
      const dx = px % 1,
        dy = py % 1,
        k = Math.floor(py) * w + Math.floor(px);
      data[r * 48 + c] =
        ((gray[k] * (1 - dx) + gray[k + 1] * dx) * (1 - dy) +
          (gray[k + w] * (1 - dx) + gray[k + w + 1] * dx) * dy) /
          128 -
        1;
    }
  const features = new Float32Array(96);
  const logits = infer(data, features),
    max = Math.max(...logits);
  const exp = Array.from(logits, (l) => Math.exp(l - max)),
    sum = exp.reduce((a, b) => a + b);
  const p = exp.map((x) => x / sum),
    black = p.slice(1, 7).reduce((a, b) => a + b);
  const white = 1 - p[0] - black;
  const idx = logits.indexOf(max);
  return {
    features,
    data,
    piece: classes[idx],
    confidence: p[idx],
    empty: p[0],
    w: white,
    b: black,
    p,
  };
}

// Resolve weak changes only when both endpoint transitions are visible.
// Leave special moves and promotions to the full change-pattern matcher.
export function assisted(diff, moves, before, after) {
  const index = (s) => (8 - Number(s[1])) * 8 + s.charCodeAt(0) - 97;
  const changed = diff.filter((n) => n > 8).length;
  if (changed < 2 || changed > 5) return;
  let result;
  for (const move of moves) {
    if (/[ekqp]/.test(move.flags)) continue;
    const a = index(move.from),
      b = index(move.to);
    if (Math.min(diff[a], diff[b]) <= 8 || Math.max(diff[a], diff[b]) < 16)
      continue;
    if (diff.some((n, i) => i !== a && i !== b && n > 15)) continue;
    const prior = move.captured ? (move.color === "w" ? "b" : "w") : "empty";
    if (
      before(a)[move.color] < 0.75 ||
      after(a).empty < 0.8 ||
      before(b)[prior] < 0.7 ||
      after(b)[move.color] < 0.75
    )
      continue;
    if (result) return;
    result = move;
  }
  return result;
}

// A small descriptor of the centre of each square plus the CNN's hidden
// activations. Store only for a starting position confirmed by the player.
function descriptor(p) {
  const patch = [];
  for (let y = 16; y < 56; y += 2)
    for (let x = 14; x < 34; x += 2) patch.push(p.data[y * 48 + x]);
  const norm = Math.hypot(...p.features) || 1;
  return { patch, features: Array.from(p.features, (x) => x / norm) };
}
export function learn(scan, labels) {
  return scan.map((p, i) => ({ ...descriptor(p), piece: labels[i] }));
}
export function personalize(p, refs) {
  if (!refs.length) return p;
  const { patch, features } = descriptor(p);
  const scores = classes.map(() => -Infinity);
  for (const q of refs) {
    let dot = 0,
      distance = 0;
    for (let j = 0; j < features.length; j++)
      dot += features[j] * q.features[j];
    for (let j = 0; j < patch.length; j++)
      distance += Math.abs(patch[j] - q.patch[j]);
    // When the crop nearly matches a taught sample, reduce the weight
    // of the generic network's prior for unfamiliar piece styles.
    const priorWeight = 0.02 * Math.min(1, distance / (0.08 * patch.length));
    const idx = classes.indexOf(q.piece);
    scores[idx] = Math.max(
      scores[idx],
      0.5 * dot -
        (2 * distance) / patch.length +
        priorWeight * Math.log(0.001 + p.p[idx]),
    );
  }
  const best = Math.max(...scores),
    idx = scores.indexOf(best);
  // Individual close-ups may cover just one class. Retain the network
  // distribution unless the match to that exemplar is exceptionally close.
  if (scores.includes(-Infinity)) {
    if (best < 0.34) return p;
    const blend = Array.from(p.p, (v, i) => 0.42 * v + (idx === i ? 0.58 : 0));
    const b = blend.slice(1, 7).reduce((a, c) => a + c, 0);
    return {
      ...p,
      piece: classes[idx],
      confidence: blend[idx],
      empty: blend[0],
      b,
      w: 1 - b - blend[0],
    };
  }
  const weights = scores.map((s) => Math.exp((s - best) * 20));
  const total = weights.reduce((a, b) => a + b);
  const b = weights.slice(1, 7).reduce((a, b) => a + b) / total;
  const empty = weights[0] / total;
  return {
    ...p,
    piece: classes[idx],
    confidence: best < -0.1 ? 0 : 1 / total,
    empty,
    b,
    w: 1 - b - empty,
  };
}
