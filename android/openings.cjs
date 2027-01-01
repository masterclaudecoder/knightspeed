const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { Chess } = require("chess.js");
function source(entry) {
  const mod = {};
  new Function(
    "module",
    require("esbuild").buildSync({
      entryPoints: ["src/" + entry + ".js"],
      bundle: true,
      format: "cjs",
      write: false,
    }).outputFiles[0].text,
  )(mod);
  return mod.exports;
}
const { families, openingReasons } = source("openingData");
for (const task of source("lessons").lessons.filter((t) => t.chapter === 2)) {
  const f = families.find((f) => f.id === task.id);
  assert.deepEqual(
    f.routes[0].steps.slice(f.color === "b" ? 1 : 0).map((step) => step.san),
    task.line,
  );
  assert.equal(openingReasons[task.id].length, task.line.length);
}
for (const f of families) {
  assert.ok(f.routes.length >= 2);
  for (const r of f.routes) {
    const b = new Chess();
    for (const { san, why } of r.steps) {
      assert.equal(b.move(san).san, san);
      assert.ok(why.length > 8);
    }
  }
}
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
    const play = async (lan) =>
      p.evaluate((lan) => {
        const tap = (s) =>
          document.querySelector("[data-cell=" + s + "]").click();
        tap(lan.slice(0, 2));
        tap(lan.slice(2, 4));
      }, lan);
    const enter = async () => {
      await click("nav button:nth-child(5)");
      await click("[data-openings]");
    };
    await p.goto("http://127.0.0.1:3123");
    await enter();
    await click("[data-save-book=italian]");
    await click("[data-book-filter=saved]");
    assert.equal(await p.locator("[data-family]").count(), 1);
    await click("[data-family=italian]");
    await p.dragAndDrop("[data-cell=e2]", "[data-cell=e4]");
    assert.match(await p.textContent(".bookCoach"), /opens/);
    for (let i = 1; i < 5; i++) await click('[data-line="0"]');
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
      const fit = await p.evaluate(() => {
        const root = document.querySelector("#learn"),
          board = root.querySelector(".lessonGrid").getBoundingClientRect(),
          controls = root.querySelector(".bookPanel").getBoundingClientRect();
        return (
          root.scrollHeight <= root.clientHeight + 1 &&
          root.scrollWidth <= root.clientWidth + 1 &&
          (board.bottom <= controls.top || board.right <= controls.left)
        );
      });
      assert.ok(fit, "Openings fit " + width + "x" + height);
    }
    await p.setViewportSize({ width: 393, height: 852 });
    await click('[data-line="1"]');
    assert.equal(await p.textContent("[data-branches]"), "Two Knights");
    await click("[data-previous]");
    await click("[data-what]");
    assert.match(await p.textContent(".bookCoach"), /Stockfish/);
    await play("d7d6");
    await p.waitForSelector("[data-engine]", { timeout: 30000 });
    await click("[data-engine]");
    assert.equal(await p.textContent("[data-branches]"), "Side line");
    await click("[data-return-line]");
    assert.equal(await p.locator("[data-line]").count(), 2);
    await click("[data-train]");
    await play("d2d4");
    assert.match(await p.textContent(".bookCoach"), /outside/);
    await click("[data-hint]");
    assert.equal(await p.locator(".focusCell").count(), 2);
    for (const lan of ["e2e4", "g1f3", "f1c4", "c2c3", "d2d4"]) {
      await p.waitForSelector("[data-hint]:enabled");
      await play(lan);
    }
    await p.waitForSelector(".bookResult");
    await click("[data-again]");
    assert.equal(await p.textContent(".bookTarget"), "Two Knights");
    await click("[data-exit-book]");
    await click("[data-book-filter=traps]");
    await click("[data-family=scholar]");
    await click("[data-side]");
    await click("[data-train]");
    for (const lan of ["e7e5", "b8c6", "g7g6", "g8f6"]) {
      await p.waitForSelector("[data-hint]:enabled");
      await play(lan);
    }
    await p.waitForSelector(".bookResult");
    assert.match(await p.textContent(".bookResult"), /without help/);
    await click("[data-again]");
    await click("nav button:nth-child(2)");
    await enter();
    await p.waitForTimeout(750);
    await click("[data-book-filter=saved]");
    assert.equal(
      await p.getAttribute("[data-family]", "data-family"),
      "italian",
    );
    // Play all authored lines through the board, including the trap recoveries.
    for (const f of families) {
      await click("[data-book-filter=" + (f.trap ? "traps" : "study") + "]");
      for (const r of f.routes) {
        await p.evaluate(
          (id) => document.querySelector("[data-family=" + id + "]").click(),
          f.id,
        );
        const b = new Chess();
        for (const step of r.steps) {
          await play(b.move(step.san).lan);
          assert.ok(
            (await p.textContent(".bookCoach")).endsWith(step.why),
            f.id + " " + r.name + " " + step.san,
          );
        }
        await p.evaluate(() =>
          document.querySelector("[data-exit-book]").click(),
        );
      }
    }
    await click("[data-exit-book]");
    await p.waitForSelector("[data-openings]");
    await click('[data-chapter="2"]');
    await click("[data-lesson=italian]");
    await click(".otherReplies");
    await play("e2e4");
    await play("c7c5");
    assert.match(await p.textContent(".bookCoach"), /Sicilian Defense/);
    await click("[data-exit-book]");
    await p.waitForSelector(".otherReplies");
    assert.deepEqual(errors, []);
    console.log(
      "Opening variations, traps, Stockfish reply, saved lines, both drill colors, tab cleanup and layouts passed.",
    );
  } finally {
    await browser.close();
  }
})();
