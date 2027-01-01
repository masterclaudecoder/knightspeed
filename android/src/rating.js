// Coefficients from training/rating.py. Use the same White-relative,
// adjacent position evaluations as the annotated training games.
export function estimate(list, color) {
  const losses = [];
  for (let i = 1; i < list.length; i++) {
    const { color: side, a } = list[i],
      prior = list[i - 1].a;
    if (
      side !== color ||
      !Number.isFinite(a?.eval) ||
      !Number.isFinite(prior?.eval) ||
      a.engine !== prior.engine ||
      a.edition !== prior.edition ||
      a.depth !== prior.depth
    )
      continue;
    losses.push(
      Math.min(
        500,
        Math.max(0, (prior.eval - a.eval) * (side === "w" ? 1 : -1)),
      ),
    );
  }
  const n = losses.length;
  if (n < 10) return null;
  const sumLog = (xs) => xs.reduce((s, x) => s + Math.log1p(x / 25), 0);
  const rating =
    2040.88130868 -
    (85.85681138 * sumLog(losses)) / n -
    (478.18126242 * losses.filter((x) => x >= 100).length) / n -
    (336.51638957 * losses.filter((x) => x >= 300).length) / n -
    (365.74355205 * sumLog(losses.slice(0, 8))) / 8 +
    170.51480957 * Math.log(Math.min(n, 60) / 25);
  return Math.max(300, Math.round(rating / 50) * 50);
}
