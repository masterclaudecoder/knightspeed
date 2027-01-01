const assert = require("node:assert/strict");
const { buildSync } = require("esbuild");
const code = buildSync({
  entryPoints: ["src/classifier.js"],
  target: "node18",
  platform: "node",
  bundle: true,
  loader: { ".bin": "binary" },
  write: false,
}).outputFiles[0].text;
const mod = { exports: {} };
new Function("module", code)(mod);
const { predict, assisted } = mod.exports;
const frame = new Uint8Array(240 * 240).fill(160);
const prediction = predict(frame, 240, 240, [30, 0, 0, 0, 30, 0, 0, 0], 34);
assert.equal(prediction.p.length, 13);
assert.ok(Math.abs(prediction.p.reduce((a, b) => a + b) - 1) < 1e-6);
const moves = new (require("chess.js").Chess)().moves({ verbose: true });
const diff = Array(64).fill(0);
diff[52] = 30;
diff[36] = 10;
const white = { w: 0.93, b: 0.01, empty: 0.06 },
  empty = { w: 0.04, b: 0.01, empty: 0.95 };
const before = (i) => (i === 52 ? white : empty);
const after = (i) => (i === 36 ? white : empty);
assert.equal(assisted(diff, moves, before, after).lan, "e2e4");
assert.equal(assisted(diff, moves, before, before), undefined);
diff[44] = 11;
assert.equal(
  assisted(diff, moves, before, (i) => (i === 44 ? white : after(i))),
  undefined,
);
diff[28] = 28;
assert.equal(assisted(diff, moves, before, after), undefined);
console.log(
  "Classifier output, weak move, contradiction, ambiguity and extra change passed",
);
