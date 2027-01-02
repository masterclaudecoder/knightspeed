// Single-game performance on the Lichess scale. See training/rating.py.
// Center untimed games on the training mix rather than a default clock.
const meanClock = -0.6794047670574028;
const initial = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -";

export function performanceEstimate(
  list,
  color,
  { mode, fen, minutes, inc = 0 } = {},
) {
  if (mode === "suggest") return { reason: "Suggestions enabled" };
  if (fen && fen.split(" ").slice(0, 4).join(" ") !== initial)
    return { reason: "Custom position" };

  const turns = [];
  let previous,
    running = 0;
  for (let i = 0; i < list.length; i++) {
    const row = list[i];
    if (row.color !== color) continue;
    if (row.cpu) return { reason: "Computer player" };
    const time = row.time?.[color];
    if (Number.isFinite(time)) {
      if (time !== previous && time < previous + inc * 1000 - 100) running++;
      previous = time;
    }
    // Annotated PGNs have no evaluation before the first White move.
    if (!i) continue;
    const a = row.a,
      prior = list[i - 1].a;
    const before = Number.isFinite(a?.before)
      ? a.before
      : prior &&
          a &&
          prior.depth === a.depth &&
          prior.engine === a.engine &&
          prior.edition === a.edition
        ? prior.eval
        : null;
    // Never shift late moves into the opening when a review has gaps.
    if (!Number.isFinite(before) || !Number.isFinite(a?.eval))
      return { reason: "Incomplete analysis" };
    const sign = color === "w" ? 1 : -1;
    const swing = Math.max(
      0,
      (sign * (Math.tanh(before / 500) - Math.tanh(a.eval / 500))) / 2,
    );
    turns.push({
      swing,
      loss: sign * (before - a.eval),
      imbalance: Math.min(1, Math.abs(before) / 500),
    });
  }
  const n = turns.length;
  if (n < 10) return { reason: n + " of 10 scored turns" };
  const seconds = minutes * 60 + inc * 40;
  const timed = running >= 3 && Number.isFinite(seconds) && minutes > 0;
  const clock = timed
    ? Math.log(Math.min(600, Math.max(180, seconds)) / 600)
    : meanClock;
  const average = (xs, fn) =>
    xs.reduce((sum, x) => sum + Number(fn(x)), 0) / xs.length;
  const early = turns.slice(0, 8);
  const firstError = turns.slice(0, 20).findIndex((t) => t.loss > 60);
  // Changes in already decided positions matter less. The imbalance term
  // accounts for long stretches where the outcome was barely in doubt.
  const raw =
    1957.7407599 +
    196.69237463 * Math.log(Math.min(n, 60) / 25) -
    2113.31061188 * average(turns, (t) => t.swing) -
    1200.01877542 * average(turns.slice(8, 24), (t) => t.swing) -
    333.99354666 * average(early, (t) => t.swing > 0.1) -
    213.07049594 * average(early, (t) => t.loss > 25) -
    491.01949199 * average(turns, (t) => t.imbalance) +
    153.77082888 * ((firstError < 0 ? 20 : firstError) / 20) -
    137.49123148 * clock;
  return { rating: Math.max(300, Math.round(raw / 50) * 50), n, timed };
}

export function estimate(list, color, game) {
  return performanceEstimate(list, color, game).rating ?? null;
}
