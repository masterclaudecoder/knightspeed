const fs = require("fs"),
  { locate, anchor, point } = require("./detector.cjs");
const dir = process.argv[2] + "/squares/";
let count = 0;
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json"))) {
  const [w, h] = JSON.parse(fs.readFileSync(dir + f)),
    g = fs.readFileSync(dir + f.replace(".json", ".gray"));
  const found = anchor(locate(g, w, h, null), g, w, h);
  if (!found) continue;
  const squares = [];
  for (let j = 0.5; j < 8; j++)
    for (let i = 0.5; i < 8; i++) {
      const c = point(found.grid, i, j);
      const e = point(found.grid, i + 1, j),
        s = point(found.grid, i, j + 1);
      const pitch = Math.sqrt(
        Math.abs((e[0] - c[0]) * (s[1] - c[1]) - (e[1] - c[1]) * (s[0] - c[0])),
      );
      squares.push([...c, pitch]);
    }
  fs.writeFileSync(dir + f.replace(".json", ".map"), JSON.stringify(squares));
  count++;
}
console.log(count);
