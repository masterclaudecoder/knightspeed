import { pieceMark } from "./lessonArt";
import { lessonCue } from "./sound";
import { Chess } from "chess.js";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  ChevronsUpDown,
  Dices,
  GitFork,
  Lightbulb,
  Play,
  RotateCcw,
  Swords,
  Undo2,
} from "lucide";
import { families } from "./openingData";
import { moveText } from "./notation";
import { sayLesson, stopVoice, spokenMove } from "./voice";
import { evaluate } from "./engine";
import { enter } from "./motion";

const storageKey = "knightspeed.openings.v1";
const side = (c) => (c === "w" ? "White" : "Black");
const image = (c, p) =>
  '<img alt="" draggable="false" src="' + c + p.toUpperCase() + '.png">';
const names = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};
const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const marks = ["B", "B", "P", "N", "P", "P", "Q", "N", "R"];

// Explain a specific legal move using facts about the position. Outside
// the authored lines, only Stockfish selects the proposed continuation.
function explain(move) {
  const b = new Chess(move.after),
    piece = names[move.promotion || move.piece];
  if (b.isCheckmate())
    return "Checkmate. No capture, block or king move can stop the check.";
  if (b.isStalemate())
    return "Stalemate. The king is safe but has no legal move.";
  if (b.isDraw()) return "This position is drawn.";
  if (move.isKingsideCastle() || move.isQueensideCastle())
    return "Castling moves the king off the central files and brings the rook toward the center.";
  if (b.inCheck())
    return "Check. Capture the attacker, block the line or move the king.";
  if (move.captured)
    return (
      "The " +
      piece +
      " takes the " +
      names[move.captured] +
      " on " +
      move.to +
      ". Check for a safe recapture."
    );
  const hit = b
    .board()
    .flat()
    .filter(
      (p) =>
        p &&
        p.color !== move.color &&
        b.attackers(p.square, move.color).includes(move.to),
    )
    .sort((x, y) => values[y.type] - values[x.type])[0];
  if (hit)
    return (
      "The " +
      piece +
      " attacks the " +
      names[hit.type] +
      " on " +
      hit.square +
      ". Check its defenders."
    );
  const center = ["d4", "e4", "d5", "e5"].filter((s) =>
    b.attackers(s, move.color).includes(move.to),
  );
  if (center.length)
    return (
      "The " +
      piece +
      " controls " +
      center.join(" and ") +
      ". Compare your central breaks."
    );
  if ("nb".includes(move.piece) && "18".includes(move.from[1]))
    return (
      "The " +
      piece +
      " leaves its starting square. Check which pieces still need to develop."
    );
  return (
    "Check the change on " +
    move.to +
    ". Look for threats before continuing your plan."
  );
}
// A surprise in one family can be a known plan in another. Reuse only
// matching move orders. A superficially similar position can have a
// different tactical reason for a move.
function alternateReason(line) {
  for (const family of families) {
    for (const { steps } of family.routes) {
      if (
        line.length <= steps.length &&
        line.every((m, i) => steps[i].san === m.san)
      ) {
        return family.title + ". " + steps[line.length - 1].why;
      }
    }
  }
}
function read() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || {};
  } catch {
    return {};
  }
}
export function openings(host, icon, exit, familyId, physical) {
  const direct = families.find((f) => f.id === familyId);
  const state = read();
  const $ = (s) => host.querySelector(s);
  const all = (s) => [...host.querySelectorAll(s)];
  const bind = (s, fn) => {
    const el = $(s);
    if (el) el.onclick = fn;
  };
  const save = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {}
  };
  const button = (id, label, svg, cls = "") =>
    "<button data-" +
    id +
    ' aria-label="' +
    label +
    '" class="' +
    cls +
    '">' +
    icon(svg, 20) +
    "</button>";
  const backButton = button("exit-book", "Back", ArrowLeft, "courseBack");
  let proposed = null,
    mixed = null;
  let active = true,
    filter = "study",
    group = null,
    player,
    board,
    route,
    drill = false,
    lock = false,
    notice = "",
    selected = null,
    shown = false,
    drag,
    animated,
    promo,
    reply,
    request = 0,
    timer = null,
    lastSpoken = "",
    assisted = false,
    finished = false;
  function instruct(text) {
    if (text && lastSpoken !== text) {
      lastSpoken = text;
      sayLesson(text);
    }
  }
  function stop() {
    clearTimeout(timer);
    request++;
    reply = null;
    lock = false;
    stopVoice();
    lastSpoken = "";
  }
  function back() {
    if (physical?.close()) return true;
    if (promo) {
      promo = null;
      paint();
      return true;
    }
    if (group && !direct) library(-1);
    else exit();
    return true;
  }
  function page(markup, direction = 1) {
    physical?.close();
    host.innerHTML = markup;
    host.scrollTop = 0;
    enter(host, direction, 10);
    bind("[data-exit-book]", back);
  }
  function bookmark(f) {
    const saved = state[f.id]?.saved;
    return (
      '<button data-save-book="' +
      f.id +
      '" aria-label="' +
      (saved ? "Remove from" : "Add to") +
      ' repertoire" aria-pressed="' +
      !!saved +
      '">' +
      icon(Bookmark, 20) +
      "</button>"
    );
  }
  function bindBookmarks() {
    for (const el of all("[data-save-book]"))
      el.onclick = () => {
        const id = el.dataset.saveBook;
        const rec = (state[id] ??= {});
        rec.saved = !rec.saved;
        save();
        if (group) el.setAttribute("aria-pressed", String(rec.saved));
        else if (filter === "saved") library();
        else el.setAttribute("aria-pressed", String(rec.saved));
      };
  }
  function library(dir = 1) {
    stop();
    group = null;
    promo = null;
    mixed = null;
    host.className = "course openingLibrary";
    const selected = families.filter((f) =>
      filter === "saved"
        ? state[f.id]?.saved
        : filter === "traps"
          ? f.trap
          : !f.trap,
    );
    const filters = [
      ["study", "Lines", GitFork],
      ["traps", "Traps", Swords],
      ["saved", "Saved", Bookmark],
    ];
    page(
      '<div class="courseHead">' +
        backButton +
        '<h2>Openings</h2></div><div class="openingTabs">' +
        filters
          .map(
            ([id, name, glyph]) =>
              '<button data-book-filter="' +
              id +
              '" aria-pressed="' +
              (filter === id) +
              '">' +
              icon(glyph, 16) +
              name +
              "</button>",
          )
          .join("") +
        '</div><div class="bookRows">' +
        selected
          .map((f) => {
            const rec = state[f.id] || {};
            return (
              '<div class="bookRow"><button data-family="' +
              f.id +
              '"><span class="bookMark">' +
              pieceMark(marks[families.indexOf(f)], icon) +
              "</span><span><b>" +
              f.title +
              "</b><small>" +
              f.principle +
              "</small></span>" +
              (rec.wins ? icon(Check, 17) : "") +
              "</button>" +
              bookmark(f) +
              "</div>"
            );
          })
          .join("") +
        "</div>" +
        (selected.length
          ? '<button data-mix class="primary">' +
            icon(Dices, 19) +
            (filter === "saved" ? "Drill repertoire" : "Mixed drill") +
            "</button>"
          : '<div class="courseFinish">' +
            icon(Bookmark, 40) +
            "<p>Bookmark an opening to practice it here.</p><button data-browse>Browse lines</button></div>"),
      dir,
    );
    bindBookmarks();
    all("[data-book-filter]").forEach(
      (el) =>
        (el.onclick = () => {
          filter = el.dataset.bookFilter;
          library();
        }),
    );
    bind("[data-browse]", () => {
      filter = "study";
      library();
    });
    all("[data-family]").forEach(
      (el) =>
        (el.onclick = () =>
          open(families.find((f) => f.id === el.dataset.family))),
    );
    bind("[data-mix]", () => {
      mixed = selected;
      nextMixed();
    });
  }
  function nextMixed() {
    const available = mixed.filter(
      (f) => filter !== "saved" || state[f.id]?.saved,
    );
    if (!available.length) return library();
    const others = available.filter((f) => f.id !== state.last);
    const pool = others.length ? others : available;
    const least = Math.min(...pool.map((f) => state[f.id]?.wins || 0));
    const pending = pool.filter((f) => (state[f.id]?.wins || 0) === least);
    const f = pending[Math.floor(Math.random() * pending.length)];
    state.last = f.id;
    save();
    open(f, true);
  }
  function open(f, training = false) {
    group = f;
    const rec = (state[f.id] ??= {});
    player = rec.player || f.color;
    host.className = "course openingStudy";
    page(
      '<div class="courseHead">' +
        backButton +
        "<h2>" +
        f.title +
        "</h2>" +
        button("previous", "Undo last move", Undo2, "restart") +
        button("drill-reset", "Restart drill", RotateCcw, "restart") +
        bookmark(f) +
        '</div><div class="bookLayout studyLayout"><div class="bookMode studyTurn"></div><div class="lessonSpace"><div class="lessonGrid" role="group" aria-label="Opening board"></div></div><div class="bookPanel studyInfo"><div class="bookTip studyRead"><div class="bookCoach" role="status"></div><button data-what>What if?</button></div><div class="bookChoices"></div><div class="bookTools"></div></div></div>',
    );
    bindBookmarks();
    const grid = $(".lessonGrid");
    grid.onpointerdown = (e) => {
      drag = e.target.closest("[data-cell]")?.dataset.cell;
    };
    grid.onpointercancel = () => {
      drag = null;
    };
    grid.onpointerup = (e) => {
      const a = drag;
      drag = null;
      const z = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest("[data-cell]")?.dataset.cell;
      if (!a || !z || promo || lock || finished) return;
      if (a !== z && board.get(a)?.color === board.turn()) attempt(a, z);
      else choose(z);
    };
    grid.onclick = (e) => {
      if (!e.detail) choose(e.target.closest("[data-cell]")?.dataset.cell);
    };
    start(training);
  }
  function start(training = false, restart = false) {
    stop();
    drill = training;
    board = new Chess();
    animated = null;
    proposed = null;
    promo = null;
    notice = "";
    shown = false;
    selected = null;
    assisted = false;
    finished = false;
    const rec = state[group.id];
    // Rotate the opponent's reply each time. A learner is free to switch
    // branches by playing another move in the same family.
    const index = group.trap
      ? player === group.color
        ? 0
        : 1
      : (rec.next || 0) % group.routes.length;
    if (!restart) route = group.routes[drill ? index : 0];
    if (drill && !restart) {
      rec.next = index + 1;
      save();
    }
    if (drill && player === "b") autoReply();
    else paint();
  }
  const history = () => board.history({ verbose: true });
  function routes(line) {
    return group.routes.filter(
      (r) =>
        (!drill || !group.trap || r === route) &&
        line.every((m, i) => m.san === r.steps[i]?.san),
    );
  }
  function options(line) {
    const n = line.length;
    const choices = new Map();
    for (const r of [route, ...group.routes]) {
      if (!routes(line).includes(r)) continue;
      const step = r.steps[n];
      if (step && !choices.has(step.san))
        choices.set(step.san, { route: r, step });
    }
    return [...choices.values()];
  }
  function autoReply() {
    lock = true;
    paint();
    timer = setTimeout(() => {
      if (!active || !group || !lock) return;
      lock = false;
      const step = route.steps[board.history().length];
      if (step) advance(step.san);
    }, 720);
  }
  function advance(san) {
    lessonCue(board.move(san).san);
    proposed = null;
    selected = null;
    shown = false;
    notice = "";
    promo = null;
    reply = null;
    request++;
    const line = history(),
      matching = routes(line);
    if (matching.length && !matching.includes(route)) route = matching[0];
    if (drill) {
      if (line.length === route.steps.length) {
        finished = true;
        const rec = state[group.id];
        rec.wins = (rec.wins || 0) + 1;
        if (!assisted) rec.clean = (rec.clean || 0) + 1;
        save();
      } else if (board.turn() !== player) {
        autoReply();
        return;
      }
    }
    paint();
    if (!matching.length && !board.isGameOver()) suggest();
  }
  async function suggest() {
    const id = ++request,
      fen = board.fen();
    let result;
    try {
      result = await evaluate(fen, 9);
    } catch {}
    if (!active || !group || id !== request || fen !== board.fen()) return;
    reply =
      board.moves({ verbose: true }).find((m) => m.lan === result?.best) ||
      false;
    paint();
  }
  function choose(sq) {
    if (!sq || promo || lock || finished) return;
    if (board.get(sq)?.color === board.turn()) {
      selected = selected === sq ? null : sq;
      notice = "";
      proposed = null;
      paint();
    } else if (selected) attempt(selected, sq);
  }
  function attempt(a, z, promotion) {
    if (lock || finished) return;
    const moves = board
      .moves({ square: a, verbose: true })
      .filter((m) => m.to === z);
    if (!promotion && moves.some((m) => m.promotion)) {
      promo = { a, z };
      paint();
      return;
    }
    const m = moves.find((m) => m.promotion === promotion);
    selected = null;
    proposed = null;
    if (!m) {
      selected = a;
      notice = board.inCheck()
        ? "Get your king out of check first."
        : moves.length || board.moves({ square: a }).length
          ? "The " +
            names[board.get(a).type] +
            " can’t reach " +
            z +
            ". Try a marked square."
          : "That piece has no legal move. Choose another piece.";
      paint();
      return;
    }
    if (drill && !options(history()).some((o) => o.step.san === m.san)) {
      assisted = true;
      proposed = m;
      notice =
        group.trap &&
        group.routes.some((r) => r.steps[board.history().length]?.san === m.san)
          ? group.prompt
          : "Legal, but outside this drill. " +
            route.steps[board.history().length].why;
      paint();
      return;
    }
    advance(m.san);
  }
  function rewind(count) {
    stop();
    selected = null;
    shown = false;
    notice = "";
    promo = null;
    while (board.history().length > count) board.undo();
    const line = history();
    animated = line.at(-1)?.lan;
    paint();
    if (!routes(line).length && !board.isGameOver()) suggest();
  }
  function jump(r) {
    stop();
    drill = false;
    finished = false;
    route = r;
    board = new Chess();
    const split = r.steps.findIndex(
      (step, i) => step.san !== group.routes[0].steps[i]?.san,
    );
    const end = split < 0 ? 0 : split + 1;
    for (let i = 0; i < end; i++) board.move(r.steps[i].san);
    selected = null;
    shown = false;
    notice = "";
    promo = null;
    paint();
  }
  function draw(last, target) {
    const grid = $(".lessonGrid");
    const choices = selected
      ? board.moves({ square: selected, verbose: true }).map((m) => m.to)
      : [];
    const cells = board
      .board()
      .flat()
      .map((piece, i) => {
        const sq = "abcdefgh"[i % 8] + (8 - (i >> 3));
        const classes = [
          ((i % 8) + (i >> 3)) % 2 ? "moss" : "pale",
          piece ? "occupied" : "",
          selected === sq ? "lifted" : "",
          choices.includes(sq) ? "legal" : "",
          last && (last.from === sq || last.to === sq) ? "justPlayed" : "",
          target && (target.from === sq || target.to === sq) ? "focusCell" : "",
          piece?.type === "k" && piece.color === board.turn() && board.inCheck()
            ? "checked"
            : "",
        ];
        return (
          '<button data-cell="' +
          sq +
          '" class="' +
          classes.join(" ") +
          '" aria-label="' +
          sq +
          (piece ? " " + side(piece.color) + " " + names[piece.type] : "") +
          '">' +
          (piece ? image(piece.color, piece.type) : "") +
          (i % 8 === (player === "b" ? 7 : 0) ? "<i>" + sq[1] + "</i>" : "") +
          (i >> 3 === (player === "b" ? 0 : 7) ? "<b>" + sq[0] + "</b>" : "") +
          "</button>"
        );
      });
    grid.innerHTML = (player === "w" ? cells : cells.reverse()).join("");
    if (
      last &&
      animated !== last.lan &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      animated = last.lan;
      const a = $('[data-cell="' + last.from + '"]'),
        z = $('[data-cell="' + last.to + '"]');
      z.querySelector("img").animate(
        [
          {
            transform:
              "translate(" +
              (a.offsetLeft - z.offsetLeft) +
              "px," +
              (a.offsetTop - z.offsetTop) +
              "px)",
          },
          { transform: "translate(0,0)" },
        ],
        { duration: 185, easing: "ease-out" },
      );
    }
    if (promo) {
      grid.insertAdjacentHTML(
        "beforeend",
        '<div class="promotion">' +
          ["q", "r", "b", "n"]
            .map(
              (type) =>
                '<button aria-label="Promote to ' +
                names[type] +
                '" data-promote="' +
                type +
                '">' +
                image(board.turn(), type) +
                "</button>",
            )
            .join("") +
          "</div>",
      );
      all("[data-promote]").forEach(
        (b) =>
          (b.onclick = () => {
            const { a, z } = promo;
            promo = null;
            attempt(a, z, b.dataset.promote);
          }),
      );
    }
  }
  function paint() {
    if (!active || !group) return;
    physical?.update(board, attempt, lock || promo, finished);
    const line = history(),
      last = line.at(-1),
      n = line.length,
      choices = options(line),
      inside = routes(line).length > 0;
    const target =
      drill && shown && !lock && choices.length
        ? new Chess(board.fen()).move(choices[0].step.san)
        : null;
    const why = !n
      ? group.prompt
      : inside
        ? route.steps[n - 1].why
        : alternateReason(line) || explain(last);
    const message =
      notice || (target ? moveText(target) + ". " + choices[0].step.why : why);
    draw(last, target);
    const mode = $(".bookMode"),
      coach = $(".bookCoach"),
      actions = $(".bookChoices"),
      tools = $(".bookTools");
    $(".bookLayout").classList.toggle("training", drill);
    $("[data-previous]").hidden = drill;
    $("[data-drill-reset]").hidden = !drill || finished;
    bind("[data-drill-reset]", () => start(true, true));
    actions.hidden = drill && !finished;
    $("[data-what]").hidden = drill;
    mode.innerHTML =
      "<span>" +
      (finished
        ? "Complete"
        : board.isGameOver()
          ? "Game over"
          : image(board.turn(), "p") +
            side(board.turn()) +
            (lock ? " replies" : " to play")) +
      "</span>" +
      (drill
        ? '<span class="bookTarget">' +
          route.name +
          "</span><strong>" +
          n +
          " of " +
          route.steps.length +
          "</strong>"
        : "<button data-branches>" +
          icon(GitFork, 16) +
          (inside ? route.name : "Side line") +
          "</button>");
    coach.classList.toggle("retry", !!notice);
    if (
      coach.dataset.message !== message ||
      coach.dataset.move !== moveText(last, true)
    ) {
      coach.dataset.message = message;
      coach.dataset.move = moveText(last, true);
      const headline = notice
        ? notice.startsWith("Play another")
          ? "Try a different reply"
          : "Try again"
        : target
          ? "Hint"
          : last
            ? side(last.color) + " played " + moveText(last, true)
            : group.principle;
      coach.innerHTML = "<b>" + headline + "</b><span>" + message + "</span>";
      $(".bookTip").scrollTop = 0;
    }
    if (!lock) {
      const lead =
        drill && last && !notice && !target && n >= 2 && last.color !== player
          ? route.steps[n - 2].why + " "
          : "";
      instruct(
        target
          ? spokenMove(target) + ". " + choices[0].step.why
          : lead + message,
      );
    }
    bind("[data-branches]", () => {
      if ($("[data-jump]")) return paint();
      actions.innerHTML = group.routes
        .map((r, i) => '<button data-jump="' + i + '">' + r.name + "</button>")
        .join("");
      all("[data-jump]").forEach(
        (el) => (el.onclick = () => jump(group.routes[el.dataset.jump])),
      );
    });
    if (drill) {
      actions.innerHTML = finished
        ? '<span class="bookResult">' +
          icon(Check, 19) +
          (assisted ? "Line complete" : "Solved without help") +
          "</span>"
        : "";
      tools.innerHTML =
        "<button data-explore>" +
        icon(GitFork, 17) +
        "Explore</button>" +
        (finished
          ? '<button class="primary" data-again>' +
            icon(RotateCcw, 17) +
            "Next drill</button>"
          : "<button data-hint " +
            (lock ? "disabled" : "") +
            ">" +
            icon(Lightbulb, 17) +
            (shown ? "Hide hint" : "Get a hint") +
            "</button>");
      bind("[data-hint]", () => {
        proposed = null;
        shown = !shown;
        assisted = true;
        notice = "";
        paint();
      });
      bind("[data-again]", () =>
        finished && mixed ? nextMixed() : start(true, !finished),
      );
      if (proposed)
        $("[data-explore]").innerHTML = icon(GitFork, 17) + "Try it";
      bind("[data-explore]", () => {
        stop();
        drill = false;
        finished = false;
        notice = "";
        shown = false;
        selected = null;
        if (proposed) advance(proposed.san);
        else paint();
      });
    } else {
      if (choices.length) {
        actions.innerHTML = choices
          .map(
            ({ step, route: r }, i) =>
              '<button data-line="' +
              i +
              '"><b>' +
              moveText(step.san, true) +
              "</b>" +
              (choices.length > 1
                ? "<small>" + r.name + "</small>"
                : icon(ArrowRight, 17)) +
              "</button>",
          )
          .join("");
        all("[data-line]").forEach(
          (el) =>
            (el.onclick = () => {
              const choice = choices[el.dataset.line];
              route = choice.route;
              advance(choice.step.san);
            }),
        );
      } else if (!inside && !board.isGameOver()) {
        actions.innerHTML =
          "<button data-return-line>" +
          icon(Undo2, 17) +
          "Return</button>" +
          (reply
            ? "<button data-engine>Stockfish " +
              moveText(reply, true) +
              "</button>"
            : "<span>" +
              (reply === false ? "Try a reply" : "Stockfish…") +
              "</span>");
        bind("[data-return-line]", () => {
          let k = n - 1;
          while (k > 0 && !routes(line.slice(0, k)).length) k--;
          rewind(k);
        });
        bind("[data-engine]", () => advance(reply.san));
      } else {
        actions.innerHTML =
          "<button data-restart-line>" +
          icon(RotateCcw, 17) +
          "Start over</button><button data-alternate>" +
          icon(GitFork, 17) +
          "Other lines</button>";
        bind("[data-restart-line]", () => start());
        bind("[data-alternate]", () => $("[data-branches]").click());
      }
      tools.innerHTML =
        '<button data-side aria-label="Choose drill color">' +
        image(player, "p") +
        side(player) +
        icon(ChevronsUpDown, 16) +
        '</button><button data-train class="primary">' +
        icon(Play, 16) +
        "Start drill</button>";
      $("[data-previous]").disabled = !n;
      bind("[data-previous]", () => rewind(n - 1));
      bind("[data-what]", () => {
        notice =
          "Play another " +
          side(board.turn()) +
          " move on the board. Stockfish can suggest a reply.";
        paint();
      });
      $("[data-what]").disabled = board.isGameOver();
      bind("[data-side]", () => {
        player = player === "w" ? "b" : "w";
        state[group.id].player = player;
        save();
        paint();
      });
      bind("[data-train]", () => start(true));
    }
  }
  host.back = back;
  host.refreshNotation = paint;
  if (direct) open(direct);
  else library();
  return () => {
    active = false;
    stop();
    delete host.back;
    delete host.refreshNotation;
  };
}
