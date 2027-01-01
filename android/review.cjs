const assert = require("node:assert/strict");
const { chromium } = require("playwright"),
  { Chess } = require("chess.js");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 393, height: 852 } });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror", (err) => {
      errors.push(err.message);
      console.error(err.message);
    });
    const click = (s) => p.click(s);
    const shot = async (n) => {
      if (process.env.SCREEN) {
        await p.waitForTimeout(240);
        await p.screenshot({ path: process.env.SCREEN + "/" + n + ".png" });
      }
    };
    const b = new Chess();
    const moves =
      "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7 Nbd2 cxd4 cxd4 Bb7 d5 Rac8 Bd3 Nd7 Nf1 f5 exf5 Bxd5".split(
        " ",
      );
    const rows = moves.map((san, i) => {
      const m = b.move(san);
      const best = new Chess(m.before).moves({ verbose: true })[0];
      const replyLine = new Chess(m.after).moves({ verbose: true })[0];
      return {
        san: m.san,
        lan: m.lan,
        color: m.color,
        tactic: i % 6 === 0 ? "Fork" : "",
        a: {
          grade: i % 4 === 0 ? "Mistake" : "Good",
          best: best.san,
          replyLine: [replyLine.lan],
          loss: i % 4 === 0 ? 122 : 45,
          engine: 19,
          edition: "Lite",
          depth: 14,
          eval: i * 10,
        },
      };
    });
    await p.addInitScript((rows) => {
      localStorage.current = JSON.stringify({ rows });
      localStorage.naturalNotation = "yes";
    }, rows);
    await p.goto("http://127.0.0.1:3123");
    await click("nav button:nth-child(3)");
    await p.waitForSelector("#detailsMove");
    const check = async (s) => {
      const over = await p.evaluate((s) => {
        const rr = document.querySelector(s),
          r = rr.getBoundingClientRect();
        const bottom =
          s === "dialog"
            ? innerHeight
            : document.querySelector("nav").getBoundingClientRect().top;
        const over = [];
        if (rr.scrollHeight > rr.clientHeight + 1 || r.bottom > bottom + 1)
          over.push([s, rr.scrollHeight, rr.clientHeight, r.bottom, bottom]);
        for (const elm of rr.querySelectorAll(
          "button,.reviewDiagram,#positionView,#lesson,.tip,.paging",
        )) {
          if (!elm.offsetWidth || elm.closest("#variation")) continue;
          const rect = elm.getBoundingClientRect();
          if (
            rect.bottom > r.bottom + 1 ||
            rect.right > r.right + 1 ||
            rect.left < r.left - 1 ||
            rect.top < r.top - 1
          )
            over.push([
              elm.id || elm.className,
              rect.top,
              rect.bottom,
              rect.left,
              rect.right,
              r.bottom,
              r.right,
            ]);
        }
        return over;
      }, s);
      assert.deepEqual(over, []);
    };
    for (const [width, height] of [
      [393, 852],
      [320, 615],
      [720, 728],
      [768, 635],
      [720, 412],
      [600, 900],
      [1177, 1190],
    ]) {
      await p.setViewportSize({ width, height });
      for (const name of ["board", "moves", "stats", "grades"]) {
        await click("#" + name + "Tab");
        await p.waitForTimeout(210);
        console.log("Review layout", name, width, height);
        await shot(name + width + "x" + height);
        await check("#review");
        if (name === "board") {
          await click("#detailsMove");
          await p.waitForTimeout(200);
          await shot("detail" + width + "x" + height);
          await check("dialog");
          await click("#close");
        }
      }
    }
    await p.setViewportSize({ width: 393, height: 852 });
    await click("#movesTab");
    await click("#listPagerStart");
    assert(await p.isVisible("[data-row='0']"));
    await click("#nextPage");
    assert(!(await p.isVisible("[data-row='0']")));
    await click("#previousPage");
    await click("[data-row='0']");
    await p.evaluate(() => {
      for (let i = 0; i < 8; i++) document.querySelector("#next").click();
    });
    assert.equal(await p.innerText("#inspectStep span"), "9 of 34");
    await click("#prev");
    await click("#close");
    await click("#boardTab");
    assert.equal(await p.innerText("#reviewStep span"), "8 of 34");
    await click("#reviewStepEnd");
    assert.equal(await p.innerText("#reviewStep span"), "34 of 34");
    assert(await p.isDisabled("#reviewNext"));
    await click("#reviewStepStart");
    assert.equal(await p.innerText("#reviewStep span"), "1 of 34");
    assert(await p.isDisabled("#reviewPrev"));
    assert.deepEqual(errors, []);
    console.log(
      "Responsive analysis panels, natural notation and selected position sync passed",
    );
  } finally {
    await browser.close();
  }
})();
