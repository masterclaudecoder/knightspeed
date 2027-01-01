import { logo } from "./brand.mjs";
import { Chess } from "chess.js";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  History,
  Lightbulb,
  Play,
  Target,
  BookOpen,
  SquareCheck,
  Swords,
} from "lucide";
import { moveText } from "./notation";
import { idea } from "./analysis";
import { tactic, evaluate } from "./engine";

import { enter } from "./motion";
import { sayLesson, spokenMove, stopVoice } from "./voice";
const storage = "knightspeed.recall.1";
const names = {
  k: "king",
  q: "queen",
  n: "knight",
  r: "rook",
  p: "pawn",
  b: "bishop",
};
const side = (c) => (c === "w" ? "White" : "Black");
const human = (g) =>
  g.opponent ? (g.opponent.color === "b" ? "w" : "b") : g.mySide;
const seek = (r, c) =>
  c &&
  r.color === c &&
  !r.cpu &&
  r.a?.best &&
  r.a.best !== r.san &&
  (r.a.loss >= 75 || ["Miss", "Mistake", "Blunder"].includes(r.a.grade));
const picture = (p) =>
  '<img alt="" draggable="false" src="' +
  p.color +
  p.type.toUpperCase() +
  '.png">';
const readable = (s) =>
  String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const keyOf = (fen, lan) => fen.split(" ").slice(0, 4).join(" ") + " " + lan;
const day = 86400000;
function recall() {
  try {
    return JSON.parse(localStorage.getItem(storage)) || {};
  } catch {
    return {};
  }
}
export function personalCount(ctx) {
  return (ctx?.games?.() || []).reduce(
    (n, g) => n + g.rows.filter((r) => seek(r, human(g))).length,
    0,
  );
}
function concept(best, reply, i) {
  const theme = tactic(best);
  if (theme === "Checkmate")
    return ["Missed mates", "Can you finish the game in one move?", "support"];
  if (reply?.san.endsWith("#"))
    return ["King safety", "Stop a checkmate threat.", "block"];
  if (theme === "Fork")
    return ["Forks", "Attack two pieces with one move.", "fork"];
  if (theme === "Discovered check")
    return ["Discovered checks", "Uncover a line to the king.", "discover"];
  if (theme === "Promotion")
    return [
      "Promotion",
      "Choose the strongest promotion.",
      best.promotion === "q" ? "crown" : "under",
    ];
  if (theme === "Castling")
    return ["King safety", "Find shelter for your king.", "castle"];
  if (new Chess(best.before).isCheck())
    return [
      "Escaping check",
      "Get out of check safely.",
      best.captured ? "capture" : "block",
    ];
  if (best.captured)
    return [
      "Missed captures",
      "Which capture improves your position?",
      best.flags.includes("e") ? "pass" : "guard",
    ];
  if (best.san.endsWith("+"))
    return ["Forcing moves", "Look for a check that gains time.", "skewer"];
  if (reply?.captured)
    return [
      "Material at risk",
      "Look for an opponent capture. Find a stronger move.",
      "guard",
    ];
  if (best.before.split(" ")[0].replace(/[^a-z]/gi, "").length <= 8)
    return [
      "Endgames",
      "Improve your position with few pieces left.",
      best.piece === "k" ? "opposition" : "race",
    ];
  if (i < 14)
    return [
      "Opening play",
      "Improve your opening position.",
      best.color === "b" ? "sicilian" : "italian",
    ];
  return [
    "Piece activity",
    "Find a stronger square for one of your pieces.",
    { k: "king", p: "pawns", n: "knight", b: "bishop", q: "queen", r: "rook" }[
      best.piece
    ],
  ];
}
function legal(fen, san) {
  if (!san) return null;
  try {
    return new Chess(fen).move(san);
  } catch {
    return null;
  }
}
// Reconstruct from the actual starting position. A later grade change, undo
// or deleted game then needs no separate puzzle data to reconcile.
export async function collect(games, valid = () => true) {
  const bank = new Map();
  let stamp = performance.now();
  for (const g of games) {
    const c = human(g);
    if (!c || !g.rows.some((r) => seek(r, c))) continue;
    let board;
    try {
      board = new Chess(g.startFen || undefined);
    } catch {
      continue;
    }
    for (let i = 0; i < g.rows.length; i++) {
      if (performance.now() - stamp > 13) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        stamp = performance.now();
      }
      if (!valid()) return [];
      const r = g.rows[i];
      let played;
      try {
        played = board.move(r.lan || r.san);
      } catch {
        break;
      }
      if (!seek(r, c) || played.color !== c) continue;
      const fen = played.before,
        best = legal(fen, r.a.best);
      if (!best || best.lan === played.lan) continue;
      const reply = legal(played.after, r.a.replyLine?.[0] || r.a.reply);
      const id = keyOf(fen, best.lan);
      if (bank.has(id)) {
        bank.get(id).repeat++;
        continue;
      }
      const [topic, prompt, link] = concept(best, reply, i);
      bank.set(id, {
        id,
        fen,
        played,
        best,
        reply,
        topic,
        prompt,
        link,
        repeat: 1,
        depth: r.a.depth,
        loss: r.a.loss || 75,
        number: Number(fen.split(" ")[5]),
        date: g.date || "Saved game",
        row: r,
      });
    }
  }
  return [...bank.values()];
}
export function personal(host, icon, exit, ctx) {
  const find = (s) => host.querySelector(s),
    all = (s) => [...host.querySelectorAll(s)];
  let alive = true,
    token = 0,
    page = "home",
    list = [],
    queue = [],
    stats = recall(),
    redraw,
    source = ctx.source || null,
    turn;
  const games = () => ctx.games().filter((g) => g.rows.length);
  const back = () => {
    if (page === "home") exit();
    else home();
    return true;
  };
  const nav = (title, extra = "") =>
    '<div class="courseHead"><button class="courseBack" aria-label="Back">' +
    icon(ArrowLeft, 21) +
    "</button><h2>" +
    title +
    "</h2>" +
    extra +
    "</div>";
  function mount(kind, html) {
    ++token;
    stopVoice();
    page = kind;
    redraw = null;
    host.className = "course personal " + kind;
    host.innerHTML = html;
    host.scrollTop = 0;
    host.parentElement.scrollTop = 0;
    find(".courseBack").onclick = back;
    enter(host, 1, 8);
  }
  const due = (p) => !stats[p.id] || stats[p.id].next <= Date.now();
  const tag = (p) =>
    readable(p.date) +
    "<span>" +
    side(p.best.color) +
    ", move " +
    p.number +
    "</span>";
  function sources() {
    mount(
      "sources",
      nav("Your side") +
        '<div class="originList">' +
        games()
          .map((g, i) => {
            const c = human(g);
            return (
              '<div class="origin"><button data-source="' +
              i +
              '"><b>' +
              readable(g.date) +
              "</b><small>" +
              g.rows.length +
              " turns</small>" +
              icon(ChevronRight, 17) +
              '</button><div class="seatPicker">' +
              ["w", "b"]
                .map(
                  (v) =>
                    '<button data-as="' +
                    v +
                    '" aria-label="I played ' +
                    side(v) +
                    '" aria-pressed="' +
                    (c === v) +
                    '" ' +
                    (g.opponent ? "disabled" : "") +
                    ">" +
                    picture({ type: "p", color: v }) +
                    side(v) +
                    "</button>",
                )
                .join("") +
              "</div></div>"
            );
          })
          .join("") +
        '</div><button id="allPast" class="primary">' +
        icon(Check, 19) +
        "Use all games</button>",
    );
    all(".origin").forEach((el, i) => {
      const g = games()[i];
      el.querySelector("[data-source]").onclick = () => {
        if (!human(g)) {
          el.querySelector("small").textContent = "Choose your side";
          return;
        }
        source = g.rows;
        home();
      };
      el.querySelectorAll("[data-as]").forEach(
        (b) =>
          (b.onclick = () => {
            if (g.opponent) return;
            ctx.assign(g, b.dataset.as);
            el.querySelectorAll("[data-as]").forEach((x) =>
              x.setAttribute("aria-pressed", x === b),
            );
            el.querySelector("small").textContent = "Saved";
          }),
      );
    });
    find("#allPast").onclick = () => {
      source = null;
      home();
    };
  }
  async function home() {
    const data = games(),
      pool = source ? data.filter((g) => g.rows === source) : data;
    const header = nav(
      "My games",
      data.length
        ? '<button id="pickSource">' +
            icon(History, 17) +
            (source ? "One game" : "Select games") +
            "</button>"
        : "",
    );
    mount(
      "home",
      header +
        '<div class="personalBody" aria-live="polite">Finding positions</div>',
    );
    if (data.length) find("#pickSource").onclick = sources;
    const run = token;
    list = await collect(pool, () => alive && run === token);
    if (!alive || run !== token) return;
    const selected = list.find((p) => p.row === ctx.startAt);
    ctx.startAt = null;
    if (selected) {
      begin([selected]);
      return;
    }
    const body = find(".personalBody");
    const unknown = pool.filter((g) => !human(g)).length;
    const change = unknown
      ? '<button class="claim">' +
        icon(History, 20) +
        (unknown === 1 ? "Choose your side for " : "Choose sides for ") +
        unknown +
        " " +
        (unknown === 1 ? "game" : "games") +
        icon(ChevronRight, 17) +
        "</button>"
      : "";
    const topics = new Map();
    for (const p of list) {
      if (!topics.has(p.topic)) topics.set(p.topic, []);
      topics.get(p.topic).push(p);
    }
    const freq = (p) => topics.get(p.topic).length + p.repeat - 1;
    const weight = (p) =>
      Number(due(p)) * 1000 -
      (Date.now() - (stats[p.id]?.last || 0) < 600000 ? 450 : 0) +
      Math.min(8, freq(p)) * 24 +
      Math.min(p.loss, 500) / 8 +
      (stats[p.id]?.misses || 0) * 8;
    list.sort((a, b) => weight(b) - weight(a));
    const pending = list.filter(due),
      start = pending.length ? pending : list;
    const groups = [...topics.entries()].sort(
      (a, b) => b[1].length - a[1].length,
    );
    const completed = list.filter((p) => stats[p.id]?.streak > 0).length;
    if (!list.length) {
      const ungraded = pool.some(
        (g) => human(g) && g.rows.some((r) => r.color === human(g) && !r.a),
      );
      body.innerHTML =
        '<div class="noPractice">' +
        icon(Target, 48) +
        "<h3>" +
        (unknown
          ? "Which side did you play?"
          : data.length
            ? "No missed chances yet"
            : "Learn from your moves") +
        "</h3><p>" +
        (unknown
          ? "Select your color to find your positions."
          : ungraded
            ? "Finish analysis to find positions to practice."
            : "Play a game. Missed chances become puzzles here.") +
        "</p>" +
        change +
        '<button class="' +
        (unknown ? "" : "primary") +
        '" id="returnBoard">' +
        icon(Play, 17) +
        "Board</button></div>";
      find("#returnBoard").onclick = ctx.board;
    } else {
      body.innerHTML =
        '<div class="focusCard">' +
        logo +
        "<div>" +
        icon(pending.length ? Target : SquareCheck, 29) +
        "<strong>" +
        (pending.length ? pending.length + " to practice" : "Caught up") +
        "</strong></div><p>" +
        start[0].topic +
        '</p><button class="primary" data-start>' +
        icon(Play, 18) +
        (pending.length ? "Start practice" : "Practice again") +
        '</button></div><div class="progressHead"><b>Focus areas</b><small>' +
        completed +
        " of " +
        list.length +
        ' solved</small></div><div class="topicList">' +
        groups
          .map(
            ([topic, items], i) =>
              '<button data-topic="' +
              i +
              '">' +
              icon(Swords, 19) +
              "<b>" +
              topic +
              "</b><span>" +
              items.filter((p) => stats[p.id]?.streak).length +
              " of " +
              items.length +
              "</span>" +
              icon(ChevronRight, 17) +
              "</button>",
          )
          .join("") +
        "</div>" +
        change;
      find("[data-start]").onclick = () => begin(start);
      all("[data-topic]").forEach(
        (el, i) =>
          (el.onclick = () =>
            begin(list.filter((p) => p.topic === groups[i][0]))),
      );
    }
    if (unknown) find(".claim").onclick = sources;
  }
  function begin(items) {
    queue = items.slice(0, 5);
    turn = 0;
    drill();
  }
  function drill() {
    const p = queue[turn],
      c = p.best.color,
      board = new Chess(p.fen);
    let picked = "",
      down = "",
      hint = 0,
      help = false,
      error = "",
      pending = false,
      finished = false,
      shown = null,
      promo = null,
      solution = p.best;
    mount(
      "drill",
      nav(
        p.topic,
        '<span class="repCount">' +
          (turn + 1) +
          " of " +
          queue.length +
          "</span>",
      ) +
        '<section class="repSpace"><div class="lessonSpace"><div class="lessonGrid" role="group" aria-label="Practice position"></div></div><div class="repInfo"><div class="repOrigin">' +
        tag(p) +
        '</div><div class="repCue" aria-live="polite"></div><div class="repTools"></div></div></section>',
    );
    const run = token,
      grid = find(".lessonGrid"),
      tools = find(".repTools"),
      cue = find(".repCue");
    const record = (success) => {
      const prev = stats[p.id] || {},
        streak = success ? (prev.streak || 0) + 1 : 0;
      stats[p.id] = {
        streak,
        last: Date.now(),
        misses: success ? 0 : Math.min(8, (prev.misses || 0) + 1),
        next:
          Date.now() +
          (success ? [1, 3, 7, 14, 30][Math.min(4, streak - 1)] * day : 0),
      };
      const active = new Set(list.map((x) => x.id));
      if (!source)
        stats = Object.fromEntries(
          Object.entries(stats).filter(([id]) => active.has(id)),
        );
      try {
        localStorage.setItem(storage, JSON.stringify(stats));
      } catch {}
    };
    const button = (key, glyph, text, extra = "") =>
      '<button data-practice="' +
      key +
      '" class="' +
      extra +
      '">' +
      icon(glyph, 17) +
      text +
      "</button>";
    function paint() {
      const preview = shown ? new Chess(shown.after) : board;
      const ok = picked
        ? board.moves({ square: picked, verbose: true }).map((m) => m.to)
        : [];
      const cells = preview
        .board()
        .flat()
        .map((piece, i) => {
          const sq = "abcdefgh"[i % 8] + (8 - (i >> 3));
          const focus =
            !finished &&
            hint &&
            (sq === p.best.from || (hint >= 2 && sq === p.best.to));
          const cls = [
            (i + (i >> 3)) % 2 ? "moss" : "",
            piece ? "occupied" : "",
            sq === picked ? "lifted" : "",
            ok.includes(sq) ? "legal" : "",
            focus ? "focusCell" : "",
            shown && [shown.from, shown.to].includes(sq) ? "justPlayed" : "",
          ].join(" ");
          return (
            '<button class="' +
            cls +
            '" data-cell="' +
            sq +
            '" aria-label="' +
            sq +
            (piece ? " " + side(piece.color) + " " + names[piece.type] : "") +
            '">' +
            (piece ? picture(piece) : "") +
            (i % 8 === (c === "w" ? 0 : 7) ? "<i>" + sq[1] + "</i>" : "") +
            (i >> 3 === (c === "w" ? 7 : 0) ? "<b>" + sq[0] + "</b>" : "") +
            "</button>"
          );
        });
      grid.innerHTML = (c === "w" ? cells : cells.reverse()).join("");
      if (promo) {
        grid.insertAdjacentHTML(
          "beforeend",
          '<div class="promotion">' +
            ["q", "r", "b", "n"]
              .map(
                (type) =>
                  '<button data-promote="' +
                  type +
                  '" aria-label="Promote to ' +
                  names[type] +
                  '">' +
                  picture({ type, color: c }) +
                  "</button>",
              )
              .join("") +
            '<button data-promote="">Back</button></div>',
        );
        all("[data-promote]").forEach(
          (btn) =>
            (btn.onclick = () => {
              const pair = promo;
              promo = null;
              btn.dataset.promote
                ? attempt(...pair, btn.dataset.promote)
                : paint();
            }),
        );
      }
      if (finished) {
        const reason = idea(shown);
        cue.innerHTML =
          '<span class="repGrade">' +
          icon(shown === solution ? Check : History, 18) +
          (shown === solution
            ? solution.lan === p.best.lan
              ? "Best move"
              : "Also works"
            : shown === p.played
              ? "You played"
              : "Reply") +
          " <u>" +
          moveText(shown) +
          "</u></span>" +
          (reason || "From " + shown.from + " to " + shown.to + ".");
        tools.innerHTML =
          '<div class="compareChoices" role="group" aria-label="Compare moves">' +
          [
            ["played", "Played", p.played],
            ["reply", "Reply", p.reply],
            ["best", "Better", solution],
          ]
            .filter((x) => x[2])
            .map(
              ([k, t, m]) =>
                '<button data-compare="' +
                k +
                '" aria-pressed="' +
                (shown === m) +
                '">' +
                t +
                "</button>",
            )
            .join("") +
          "</div><div>" +
          button("course", BookOpen, "Related lesson") +
          button(
            "next",
            ArrowRight,
            turn + 1 === queue.length ? "Done" : "Next",
            "primary",
          ) +
          "</div>";
        all("[data-compare]").forEach(
          (b) =>
            (b.onclick = () => {
              shown = { played: p.played, reply: p.reply, best: solution }[
                b.dataset.compare
              ];
              paint();
              sayLesson(spokenMove(shown) + ". " + idea(shown));
            }),
        );
        find('[data-practice="course"]').onclick = () => ctx.lesson(p.link);
        find('[data-practice="next"]').onclick = () => {
          if (++turn < queue.length) drill();
          else home();
        };
      } else {
        cue.textContent =
          error ||
          (pending
            ? "Checking your move"
            : hint === 2
              ? moveText(p.best)
              : hint
                ? "Start with the " +
                  names[p.best.piece] +
                  " on " +
                  p.best.from +
                  "."
                : p.prompt);
        tools.innerHTML =
          "<div>" +
          button("hint", Lightbulb, hint ? "More help" : "Hint") +
          button("show", BookOpen, "Show answer") +
          "</div>";
        find('[data-practice="hint"]').onclick = () => {
          if (pending) return;
          help = true;
          error = "";
          hint = Math.min(2, hint + 1);
          paint();
          sayLesson(hint === 2 ? spokenMove(p.best) : cue.textContent);
        };
        find('[data-practice="show"]').onclick = () => {
          if (!pending) {
            help = true;
            finish(p.best);
          }
        };
      }
    }
    function finish(m) {
      solution = shown = m;
      finished = true;
      pending = false;
      picked = "";
      record(!help);
      paint();
      sayLesson(spokenMove(m) + ". " + idea(m));
    }
    async function attempt(from, to, promotion) {
      if (finished || pending || promo || run !== token) return;
      picked = "";
      error = "";
      const choices = board
        .moves({ square: from, verbose: true })
        .filter((m) => m.to === to);
      if (choices.length > 1 && !promotion) {
        promo = [from, to];
        paint();
        return;
      }
      const m = choices.find((m) => m.promotion === promotion);
      if (!m) {
        error = "That move is illegal.";
        paint();
        return;
      }
      if (m.lan === p.best.lan || m.san.endsWith("#")) return finish(m);
      if (m.lan === p.played.lan)
        error = p.reply
          ? "Your game move allows " + moveText(p.reply) + "."
          : "That was your game move. Try another idea.";
      else {
        pending = true;
        paint();
        const [target, trial] = await Promise.all([
          evaluate(p.best.after, 10),
          evaluate(m.after, 10),
        ]);
        if (!alive || run !== token) return;
        pending = false;
        if (
          target &&
          trial &&
          trial.score <= target.score + 25 &&
          trial.score < 9900
        )
          return finish(m);
        const counter = legal(m.after, trial?.best);
        error = counter
          ? "Watch for " + moveText(counter) + ". Try again."
          : "Try another move or use a hint.";
      }
      help = true;
      paint();
      sayLesson(error);
    }
    function tap(s) {
      if (!s || finished || pending || promo) return;
      if (board.get(s)?.color === c) {
        picked = picked === s ? "" : s;
        error = "";
        paint();
      } else if (picked) attempt(picked, s);
    }
    grid.onpointerdown = (e) => {
      down = e.target.closest("[data-cell]")?.dataset.cell;
    };
    grid.onpointercancel = () => {
      down = "";
    };
    grid.onpointerup = (e) => {
      const a = down,
        b = document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest("[data-cell]")?.dataset.cell;
      down = "";
      if (!a || !b) return;
      if (a === b || board.get(b)?.color === c) tap(b);
      else if (board.get(a)?.color === c) attempt(a, b);
    };
    grid.onclick = (e) => {
      if (!e.detail) tap(e.target.closest("[data-cell]")?.dataset.cell);
    };
    redraw = paint;
    paint();
    sayLesson(side(c) + ". " + p.prompt);
  }
  host.back = back;
  host.refreshNotation = () => redraw?.();
  home();
  return () => {
    ++token;
    alive = false;
    stopVoice();
    delete host.back;
    delete host.refreshNotation;
  };
}
