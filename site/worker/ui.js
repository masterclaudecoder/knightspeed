import { Chess } from "chess.js";
import {
  Download,
  Camera,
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
  MessageCircle,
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
    create ? "Create account" : "Sign in",
    '<form id="login"><label>Username<input name="username" minlength="3" maxlength="24" autocomplete="username" required pattern="[A-Za-z0-9_]{3,24}"></label><label>Password<input name="password" type="password" autocomplete="' +
      (create ? "new" : "current") +
      '-password" required minlength="12" maxlength="128" placeholder="12 characters or more"></label>' +
      (create
        ? "<small>Save your password. We don’t collect a recovery email.</small>"
        : "") +
      '<button class="primary">' +
      (create ? "Create account" : "Sign in") +
      '</button><output role="alert"></output></form><a target="_top" class="btn" href="/signin-with-chatgpt?return_to=%2F%23account">' +
      icon(MessageCircle) +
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
    '</small></div><p>In Knightspeed, open Settings and select Telemetry & account.</p><div id="pairing"></div><div class="row"><button class="primary" id="pair">' +
    (linked ? "Replace phone" : "Get pairing code") +
    "</button>" +
    (linked ? '<button id="unlink">Unpair</button>' : "") +
    "</div><small>One phone per account. Pairing leaves sharing off.</small></div>" +
    (linked
      ? '<div class="card pad"><h2>Phone permissions</h2>' +
        ["Correction reports", "Board photos"]
          .map(
            (s, i) =>
              '<div class="row">' +
              s +
              "<b>" +
              (state.phone[i ? "photos" : "reports"] ? "On" : "Off") +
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
// A placement diagram, independent of player data and the saved-game library.
function setupGuide() {
  const panel = $(".placement"),
    board = $("#placementBoard"),
    tip = $("#pawnTip");
  const start = boardData(new Chess());
  function select(corner) {
    const files = corner[0] === "a" ? ["g", "h"] : ["a", "b"];
    const rank = corner[1] === "8" ? "2" : "7";
    const pawns = files.map((f) => f + rank);
    const targets = pawns.join(" and ");
    for (const button of panel.querySelectorAll("button")) {
      const selected = button.dataset.corner === corner;
      button.setAttribute("aria-pressed", String(selected));
      button.innerHTML =
        (selected ? icon(Camera, 18) : "") + button.dataset.corner;
    }
    board.innerHTML = tiles(start, pawns.map(index));
    board.setAttribute(
      "aria-label",
      "Starting position with pawns on " + targets + " highlighted",
    );
    tip.textContent =
      "From " +
      corner +
      ", check the pawns on " +
      targets +
      ". Raise the phone if you can’t see both bases.";
  }
  for (const button of panel.querySelectorAll("button"))
    button.onclick = () => select(button.dataset.corner);
  select("a8");
  panel.hidden = false;
}
setupGuide();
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
        ? '<p>Open a game in Knightspeed. In Settings, choose Telemetry &amp; account, then Save replay online.</p><button id="refresh">' +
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
        : '<p>Sharing is optional. Manage it on your phone under Settings, Telemetry & account.</p><a class="btn" href="#account">Phone settings</a>') +
      "</div>";
    return;
  }
  const kinds = {
    missed: "Missed move",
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
        "</small></div><p>Changed " +
        changes.map(name).join(", ") +
        '</p><div class="compare">' +
        (row.photo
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
            : "No photo") +
        '</small><button class="' +
        (admin ? "primary" : "red") +
        '">' +
        icon(admin ? Check : Trash2) +
        (admin ? "Finish review" : "Delete") +
        "</button></div>";
      div.querySelector("button").onclick = () =>
        confirm(
          admin ? "Finish review?" : "Delete report?",
          admin
            ? "Permanently remove the photo and keep the board correction."
            : "Remove the board states and any attached photo.",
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
    '<section class="narrow"><h1>Privacy</h1><article class="card pad"><h2>Play offline</h2><p>No account is required for the app. A pairing code lets one phone upload to your account. Pairing alone shares no games or corrections.</p><h2>Private games</h2><p>Save replay online sends the starting position, moves, time control and timeout result. No video or photos. Delete a replay in My games.</p><h2>Optional diagnostics</h2><p>When enabled, camera corrections send the before and after board layouts, event type, tracking mode, version and submission time. Photos require a separate switch. A 320 × 320 board crop may include a hand or background if alignment is wrong.</p><p>The developer and their authorized agent can review reports. The review inbox omits your profile. Photos become inaccessible after seven days. The site deletes them on review or during cleanup. Board states remain until you delete the report or account. Deletion covers the site, not copies already shared in a review conversation.</p><h2>Control your data</h2><p>Switch off sharing in the app to stop new reports. Delete existing reports under Corrections. Unpair a phone or remove your Knightspeed data in Account. This does not delete your ChatGPT account.</p><p>Sign-in uses a session cookie. Local usernames are separate from ChatGPT identities. There is no email recovery for local accounts.</p><a class="btn" href="#account">Account</a></article></section>';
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
  $("#account").setAttribute(
    "aria-label",
    state.signedIn ? "Account" : "Sign in",
  );
  $("#nav").innerHTML = [
    ...(!state.signedIn ? [["setup", "Camera setup", Camera]] : []),
    ["replays", "Replays", History],
    ...(state.signedIn ? [["reports", "Corrections", ScanLine]] : []),
    ["changes", "Changelog", ScrollText],
    ...(state.admin ? [["inbox", "Review", ShieldCheck]] : []),
  ]
    .map(
      ([path, label, i]) =>
        '<a href="#' +
        path +
        '" ' +
        (page === path ? 'aria-current="page"' : "") +
        ">" +
        icon(i, 18) +
        label +
        "</a>",
    )
    .join("");
  const setupLink = $('#nav a[href="#setup"]');
  if (setupLink)
    setupLink.onclick = () => {
      if (location.hash === "#setup") $("#setup").scrollIntoView?.();
    };
  $("#account").innerHTML =
    icon(UserRound, 18) +
    "<span>" +
    (state.signedIn ? esc(state.profile?.name || "Account") : "Sign in") +
    "</span>";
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
    if (keyName === "setup") $("#setup").scrollIntoView?.({ block: "start" });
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
