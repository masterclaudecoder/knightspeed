import { GraduationCap } from "lucide";
import { drawLine } from "./arrows";
import { enter } from "./motion";
import { performanceEstimate } from "./rating";
import { Chess } from "chess.js";
import { diagram, labels } from "./layout";
import {
  Crosshair,
  ChevronLeft,
  ChevronRight,
  Star,
  Lightbulb,
  ChevronsLeft,
  ChevronsRight,
  ChartNoAxesColumn,
  RefreshCw,
  ListOrdered,
  Flag,
  LayoutGrid,
  CheckCheck,
  Info,
  CirclePause,
  ShieldCheck,
  MoveRight,
  Trophy,
  AlertTriangle,
} from "lucide";
import { moveText } from "./notation";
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
export function idea(m) {
  const b = new Chess(m.after),
    own = m.color,
    enemy = b.turn();
  if (b.isCheckmate()) return "Checkmate. The king has no legal escape.";
  if (b.isStalemate()) return "Stalemate. No legal moves remain.";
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
      " forks the " +
      describe(major[0]) +
      " and the " +
      describe(major[1]) +
      "."
    );
  if (b.isCheck())
    return (
      "Check. " +
      (b.moves().length === 1
        ? "The only reply is " + moveText(b.moves({ verbose: true })[0]) + "."
        : "The king must escape.")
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
          "A knight on " +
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
  if (major.length) return "Attacks the " + describe(major[0]) + ".";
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
      "The " + pieceName(m.piece) + " defends the " + describe(defended) + "."
    );
  if (m.isKingsideCastle() || m.isQueensideCastle())
    return "Castling moves the king away from the center.";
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
      "The " + pieceName(m.piece) + " controls " + center.join(" and ") + "."
    );
  if (/[bn]/.test(m.piece) && m.from[1] === (own === "w" ? "1" : "8"))
    return "Develops the " + pieceName(m.piece) + ".";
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
    avg: n ? Math.round(avg) : "–",
    insight: n ? playerInsight(moves, precise, errors, worst) : "",
    precise: precise.length,
    errors: errors.length,
    strong,
    worst: worst?.a.loss >= 75 ? worst : null,
    tactics,
  };
}

function overview(list, icon, ratings) {
  const [w, b] = ["w", "b"].map((c) => ({
    ...stats(list, c),
    elo: ratings[c].rating ? "~" + ratings[c].rating : "–",
  }));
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
  return (
    '<div class="summary"><div class="stat sides"><b>' +
    symbol("w") +
    'White</b><button id="metrics" aria-label="About these numbers">Stats' +
    icon(Info, 15) +
    "</button><b>Black" +
    symbol("b") +
    "</b></div>" +
    row("elo", "Lichess est.") +
    row("precise", "Precise", "plus") +
    row("errors", "Errors", "minus") +
    row("avg", "Avg. loss (cp)") +
    "</div>"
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

export function recaps(m, a) {
  const best =
    !a.best || a.best === m.san ? null : new Chess(m.before).move(a.best);
  return { reason: idea(m), lesson: advice(m, best, a) };
}

// Keep each game's selected position and move page across engine updates.
// Derive boards once for quick back-and-forth navigation in long games.
const positions = new WeakMap();
function timeline(list, fen) {
  let t = positions.get(list);
  if (
    !t ||
    t.fen !== fen ||
    t.moves.length !== list.length ||
    t.last !== list.at(-1)
  ) {
    const board = new Chess(fen);
    t = {
      fen,
      moves: list.map((row) => board.move(row.lan)),
      last: list.at(-1),
      index: list.length - 1,
      tab: "board",
      side: "w",
      page: null,
    };
    positions.set(list, t);
  }
  return t;
}
const sqIndex = (s) => (8 - Number(s[1])) * 8 + s.charCodeAt(0) - 97;
const moveLabel = (m) => notation(moveText(m, true));
// Only generated chess descriptions enter this formatter. The underline
// draws attention to a square without repeating its name on the diagram.
const emphasis = (text) => text.replace(/\b[a-h][1-8]\b/g, "<u>$&</u>");
function tips(m, a, icon, alternative = false, details = false) {
  // A reply starts after the played move. An improvement replaces it.
  // Keep both the side and the distinction explicit in each suggestion.
  const item = (kind, glyph, label, text, move, line = "played") => {
    const tag = details && line === "played" ? "div" : "button";
    return (
      "<" +
      tag +
      ' class="tip ' +
      kind +
      '" data-line="' +
      line +
      '">' +
      icon(glyph, 17) +
      '<span class="tipCopy"><span class="tipLead"><b>' +
      label +
      "</b>" +
      (move ? moveLabel(move) : "") +
      "</span>" +
      (text ? '<span class="tipText">' + emphasis(text) + "</span>" : "") +
      "</span></" +
      tag +
      ">"
    );
  };
  if (m.san.endsWith("#"))
    return item("positive", Trophy, names[m.color] + " wins", idea(m));
  const best =
    !alternative && a?.best && a.best !== m.san
      ? new Chess(m.before).move(a.best)
      : null;
  const reply =
    !alternative && a
      ? follow(m.after, [a.replyLine?.[0] || a.reply])[0]
      : null;
  const response = (warning) =>
    item(
      warning ? "warning" : "neutral",
      warning ? AlertTriangle : MoveRight,
      names[reply.color] +
        (reply.san.endsWith("#") ? " can mate" : " can reply"),
      (idea(reply) || explain(reply))
        .replace(". There is no immediate recapture.", ".")
        .replace(" but a recapture is possible.", ". Recapture possible."),
      reply,
      "reply",
    );
  if (best && a.loss >= 35) {
    const gain =
      Math.abs(a.before ?? 0) < 10000 &&
      Math.abs(a.eval) < 10000 &&
      a.loss < 1500
        ? "Worth " +
          a.loss / 100 +
          (a.loss === 100 ? " pawn more." : " pawns more.")
        : "";
    return (
      (reply ? response(a.loss >= 75) : "") +
      item(
        "positive",
        Lightbulb,
        best.san.endsWith("#")
          ? names[m.color] + " had mate"
          : "Better for " + names[m.color],
        idea(best) || gain || explain(best),
        best,
        "better",
      )
    );
  }
  const why = idea(m);
  if (!why && reply) return response(false);
  return item(
    why ? "positive" : "neutral",
    alternative ? Lightbulb : why ? CheckCheck : MoveRight,
    alternative
      ? "Why this move"
      : why
        ? "What this does"
        : names[m.color] + " played",
    why || explain(m),
  );
}
function draw(host, m, best = false, threats = false, primary = false) {
  const next = new Chess(m.after);
  host.innerHTML = diagram(labels(next.board())).replace(
    'id="setupGrid"',
    primary ? 'class="analysisGrid"' : 'id="setupGrid"',
  );
  const grid = host.firstElementChild;
  for (const s of [m.from, m.to])
    grid.children[sqIndex(s)].classList.add("last");
  return drawLine(grid, next, m, best, threats);
}
function pager(id, icon, prev, next) {
  const control = (key, label, glyph) =>
    '<button id="' +
    key +
    '" aria-label="' +
    label +
    '">' +
    icon(glyph, 20) +
    "</button>";
  return (
    '<div class="paging" id="' +
    id +
    '">' +
    control(id + "Start", "First", ChevronsLeft) +
    control(prev, "Previous", ChevronLeft) +
    '<span aria-live="polite"></span>' +
    control(next, "Next", ChevronRight) +
    control(id + "End", "Last", ChevronsRight) +
    "</div>"
  );
}
function setPager(host, index, count, select) {
  const buttons = host.querySelectorAll("button");
  host.querySelector("span").textContent = index + 1 + " of " + count;
  [0, index - 1, index + 1, count - 1].forEach((target, i) => {
    const b = buttons[i];
    b.disabled = target === index || target < 0 || target >= count;
    b.onclick = () => {
      if (!b.disabled) select(target);
    };
  });
}
function verdict(row, mark) {
  return row.a
    ? mark(row) +
        "<strong>" +
        row.a.grade +
        "</strong>" +
        (row.tactic && row.tactic !== row.a.grade
          ? "<small>" + row.tactic + "</small>"
          : "")
    : "<small>" +
        (row.a === null ? "Analysis unavailable" : "Analyzing…") +
        "</small>";
}
let attacks = localStorage.getItem("threats") === "on";
export function inspectMove(
  list,
  fen,
  index,
  modal,
  icon,
  mark,
  line = "played",
) {
  const t = timeline(list, fen);
  if (!t.moves[index]) return;
  // Never replace these controls while an engine task is finishing or the
  // user is tapping through a line. Only the data for the selected ply changes.
  modal(
    '<span id="pieceTitle"></span>',
    '<div class="inspect"><div class="choices"><button id="played"></button><button id="better"></button><button id="attacks" aria-label="Show opponent captures">' +
      icon(Crosshair, 18) +
      '<span>Attacks</span></button></div><div id="positionView"></div><p id="translation"></p><div id="variation"></div><div class="reviewContent"><div id="verdict"></div><button id="engineInfo" aria-label="Engine details" aria-pressed="false">' +
      icon(Info, 19) +
      '</button><div class="advice"></div><div id="engineStats" hidden></div></div>' +
      pager("inspectStep", icon, "prev", "next") +
      "</div>",
  );
  let better = line === "better",
    offset = line === "reply" ? 1 : 0,
    info = false;
  function paint() {
    const m = t.moves[index],
      r = list[index],
      a = r.a;
    const best =
      a?.best && a.best !== m.san ? new Chess(m.before).move(a.best) : null;
    if (!best) better = false;
    const root = better ? best : m;
    const moves = better
      ? [root, ...follow(root.after, a.bestLine?.slice(1))]
      : [
          root,
          ...follow(
            root.after,
            a?.replyLine?.length ? a.replyLine : [a?.reply],
          ),
        ];
    if (!moves[offset]) offset = 0;
    const selected = moves[offset];
    at("pieceTitle").innerHTML =
      moveIcon(selected) +
      names[selected.color] +
      " " +
      pieceName(selected.piece);
    at("played").innerHTML = "Played " + moveLabel(m);
    at("better").hidden = !best;
    at("better").innerHTML = best ? "Best " + moveLabel(best) : "";
    at("played").setAttribute("aria-pressed", !better);
    at("better").setAttribute("aria-pressed", better);
    const count = draw(
      at("positionView"),
      selected,
      !offset && (better || selected.san === a?.best),
      attacks,
    );
    at("attacks").disabled = !count;
    at("attacks").setAttribute("aria-pressed", attacks && !!count);
    at("translation").innerHTML = emphasis(
      (offset ? names[selected.color] + ". " : "") + explain(selected),
    );
    const variation = at("variation");
    variation.innerHTML =
      moves.length > 1
        ? moves
            .map(
              (x, i) =>
                '<button data-follow="' +
                i +
                '" aria-pressed="' +
                (i === offset) +
                '">' +
                moveLabel(x) +
                "</button>",
            )
            .join("")
        : "";
    variation.hidden = !variation.childElementCount;
    const active = variation.children[offset];
    if (active)
      variation.scrollLeft =
        active.offsetLeft + (active.offsetWidth - variation.clientWidth) / 2;
    const hypothetical = better || offset > 0;
    at("verdict").innerHTML = hypothetical
      ? icon(better ? Lightbulb : MoveRight, 18) +
        (better && !offset
          ? "Better for " + names[m.color]
          : offset === 1
            ? "Possible reply"
            : "Possible continuation")
      : verdict(r, mark);
    const note = document.querySelector(".inspect .advice");
    note.innerHTML = tips(selected, a, icon, hypothetical, true);
    note
      .querySelectorAll("button[data-line]")
      .forEach((b) => (b.onclick = () => selectLine(b.dataset.line)));
    at("engineInfo").hidden = !a || hypothetical;
    if (!a || hypothetical) info = false;
    at("engineInfo").setAttribute("aria-pressed", info);
    note.hidden = info;
    at("engineStats").hidden = !info;
    if (a)
      at("engineStats").innerHTML =
        "<b>White eval " +
        (Number.isFinite(a.before) ? score(a.before) + " → " : "") +
        score(a.eval) +
        "</b><b>" +
        a.loss +
        " cp lost</b><small>" +
        (a.engine === 19
          ? "Stockfish 19 " + (a.edition || "Lite") + ", depth " + a.depth
          : "Earlier analysis") +
        "</small>";
    setPager(at("inspectStep"), index, list.length, (i) => {
      index = i;
      better = false;
      offset = 0;
      paint();
    });
    if (t.index !== index) {
      t.index = index;
      t.page = null;
      const mounted = at("review");
      if (mounted.timeline === t && !mounted.hidden) mounted.refresh();
    }
  }
  at("variation").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    offset = Number(b.dataset.follow);
    info = false;
    paint();
  };
  function selectLine(line) {
    better = line === "better";
    offset = line === "reply" ? 1 : 0;
    info = false;
    paint();
  }
  for (const key of ["played", "better"])
    at(key).onclick = () => selectLine(key);
  at("attacks").onclick = () => {
    attacks = !attacks;
    localStorage.setItem("threats", attacks ? "on" : "off");
    paint();
  };
  at("engineInfo").onclick = () => {
    info = !info;
    paint();
  };
  at("translation").refresh = (row) => {
    if (row === list[index] && at("translation")?.closest("dialog[open]"))
      paint();
  };
  paint();
}
const panes = [
  ["board", "Review", LayoutGrid],
  ["moves", "Moves", ListOrdered],
  ["stats", "Stats", ChartNoAxesColumn],
  ["grades", "Grades", Flag],
];
function renderStats(host, t, list, icon, inspect, modal, game) {
  const ratings = {
    w: performanceEstimate(list, "w", game),
    b: performanceEstimate(list, "b", game),
  };
  const details = (c) => {
    const { reason, n, timed } = ratings[c];
    return (
      "<p><b>" +
      names[c] +
      "</b>  " +
      (reason || n + " turns" + (timed ? " with clock adjustment" : "")) +
      "</p>"
    );
  };
  const panel = host.querySelector("#reviewStats");
  panel.innerHTML =
    overview(list, icon, ratings) +
    graph(list) +
    '<div class="highlight"><div class="sidePick">' +
    ["w", "b"]
      .map(
        (c) =>
          '<button data-side="' +
          c +
          '" aria-pressed="' +
          (t.side === c) +
          '">' +
          symbol(c) +
          names[c] +
          "</button>",
      )
      .join("") +
    '</div><div id="highlights"></div></div>';
  at("metrics").onclick = () =>
    modal(
      "Game stats",
      details("w") +
        details("b") +
        "<p>One game on the Lichess scale. Average error was about 280 points on annotated online games. This cannot establish a FIDE rating.</p><p>Precise moves match Stockfish or lose under 0.35 pawns.</p><p>Errors count misses, mistakes and blunders.</p><p>100 cp equals one pawn. Average loss caps each move at 500 cp.</p>",
    );
  const graphButton = at("advantage");
  if (graphButton)
    graphButton.onclick = (e) => {
      const rect = graphButton.querySelector("svg").getBoundingClientRect();
      const i = e.detail
        ? Math.round(((e.clientX - rect.left) * list.length) / rect.width) - 1
        : list.length - 1;
      inspect(Math.min(list.length - 1, Math.max(0, i)));
    };
  function select(side) {
    t.side = side;
    const s = stats(list, side);
    const item = (r, glyph, text, cls) =>
      r
        ? '<button class="' +
          cls +
          '" data-inspect="' +
          list.indexOf(r) +
          '">' +
          icon(glyph, 17) +
          text +
          moveLabel(r) +
          "</button>"
        : "";
    const links =
      item(s.strong, Star, "Best moment", "plus") +
      item(s.worst, Lightbulb, "Review", "minus");
    const tactics = Object.entries(s.tactics);
    at("highlights").innerHTML =
      '<div class="tip neutral">' +
      icon(ShieldCheck, 18) +
      "<span>" +
      emphasis(s.insight || "Waiting for scored moves.") +
      '</span></div><div class="statLinks">' +
      links +
      (tactics.length ? '<button id="allTactics">Tactics</button>' : "") +
      "</div>";
    panel
      .querySelectorAll("[data-side]")
      .forEach((b) => b.setAttribute("aria-pressed", b.dataset.side === side));
    panel
      .querySelectorAll("[data-inspect]")
      .forEach((b) => (b.onclick = () => inspect(Number(b.dataset.inspect))));
    if (at("allTactics"))
      at("allTactics").onclick = () =>
        modal(
          names[side] + " tactics",
          tactics
            .map(
              ([name, n]) => '<p class="row">' + name + "<b>" + n + "</b></p>",
            )
            .join(""),
        );
  }
  panel
    .querySelectorAll("[data-side]")
    .forEach((b) => (b.onclick = () => select(b.dataset.side)));
  select(t.side);
}
function displayPage(root, t, list, mark, inspect) {
  const shift = list[0].color === "b" ? 1 : 0;
  const firstNumber = Number((t.fen || "").split(" ")[5] || 1);
  const area = root.querySelector("#pageRows");
  const per = Math.max(1, Math.floor(area.clientHeight / 51));
  const pages = Math.ceil((list.length + shift) / (per * 2));
  const page = Math.min(
    pages - 1,
    Math.floor((t.page ?? Math.floor((t.index + shift) / 2)) / per),
  );
  let html = "";
  for (
    let n = page * per;
    n < (page + 1) * per && n * 2 < list.length + shift;
    n++
  ) {
    html += '<div class="move">' + (firstNumber + n) + ".";
    for (const i of [n * 2 - shift, n * 2 - shift + 1]) {
      const row = list[i];
      html += row
        ? '<button data-row="' +
          i +
          '" aria-pressed="' +
          (i === t.index) +
          '">' +
          moveLabel(row) +
          mark(row) +
          "</button>"
        : "<span></span>";
    }
    html += "</div>";
  }
  if (area.rendered !== html) {
    area.rendered = html;
    area.innerHTML = html;
    area.querySelectorAll("[data-row]").forEach(
      (b) =>
        (b.onclick = () => {
          t.page = null;
          inspect(Number(b.dataset.row));
        }),
    );
  }
  setPager(at("listPager"), page, pages, (next) => {
    t.page = next * per;
    displayPage(root, t, list, mark, inspect);
    enter(area, Math.sign(next - page), 9);
  });
}
function displayBoard(root, t, list, mark, icon, inspect) {
  const row = list[t.index],
    m = t.moves[t.index];
  const host = at("reviewBoard");
  const el = host.querySelector(".reviewDiagram");
  if (el.position !== m) {
    draw(el, m, false, false, true);
    el.position = m;
  }
  const button = at("detailsMove");
  button.innerHTML =
    moveIcon(row) +
    moveLabel(row) +
    verdict(row, mark) +
    icon(ChevronRight, 18);
  at("lesson").innerHTML = tips(m, row.a, icon);
  el.onclick = button.onclick = () => inspect(t.index);
  at("lesson").onclick = (event) => {
    const target = event.target.closest("[data-line]");
    if (target) inspect(t.index, target.dataset.line);
  };
  setPager(at("reviewStep"), t.index, list.length, (i) => {
    t.index = i;
    t.page = null;
    displayBoard(root, t, list, mark, icon, inspect);
  });
}
let resize;
export function boardReview({
  list,
  fen,
  mode,
  minutes,
  inc,
  icon,
  mark,
  modal,
  title,
  action,
  active,
  count,
  legend,
  chooseGrade,
  returnCurrent,
  practice,
}) {
  const root = at("review"),
    t = timeline(list, fen);
  const inspect = (i, line) =>
    inspectMove(list, fen, i, modal, icon, mark, line);
  if (root.timeline !== t || !root.querySelector("#reviewBoard")) {
    resize?.disconnect();
    root.timeline = t;
    root.innerHTML =
      '<div class="reviewHeader"><h2></h2><button id="practiceGame" aria-label="Practice this game"></button><button id="deepReview" class="reviewAction"></button></div><div class="reviewTabs">' +
      panes
        .map(
          ([key, label, glyph]) =>
            '<button id="' +
            key +
            'Tab">' +
            icon(glyph, 16) +
            label +
            "</button>",
        )
        .join("") +
      "</div>" +
      '<div class="reviewPanels"><div id="reviewBoard" data-panel="board"><div class="reviewDiagram"></div><div id="summaryMove"><button id="detailsMove"></button><div id="lesson"></div></div>' +
      pager("reviewStep", icon, "reviewPrev", "reviewNext") +
      "</div>" +
      '<div id="reviewMoves" data-panel="moves"><div id="moves"><small></small><small>White</small><small>Black</small></div><div id="pageRows"></div>' +
      pager("listPager", icon, "previousPage", "nextPage") +
      "</div>" +
      '<div id="reviewStats" data-panel="stats"></div><div id="grades" data-panel="grades"></div></div>';
    resize = new ResizeObserver(() => {
      if (!root.hidden && root.timeline === t && t.tab === "moves")
        root.refresh();
    });
    resize.observe(at("pageRows"));
  }
  const heading = root.querySelector(".reviewHeader h2");
  if (returnCurrent) {
    if (!at("returnCurrent"))
      heading.innerHTML =
        '<button id="returnCurrent" aria-label="Back to current game">' +
        icon(ChevronLeft, 18) +
        "<span></span></button>";
    at("returnCurrent").querySelector("span").textContent = title;
    at("returnCurrent").onclick = returnCurrent;
  } else heading.textContent = title;
  const practiceBtn = at("practiceGame");
  practiceBtn.hidden = !practice;
  practiceBtn.innerHTML = icon(GraduationCap, 20) + "<span>Practice</span>";
  practiceBtn.onclick = () => practice?.(t.index);
  const engine = at("deepReview");
  engine.innerHTML = active
    ? icon(CirclePause, 17) +
      "Stop review <small>" +
      count +
      " of " +
      list.length +
      "</small>"
    : icon(RefreshCw, 16) + "Reanalyze game";
  engine.onclick = action;
  root.refresh = () => {
    for (const [key] of panes) {
      const on = t.tab === key;
      at(key + "Tab").setAttribute("aria-pressed", on);
      root.querySelector('[data-panel="' + key + '"]').hidden = !on;
    }
    if (t.tab === "board") displayBoard(root, t, list, mark, icon, inspect);
    if (t.tab === "moves") displayPage(root, t, list, mark, inspect);
    if (t.tab === "stats")
      renderStats(root, t, list, icon, inspect, modal, {
        mode,
        fen,
        minutes,
        inc,
      });
    if (t.tab === "grades") {
      const panel = at("grades"),
        html = legend();
      if (html !== panel.rendered) {
        panel.rendered = html;
        panel.innerHTML = html;
        panel
          .querySelectorAll("[data-grade]")
          .forEach(
            (b) => (b.onclick = () => chooseGrade(b.dataset.grade, inspect)),
          );
      }
    }
  };
  panes.forEach(([key], i) => {
    at(key + "Tab").onclick = () => {
      const dir = Math.sign(i - panes.findIndex((p) => p[0] === t.tab));
      t.tab = key;
      root.refresh();
      if (dir) enter(root.querySelector('[data-panel="' + key + '"]'), dir, 10);
    };
  });
  root.refresh();
}
