import { Chess } from "chess.js";
import { arrow } from "./arrows";
import { idea } from "./analysis";

// Original short notes. References and the matching criteria are in README.
export const historyNotes = {
  spanish: [
    "Ruy López, 1561",
    "López recommended attacking the knight on c6. That puts pressure on the pawn it guards on e5.",
  ],
  smother: [
    "Lucena, 1497",
    "Lucena printed this mating pattern centuries before it became known as Philidor’s legacy.",
  ],
  catch: [
    "Richard Réti, 1921",
    "In Réti’s study, one diagonal king move helped a pawn advance while chasing the other pawn.",
  ],
};
const files = "abcdefgh";
const pieceNames = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};
const square = (x, y) => files[x] + y;
const pieces = (b) => b.board().flat().filter(Boolean);
function blockedIn(board, king) {
  const x = files.indexOf(king[0]),
    y = +king[1];
  for (let a = x - 1; a <= x + 1; a++)
    for (let b = y - 1; b <= y + 1; b++) {
      if (a < 0 || a > 7 || b < 1 || b > 8 || (a === x && b === y)) continue;
      if (board.get(square(a, b))?.color !== board.turn()) return false;
    }
  return true;
}
function mateDetails(m) {
  const b = new Chess(m.after),
    king = pieces(b).find((p) => p.type === "k" && p.color === b.turn()).square;
  const checks = b.attackers(king, m.color);
  const paths = checks
    .map((from) => arrow(from, king, "#d65941", "check", true))
    .join("");
  const start = checks[0];
  const checker = b.get(start);
  let text, note;
  if (checks.length > 1)
    text =
      "Two pieces check the king on " +
      king +
      ". There’s no safe square to run to.";
  else if (checker.type === "n" && blockedIn(b, king)) {
    text =
      "The king’s own pieces trap it on " +
      king +
      ". A knight’s check can’t be blocked.";
    note = historyNotes.smother;
  } else {
    const support = b.attackers(start, m.color).find((s) => s !== king);
    const dx = files.indexOf(king[0]) - files.indexOf(start[0]),
      dy = +king[1] - Number(start[1]);
    const line = [];
    if ("qrb".includes(checker.type))
      for (let i = 1; i < Math.max(Math.abs(dx), Math.abs(dy)); i++)
        line.push(
          square(
            files.indexOf(start[0]) + i * Math.sign(dx),
            Number(start[1]) + i * Math.sign(dy),
          ),
        );
    if (support && Math.max(Math.abs(dx), Math.abs(dy)) === 1) {
      text =
        "The " +
        pieceNames[b.get(support).type] +
        " on " +
        support +
        " guards " +
        start +
        ", so the king can’t take the " +
        pieceNames[checker.type] +
        ".";
    } else if (line.length) {
      text =
        "The " +
        pieceNames[checker.type] +
        " checks along " +
        start +
        " to " +
        king +
        ". No piece can block the line.";
    } else
      text =
        "The " +
        pieceNames[checker.type] +
        " on " +
        start +
        " can’t be taken. The king has no safe square.";
    // Match the exact two-move position, including either f-pawn push and move order.
    if (
      m.color === "b" &&
      m.lan === "d8h4" &&
      king === "e1" &&
      +m.before.split(" ")[5] === 2
    ) {
      const isFool = ["f3", "f4"].some((f) =>
        ["e6", "e5"].some((e) => {
          const ref = new Chess();
          for (const san of [f, e, "g4", "Qh4#"]) ref.move(san);
          return ref.fen().split(" ")[0] === b.fen().split(" ")[0];
        }),
      );
      if (isFool) {
        text =
          "The queen checks through g3 and f2. White can’t block the diagonal.";
        note = [
          "Fool’s mate, 1656",
          "In Francis Beale’s book, Black moved first and White gave mate.",
        ];
      }
    }
  }
  return { king, paths, text, note };
}
export function solutionDetails(m) {
  if (m.san.endsWith("#")) return mateDetails(m);
  const text =
    idea(m) ||
    "The " +
      pieceNames[m.piece] +
      " moves from " +
      m.from +
      " to " +
      m.to +
      ".";
  return { text, paths: arrow(m.from, m.to, "#548329", "solution", true) };
}
export function moveOverlay(details, c) {
  if (!details?.paths) return "";
  return (
    '<svg class="practiceLine" aria-hidden="true" viewBox="0 0 8 8"><g transform="rotate(' +
    (c === "b" ? 180 : 0) +
    ' 4 4)">' +
    details.paths +
    "</g></svg>"
  );
}
