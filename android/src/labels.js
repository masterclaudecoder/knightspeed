// Constrained OCR for the four coordinate strips. Work in rectified square
// coordinates so camera roll and perspective don't rotate individual letters.
import { point, rotate } from "./grid";
const N = 12;
let library;
function normalize(pixels, size) {
  let left = size,
    top = size,
    right = 0,
    bottom = 0,
    n = 0;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (!pixels[y * size + x]) continue;
      n++;
      left = Math.min(x, left);
      right = Math.max(x, right);
      top = Math.min(y, top);
      bottom = Math.max(y, bottom);
    }
  if (
    n < size * size * 0.034 ||
    n > size * size * 0.58 ||
    right - left < 2 ||
    bottom - top < 2
  )
    return;
  const v = new Float32Array(N * N);
  const w = right - left + 1,
    h = bottom - top + 1;
  // Rasterize a soft occupancy mask and normalize for weight.
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      if (!pixels[y * size + x]) continue;
      const i = ((x - left + 0.5) * N) / w - 0.5,
        j = ((y - top + 0.5) * N) / h - 0.5;
      for (
        let b = Math.max(0, Math.floor(j) - 1);
        b <= Math.min(N - 1, j + 2);
        b++
      )
        for (
          let a = Math.max(0, Math.floor(i) - 1);
          a <= Math.min(N - 1, i + 2);
          a++
        )
          v[b * N + a] +=
            Math.max(0, 1.8 - Math.abs(i - a)) *
            Math.max(0, 1.8 - Math.abs(j - b));
    }
  let l = 0;
  for (let i = 0; i < v.length; i++) {
    v[i] = Math.min(1, (v[i] * N * N) / (5 * w * h));
    l += v[i] * v[i];
  }
  for (let i = 0; i < v.length; i++) v[i] /= Math.sqrt(l);
  return v;
}
function fonts() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 48;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  c.textAlign = "center";
  c.textBaseline = "middle";
  const glyphs = {};
  for (const letter of "ABCDEFGH12345678") {
    const variants = (glyphs[letter] = []);
    for (const font of ["serif", "sans-serif", "monospace"])
      for (const weight of [400, 700]) {
        c.clearRect(0, 0, 48, 48);
        c.font = weight + " 36px " + font;
        c.fillText(letter, 24, 24);
        const data = c.getImageData(0, 0, 48, 48).data;
        const mask = Uint8Array.from(
          { length: 48 * 48 },
          (_, i) => data[4 * i + 3] > 88,
        );
        const v = normalize(mask, 48);
        if (v) variants.push(v);
      }
  }
  return glyphs;
}
function read(g, w, h, map, i) {
  const size = 20,
    gray = new Uint8Array(size * size);
  let sum = 0,
    lo = 255;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [a, b] = point(
        map,
        i + 0.5 + (x - 9.5) * 0.026,
        -0.32 + (y - 9.5) * 0.023,
      );
      if (a < 0 || b < 0 || a >= w || b >= h) return;
      const n = g[Math.floor(b) * w + Math.floor(a)];
      gray[y * size + x] = n;
      sum += n;
      lo = Math.min(lo, n);
    }
  const mean = sum / gray.length;
  if (mean - lo < 38) return;
  const cutoff = mean - 0.35 * (mean - lo);
  const binary = gray.map((n) => (n < cutoff ? 1 : 0));
  // Exclude grid strokes that run across the crop.
  for (let i = 0; i < size; i++) {
    let row = 0,
      col = 0;
    for (let j = 0; j < size; j++) {
      row += binary[i * size + j];
      col += binary[j * size + i];
    }
    if (row > 17) binary.fill(0, i * size, i * size + size);
    if (col > 17) for (let j = 0; j < size; j++) binary[j * size + i] = 0;
  }
  return normalize(binary, size);
}
function spin(v) {
  const out = new Float32Array(v.length);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) out[x * N + N - 1 - y] = v[y * N + x];
  return out;
}
function similarity(v, char) {
  let best = 0;
  for (const ref of library[char]) {
    let dot = 0;
    for (let i = 0; i < v.length; i++) dot += ref[i] * v[i];
    if (dot > best) best = dot;
  }
  return best;
}
const sequences = ["ABCDEFGH", "87654321", "HGFEDCBA", "12345678"];
export function readLabels(g, w, h, grid) {
  library ??= fonts();
  const totals = [0, 0, 0, 0];
  let count = 0,
    sides = 0;
  for (let edge = 0; edge < 4; edge++) {
    const map = rotate(grid, edge);
    const scores = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    let seen = 0;
    for (let i = 0; i < 8; i++) {
      let glyph = read(g, w, h, map, i);
      if (!glyph) continue;
      seen++;
      for (let angle = 0; angle < 4; angle++) {
        for (let s = 0; s < 4; s++)
          scores[s][angle] += similarity(glyph, sequences[s][i]);
        glyph = spin(glyph);
      }
    }
    if (seen < 4) continue;
    const values = scores.map((a) => Math.max(...a));
    if (Math.max(...values) / seen < 0.72) continue;
    count += seen;
    sides++;
    for (let n = 0; n < 4; n++) totals[n] += values[(edge - n + 4) % 4];
  }
  const order = [0, 1, 2, 3].sort((a, b) => totals[b] - totals[a]);
  const margin = (totals[order[0]] - totals[order[1]]) / (count || 1);
  if (
    sides >= 2 &&
    count >= 10 &&
    margin > 0.019 &&
    totals[order[0]] / count > 0.76
  )
    return { turn: order[0], margin, count };
}

// Retain only the normalized label shapes for the current capture session.
// They can disambiguate stylised lettering absent from the bundled templates.
export function fingerprint(g, w, h, grid) {
  return [0, 1, 2, 3].map((n) => {
    const map = rotate(grid, n);
    return Array.from({ length: 8 }, (_, i) => read(g, w, h, map, i));
  });
}
export function compareEdges(reference, current) {
  const scores = [0, 1, 2, 3]
    .map((turn) => {
      let total = 0,
        count = 0,
        sides = 0;
      for (let edge = 0; edge < 4; edge++) {
        let matched = 0;
        for (let i = 0; i < 8; i++) {
          const a = reference[edge][i],
            b = current[(edge + turn) % 4][i];
          if (!a || !b) continue;
          let dot = 0;
          for (let k = 0; k < a.length; k++) dot += a[k] * b[k];
          total += dot;
          matched++;
          count++;
        }
        if (matched >= 3) sides++;
      }
      return {
        turn,
        count,
        score: count >= 10 && sides >= 2 ? total / count : 0,
      };
    })
    .sort((a, b) => b.score - a.score);
  if (scores[0].score > 0.82 && scores[0].score - scores[1].score > 0.037)
    return scores[0].turn;
}
