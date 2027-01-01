const pieces = {
  k: "king",
  q: "queen",
  b: "bishop",
  n: "knight",
  r: "rook",
  p: "pawn",
};
export function undoInstructions(m) {
  const rank = m.from[1],
    other = m.color === "w" ? "b" : "w";
  const line = (color, type, text) =>
    '<div class="restoreStep"><img alt="' +
    (color === "w" ? "White" : "Black") +
    " " +
    pieces[type] +
    '" src="' +
    color +
    type.toUpperCase() +
    '.png">' +
    text +
    "</div>";
  let steps = m.promotion
    ? line(
        m.color,
        "p",
        "Remove " +
          pieces[m.promotion] +
          " from " +
          m.to +
          ". Put pawn on " +
          m.from +
          ".",
      )
    : line(
        m.color,
        m.piece,
        "Return " + pieces[m.piece] + " from " + m.to + " to " + m.from,
      );
  if (m.captured)
    steps += line(
      other,
      m.captured,
      "Restore " +
        pieces[m.captured] +
        " on " +
        (m.flags.includes("e") ? m.to[0] + rank : m.to),
    );
  if (m.flags.includes("k"))
    steps += line(m.color, "r", "Return rook from f" + rank + " to h" + rank);
  if (m.flags.includes("q"))
    steps += line(m.color, "r", "Return rook from d" + rank + " to a" + rank);
  return steps;
}
