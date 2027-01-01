import { Chess } from "chess.js";
// A small offline repertoire, indexed by position so transpositions work.
const openings = new Set();
function key(fen) {
  return fen.split(" ").slice(0, 4).join(" ");
}
for (const line of [
  "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6",
  "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4",
  "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5",
  "e4 e5 Nf3 Nc6 d4 exd4 Nxd4",
  "e4 e5 Nf3 Nf6 Nxe5 d6",
  "e4 e5 Nc3 Nf6",
  "e4 e5 f4 exf4 Nf3",
  "e4 e5 Nf3 d6 d4",
  "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6",
  "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4",
  "e4 c5 Nf3 e6 d4 cxd4",
  "e4 e6 d4 d5 Nc3 Bb4",
  "e4 e6 d4 d5 e5 c5",
  "e4 c6 d4 d5 e5 Bf5",
  "e4 c6 d4 d5 Nc3 dxe4",
  "e4 d5 exd5 Qxd5 Nc3",
  "e4 d6 d4 Nf6 Nc3 g6",
  "e4 Nf6 e5 Nd5",
  "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7",
  "d4 d5 c4 c6 Nf3 Nf6",
  "d4 d5 c4 dxc4 Nf3",
  "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6",
  "d4 Nf6 c4 e6 Nc3 Bb4",
  "d4 Nf6 c4 e6 Nf3 b6",
  "d4 Nf6 Nf3 d5 Bf4",
  "d4 d5 Bf4 Nf6 e3",
  "d4 d5 Nf3 Nf6 Bf4",
  "d4 f5 c4",
  "c4 e5 Nc3 Nf6",
  "c4 c5 Nc3",
  "Nf3 d5 c4",
  "Nf3 Nf6 g3",
  "b3 e5 Bb2",
  "g3 d5 Bg2",
]) {
  const b = new Chess();
  for (const san of line.split(" ")) {
    const m = b.move(san);
    openings.add(key(m.before) + m.lan);
  }
}
const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
function offer(m) {
  const value = values[m.piece] - (values[m.captured] || 0);
  if (m.piece === "k" || value < 2) return false;
  const board = new Chess(m.after);
  return board
    .moves({ verbose: true })
    .some(
      (r) =>
        r.to === m.to &&
        r.captured &&
        (value - values[r.piece] >= 2 || !board.isAttacked(m.to, m.color)),
    );
}
export function classify(m, best, before, after, loss, motif, bestMotif) {
  if (new Chess(m.before).moves().length === 1) return "Forced";
  if (openings.has(key(m.before) + m.lan)) return "Book";
  const top = best.lan === m.lan || m.san.endsWith("#");
  const score = -after.score;
  const alternative = before.second ?? before.score;
  if ((top || loss <= 25) && score >= -60 && alternative < 250 && offer(m))
    return "Brilliant";
  if (
    top &&
    before.score - alternative >= 145 &&
    alternative < 110 &&
    before.score >= -65
  )
    return "Great";
  if (top) return "Best";
  if (before.score >= 175 && score <= 55 && score >= -90) return "Miss";
  if (
    loss >= 35 &&
    loss < 150 &&
    !m.captured &&
    motif !== bestMotif &&
    ["Fork", "Discovered check"].includes(motif)
  )
    return "Tricky";
  if (loss >= 35 && loss < 150 && offer(m) && !offer(best)) return "Tricky";
  return loss < 35
    ? "Excellent"
    : loss < 75
      ? "Good"
      : loss < 150
        ? "Inaccuracy"
        : loss < 300
          ? "Mistake"
          : "Blunder";
}
