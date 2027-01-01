const assert = require("node:assert/strict"),
  { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 393, height: 852 },
    });
    const errors = [],
      requests = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    page.on("request", (r) => requests.push(r.url()));
    await page.addInitScript(() => {
      window.audio = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer?.sampleRate === 22050 && this.buffer.duration > 0.5)
          window.audio.push([
            this.buffer.duration,
            this.buffer.getChannelData(0).some((x) => Math.abs(x) > 0.01),
          ]);
        return start.apply(this, args);
      };
    });
    const click = (s) => page.click(s);
    page.setDefaultTimeout(15500);
    await page.goto("http://127.0.0.1:3123");
    await click("#seats [data-seat=w]");
    await click("#settings");
    await click("#speechSettings summary");
    assert(!(await page.isChecked("#speakLessons")));
    assert(!(await page.isChecked("#speakGames")));
    if (process.env.SCREEN) {
      await page.waitForTimeout(500);
      await page.screenshot({ path: process.env.SCREEN + "/voice.png" });
    }
    await click("#hearVoice");
    await page.waitForFunction(() => window.audio.length > 0);
    await click("#speakLessons");
    await click("#speakGames");
    await click("#close");
    await click("nav button:nth-child(5)");
    await click("[data-resume]");
    await page.waitForFunction(() => window.audio.length >= 2);
    await click("nav button:nth-child(2)");
    await click("[data-s=e2]");
    await click("[data-s=e4]");
    await page.waitForFunction(() => window.audio.length >= 3);
    const buffers = await page.evaluate(() => window.audio);
    assert(buffers.every((x) => x[1]));
    console.log("Non-silent local voice, preview, lessons and game", buffers);
    assert(
      requests.every(
        (u) =>
          u.startsWith("http://127.0.0.1:3123/") ||
          u.startsWith("data:") ||
          u.startsWith("blob:"),
      ),
    );
    await page.reload();
    await click("#settings");
    await click("#speechSettings summary");
    assert(await page.isChecked("#speakLessons"));
    assert(await page.isChecked("#speakGames"));
    await click("#speakGames");
    assert(await page.isChecked("#speakLessons"));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
