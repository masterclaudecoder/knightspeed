const fs = require("fs"),
  { fromCorners } = require("./detector.cjs");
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
const { predict, learn, personalize } = mod.exports;
const dir = process.argv[2] + "/wood/";
function load(name) {
  const g = fs.readFileSync(dir + name + ".gray"),
    { fen, white_turn: w } = JSON.parse(fs.readFileSync(dir + name + ".json"));
  const grid = fromCorners(JSON.parse(fs.readFileSync(dir + name + ".map")));
  const labels = fen
    .replaceAll("/", "")
    .replace(/[1-8]/g, (x) => ".".repeat(+x))
    .split("")
    .map((x) =>
      x === "." ? "" : (x.toUpperCase() === x ? "w" : "b") + x.toUpperCase(),
    );
  return Array.from({ length: 64 }, (_, i) => ({
    ...predict(g, 600, 450, grid, i),
    label: labels[w ? i : 63 - i],
    i,
  }));
}
const refs = ["white", "black"].map(load);
const tests = fs
  .readdirSync(dir)
  .filter((x) => /^\d+.json/.test(x))
  .map((x) => load(x.split(".")[0]));

const profiles = refs.map((view) =>
  learn(
    view,
    view.map((p) => p.label),
  ),
);
for (const views of [[], [profiles[0]], profiles]) {
  const examples = views.flat();
  let count = 0,
    exact = 0,
    side = 0,
    occupied = 0,
    occupiedExact = 0;
  for (const p of tests.flat()) {
    const { piece } = personalize(p, examples);
    count++;
    exact += piece === p.label;
    side += piece[0] === p.label[0];
    if (p.label) {
      occupied++;
      occupiedExact += piece === p.label;
    }
  }
  console.log({
    views: views.length,
    count,
    exact,
    side,
    occupied,
    occupiedExact,
  });
}
