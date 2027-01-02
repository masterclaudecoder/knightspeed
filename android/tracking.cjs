const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { buildSync } = require("esbuild");
const lib = {};
for (const name of ["rating", "evidence", "diagnosis", "lighting"]) {
  const js = buildSync({
    entryPoints: ["src/" + name + ".js"],
    format: "cjs",
    write: false,
  });
  const mod = {};
  new Function("module", js.outputFiles[0].text)(mod);
  Object.assign(lib, mod.exports);
}
const rows = Array.from({ length: 21 }, (_, i) => ({
  color: i % 2 ? "b" : "w",
  a: { eval: -100 * Math.floor(i / 2) },
}));
assert.equal(lib.estimate(rows.slice(0, 20), "w"), null);
assert(lib.estimate(rows, "w") < lib.estimate(rows, "b"));
assert.equal(lib.estimate(rows, "w", { mode: "suggest" }), null);
assert.equal(lib.estimate(rows, "w", { fen: "8/8/8/8/8/8/k7/7K w - - 0 1" }), null);
const rated = rows.map((r, i) => ({
  ...r,
  cpu: r.color === "b",
  time: { w: 60000 - 500 * i },
  a: { ...r.a, depth: i % 2, before: rows[i-1]?.a.eval },
}));
assert.equal(lib.estimate(rated, "b"), null);
assert.equal(lib.estimate(rated, "w"), lib.estimate(rows, "w"));
assert.equal(lib.estimate(rows, "w", { minutes: 3 }), lib.estimate(rows, "w"));
assert(lib.estimate(rated, "w", { minutes: 3 }) > lib.estimate(rated, "w", { minutes: 10 }));
assert.equal(lib.estimate(rated, "w", { minutes: 3, inc: 12 }), lib.estimate(rated, "w", { minutes: 10 }));
delete rated[4].a.before;
assert.equal(lib.estimate(rated, "w"), null);
rows[8].a = null;
assert.equal(lib.estimate(rows, "w"), null);
const game = new Chess();
const moves = game.moves({ verbose: true });
const board = game.board().flat();
const cells = (values) => Object.assign(Array(64).fill(0), values);
const knight = cells({ 45: 63, 37: 24, 62: 14 });
assert.equal(lib.rankedMove(knight, knight, moves, board, false)?.san, "Nf3");
const competing = cells({ 45: 63, 37: 24, 62: 14, 53: 13 });
assert.equal(
  lib.rankedMove(competing, competing, moves, board, false),
  undefined,
);
assert.equal(
  lib.rankedMove(competing, competing, moves, board, true)?.san,
  "Nf3",
);
assert.equal(
  lib.diagnose(cells({ 52: 60, 28: 59 }), board, "w", moves).illegal,
  true,
);
assert.equal(
  lib.diagnose(cells({ 52: 60, 36: 59 }), board, "w", moves).illegal,
  undefined,
);
assert.equal(lib.covered(cells({ 2: 50, 3: 50, 4: 50, 5: 50, 6: 50 })), true);
const pixels = new Uint8ClampedArray(64 * 64 * 4).fill(30);
assert.equal(lib.normalize(pixels, 64, 64, false), 3.6);
assert.equal(pixels[3], 30);
assert.equal(pixels[4], 108);
pixels.fill(200);
assert.equal(lib.normalize(pixels, 64, 64, false), 1);
assert.equal(lib.canLight({}), false);
console.log(
  "Rating sample size, shadows, legal moves, low light and occlusion passed",
);
const end = new Chess();
for (const san of "e4 c5 Nf3 e6 e5 Nc6 c3 f6 d4 fxe5 dxe5 a6 Bd3 h5 Nbd2 b5 c4 b4 Nb3 Nd4 Nxc5 Nxf3+ Qxf3 Bxc5".split(
  " ",
))
  end.move(san);
const first = end.move("Bg6+");
const replies = end.moves({ verbose: true });
const both = cells({ 4: 87, 43: 62, 22: 49, 35: 18, 12: 15 });
assert.equal(lib.forcedPair(first, replies, both, both)?.[1].san, "Ke7");
assert.equal(lib.forcedPair(first, replies, both, cells({ 4: 87 })), undefined);
end.move("Ke7");
const options = end.moves({ verbose: true });
const shadow = options.find((m) => m.san === "Qf4");
const samples = () => Array.from({ length: 64 }, () => new Float32Array(35));
const before = samples(),
  after = samples();
after[37][34] = 17;
const adjusted = lib.alongRay(
  shadow,
  options,
  cells({ 45: 72, 37: 20, 13: 5 }),
  cells({ 45: 49, 37: 23, 13: 42 }),
  before,
  after,
);
assert.equal(adjusted.san, "Qf7#");
console.log("Forced reply and same-file shadow passed");

const open = new Chess();
for (const san of ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"]) open.move(san);
const choices = open.moves({ verbose: true });
const castle = cells({ 60: 10, 62: 10, 63: 65, 61: 65 });
const pattern = cells({ 60: 20, 62: 14, 63: 57, 61: 56 });
assert.equal(lib.castleEvidence(choices, castle, pattern)?.san, "O-O");
for (const i of [60, 62, 63, 61]) {
  const ordinary = castle.slice();
  ordinary[i] = 2;
  assert.equal(lib.castleEvidence(choices, ordinary, pattern), undefined);
}
assert.equal(lib.castleEvidence(choices, castle, castle), undefined);
console.log("Low-contrast castling requires four changed squares");
const patches = () => Array.from({ length: 64 }, () => new Float32Array(70));
const prior = patches(),
  current = patches();
prior[60][68] = 20;
current[62][68] = 20;
assert.equal(
  lib.castleEvidence(choices, castle, castle, prior, current)?.san,
  "O-O",
);
current[62][68] = 0;
assert.equal(
  lib.castleEvidence(choices, castle, castle, prior, current),
  undefined,
);
prior[4][34] = 20;
prior[12][34] = 150;
current[12][34] = 23;
const arrival = cells({ 12: 124 });
assert.equal(
  lib.forcedArrival(replies, arrival, arrival, prior, current),
  undefined,
);
assert.equal(
  lib.forcedArrival(replies, arrival, cells({ 4: 17, 12: 53 }), prior, current)
    ?.san,
  "Ke7",
);
const relocated = cells({ 52: 89, 36: 95, 61: 20 });
assert(!lib.samePosition(board, moves, prior, current, relocated));
console.log("Reframing, castling and forced move safeguards passed");
{
  const x = patches(),
    y = patches();
  const candidates = [{ from: "e7", to: "b4", flags: "n" }];
  const depth = [0, 0, 0, 0, 0, 0, 0.01, 0.03];
  const d = cells({ 12: 14, 33: 18, 41: 139 });
  x[12][34] = y[33][34] = 29;
  x[12][35] = y[33][35] = 45;
  x[33][34] = y[12][34] = 36;
  x[33][35] = y[12][35] = 16;
  const projected = (map, choices = candidates) =>
    lib.projectedTransfer(choices, map, d, d, x, y);
  assert.equal(projected(depth), candidates[0]);
  assert.equal(projected(depth.map((v) => -v)), undefined);
  assert.equal(projected(depth.map(() => 0)), undefined);
  assert.equal(projected(depth, candidates.concat(candidates)), undefined);
  y[33][35] = 2;
  assert.equal(projected(depth), undefined);
  console.log("Projection requires a unique transfer in the camera direction");
}
// Qf3, Nf3 and f3 share a destination. A shadow changes f2 more than
// the queen's source, but only d1 returned to bare board.
{
  const game = new Chess();
  game.move("e4");
  game.move("e5");
  const moves = game.moves({ verbose: true }),
    board = game.board().flat();
  const sample = (t) =>
    Object.assign(Array(69).fill(t), { texture: Array(20).fill(t) });
  const frame = () => board.map((p) => sample(p ? 155 : 197));
  const before = frame(),
    after = frame(),
    diff = Array(64).fill(0);
  before[59] = sample(174);
  after[59] = sample(197);
  after[45] = sample(174);
  after[53] = sample(140);
  diff[53] = 22;
  diff[59] = diff[45] = 13;
  const pawn = moves.find((m) => m.lan === "f2f3");
  assert.equal(
    lib.resolveOrigin(pawn, moves, board, before, after, diff, diff).lan,
    "d1f3",
  );
  before[59] = sample(190);
  after[45] = sample(190);
  after[53] = before[53];
  diff[53] = 0;
  diff[59] = diff[45] = 7;
  assert.equal(
    lib.resolveOrigin(null, moves, board, before, after, diff, diff).lan,
    "d1f3",
  );
  after[59] = before[59];
  assert(!lib.resolveOrigin(null, moves, board, before, after, diff, diff));
  console.log(
    "Queen and pawn competing sources, faint departure and unchanged origin passed",
  );
}
// A moving rim should not veto two faint but steady centres. A third
// actual centre change must still prevent acceptance.
{
  const before = Array.from({ length: 64 }, () => ({
    texture: Array(20).fill(0),
  }));
  const after = structuredClone(before);
  after[55].texture[4] = -11;
  after[39].texture[4] = 11;
  const noise = cells({ 39: 5.8, 55: 4.6, 56: 4.9, 58: 3.3 });
  const changes = () => lib.settledChanges(before, after, noise);
  assert.equal(changes()[56], 0);
  assert.equal(
    lib.faintPair(changes(), cells({ 39: 8, 55: 8, 56: 9, 58: 4 }), () => moves)
      ?.san,
    "h4",
  );
  after[56].texture[4] = 8;
  assert.deepEqual(changes(), noise);
  after[55].texture[4] = after[56].texture[4] = 0;
  assert.deepEqual(changes(), noise);
}
