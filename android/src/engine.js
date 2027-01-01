import { classify } from "./grades";
import { Chess } from "chess.js";
export let edition =
  localStorage.getItem("edition") === "Standard" ? "Standard" : "Lite";
export function switchEngine(next) {
  if (next === edition) return;
  if (!["Lite", "Standard"].includes(next)) throw Error("Invalid engine");
  localStorage.setItem("edition", next);
  edition = next;
  for (const task of queue.splice(0)) task.done(null);
  abortSearch?.();
  worker?.terminate();
  worker = null;
  cache.clear();
}
// Discard queued and running review work before resuming the live clock.
export function stopReview() {
  const pending = queue.filter((q) => q.depth > 12);
  queue = queue.filter((q) => q.depth <= 12);
  for (const task of pending) {
    cache.delete(task.key);
    task.done(null);
  }
  if (reviewing) abortSearch?.();
}
let abortSearch,
  reviewing = false,
  worker,
  busy = false,
  queue = [],
  cache = new Map();
function step() {
  if (busy || !queue.length) return;
  busy = true;
  const { fen, depth, key, done } = queue.shift();
  let score,
    second,
    pv = [],
    best,
    finished = false;
  reviewing = depth > 12;
  abortSearch = fail;
  const timeout = setTimeout(fail, depth > 12 ? 120000 : 25000);
  function finish(value) {
    if (finished) return;
    finished = true;
    abortSearch = null;
    reviewing = false;
    clearTimeout(timeout);
    busy = false;
    if (!value) cache.delete(key);
    done(value);
    step();
  }
  function fail() {
    if (finished) return;
    worker?.terminate();
    worker = null;
    finish(null);
  }
  if (!worker) {
    worker = new Worker(
      edition === "Standard"
        ? "stockfish-19-single.js"
        : "stockfish-19-lite-single.js",
    );
    worker.postMessage("uci");

    worker.postMessage("setoption name Hash value 16");
  }
  // For live feedback compare two lines briefly, then concentrate the
  // requested depth on the principal line. Reviews keep both at full depth.
  let quick = !reviewing,
    firstChoice,
    gap;
  function search(lines, target) {
    worker.postMessage("setoption name MultiPV value " + lines);
    worker.postMessage("position fen " + fen);
    worker.postMessage("go depth " + target);
  }
  worker.onerror = fail;
  worker.onmessage = ({ data }) => {
    let m = data.match(/score (cp|mate) (-?\d+)/);
    if (m) {
      const value = m[1] === "mate" ? Math.sign(+m[2]) * 10000 : +m[2];
      if (data.includes("multipv 2 ")) second = value;
      else {
        score = value;
        const line = data.match(/ pv (.+)/);
        if (line) pv = line[1].split(" ").slice(0, 7);
      }
    }
    if (data.startsWith("bestmove")) {
      best = data.split(" ")[1];
      if (quick) {
        firstChoice = best;
        if (Number.isFinite(second) && Number.isFinite(score))
          gap = score - second;
        quick = false;
        score = second = undefined;
        search(1, depth);
        return;
      }
      // Only use the preliminary gap when both searches agree on best.
      if (firstChoice === best && gap != null) second = score - gap;
      finish(
        score == null
          ? null
          : { score, best, second, pv: pv[0] === best ? pv : [best] },
      );
    }
  };
  search(2, quick ? depth - 3 : depth);
}
export function clearReviewCache(depth) {
  const prefix = edition + " " + depth + " ";
  for (const key of cache.keys()) if (key.startsWith(prefix)) cache.delete(key);
}
export function evaluate(fen, depth) {
  const key = edition + " " + depth + " " + fen;
  if (!cache.has(key))
    cache.set(
      key,
      new Promise((resolve) => {
        const board = new Chess(fen);
        if (board.isGameOver())
          return resolve({ score: board.isCheckmate() ? -10000 : 0 });
        const task = { fen, depth, key, done: resolve };
        const index = queue.findIndex((q) => q.depth > depth);
        queue.splice(index < 0 ? queue.length : index, 0, task);
        step();
      }),
    );
  return cache.get(key);
}
export async function analyze(m, depth) {
  const [before, after] = await Promise.all([
    evaluate(m.before, depth),
    evaluate(m.after, depth),
  ]);
  if (!before || !after) return null;
  const best = new Chess(m.before).move(before.best);
  const loss = Math.max(
    0,
    Math.min(1500, before.score) + Math.min(1500, after.score),
  );
  const grade = classify(m, best, before, after, loss, tactic(m), tactic(best));
  return {
    engine: 19,
    edition,
    depth,
    grade,
    loss,
    best: best.san,
    reply: after.best,
    replyLine: after.pv,
    bestLine: before.pv,
    before: before.score * (m.color === "w" ? 1 : -1),
    eval: after.score * (m.color === "w" ? -1 : 1),
  };
}
export function tactic(m) {
  const b = new Chess(m.after);
  if (b.isCheckmate()) return "Checkmate";
  if (m.promotion) return "Promotion";
  if (m.isKingsideCastle() || m.isQueensideCastle()) return "Castling";
  if (m.isEnPassant()) return "En passant";
  const targets = b
    .board()
    .flat()
    .filter(
      (p) =>
        p &&
        p.color !== m.color &&
        p.type !== "p" &&
        b.attackers(p.square, m.color).includes(m.to),
    );
  if (targets.length >= 2) return "Fork";
  if (
    b.isCheck() &&
    !b
      .attackers(b.findPiece({ color: b.turn(), type: "k" })[0], m.color)
      .includes(m.to)
  )
    return "Discovered check";
  if (b.isCheck()) return "Check";
  if (m.captured) return "Capture";
  return "";
}
