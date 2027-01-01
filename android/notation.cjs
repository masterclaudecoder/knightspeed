const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { buildSync } = require("esbuild");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 393, height: 852 } });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("http://127.0.0.1:3123");
    await p.click("#seats [data-seat=w]");
    await p.addScriptTag({
      content: buildSync({
        entryPoints: ["src/notation.js"],
        write: false,
        bundle: true,
        globalName: "notationTest",
      }).outputFiles[0].text,
    });
    const click = (s) => p.click(s);
    await click("nav button:nth-child(2)");
    await p.waitForSelector("#boardLearn");
    for (const s of [
      "e2",
      "e4",
      "d7",
      "d5",
      "e4",
      "d5",
      "d8",
      "d5",
      "b1",
      "c3",
    ])
      await click("[data-s=" + s + "]");
    assert.equal(await p.innerText("#line .notation"), "Nc3");
    assert.equal(await p.locator(".player.moving").count(), 1);
    assert.doesNotMatch(await p.innerText("#game"), /to move/i);
    await click("#settings");
    await click("#analysisOptions summary");
    await click("#naturalNotation");
    await click("#close");
    assert.equal(await p.innerText("#line .notation"), "Knight to c3");
    assert.deepEqual(
      await p.evaluate(() =>
        [
          "O-O",
          "O-O-O+",
          "Qxe4+",
          "Nbd2",
          "exd8=Q#",
          { san: "exd6", flags: "e", lan: "e5d6" },
        ].map((m) => notationTest.moveText(m)),
      ),
      [
        "Castle short",
        "Castle long, check",
        "Queen takes e4, check",
        "Knight from b to d2",
        "Pawn from e takes d8, promotes to queen, mate",
        "Pawn from e5 takes d6 en passant",
      ],
    );
    for (const [width, height] of [
      [720, 728],
      [320, 615],
      [393, 852],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(300);
      assert(
        await p.evaluate(() => {
          let bounds = (s) => document.querySelector(s).getBoundingClientRect();
          const e = bounds("#sideMoves"),
            r = bounds("#sideMoves button:last-child");
          return (
            r.right <= e.right + 1 &&
            r.left >= e.left - 1 &&
            r.bottom <= e.bottom + 1 &&
            r.top >= e.top - 1
          );
        }),
      );
    }
    await p.reload();
    await click("nav button:nth-child(2)");
    assert.equal(await p.innerText("#line .notation"), "Knight to c3");
    await click("#moveList");
    await p.waitForSelector("#movesTab");
    assert.deepEqual(errors, []);
    console.log("Notation, saved preference, board strip and move list passed");
  } finally {
    await browser.close();
  }
})();
