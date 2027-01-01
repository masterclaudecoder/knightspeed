const fs = require("fs");
const {
  trackGrid,
  anchor,
  locate,
  fromCorners,
  quad,
  distance,
} = require("./detector.cjs");
const dir = process.argv[2] + "/wood/";
for (const method of ["old", "new"]) {
  let count = 0,
    accurate = 0,
    t = performance.now(),
    errors = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".map"))) {
    const pts = JSON.parse(fs.readFileSync(dir + f)),
      g = fs.readFileSync(dir + f.replace(".map", ".gray"));
    const previous = fromCorners(pts.map(([x, y]) => [x - 5, y + 3]));
    const a =
      (method === "new" && trackGrid(previous, g, 600, 450)) ||
      anchor(locate(g, 600, 450, previous, true), g, 600, 450);
    if (a) {
      count++;
      let error = Math.max(...quad(a.grid).map((p, i) => distance(p, pts[i])));
      errors.push(error);
      if (error < 8) accurate++;
    }
  }
  console.log({
    method,
    found: count,
    accurate,
    ms: performance.now() - t,
    medianCornerError: errors.sort((a, b) => a - b)[Math.floor(count / 2)],
  });
}
