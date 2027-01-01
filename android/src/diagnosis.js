// Report square changes separately from engine evaluations. A changed
// square can be a shadow, so describe evidence rather than claiming identity.
const name = (i) => "abcdefgh"[i % 8] + (8 - (i >> 3));
export function diagnose(diff, board, turn, moves, hint) {
  const side = turn === "w" ? "White" : "Black";
  const cells = diff
    .map((_, i) => i)
    .filter((i) => diff[i] >= Math.max(10, Math.max(...diff) * 0.22))
    .sort((a, b) => diff[b] - diff[a])
    .slice(0, 5);
  const result = (summary, detail) => ({ summary, detail, cells });
  if (hint) {
    cells.splice(
      0,
      cells.length,
      ...[hint.from, hint.to].map(
        (s) => (8 - Number(s[1])) * 8 + s.charCodeAt(0) - 97,
      ),
    );
    return result(
      "Review " + hint.from + " to " + hint.to,
      "Did " +
        side +
        " move from " +
        hint.from +
        " to " +
        hint.to +
        "? Review the move or put the pieces back.",
    );
  }
  if (!cells.length)
    return result("Check the grid", "Keep all four corners visible.");
  if (cells.length > 2)
    return result(
      "Several changes",
      "Add missing moves or restore amber squares.",
    );
  const [a, b] = cells;
  if (cells.length === 1)
    return result(
      "Only " + name(a) + " changed",
      "Check " + name(a) + " or enter the move.",
    );
  const own = cells.filter((i) => board[i]?.color === turn);
  if (own.length === 1) {
    const from = name(own[0]),
      to = name(own[0] === a ? b : a);
    if (!moves.some((m) => m.from === from && m.to === to))
      return {
        illegal: true,
        ...result(
          from + " to " + to + " is illegal",
          side +
            " cannot play " +
            from +
            " to " +
            to +
            " here. Restore or add a move.",
        ),
      };
  }
  if (!own.length && cells.some((i) => board[i]))
    return result(
      side + " to move",
      "Changes on " +
        name(a) +
        " and " +
        name(b) +
        " do not start on a " +
        side +
        " piece. Check the last move.",
    );
  return result(
    "Check " + name(a) + " and " + name(b),
    "Check " + name(a) + " and " + name(b) + ".",
  );
}
