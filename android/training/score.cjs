// node training/score.cjs frames/case replay.log [frames/case replay.log ...]
const fs = require("node:fs"),
  path = require("node:path");
const args = process.argv.slice(2);
if (!args.length || args.length % 2)
  throw new Error("Provide frame directory and log pairs");
const idle = new Set([
  "start",
  "collision",
  "restored",
  "shift",
  "reframe",
  "shadow",
  "bump",
  "missing",
  "fall",
  "displaced",
]);
while (args.length) {
  const dir = args.shift(),
    log = fs.readFileSync(args.shift(), "utf8");
  const truth = JSON.parse(fs.readFileSync(path.join(dir, "truth.json")));
  const expected = truth
    .filter((x) => x.label !== "hand" && !idle.has(x.label))
    .map((x) => x.label);
  const updates = [...log.matchAll(/^move (\d+) (.*)$/gm)].map(
    ([, frame, line]) => ({
      frame: +frame,
      moves: line.trim().split(/\s+/).filter(Boolean),
    }),
  );
  const locked = /^start /m.test(log),
    complete =
      log.includes("history:") && log.includes(" " + truth.at(-1).end + " {");
  const moves = updates.at(-1)?.moves || [];
  let count = 0;
  while (count < moves.length && moves[count] === expected[count]) count++;
  const phantom = updates.filter(({ frame }) =>
    idle.has(truth.find((t) => t.start <= frame && frame <= t.end)?.label),
  );
  const ok =
    locked &&
    complete &&
    count === moves.length &&
    count === expected.length &&
    !phantom.length;
  console.log(
    path.basename(dir),
    ok ? "PASS" : "FAIL",
    count + "/" + expected.length,
    "in order,",
    moves.length,
    "recorded,",
    phantom.length,
    "during disturbances or idle",
    !locked
      ? "no lock"
      : !complete
        ? "incomplete replay"
        : ok
          ? ""
          : "expected " +
            (expected[count] || "end") +
            ", got " +
            (moves[count] || "end"),
  );
  if (!ok) process.exitCode = 1;
}
