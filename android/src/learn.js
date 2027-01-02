import { physicalLesson } from "./physicalLesson";
import { lessonCue } from "./sound";
import { historyNotes } from "./practiceCoach";
import { concept, vignette, pieceMark } from "./lessonArt";
import {
  ArrowLeft,
  ArrowRight,
  Waypoints,
  ScanSearch,
  Link2,
  BookOpen,
  Check,
  ChevronRight,
  Crown,
  ChessPawn,
  Flag,
  Lightbulb,
  Play,
  RotateCcw,
  Shield,
  Star,
  Swords,
  Target,
  Trophy,
  X,
} from "lucide";
import { Chess } from "chess.js";
import { gameFor, lessons, chapters, levels } from "./lessons";
import { moveText } from "./notation";
import { enter } from "./motion";
import { openings } from "./openings";
import { openingReasons } from "./openingData";
import { personal, personalCount } from "./personal";
import { sayLesson, stopVoice } from "./voice";
import { paths } from "./brand.mjs";

const storageKey = "knightspeed.course.v1";
const glyphs = [BookOpen, Shield, Flag, Swords, Crown, ChessPawn];
const names = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};
const picture = (piece) =>
  '<img draggable="false" alt="" src="' +
  piece.color +
  piece.type.toUpperCase() +
  '.png">';
const chapterTasks = (i) => lessons.filter((l) => l.chapter === i);
const side = (color) => (color === "w" ? "White" : "Black");
const scene = `<svg class="courseArt" aria-hidden="true" viewBox="0 0 220 160">
 <circle cx="133" cy="73" r="52" fill="#edcf87"/>
 <path d="M0 132 66 64l32 38 55-63 67 78v43H0" fill="#6e9460"/>
 <path d="M112 86 153 39l26 30-19-9 4 14-18-15zM36 95l30-31 16 19-16-9-9 11 1-7z" fill="#f3edc8"/>
 <path d="M0 149 84 95l41 19 95-42v88H0" fill="#47633d"/>
 <path d="m140 67 11-2 2-37 23 14-6 7 11 4-29 3-2 10z" fill="#f19d57"/>
 <path d="M152 26v43" stroke="#3b402b" stroke-width="2.8" />
 <path d="m166 116 14-32 14 32h-7l13 22h-40l13-22zm24-10 14-37 14 37h-7l15 24h-44l15-24z" fill="#30492f" />
 <path d="M0 157c51-5 75-58 126-51s52 14 94-4v60H0" fill="#263e28"/>
 <g transform="translate(52 48) scale(1.75)">${paths}</g>
 <path d="M32 137h110l12 12H21z" fill="#202f21"/>
</svg>`;

export function learn(host, icon, context = {}) {
  const physical = physicalLesson(host, icon, context.releaseCamera);
  let progress = {};
  try {
    progress = JSON.parse(localStorage.getItem(storageKey)) || {};
  } catch {}
  const records = progress.records || {};
  const at = (s) => host.querySelector(s);
  const all = (s) => [...host.querySelectorAll(s)];
  const done = (t) => records[t.id]?.passed;
  const count = (group) => group.filter(done).length;
  let leaveSection,
    returnToGame,
    timer,
    active = true,
    page = "home",
    unit = null,
    session = null,
    drill = null;
  function save() {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ ...progress, records }),
      );
    } catch {}
  }
  function cancel() {
    clearTimeout(timer);
    timer = null;
  }
  function install() {
    host.back = back;
    host.refreshNotation = () => session?.paint();
  }
  function explore(section, family) {
    // Preserve the exact lesson (including a completed position) while the
    // learner experiments with a different opening response.
    const restore = family ? [...host.childNodes] : null;
    cancel();
    stopVoice();
    const exit = () => {
      if (!active) return;
      leaveSection?.();
      leaveSection = null;
      install();
      if (restore) {
        host.className = "course lesson";
        host.replaceChildren(...restore);
        session.paint();
        enter(host, -1, 10);
      } else home(-1);
    };
    const lesson = (id) => {
      const task = lessons.find((item) => item.id === id);
      if (!task || !active) return false;
      // A linked exercise is a detour. Keep the queue, selected comparison,
      // and the independent course bookmark intact.
      const saved = {
        nodes: [...host.childNodes],
        cls: host.className,
        back: host.back,
        refresh: host.refreshNotation,
        dispose: leaveSection,
      };
      leaveSection = null;
      returnToGame = () => {
        cancel();
        stopVoice();
        session = null;
        returnToGame = null;
        page = "home";
        leaveSection = saved.dispose;
        host.className = saved.cls;
        host.replaceChildren(...saved.nodes);
        host.back = saved.back;
        host.refreshNotation = saved.refresh;
        saved.refresh?.();
        enter(host, -1, 10);
      };
      returnToGame.dispose = saved.dispose;
      install();
      play(task);
      return true;
    };
    leaveSection =
      section === personal
        ? personal(host, icon, exit, { ...context, lesson, physical })
        : openings(host, icon, exit, family, physical);
  }
  function go(name, content, dir = 1) {
    physical.close();
    stopVoice();
    cancel();
    page = name;
    host.className = "course " + name;
    host.innerHTML = content;
    host.parentElement.scrollTop = 0;
    host.scrollTop = 0;
    enter(host, dir, 10);
    if (at(".courseBack")) at(".courseBack").onclick = back;
  }
  const backButton =
    '<button class="courseBack" aria-label="Back to lessons">' +
    icon(ArrowLeft, 22) +
    "</button>";
  const starCount = (group) =>
    '<span class="starCount" aria-label="' +
    count(group) +
    " of " +
    group.length +
    ' lessons complete">' +
    icon(Star, 18) +
    count(group) +
    " <span>of " +
    group.length +
    "</span></span>";
  function home(dir = 1) {
    unit = null;
    session = null;
    drill = null;
    const available = personalCount(context);
    const pending = lessons.find((t) => t.id === progress.resume);
    const next = pending || lessons.find((t) => !done(t));
    const cards = chapters
      .map(([title], i) => {
        const items = chapterTasks(i);
        return (
          '<button class="courseUnit" data-chapter="' +
          i +
          '"><span class="courseBadge">' +
          icon(glyphs[i], 23) +
          '</span><span class="chapterPath"><b>' +
          title +
          '</b><span class="segment">' +
          items
            .map((t) => '<i class="' + (done(t) ? "earned" : "") + '"></i>')
            .join("") +
          "</span></span>" +
          starCount(items) +
          icon(ChevronRight, 17) +
          "</button>"
        );
      })
      .join("");
    go(
      "home",
      '<div class="courseHead"><h2>Learn</h2>' +
        starCount(lessons) +
        '<button class="practice">' +
        icon(RotateCcw, 16) +
        'Practice</button></div><div class="courseHome"><div class="courseHero">' +
        scene +
        "<h3>" +
        (next ? next.title : "Course complete") +
        '</h3><button class="primary" data-resume>' +
        icon(next ? Play : Trophy, 17) +
        (pending
          ? "Resume"
          : next
            ? count(lessons)
              ? "Continue"
              : "Start lesson"
            : "Practice") +
        '</button></div><div class="studyPaths"><button data-openings>' +
        icon(Waypoints, 20) +
        "Openings</button><button data-personal>" +
        icon(ScanSearch, 20) +
        "My games" +
        (available ? "<strong>" + available + "</strong>" : "") +
        '</button></div><div class="courseUnits">' +
        cards +
        "</div></div>",
      dir,
    );
    all("[data-chapter]").forEach(
      (b) => (b.onclick = () => chapter(+b.dataset.chapter)),
    );
    at("[data-resume]").onclick = () =>
      next ? play(next, !!pending) : practice();
    at(".practice").onclick = practice;
    at("[data-openings]").onclick = () => explore(openings);
    at("[data-personal]").onclick = () => explore(personal);
  }
  function chapter(i, dir = 1) {
    unit = i;
    session = null;
    drill = null;
    const items = chapterTasks(i);
    const nextTask =
      items.find((t) => t.id === progress.resume && !done(t)) ||
      items.find((t) => !done(t)) ||
      items[0];
    const list = items
      .map((t, index) => {
        const state = done(t) ? "passed" : t === nextTask ? "upNext" : "";
        const n = t.goals.length;
        const { title, piece } = concept(t);
        const art =
          '<span class="sketch pieceMark" aria-hidden="true">' +
          pieceMark(piece, icon) +
          "</span>";
        const status = done(t)
          ? icon(records[t.id].perfect ? Star : Check, 19)
          : t === nextTask
            ? icon(Play, 17)
            : String(index + 1);
        return `<button class="lessonRow ${state}" data-lesson="${t.id}"><span>${status}</span>${art}<b>${t.title}<small>${title}</small></b><small>${n} ${n === 1 ? "move" : "moves"}</small>${icon(ChevronRight, 17)}</button>`;
      })
      .join("");
    go(
      "chapter",
      `<div class="courseHead">${backButton}<h2>${chapters[i][0]}</h2>${starCount(items)}</div>
    <div class="chapterScene"><div class="chapterCard">${vignette(i)}
     <span>${icon(glyphs[i], 18)}${levels[i]}</span>
     <b>${chapters[i][1]}</b>
     <button class="primary" data-start-unit>${icon(Play, 17)}${count(items) === items.length ? "Replay" : progress.resume === nextTask.id || count(items) ? "Continue" : "Start"}</button></div>
     <div class="lessonList">${list}</div></div>`,
      dir,
    );
    at("[data-start-unit]").onclick = () =>
      play(nextTask, progress.resume === nextTask.id);
    all("[data-lesson]").forEach(
      (b, j) =>
        (b.onclick = () => play(items[j], progress.resume === items[j].id)),
    );
  }
  function practice() {
    // Missed or assisted lessons first. Among equally mastered lessons,
    // choose the least recently reviewed. Start with basics on a fresh install.
    unit = null;
    const seen = lessons.filter((t) => records[t.id]);
    const queue = (seen.length ? seen : lessons.slice(0, 3)).sort((a, b) => {
      const x = records[a.id],
        y = records[b.id];
      return (
        Number(x?.unassisted ?? !!x?.perfect) -
          Number(y?.unassisted ?? !!y?.perfect) ||
        (x?.seen || 0) - (y?.seen || 0)
      );
    });
    drill = { list: queue.slice(0, 3), index: 0, stars: 0 };
    play(drill.list[0]);
  }
  function back() {
    if (physical.close()) return true;
    if (page === "home") return false;
    if (session?.recall) {
      session.recall = null;
      session.paint();
      return true;
    }
    if (session?.promotion) {
      session.promotion = null;
      session.paint();
      return true;
    }
    if (returnToGame) {
      returnToGame();
      return true;
    }
    if (page === "lesson" && unit != null) chapter(unit, -1);
    else home(-1);
    return true;
  }
  function play(task, resume = false) {
    const b = gameFor(task),
      player = b.turn();
    let index = 0,
      helped = false;
    if (!drill && resume && progress.resume === task.id) {
      const n = progress.index;
      if (
        Number.isInteger(n) &&
        n >= 0 &&
        n < task.line.length &&
        n % 2 === 0
      ) {
        for (; index < n; index++) b.move(task.line[index]);
        helped = !!progress.helped;
      }
    }
    function remember() {
      if (drill || returnToGame) return;
      Object.assign(progress, { resume: task.id, index, helped });
      save();
    }
    remember();
    let animated = null,
      from = null,
      hint = 0,
      error = "",
      finished = false,
      reply = null,
      last = null,
      down = null;
    const nsteps = task.goals.length;
    const prior = lessons.find((t) => t.id === task.prerequisite);
    const following = lessons[lessons.indexOf(task) + 1];
    const reasons = openingReasons[task.id] || [];
    const s = (session = { promotion: null, recall: null, paint });
    let spoken = "";
    function speak(text) {
      if (spoken !== text) {
        spoken = text;
        sayLesson(text);
      }
    }
    function recall() {
      const board = gameFor(prior);
      let example;
      for (const san of prior.line) example = board.move(san);
      s.recall = { board, example };
      from = null;
      paint();
    }
    go(
      "lesson",
      '<div class="courseHead">' +
        backButton +
        "<h2>" +
        task.title +
        '</h2><button class="ideaToggle" aria-label="Lesson tip" aria-pressed="false">' +
        'Tip</button><button class="restart" aria-label="Restart lesson">' +
        icon(RotateCcw, 20) +
        '</button></div><div class="playPath studyLayout"><div class="goalStrip studyTurn"><div class="goal"></div><div class="smallSteps"></div></div><div class="lessonSpace"><div class="lessonGrid" role="group" aria-label="Chess exercise"></div></div><div class="coursePrompt studyInfo"><div class="studyRead"><div role="status" class="reaction"></div><div class="coachIdea"></div><div class="moveReasons" hidden></div></div><div class="courseTools"></div></div></div>',
    );
    at(".ideaToggle").onclick = () => {
      const reading = at(".playPath").classList.toggle("readTip");
      at(".ideaToggle").setAttribute("aria-pressed", String(reading));
      at(".ideaToggle").textContent = reading ? "Task" : "Tip";
      at(".studyRead").scrollTop = 0;
      if (reading) speak(at(".coachIdea div").innerText);
      else speak(at(".reaction").textContent);
    };
    at(".restart").onclick = () => play(task);
    const grid = at(".lessonGrid");
    function next() {
      if (returnToGame) return returnToGame();
      if (drill) {
        if (++drill.index < drill.list.length)
          return play(drill.list[drill.index]);
        const starTotal = drill.stars,
          n = drill.list.length;
        session = null;
        go(
          "results",
          '<div class="courseFinish">' +
            icon(Trophy, 68) +
            "<h2>Practice complete</h2><p>" +
            starTotal +
            " of " +
            n +
            ' solved without help</p><button class="primary">' +
            icon(Check, 19) +
            "Done</button></div>",
        );
        at(".courseFinish button").onclick = () => home(-1);
        return;
      }
      if (following) {
        if (unit != null) unit = following.chapter;
        return play(following);
      }
      home(-1);
    }
    function expected() {
      const preview = gameFor(task);
      for (let i = 0; i < index; i++) preview.move(task.line[i]);
      return preview.move(task.line[index]);
    }
    function finish() {
      finished = true;
      if (drill && !helped) drill.stars++;
      records[task.id] = {
        passed: true,
        perfect: !!records[task.id]?.perfect || !helped,
        unassisted: !helped,
        seen: Date.now(),
      };
      if (!drill && !returnToGame && progress.resume === task.id)
        Object.assign(progress, { resume: null, index: 0, helped: false });
      save();
    }
    function reject(msg) {
      error = msg;
      helped = true;
      from = null;
      s.promotion = null;
      remember();
      paint();
      enter(at(".reaction"), -1, 6);
    }
    function move(a, z, promotion) {
      if (!active || finished || reply || s.recall || session !== s) return;
      const moves = b
        .moves({ square: a, verbose: true })
        .filter((m) => m.to === z);
      if (!moves.length)
        return reject(
          b.isCheck()
            ? "Get out of check first."
            : "The " +
                names[b.get(a).type] +
                " can’t move to " +
                z +
                ". Select it to see legal moves.",
        );
      if (!promotion && moves.some((m) => m.promotion)) {
        s.promotion = { a, z };
        paint();
        return;
      }
      const m = moves.find((m) => m.promotion === promotion);
      if (!m) return;
      const mate = task.chapter === 4 && m.san.endsWith("#");
      if (!mate && m.san !== task.line[index]) {
        // Try the student's move on a copy. Give a concrete counterexample
        // when there is one, without changing the saved exercise.
        const trial = new Chess(m.after);
        if (trial.isStalemate())
          return reject("Stalemate. The king has no legal move.");
        if (trial.isInsufficientMaterial())
          return reject("Draw. You need more material to mate.");
        if (task.chapter === 2)
          return reject("Legal move. " + task.goals[Math.floor(index / 2)]);
        if (task.chapter === 4) {
          if (!trial.isCheck())
            return reject("The king is safe. Look for a check.");
          const replies = trial.moves({ verbose: true });
          const take = replies.find((r) => r.to === m.to && r.captured);
          if (take)
            return reject(
              "The " +
                names[take.piece] +
                " can take your " +
                names[m.promotion || m.piece] +
                " on " +
                take.to +
                ".",
            );
          const escape = replies.find((r) => r.piece === "k");
          if (escape)
            return reject("The king can escape to " + escape.to + ".");
          return reject("The check can be blocked on " + replies[0].to + ".");
        }
        const target = expected();
        if (target.piece !== m.piece)
          return reject("Try moving the " + names[target.piece] + " instead.");
        if (target.captured && !m.captured)
          return reject("Find a capture with the " + names[target.piece] + ".");
        return reject("Try a different " + names[m.piece] + " move.");
      }
      error = "";
      hint = 0;
      s.promotion = null;
      from = null;
      last = b.move(m.san);
      lessonCue(last.san);
      index++;
      if (mate || index === task.line.length) {
        finish();
        paint();
        return;
      }
      reply = true;
      paint();
      timer = setTimeout(() => {
        if (!active || session !== s) return;
        last = b.move(task.line[index++]);
        lessonCue(last.san);
        reply = false;
        remember();
        paint();
      }, 510);
    }
    function select(square) {
      if (
        !square ||
        s.recall ||
        reply ||
        finished ||
        s.promotion ||
        !active ||
        session !== s
      )
        return;
      const piece = b.get(square);
      if (piece?.color === player) {
        from = from === square ? null : square;
        error = "";
        paint();
      } else if (from) move(from, square);
      else {
        error = "Choose a " + side(player).toLowerCase() + " piece.";
        paint();
      }
    }
    grid.onpointerdown = (e) => {
      down = e.target.closest("[data-cell]")?.dataset.cell;
    };
    grid.onpointercancel = () => {
      down = null;
    };
    grid.onpointerup = (e) => {
      const a = down;
      down = null;
      const z = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest("[data-cell]")?.dataset.cell;
      if (!a || !z || s.promotion) return;
      if (a !== z && b.get(a)?.color === player) move(a, z);
      else select(z);
    };
    grid.onclick = (e) => {
      if (e.detail === 0) select(e.target.closest("[data-cell]")?.dataset.cell);
    };
    function paint() {
      physical.update(b, move, reply || s.promotion || s.recall, finished);
      at(".playPath").classList.remove("readTip");
      at(".ideaToggle").textContent = "Tip";
      at(".studyRead").scrollTop = 0;
      at(".ideaToggle").setAttribute("aria-pressed", "false");
      const goal = at(".goal"),
        tools = at(".courseTools"),
        feedback = at(".reaction");
      const shown = s.recall?.board || b;
      const highlight = s.recall?.example || last;
      const target =
        hint && !finished && !reply && !s.recall ? expected() : null;
      const destinations = from
        ? b.moves({ square: from, verbose: true }).map((m) => m.to)
        : [];
      const squares = shown
        .board()
        .flat()
        .map((p, i) => {
          const square = "abcdefgh"[i % 8] + (8 - (i >> 3));
          const light = ((i % 8) + (i >> 3)) % 2 === 0;
          const states = [
            light ? "pale" : "moss",
            from === square ? "lifted" : "",
            destinations.includes(square) ? "legal" : "",
            p ? "occupied" : "",
            target &&
            (square === target.from || (hint === 2 && square === target.to))
              ? "focusCell"
              : "",
            highlight && (square === highlight.from || square === highlight.to)
              ? "justPlayed"
              : "",
            p?.type === "k" && p.color === shown.turn() && shown.isCheck()
              ? "checked"
              : "",
          ];
          return (
            '<button class="' +
            states.join(" ") +
            '" data-cell="' +
            square +
            '" aria-label="' +
            square +
            (p ? " " + side(p.color) + " " + names[p.type] : "") +
            '">' +
            (p ? picture(p) : "") +
            (i % 8 === (player === "w" ? 0 : 7)
              ? "<i>" + square[1] + "</i>"
              : "") +
            (i >> 3 === (player === "w" ? 7 : 0)
              ? "<b>" + square[0] + "</b>"
              : "") +
            "</button>"
          );
        });
      grid.innerHTML = (player === "w" ? squares : squares.reverse()).join("");
      if (
        !s.recall &&
        last &&
        last !== animated &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        animated = last;
        const start = at('[data-cell="' + last.from + '"]');
        const end = at('[data-cell="' + last.to + '"]');
        end.querySelector("img").animate(
          [
            {
              transform:
                "translate(" +
                (start.offsetLeft - end.offsetLeft) +
                "px," +
                (start.offsetTop - end.offsetTop) +
                "px)",
            },
            { transform: "translate(0,0)" },
          ],
          { duration: 180, easing: "ease-out" },
        );
      }
      if (s.promotion) {
        const overlay = document.createElement("div");
        overlay.className = "promotion";
        overlay.innerHTML =
          ["q", "r", "b", "n"]
            .map(
              (type) =>
                '<button data-crown="' +
                type +
                '" aria-label="Promote to ' +
                names[type] +
                '">' +
                picture({ color: player, type }) +
                "</button>",
            )
            .join("") +
          '<button aria-label="Cancel promotion">' +
          icon(X, 18) +
          "</button>";
        overlay.querySelectorAll("button").forEach(
          (button) =>
            (button.onclick = () => {
              const { a, z } = s.promotion;
              s.promotion = null;
              if (button.dataset.crown) move(a, z, button.dataset.crown);
              else paint();
            }),
        );
        grid.append(overlay);
      }
      const explanation = at(".moveReasons");
      const trail = at(".smallSteps");
      const title = at(".courseHead h2");
      title.textContent = s.recall ? prior.title : task.title;
      at(".restart").hidden = !!s.recall;
      grid.inert = !!s.recall;
      trail.hidden = !!s.recall;
      explanation.hidden = true;
      const inset = at(".coachIdea");
      const subject = s.recall ? prior : task;
      const historical = subject.id === "spanish" ? index === 0 : finished;
      const note =
        historical && !drill && !s.recall && historyNotes[subject.id];
      const key = subject.id + (note ? "-history" : "");
      if (inset.dataset.id !== key) {
        inset.dataset.id = key;
        const { art, title, tip } = concept(subject);
        inset.innerHTML =
          art +
          "<div><b>" +
          (note ? note[0] : title) +
          "</b>" +
          (note ? note[1] : tip) +
          "</div>";
      }
      inset.hidden = !!(reasons.length && index && !s.recall);
      if (s.recall) {
        goal.className = "goal";
        goal.innerHTML = icon(Link2, 19) + "Earlier lesson";
        feedback.className = "reaction";
        feedback.textContent = prior.summary;
        tools.innerHTML =
          '<button class="primary">' +
          icon(ArrowLeft, 18) +
          "Back to lesson</button>";
        at(".courseTools button").onclick = back;
        speak(prior.title + ". " + prior.summary);
        return;
      }
      const step = Math.min(nsteps - 1, Math.floor(index / 2));
      const doneCount = finished ? nsteps : Math.ceil(index / 2);
      goal.innerHTML =
        (finished ? icon(Trophy, 21) : picture({ color: player, type: "p" })) +
        "<span>" +
        (finished ? "Lesson complete" : side(player) + " to play") +
        "</span>" +
        (prior && !drill && !reply && !s.promotion && !finished
          ? '<button class="lessonLink" aria-label="Revisit ' +
            prior.title +
            '">' +
            icon(Link2, 15) +
            "<span>Review</span></button>"
          : "") +
        "<strong>" +
        (drill
          ? "Practice " + (drill.index + 1) + " of " + drill.list.length
          : step + 1 + " of " + nsteps) +
        "</strong>";
      if (at(".lessonLink")) at(".lessonLink").onclick = recall;
      trail.innerHTML = task.goals
        .map(
          (q, i) => '<i class="' + (i < doneCount ? "solved" : "") + '"></i>',
        )
        .join("");
      goal.classList.toggle("success", finished);
      feedback.className =
        "reaction" + (error ? " retry" : reply || finished ? " success" : "");
      feedback.textContent = finished
        ? task.summary
        : error ||
          (reply
            ? "Correct"
            : s.promotion
              ? "Choose your promotion"
              : task.goals[step]);
      if (target && !error && !s.promotion) {
        feedback.textContent =
          hint === 1
            ? "Start with the " +
              names[target.piece] +
              " on " +
              target.from +
              "."
            : "Move the " +
              names[target.piece] +
              " from " +
              target.from +
              " to " +
              target.to +
              ".";
      }
      const prompt = feedback.textContent;
      feedback.replaceChildren();
      const copy = document.createElement("span");
      for (const token of prompt.split(/(\b[a-h][1-8]\b)/g)) {
        if (/^[a-h][1-8]$/.test(token)) {
          const sq = document.createElement("u");
          sq.textContent = token;
          copy.append(sq);
        } else copy.append(token);
      }
      if (error || target) {
        const label = document.createElement("strong");
        label.textContent = error ? "Try again" : "Hint";
        feedback.append(label);
      }
      feedback.append(copy);
      if (error || target) inset.hidden = true;
      const notes = [];
      if (reasons.length && index) {
        // The previous pair remains visible while the learner plans a reply.
        const first = Math.max(0, index - (index % 2 ? 1 : 2));
        const line = b.history({ verbose: true }).slice(-index);
        explanation.innerHTML = reasons
          .slice(first, index)
          .map((reason, i) => {
            const m = line[first + i];
            notes.push(reason);
            return (
              "<div>" +
              picture({ color: m.color, type: m.piece }) +
              "<span><b>" +
              moveText(m, true) +
              ".</b> " +
              reason +
              "</span></div>"
            );
          })
          .join("");
        explanation.hidden = !notes.length;
      }
      if (!reply) {
        const voice =
          error ||
          (s.promotion
            ? "Choose your promotion"
            : target
              ? hint === 2
                ? "Move from " + target.from + " to " + target.to
                : "Start on " + target.from
              : [
                  ...notes,
                  feedback.textContent,
                  ...(note && finished ? note : []),
                ].join(" "));
        speak(voice);
      } else stopVoice();
      const variations =
        reasons.length && !drill && !target && !reply && !s.promotion
          ? '<button class="otherReplies">' +
            icon(Waypoints, 18) +
            "Other replies</button>"
          : "";
      if (finished) {
        const more = drill ? drill.index + 1 < drill.list.length : !!following;
        tools.innerHTML =
          variations +
          '<button data-next class="primary">' +
          (returnToGame
            ? "Back to puzzle"
            : more
              ? drill || variations
                ? "Continue"
                : following.title
              : drill
                ? "Finish practice"
                : "Back to course") +
          icon(ArrowRight, 18) +
          "</button>";
        at("[data-next]").onclick = next;
      } else {
        tools.innerHTML =
          (variations || '<span class="lastPlayed"></span>') +
          '<button class="hint" ' +
          (reply || s.promotion ? "disabled" : "") +
          ">" +
          icon(hint === 2 ? RotateCcw : hint ? Target : Lightbulb, 17) +
          (hint === 2 ? "Hide hint" : hint ? "Show move" : "Get a hint") +
          "</button>";
        const label = at(".lastPlayed");
        if (target)
          label.textContent =
            hint === 2 ? moveText(target) : "Tap the highlighted piece";
        else if (label && last)
          label.innerHTML =
            picture({ color: last.color, type: last.piece }) +
            "<span>Last move " +
            moveText(last, true) +
            "</span>";
        else if (label)
          label.innerHTML =
            '<span class="touchGuide">Tap or drag a piece</span><span class="realGuide">Play on your board</span>';
        at(".hint").onclick = () => {
          helped = true;
          hint = (hint + 1) % 3;
          error = "";
          from = null;
          remember();
          paint();
        };
      }
      if (variations)
        at(".otherReplies").onclick = () => explore(openings, task.id);
    }
    paint();
  }
  install();
  if (context.source) {
    explore(personal);
    context.source = null;
    context.startAt = null;
  } else home();
  return () => {
    physical.close();
    active = false;
    returnToGame?.dispose?.();
    leaveSection?.();
    stopVoice();
    cancel();
    delete host.back;
    delete host.refreshNotation;
    host.replaceChildren();
  };
}
