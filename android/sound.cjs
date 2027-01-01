const { chromium } = require("playwright"),
  assert = require("node:assert");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 360, height: 740 },
      hasTouch: true,
    });
    p.setDefaultTimeout(5000);
    await p.addInitScript(() => {
      window.heard = [];
      window.pulses = [];
      window.KnightCloud = {
        paired: () => false,
        haptic: (k) => pulses.push(k),
      };
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        heard.push(Math.round(this.buffer.duration * 1000));
        return start.apply(this, args);
      };
    });
    const heard = () => p.evaluate(() => window.heard);
    await p.goto("http://127.0.0.1:3123");
    await p.click("#seats [data-seat=w]");
    await p.tap("nav button:nth-child(2)");
    await p.tap("[data-s=e2]");
    await p.tap("[data-s=e4]");
    await p.waitForFunction(() => heard.length === 3);
    await p.tap("#settings");
    await p.tap("#sounds summary");
    assert.deepEqual(await heard(), [19, 26, 88]);
    assert.deepEqual(await p.evaluate(() => pulses), ["move"]);
    assert(await p.isChecked("#haptics"));
    assert.deepEqual(
      await p
        .locator("#sounds input[type=range]")
        .evaluateAll((inputs) => inputs.map((i) => Number(i.value))),
      [55, 35, 75, 60, 75],
    );
    await p.evaluate(() => {
      heard.length = 0;
    });
    const set = async (k, v) =>
      p.locator("#sound-" + k).evaluate((el, value) => {
        el.value = value;
        el.dispatchEvent(new Event("input"));
      }, v);
    await set("clock", 55);
    await set("move", 40);
    const session = await p.context().newCDPSession(p);
    const btn = await p.locator("#change").boundingBox();
    for (const [type, offset] of [
      ["touchStart", 0],
      ["touchMove", 60],
      ["touchMove", 130],
      ["touchEnd", 0],
    ])
      await session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints:
          type === "touchEnd"
            ? []
            : [{ x: btn.x + 40, y: btn.y + 15 - offset }],
      });
    assert.deepEqual(await heard(), []);
    await p.waitForTimeout(500); // Let touch scrolling settle before the next tap.
    await p.tap("#change");
    await p.tap("#close");
    await p.tap("#settings");
    await p.tap("#change");
    const presses = await heard();
    assert.equal(presses.length, 2);
    assert(presses.every((t) => t <= 55));
    assert.notEqual(presses[0], presses[1]);
    await p.tap("#close");
    await p.tap("[data-s=e7]");
    await p.tap("[data-s=e5]");
    await p.waitForFunction(() => heard.length === 5);
    assert.deepEqual((await heard()).slice(2), [19, 26, 88]);
    await p.tap("#settings");
    await p.tap("#sounds summary");
    await set("tile", 0);
    await p.uncheck("#haptics");
    await p.tap("#change");
    assert.equal((await heard()).length, 5);
    await p.reload();
    await p.tap("#settings");
    await p.tap("#sounds summary");
    assert.deepEqual(
      await p
        .locator("#sounds input[type=range]")
        .evaluateAll((inputs) => inputs.map((i) => Number(i.value))),
      [0, 35, 55, 40, 75],
    );
    assert(!(await p.isChecked("#haptics")));
    console.log(
      "Quiet scroll, distinct CTA clicks, default haptics, registration and grade cues, volume persistence passed",
    );
  } finally {
    await browser.close();
  }
})();
