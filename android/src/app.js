import { sayGame, spokenMove, stopVoice, voicePanel } from "./voice";
import { AudioLines, Trophy, ShieldAlert } from "lucide";
import { personalCount } from "./personal";
import { learn as openLessons } from "./learn";
import { moveText, isNatural, setNatural } from "./notation";
import { GraduationCap, Languages } from "lucide";
import { request, configure, stopBot } from "./opponent";
import { previewGrade } from "./sound";
import { Bot, Lightbulb, UsersRound, Gamepad2 } from "lucide";
import { recordMoment, clearMoments } from "./moments";
import { capture, cloudPanel, clipMode } from "./cloud";
import { replacePanel, switchPage as transition } from "./motion";
import { gameList } from "./history";
import { gradeOrder, trail } from "./trails";
import {
  idea,
  boardReview,
  recaps,
  inspectMove,
  notation,
  moveIcon,
} from "./analysis";
import { checkingSound, moveSound, invalidate, soundPanel } from "./sound";
import { logSettings, trace, recording } from "./log";
import { undoInstructions } from "./undo";
import { feedbackField } from "./cloud";
import { correction, pairFor } from "./correction";
import {
  standard,
  diagram,
  labels,
  validateSet,
  compare,
  orient,
} from "./layout";
import { tools, ask, closeup } from "./crops";
import { setupSweep } from "./sweep";
import { learn } from "./classifier";
import { finderArt } from "./idle";
import { Chess } from "chess.js";
import {
  CircleCheck,
  Ban,
  Flashlight,
  TriangleAlert,
  Hand,
  Volume2,
  RefreshCw,
  Timer,
  BookOpen,
  Crosshair,
  Waypoints,
  CornerUpRight,
  Pencil,
  ThumbsUp,
  Settings,
  Camera,
  Undo2,
  Play,
  Pause,
  ArrowUpDown,
  ChartNoAxesColumn,
  History,
  LayoutGrid,
  X,
  List,
  Clock3,
  Plus,
  ChevronRight,
  ScanLine,
  RotateCw,
  Focus,
  CameraOff,
  Star,
  Check,
} from "lucide";
import {
  clearReviewCache,
  evaluate,
  analyze,
  tactic,
  stopReview,
  edition,
  switchEngine,
} from "./engine";
import * as vision from "./vision";
const $ = (s) => document.querySelector(s),
  id = (n) => $("#" + n),
  dlg = $("dialog");
function icon(paths, size = 23) {
  return (
    '<svg width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' +
    paths
      .map(
        ([tag, o]) =>
          "<" +
          tag +
          " " +
          Object.entries(o)
            .map(([k, v]) => k + '="' + v + '"')
            .join(" ") +
          "/>",
      )
      .join("") +
    "</svg>"
  );
}
const names = { w: "White", b: "Black" },
  pages = ["game", "review", "history", "learn"],
  read = (key, d) => JSON.parse(localStorage.getItem(key) || "null") ?? d;
const undoReferences = new WeakMap();
let diagnosis = null,
  slide = null;
let acceptedUntil = 0,
  acceptedTimer;
let live = true,
  opening = false,
  autoScan = false,
  ready = false,
  notice = "",
  cameraError = false;
const depths = { liveDepth: [6, 8, 10, 12], reviewDepth: [14, 16, 18] };
function depthFor(key) {
  const depth = read(key);
  return depths[key].includes(depth) ? depth : key === "liveDepth" ? 10 : 14;
}
let deepJob = null;
let minutes = read("minutes", 10),
  inc = read("inc", 0),
  lowLight = read("lowLight", true),
  trails = read("trails", true),
  badges = read("badges", true),
  flip = false,
  selected,
  game,
  startFen,
  rows,
  times,
  running = false,
  stamp,
  tab = 0,
  warning = "",
  archives = read("archives", []),
  view = null,
  lastReview = null,
  toastTimer,
  paused = false;
let mySide = null;
let opponent = null,
  guideMove = null,
  thinking = "",
  mode = "standard";
const computer = () => opponent && game.turn() === opponent.color && !result();
const coach = {
  ...{ side: "both", play: false, best: true, why: true },
  ...read("coach", {}),
};
let voicedPlay = "";
function guidePlayer() {
  const fen = game.fen();
  const key =
    !result() &&
    (computer() ||
      (mode === "suggest" && (coach.side === "both" || game.turn() === mySide)))
      ? mode + " " + fen + " " + edition + " " + depthFor("liveDepth")
      : "";
  if (thinking !== key) {
    stopBot();
    guideMove = null;
    thinking = key;
    if (key) {
      const accept = (move, fallback) => {
        if (key !== thinking || game.fen() !== fen) return;
        if (fallback) toast("Limited search");
        if (computer()) {
          tick();
          if (result()) return;
        }
        guideMove = move;
        if (!tab && !dlg.open) {
          if (computer()) sayGame("Play " + spokenMove(move));
          else {
            const lines = [voicedPlay];
            if (coach.best) lines.push("Suggestion. " + spokenMove(move));
            if (coach.why) lines.push(idea(move));
            sayGame(lines.filter(Boolean).join(". "));
          }
        }
        voicedPlay = "";
        render();
      };
      if (computer())
        request(fen, opponent, rows.at(-2)?.lan.slice(2, 4), accept);
      else
        evaluate(fen, depthFor("liveDepth")).then((v) => {
          if (key !== thinking || game.fen() !== fen) return;
          if (v?.best) accept(new Chess(fen).move(v.best));
          else {
            if (!tab && !dlg.open && voicedPlay) sayGame(voicedPlay);
            voicedPlay = "";
            id("guide").textContent = "Retry hint";
            id("guide").onclick = () => {
              thinking = "";
              guidePlayer();
            };
          }
        });
    }
  }
  const el = id("guide");
  el.hidden = !key;
  if (!key) return;
  el.innerHTML =
    icon(computer() ? Bot : Lightbulb, 18) +
    (guideMove
      ? (computer() ? "Play for " : "Best for ") +
        names[game.turn()] +
        " " +
        moveIcon(guideMove) +
        guideMove.from +
        " → " +
        guideMove.to +
        (guideMove.promotion ? " = " + guideMove.promotion.toUpperCase() : "")
      : computer()
        ? "Thinking…"
        : "Finding best move…");
  el.onclick = () => {
    if (!guideMove) return;
    if (computer() && !live && !vision.tracking())
      play(guideMove.from, guideMove.to, guideMove.promotion);
    else
      toast(
        (computer() ? "Move " : "Suggested move for ") +
          names[game.turn()] +
          " " +
          {
            p: "pawn",
            n: "knight",
            r: "rook",
            b: "bishop",
            q: "queen",
            k: "king",
          }[guideMove.piece] +
          " from " +
          guideMove.from +
          " to " +
          guideMove.to,
      );
  };
  if (badges && rows.at(-1)?.a)
    el.insertAdjacentHTML("beforeend", mark(rows.at(-1)));
  if (guideMove)
    for (const s of [guideMove.from, guideMove.to])
      id("board")
        .querySelector('[data-s="' + s + '"]')
        ?.classList.add("hintSquare");
}
const initial = () => ({ w: minutes * 60000, b: minutes * 60000 });
function save() {
  localStorage.setItem(
    "current",
    JSON.stringify({
      rows,
      times,
      minutes,
      inc,
      paused,
      startFen,
      opponent,
      mySide,
      mode,
    }),
  );
}
function applyMode(next, bot = null) {
  voicedPlay = "";
  stopBot();
  thinking = "";
  guideMove = null;
  opponent = bot;
  mode = bot ? "versus" : next === "suggest" ? "suggest" : "standard";
}
function load(data) {
  clearMoments();
  stopVoice();
  applyMode(data?.mode, data?.opponent);
  mySide = opponent
    ? opponent.color === "b"
      ? "w"
      : "b"
    : data?.mySide || null;
  flip = mySide === "b";
  invalidate();
  slide = null;
  closeFeed();
  warning = "";
  selected = null;
  running = false;
  view = null;
  startFen = data?.startFen;
  game = new Chess(startFen);
  rows = data?.rows || [];
  times = data?.times || initial();
  paused = data?.paused || false;
  for (const r of rows) {
    const m = game.move(r.lan);
    r.captured = m.captured;
    r.flags = m.flags;
    if (!r.a) grade(m, r);
  }
  show(0);
  save();
  if (result()) deepReview(rows, startFen);
}
function toast(t) {
  clearTimeout(toastTimer);
  id("toast").textContent = t;
  toastTimer = setTimeout(() => (id("toast").textContent = ""), 2400);
}
// Keep intent separate from eligibility. Time inside an overlay never
// leaks into the next player's clock, even when a transition is interrupted.
let navigating = 0;
function playSurface() {
  return (
    live &&
    !tab &&
    !view &&
    !document.hidden &&
    !navigating &&
    !dlg.open &&
    id("zoomBar").hidden &&
    !vision.frozen() &&
    id("scanMenu").hidden &&
    id("toolMenu").hidden
  );
}
function switchPage(direction, paint) {
  stopVoice();
  tick();
  invalidate();
  const ticket = ++navigating;
  transition(direction, () => {
    if (ticket !== navigating) return;
    navigating = 0;
    stamp = performance.now();
    paint();
  });
}
dlg.addEventListener("close", () => {
  stopVoice();
  if (!dlg.open) {
    stamp = performance.now();
    render();
  }
});
function modal(title, html) {
  stopVoice();
  if (!dlg.open) {
    tick();
    invalidate();
  }
  const replacing = dlg.open,
    refresh =
      replacing &&
      dlg.querySelector(".inspect") &&
      html.includes('class="inspect"');
  const currentY = dlg.scrollTop,
    oldHeight = dlg.offsetHeight;
  dlg.innerHTML =
    "<h2>" +
    title +
    '<button aria-label="Close" id="close">' +
    icon(X) +
    "</button></h2>" +
    html;
  id("close").onclick = () => dlg.close();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = refresh ? currentY : 0;
  if (replacing && !refresh) replacePanel(dlg, oldHeight);
}
function result() {
  if (times.w <= 0 || times.b <= 0)
    return (times.w <= 0 ? "Black" : "White") + " wins on time";
  if (game.isCheckmate())
    return (game.turn() === "w" ? "Black" : "White") + " wins by checkmate";
  if (game.isStalemate()) return "Stalemate";
  if (game.isDraw()) return "Draw";
  return "";
}
function clock(ms) {
  const s = Math.ceil(ms / 1000);
  return (
    String(Math.floor(s / 60)).padStart(2, "0") +
    ":" +
    String(s % 60).padStart(2, "0")
  );
}
function recovery(title, body) {
  tick();
  if (result()) return;
  modal(title, body);
  dlg.addEventListener(
    "close",
    () => {
      if (running) stamp = performance.now();
    },
    { once: true },
  );
}
function tick() {
  if (!running) return;
  const now = performance.now(),
    c = game.turn();
  if (!playSurface() || (computer() && guideMove)) {
    stamp = now;
    return;
  }
  times[c] = Math.max(0, times[c] - (now - stamp));
  stamp = now;
  id("clock" + c).textContent = clock(times[c]);
  if (times[c] === 0) {
    running = false;
    save();
    render();
    deepReview(rows, startFen);
  }
}
function pause() {
  tick();
  running = false;
  paused = true;
  save();
  render();
}
function start() {
  if (result()) return;
  cancelReview();
  stamp = performance.now();
  running = true;
  paused = false;
  render();
}
setInterval(tick, 100);
// Only sample the live game. Exclude sheets, account, other tabs and background.
setInterval(() => {
  if (
    document.hidden ||
    tab ||
    !live ||
    !vision.tracking() ||
    !vision.active() ||
    result()
  )
    return clearMoments();
  if (dlg.open) return;
  try {
    recordMoment(clipMode(), vision.momentView, () => {
      const last = rows.at(-1);
      return {
        turn: names[game.turn()],
        white: clock(times.w),
        black: clock(times.b),
        status: id("status").textContent,
        last: last?.san,
        grade: last?.a?.grade,
        line: warning || (!id("guide").hidden ? id("guide").textContent : ""),
        action: !id("sync").hidden ? "Compare" : id("missed").textContent,
      };
    });
  } catch {
    clearMoments();
  }
}, 333);
setInterval(() => {
  if (running) save();
}, 1000);
const colors = {
  Brilliant: ["#26b6ae", "!!"],
  Great: ["#5b99d7", "!"],
  Book: ["#ac865d", icon(BookOpen, 15)],
  Forced: ["#7b8691", icon(CornerUpRight, 16)],
  Tricky: ["#995fc6", icon(Waypoints, 15)],
  Miss: ["#e96b52", icon(X, 16)],
  Best: ["#85ad48", icon(Star, 15)],
  Excellent: ["#79ae93", icon(ThumbsUp, 15)],
  Good: ["#8da5b3", icon(Check, 16)],
  Inaccuracy: ["#f4bb39", "?!"],
  Mistake: ["#ed8a38", "?"],
  Blunder: ["#e55453", "??"],
};
function indicator(g) {
  return g && trails ? trail(g) : colors[g];
}
function tint() {
  return (badges && indicator(rows.at(-1)?.a?.grade)?.[0]) || "#add65b";
}
function mark(r) {
  const g = r?.a?.grade;
  const style = indicator(g);
  return g
    ? '<span class="mark' +
        (trails ? " trail" : "") +
        '" title="' +
        g +
        '" style="--grade:' +
        style[0] +
        '">' +
        style[1] +
        "</span>"
    : "";
}
async function grade(m, r, feedback) {
  const requested = edition;
  const a = await analyze(m, depthFor("liveDepth"));
  if (requested !== edition) return grade(m, r, feedback);
  if (r.a?.engine === 19 && r.a.depth >= (a?.depth || 0)) {
    if (rows.includes(r)) feedback?.(r.a.grade);
    return;
  }
  if (a) Object.assign(a, recaps(m, a));
  r.a = a;
  id("translation")?.refresh?.(r);
  if (!rows.includes(r)) {
    if (archives.some((g) => g.rows.includes(r))) {
      localStorage.setItem("archives", JSON.stringify(archives));
      if (tab === 1) review();
    }
    return;
  }
  if (!r.a) toast("Stockfish unavailable");
  feedback?.(r.a?.grade);
  save();
  render();
}
function cancelReview() {
  if (!deepJob) return;
  deepJob = null;
  stopReview();
  if (tab === 1) review();
}
function completeAt(row, depth) {
  return (
    row.a?.engine === 19 &&
    (row.a.edition || "Lite") === edition &&
    row.a.depth >= depth
  );
}
async function deepReview(list, fen, force = false) {
  const depth = depthFor("reviewDepth");
  if (!list.length || (!force && list.every((r) => completeAt(r, depth))))
    return;
  cancelReview();
  if (force) clearReviewCache(depth);
  const job = (deepJob = { list, depth, fen, progress: 0 });
  if (tab === 1) review();
  try {
    const replay = new Chess(fen);
    for (const r of list) {
      const move = replay.move(r.lan);
      if (!force && completeAt(r, depth)) {
        job.progress++;
        continue;
      }
      const a = await analyze(move, depth);
      if (deepJob !== job) return;
      if (!a) throw Error();
      job.progress++;
      Object.assign(a, recaps(move, a));
      r.a = a;
      id("translation")?.refresh?.(r);
      if (list === rows) save();
      else localStorage.setItem("archives", JSON.stringify(archives));
      if (list === rows && r === list.at(-1)) render();
      else if (tab === 1) review();
    }
  } catch {
    if (deepJob === job) toast("Review interrupted");
  } finally {
    if (deepJob === job) cancelReview();
  }
}
function play(from, to, promotion) {
  if (!mySide && !rows.length)
    return chooseSide(() => play(from, to, promotion));
  if (
    computer() &&
    (!guideMove ||
      guideMove.from !== from ||
      guideMove.to !== to ||
      (promotion && guideMove.promotion !== promotion))
  ) {
    selected = null;
    render();
    return toast("Follow the gold arrow");
  }
  if (computer()) promotion = guideMove.promotion;
  tick();
  if (result()) return;
  if (
    !promotion &&
    game
      .moves({ square: from, verbose: true })
      .some((m) => m.to === to && m.promotion)
  ) {
    modal(
      "Promote pawn",
      '<div class="grid">' +
        ["q", "r", "b", "n"]
          .map(
            (p) =>
              '<button data-p="' +
              p +
              '"><img width="52" src="' +
              game.turn() +
              p.toUpperCase() +
              '.png"></button>',
          )
          .join("") +
        "</div>",
    );
    dlg.querySelectorAll("[data-p]").forEach(
      (b) =>
        (b.onclick = () => {
          dlg.close();
          play(from, to, b.dataset.p);
        }),
    );
    return;
  }
  let m;
  try {
    m = game.move({ from, to, promotion });
  } catch {
    toast(from + " to " + to + " is illegal");
    selected = null;
    render();
    return;
  }
  cancelReview();
  if (game.isCheck()) {
    clearTimeout(toastTimer);
    id("toast").textContent = "";
  }
  const r = {
    lan: m.lan,
    san: m.san,
    captured: m.captured,
    flags: m.flags,
    color: m.color,
    time: { ...times },
    tactic: tactic(m),
    cpu: opponent?.color === m.color,
  };
  times[m.color] += inc * 1000;
  if (vision.tracking()) undoReferences.set(r, vision.preMove());
  rows.push(r);
  slide = { move: m, start: performance.now() };
  if (recording)
    trace("move", { san: m.san, lan: m.lan, fen: game.fen(), clock: r.time });
  selected = null;
  diagnosis = null;
  warning = "";
  if (result()) {
    running = false;
  } else if (!paused) start();
  save();
  render();
  acknowledge();
  grade(m, r, moveSound(m.san));
  voicedPlay = "";
  if (!tab && !dlg.open) {
    if (mode !== "suggest" || result()) sayGame(result() || spokenMove(m));
    else if (coach.play) {
      if (thinking && (coach.best || coach.why)) voicedPlay = spokenMove(m);
      else sayGame(spokenMove(m));
    }
  }
  if (result()) deepReview(rows, startFen);
}
function tap(s) {
  if (result()) return toast(result());
  if (vision.tracking() && !warning) return toast("Stop tracking to edit");
  if (s === selected) selected = null;
  else if (game.get(s)?.color === game.turn()) selected = s;
  else if (selected) {
    if (vision.tracking()) {
      const report = capture(
        "manual",
        labels(game.board()),
        vision.currentView,
        trackingMode,
        toast,
      );
      closeFeed();
      warning = "";
      toast("Recalibrate camera after move");
      play(selected, s);
      report?.(labels(game.board()));
      return;
    }
    return play(selected, s);
  } else return toast(names[game.turn()] + " to move");
  render();
}
function capturedBy(c) {
  if (live || !rows.length) return "";
  const material = { p: 1, b: 3, n: 3, r: 5, q: 9, k: 0 };
  const balance = game
    .board()
    .flat()
    .reduce(
      (n, p) => (p ? n + material[p.type] * (p.color === c ? 1 : -1) : n),
      0,
    );
  const taken = rows
    .filter((m) => m.color === c && m.captured)
    .map((m) => m.captured)
    .sort((a, b) => material[a] - material[b]);
  if (!taken.length && balance <= 0) return "";
  return (
    '<span class="captured">' +
    taken
      .map(
        (type) =>
          '<img alt="" src="' +
          (c === "w" ? "b" : "w") +
          type.toUpperCase() +
          '.png">',
      )
      .join("") +
    (balance > 0 ? "<b>+" + balance + "</b>" : "") +
    "</span>"
  );
}
let checkedSquare = null;
function player(c, checked) {
  return (
    '<div class="avatar ' +
    c +
    '"><img alt="" src="' +
    c +
    (checked ? "K" : "P") +
    '.png"></div>' +
    '<span class="playerName">' +
    (opponent?.color === c
      ? "CPU " +
        (opponent.policy === "open"
          ? "Open"
          : opponent.policy === "worst"
            ? "Worst"
            : opponent.policy === "random"
              ? "Random"
              : opponent.elo)
      : names[c]) +
    "</span>" +
    (checked
      ? '<span class="kingState">' + icon(ShieldAlert, 16) + "in check</span>"
      : capturedBy(c)) +
    '<div class="clock ' +
    c +
    (running && playSurface() && game.turn() === c ? " live" : "") +
    (times[c] === 0 ? " flag" : "") +
    '">' +
    icon((paused || !playSurface()) && game.turn() === c ? Pause : Clock3, 17) +
    '<span id="clock' +
    c +
    '">' +
    clock(times[c]) +
    "</span></div>"
  );
}
function render() {
  const modesButton = id("modes");
  modesButton.hidden = !!tab;
  if (modesButton.dataset.modeName !== mode) {
    modesButton.dataset.modeName = mode;
    modesButton.innerHTML =
      icon(
        mode === "suggest" ? Lightbulb : mode === "versus" ? Bot : Gamepad2,
        18,
      ) +
      "<span>" +
      (mode === "standard"
        ? "Modes"
        : mode === "suggest"
          ? "Suggest"
          : "Versus") +
      "</span>";
  }
  id("time").innerHTML =
    icon(Timer, 18) + "<span>" + minutes + " + " + inc + "</span>";
  const inCheck = game.isCheck();
  const mate = inCheck && game.isCheckmate();
  checkedSquare = null;
  for (const [el, c] of [
    [id("top"), flip ? "w" : "b"],
    [id("bottom"), flip ? "b" : "w"],
  ]) {
    const active = game.turn() === c && !result();
    el.classList.toggle("moving", active);
    const checked = active && inCheck;
    const winner = mate && game.turn() !== c;
    el.classList.toggle("inCheck", checked);
    el.classList.toggle("winner", winner);
    el.setAttribute(
      "aria-label",
      names[c] +
        (checked
          ? " in check"
          : winner
            ? " wins by checkmate"
            : active
              ? " to move"
              : ""),
    );
    el.innerHTML = player(c, checked);
  }
  const last = rows.at(-1),
    legal = selected
      ? game.moves({ square: selected, verbose: true }).map((m) => m.to)
      : [];
  let squares = game
    .board()
    .flat()
    .map((p, i) => {
      const file = "abcdefgh"[i % 8],
        rank = 8 - (i >> 3),
        s = file + rank;
      if (p?.type === "k" && p.color === game.turn() && inCheck)
        checkedSquare = s;
      const cl = [
        ((i % 8) + rank) % 2 ? "dark" : "",
        last?.lan.includes(s) ? "last" : "",
        selected === s ? "chosen" : "",
        legal.includes(s) ? (p ? "target capture" : "target") : "",
        checkedSquare === s ? (mate ? "check mated" : "check") : "",
      ].join(" ");
      return (
        '<div data-s="' +
        s +
        '" class="square ' +
        cl +
        '">' +
        (i % 8 === (flip ? 7 : 0) ? "<i>" + rank + "</i>" : "") +
        (rank === (flip ? 8 : 1) ? "<b>" + file + "</b>" : "") +
        (p
          ? '<img draggable="false" alt="' +
            p.color +
            p.type +
            '" src="' +
            p.color +
            p.type.toUpperCase() +
            '.png">'
          : "") +
        (badges && last?.lan.slice(2, 4) === s ? mark(last) : "") +
        "</div>"
      );
    });
  id("board").style.setProperty("--move", tint());
  id("board").innerHTML = (flip ? squares.reverse() : squares).join("");
  if (
    slide &&
    !live &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    const elapsed = performance.now() - slide.start;
    if (elapsed < 190) {
      const m = slide.move;
      function glide(a, b) {
        if (slide.reverse) [a, b] = [b, a];
        const img = id("board").querySelector('[data-s="' + b + '"] img');
        if (!img) return;
        const sign = flip ? -1 : 1;
        const x = ((a.charCodeAt(0) - b.charCodeAt(0)) * sign * 100) / 0.96;
        const y = ((b[1] - a[1]) * sign * 100) / 0.96;
        img.style.zIndex = 3;
        const anim = img.animate(
          [
            { transform: "translate(" + x + "%," + y + "%)" },
            { transform: "translate(0,0)" },
          ],
          {
            duration: 190,
            delay: -elapsed,
            easing: "cubic-bezier(.2,.8,.24,1)",
          },
        );
        anim.onfinish = () => (img.style.zIndex = "");
      }
      glide(m.from, m.to);
      const rank = m.from[1];
      if (m.flags.includes("k")) glide("h" + rank, "f" + rank);
      if (m.flags.includes("q")) glide("a" + rank, "d" + rank);
    }
  }
  id("run").innerHTML = icon(!live ? Camera : running ? Pause : Play);
  id("run").ariaLabel = !live
    ? "Return to camera"
    : running
      ? "Pause clock"
      : "Start clock";
  id("run").disabled = !!result();
  id("undo").disabled = !rows.length;
  const side = id("sideMoves");
  const atEnd =
    side.scrollHeight - side.scrollTop - side.clientHeight < 10 &&
    side.scrollWidth - side.scrollLeft - side.clientWidth < 10;
  const first = Number(startFen?.split(" ")[5] || 1),
    offset = Number(startFen?.split(" ")[1] === "b");
  const html = rows.length
    ? rows
        .map(
          (r, i) =>
            '<button data-ply="' +
            i +
            '"><small>' +
            Math.floor(first + (i + offset) / 2) +
            "</small>" +
            moveIcon(r) +
            notation(moveText(r, true)) +
            (badges ? mark(r) : "") +
            "</button>",
        )
        .join("")
    : '<button class="wide" id="boardSetup">' +
      icon(Pencil, 17) +
      'Set position</button><button class="wide" id="boardLearn">' +
      icon(GraduationCap, 19) +
      "Practice</button>";
  if (side.lastHTML !== html) {
    side.innerHTML = side.lastHTML = html;
    side.classList.toggle("empty", !rows.length);
    side
      .querySelectorAll("[data-ply]")
      .forEach(
        (b, i) =>
          (b.onclick = () => inspectMove(rows, startFen, i, modal, icon, mark)),
      );
    if (!rows.length) {
      id("boardSetup").onclick = () => editPosition();
      id("boardLearn").onclick = () => $("nav button:nth-child(5)").click();
    }
  }
  if (!live && !tab && (atEnd || side.dataset.count !== String(rows.length))) {
    side.scrollTop = side.scrollHeight;
    side.scrollLeft = side.scrollWidth;
    side.dataset.count = String(rows.length);
  }
  guidePlayer();
  cameraControls();
  line();
  if (tab === 1) review();
  if (tab === 2) history(false);
}
function sideOptions(side) {
  return ["w", "b"]
    .map(
      (c) =>
        '<button data-seat="' +
        c +
        '" aria-pressed="' +
        (c === side) +
        '"><img class="mini" alt="" src="' +
        c +
        'P.png">' +
        names[c] +
        "</button>",
    )
    .join("");
}
function pickSide(c) {
  mySide = c;
  flip = c === "b";
  save();
  render();
}
function chooseSide(resume) {
  modal("Play as", '<div class="seatPicker">' + sideOptions(null) + "</div>");
  dlg.querySelectorAll("[data-seat]").forEach(
    (b) =>
      (b.onclick = () => {
        dlg.addEventListener("close", resume, { once: true });
        pickSide(b.dataset.seat);
        dlg.close();
      }),
  );
}
function line() {
  const last = rows.at(-1),
    end = result(),
    el = id("line");
  const seats = id("seats");
  seats.hidden = !!(
    rows.length ||
    running ||
    warning ||
    end ||
    opponent ||
    vision.tracking() ||
    mode === "suggest"
  );
  if (!seats.hidden && seats.dataset.active !== String(mySide)) {
    seats.dataset.active = String(mySide);
    seats.innerHTML = "<span>Play as</span>" + sideOptions(mySide);
    seats
      .querySelectorAll("button")
      .forEach((b) => (b.onclick = () => pickSide(b.dataset.seat)));
  }
  el.hidden = !seats.hidden;
  id("moveList").hidden = !rows.length;
  const grade = badges && last?.a?.grade;
  el.className =
    warning && !end ? (diagnosis?.illegal ? "warn illegal" : "warn") : "";
  el.classList.toggle("mateResult", !!end && game.isCheckmate());
  el.innerHTML = el.classList.contains("mateResult")
    ? icon(Trophy, 20) +
      "<strong>Checkmate</strong><span>" +
      (game.turn() === "w" ? "Black" : "White") +
      " wins</span>" +
      icon(ChevronRight, 16)
    : end
      ? icon(CircleCheck, 18) + end
      : warning
        ? icon(diagnosis?.illegal ? Ban : TriangleAlert, 18) +
          warning +
          icon(ChevronRight, 16)
        : last
          ? moveIcon(last) +
            notation(moveText(last)) +
            (grade
              ? '<span class="verdict" style="--accent:' +
                tint() +
                '">' +
                mark(last) +
                grade +
                "</span>"
              : "") +
            icon(ChevronRight, 16)
          : icon(Gamepad2, 18) +
            mode[0].toUpperCase() +
            mode.slice(1) +
            icon(ChevronRight, 16);
}
// Changing posture can turn the vertical list into a horizontal strip.
new ResizeObserver(([entry]) => {
  const side = entry.target;
  if (!entry.contentRect.width || !side.dataset.count) return;
  side.scrollLeft = side.scrollWidth;
  side.scrollTop = side.scrollHeight;
}).observe(id("sideMoves"));
let leaveLearn;
function show(i, practice = null) {
  leaveLearn?.();
  leaveLearn = null;
  if (i === 2) delete id("history").dataset.key;
  tab = i;
  pages.forEach((p, j) => (id(p).hidden = i !== j));
  const selectedTab = i ? i + 1 : live ? 0 : 1;
  id("game").classList.toggle("liveView", live);
  $("nav").innerHTML = ["Camera", "Board", "Analysis", "History", "Learn"]
    .map(
      (t, j) =>
        '<button class="' +
        (selectedTab === j ? "active" : "") +
        '">' +
        icon(
          [Camera, LayoutGrid, ChartNoAxesColumn, History, GraduationCap][j],
          23,
        ) +
        t +
        "</button>",
    )
    .join("");
  $("nav")
    .querySelectorAll("button")
    .forEach(
      (b, j) =>
        (b.onclick = () => {
          if (j === selectedTab && j > 0) return;
          switchPage(j > selectedTab ? 1 : -1, () => {
            // An archived game is a review choice, never a live board.
            view = j === 2 ? reviewArchive() : null;
            menu(false);
            scanMenu(false);
            if (j < 2) live = j === 0;
            if (j !== 0 && !vision.tracking() && (vision.active() || opening))
              closeFeed();
            show(Math.max(0, j - 1));
            if (j === 0 && !vision.active() && !opening && !result())
              openFeed();
          });
        }),
    );
  $("main").scrollTop = 0;
  if (i === 3)
    leaveLearn = openLessons(id("learn"), icon, {
      source: practice?.list,
      startAt: practice?.row,
      games: () => [
        {
          rows,
          startFen,
          mySide,
          opponent,
          date: "Current game",
          current: true,
        },
        ...archives.filter((g) => !g.archived),
      ],
      assign: (g, c) => {
        if (g.current) {
          mySide = c;
          save();
        } else {
          g.mySide = c;
          localStorage.setItem("archives", JSON.stringify(archives));
        }
      },
      releaseCamera: () => {
        if (vision.active() || opening) closeFeed();
      },
      board: () => $("nav button:nth-child(2)").click(),
    });
  render();
  window.scrollTo(0, 0);
}
let down;
id("board").onpointerdown = (e) => {
  down = e.target.closest("[data-s]")?.dataset.s;
};
id("board").onpointercancel = () => (down = null);
id("board").onpointerup = (e) => {
  const s = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-s]")
    ?.dataset.s;
  if (!s || !down) return;
  if (s !== down && game.get(down)?.color === game.turn()) selected = down;
  tap(s);
  down = null;
};
id("settings").innerHTML = icon(Settings, 25);
id("undo").innerHTML = icon(Undo2);
id("flip").innerHTML = icon(ArrowUpDown);
id("flip").onclick = () => {
  flip = !flip;
  render();
};
id("run").onclick = () => {
  if (!live) return $("nav button").click();
  if (running) pause();
  else if (!mySide && !rows.length) chooseSide(start);
  else start();
};
function undoMove(camera = false) {
  stopVoice();
  if (!camera) closeFeed();
  clearTimeout(acceptedTimer);
  acceptedUntil = 0;
  warning = "";
  running = false;
  paused = true;
  cancelReview();
  times = rows.pop().time;
  invalidate();
  const undone = game.undo();
  slide = { move: undone, reverse: true, start: performance.now() };
  if (recording) trace("undo", { fen: game.fen() });
  selected = null;
  save();
  render();
}
id("undo").onclick = () => {
  if (!rows.length) return;
  if (!vision.tracking()) {
    undoMove();
    return toast("Move undone. Clock paused.");
  }
  const last = rows.at(-1),
    target = undoReferences.get(last);
  const move = game.history({ verbose: true }).at(-1);
  const before = labels(new Chess(move.before).board()),
    after = labels(game.board());
  const changed = before.flatMap((p, i) => (p === after[i] ? [] : [i]));
  const reportUndo = capture(
    "undo",
    after,
    vision.currentView,
    trackingMode,
    toast,
  );
  const resume = running,
    wasPaused = paused;
  recovery(
    "Undo " + moveText(move, true) + "?",
    diagram(before, changed) +
      undoInstructions(move) +
      feedbackField() +
      '<small id="undoState" role="status">Restore marked pieces.</small><button class="primary" id="confirmUndo" disabled>Continue</button><button id="verifyUndo" hidden>Verify manually</button>',
  );
  if (!dlg.open) return;
  orient();
  const button = id("confirmUndo"),
    manual = id("verifyUndo"),
    status = id("undoState");
  let verifying = !target;
  const since = performance.now();
  function update() {
    const state = vision.restoreState(target, changed);
    const ready = state === "match" || (verifying && state === "check");
    button.disabled = !ready;
    manual.hidden =
      verifying || state !== "check" || performance.now() - since < 1800;
    button.hidden = !manual.hidden;
    const message =
      state === "match"
        ? "Board matches"
        : state === "wait"
          ? "Keep the board visible."
          : verifying
            ? "Check marked squares."
            : "Restore marked pieces.";
    if (status.textContent !== message) status.textContent = message;
    const label =
      verifying && state === "check" ? "I restored the pieces" : "Continue";
    if (button.textContent !== label) button.textContent = label;
    return ready;
  }
  const timer = setInterval(update, 120);
  dlg.addEventListener("close", () => clearInterval(timer), { once: true });
  manual.onclick = () => {
    verifying = true;
    update();
  };
  button.onclick = () => {
    if (!update() || !vision.start()) return;
    const reason = correctionReason("undo");
    dlg.close();
    undoMove(true);
    reportUndo?.(labels(game.board()), reason);
    paused = wasPaused;
    if (resume) start();
    else render();
    save();
    toast("Move undone");
  };
};
id("moveList").innerHTML = icon(List, 20);
id("moveList").onclick = () =>
  switchPage(1, () => {
    show(1);
    (id("movesTab") || id("showMoves"))?.click();
  });
id("line").onclick = () => {
  if (!result() && warning && vision.tracking()) return id("sync").click();
  if (result()) return switchPage(1, () => show(1));
  if (!rows.length) {
    id("modes").click();
    return;
  }
  inspectMove(rows, startFen, rows.length - 1, modal, icon, mark);
};
function closeFeed() {
  clearMoments();
  clearTimeout(acceptedTimer);
  acceptedUntil = 0;
  vision.stop();
  id("zoomBar").hidden = true;
  id("zoomLevel").textContent = "Auto";
  id("zoom").value = 1;
  autoScan = opening = ready = false;
  diagnosis = null;
  notice = warning = "";
}

function acknowledge() {
  const last = rows.at(-1);
  if (!last || !vision.tracking()) return;
  acceptedUntil = performance.now() + 850;
  notice = "Tracking";
  clearTimeout(acceptedTimer);
  acceptedTimer = setTimeout(() => {
    acceptedUntil = 0;
    cameraControls();
  }, 875);
  cameraControls();
}
function cameraControls() {
  const on = vision.active(),
    locked = vision.tracking(),
    frozen = vision.frozen();
  const finder = id("finder");
  finder.classList.toggle("stream", on);
  id("zoomLevel").hidden = !on || frozen || !!result();
  finder.classList.toggle("frozen", frozen);
  const idle = id("idle");
  const stage = cameraError
    ? "error"
    : opening
      ? "opening"
      : result()
        ? "done"
        : rows.length || startFen
          ? "resume"
          : "ready";
  const state = [
    stage,
    rows.length,
    rows.at(-1)?.san,
    startFen,
    game.turn(),
    result(),
  ].join("-");
  if (!on && idle.dataset.key !== state) {
    idle.dataset.key = state;
    idle.dataset.stage = stage;
    idle.innerHTML =
      (cameraError
        ? icon(CameraOff, 48)
        : stage === "resume" || stage === "done"
          ? diagram(labels(game.board())).replace(
              'id="setupGrid"',
              'class="analysisGrid resumeGrid" aria-hidden="true"',
            )
          : finderArt) +
      "<b>" +
      (cameraError
        ? "Camera unavailable"
        : opening
          ? "Opening camera…"
          : result() ||
            (stage === "resume" ? "Resume game" : "Frame the full board")) +
      "</b>" +
      (cameraError
        ? "<small>Allow camera access in Settings</small>"
        : opening
          ? "<small>Keep all four corners visible</small>"
          : stage === "done"
            ? '<button id="showFinal">Review game</button>'
            : "<small>" +
              (stage === "resume"
                ? (rows.length ? moveText(rows.at(-1), true) + ". " : "") +
                  "Line up the board to resume"
                : "Keep all four corners in view, then tap Track") +
              '</small><button id="position">' +
              icon(Pencil, 15) +
              "Set position</button>");
    if (id("showFinal"))
      id("showFinal").onclick = () => switchPage(1, () => show(1));
    const grid = idle.querySelector(".resumeGrid");
    if (grid) {
      for (const s of rows.at(-1)?.lan.match(/[a-h][1-8]/g) || []) {
        grid.children[
          (8 - Number(s[1])) * 8 + s.charCodeAt(0) - 97
        ].classList.add("hintSquare");
      }
    }
    if (id("position")) id("position").onclick = () => editPosition();
  }
  const accepted =
    locked &&
    performance.now() < acceptedUntil &&
    !!rows.length &&
    notice !== "On hold";
  const status = id("status");
  const guidance = {
    "No match": "Move unclear",
    "Check glare": "Tilt away from glare",
    "View blocked": "Clear the board view",
  };
  const mate = game.isCheckmate();
  const caption = mate
    ? "Checkmate"
    : result()
      ? "Game over"
      : accepted
        ? moveText(rows.at(-1), true) + " recorded"
        : notice === "Check position" && vision.suggestedMove()
          ? "Review move"
          : guidance[notice] || notice;
  finder.dataset.phase = result()
    ? "done"
    : accepted
      ? "accepted"
      : !on
        ? stage
        : caption === "Illegal move"
          ? "illegal"
          : /Hand|position|blocked|alignment|glare|Follow|unclear|Review|displaced|corner/.test(
                caption,
              )
            ? "warning"
            : /Checking/.test(caption)
              ? "checking"
              : caption === "Tracking"
                ? "live"
                : ready
                  ? "found"
                  : "search";
  status.dataset.illegal = caption === "Illegal move";
  status.dataset.accepted = accepted;
  if (
    status.textContent !== caption ||
    status.dataset.confirmed !== String(accepted)
  ) {
    const pictogram = mate
      ? Trophy
      : caption === "Illegal move"
        ? Ban
        : accepted || caption === "Review move"
          ? CircleCheck
          : /Hand/.test(caption)
            ? Hand
            : /No match|View blocked|Show all corners|Piece displaced|Check position|Check alignment|Check glare/.test(
                  notice,
                )
              ? TriangleAlert
              : /Reacquiring|Aligning/.test(caption)
                ? RefreshCw
                : ScanLine;
    status.dataset.confirmed = accepted;
    status.getAnimations().forEach((a) => a.cancel());
    status.innerHTML = icon(pictogram, 17);
    status.append(document.createTextNode(caption));
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      status.animate(
        [
          { opacity: 0.72, transform: "translateY(2px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 150, easing: "ease-out" },
      );
  }
  const hint = notice === "Check position" && vision.suggestedMove();
  const prompt = hint ? "Review move" : "Add move";
  if (!id("missed").firstElementChild || id("missed").textContent !== prompt)
    id("missed").innerHTML = icon(hint ? CircleCheck : Pencil, 15) + prompt;
  id("missed").classList.toggle("primary", !!hint);
  id("missed").hidden = !locked || !!result();

  id("status").dataset.alert =
    !accepted &&
    /No match|View blocked|Piece displaced|Check position|Check alignment|Hold steady|Reacquiring|Show all corners|Check glare/.test(
      notice,
    );
  id("sync").hidden =
    !!hint ||
    !locked ||
    !!result() ||
    ![
      "No match",
      "Piece displaced",
      "Illegal move",
      "Check position",
      "Check alignment",
    ].includes(notice);
  if (!id("sync").hidden) id("missed").hidden = true;
  if (!id("sync").firstElementChild)
    id("sync").innerHTML = icon(RefreshCw, 15) + "Compare";
  const hide = !on || locked || !!result();
  id("cameraTools").hidden = hide || frozen;
  id("scanHub").hidden = hide || frozen;
  if (hide || frozen) {
    menu(false);
    scanMenu(false);
  }
  id("scan").hidden = frozen || (!ready && !!vision.lastFrame());
  if (!id("scan").dataset.busy)
    id("scan").disabled = !ready && !vision.lastFrame();
  id("savedScan").hidden = frozen || ready || !vision.lastFrame();
  const button = id("camera");
  button.disabled = opening || (on && !locked && !ready && !frozen);
  button.innerHTML = frozen
    ? "Cancel"
    : result()
      ? icon(CircleCheck) + "End game"
      : locked
        ? icon(CameraOff, 20) + "Stop"
        : on
          ? icon(ScanLine, 20) + "Track"
          : icon(Camera, 20) +
            (cameraError
              ? "Retry"
              : stage === "resume"
                ? "Resume camera"
                : "Open camera");
  if (result()) button.disabled = false;
  else if (!live) {
    button.disabled = false;
    button.innerHTML = rows.length
      ? icon(ChartNoAxesColumn, 20) + "Analysis"
      : icon(Plus, 20) + "New game";
  }
}
function menu(open) {
  if (open !== !id("toolMenu").hidden) {
    tick();
    stamp = performance.now();
  }
  id("toolMenu").hidden = !open;
  id("cameraTools").setAttribute("aria-expanded", open);
  id("cameraTools").innerHTML =
    icon(open ? X : Focus, 18) + (open ? "Close" : "Tools");
}
menu(false);
function activeSamples() {
  return useSet ? references : [];
}
function profileState() {
  return references.length
    ? useSet
      ? "Saved set active"
      : "Saved set off"
    : "Standard recognition";
}
function scanMenu(open) {
  const hub = id("scanHub");
  if (hub.firstChild?.nodeType === 1 && open === !id("scanMenu").hidden) return;
  tick();
  stamp = performance.now();
  hub.innerHTML =
    icon(open ? X : ScanLine, 18) + (open ? "Close" : "Scan board");
  hub.setAttribute("aria-expanded", open);
  id("scanMenu").hidden = !open;
  if (open) {
    id("profileState").textContent = profileState();
    id("profileChoice").hidden = !references.length;
    id("useSet").checked = useSet;
  }
}
scanMenu(false);
id("scanHub").onclick = () => {
  menu(false);
  scanMenu(id("scanMenu").hidden);
};
id("scanMenu").onclick = (e) => {
  if (e.target.closest("button")) scanMenu(false);
};
id("cameraTools").onclick = () => {
  scanMenu(false);
  menu(id("toolMenu").hidden);
};
id("toolMenu").onclick = () => {
  if (!vision.frozen()) menu(false);
};
function openFeed() {
  if (opening || vision.active()) return;
  if (running) pause();
  live = true;
  opening = true;
  ready = false;
  selected = null;
  cameraError = false;
  show(0);
  if (recording) trace("camera", { fen: game.fen() });
  let pairKey,
    cachedPair,
    legalFen,
    legalMoves,
    pending,
    since,
    shownHint,
    lastWarning = 0,
    pendingWarning = "",
    pendingDetail = null;
  vision.setup({
    zoomRange(min, failed) {
      id("zoom").min = Math.ceil(min * 10 - 1e-6) / 10;
      id("wideZoom").hidden = +id("zoom").min >= 1;
      id("wideZoom").textContent = Number(id("zoom").min) + "×";
      id("lessZoom").disabled = false;
      if (failed) {
        id("zoom").value = 1;
        id("zoomLevel").textContent = "1.0×";
        toast("Wide lens unavailable. Back at 1×");
      }
    },
    status(text, canStart) {
      if (autoScan && canStart && playSurface() && !vision.tracking()) {
        autoScan = false;
        scanPieces();
      }
      if (vision.tracking() && text.startsWith("Checking"))
        text = "Checking move";
      if (vision.tracking() && text !== "On hold") {
        const now = performance.now();
        if (text !== pending) {
          pending = text;
          since = now;
        }
        // A short-lived candidate gets an amber outline, not another caption.
        const delay =
          text === "Hand in view"
            ? 120
            : text === "Tracking"
              ? 190
              : text === "Check position" || text === "Check alignment"
                ? 520
                : /No match|Check glare|View blocked/.test(text)
                  ? 550
                  : text.startsWith("Checking")
                    ? 85
                    : 320;
        if (text !== notice && now - since < delay) return;
        // Don't cycle through competing square names while evidence fluctuates.
        if (
          text === notice &&
          warning &&
          pendingWarning &&
          warning !== pendingWarning &&
          now - lastWarning < 650
        )
          return;
        if (warning !== pendingWarning) lastWarning = now;
      } else pending = null;
      if (text !== "On hold") diagnosis = pendingDetail;
      if (warning !== pendingWarning && text !== "On hold") {
        warning = pendingWarning;
        line();
      }
      const hint = vision.suggestedMove()?.lan;
      if (
        !opening &&
        text === notice &&
        ready === canStart &&
        hint === shownHint
      )
        return;
      shownHint = hint;
      opening = false;
      notice = text;
      ready = canStart;
      cameraControls();
    },
    references: activeSamples,
    lowLight: () => lowLight,
    illegal: () => diagnosis?.illegal,
    mode: () => trackingMode,
    position: () => game.board().flat(),
    last: () => rows.at(-1)?.lan,
    checkedKing: () => checkedSquare,
    guide: () => guideMove?.lan,
    computer,
    againstBot: () => !!opponent,
    tint,
    badge: () => (badges ? mark(rows.at(-1)) : ""),
    pair: (cells) => {
      const key = game.fen() + ":" + cells.join(",");
      if (key !== pairKey) {
        cachedPair = pairFor(game, cells);
        pairKey = key;
      }
      return cachedPair;
    },
    replies: (move) => new Chess(move.after).moves({ verbose: true }),
    checking: checkingSound,
    play: recordCameraMoves,
    moves: () => {
      const fen = game.fen();
      if (fen !== legalFen) {
        legalMoves = game.moves({ verbose: true });
        legalFen = fen;
      }
      return legalMoves;
    },
    turn: () => game.turn(),
    highlighted: () =>
      ["Illegal move", "Piece displaced", "Check position"].includes(notice) &&
      !dlg.open
        ? diagnosis?.cells
        : undefined,
    warn: (w, detail) => {
      pendingDetail = detail;
      pendingWarning = w;
    },
    lost: () => {
      if (id("confirmUndo")) dlg.close();
      closeFeed();
      cameraError = true;
      pause();
    },
    enabled: () =>
      !paused && playSurface() && !result() && (!computer() || !!guideMove),
  });
}
function recordCameraMoves(moves) {
  for (const move of moves) {
    play(move.from, move.to, move.promotion);
    if (moves.length > 1) undoReferences.delete(rows.at(-1));
  }
}
function correctionReason(kind) {
  const reason = id("reportReason")?.value;
  if (reason && recording) trace("correction", { kind, reason });
  return reason || undefined;
}
id("missed").onclick = () => addCameraMove();
function addCameraMove(preset = "", pending) {
  const report =
    pending ||
    capture(
      "missed",
      labels(game.board()),
      vision.currentView,
      trackingMode,
      toast,
    );
  correction(game, diagnosis?.cells, recovery, icon(RotateCw, 18), (moves) => {
    if (
      opponent &&
      (moves.length !== 1 || (computer() && moves[0]?.lan !== guideMove?.lan))
    ) {
      toast("Enter the indicated move");
      return false;
    }
    if (!vision.tracking() || result() || !moves.length || !vision.start())
      return false;
    const reason = correctionReason("missed");
    dlg.close();
    recordCameraMoves(moves);
    report?.(labels(game.board()), reason);
    return true;
  });
  if (id("reportReason")) id("reportReason").value = preset;
}
id("sync").onclick = () => {
  const shot = vision.currentView();
  const report = capture(
    "compare",
    labels(game.board()),
    () => shot,
    trackingMode,
    toast,
  );
  recovery(
    "Compare boards",
    diagram(labels(game.board()), diagnosis?.cells) +
      '<p id="syncHelp">Clock held. ' +
      (diagnosis?.detail || "Restore this position or enter a missed move.") +
      "</p>" +
      feedbackField() +
      '<button id="recoverMove">' +
      icon(Pencil, 17) +
      'Add move</button><button id="confirmSync" class="primary">' +
      icon(Check, 19) +
      "Pieces match</button>",
  );
  if (!dlg.open) return;
  orient();
  compare(shot, "Recorded", vision.orientation());
  id("recoverMove").onclick = () =>
    addCameraMove(id("reportReason").value, report);
  id("confirmSync").onclick = () => {
    if (!vision.start()) {
      id("syncHelp").textContent = "Hold steady and retry.";
      return;
    }
    report?.(labels(game.board()), correctionReason("compare"));
    warning = "";
    dlg.close();
    render();
  };
};
id("zoomLevel").onclick = () => {
  tick();
  stamp = performance.now();
  id("zoomBar").hidden = !id("zoomBar").hidden;
  scanMenu(false);
  menu(false);
};
function zoomTo(value) {
  id("zoom").value = value || 1;
  id("zoomLevel").textContent = value
    ? Number(id("zoom").value).toFixed(1) + "×"
    : "Auto";
  vision.setZoom(value ? Number(id("zoom").value) : 0);
}
id("wideZoom").onclick = () => zoomTo(+id("zoom").min);
id("autoZoom").onclick = () => zoomTo(0);
id("zoom").oninput = (e) => zoomTo(e.target.value);
id("moreZoom").onclick = () => zoomTo(+id("zoom").value + 0.1);
id("lessZoom").onclick = () =>
  zoomTo(Math.max(+id("zoom").min, +id("zoom").value - 0.1));
document.addEventListener(
  "pointerdown",
  (e) => {
    if (!id("zoomBar").hidden && !e.target.closest("#zoomBar,#zoomLevel")) {
      id("zoomBar").hidden = true;
      stamp = performance.now();
    }
  },
  true,
);
id("manual").onclick = () => vision.manual();
id("rotate").onclick = () => vision.rotateGrid();
id("camera").onclick = () => {
  if (!live && !result())
    return rows.length ? switchPage(1, () => show(1)) : newGame();
  if (vision.frozen()) return vision.manual();
  if (result()) return endGame();
  id("zoomBar").hidden = true;
  if (vision.tracking()) {
    closeFeed();
    pause();
    return;
  }
  if (!vision.active()) return openFeed();
  if (!mySide && !rows.length) return chooseSide(() => id("camera").click());
  if (vision.start()) {
    paused = false;
    warning = "";
    if (rows.length) start();
    render();
  }
};
function endGame() {
  modal(
    "End game",
    "<p>" +
      (result() || "Finish this game?") +
      '</p><button class="primary" id="finish">' +
      icon(CircleCheck, 18) +
      'Save and review</button><button class="wide" id="stay">Go back</button>',
  );
  id("stay").onclick = () => dlg.close();
  id("finish").onclick = () => {
    archive(true);
    const finished = archives[0];
    dlg.close();
    load();
    view = finished;
    show(1);
    if (deepJob?.list !== finished.rows)
      deepReview(finished.rows, finished.startFen);
  };
}
function archive(finished = false) {
  if (!rows.length && !result() && !finished) return;
  archives.unshift({
    mySide,
    startFen,
    mode,
    opponent,
    rows,
    times,
    minutes,
    inc,
    date: new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
    result: result() || (finished ? "Finished" : "Unfinished"),
  });
  let recent = 0;
  archives = archives.filter((a) => a.archived || ++recent <= 50);
  localStorage.setItem("archives", JSON.stringify(archives));
}
const modes = [
  ["standard", "Standard", UsersRound, "Two players without hints"],
  ["suggest", "Suggest", Lightbulb, "Live hints and optional coaching"],
  ["versus", "Versus", Bot, "Play against the computer"],
];
function modeCards(fresh) {
  return (
    '<div class="modeCards">' +
    modes
      .map(([key, title, glyph, caption]) => {
        const active = !fresh && key === mode;
        return (
          '<button class="wide modeCard' +
          (fresh && key === "standard" ? " primary" : "") +
          '" data-mode="' +
          key +
          '"' +
          (!fresh ? ' aria-pressed="' + active + '"' : "") +
          ">" +
          icon(glyph, 23) +
          "<span><b>" +
          title +
          "</b><small>" +
          caption +
          "</small></span>" +
          icon(active ? CircleCheck : ChevronRight, 18) +
          "</button>"
        );
      })
      .join("") +
    "</div>"
  );
}
function changeMode(next, fresh, bot, seat) {
  if (fresh) {
    const reopen = vision.active();
    tick();
    archive();
    dlg.close();
    load({ mode: next, opponent: bot, mySide: seat });
    if (reopen) openFeed();
  } else {
    applyMode(next, bot);
    if (bot) mySide = bot.color === "b" ? "w" : "b";
    else if (seat) mySide = seat;
    if (!rows.length) flip = mySide === "b";
    selected = null;
    save();
    dlg.close();
    render();
  }
}
function setEdition(value) {
  if (value === edition) return;
  const job = deepJob;
  cancelReview();
  switchEngine(value);
  if (job) deepReview(job.list, job.fen);
  if (tab === 1) review();
}
function suggestOptions(fresh) {
  const choose = fresh || !rows.length || !mySide;
  let seat = fresh ? null : mySide;
  modal(
    "Suggest options",
    '<div id="coach">' +
      (choose
        ? '<div class="seatPicker">' + sideOptions(seat) + "</div>"
        : "") +
      '<label>Show hints<select id="hintSide"><option value="both">Both sides</option><option value="mine">My moves</option></select></label>' +
      '<label>Stockfish 19<select id="hintEdition"><option>Lite</option><option>Standard</option></select></label>' +
      '<label>Live depth<select id="hintDepth">' +
      depths.liveDepth
        .map(
          (d) =>
            '<option value="' +
            d +
            '">' +
            d +
            (d === 6 ? " (fast)" : d === 12 ? " (deep)" : "") +
            "</option>",
        )
        .join("") +
      "</select></label>" +
      "<label>" +
      icon(AudioLines, 20) +
      'Instructor voice<input id="hintVoice" type="checkbox"></label>' +
      '<div id="topics">' +
      [
        ["play", "Moves played"],
        ["best", "Suggested moves"],
        ["why", "Reasons for suggestions"],
      ]
        .map(
          ([key, title]) =>
            "<label>" +
            title +
            '<input type="checkbox" id="say_' +
            key +
            '"></label>',
        )
        .join("") +
      "</div></div>" +
      '<div class="coachActions"><button id="backModes">Back</button><button class="primary" id="startHints">' +
      (fresh ? "Start game" : "Apply") +
      "</button></div>",
  );
  id("hintSide").value = coach.side;
  id("hintEdition").value = edition;
  id("hintDepth").value = depthFor("liveDepth");
  const voice = id("hintVoice"),
    start = id("startHints");
  voice.checked = localStorage.getItem("speech.games") === "yes";
  const update = () => {
    id("topics").hidden = !voice.checked;
    start.disabled =
      !seat || (voice.checked && !id("topics").querySelector("input:checked"));
    if (!seat) start.textContent = "Pick a side";
    else if (voice.checked && !id("topics").querySelector("input:checked"))
      start.textContent = "Pick a topic";
    else start.textContent = fresh ? "Start game" : "Apply";
  };
  const topics = ["play", "best", "why"];
  for (const k of topics) id("say_" + k).checked = coach[k];
  id("coach").onchange = update;
  const seats = dlg.querySelectorAll("[data-seat]");
  for (const b of seats)
    b.onclick = () => {
      seat = b.dataset.seat;
      for (const option of seats)
        option.setAttribute("aria-pressed", option === b);
      update();
    };
  update();
  id("backModes").onclick = () => (fresh ? newGame() : id("modes").click());
  start.onclick = () => {
    for (const k of topics) coach[k] = id("say_" + k).checked;
    coach.side = id("hintSide").value;
    localStorage.setItem("coach", JSON.stringify(coach));
    localStorage.setItem("speech.games", voice.checked ? "yes" : "no");
    localStorage.setItem("liveDepth", id("hintDepth").value);
    setEdition(id("hintEdition").value);
    changeMode("suggest", fresh, null, seat);
  };
}
function bindModes(fresh) {
  for (const button of dlg.querySelectorAll("[data-mode]")) {
    const next = button.dataset.mode;
    button.onclick = () => {
      if (next === "suggest") return suggestOptions(fresh);
      if (next !== "versus") {
        if (fresh || (!rows.length && !mySide)) {
          modal(
            "Play as",
            '<div class="seatPicker">' + sideOptions(null) + "</div>",
          );
          dlg
            .querySelectorAll("[data-seat]")
            .forEach(
              (b) =>
                (b.onclick = () =>
                  changeMode(next, fresh, null, b.dataset.seat)),
            );
          return;
        }
        return changeMode(next, fresh);
      }
      const keep = !fresh && !result();
      configure(
        modal,
        (opts) => changeMode(next, !keep, opts),
        keep && !!(rows.length || startFen),
      );
    };
  }
}
function newGame() {
  modal(
    "New game",
    modeCards(true) +
      '<button class="wide" id="newScan">' +
      icon(ScanLine, 19) +
      'Scan current board</button><small class="modeHint">' +
      profileState() +
      (rows.length ? ". Current game goes to History." : ".") +
      "</small>",
  );
  bindModes(true);
  id("newScan").onclick = () => {
    if (running) pause();
    dlg.close();
    if (vision.tracking()) closeFeed();
    openFeed();
    autoScan = true;
    if (ready) {
      autoScan = false;
      scanPieces();
    }
  };
}
id("settings").onclick = () => {
  modal(
    "Settings",
    '<label>Move indicators<select id="indicatorStyle"><option value="trails">Ski trails</option><option value="classic">Classic</option><option value="off">Off</option></select></label><label>Stockfish 19<select id="edition"><option>Lite</option><option>Standard</option></select></label><button class="wide" id="change">Time control</button><button class="wide" id="new">New game</button>',
  );
  id("change").insertAdjacentHTML(
    "beforebegin",
    '<label>Tracking<select id="trackMode"><option value="full">Full auto</option><option value="auto">Automatic</option><option value="steady">Wait longer</option><option value="review">Confirm moves</option></select></label>',
  );
  id("trackMode").parentElement.insertAdjacentHTML(
    "afterend",
    '<small id="fullHint">No prompts. Promotes to queen.</small><label>Low-light boost<input type="checkbox" id="lowLight"></label><button class="wide" id="lamp"></button>',
  );
  id("lowLight").checked = lowLight;
  id("lowLight").onchange = (e) => {
    lowLight = e.target.checked;
    localStorage.setItem("lowLight", lowLight);
    vision.exposureChanged();
  };
  const button = id("lamp");
  function paintLamp() {
    button.disabled = !vision.lampAvailable();
    button.setAttribute("aria-pressed", vision.lampOn());
    button.innerHTML =
      icon(Flashlight, 18) +
      (!vision.active()
        ? "Lamp needs camera"
        : button.disabled
          ? "Lamp unavailable"
          : vision.lampOn()
            ? "Turn lamp off"
            : "Turn lamp on");
  }
  paintLamp();
  button.onclick = async () => {
    button.disabled = true;
    if (!(await vision.setLamp(!vision.lampOn()))) toast("Lamp unavailable");
    paintLamp();
  };
  id("fullHint").hidden = trackingMode !== "full";
  id("trackMode").value = trackingMode;
  id("trackMode").onchange = (e) => {
    trackingMode = e.target.value;
    id("fullHint").hidden = trackingMode !== "full";
    localStorage.setItem("trackingMode", trackingMode);
  };
  const engineSelect = id("edition");
  engineSelect.value = edition;
  engineSelect.onchange = () => setEdition(engineSelect.value);
  for (const [key, label] of [
    ["liveDepth", "Live depth"],
    ["reviewDepth", "Review depth"],
  ]) {
    const field = document.createElement("label");
    field.textContent = label;
    const select = document.createElement("select");
    select.id = key;
    for (const depth of depths[key]) select.add(new Option(depth, depth));
    select.value = depthFor(key);
    select.onchange = () => {
      localStorage.setItem(key, select.value);
      if (key === "reviewDepth") {
        const job = deepJob;
        cancelReview();
        if (!playSurface() && (view || result() || job?.list === rows))
          deepReview(view?.rows || rows, view ? view.startFen : startFen);
        if (tab === 1) review();
      }
    };
    field.append(select);
    id("change").before(field);
  }
  id("indicatorStyle").value = badges ? (trails ? "trails" : "classic") : "off";
  id("indicatorStyle").onchange = (e) => {
    badges = e.target.value !== "off";
    if (badges) trails = e.target.value === "trails";
    localStorage.setItem("trails", trails);
    localStorage.setItem("badges", badges);
    render();
  };
  if (references.length) {
    const forget = document.createElement("button");
    forget.className = "wide";
    forget.textContent = "Forget learned set";
    forget.onclick = () => {
      if (saveProfiles([], [])) {
        forget.remove();
        toast("Set forgotten");
      }
    };
    id("new").after(forget);
  }
  soundPanel(id("change"), icon(Volume2, 19));
  cloudPanel(icon, toast, view || { rows, startFen, times, minutes, inc });
  const group = (name, title, glyph) => {
    const box = document.createElement("details");
    box.id = name;
    box.className = "fold preference";
    box.innerHTML = "<summary>" + icon(glyph, 19) + title + "</summary>";
    dlg.append(box);
    return box;
  };
  const top = document.createElement("div");
  top.className = "actionRow";
  dlg.querySelector("h2").after(top);
  id("new").innerHTML = icon(Plus, 18) + "New game";
  id("change").innerHTML = icon(Timer, 18) + minutes + " + " + inc;
  id("change").ariaLabel = "Time control";
  top.append(id("new"), id("change"));
  voicePanel(group("speechSettings", "Instructor voice", AudioLines), icon);
  const engine = group(
    "analysisOptions",
    "Analysis & indicators",
    ChartNoAxesColumn,
  );
  const display = document.createElement("label");
  display.innerHTML =
    "<span>" +
    icon(Languages, 18) +
    ' Natural notation</span><input type="checkbox" id="naturalNotation">';
  const natural = display.querySelector("input");
  natural.checked = isNatural();
  natural.onchange = () => {
    setNatural(natural.checked);
    if (tab === 3) id("learn").refreshNotation?.();
    id("idle").dataset.key = "";
    render();
  };
  engine.append(
    display,
    ...["indicatorStyle", "edition", "liveDepth", "reviewDepth"].map(
      (key) => id(key).parentElement,
    ),
  );
  logSettings(group("diagnostics", "Tracking log", List), () => game.fen());
  id("sounds").classList.add("fold", "preference");
  id("cloudPanel").classList.add("preference");
  id("fullHint").after(id("cloudPanel"), id("sounds"));
  const light = group("lighting", "Lighting", Flashlight);
  light.append(id("lowLight").parentElement, button);
  engine.before(light);
  if (rows.length || result() || running) {
    const end = document.createElement("button");
    end.className = "wide";
    end.id = "endGame";
    end.innerHTML = icon(CircleCheck, 18) + "End game";
    end.onclick = endGame;
    top.after(end);
  }
  settingsPage(top);
  id("change").onclick = () => id("time").click();
  id("new").onclick = newGame;
};
id("modes").onclick = () => {
  modal(
    "Game modes",
    modeCards(false) +
      '<small class="modeHint">' +
      (result()
        ? "Versus starts a new game."
        : "Your position and clocks stay in place.") +
      "</small>",
  );
  bindModes(false);
};
function settingsPage(top) {
  const page = document.createElement("section");
  page.id = "preferences";
  page.append(...[...dlg.children].slice(1));
  dlg.append(page);
  top.before(id("cloudPanel"));
}
id("time").onclick = () => {
  modal(
    "Time control",
    '<div class="grid">' +
      [
        [1, 0],
        [3, 2],
        [5, 0],
        [10, 0],
        [15, 10],
        [30, 0],
      ]
        .map(
          ([m, i]) =>
            '<button data-m="' +
            m +
            '" data-i="' +
            i +
            '">' +
            m +
            " + " +
            i +
            "</button>",
        )
        .join("") +
      '</div><label>Minutes<input id="min" type="number" value="' +
      minutes +
      '"></label><label>Increment (sec)<input id="inc" type="number" value="' +
      inc +
      '"></label><p>1–180 minutes, 0–120 seconds</p><button class="primary">' +
      (rows.length ? "Save game and restart" : "Set clock") +
      "</button>",
  );
  dlg.querySelectorAll("[data-m]").forEach(
    (b) =>
      (b.onclick = () => {
        id("min").value = b.dataset.m;
        id("inc").value = b.dataset.i;
      }),
  );
  dlg.querySelector(".primary").onclick = () => {
    const m = +id("min").value,
      i = +id("inc").value;
    if (
      !Number.isInteger(m) ||
      !Number.isInteger(i) ||
      m < 1 ||
      m > 180 ||
      i < 0 ||
      i > 120
    ) {
      dlg.querySelector("p").style.color = "salmon";
      return;
    }
    tick();
    archive();
    minutes = m;
    inc = i;
    localStorage.setItem("minutes", m);
    localStorage.setItem("inc", i);
    dlg.close();
    load({ mode, opponent, mySide: rows.length ? null : mySide });
  };
};
function reviewArchive() {
  if (
    lastReview?.current === rows &&
    lastReview.tail === rows.at(-1) &&
    archives.includes(lastReview.archive)
  )
    return lastReview.archive;
  return null;
}
function review() {
  lastReview = view
    ? { archive: view, current: rows, tail: rows.at(-1) }
    : null;
  const list = view?.rows || rows;
  if (!list.length) {
    id("review").innerHTML =
      '<div class="emptyReview">' +
      icon(ChartNoAxesColumn, 44) +
      '<h2>No moves yet</h2><button class="primary" id="return">Back to game</button></div>';
    id("return").onclick = () => switchPage(-1, () => show(0));
    return;
  }
  const fen = view ? view.startFen : startFen;
  const depth = depthFor("reviewDepth");
  const complete = list.every((r) => completeAt(r, depth));
  const active = deepJob?.list === list;
  const descriptions = {
    Brilliant: "A strong piece sacrifice.",
    Great: "Much stronger than the alternatives.",
    Book: "Known opening move.",
    Forced: "The only legal move.",
    Tricky: "A risky tactical threat.",
    Miss: "A missed winning chance.",
    Best: "Stockfish’s first choice or checkmate.",
    Excellent: "Within 35 centipawns of the top line.",
    Good: "A loss of 35 to 74 centipawns.",
    Inaccuracy: "A loss of 75 to 149 centipawns.",
    Mistake: "A loss of 150 to 299 centipawns.",
    Blunder: "A loss of at least 300 centipawns.",
  };

  boardReview({
    mode: view ? view.mode : mode,
    minutes: view ? view.minutes : minutes,
    inc: view ? view.inc : inc,
    list,
    fen,
    icon,
    mark,
    modal,
    title: view ? view.date : "Analysis",
    returnCurrent:
      view && rows.length
        ? () =>
            switchPage(-1, () => {
              view = null;
              show(1);
            })
        : null,
    practice:
      !view?.archived &&
      personalCount({
        games: () => [view || { rows, mySide, opponent }],
      })
        ? (index) =>
            switchPage(1, () => {
              view = null;
              show(3, { list, row: list[index] });
            })
        : null,
    active,
    complete,
    count: deepJob?.progress || 0,
    action: () => (active ? cancelReview() : deepReview(list, fen, complete)),
    legend: () =>
      (trails
        ? '<small class="trailKey">Stripes for accuracy, peaks for exceptional moves, diamonds for errors.</small>'
        : "") +
      '<div class="legend">' +
      gradeOrder
        .map(
          (g) =>
            '<button data-grade="' +
            g +
            '">' +
            mark({ a: { grade: g } }) +
            g +
            "<strong>" +
            list.filter((r) => r.a?.grade === g).length +
            "</strong></button>",
        )
        .join("") +
      "</div>",
    chooseGrade: (g, inspect) => {
      previewGrade(g);
      modal(
        g,
        "<p>" +
          descriptions[g] +
          "</p>" +
          list
            .map((r, i) =>
              r.a?.grade === g
                ? '<button class="wide" data-detail="' +
                  i +
                  '">' +
                  names[r.color] +
                  " " +
                  notation(moveText(r, true)) +
                  mark(r) +
                  "</button>"
                : "",
            )
            .join(""),
      );
      dlg
        .querySelectorAll("[data-detail]")
        .forEach((b) => (b.onclick = () => inspect(Number(b.dataset.detail))));
    },
  });
}
let archiveFilter = false;
function history(force = true) {
  const root = id("history");
  const key = JSON.stringify([
    rows.length,
    minutes,
    inc,
    result(),
    archives.length,
    archiveFilter,
  ]);
  if (!force && root.dataset.key === key) return;
  root.dataset.key = key;
  gameList(
    id("history"),
    archives,
    { rows, minutes, inc, result: result() || "In progress" },
    icon,
    (a) =>
      switchPage(-1, () => {
        view = a;
        show(1);
      }),
    newGame,
    (action, a) => {
      if (action === "filter") {
        archiveFilter = a;
        history();
        return;
      }
      function saveList(next) {
        try {
          localStorage.setItem("archives", JSON.stringify(next));
        } catch {
          toast("Storage full");
          return false;
        }
        archives = next;
        history();
        return true;
      }
      if (action === "store") {
        const prior = a.archived;
        a.archived = !prior;
        if (!saveList(archives)) a.archived = prior;
        else toast(a.archived ? "Game archived" : "Game restored");
      } else {
        modal(
          "Delete game?",
          "<p>" +
            a.date +
            " (" +
            a.minutes +
            " + " +
            a.inc +
            ')</p><div class="row"><button id="keepGame">Cancel</button><button id="deleteGame">Delete game</button></div>',
        );
        id("keepGame").onclick = () => dlg.close();
        id("deleteGame").onclick = () => {
          if (deepJob?.list === a.rows) cancelReview();
          if (saveList(archives.filter((g) => g !== a))) {
            dlg.close();
            toast("Game deleted");
          }
        };
      }
    },
    archiveFilter,
  );
}
window.suspendGame = () => {
  stopVoice();
  if (
    id("sweepBody") ||
    id("waiting") ||
    id("manualMove") ||
    id("confirmSync") ||
    id("confirmUndo")
  )
    dlg.close();
  if (vision.active()) closeFeed();
  if (running) pause();
  else render();
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) window.suspendGame();
});
window.back = () => {
  if (dlg.open && id("backScan")) id("backScan").click();
  else if (dlg.open && id("scanBack")) id("scanBack").click();
  else if (dlg.open) dlg.close();
  else if (tab === 3 && id("learn").back?.()) return true;
  else if (!id("zoomBar").hidden) {
    id("zoomBar").hidden = true;
    stamp = performance.now();
  } else if (!id("scanMenu").hidden) scanMenu(false);
  else if (!id("toolMenu").hidden) menu(false);
  else if (tab)
    switchPage(-1, () => {
      view = null;
      show(0);
    });
  else return false;
  return true;
};
let trackingMode = localStorage.getItem("trackingMode") || "auto";
let useSet = localStorage.getItem("useSet") !== "off";
id("useSet").onchange = (e) => {
  useSet = e.target.checked;
  localStorage.setItem("useSet", useSet ? "on" : "off");
  id("profileState").textContent = profileState();
};
let profiles = read("set-v1", []),
  extras = read("details-v1", []),
  references = profiles.flat().concat(extras);
function saveProfiles(next, detail = extras) {
  try {
    // Bound storage even with six views and retain compatibility with earlier profiles.
    localStorage.setItem(
      "set-v1",
      JSON.stringify(next, (_, n) =>
        typeof n === "number" ? Math.round(n * 100000) / 100000 : n,
      ),
    );
    profiles = next;
    localStorage.setItem("details-v1", JSON.stringify(detail));
    extras = detail;
    references = profiles.flat().concat(extras);
    useSet = true;
    localStorage.removeItem("useSet");
    return true;
  } catch {
    toast("Storage full");
    return false;
  }
}
document.documentElement.classList.toggle("natural", isNatural());
const data = read("current", null) || {};
// 3.3 stored hints independently. Existing opponent games take priority.
if (!data.mode && localStorage.getItem("suggest") === "yes")
  data.mode = "suggest";
localStorage.removeItem("suggest");
if (data?.rows?.length) data.paused = true;
load(data);

id("sweep").onclick = setupSweep({
  modal,
  dialog: dlg,
  watch: vision.watch,
  save: (next, angles) => checkSet(next, [], angles),
  labels: standard,
  icons: { check: icon(Check, 21), x: icon(X, 21), rotate: icon(RotateCw, 21) },
});
const icons = [icon(Check), icon(X)];
function checkSet(views, details, angles) {
  validateSet({
    angles,
    views,
    details,
    dialog: dlg,
    icons,
    modal,
    save: (next, detail, useDefault) => {
      if (!saveProfiles(next, detail)) return false;
      if (useDefault && (rows.length || game.fen() !== new Chess().fen())) {
        archive();
        load({ mode, opponent });
        openFeed();
      }
      toast(useDefault ? "Default layout selected" : "Samples saved");
      return true;
    },
  });
}
id("closeup").onclick = () =>
  closeup(
    modal,
    activeSamples(),
    (p, label) => {
      if (
        saveProfiles(profiles, [...extras.slice(-31), ...learn([p], [label])])
      ) {
        dlg.close();
        toast("Sample saved");
        autoScan = true;
      }
    },
    icons,
  );
id("savedScan").onclick = () => scanPieces(true);
id("scan").onclick = () => scanPieces();
async function scanPieces(saved = false) {
  if (id("scan").disabled) return;
  const button = id("scan"),
    original = button.innerHTML;
  button.disabled = true;
  button.dataset.busy = "1";
  button.textContent = "Scanning…";
  id("status").textContent = "Scanning pieces";
  try {
    const scan = await vision.scanPosition(saved);
    if (scan && !dlg.open && live && !tab && !navigating && !vision.tracking())
      editPosition(scan);
    else if (vision.active() && !vision.tracking()) toast("Hold steady");
  } finally {
    button.disabled = false;
    id("status").dataset.confirmed = "";
    cameraControls();
    delete button.dataset.busy;
    button.innerHTML = original;
  }
}
function editPosition(scan = null) {
  let unsure = new Set();
  scan?.forEach((p, i) => {
    if (p.piece && p.confidence < 0.75) unsure.add(i);
  });
  let pieces = scan
    ? scan.map((p) => p.piece)
    : game
        .board()
        .flat()
        .map((p) => (p ? p.color + p.type.toUpperCase() : ""));
  let brush = "wK";
  const scanAngle = vision.orientation();
  let reviewing = !!scan;
  const known = game
    .board()
    .flat()
    .map((p) => (p ? p.color + p.type.toUpperCase() : ""));
  if (scan && pieces.filter((p, i) => p[0] === known[i][0]).length >= 54) {
    scan.forEach((p, i) => {
      const prior = known[i];
      if (prior && prior[0] === p.piece[0] && p.confidence < 0.67)
        pieces[i] = prior;
    });
  }
  const reportScan =
    scan && capture("scan", [...pieces], () => scan.shot, trackingMode, toast);
  let focus = unsure.values().next().value;
  const steps = [];
  function remember() {
    steps.push({
      focus,
      reviewing,
      pieces: [...pieces],
      unsure: new Set(unsure),
    });
  }
  modal(
    scan ? (scan.saved ? "Last clear view" : "Review scan") : "Set position",
    '<div class="actionRow"><button id="scanBack">Back</button><button id="empty">Clear board</button></div><div hidden id="cropCheck"></div><div id="setupGrid"></div><div id="brushes"></div><div class="actionRow" id="scanActions"><select id="side" aria-label="Side to move"><option value="w">White to move</option><option value="b">Black to move</option></select></div><small id="invalid">Choose a piece, then a square.</small><button class="primary" id="apply">' +
      (rows.length ? "Save game and apply" : "Apply position") +
      "</button>",
  );
  id("scanBack").onclick = () => {
    if (
      id("correct") &&
      !id("cropCheck").hidden &&
      !id("correct").hidden &&
      pieces[focus]
    )
      return draw();
    if (!steps.length) {
      dlg.close();
      if (scan && vision.active()) scanMenu(true);
      return;
    }
    ({ focus, reviewing, pieces, unsure } = steps.pop());
    draw();
  };
  if (scan) {
    const train = document.createElement("button");
    train.id = "trainSet";
    train.className = "wide";
    train.textContent = "Default layout";
    id("scanActions").append(train);
    const again = document.createElement("button");
    again.id = "scanAgain";
    again.innerHTML = icon(RefreshCw, 16) + "Rescan";
    id("scanBack").after(again);
    again.onclick = () => {
      dlg.close();
      autoScan = true;
      toast("Hold the full board in view");
    };
    train.onclick = () => {
      const original = [...dlg.childNodes];
      modal(
        "Default layout",
        diagram(standard) +
          '<p>All 32 pieces in starting position?</p><button id="confirmLearn" class="primary">Learn & rescan</button><button class="wide" id="backScan">Back</button>',
      );
      dlg.scrollTop = 0;
      id("backScan").onclick = () => dlg.replaceChildren(...original);
      id("confirmLearn").onclick = () =>
        checkSet([...profiles.slice(-5), learn(scan, standard)], extras);
    };
  }
  id("side").value = game.turn();
  function draw() {
    id("invalid").style.color = "";
    id("invalid").textContent = reviewing
      ? unsure.size
        ? unsure.size + " to check. Tap any square to edit."
        : "Tap a square to correct it."
      : "Choose a piece, then a square.";
    id("empty").textContent = reviewing ? "Edit board" : "Clear board";
    id("scanBack").textContent = steps.length || scan ? "Back" : "Cancel";
    id("cropCheck").hidden = true;
    id("brushes").hidden = reviewing;
    if (reviewing && focus != null) {
      ask(
        scan.shot,
        focus,
        pieces[focus],
        "abcdefgh"[focus % 8] + (8 - (focus >> 3)) + "  ",
        (label) => {
          remember();
          pieces[focus] = label;
          unsure.delete(focus);
          focus = unsure.values().next().value;
          draw();
        },
        icons,
      );
    }
    id("setupGrid").innerHTML = pieces
      .map((piece, i) => {
        const file = "abcdefgh"[i % 8],
          rank = 8 - (i >> 3);
        return (
          '<button aria-label="' +
          file +
          rank +
          '" class="square ' +
          (reviewing && focus === i ? "checking " : "") +
          (unsure.has(i) ? "unsure " : "") +
          (((i % 8) + rank) % 2 ? "dark" : "") +
          '">' +
          (i % 8 === 0 ? "<i>" + rank + "</i>" : "") +
          (rank === 1 ? "<b>" + file + "</b>" : "") +
          (piece ? '<img src="' + piece + '.png">' : "") +
          "</button>"
        );
      })
      .join("");
    if (scan) orient(scanAngle);
    id("setupGrid")
      .querySelectorAll("button")
      .forEach(
        (b, i) =>
          (b.onclick = () => {
            remember();
            if (reviewing) {
              focus = i;
              draw();
              return;
            }
            unsure.delete(i);
            pieces[i] = pieces[i] === brush ? "" : brush;
            draw();
          }),
      );
    id("brushes").innerHTML = tools
      .map(
        (p) =>
          '<button aria-label="' +
          p +
          '" class="' +
          (p === brush ? "selected" : "") +
          '"><img src="' +
          p +
          '.png"></button>',
      )
      .join("");
    id("brushes")
      .querySelectorAll("button")
      .forEach(
        (b, i) =>
          (b.onclick = () => {
            brush = tools[i];
            draw();
          }),
      );
  }
  draw();
  id("empty").onclick = () => {
    remember();
    if (!reviewing) {
      unsure.clear();
      pieces.fill("");
    }
    reviewing = false;
    draw();
  };
  id("apply").onclick = () => {
    const board = Array.from({ length: 8 }, (_, r) =>
      pieces
        .slice(8 * r, 8 * r + 8)
        .map((p) => (!p ? "1" : p[0] === "w" ? p[1] : p[1].toLowerCase()))
        .join("")
        .replace(/1+/g, (m) => String(m.length)),
    ).join("/");
    const side = id("side").value;
    let fen = board + " " + side + " - - 0 1";
    if (board === new Chess().fen().split(" ")[0])
      fen = fen.replace(" - - ", " KQkq - ");
    try {
      const test = new Chess(fen);
      const opponent = side === "w" ? "b" : "w";
      if (
        test.isAttacked(test.findPiece({ type: "k", color: opponent })[0], side)
      )
        throw Error();
    } catch {
      id("invalid").textContent = "Check both kings, pawns and side to move.";
      id("invalid").style.color = "salmon";
      return;
    }
    archive();
    dlg.close();
    load({
      mode,
      opponent,
      mySide: rows.length ? null : mySide,
      startFen: fen,
    });
    reportScan?.(labels(game.board()));
    if (scan) openFeed();
    toast("Position saved");
  };
}
