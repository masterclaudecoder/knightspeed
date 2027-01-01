const assert = require("node:assert/strict");
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 680 } });
    p.setDefaultTimeout(7500);
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    await p.addInitScript(() => {
      for (const key of ["tile", "move", "clock", "checking"])
        localStorage.setItem("volume-" + key, 0);
      window.cues = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        cues.push(Math.round(this.buffer.duration * 1000));
        return start.apply(this, args);
      };
    });
    const shot = async (n) => {
      if (process.env.SCREEN)
        await p.screenshot({ path: process.env.SCREEN + "/" + n + ".png" });
    };
    const click = (s) => p.click(s);
    const play = async (moves) => {
      for (const m of moves)
        for (const sq of m.match(/../g)) await click('[data-s="' + sq + '"]');
    };
    const heard = () => p.evaluate(() => cues);
    await p.goto("http://127.0.0.1:3123");
    await click("#seats [data-seat=w]");
    await click("nav button:nth-child(2)");
    await play(["e2e4", "d7d5", "f1b5"]);
    await p.waitForFunction(() => cues.length === 1);
    assert.deepEqual(await heard(), [200]);
    assert.equal(await p.textContent(".inCheck .kingState"), "in check");
    assert.equal(await p.getAttribute(".square.check", "data-s"), "e8");
    await shot("check401");
    await click("#flip");
    await p.waitForTimeout(330);
    assert.deepEqual(await heard(), [200]);
    await play(["c7c6"]);
    assert.equal(await p.locator(".inCheck,.square.check").count(), 0);
    await click("#undo");
    await p.waitForTimeout(300);
    assert.equal(await p.textContent(".inCheck .kingState"), "in check");
    assert.deepEqual(await heard(), [200]);
    await click("#settings");
    await click("#sounds summary");
    await p.waitForTimeout(400);
    await shot("sound401");
    await click(".kingPreviews button:last-child");
    assert.deepEqual(await heard(), [200, 499]);
    await p.locator("#sound-king").press("Home");
    assert(await p.isDisabled(".kingPreviews button:first-child"));
    await click("#close");
    await click("#undo");
    await play(["f1b5"]);
    await p.waitForTimeout(450);
    assert.deepEqual(await heard(), [200, 499]);
    await p.evaluate(() => {
      localStorage.removeItem("current");
    });
    await p.reload();
    await click("#seats [data-seat=w]");
    await click("nav button:nth-child(2)");
    await play(["f2f3", "e7e5", "g2g4", "d8h4"]);
    await p.waitForTimeout(470);
    assert.deepEqual(await heard(), []);
    assert.equal(await p.textContent("#line span"), "Black wins");
    await click("#undo");
    await click("#settings");
    await click("#sounds summary");
    await p.locator("#sound-king").press("End");
    await click("#close");
    await p.evaluate(() => (cues.length = 0));
    await play(["d8h4"]);
    await p.waitForTimeout(500);
    assert.deepEqual(await heard(), [499]);
    assert.equal(await p.textContent("#line strong"), "Checkmate");
    await shot("mate401");
    for (const [width, height] of [
      [320, 615],
      [344, 746],
      [720, 728],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(150);
      assert(
        await p
          .locator("#line")
          .evaluate(
            (x) =>
              x.scrollWidth <= x.clientWidth + 1 &&
              x.scrollHeight <= x.clientHeight + 1,
          ),
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      "Check, escape, takeback, mate, shared mute, preview and responsive winner label passed",
    );
  } finally {
    await b.close();
  }
})();
