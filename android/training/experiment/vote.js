import model from "./votes.json";
import { features } from "./signal";
// Compete with the no-move class and every alternative legal relocation.
// The scores are margins, not calibrated posterior probabilities.
export function vote(moves, before, after, diff, spatial) {
  let best = -Infinity,
    runner = -Infinity,
    winner;
  for (const m of moves) {
    if (/[ekqp]/.test(m.flags)) continue;
    const f = features(m, before, after, diff, spatial);
    if (f[3] < 2.5 || f[10] < 4) continue;
    let score = model[0];
    for (let tree of model[1]) {
      while (Array.isArray(tree)) tree = tree[f[tree[0]] <= tree[1] ? 2 : 3];
      score += tree;
    }
    if (score > best) {
      runner = best;
      best = score;
      winner = m;
    } else runner = Math.max(runner, score);
  }
  if (best >= 1.5 && best - runner >= 1.5) return winner;
}
