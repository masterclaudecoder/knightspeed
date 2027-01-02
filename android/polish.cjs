const assert = require("node:assert/strict"),
  { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 393, height: 852 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(4500);
    await p.addInitScript(() => {
      window.KnightCloud = {
        paired: () => true,
        accountName: () => "Player <A>",
        post: (n) => setTimeout(() => ksReply(n, ""), 5),
      };
      localStorage.current = JSON.stringify({
        rows: [
          {
            san: "e4",
            lan: "e2e4",
            color: "w",
            a: { grade: "Book", best: "e4", depth: 13, loss: 0 },
          },
        ],
        mySide: "w",
      });
    });
    await p.goto("http://127.0.0.1:3123");
    const click = (s) => p.click(s);
    await click("#settings");
    const sample = async () =>
      p.evaluate(() => {
        let d = document.querySelector("dialog");
        return [
          getComputedStyle(d).opacity,
          d.getBoundingClientRect().height,
          d.getBoundingClientRect().top,
          getComputedStyle(d).display,
        ];
      });
    const start = await sample();
    await p.waitForTimeout(340);
    const open = await sample();
    console.log("Settings transition", start, open);
    assert((await p.innerText("#cloudPanel summary")).includes("Player <A>"));
    const geometry = () =>
      p.evaluate(() =>
        ["#sounds", "#speechSettings", "#sounds summary"].map((s) => {
          const r = document.querySelector(s).getBoundingClientRect();
          return [r.height, r.x, r.y];
        }),
      );
    const before = await geometry();
    await click("#sounds summary");
    await p.waitForTimeout(85);
    const partial = await geometry();
    await p.waitForTimeout(490);
    const after = await geometry();
    console.log("Settings expansion", before, partial, after);
    assert(partial[0][0] > before[0][0] && partial[0][0] < after[0][0]);
    assert(partial[1][2] > before[1][2]);
    assert.equal(before[2][1], after[2][1]);
    await p.evaluate(async () => {
      for (const n of [
        "sounds",
        "sounds",
        "sounds",
        "cloudPanel",
        "lighting",
      ]) {
        document.querySelector("#" + n + " summary").click();
        await new Promise((r) => setTimeout(r, 55));
      }
    });
    await p.waitForTimeout(420);
    assert.deepEqual(
      await p.locator("details[open]").evaluateAll((ds) => ds.map((d) => d.id)),
      ["lighting"],
    );
    await click("#close");
    await p.waitForTimeout(48);
    console.log("Exit", await sample());
    await p.waitForTimeout(240);
    await p.emulateMedia({ reducedMotion: "reduce" });
    const sizes = [
      [320, 615],
      [360, 780],
      [393, 852],
      [720, 728],
      [768, 635],
      [720, 412],
      [600, 900],
      [1177, 1190],
      [570, 750],
      [600, 795],
      [500, 660],
    ];
    async function measure(s) {
      const result = [];
      for (const [width, height] of sizes) {
        await p.setViewportSize({ width, height });
        result.push(
          Math.round((await p.locator(s).first().boundingBox()).width),
        );
      }
      return result;
    }
    await click("nav button:nth-child(3)");
    await p.waitForSelector("#reviewBoard .analysisGrid");
    const review = await measure("#reviewBoard .analysisGrid");
    await click("nav button:nth-child(5)");
    await click("[data-chapter='0']");
    await click("[data-lesson=pawns]");
    const lesson = await measure("#learn .lessonGrid");
    console.log(sizes.map(([w, h], i) => [w, h, review[i], lesson[i]]));
    assert.deepEqual(lesson, review);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
