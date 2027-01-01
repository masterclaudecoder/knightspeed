// Evaluate phone inference using projected squares and approximate photo labels.
const fs = require("fs"),
  path = require("path");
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
const { predict, infer } = mod.exports;
const root = process.argv[2];
const [input, expected] = JSON.parse(
  fs.readFileSync(path.join(root, "check.json")),
);
const actual = infer(input);
const error = Math.max(...expected.map((x, i) => Math.abs(x - actual[i])));
if (!(error < 1e-4)) throw Error("Export mismatch " + error);
console.log("Maximum logit error", error);
let count = 0,
  exact = 0,
  side = 0,
  occupied = 0,
  occupiedExact = 0;
for (const [name, cells] of JSON.parse(
  fs.readFileSync(path.join(root, "grid-eval.json")),
)) {
  const p = path.join(root, "squares", name);
  const g = fs.readFileSync(p + ".gray");
  const [w, h] = JSON.parse(fs.readFileSync(p + ".json"));
  for (const [x, y, s, label] of cells) {
    const map = [s, 0, x - 0.5 * s, 0, s, y - 0.5 * s, 0, 0];
    const { piece } = predict(g, w, h, map, 0);
    count++;
    exact += piece === label;
    side += piece[0] === label[0];
    if (label) {
      occupied++;
      occupiedExact += piece === label;
    }
  }
}
console.log({ count, exact, side, occupied, occupiedExact });
