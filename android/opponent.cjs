const assert = require("node:assert/strict");
const { chromium } = require("playwright"),
  { Chess } = require("chess.js");
const { buildSync } = require("esbuild");
const lib = {};
new Function(
  "module",
  buildSync({
    entryPoints: ["src/opponent.js"],
    bundle: true,
    format: "cjs",
    write: false,
  }).outputFiles[0].text,
)(lib);
const { choose } = lib.exports,
  b = new Chess(),
  scores = new Map(
    b.moves({ verbose: true }).map((m, i) => [m.lan, i === 4 ? -300 : 100]),
  );
const opts = { elo: 1000, policy: "worst", traits: [], weight: 4 };
assert.equal(
  choose(b.fen(), opts, null, scores).lan,
  b.moves({ verbose: true })[4].lan,
);
assert.equal(
  choose(
    b.fen(),
    { ...opts, policy: "random", traits: ["n"] },
    null,
    scores,
    () => 0.5,
  ).piece,
  "n",
);
const tricky = new Chess("6k1/4q3/1r6/8/8/2N5/8/6K1 w - - 0 1");
assert.equal(
  choose(tricky.fen(), { ...opts, policy: "tricky" }, null, new Map()).san,
  "Nd5",
);
// Tie the engine scores and the noise to isolate the four preferences.
for (const [level, pawnRank, expected] of [
  [0, "2p5", "d1d4"],
  [100, "2p5", "g1h1"],
  [200, "3p4", "d1d5"],
  [300, "2p5", "d1d8"],
]) {
  const fen = "6k1/8/8/" + pawnRank + "/8/8/8/3Q2K1 w - - 0 1";
  const scores = new Map([
    ["d1d2", 0],
    [expected, 0],
  ]);
  const picked = choose(
    fen,
    { ...opts, policy: "normal", elo: level },
    null,
    scores,
    () => 0.5,
  );
  assert.equal(picked.lan, expected);
}
// Evaluate a forced choice with the same two lines at each strength.
{
  const choices = b.moves({ verbose: true });
  const scores = new Map([
    [choices[0].lan, -400],
    [choices[1].lan, 30],
  ]);
  const mistakes = [];
  for (const elo of [0, 100, 200, 300]) {
    let n = 0,
      seed = 421;
    const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const end = new Chess("7k/8/6K1/8/8/8/P7/8 b - - 0 1");
    assert.equal(
      choose(end.fen(), { ...opts, policy: "normal", elo }, null, new Map())
        .lan,
      "h8g8",
    );
    for (let i = 0; i < 60; i++) {
      if (
        choose(b.fen(), { ...opts, policy: "normal", elo }, null, scores, rand)
          .lan === choices[0].lan
      )
        n++;
    }
    mistakes.push(n);
  }
  console.log("Fun levels, lower-scored move picks in 60 trials", mistakes);
  assert(mistakes.every((x, i) => !i || mistakes[i - 1] > x));
}
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 393, height: 852 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(11000);
    await p.goto("http://127.0.0.1:3123");
    await p.click("#seats [data-seat=w]");
    const click = (s) => p.click(s),
      current = () => p.evaluate(() => JSON.parse(localStorage.current));
    const settings = async () => {
      await click("#modes");
    };
    await settings();
    assert.deepEqual(await p.locator(".modeCard b").allTextContents(), [
      "Standard",
      "Suggest",
      "Versus",
    ]);
    assert.equal(
      await p.locator(".modeCard[aria-pressed=true]").getAttribute("data-mode"),
      "standard",
    );
    await click("[data-mode=suggest]");
    await p.selectOption("#hintDepth", "8");
    await p.check("#hintVoice");
    await p.check("#say_play");
    await p.uncheck("#say_why");
    await p.uncheck("#hintVoice");
    await click("#startHints");
    assert.equal(await p.evaluate(() => localStorage.liveDepth), "8");
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.coach).play),
      true,
    );
    await p.waitForSelector("#guide .mini");
    assert.match(await p.innerText("#guide"), /Best for White/);
    await click("nav button:nth-child(2)");
    await click("[data-s=e2]");
    await click("[data-s=e4]");
    await p.waitForSelector("#guide .mini");
    assert.match(await p.innerText("#guide"), /Best for Black/);
    await settings();
    const elapsed = (await current()).times;
    await click("[data-mode=versus]");
    assert.equal(await p.textContent("#startBot"), "Continue game");
    for (const level of [0, 100, 200, 300]) {
      await click("[data-level='" + level + "']");
      assert.equal(await p.inputValue("#elo"), String(level));
      assert.equal(await p.textContent("#levelLabel"), "Fun Elo");
    }
    await click("[data-level='0']");
    await click("#startBot");
    await p.waitForSelector("#guide .mini");
    assert.match(await p.innerText("#guide"), /Play for Black/);
    assert.equal((await current()).opponent.elo, 0);
    assert.deepEqual((await current()).times, elapsed);
    assert.equal((await current()).rows[0].lan, "e2e4");
    await click("#guide");
    assert.equal((await current()).rows.length, 2);
    assert(await p.isHidden("#guide"));
    await p.reload();
    assert.equal((await current()).mode, "versus");
    assert(await p.isHidden("#guide"));
    await settings();
    await click("[data-mode=standard]");
    assert.equal((await current()).opponent, null);
    assert.equal((await current()).mode, "standard");
    assert.equal((await current()).rows.length, 2);
    assert(await p.isHidden("#guide"));
    await click("#settings");
    await click("#new");
    await click("[data-mode=versus]");
    assert.equal(await p.locator("[data-trait]").count(), 20);
    await p.selectOption("#human", "w");
    await p.selectOption("#policy", "worst");
    assert(await p.isDisabled("#elo"));
    await click("[data-level='100']");
    assert.equal(await p.inputValue("#policy"), "normal");
    await p.selectOption("#policy", "worst");
    await click("#startBot");
    await click("nav button:nth-child(2)");
    await p.waitForSelector("#guide .mini");
    assert.match(await p.innerText("#guide"), /Play for White/);
    const match = (await p.textContent("#guide")).match(
      /([a-h]\d) → ([a-h]\d)/,
    );
    const wrong = match[1] === "e2" ? "d" : "e";
    await click("[data-s=" + wrong + "2]");
    await click("[data-s=" + wrong + "4]");
    assert.equal((await current()).rows.length, 0);
    await click("#guide");
    assert.equal((await current()).rows[0].lan, match[1] + match[2]);
    assert.equal(await p.locator("#sideMoves button").count(), 1);
    await p.addInitScript(() => {
      localStorage.current = JSON.stringify({
        rows: [
          {
            lan: "g7g6",
            color: "b",
            san: "g6",
            a: {
              grade: "Blunder",
              best: "d6",
              loss: 430,
              replyLine: ["f3e5", "d7d6", "e5f7"],
              bestLine: ["d7d6", "a2a4"],
            },
          },
        ],
        startFen:
          "rnbqkbnr/1p1p1ppp/p7/2p1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R b KQkq - 1 4",
      });
    });
    await p.reload();
    await click("nav button:nth-child(3)");
    const lesson = await p.innerText("#lesson");
    assert.match(lesson, /fork.*queen.*rook/);
    assert.match(lesson, /defends.*e5/);
    await click("#detailsMove");
    await click("[data-follow='1']");
    assert(await p.isVisible("#positionView [data-bend=true]"));
    await click("#better");
    assert.equal(await p.locator("#variation button").count(), 2);
    assert.deepEqual(errors, []);
    console.log(
      "Live suggestions, flexible styles, worst mode, instructed replies, fork coaching and replay passed",
    );
  } finally {
    await browser.close();
  }
})();
