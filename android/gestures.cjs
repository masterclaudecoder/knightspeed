const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { Chess } = require("chess.js");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 375, height: 812 },
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    p.setDefaultTimeout(5000);
    const b = new Chess();
    const list = ["e4", "e5", "Nf3", "Nf6", "Bc4", "Bc5", "O-O"].map(
      (san, i) => {
        const m = b.move(san);
        return {
          san,
          color: m.color,
          lan: m.lan,
          a: {
            grade: [
              "Book",
              "Book",
              "Good",
              "Best",
              "Excellent",
              "Inaccuracy",
              "Great",
            ][i],
            engine: 19,
            edition: "Lite",
            depth: 14,
            best: i === 4 ? "Bb5" : san,
            loss: 15,
            eval: 18,
          },
        };
      },
    );
    const archives = ["Today", "Yesterday", "Monday"].map((date) => ({
      date,
      rows: list,
      result: "Unfinished",
      minutes: 10,
      inc: 0,
    }));
    await p.goto("http://127.0.0.1:3123");
    await p.evaluate(
      (a) => (localStorage.archives = JSON.stringify(a)),
      archives,
    );
    await p.reload();
    await p.click("nav button:nth-child(4)");
    const face = p.locator(".gameFace").first();
    await face.waitFor();
    await p.waitForTimeout(330);
    const r = await face.boundingBox(),
      x = r.x + 240,
      y = r.y + 30;
    const offset = () =>
      face.evaluate((f) => new DOMMatrix(getComputedStyle(f).transform).m41);
    const session = await p.context().newCDPSession(p);
    async function touch(type, dx = 0, dy = 0) {
      await session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: x + dx, y: y + dy }],
      });
      await p.waitForTimeout(35);
    }
    await touch("touchStart");
    await touch("touchMove", -43);
    assert(Math.abs((await offset()) + 43) < 3);
    await touch("touchMove", -94);
    assert(Math.abs((await offset()) + 94) < 3);
    await touch("touchMove", -138);
    await touch("touchEnd");
    await p.waitForTimeout(310);
    assert((await offset()) < -140);
    const shot = async (n) => {
      if (process.env.SCREEN)
        await p.screenshot({ path: process.env.SCREEN + "/" + n + ".png" });
    };
    await shot("swipe");
    await p.tap(".store");
    await p.tap(".historyTabs button:nth-child(2)");
    assert.equal(await p.locator(".saved").count(), 1);
    await p.tap(".gameOptions");
    await p.tap(".store");
    await p.tap(".historyTabs button:first-child");
    assert.equal(await p.locator(".saved").count(), 3);
    await p.tap(".gameOptions");
    await p.tap(".erase");
    await p.tap("#keepGame");
    assert.equal(await p.locator(".saved").count(), 3);
    await p.tap(".erase");
    await p.tap("#deleteGame");
    await p.reload();
    await p.tap("nav button:nth-child(4)");
    await face.waitFor();
    assert.equal(await p.locator(".saved").count(), 2);
    await p.tap('[data-index="1"]');
    await p.tap("#gradesTab");
    await p.waitForTimeout(330);
    await shot("grades");
    await p.tap("#movesTab");
    await p.tap('[data-row="4"]');
    await p.waitForTimeout(240);
    await shot("attack");
    await p.tap("#attacks");
    assert((await p.locator('[data-arrow="attack"]').count()) > 0);
    await p.tap("#attacks");
    assert.equal(await p.locator('[data-arrow="attack"]').count(), 0);
    await p.tap("#better");
    assert.equal(await p.locator('[data-arrow="best"]').count(), 1);
    await p.waitForTimeout(250);
    await shot("best");
    await p.tap("#next");
    await p.tap("#prev");
    assert.match(await p.textContent("#translation"), /Bishop/);
    await p.tap("#close");
    assert.deepEqual(errors, []);
    console.log(
      "Continuous touch drag, archive, restore, cancel, delete, persistence and analysis arrows passed",
    );
  } finally {
    await browser.close();
  }
})();
