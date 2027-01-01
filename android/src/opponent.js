import { Chess } from "chess.js";
const groups = [
  [
    "Tactics",
    ["checks", "Give check"],
    ["traps", "Forks & pins"],
    ["takes", "Capture often"],
    ["gambit", "Offer material"],
  ],
  [
    "Strategy",
    ["defend", "Protect pieces"],
    ["castle", "King safety"],
    ["center", "Control center"],
    ["trade", "Trade pieces"],
    ["quiet", "Quiet moves"],
    ["develop", "Develop early"],
  ],
  [
    "Favorite pieces",
    ["p", "Pawns"],
    ["n", "Knights"],
    ["b", "Bishops"],
    ["r", "Rooks"],
    ["q", "Queens"],
    ["k", "King"],
  ],
  [
    "Wild cards",
    ["edge", "Play the edges"],
    ["repeat", "Move again"],
    ["push", "Push passed pawns"],
    ["avoid", "Avoid checks"],
  ],
];
// These are playful handicaps, not rating predictions.
const rookies = [
  { name: "Santa", hint: "leaves presents for you to capture." },
  { name: "Tourist", hint: "walks the king and plays the edges." },
  { name: "Magpie", hint: "grabs pieces and forgets to defend." },
  { name: "Showboat", hint: "chases checks and queen moves." },
];
export function configure(modal, start, resume = false) {
  const opt = JSON.parse(localStorage.getItem("opponent") || "null") || {
    color: "b",
    elo: 1500,
    traits: [],
    policy: "normal",
    weight: 2,
  };
  modal(
    "Versus",
    '<div id="botOptions"><label>You play<select id="human"><option value="b">White</option><option value="w">Black</option><option value="random">Random</option></select></label><label for="elo"><span id="levelLabel">Target Elo</span><output id="eloValue" for="elo"></output></label><input id="elo" type="range" min="0" max="3190" step="10"><div class="rookies" role="group" aria-label="Fun levels">' +
      rookies
        .map(
          ({ name }, i) =>
            '<button data-level="' +
            i * 100 +
            '"><b>' +
            i * 100 +
            "</b><small>" +
            name +
            "</small></button>",
        )
        .join("") +
      '</div><label>Move choice<select id="policy"><option value="normal">By level</option><option value="open">No Elo limit</option><option value="tricky">Tricks first</option><option value="worst">Worst move</option><option value="random">Random</option></select></label><small id="botNote"></small><label>Style influence<select id="weight"><option value="1">Light</option><option value="2">Strong</option><option value="4">Extreme</option></select></label>' +
      groups
        .map(
          ([title, ...opts]) =>
            '<details class="fold"><summary>' +
            title +
            '<small></small></summary><div class="botChips">' +
            opts
              .map(
                ([key, text]) =>
                  '<button data-trait="' +
                  key +
                  '" aria-pressed="' +
                  opt.traits.includes(key) +
                  '">' +
                  text +
                  "</button>",
              )
              .join("") +
            "</div></details>",
        )
        .join("") +
      '</div><div class="actionRow"><button id="clearTraits">Reset style</button><button class="primary" id="startBot">' +
      (resume ? "Continue game" : "Start game") +
      "</button></div>",
  );
  const at = (id) => document.getElementById(id);
  for (const [id, k] of [
    ["human", "color"],
    ["elo", "elo"],
    ["weight", "weight"],
    ["policy", "policy"],
  ])
    at(id).value = opt[k];
  const buttons = [...at("botOptions").querySelectorAll("[data-trait]")];
  const levels = [...at("botOptions").querySelectorAll("[data-level]")];
  levels.forEach(
    (b) =>
      (b.onclick = () => {
        if (at("elo").disabled) at("policy").value = "normal";
        at("elo").value = b.dataset.level;
        update();
      }),
  );
  function update() {
    const policy = at("policy").value,
      elo = Number(at("elo").value);
    opt.traits = buttons
      .filter((b) => b.getAttribute("aria-pressed") === "true")
      .map((b) => b.dataset.trait);
    for (const d of at("botOptions").querySelectorAll("details"))
      d.querySelector("small").textContent =
        d.querySelectorAll('[aria-pressed="true"]').length || "";
    at("elo").disabled = ["random", "worst", "open"].includes(policy);
    at("eloValue").textContent = at("elo").disabled ? "Off" : elo;
    const fun = !at("elo").disabled && elo < 400;
    const tier = Math.floor(elo / 100);
    at("levelLabel").textContent = fun ? "Fun Elo" : "Target Elo";
    levels.forEach((b) =>
      b.setAttribute("aria-pressed", fun && +b.dataset.level === elo),
    );
    at("weight").disabled = policy === "worst" || !opt.traits.length;
    buttons.forEach((b) => (b.disabled = policy === "worst"));
    at("botNote").textContent = fun
      ? rookies[tier].name +
        " " +
        (policy === "tricky" ? "looks for tricks first." : rookies[tier].hint)
      : policy === "open"
        ? "No strength handicap. Search depth depends on time and style."
        : policy === "worst"
          ? "Lowest engine score at limited depth. Style is off."
          : policy === "random"
            ? "Random legal moves weighted by style."
            : policy === "tricky"
              ? "Prefers checks, forks and pins when available. Elo is approximate."
              : elo < 1320 || opt.traits.length
                ? "Estimated strength. Styles can change difficulty."
                : "Stockfish 19 strength target";
  }
  buttons.forEach(
    (b) =>
      (b.onclick = () => {
        b.setAttribute(
          "aria-pressed",
          b.getAttribute("aria-pressed") !== "true",
        );
        update();
      }),
  );
  at("clearTraits").onclick = () => {
    buttons.forEach((b) => b.setAttribute("aria-pressed", false));
    at("policy").value = "normal";
    update();
  };
  at("botOptions").oninput = update;
  update();
  at("startBot").onclick = () => {
    update();
    Object.assign(opt, {
      color: at("human").value,
      elo: +at("elo").value,
      policy: at("policy").value,
      weight: +at("weight").value,
    });
    localStorage.setItem("opponent", JSON.stringify(opt));
    if (opt.color === "random") opt.color = Math.random() < 0.5 ? "w" : "b";
    start(opt);
  };
}
const value = { k: 25, q: 9, r: 5, b: 3, n: 3, p: 1 };
function danger(b, c) {
  return b
    .board()
    .flat()
    .filter((p) => p && p.color === c && p.type !== "k")
    .reduce((n, p) => {
      const s = p.square,
        foes = b.attackers(s, c === "w" ? "b" : "w");
      if (!foes.length) return n;
      return (
        n +
        Math.max(
          0,
          value[p.type] -
            (b.isAttacked(s, c)
              ? Math.min(...foes.map((f) => value[b.get(f).type]))
              : 0),
        )
      );
    }, 0);
}
function profile(m, opts, last, prevRisk) {
  const b = new Chess(m.after),
    c = m.color,
    other = b.turn(),
    check = b.isCheck(),
    castled = /[kq]/.test(m.flags),
    captures = !!m.captured;
  const threats = b
    .board()
    .flat()
    .filter(
      (p) =>
        p &&
        p.color === other &&
        p.type !== "p" &&
        b.attackers(p.square, c).includes(m.to),
    );
  const pin = threats.some(
    (p) =>
      b.isAttacked(b.findPiece({ color: other, type: "k" })[0], c) === false &&
      (() => {
        const test = new Chess(m.after);
        test.remove(p.square);
        return test.isCheck();
      })(),
  );
  const fork = threats.length > 1,
    risk = danger(b, c);
  const score = {
    [m.piece]: 1,
    checks: +check,
    traps: fork || pin ? 2 : 0,
    takes: +captures,
    gambit:
      b.isAttacked(m.to, other) && value[m.piece] > (value[m.captured] || 0)
        ? 1
        : 0,
    defend: Math.min(3, prevRisk - risk) + (b.isAttacked(m.to, c) ? 0.25 : 0),
    castle: castled ? 3 : m.piece === "k" ? -1 : 0,
    center:
      +/^[de][45]$/.test(m.to) +
      0.25 *
        ["d4", "d5", "e4", "e5"].filter((s) => b.attackers(s, c).includes(m.to))
          .length,
    trade: +(
      captures &&
      b.isAttacked(m.to, other) &&
      value[m.piece] <= value[m.captured] + 1
    ),
    quiet: +(!captures && !check),
    develop: +(/[nb]/.test(m.piece) && /[18]/.test(m.from)),
    edge: +/^[ah]/.test(m.to),
    repeat: +(last === m.from),
    avoid: -Number(check),
    push: +(
      m.piece === "p" &&
      !b
        .board()
        .flat()
        .some(
          (p) =>
            p &&
            p.color === other &&
            p.type === "p" &&
            Math.abs(p.square.charCodeAt(0) - m.to.charCodeAt(0)) <= 1 &&
            (p.square[1] - m.to[1]) * (c === "w" ? 1 : -1) > 0,
        )
    ),
  };
  return {
    gift: Math.max(0, risk - prevRisk),
    trick: check || fork || pin,
    style: opts.traits.reduce((n, k) => n + (score[k] || 0), 0) * opts.weight,
  };
}
export function choose(fen, opts, last, scores, random = Math.random) {
  const b = new Chess(fen),
    risk = danger(b, b.turn());
  let pool = b.moves({ verbose: true }).map((m) => ({
    m,
    cp: scores.get(m.lan),
    ...profile(m, opts, last, risk),
  }));
  if (opts.policy === "worst")
    return pool
      .filter((p) => Number.isFinite(p.cp))
      .sort((a, b) => a.cp - b.cp)[0]?.m;
  if (opts.policy === "tricky" && pool.some((p) => p.trick))
    pool = pool.filter((p) => p.trick);
  // At 400 the usual noisy evaluation takes over. Below it, gradually
  // favor lower-ranked lines and recognisable beginner habits. Keep the
  // player's style choices and restrict both policies to legal candidates.
  if (opts.elo < 400 && ["normal", "tricky"].includes(opts.policy)) {
    const fraction = opts.elo / 400;
    const tier = Math.floor(opts.elo / 100);
    const evaluated = pool.filter((p) => Number.isFinite(p.cp));
    if (evaluated.length) pool = evaluated;
    const top = Math.max(...pool.map((p) => p.cp ?? 0));
    for (const p of pool) {
      const m = p.m;
      const loss = Math.min(1200, top - (p.cp ?? 0));
      const habit = [
        Math.min(p.gift, 9) * 0.43,
        (m.piece === "k" ? 2.5 : 0) +
          (/^[ah]/.test(m.to) ? 1.35 : 0) +
          (m.from === last ? 1 : 0),
        m.captured ? 2.5 : 0,
        (m.piece === "q" ? 1.5 : 0) + (/[#+]$/.test(m.san) ? 2 : 0),
      ][tier];
      const noise = -Math.log(-Math.log(Math.max(0.000001, random())));
      p.rank =
        noise +
        p.style * 0.42 +
        (1 - fraction) * (habit + loss / 235) -
        (fraction * loss) / 530;
    }
    return pool.sort((a, b) => b.rank - a.rank)[0].m;
  }
  const chaos =
    opts.policy === "open"
      ? 0
      : Math.max(4, Math.pow(10, (2000 - opts.elo) / 660) * 2);
  for (const p of pool) {
    const noise = -Math.log(-Math.log(Math.max(0.000001, random())));
    p.rank =
      opts.policy === "random"
        ? noise + p.style * 0.7
        : (p.cp ?? -50000) + p.style * 55 + chaos * noise;
  }
  return pool.sort((a, b) => b.rank - a.rank)[0]?.m;
}
let cancel;
export function stopBot() {
  cancel?.();
}
export function request(fen, opts, last, done) {
  stopBot();
  const game = new Chess(fen),
    legal = game.moves({ verbose: true }),
    scores = new Map();
  if (!legal.length) return;
  if (opts.policy === "random" || legal.length === 1) {
    done(choose(fen, opts, last, scores) || legal[0]);
    return;
  }
  const open = opts.policy === "open",
    native =
      (open || (opts.policy === "normal" && opts.elo >= 1320)) &&
      !opts.traits.length;
  const w = new Worker("stockfish-19-lite-single.js");
  const timeout = setTimeout(finish, 8500);
  let active = true;
  cancel = () => {
    active = false;
    clearTimeout(timeout);
    w.terminate();
    cancel = null;
  };
  function finish(lan) {
    if (!active) return;
    cancel?.();
    const best = native && legal.find((m) => m.lan === lan);
    const choice = best || choose(fen, opts, last, scores);
    done(choice || legal[0], !best && scores.size !== legal.length);
  }
  w.onerror = () => finish();
  w.onmessage = ({ data }) => {
    const pv = data.match(/score (cp|mate) (-?\d+).*? pv (\S+)/);
    if (pv)
      scores.set(
        pv[3],
        pv[1] === "cp"
          ? +pv[2]
          : Math.sign(+pv[2]) * (30000 - Math.abs(+pv[2])),
      );
    if (data.startsWith("bestmove")) finish(data.split(" ")[1]);
  };
  const send = (s) => w.postMessage(s);
  send("uci");
  send("setoption name Hash value 8");
  if (native && !open) {
    send("setoption name UCI_LimitStrength value true");
    send("setoption name UCI_Elo value " + opts.elo);
  } else if (!native) send("setoption name MultiPV value " + legal.length);
  send("position fen " + fen);
  if (open) send("go movetime 2200");
  else
    send(
      "go depth " +
        (native
          ? Math.round(7 + opts.elo / 480)
          : Math.round(3 + opts.elo / 700)),
    );
}
