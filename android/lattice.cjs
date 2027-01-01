const assert = require("node:assert/strict");
const { buildSync } = require("esbuild");
const mod = { exports: {} };
new Function(
  "module",
  buildSync({
    entryPoints: [process.argv[2] || "src/grid.js"],
    bundle: true,
    platform: "node",
    write: false,
  }).outputFiles[0].text,
)(mod);
const {
  fromCorners,
  quad,
  distance,
  point,
  anchor,
  locate,
  rotate,
  trackGrid,
  startingTurn,
  openingGrid,
  recoverWindow,
} = mod.exports;
const w = 560,
  h = 600;
function sample(angle, dx = 0) {
  const a = (angle * Math.PI) / 180;
  const corners = [
    [-151, -143],
    [146, -142],
    [169, 161],
    [-161, 164],
  ].map(([x, y]) => [
    280 + dx + x * Math.cos(a) - y * Math.sin(a),
    300 + y * Math.cos(a) + x * Math.sin(a),
  ]);
  const grid = fromCorners(corners);
  const gray = new Uint8Array(w * h);
  let seed = 497;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [a, b, c, d, e, f, g, j] = grid,
        A = a - x * g,
        B = b - x * j,
        D = d - y * g,
        E = e - y * j,
        z = A * E - B * D;
      const u = ((x - c) * E - (y - f) * B) / z,
        v = ((y - f) * A - (x - c) * D) / z;
      const i = Math.floor(u),
        k = Math.floor(v),
        px = u - i - 0.5,
        py = v - k - 0.5;
      let n = 111;
      if (u > -0.73 && u < 8.73 && v > -0.73 && v < 8.73) {
        const inside = i >= 0 && i < 8 && k >= 0 && k < 8;
        n = inside ? ((i + k) % 2 ? 137 : 224) : 213;
        if (
          Math.max(Math.abs(px), Math.abs(py)) > 0.47 ||
          Math.max(Math.abs(u - 4), Math.abs(v - 4)) > 4.67
        )
          n = 32;
        if (!inside && Math.abs(px) < 0.11 && Math.abs(py) < 0.14) n = 49;
        if (
          inside &&
          (k < 2 || k > 5 || (k === 4 && i === 4)) &&
          !(k === 6 && i === 4) &&
          Math.hypot(px, py + 0.09) < 0.33
        )
          n = k < 2 ? 32 : 171;
      }
      seed = (seed * 16807) % 2147483647;
      gray[y * w + x] = n + (seed % 17) - 8;
    }
  return { grid, gray };
}
const err = (m, t) =>
  m ? Math.max(...quad(m).map((p, i) => distance(p, quad(t)[i]))) : Infinity;
let correct = 0,
  all = 0,
  cold = 0,
  ms = 0,
  fast = 0;
for (const angle of [-6, 0, 13, 31, 42, 60, 88, 128, 172, 221, 265, 321]) {
  const { gray, grid } = sample(angle);
  for (const [a, b] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [0, -1],
    [-1, 0],
    [1, -1],
    [0.12, 1.14],
    [-1.12, -0.14],
  ]) {
    const shifted = fromCorners(
      [
        [0, 0],
        [8, 0],
        [8, 8],
        [0, 8],
      ].map(([x, y]) => point(grid, x + a, y + b)),
    );
    const lock =
      trackGrid?.(shifted, gray, w, h) || anchor(shifted, gray, w, h);
    if (lock?.light && err(lock.grid, grid) < 5) correct++;
    all++;
  }
  const seed = locate(gray, w, h, null, true);
  const raw =
    (seed && trackGrid?.(seed, gray, w, h)) || anchor(seed, gray, w, h);
  if (startingTurn)
    for (let k = 0; k < 4; k++) {
      const oriented = rotate(grid, k);
      assert.equal(startingTurn(oriented, gray, w, k % 2 === 0), (4 - k) % 4);
    }
  if (raw && [0, 1, 2, 3].some((i) => err(rotate(raw.grid, i), grid) < 10))
    cold++;

  if (openingGrid) {
    // Rotate only the chequers underneath a standard piece layout.
    const reverse = gray.slice();
    for (let i = 0; i < reverse.length; i++) {
      const n = reverse[i];
      if (n >= 129 && n <= 145) reverse[i] += 87;
      else if (n >= 216 && n <= 232) reverse[i] -= 87;
    }
    const reference = Array.from({ length: 64 }, (_, i) => {
      const [x, y] = point(grid, (i % 8) + 0.5, (i >> 3) + 0.5);
      return { 34: reverse[Math.floor(y) * w + Math.floor(x)] };
    });
    for (let turn = 0; turn < 4; turn++) {
      const original = rotate(grid, turn);
      const result = openingGrid({ grid: original }, reverse, w, h);
      assert(
        result && err(rotate(result.grid, result.turn), grid) < 2,
        "home rows with reversed chequers",
      );
    }
    const shifted = fromCorners(
      [
        [1, 0],
        [9, 0],
        [9, 8],
        [1, 8],
      ].map((p) => point(grid, ...p)),
    );
    assert(
      err(recoverWindow(shifted, reverse, w, h, reference), grid) < 2,
      "one-file jump",
    );
  }
  const begin = performance.now();
  for (const [dx, dy] of [
    [-7, 4],
    [5, -3],
    [3, 6],
    [1, -7],
    [-5, -6],
    [7, 2],
  ]) {
    const previous = fromCorners(quad(grid).map(([x, y]) => [x + dx, y + dy]));
    const found =
      trackGrid?.(previous, gray, w, h) ||
      anchor(locate(gray, w, h, previous, true), gray, w, h);
    if (err(found?.grid, grid) < 6) fast++;
  }
  ms += performance.now() - begin;
}
console.log({ correct, all, cold, fast, msPerFrame: ms / 72 });

if (!process.argv[2]) {
  assert.equal(correct, all);
  assert.equal(cold, 12);
  assert.equal(fast, 72);
  assert.equal(trackGrid(sample(0).grid, new Uint8Array(w * h), w, h), null);
}
