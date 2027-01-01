import { drawLine } from "./arrows";
import { enter } from "./motion";
import { estimate } from "./rating";
import { Chess } from "chess.js";
import { diagram, labels } from "./layout";
import {
  Crosshair,
  ChevronLeft,
  ChevronRight,
  Star,
  Lightbulb,
  ChevronsUp,
} from "lucide";

const names = { w: "White", b: "Black" };
const pieces = {
  p: "Pawn",
  k: "King",
  n: "Knight",
  b: "Bishop",
  r: "Rook",
  q: "Queen",
};
const at = (id) => document.getElementById(id);
export const notation = (san) => '<span class="notation">' + san + "</span>";
const symbol = (c, type = "P") =>
  '<img class="mini" alt="" src="' + c + type + '.png">';
export function moveIcon(row) {
  const type = row.san.startsWith("O-") ? "K" : row.san.match(/^[KQRBN]/)?.[0];
  return symbol(row.color, type);
}
function explain(m) {
  const end = m.san.endsWith("#")
    ? " Checkmate."
    : m.san.endsWith("+")
      ? " Check."
      : "";
  if (m.isKingsideCastle() || m.isQueensideCastle())
    return (
      (m.isKingsideCastle() ? "Castle kingside." : "Castle queenside.") + end
    );
  const action = m.captured
    ? " takes the " + pieces[m.captured].toLowerCase() + " on "
    : " to ";
  return (
    pieces[m.piece] +
    " from " +
    m.from +
    action +
    m.to +
    (m.isEnPassant() ? " en passant" : "") +
    (m.promotion ? ", promotes to " + pieces[m.promotion].toLowerCase() : "") +
    "." +
    end
  );
}
function playerInsight(moves, precise, errors, worst) {
  const mate = moves.find((r) => r.san.endsWith("#"));
  if (mate) return "You delivered mate on " + mate.lan.slice(2, 4) + ".";
  if (
    worst?.a.loss >= 75 &&
    worst.a.reply &&
    Math.abs(worst.a.eval) === 10000 &&
    worst.a.eval * (worst.color === "w" ? 1 : -1) < 0
  )
    return (
      "After " +
      worst.lan.slice(0, 2) +
      " to " +
      worst.lan.slice(2, 4) +
      ", your opponent could force mate."
    );

  const misses = errors.filter(
    (r) => r.a.best?.includes("x") && !r.san.includes("x"),
  );
  if (misses.length >= 2)
    return (
      "Missed " + misses.length + " captures. Check what you can take first."
    );
  const checks = errors.filter(
    (r) => /[+#]/.test(r.a.best) && !/[+#]/.test(r.san),
  );
  if (checks.length >= 2)
    return "Overlooked " + checks.length + " checks. Look for forcing moves.";
  if (worst?.a.loss >= 75 && worst.a.best && worst.a.best !== worst.san)
    return (
      worst.a.lesson ||
      "Review the move from " +
        worst.lan.slice(0, 2) +
        " to " +
        worst.lan.slice(2, 4) +
        ". It cost the most."
    );
  const accurate = precise.filter((r) => r.san.includes("x")).length;
  return accurate >= 2
    ? "Played " + accurate + " precise captures."
    : precise.length + " of " + moves.length + " moves were precise.";
}
const pieceName = (t) => pieces[t].toLowerCase();
function follow(fen, line) {
  const b = new Chess(fen),
    out = [];
  for (const lan of line || []) {
    try {
      out.push(b.move(lan));
    } catch {
      break;
    }
  }
  return out;
}
function idea(m) {
  const b = new Chess(m.after),
    own = m.color,
    enemy = b.turn();
  if (b.isCheckmate()) return "Checkmate. The king has no legal escape.";
  if (b.isStalemate())
    return "No legal moves remain and the king is safe. Stalemate ends the game in a draw.";
  if (m.promotion)
    return (
      "The pawn promotes to a " + pieceName(m.promotion) + " on " + m.to + "."
    );
  const targets = b
    .board()
    .flat()
    .filter(
      (p) =>
        p && p.color === enemy && b.attackers(p.square, own).includes(m.to),
    );
  const major = targets.filter((t) => t.type !== "p");
  const describe = (p) => pieceName(p.type) + " on " + p.square;
  if (major.length >= 2)
    return (
      "The " +
      pieceName(m.piece) +
      " attacks both the " +
      describe(major[0]) +
      " and the " +
      describe(major[1]) +
      "."
    );
  if (b.isCheck())
    return (
      "This gives check. " +
      (b.moves().length === 1
        ? "The only reply is " + b.moves()[0] + "."
        : "The king must be made safe before anything else.")
    );
  for (const target of targets) {
    const support = b.attackers(target.square, own).find((s) => s !== m.to);
    if (!support) continue;
    const joint =
      "The " +
      pieceName(m.piece) +
      " and the " +
      pieceName(b.get(support).type) +
      " on " +
      support +
      " both attack " +
      target.square +
      ".";
    if (m.piece === "n") {
      const hypothetical = new Chess(m.after);
      hypothetical.remove(m.to);
      hypothetical.put({ type: "n", color: own }, target.square);
      const fork = hypothetical
        .board()
        .flat()
        .filter(
          (p) =>
            p &&
            p.color === enemy &&
            "qrk".includes(p.type) &&
            hypothetical.attackers(p.square, own).includes(target.square),
        );
      if (fork.length >= 2)
        return (
          joint +
          " A knight on " +
          target.square +
          " would fork the " +
          describe(fork[0]) +
          " and the " +
          describe(fork[1]) +
          "."
        );
    }
    return joint;
  }
  if (major.length)
    return (
      "The " +
      pieceName(m.piece) +
      " now attacks the " +
      describe(major[0]) +
      "."
    );
  const prev = new Chess(m.before);
  const defended = b
    .board()
    .flat()
    .find(
      (p) =>
        p &&
        p.color === own &&
        p.square !== m.to &&
        b.isAttacked(p.square, enemy) &&
        b.attackers(p.square, own).includes(m.to) &&
        !prev.attackers(p.square, own).includes(m.from),
    );
  if (defended)
    return (
      "From " +
      m.to +
      ", the " +
      pieceName(m.piece) +
      " defends the " +
      describe(defended) +
      " against capture."
    );
  if (m.isKingsideCastle() || m.isQueensideCastle())
    return "Castling moves the king off the central files and brings the rook into play.";
  if (m.captured)
    return (
      "The " +
      pieceName(m.piece) +
      " captures the " +
      pieceName(m.captured) +
      " on " +
      m.to +
      (b.moves({ verbose: true }).some((r) => r.to === m.to)
        ? " but a recapture is possible."
        : ". There is no immediate recapture.")
    );
  if (prev.isAttacked(m.from, enemy) && !b.isAttacked(m.to, enemy))
    return (
      "This gets the " +
      pieceName(m.piece) +
      " off the attacked square " +
      m.from +
      "."
    );
  const center = ["e4", "d4", "d5", "e5"].filter(
    (s) =>
      b.attackers(s, own).includes(m.to) &&
      !prev.attackers(s, own).includes(m.from),
  );
  if (center.length)
    return (
      "The " +
      pieceName(m.piece) +
      " gains control of " +
      center.join(" and ") +
      " in the center."
    );
  if (/[bn]/.test(m.piece) && m.from[1] === (own === "w" ? "1" : "8"))
    return (
      "This develops the " + pieceName(m.piece) + " from its starting rank."
    );
  return "";
}
function advice(played, best, a) {
  const reply = follow(played.after, a.replyLine || [a.reply])[0];
  const loss = best && a.loss >= 35;
  if (played.san.endsWith("#")) return idea(played);
  if (best?.san.endsWith("#")) return "Mate was available. " + explain(best);
  if (reply?.san.endsWith("#"))
    return names[reply.color] + " can mate on " + reply.to + ".";
  if (loss && reply) {
    const reason = idea(reply);
    const fix = idea(best);
    return (
      names[reply.color] +
      " can reply with " +
      reply.san +
      ". " +
      reason +
      (fix
        ? " " + best.san + " was stronger. " + fix
        : " Try " + best.san + " instead.")
    );
  }
  return (
    idea(played) ||
    (a.best === played.san ? "Stockfish’s first choice. " : "") +
      (reply
        ? names[reply.color] + " can continue with " + reply.san + "."
        : "")
  );
}
function score(n) {
  if (!Number.isFinite(n)) return "–";
  if (Math.abs(n) >= 10000) return n > 0 ? "White mates" : "Black mates";
  return (n > 0 ? "+" : "") + (n / 100).toFixed(2);
}
function stats(list, c) {
  const moves = list.filter((r) => r.color === c && r.a),
    n = moves.length;
  const avg = n
    ? moves.reduce((s, r) => s + Math.min(r.a.loss, 500), 0) / n
    : 0;
  const precise = moves.filter((r) => r.a.loss < 35 || r.a.grade === "Best");
  const errors = moves.filter((r) =>
    ["Miss", "Mistake", "Blunder"].includes(r.a.grade),
  );
  const elo = estimate(list, c);
  const strong =
    precise.find((r) => r.a.reason?.includes("fork") || r.san.endsWith("#")) ||
    precise.find((r) => r.tactic && r.a.grade === "Best") ||
    precise.find((r) => r.a.grade === "Best") ||
    precise[0];
  const worst = moves.reduce(
    (a, b) => (!a || a.a.loss < b.a.loss ? b : a),
    null,
  );
  const tactics = {};
  for (const r of moves)
    if (r.tactic) tactics[r.tactic] = (tactics[r.tactic] || 0) + 1;
  return {
    elo: elo ? "~" + elo : "–",
    avg: n ? Math.round(avg) : "–",
    insight: n
      ? (strong
          ? "Strong play on " + strong.san + ". " + (strong.a.reason || "")
          : "") +
        " " +
        playerInsight(moves, precise, errors, worst) +
        (worst?.a.loss >= 75 && worst.a.lesson ? " " + worst.a.lesson : "")
      : "",
    precise: precise.length,
    errors: errors.length,
    strong,
    worst: worst?.a.loss >= 75 ? worst : null,
    tactics,
  };
}

export function overview(list, icon) {
  const [w, b] = ["w", "b"].map((c) => stats(list, c));
  const row = (key, title, color = "") =>
    '<div class="stat ' +
    color +
    '"><b>' +
    w[key] +
    "</b>" +
    title +
    "<b>" +
    b[key] +
    "</b></div>";
  const insights = [w, b]
    .map((s) => {
      const link = (r, im, text, cls) =>
        r
          ? '<button class="' +
            cls +
            '" data-inspect="' +
            list.indexOf(r) +
            '">' +
            icon(im, 16) +
            notation(r.san) +
            "<small>" +
            text +
            "</small></button>"
          : "";
      return (
        "<div><small>" +
        s.insight +
        "</small>" +
        link(s.strong, Star, s.strong?.tactic || s.strong?.a.grade, "plus") +
        link(s.worst, Lightbulb, "Review", "minus") +
        Object.entries(s.tactics)
          .map(([name, n]) => "<small>" + name + " × " + n + "</small>")
          .join("") +
        "</div>"
      );
    })
    .join("");
  return (
    '<div class="summary"><div class="stat sides"><b>' +
    symbol("w") +
    'White</b><button id="metrics" aria-label="About these numbers">Stats</button><b>Black' +
    symbol("b") +
    "</b></div>" +
    row("elo", "Lichess est.") +
    row("precise", "Precise", "plus") +
    row("errors", "Errors", "minus") +
    row("avg", "Avg. loss (cp)") +
    "</div>" +
    '<details class="fold" id="patterns"><summary>' +
    icon(ChevronsUp, 18) +
    'Insights & tactics</summary><div class="insights">' +
    insights +
    "</div></details>"
  );
}

export function graph(list) {
  if (!list.some((r) => r.a)) return "";
  // Bound the vertical scale so a mate doesn't flatten the entire game.
  let path = "M0 32",
    y = 32;
  list.forEach((r, i) => {
    if (Number.isFinite(r.a?.eval)) y = 32 - 30 * Math.tanh(r.a.eval / 400);
    path += " L" + ((i + 1) * 320) / list.length + " " + y;
  });
  return (
    '<button id="advantage" aria-label="White evaluation by move"><span>White evaluation</span><b>' +
    score(list.at(-1).a?.eval) +
    '</b><svg viewBox="0 0 320 64" preserveAspectRatio="none"><path fill="#f3f1df" d="' +
    path +
    ' L320 64 H0Z"/><path stroke="#88867b" stroke-dasharray="4 4" d="M0 32H320"/><path stroke="#9bcd59" stroke-width="2.5" fill="none" d="' +
    path +
    '"/></svg></button>'
  );
}

let attacks = localStorage.getItem("threats") === "on";
export function inspectMove(
  list,
  fen,
  index,
  modal,
  icon,
  mark,
  direction = 0,
  preferBest = false,
) {
  const r = list[index],
    a = r.a;
  const board = new Chess(fen);
  for (const prev of list.slice(0, index)) board.move(prev.lan);
  const before = board.fen(),
    played = board.move(r.lan);
  const best =
    a?.best && a.best !== played.san ? new Chess(before).move(a.best) : null;
  const insight = a && advice(played, best, a);
  const choice = (key, name, m) =>
    '<button id="' + key + '">' + name + " " + notation(m.san) + "</button>";
  modal(
    moveIcon(r) + names[r.color] + " " + pieces[played.piece].toLowerCase(),
    '<div class="inspect"><div class="choices">' +
      choice("played", "Played", played) +
      (best ? choice("better", "Best", best) : "") +
      '<button id="attacks" title="Opponent captures">' +
      icon(Crosshair, 15) +
      'Attacks</button></div><p id="translation"></p><div id="positionView"></div><div class="step"><button id="prev" aria-label="Previous move">' +
      icon(ChevronLeft, 18) +
      "</button><span>" +
      (index + 1) +
      " of " +
      list.length +
      '</span><button id="next" aria-label="Next move">' +
      icon(ChevronRight, 18) +
      "</button></div>" +
      (a
        ? '<div class="judgement">' +
          mark(r) +
          a.grade +
          "<small>" +
          (r.tactic || "") +
          "</small></div>" +
          '<p class="advice"></p><div id="variation"></div><details class="engineDetails"><summary>Engine details</summary><div class="stat"><b>' +
          (Number.isFinite(a.before) ? score(a.before) + " → " : "") +
          score(a.eval) +
          "</b>White eval<b>" +
          a.loss +
          " cp lost</b></div><small>" +
          (a.engine === 19
            ? "Stockfish 19 " + (a.edition || "Lite") + ", depth " + a.depth
            : "Earlier analysis") +
          "</small></details>"
        : a === null
          ? "<small>Analysis unavailable</small>"
          : "<small>Analyzing…</small>") +
      "</div>",
  );
  let shown;
  function select(m) {
    const next = new Chess(m.after);
    const isBest = m === best || m.san === a?.best || m.san.endsWith("#");
    const previous = shown;
    shown = m;
    at("played").setAttribute("aria-pressed", m === played);
    at("better")?.setAttribute("aria-pressed", m === best);
    at("translation").textContent = explain(m);
    at("positionView").innerHTML = diagram(labels(next.board()));
    if (a) {
      const note = document.querySelector(".inspect .advice");
      note.textContent =
        m === best
          ? idea(best) || "Stockfish prefers this line."
          : insight || "";
      note.hidden = !note.textContent;
      const moves =
        m === best
          ? follow(before, a.bestLine)
          : [played, ...follow(played.after, a.replyLine || [a.reply])];
      const variation = at("variation");
      variation.innerHTML =
        moves.length > 1
          ? moves
              .map(
                (x, i) =>
                  '<button data-follow="' +
                  i +
                  '" aria-pressed="' +
                  (i === 0) +
                  '">' +
                  notation(x.san) +
                  "</button>",
              )
              .join("")
          : "";
      variation.querySelectorAll("button").forEach(
        (btn, i) =>
          (btn.onclick = () => {
            if (!i) return select(m);
            const step = moves[i],
              pos = new Chess(step.after);
            at("positionView").innerHTML = diagram(labels(pos.board()));
            drawLine(at("setupGrid"), pos, step, false, false);
            at("translation").textContent =
              names[step.color] + ". " + explain(step);
            note.textContent = idea(step);
            note.hidden = !note.textContent;
            variation
              .querySelectorAll("button")
              .forEach((el) => el.setAttribute("aria-pressed", el === btn));
            at("attacks").disabled = true;
            at("attacks").setAttribute("aria-pressed", false);
          }),
      );
    }
    const count = drawLine(at("setupGrid"), next, m, isBest, attacks);
    at("attacks").setAttribute("aria-pressed", attacks);
    at("attacks").disabled = !count;
    at("attacks").title = count
      ? "Show opponent captures"
      : "No captures available";
    if (previous && previous !== m) {
      enter(at("positionView"), m === best ? 1 : -1, 10);
      enter(at("translation"), m === best ? 1 : -1, 8);
    }
    for (const s of [m.from, m.to])
      at("setupGrid").children[
        (8 - Number(s[1])) * 8 + s.charCodeAt(0) - 97
      ].classList.add("last");
  }
  at("played").onclick = () => select(played);
  if (best) at("better").onclick = () => select(best);
  at("attacks").onclick = () => {
    attacks = !attacks;
    localStorage.setItem("threats", attacks ? "on" : "off");
    select(shown);
  };
  select(preferBest && best ? best : played);
  if (direction) enter(at("positionView").closest(".inspect"), direction, 19);
  // Only update the mounted inspector when its engine result arrives.
  const host = at("translation");
  host.refresh = (row) => {
    if (r !== row || !host.closest("dialog[open]")) return;
    const wasBest = at("better")?.getAttribute("aria-pressed") === "true";
    inspectMove(list, fen, index, modal, icon, mark, 0, wasBest);
  };
  for (const [key, n] of [
    ["prev", index - 1],
    ["next", index + 1],
  ]) {
    at(key).disabled = !list[n];
    at(key).onclick = () =>
      inspectMove(list, fen, n, modal, icon, mark, Math.sign(n - index));
  }
}

export function recaps(m, a) {
  const best =
    !a.best || a.best === m.san ? null : new Chess(m.before).move(a.best);
  return { reason: idea(m), lesson: advice(m, best, a) };
}
let reviewList, lastReviewed, step;
export function boardReview(list, fen, inspect, icon, mark) {
  if (reviewList !== list || list.at(-1) !== lastReviewed) {
    reviewList = list;
    lastReviewed = list.at(-1);
    step = list.length - 1;
  }
  step = Math.min(list.length - 1, Math.max(0, step));
  const host = at("reviewBoard");
  function paint() {
    const b = new Chess(fen);
    let m;
    for (const r of list.slice(0, step + 1)) m = b.move(r.lan);
    const row = list[step];
    host.innerHTML =
      '<div class="reviewDiagram">' +
      diagram(labels(b.board())).replace(
        'id="setupGrid"',
        'class="analysisGrid"',
      ) +
      '</div><div class="step"><button id="reviewPrev" aria-label="Previous position">' +
      icon(ChevronLeft, 18) +
      '</button><button id="detailsMove">' +
      moveIcon(row) +
      notation(row.san) +
      mark(row) +
      '</button><button id="reviewNext" aria-label="Next position">' +
      icon(ChevronRight, 18) +
      '</button></div><p id="lesson"></p>';
    const el = host.querySelector(".analysisGrid");
    drawLine(el, b, m, false, false);
    const text = at("lesson");
    text.textContent = row.a
      ? row.a.lesson ||
        advice(
          m,
          row.a.best && row.a.best !== m.san
            ? new Chess(m.before).move(row.a.best)
            : null,
          row.a,
        )
      : explain(m);
    at("reviewPrev").disabled = !step;
    at("reviewNext").disabled = step >= list.length - 1;
    at("reviewPrev").onclick = () => {
      step--;
      paint();
    };
    at("reviewNext").onclick = () => {
      step++;
      paint();
    };
    at("detailsMove").onclick = () => inspect(step);
    el.onclick = () => inspect(step);
  }
  paint();
}
