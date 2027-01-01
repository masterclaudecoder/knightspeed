// SVG uses square units. Stop short of the target so the piece stays legible.
const center = (s) => [s.charCodeAt(0) - 96.5, 8.5 - Number(s[1])];
export function arrow(from, to, paint, role, thin = false) {
  const [x, y] = center(from),
    [u, v] = center(to);
  const jump = Math.abs((x - u) * (y - v)) === 2;
  const elbow = jump ? (Math.abs(u - x) === 2 ? [u, y] : [x, v]) : [x, y];
  const a = Math.atan2(v - elbow[1], u - elbow[0]),
    t = Math.atan2((jump ? elbow[1] : v) - y, (jump ? elbow[0] : u) - x);
  const start = [x + 0.21 * Math.cos(t), y + 0.21 * Math.sin(t)];
  const end = [u - 0.38 * Math.cos(a), v - 0.38 * Math.sin(a)];
  const w = thin ? 0.152 : 0.218;
  return (
    '<g data-arrow="' +
    role +
    '" data-bend="' +
    jump +
    '"><title>' +
    from +
    " to " +
    to +
    '</title><polyline points="' +
    start.join(",") +
    " " +
    (jump ? elbow.join(",") + " " : "") +
    end.join(",") +
    '" stroke="' +
    paint +
    '" stroke-width="' +
    w +
    '" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path transform="translate(' +
    u +
    " " +
    v +
    ") rotate(" +
    (a * 180) / Math.PI +
    ')" stroke="none" fill="' +
    paint +
    '" d="M-.06 0 L-.48 -.26 L-.48 .26 Z"/></g>'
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
      arrows.push(arrow(hit.from, hit.to, "#d55743", "attack", true));
      if (arrows.length >= 3) break;
    }
  }
  arrows.push(
    arrow(
      move.from,
      move.to,
      isBest ? "#6eb034" : "#e1a032",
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
