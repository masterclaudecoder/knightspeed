import { Chess } from "chess.js";
import {
  Download,
  LayoutDashboard,
  ChartNoAxesColumn,
  GraduationCap,
  BookOpen,
  UserRound,
  History,
  ScanLine,
  ScrollText,
  Menu,
  X,
  Smartphone,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  FlipVertical2,
  Trash2,
  Check,
  LockKeyhole,
  List,
  FolderOpen,
  Copy,
  Clock3,
  PanelTop,
  ShieldCheck,
  Plus,
  RefreshCcw,
  FileDown,
  LogOut,
  Lightbulb,
} from "lucide";
const $ = (s) => document.querySelector(s),
  root = $("#main"),
  dialog = $("#modal");
const icon = (paths, size = 20) =>
  '<svg width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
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
  "</svg>";
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const day = (v) =>
  new Date(v).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
let state = { signedIn: false },
  active = "",
  timer,
  toastTimer,
  routeKey = 0;
function toast(text) {
  clearTimeout(toastTimer);
  $("#toast").textContent = text;
  $("#toast").hidden = false;
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 3300);
}
async function api(path, data) {
  const r = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(data),
        }
      : { cache: "no-store" },
  );
  let obj;
  try {
    obj = await r.json();
  } catch {
    throw Error("Connection unavailable");
  }
  if (!r.ok) throw Error(obj.error || "Please retry");
  return obj;
}
const btn = (id, symbol, label, klass = "") =>
  '<button id="' +
  id +
  '" class="' +
  klass +
  '" title="' +
  label +
  '" aria-label="' +
  label +
  '">' +
  icon(symbol) +
  "</button>";
function modal(title, content) {
  stop();
  dialog.innerHTML =
    '<div class="row"><h2>' +
    title +
    "</h2>" +
    btn("close", X, "Close", "round") +
    "</div>" +
    content;
  $("#close").onclick = () => dialog.close();
  if (!dialog.open) dialog.showModal();
}
async function run(b, fn) {
  if (b.disabled) return;
  b.disabled = true;
  try {
    await fn();
  } catch (err) {
    toast(err.message);
  } finally {
    b.disabled = false;
  }
}
function signin(create = false) {
  modal(
    create ? "Create account" : "Sign in to Knightspeed",
    '<form id="login"><label>Username<input name="username" minlength="3" maxlength="24" autocomplete="username" required pattern="[A-Za-z0-9_]{3,24}"></label><label>Password<input name="password" type="password" autocomplete="' +
      (create ? "new" : "current") +
      '-password" required minlength="12" maxlength="128" placeholder="12 characters or more"></label>' +
      (create
        ? "<small>Save your password. We don’t collect a recovery email.</small>"
        : "") +
      '<button class="primary">' +
      (create ? "Create account" : "Sign in") +
      '</button><output role="alert"></output></form><a target="_top" class="btn chatgpt" href="/signin-with-chatgpt?return_to=%2F%23account">' +
      '<svg width="22" height="22" fill="currentColor" aria-hidden="true" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>OpenAI</title><path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"/></svg>' +
      'Continue with ChatGPT</a><button class="link" id="register">' +
      (create
        ? "Already registered? Sign in"
        : "Create a Knightspeed account") +
      "</button>",
  );
  $("#register").onclick = () => signin(!create);
  $("#login").onsubmit = async (ev) => {
    ev.preventDefault();
    const f = ev.currentTarget;
    const b = f.querySelector("button");
    b.disabled = true;
    try {
      await api(create ? "register" : "login", {
        name: f.username.value,
        password: f.password.value,
      });
      dialog.close();
      await reload();
      if (state.signedIn && ["", "#home"].includes(location.hash))
        location.hash = "account";
    } catch (err) {
      f.querySelector("output").textContent = err.message;
    } finally {
      b.disabled = false;
    }
  };
}
function confirm(title, detail, action, accept = "Delete") {
  modal(
    title,
    "<p>" +
      detail +
      '</p><div class="row"><button id="cancel">Cancel</button><button class="danger" id="yes">' +
      accept +
      "</button></div>",
  );
  $("#cancel").onclick = () => dialog.close();
  $("#yes").onclick = (ev) =>
    run(ev.currentTarget, async () => {
      await action();
      dialog.close();
      await reload();
    });
}
function account() {
  if (!state.signedIn)
    return gated(
      "Your account",
      "Pair your phone and keep private replays here.",
    );
  const linked = !!state.phone?.paired;
  root.innerHTML =
    '<section class="narrow"><h1>Account</h1><div class="card pad"><form id="profile"><label>Player name<input name="player" maxlength="30" value="' +
    esc(state.profile?.name || "") +
    '" placeholder="Player" required></label><button>Save name</button></form></div><div class="card pad"><div class="row"><h2>' +
    icon(Smartphone) +
    "Android</h2><small>" +
    (linked ? "Paired" : "Not paired") +
    '</small></div><p>In Knightspeed, open Settings and select Account.</p><div id="pairing"></div><div class="row"><button class="primary" id="pair">' +
    (linked ? "Replace phone" : "Get pairing code") +
    "</button>" +
    (linked ? '<button id="unlink">Unpair</button>' : "") +
    "</div><small>One phone per account. Pairing leaves sharing off.</small></div>" +
    (linked
      ? '<div class="card pad"><h2>Phone permissions</h2>' +
        [
          "Correction reports",
          "Board photo",
          "Board replay",
          "Interface replay",
        ]
          .map(
            (s, i) =>
              '<div class="row">' +
              s +
              "<b>" +
              (state.phone[["reports", "photos", "boardClip", "uiClip"][i]]
                ? "On"
                : "Off") +
              "</b></div>",
          )
          .join("") +
        "<small>Change these settings on the paired phone.</small></div>"
      : "") +
    '<div class="row"><button id="logout">' +
    icon(LogOut) +
    'Sign out</button><button id="erase" class="link red">Delete account</button></div></section>';
  $("#profile").onsubmit = (ev) => {
    ev.preventDefault();
    const form = ev.currentTarget;
    run($("#profile button"), async () => {
      await api("profile", { name: form.player.value });
      await reload();
      toast("Name saved");
    });
  };
  $("#pair").onclick = (ev) =>
    run(ev.currentTarget, async () => {
      const { code } = await api("code", {});
      $("#pairing").innerHTML =
        '<div class="code">' +
        code.match(/.{4}/g).join(" ") +
        btn("copy", Copy, "Copy pairing code", "round") +
        "</div><small>Single use, valid for 5 minutes. Keep it private.</small>";
      $("#copy").onclick = (ev) =>
        run(ev.currentTarget, async () => {
          await navigator.clipboard.writeText(code);
          toast("Code copied");
        });
    });
  if (linked)
    $("#unlink").onclick = () =>
      confirm(
        "Unpair phone?",
        "Replays and reports will stay in your account.",
        () => api("unlink", {}),
        "Unpair",
      );
  const logout = async () => {
    if (state.local) {
      await api("logout", {});
      active = "";
      location.replace("/");
    } else window.top.location.href = "/signout-with-chatgpt?return_to=%2F";
  };
  $("#logout").onclick = (ev) => run(ev.currentTarget, logout);
  $("#erase").onclick = () =>
    confirm(
      "Delete Knightspeed account?",
      "This permanently removes the paired phone, replays, reports, photos and player profile.",
      async () => {
        await api("delete-account", { confirm: true });
        await logout();
      },
    );
}
function gated(title, copy) {
  root.innerHTML =
    '<section class="narrow"><h1>' +
    title +
    '</h1><div class="card pad center">' +
    icon(LockKeyhole, 34) +
    "<p>" +
    copy +
    '</p><button id="sign" class="primary">Sign in</button><button class="link" id="create">Create account</button></div></section>';
  $("#sign").onclick = () => signin();
  $("#create").onclick = () => signin(true);
}
const home = document.createDocumentFragment();
const pages = {
  home: "Chess camera for Android",
  account: "Account",
  reports: "Corrections",
  inbox: "Review",
  privacy: "Privacy",
  changes: "Changelog",
  replays: "Replays",
};
function showHome() {
  if (!root.querySelector(".hero")) root.replaceChildren(home);
}
const boardData = (g) =>
  g
    .board()
    .flat()
    .map((x) => (x ? x.color + x.type.toUpperCase() : ""));
const index = (s) => "abcdefgh".indexOf(s[0]) + 8 * (8 - Number(s[1]));
const name = (i) => "abcdefgh"[i % 8] + (8 - (i >> 3));
const piece = (s) =>
  s ? '<img alt="" draggable="false" src="/' + s + '.png">' : "";
function tiles(board, marks = [], flip = false, alert = false) {
  return board
    .map((_, k) => {
      const i = flip ? 63 - k : k,
        p = board[i];
      return (
        '<div class="tile ' +
        (((i % 8) + (i >> 3)) % 2 ? "dark " : "") +
        (marks.includes(i) ? (alert ? "error" : "last") : "") +
        '" title="' +
        name(i) +
        '">' +
        (k % 8 === 0 ? "<b>" + name(i)[1] + "</b>" : "") +
        (k >= 56 ? "<i>" + name(i)[0] + "</i>" : "") +
        piece(p) +
        "</div>"
      );
    })
    .join("");
}
const product = $("#product"),
  steps = [...document.querySelectorAll("[data-shot]")];
for (const [i, button] of steps.entries()) {
  button.insertAdjacentHTML(
    "afterbegin",
    icon([ChartNoAxesColumn, GraduationCap, BookOpen][i], 25),
  );
  button.onclick = () => {
    for (const item of steps)
      item.setAttribute("aria-pressed", String(item === button));
    product.src = "/" + button.dataset.shot + ".png";
    product.alt = button.querySelector("span").textContent;
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
      product.animate?.(
        [
          { opacity: 0.6, transform: "translateY(8px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 220 },
      );
  };
}
const menu = $("#menu"),
  toggle = $("#menuToggle");
function showMenu(open) {
  menu.hidden = !open;
  toggle.setAttribute("aria-expanded", String(open));
  toggle.innerHTML = icon(open ? X : Menu, 23);
}
toggle.onclick = (e) => {
  e.stopPropagation();
  showMenu(menu.hidden);
};
document.addEventListener("click", (e) => {
  if (!toggle.contains(e.target)) showMenu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !menu.hidden) {
    showMenu(false);
    toggle.focus();
  }
});
// A composed exercise, independent of the player's saved games.
const hintButton = $("#tryHint");
hintButton.hidden = false;
hintButton.innerHTML = icon(Lightbulb, 20) + "Try a hint";
hintButton.onclick = () => {
  modal(
    "Knight fork",
    '<div id="example" class="board"></div><p id="comment" aria-live="polite"></p><button class="primary" id="hintAction"></button>',
  );
  const board = $("#example"),
    button = $("#hintAction");
  let stage = 0;
  function paint() {
    const game = new Chess("6k1/4q3/1r6/8/8/2N5/8/6K1 w - - 0 1");
    if (stage === 2) game.move("Nd5");
    const arrow = (x, y, a) =>
      '<path transform="translate(' +
      x +
      " " +
      y +
      ") rotate(" +
      a +
      ')" d="M0 0h-.53l.06-.22L0 0l-.47.22-.06-.22Z"/>';
    const paths =
      stage === 1
        ? '<path d="M2.5 5.2V3.5H3" fill="none" stroke="currentColor" stroke-width=".2" stroke-linejoin="round"/>' +
          arrow(3.43, 3.5, 0)
        : stage === 2
          ? '<path d="M3.5 3.2V1.5H4M3.2 3.5H1.5V3" stroke="currentColor" fill="none" stroke-width=".18" stroke-linejoin="round"/>' +
            arrow(4.44, 1.5, 0) +
            arrow(1.5, 2.57, -90)
          : "";
    board.innerHTML =
      tiles(
        boardData(game),
        [[], ["c3", "d5"], ["b6", "e7"]][stage].map(index),
      ) +
      '<svg viewBox="0 0 8 8" aria-hidden="true" fill="currentColor">' +
      paths +
      "</svg>";
    $("#comment").textContent = [
      "White to move. Can the knight attack two pieces at once?",
      "Move the knight from c3 to d5.",
      "The knight attacks the queen on e7 and the rook on b6.",
    ][stage];
    button.textContent = ["Show hint", "Play Nd5", "Try again"][stage];
  }
  button.onclick = () => {
    stage = (stage + 1) % 3;
    paint();
  };
  paint();
};
function fileSize() {
  const label = $(".fileSize");
  api("release")
    .then(({ size }) => {
      if (Number.isSafeInteger(size) && size > 0) {
        label.textContent = (size / (1024 * 1024)).toFixed(1) + " MiB";
        label.hidden = false;
      }
    })
    .catch(() => {});
}
fileSize();
function stop() {
  clearInterval(timer);
  timer = null;
  if ($("#play")) {
    $("#play").innerHTML = icon(Play);
    $("#play").setAttribute("aria-label", "Play");
    $("#play").title = "Play";
  }
}
function replays() {
  if (!state.signedIn)
    return gated("Replays", "Sign in to replay games saved from your phone.");
  const games = state.games || [];
  if (!games.length) {
    const linked = !!state.phone?.paired;
    root.innerHTML =
      '<section class="narrow"><h1>Replays</h1><div class="emptyLibrary">' +
      icon(History, 38) +
      "<h2>No saved games yet</h2>" +
      (linked
        ? '<p>Open a game in Knightspeed. In Settings, choose Account, then Save replay online.</p><button id="refresh">' +
          icon(RefreshCcw, 18) +
          "Refresh</button>"
        : '<p>Pair your phone to save a game from Knightspeed.</p><a class="btn primary" href="#account">Pair phone</a>') +
      "</div></section>";
    if (linked) $("#refresh").onclick = reload;
    return;
  }
  const g = games.find((x) => x.id === active) || games[0];
  active = g.id;
  const chess = new Chess(g.fen),
    frames = [boardData(chess)],
    moves = [];
  for (const m of g.moves.split(" ")) {
    const x = chess.move(m);
    moves.push(x);
    frames.push(boardData(chess));
  }
  let pos = moves.length,
    flipped = false;
  const white = "White",
    black = "Black";
  const turn = (c, n) =>
    '<div class="player" id="player' +
    c +
    '"><span class="avatar ' +
    c +
    '">' +
    piece(c + "K") +
    "</span><strong>" +
    n +
    '</strong><span class="turn">To move</span></div>';
  root.innerHTML =
    '<div class="title"><h1>' +
    "Game replay</h1><small>" +
    day(g.created) +
    "</small>" +
    '<button id="library">' +
    icon(FolderOpen) +
    "My games" +
    (games.length ? " (" + games.length + ")" : "") +
    '</button></div><div class="studio"><section id="stage">' +
    turn("b", black) +
    '<div class="board" id="position" aria-label="Chess position"></div>' +
    turn("w", white) +
    '</section><aside><section class="card score"><div class="row paneltitle"><h2>' +
    icon(List) +
    'Moves</h2><span class="meta">' +
    icon(Clock3, 16) +
    esc(g.clock) +
    "</span>" +
    btn("flip", FlipVertical2, "Flip board", "round") +
    '</div><div class="cols"><span></span><b>White</b><b>Black</b></div><div id="moves"></div><div class="playback"><div class="row"><strong id="step"></strong><small id="outcome">' +
    g.outcome +
    '</small></div><input aria-label="Move number" id="scrub" type="range" min="0" max="' +
    moves.length +
    '"><div class="transport">' +
    btn("first", SkipBack, "Beginning") +
    btn("prev", ChevronLeft, "Previous move") +
    btn("play", Play, "Play", "primary") +
    btn("next", ChevronRight, "Next move") +
    btn("last", SkipForward, "End") +
    '</div></div></section><div class="card connect">' +
    '<button id="pgn">' +
    icon(FileDown) +
    "Export PGN</button>" +
    btn("deleteGame", Trash2, "Delete replay", "round red") +
    "</div></aside></div>";
  const list = $("#moves");
  list.innerHTML = moves
    .map((m, i) => {
      const n = m.before.split(" ")[5];
      return (
        (i === 0 || m.color === "w"
          ? "<span>" + n + "</span>" + (m.color === "b" ? "<span></span>" : "")
          : "") +
        '<button data-index="' +
        (i + 1) +
        '" title="' +
        m.from +
        " to " +
        m.to +
        '">' +
        piece(m.color + m.piece.toUpperCase()) +
        m.san +
        "</button>"
      );
    })
    .join("");
  const seek = (p) => {
    stop();
    draw(p);
  };
  function draw(p) {
    pos = Math.max(0, Math.min(moves.length, p));
    const m = moves[pos - 1];
    $("#position").innerHTML = tiles(
      frames[pos],
      m ? [index(m.from), index(m.to)] : [],
      flipped,
    );
    const end = pos === moves.length && g.outcome !== "Unfinished";
    for (const c of ["b", "w"])
      $("#player" + c).classList.toggle(
        "active",
        !end && c === (moves[pos]?.color || chess.turn()),
      );
    $("#step").textContent = pos
      ? "Move " +
        m.before.split(" ")[5] +
        (m.color === "w" ? ", White" : ", Black")
      : "Start";
    $("#scrub").value = pos;
    $("#scrub").style.setProperty("--pos", (pos / moves.length) * 100 + "%");
    $("#first").disabled = $("#prev").disabled = !pos;
    $("#next").disabled = $("#last").disabled = pos === moves.length;
    list.querySelector(".selected")?.classList.remove("selected");
    const cell = list.querySelector('[data-index="' + pos + '"]');
    if (cell) {
      cell.classList.add("selected");
      list.scrollTop =
        cell.offsetTop - (list.clientHeight - cell.offsetHeight) / 2;
    } else list.scrollTop = 0;
    if (pos === moves.length) stop();
  }
  list.onclick = (e) => {
    const b = e.target.closest("button");
    if (b) seek(+b.dataset.index);
  };
  $("#scrub").oninput = (e) => seek(+e.target.value);
  $("#first").onclick = () => seek(0);
  $("#prev").onclick = () => seek(pos - 1);
  $("#next").onclick = () => seek(pos + 1);
  $("#last").onclick = () => seek(moves.length);
  $("#flip").onclick = () => {
    flipped = !flipped;
    $("#stage").classList.toggle("reverse", flipped);
    draw(pos);
  };
  $("#play").onclick = () => {
    if (timer) return stop();
    if (pos === moves.length) draw(0);
    $("#play").innerHTML = icon(Pause);
    $("#play").setAttribute("aria-label", "Pause");
    $("#play").title = "Pause";
    timer = setInterval(() => draw(pos + 1), 1050);
  };
  $("#library").onclick = () => {
    modal(
      "My games",
      '<div class="games">' +
        games
          .map(
            (x, i) =>
              '<button data-game="' +
              x.id +
              '">' +
              icon(History) +
              "<span>" +
              day(x.created) +
              "<small>" +
              x.outcome +
              "</small>" +
              "</span>" +
              (g.id === x.id ? icon(Check) : "") +
              "</button>",
          )
          .join("") +
        "</div>",
    );
    $(".games").onclick = (e) => {
      const b = e.target.closest("button");
      if (b) {
        active = b.dataset.game;
        dialog.close();
        stop();
        replays();
      }
    };
  };
  $("#pgn").onclick = () => {
    const a = document.createElement("a");
    a.download = "Knightspeed.pgn";
    a.href = URL.createObjectURL(
      new Blob([chess.pgn()], { type: "application/x-chess-pgn" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $("#deleteGame").onclick = () =>
    confirm(
      "Delete replay?",
      "The game on your phone will stay there.",
      async () => {
        await api("delete-game", { id: g.id });
        active = "";
      },
    );
  draw(pos);
}
function attachReplay(div, row) {
  const player = document.createElement("section");
  player.className = "clip";
  player.innerHTML =
    "<strong>" +
    {
      both: "Board and interface",
      board: "Board replay",
      ui: "Interface replay",
    }[row.media] +
    '</strong><canvas width="' +
    (row.media === "both" ? 384 : 192) +
    '" height="192"></canvas><div><button aria-label="Play replay"></button><input aria-label="Frame" type="range" min="0" max="11" value="11"><output></output></div>';
  div.querySelector(".compare").before(player);
  const canvas = player.querySelector("canvas"),
    ctx = canvas.getContext("2d"),
    play = player.querySelector("button"),
    range = player.querySelector("input"),
    img = new Image();
  let interval;
  const pause = () => {
    clearInterval(interval);
    interval = null;
    play.innerHTML = icon(Play);
    play.setAttribute("aria-label", "Play replay");
  };
  function draw() {
    const i = +range.value,
      w = canvas.width;
    ctx.drawImage(
      img,
      (i % 3) * w,
      Math.floor(i / 3) * 192,
      w,
      192,
      0,
      0,
      w,
      192,
    );
    player.querySelector("output").textContent =
      i === 11 ? "Now" : ((i - 11) / 3).toFixed(1) + " s";
  }
  pause();
  play.disabled = range.disabled = true;
  img.onload = () => {
    play.disabled = range.disabled = false;
    draw();
  };
  img.onerror = () => {
    player.textContent = "Replay unavailable";
  };
  img.src = "/api/image?id=" + row.id;
  play.onclick = () => {
    if (interval) return pause();
    if (+range.value === 11) range.value = 0;
    draw();
    play.innerHTML = icon(Pause);
    play.setAttribute("aria-label", "Pause replay");
    interval = setInterval(() => {
      if (!player.isConnected || document.hidden) return pause();
      range.value = +range.value + 1;
      draw();
      if (+range.value === 11) pause();
    }, 333);
  };
  range.oninput = () => {
    pause();
    draw();
  };
}
async function reports(admin, key) {
  if (!state.signedIn)
    return gated(
      "Corrections",
      "Sign in to see reports you shared from Android.",
    );
  root.innerHTML =
    '<section class="narrow"><h1>Loading corrections…</h1></section>';
  const rows = await api(admin ? "inbox" : "reports");
  if (routeKey !== key) return;
  root.innerHTML =
    '<section class="narrow wide"><div class="title"><h1>' +
    (admin ? "Review inbox" : "My corrections") +
    "</h1>" +
    btn("refresh", RefreshCcw, "Refresh", "round") +
    '</div><div id="reportList"></div></section>';
  $("#refresh").onclick = route;
  if (!rows.length) {
    $("#reportList").innerHTML =
      '<div class="card pad center">' +
      icon(ShieldCheck, 36) +
      "<h2>" +
      (admin ? "All caught up" : "No shared corrections") +
      "</h2>" +
      (admin
        ? ""
        : '<p>Sharing is optional. Manage it on your phone under Settings, Account.</p><a class="btn" href="#account">Phone settings</a>') +
      "</div>";
    return;
  }
  const kinds = {
    missed: "Missed move",
    compare: "Board matched",
    undo: "Camera undo",
    scan: "Scan correction",
    manual: "Board edit",
  };
  for (const row of rows) {
    const card = document.createElement("details");
    card.className = "card report";
    const changes = row.before
      .map((v, i) => (v !== row.after[i] ? i : -1))
      .filter((i) => i >= 0);
    card.innerHTML =
      "<summary><strong>" +
      kinds[row.kind] +
      "</strong><span>" +
      day(row.created) +
      "</span>" +
      icon(Plus) +
      "</summary>";
    card.ontoggle = () => {
      if (!card.open) {
        card.querySelector(".detail")?.remove();
        return;
      }
      const div = document.createElement("div");
      div.className = "detail";
      card.append(div);
      div.innerHTML =
        '<div class="reportFacts"><small>Knightspeed ' +
        esc(row.version) +
        "</small><small>" +
        {
          auto: "Automatic",
          full: "Full auto",
          steady: "Wait longer",
          review: "Confirm moves",
        }[row.mode] +
        "</small></div>" +
        (row.reason ? "<strong>" + esc(row.reason) + "</strong>" : "") +
        "<p>" +
        (changes.length
          ? "Changed " + changes.map(name).join(", ")
          : "No squares changed") +
        '</p><div class="compare">' +
        (row.photo && !row.media
          ? '<div>Camera<img src="/api/image?id=' +
            row.id +
            '" alt="Shared board crop"></div>'
          : "") +
        ["before", "after"]
          .map(
            (k, i) =>
              "<div>" +
              (i ? "Corrected" : "Recorded") +
              '<div class="board">' +
              tiles(row[k], changes, false, true) +
              "</div></div>",
          )
          .join("") +
        '</div><div class="row"><small>' +
        (row.photo
          ? "Expires " +
            day(row.expires) +
            " at " +
            new Date(row.expires).toLocaleTimeString(undefined, {
              hour: "2-digit",
              minute: "2-digit",
            })
          : row.reviewed
            ? "Reviewed"
            : "No media") +
        '</small><button class="' +
        (admin ? "primary" : "red") +
        '">' +
        icon(admin ? Check : Trash2) +
        (admin ? "Finish review" : "Delete") +
        "</button></div>";
      if (row.photo && row.media) attachReplay(div, row);
      div.querySelector(".row button").onclick = () =>
        confirm(
          admin ? "Finish review?" : "Delete report?",
          admin
            ? "Permanently remove the attached media and keep the board correction."
            : "Remove the board states and any attached media.",
          () => api(admin ? "review" : "delete-report", { id: row.id }),
          admin ? "Finish" : "Delete",
        );
    };
    $("#reportList").append(card);
  }
}
function changes() {
  const versions = [
    [
      "4.1",
      [
        "Real-board play for lessons, openings and practice from your games",
        "Wide lens controls on supported Android cameras",
        "Player names in linked account settings",
      ],
      [
        "Matching board sizes in lessons and Analysis",
        "Settings sections expand without sliding their contents sideways",
        "History actions follow the swipe and close the gap after a game leaves",
        "Restoring an archived game brings its exercises back to My games",
      ],
      [
        "Board clocks share one row on phones",
        "Lesson icons and coaching panels follow the Analysis layout",
        "Dialogs and page changes use softer transitions that respect reduced motion",
        "Game ratings use a new fit with clock data and an uncertainty range",
      ],
      [
        "Archived games from personal practice",
        "Player rating estimates for assisted Suggest games",
      ],
    ],
    [
      "4.0.2",
      [
        "Bounce gives check a soft double tap and checkmate three descending taps",
      ],
      [
        "Checkmate now plays the move grade before the alert",
        "Undo cancels pending move sounds",
      ],
      [
        "Check and checkmate follow the end of the grade by 90 ms",
        "Forced uses one firm pop and Tricky finishes with a softer, lower tap",
        "Processing and move registration are shorter and quieter",
      ],
      ["Click accents from move grades"],
    ],
    [
      "4.0.1",
      [
        "Distinct sounds for check and checkmate",
        "One volume slider for both king alerts",
      ],
      ["Old undo messages no longer cover the checkmate result"],
      [
        "Checked kings stand out in the camera and on the board",
        "Checkmate names the winner and keeps the final position visible",
      ],
      ["Dedicated Dashboard button in the website header"],
    ],
    [
      "4.0",
      [
        "Suggest options for the engine, search depth and side to coach",
        "Instructor topics for played moves, suggestions and explanations",
        "Optional reasons for corrections and takebacks",
        "Separate opt-ins for silent board and interface replays",
        "Playback and frame scrubbing in Corrections",
        "An interactive product tour and player dashboard",
      ],
      [
        "Analysis keeps the selected move and panel across tab changes",
        "The review board stays the same size as the controls change",
        "Lesson boards stay aligned across prompts, hints and answers",
        "Time control values sit in the center of their fields",
      ],
      [
        "Modes is beside the game clock",
        "Account opens from the first row in Settings",
        "Review tips name the side and explain the move",
        "Lesson text wraps beneath the board",
        "Good has a brighter single cue and errors use distinct rhythms",
        "The camera shows one correction action at a time",
      ],
      [
        "The Modes subtab in Settings",
        "Camera placement instructions on the landing page",
        "Player names in the site navigation",
      ],
    ],
    [
      "3.6.1",
      [
        "A move recap before each personal puzzle",
        "Checking lines and explanations for mates",
        "Historical notes on Beale, Lucena, López and Réti",
      ],
      [
        "Related lessons now return to the same puzzle and keep your course bookmark",
        "The board stays in place when you compare moves",
      ],
      [
        "Compare your move and the solution directly above the board",
        "Hints now reveal one square at a time and can be hidden",
      ],
      [
        "The single-puzzle counter",
        "The two-row grid of competing result buttons",
      ],
    ],
    [
      "3.6",
      [
        "Illustrated learning paths for all 36 lessons",
        "Personal practice from mistakes in your own games",
        "24 opening and trap lines with move explanations",
        "Saved openings and mixed drills for either color",
        "Optional offline Northern English voice for lessons and games",
      ],
      ["Crowded lesson controls on small screens"],
      [
        "Choose your side before play so practice focuses on your moves",
        "Open a game’s practice positions directly from Analysis",
        "Opening drills group color selection with Start drill",
      ],
      ["Number-only lesson buttons"],
    ],
    [
      "3.5",
      [
        "36 interactive lessons from first moves to endgames",
        "Hints, saved progress and practice for difficult exercises",
        "Natural notation in Analysis & indicators",
        "Captured pieces and material balance on Board",
      ],
      [
        "Analysis losing the selected move during fast navigation",
        "Analysis controls falling below the screen on small phones",
        "Move history jumping to the start when the display changes size",
        "Edge noise delaying low-contrast pawn moves",
      ],
      [
        "Full-width board with a move strip on phones",
        "Short coaching cues with icons and highlighted squares",
        "Reanalyze game starts a fresh engine search",
      ],
      [
        "Arrowhead outlines and bright blue accents",
        "Extra turn label beside the active player",
      ],
    ],
    [
      "3.4",
      [
        "Standard, Suggest and Versus in New game and Settings",
        "Four fun opponents at 0, 100, 200 and 300 Elo",
        "Switch modes midgame while keeping the position and clocks",
      ],
      ["Live hints carrying over into Versus"],
      ["Opponent strength now starts at 0 with playful levels below 400"],
      ["Separate best move toggle"],
    ],
    [
      "3.3",
      [
        "Play an opponent with adjustable strength and playing styles",
        "Live best moves for either side in Suggest mode",
        "Camera zoom from 1× to 3×",
        "In-app sign-in and optional anonymous corrections",
        "A replay board and playable engine lines in Analysis",
      ],
      [
        "Competing move origins when a pawn and queen can reach the same square",
        "Clock time charged while placing the computer’s move",
      ],
      [
        "New sounds for processing, registration and every move grade",
        "Settings tabs for Game, Opponent and Account",
        "Thicker arrows with right angles for knights",
        "Move history beside the board",
        "Clearer explanations of threats and missed tactics",
      ],
      ["Pairing code requirement for Knightspeed password sign-in"],
    ],
    [
      "3.2",
      [
        "Haptic feedback when moves register",
        "Processing sound with its own volume control",
        "Back and Rescan in the position editor",
        "End game with saved analysis",
      ],
      [
        "Clocks running outside the camera or behind menus",
        "Editing a scan clearing all pieces",
        "Move sounds muted on new installs",
      ],
      [
        "Faster registration for clear moves",
        "Shorter sounds from new recording clips",
        "Camera guidance follows the current game",
        "Telemetry and sound controls near the top of Settings",
        "Download buttons prefer a verified GitHub release",
      ],
      ["Automatic questions about empty squares"],
    ],
    [
      "3.1.1",
      ["Camera placement guide on the website", "Resumable Android downloads"],
      ["Missing file size during downloads"],
      [
        "Scan progress uses plain language",
        "Review progress appears beside the stop button",
      ],
      [],
    ],
    [
      "3.1",
      [
        "Optional camera correction reports",
        "Private replays and PGN export",
        "Android pairing codes",
        "Independent player accounts",
      ],
      [],
      ["Settings now includes Account & privacy"],
      [],
    ],
    [
      "3.0",
      ["Gyroscope support for camera movement", "Glare guidance"],
      [
        "Board alignment after camera movement",
        "Incorrect move detection from tall pieces",
      ],
      ["Larger scan review controls", "Turn label next to the active player"],
      [],
    ],
  ];
  root.innerHTML =
    '<section class="narrow"><div class="title"><h1>Changelog</h1></div>' +
    versions
      .map(
        ([version, ...groups]) =>
          '<article class="card pad changes"><h2>Knightspeed ' +
          version +
          (version === versions[0][0]
            ? '<span class="badge">Latest</span>'
            : "") +
          "</h2>" +
          groups
            .map(
              (items, i) =>
                '<div class="change"><b>' +
                ["Added", "Fixed", "Changed", "Removed"][i] +
                "</b><div>" +
                (items.length
                  ? items.map((t) => "<div>" + t + "</div>").join("")
                  : "None") +
                "</div></div>",
            )
            .join("") +
          "</article>",
      )
      .join("") +
    '<p>Android 8 or later. Only the latest build is available.</p><small id="checksum"></small></section>';
  api("release")
    .then((v) => {
      if ($("#checksum"))
        $("#checksum").textContent = "APK SHA-256 " + v.sha256;
    })
    .catch(() => {});
}
function privacy() {
  root.innerHTML =
    '<section class="narrow"><h1>Privacy</h1><article class="card pad"><h2>Play offline</h2><p>No account is required for the app. Signing in or using a pairing code connects one phone at a time. Pairing alone shares no games or corrections.</p><h2>Private games</h2><p>Save replay online sends the starting position, moves, time control and timeout result. No video or photos. Delete a replay in My games.</p><h2>Anonymous corrections</h2><p>Guests can opt in to share before and after layouts, mode, version, event type, optional reason and time. No photos or account ID. The developer can review them. Daily cleanup deletes guest reports after seven days. A short-lived request counter limits abuse.</p><h2>Account diagnostics</h2><p>When enabled, camera corrections send the before and after board layouts, event type, optional reason, tracking mode, version and submission time. Board photos, board replay and interface replay are separate opt-ins. The phone buffers up to four silent seconds in memory during tracking. A confirmed correction may send up to 12 frames in place of a still. Board crops can include hands or background. Interface replay reconstructs the clocks, moves, grades and tracker messages. It cannot see account screens, other apps or notifications.</p><p>The developer and their authorized agent can review reports. The review inbox omits your profile. Photos and replays attached to corrections become inaccessible after seven days. The site deletes this media on review or during cleanup. Board states remain until you delete the report or account. Deletion covers the site, not copies already shared in a review conversation.</p><h2>Control your data</h2><p>Switch off sharing in the app to stop new reports. Delete existing reports under Corrections. Unpair a phone or remove your Knightspeed data in Account. This does not delete your ChatGPT account.</p><p>Sign-in uses a session cookie. Local usernames are separate from ChatGPT identities. There is no email recovery for local accounts.</p><a class="btn" href="#account">Account</a></article></section>';
}
function route() {
  const key = ++routeKey;
  stop();
  dialog.close();
  if (document.body.dataset.page !== "home" || location.hash)
    window.scrollTo(0, 0);
  const keyName = location.hash.slice(1);
  const page =
    Object.hasOwn(pages, keyName) && (keyName !== "inbox" || state.admin)
      ? keyName
      : "home";
  if (page !== "home" && root.querySelector(".hero"))
    home.append(...root.childNodes);
  root.removeAttribute("aria-busy");
  document.body.dataset.page = page;
  document.title = "Knightspeed | " + pages[page];
  showMenu(false);
  const tabs = [
    ["replays", "Replays", History],
    ["reports", "Corrections", ScanLine],
    ["changes", "Changelog", ScrollText],
  ];
  const links = (items) =>
    items
      .map(
        ([path, label, g]) =>
          '<a href="#' +
          path +
          '" ' +
          (page === path ? 'aria-current="page"' : "") +
          ">" +
          icon(g, 18) +
          label +
          "</a>",
      )
      .join("");
  $("#nav").hidden = !tabs.some(([path]) => page === path);
  $("#nav").innerHTML = links(tabs);
  menu.innerHTML =
    links([
      ["home", "Home", LayoutDashboard],
      ...tabs,
      ...(state.admin ? [["inbox", "Review inbox", ShieldCheck]] : []),
      ["privacy", "Privacy", LockKeyhole],
    ]) +
    '<a href="/get">' +
    icon(Download, 18) +
    "Get Android app</a>";
  $("#account").setAttribute("aria-label", "Account");
  $("#account").innerHTML = icon(UserRound, 19) + "<span>Account</span>";
  $("#account").onclick = () =>
    state.signedIn ? (location.hash = "account") : signin();
  if (page === "changes") changes();
  else if (page === "account") account();
  else if (page === "privacy") privacy();
  else if (page === "reports" || (page === "inbox" && state.admin))
    reports(page === "inbox", key).catch((err) => {
      if (key === routeKey) root.textContent = err.message;
    });
  else if (page === "replays") replays();
  else {
    showHome();
  }
}
async function reload() {
  try {
    state = await api("me");
    if (state.games?.length && !active) active = state.games[0].id;
  } catch {
    state = { signedIn: false };
    toast("Could not load account");
  }
  route();
}
if (Object.hasOwn(pages, location.hash.slice(1)) && location.hash !== "#home") {
  home.append(...root.childNodes);
  document.body.dataset.page = "loading";
  root.setAttribute("aria-busy", "true");
}
$("#download").setAttribute("aria-label", "Download APK");
$("#download").innerHTML = icon(Download, 18) + "<span>Download APK</span>";
window.addEventListener("keydown", (e) => {
  if (!dialog.open && $("#play") && e.target.tagName !== "INPUT") {
    if (e.key === "ArrowRight") $("#next").click();
    if (e.key === "ArrowLeft") $("#prev").click();
  }
});
window.addEventListener("hashchange", route);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
reload();
