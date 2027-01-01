const fs = require("fs"),
  { Chess } = require("chess.js");
const dir = process.argv[2];
const lib = {};
for (const name of ["signal", "evidence"]) {
  const js = require("esbuild").buildSync({
    entryPoints: [
      (name === "signal" ? "training/experiment/" : "src/") + name + ".js",
    ],
    format: "cjs",
    write: false,
  });
  const mod = {};
  new Function("module", js.outputFiles[0].text)(mod);
  Object.assign(lib, mod.exports);
}
for (const f of fs
  .readdirSync(dir)
  .filter((f) => f.endsWith(".bin"))
  .sort()) {
  const buf = fs.readFileSync(dir + "/" + f);
  const raw = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
  let i = 0;
  function read() {
    return Array.from({ length: 64 }, () => {
      const blocks = [new Float32Array(81), new Float32Array(81)];
      const sorted = [[], []];
      for (let k = 0; k < 81; k++)
        for (let c = 0; c < 2; c++) {
          const v = (blocks[c][k] = raw[i++]);
          if (k % 9 > 0 && k % 9 < 8 && k >= 9 && k < 72) sorted[c].push(v);
        }
      sorted.forEach((ch) => ch.sort((a, b) => a - b));
      const s = Float32Array.from(
        { length: 70 },
        (_, j) => sorted[j % 2][7 + (j >> 1)],
      );
      s.texture = lib.texture(blocks);
      return s;
    });
  }
  for (const [row, [fen, san]] of JSON.parse(
    fs.readFileSync(dir + "/" + f.replace(".bin", ".json")),
  ).entries()) {
    const x = read(),
      y = read();
    const diff = lib.settledChanges(x, y, lib.differences(x, y)),
      spatial = lib.localChanges(x, y);
    const moves = new Chess(fen)
      .moves({ verbose: true })
      .filter((m) => !/[ekqp]/.test(m.flags));
    if (san && !moves.some((m) => m.san === san)) continue;
    for (const m of moves)
      console.log(
        JSON.stringify([
          f.slice(0, -4),
          row,
          Number(m.san === san),
          lib.features(m, x, y, diff, spatial),
        ]),
      );
  }
  if (i !== raw.length) throw Error(f);
}
