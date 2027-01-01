const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const mod = {};
new Function(
  "module",
  require("esbuild").buildSync({
    entryPoints: ["src/lessons.js"],
    bundle: true,
    format: "cjs",
    write: false,
  }).outputFiles[0].text,
)(mod);
const { lessons, chapters, gameFor } = mod.exports;
assert.equal(new Set(lessons.map((t) => t.id)).size, lessons.length);
const solutions = lessons.map((t) => {
  const b = gameFor(t);
  const opponent = b.turn() === "w" ? "b" : "w";
  assert.ok(
    !b.isAttacked(b.findPiece({ type: "k", color: opponent })[0], b.turn()),
    t.id,
  );
  assert.equal(t.goals.length * 2 - 1, t.line.length, t.id);
  const line = t.line.map((san) => {
    const m = b.move(san);
    assert.equal(m.san, san, t.id);
    return m.lan;
  });
  if (t.chapter === 4) assert.ok(b.isCheckmate(), t.id);
  return { ...t, moves: line.filter((_, i) => !(i % 2)) };
});
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 393, height: 852 },
    });
    page.setDefaultTimeout(4500);
    const errors = [];
    page.on("pageerror", (err) => {
      errors.push(err.message);
      console.error(err.message);
    });
    const click = (s) => page.click(s);
    const tap = (s) => click("[data-cell=" + s + "]");
    const save = () =>
      page.evaluate(() => JSON.parse(localStorage["knightspeed.course.v1"]));
    await page.goto("http://127.0.0.1:3123");
    await click("nav button:nth-child(5)");
    await click("[data-resume]");
    await tap("d2");
    await tap("d4");
    assert.match(await page.textContent(".reaction"), /different/);
    await click(".courseTools .hint");
    assert.equal(await page.locator(".focusCell").count(), 1);
    await click(".courseTools .hint");
    assert.equal(await page.locator(".focusCell").count(), 2);
    assert.equal(await page.textContent(".lastPlayed"), "e4");
    await page.evaluate(() => {
      localStorage.naturalNotation = "yes";
      document.querySelector("#learn").refreshNotation();
    });
    assert.equal(await page.textContent(".lastPlayed"), "Pawn to e4");
    await page.dragAndDrop("[data-cell=e2]", "[data-cell=e4]");
    await page.waitForSelector("[data-cell=d5] img");
    await click("nav button:nth-child(2)");
    await click("nav button:nth-child(5)");
    await click("[data-resume]");
    assert.equal(await page.textContent(".goal strong"), "2 of 2");
    await tap("e4");
    await tap("d5");
    await page.waitForSelector("[data-next]");
    assert.equal((await save()).records.pawns.perfect, false);
    await click(".courseBack");
    await click(".practice");
    await tap("e2");
    await tap("e4");
    await page.waitForSelector("[data-cell=d5] img");
    await tap("e4");
    await tap("d5");
    await click("[data-next]");
    assert.match(await page.textContent(".courseFinish p"), /1 of 1/);
    await click(".courseFinish button");
    await click("[data-chapter='0']");
    await click("[data-lesson=pawns]");
    for (const [width, height] of [
      [320, 615],
      [393, 852],
      [720, 728],
      [768, 635],
      [720, 412],
      [600, 900],
      [1177, 1190],
    ]) {
      await page.setViewportSize({ width, height });
      const fit = await page.evaluate(() => {
        const root = document.querySelector("#learn"),
          board = root.querySelector(".lessonGrid").getBoundingClientRect(),
          controls = root
            .querySelector(".coursePrompt")
            .getBoundingClientRect();
        return (
          root.scrollHeight <= root.clientHeight + 1 &&
          root.scrollWidth <= root.clientWidth + 1 &&
          (board.bottom <= controls.top || board.right <= controls.left) &&
          board.width > 195
        );
      });
      assert.ok(fit, "Lesson fit " + width + "x" + height);
    }
    await click(".courseBack");
    await click(".courseBack");
    for (let chapter = 0; chapter < chapters.length; chapter++) {
      await click("[data-chapter='" + chapter + "']");
      for (const task of solutions.filter((t) => t.chapter === chapter)) {
        await page.evaluate(
          (id) => document.querySelector("[data-lesson=" + id + "]").click(),
          task.id,
        );
        const start = await page
          .locator(".lessonGrid [data-cell]")
          .first()
          .getAttribute("data-cell");
        assert.equal(start, gameFor(task).turn() === "w" ? "a8" : "h1");
        for (const move of task.moves) {
          await page.waitForSelector(".courseTools .hint:enabled");
          await page.evaluate((move) => {
            const tap = (s) =>
              document.querySelector("[data-cell=" + s + "]").click();
            tap(move.slice(0, 2));
            tap(move.slice(2, 4));
            if (move[4])
              document.querySelector("[data-crown=" + move[4] + "]").click();
          }, move);
        }
        await page.waitForSelector("[data-next]");
        assert.equal((await save()).records[task.id].perfect, true, task.id);
        await page.evaluate(() =>
          document.querySelector(".courseBack").click(),
        );
      }
      await click(".courseBack");
    }
    assert.equal(await page.textContent(".courseHero h3"), "Course complete");
    await click("[data-chapter='5']");
    await click("[data-lesson=avoid]");
    await tap("c7");
    await tap("c8");
    await click("[data-crown=q]");
    assert.match(await page.textContent(".reaction"), /Stalemate/);
    await tap("c7");
    await tap("c8");
    await click("[data-crown=r]");
    await page.waitForSelector("[data-next]");
    assert.deepEqual(errors, []);
    console.log(
      lessons.length +
        " lessons passed with hints, drag, practice, notation, resume and layout checks.",
    );
  } finally {
    await browser.close();
  }
})();
