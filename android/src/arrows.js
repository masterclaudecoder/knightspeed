// SVG uses square units. Stop short of the target so the piece stays legible.
const center = (s) => [s.charCodeAt(0) - 96.5, 8.5 - Number(s[1])];
function arrow(from, to, paint, role, thin = false) {
  const [x, y] = center(from),
    [u, v] = center(to);
  const angle = (Math.atan2(v - y, u - x) * 180) / Math.PI;
  const end = Math.hypot(u - x, v - y) - 0.14,
    base = end - (thin ? 0.26 : 0.31);
  const w = thin ? 0.052 : 0.077;
  return (
    '<g data-arrow="' +
    role +
    '" transform="translate(' +
    x +
    " " +
    y +
    ") rotate(" +
    angle +
    ')"><title>' +
    from +
    " to " +
    to +
    '</title><path fill="' +
    paint +
    '" d="M.21 ' +
    -w +
    "H" +
    base +
    "v-" +
    w * 1.6 +
    "L" +
    end +
    " 0 " +
    base +
    " " +
    w * 2.6 +
    "V" +
    w +
    'H.21Z"/></g>'
  );
}
export function drawLine(grid, board, move, isBest, threats) {
  const roles = { q: 9, r: 5, b: 3, n: 3, p: 1 };
  const replies = board.moves({ verbose: true });
  const attacked = new Set();
  const hits = replies
    .filter((m) => m.captured)
    .sort((a, b) => roles[b.captured] - roles[a.captured]);
  const arrows = [];
  if (threats) {
    for (const hit of hits) {
      if (attacked.has(hit.to)) continue;
      attacked.add(hit.to);
      arrows.push(arrow(hit.from, hit.to, "#ff6458", "attack", true));
      if (arrows.length >= 3) break;
    }
  }
  arrows.push(
    arrow(
      move.from,
      move.to,
      isBest ? "#a8ea4a" : "#58c7ff",
      isBest ? "best" : "played",
    ),
  );
  grid.insertAdjacentHTML(
    "beforeend",
    '<svg class="lines" viewBox="0 0 8 8" aria-label="' +
      (isBest ? "Best" : "Played") +
      " move from " +
      move.from +
      " to " +
      move.to +
      '">' +
      arrows.join("") +
      "</svg>",
  );
  return hits.length;
}
