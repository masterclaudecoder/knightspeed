const assert = require("node:assert");
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const p = await b.newPage();
  p.on("pageerror", console.log);
  await p.goto("http://127.0.0.1:3123");
  for (const [width, height] of [
    [393, 852],
    [720, 728],
    [320, 615],
    [768, 635],
    [720, 412],
    [600, 900],
    [1177, 1190],
  ]) {
    await p.setViewportSize({ width, height });
    for (const i of [1, 2]) {
      if (i === 2) await p.click("nav button:nth-child(2)");
      await p.waitForSelector(i === 1 ? "#finder" : "#board", {
        state: "visible",
      });
      const r = await p.evaluate((i) => {
        const rect = (s) => document.querySelector(s).getBoundingClientRect();
        const el = rect(i == 1 ? "#finder" : "#board");
        return [
          el.width,
          el.height,
          rect("nav").y - rect("#controls").bottom,
          document.querySelector("main").scrollWidth,
          rect("main").width,
        ];
      }, i);
      assert(r[2] >= 0 && r[3] <= r[4] + 1 && r[0] > 0);
      if (i === 2) assert.equal(r[0], r[1]);
    }
    await p.reload();
  }
  console.log("Phone and foldable layout checks passed");
  await b.close();
})();
