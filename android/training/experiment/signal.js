export function differences(a, b) {
  // Estimate the exposure and colour cast from the majority of squares.
  const bias = [0, 1].map(
    (k) => a.map((s, i) => s[34 + k] - b[i][34 + k]).sort((x, y) => x - y)[32],
  );
  const changes = a.map((s, i) => {
    let sum = 0;
    for (let k = 0; k < s.length; k += 2)
      sum +=
        Math.abs(s[k] - b[i][k] - bias[0]) +
        0.42 * Math.abs(s[k + 1] - b[i][k + 1] - bias[1]);
    return (2 * sum) / s.length;
  });
  const noise = [...changes].sort((a, b) => a - b)[32];
  return changes.map((n) => Math.max(0, n - noise));
}
// Census-style comparisons of subpatch means. Ignore near ties.
function flips(a, b) {
  let n = 0;
  for (let i = 0; i < 9; i++) {
    const u = a[i] - a[4],
      v = b[i] - b[4];
    if (u * v < 0 && Math.min(Math.abs(u), Math.abs(v)) > 3) n++;
  }
  return n;
}
const index = (s) => (8 - Number(s[1])) * 8 + s.charCodeAt(0) - 97;
// No square IDs, set names, opening, piece type or notation in the features.
export function features(move, before, after, diff, spatial) {
  const a = index(move.from),
    b = index(move.to);
  const out = [Number(move.flags.includes("c"))];
  for (const d of [diff, spatial]) {
    let extra = 0,
      total = 0;
    for (let i = 0; i < 64; i++)
      if (i !== a && i !== b) {
        extra = Math.max(extra, d[i]);
        total += d[i];
      }
    out.push(
      d[a],
      d[b],
      Math.min(d[a], d[b]),
      extra,
      d[a] / (extra + 1),
      d[b] / (extra + 1),
      (d[a] + d[b]) / (total + 1),
    );
  }
  for (const [x, y] of [
    [before[a], after[a]],
    [before[b], after[b]],
    [before[a], after[b]],
  ]) {
    out.push(
      Math.abs(x[34] - y[34]),
      Math.abs(x[35] - y[35]),
      x[68] - x[0],
      y[68] - y[0],
      Math.abs(x.texture[4] - y.texture[4]),
      Math.abs(x.texture[9] - y.texture[9]),
      flips(x.texture, y.texture),
    );
  }
  return out;
}
