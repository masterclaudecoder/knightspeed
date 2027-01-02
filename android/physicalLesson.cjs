const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 393, height: 852 } });
    p.setDefaultTimeout(7000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await p.goto("http://127.0.0.1:3123");
    await p.click("nav button:nth-child(5)");
    await p.click("[data-resume]");
    await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = c.height = 800;
      const ctx = c.getContext("2d");
      window.position = (white = "e2", black = "d7") => {
        ctx.fillStyle = "#444";
        ctx.fillRect(0, 0, 800, 800);
        for (let r = 0; r < 8; r++)
          for (let f = 0; f < 8; f++) {
            const sq = "abcdefgh"[f] + (8 - r);
            ctx.fillStyle = (r + f) % 2 ? "#704320" : "#ecc495";
            ctx.fillRect(40 + 90 * f, 40 + 90 * r, 90, 90);
            if (
              ((r < 2 || r >= 6) && !["e2", "d7"].includes(sq)) ||
              sq === white ||
              sq === black
            ) {
              ctx.beginPath();
              ctx.fillStyle = sq === white || r >= 6 ? "#fff" : "#090909";
              ctx.arc(85 + 90 * f, 85 + 90 * r, 30, 0, 7);
              ctx.fill();
            }
          }
      };
      position();
      navigator.mediaDevices.getUserMedia = async () =>
        (window.lessonStream = c.captureStream(30));
      setInterval(() => {
        ctx.fillStyle = "#333";
        ctx.fillRect(0, 0, 4, 4);
      }, 40);
    });
    const pos = (...args) => p.evaluate((args) => position(...args), args);
    const wait = (text) =>
      p.locator(".physicalBar span").filter({ hasText: text }).waitFor();
    await p.click(".physicalToggle");
    await p.waitForSelector("[data-use-board]:enabled");
    await p.click("[data-diagram]");
    assert(await p.isHidden(".physicalPreview"));
    await p.click("[data-diagram]");
    await p.click("[data-use-board]");
    await wait("White to play");
    await pos("e3");
    await wait("Return pawn to e2");
    await pos();
    await wait("White to play");
    await pos("e4");
    await wait("Move pawn d7 to d5");
    await pos("e4", "d5");
    await wait("White to play");
    await pos("d5", "");
    await p.waitForSelector("[data-next]");
    assert.equal(
      await p.evaluate(() => lessonStream.getVideoTracks()[0].readyState),
      "ended",
    );
    await p.click("[data-next]");
    await p.click(".physicalToggle");
    await p.waitForSelector("[data-use-board]:enabled");
    await p.click("nav button:nth-child(2)");
    await p.waitForSelector("#learn", { state: "hidden" });
    assert.equal(
      await p.evaluate(() => lessonStream.getVideoTracks()[0].readyState),
      "ended",
    );
    assert.deepEqual(errors, []);
    console.log(
      "Real board lesson accepted a physical capture after correcting a wrong move and mirroring the reply.",
    );
  } finally {
    await browser.close();
  }
})();
