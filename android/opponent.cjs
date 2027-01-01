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
    const click = (s) => p.click(s),
      current = () => p.evaluate(() => JSON.parse(localStorage.current));
    const settings = async () => {
      await click("#settings");
      await click(".settingsTabs button:nth-child(2)");
    };
    await settings();
    await click("#hintMode");
    await click("#close");
    await p.waitForSelector("#guide .mini");
    assert.match(await p.innerText("#guide"), /Best for White/);
    await click("nav button:nth-child(2)");
    await click("[data-s=e2]");
    await click("[data-s=e4]");
    await p.waitForSelector("#guide .mini");
    assert.match(await p.innerText("#guide"), /Best for Black/);
    await settings();
    await click("#hintMode");
    await click("#vs");
    assert.equal(await p.locator("[data-trait]").count(), 20);
    await p.selectOption("#human", "w");
    await p.selectOption("#policy", "worst");
    assert(await p.isDisabled("#elo"));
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
