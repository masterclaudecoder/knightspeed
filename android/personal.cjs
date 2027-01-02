const assert = require("node:assert/strict"),
  { chromium } = require("playwright"),
  { Chess } = require("chess.js");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 393, height: 852 },
    });
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    const click = (s) => page.click(s),
      tap = (s) => click("[data-cell=" + s + "]");
    const shot = async (n) => {
      if (process.env.SCREEN) {
        await page.waitForTimeout(300);
        await page.screenshot({ path: process.env.SCREEN + "/" + n + ".png" });
      }
    };
    page.setDefaultTimeout(7500);
    await page.goto("http://127.0.0.1:3123");
    await shot("first");
    await click("nav button:nth-child(2)");
    await click("[data-s=e2]");
    await click("[data-s=e4]");
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.current).rows.length),
      0,
    );
    await click("dialog [data-seat=b]");
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.current).mySide),
      "b",
    );
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.current).rows.length),
      1,
    );
    await click("#settings");
    await click("#new");
    await click("[data-mode=standard]");
    await click("dialog [data-seat=w]");
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.archives)[0].mySide),
      "b",
    );
    const game = (c = "b") => {
      const b = new Chess(),
        rows = [];
      for (const san of ["f3", "e5", "g4", "Nc6"]) {
        const m = b.move(san);
        rows.push({
          lan: m.lan,
          san: m.san,
          color: m.color,
          a: {
            grade: "Blunder",
            best: { f3: "e4", e5: "e5", g4: "e4", Nc6: "Qh4#" }[san],
            replyLine: m.san === "g4" ? ["d8h4"] : [],
            loss: 480,
            depth: 12,
          },
        });
      }
      return { rows, mySide: c, date: "14 Apr", result: "Finished" };
    };
    const special = {
      startFen: "7k/5Q2/6K1/8/8/8/8/8 w - - 0 42",
      rows: [
        {
          color: "w",
          san: "Qe7",
          lan: "f7e7",
          a: { grade: "Miss", loss: 420, best: "Qg7#" },
        },
      ],
      date: "16 Apr",
    };
    await page.evaluate(
      (g) => (localStorage.archives = JSON.stringify(g)),
      [
        game(),
        special,
        { ...game("w"), archived:true, date:"Not in My games" },
        {
          ...game(),
          mySide: "w",
          opponent: { color: "w" },
          rows: game().rows.map((r) => ({ ...r, cpu: true })),
        },
      ],
    );
    await page.reload();
    const before = await page.evaluate(() => localStorage.current);
    await click("nav button:nth-child(5)");
    await shot("learn");
    // Position and size of the board depend on the viewport only. Compare
    // real screens, including content changes as the student asks for help.
    const boardAtSize = new Map();
    async function checkStudy(name) {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.allSettled(
          document
            .querySelector("#learn")
            .getAnimations()
            .map((a) => a.finished),
        );
      });
      for (const [width, height] of [
        [320, 615],
        [344, 746],
        [590, 760],
        [720, 728],
        [720, 412],
        [600, 900],
        [393, 852],
      ]) {
        await page.setViewportSize({ width, height });
        const label = name + " at " + width + "x" + height;
        const view = await page.evaluate(() => {
          const host = document.querySelector("#learn");
          const rect = (s) => host.querySelector(s).getBoundingClientRect();
          const root = host.getBoundingClientRect(),
            board = rect(".lessonGrid"),
            top = rect(".studyTurn"),
            info = rect(".studyInfo");
          const text = host.querySelector(".studyRead");
          return {
            box: [
              board.left - root.left,
              board.top - root.top,
              board.width,
              board.height,
            ],
            fit:
              host.scrollWidth <= host.clientWidth + 1 &&
              host.scrollHeight <= host.clientHeight + 1 &&
              info.bottom <= root.bottom + 1,
            wrapped:
              text.scrollWidth <= text.clientWidth + 1 &&
              text.scrollHeight <= text.clientHeight + 1,
            aligned:
              Math.abs(Math.min(top.top, board.top) - root.top - 50) < 2 &&
              (board.bottom <= info.top || board.right <= info.left),
          };
        });
        assert(
          view.fit && view.wrapped && view.aligned,
          label + JSON.stringify(view),
        );
        const key = width + "x" + height;
        if (!boardAtSize.has(key)) boardAtSize.set(key, view.box);
        assert.deepEqual(view.box, boardAtSize.get(key), label);
      }
    }
    await click("[data-chapter='0']");
    await click("[data-lesson=pawns]");
    await checkStudy("Course");
    await click(".hint");
    assert.match(await page.innerText(".reaction"), /pawn on e2/);
    await checkStudy("Course hint");
    await click(".courseBack");
    await click(".courseBack");
    await click("[data-openings]");
    await click("[data-family=italian]");
    await checkStudy("Explore");
    await click("[data-train]");
    await checkStudy("Drill");
    await click("[data-exit-book]");
    await click("[data-exit-book]");

    assert.equal(await page.innerText("[data-personal] strong"), "1");
    await click("[data-personal]");
    await page.waitForSelector("[data-start]");
    await shot("mine");
    await click("[data-start]");
    await shot("before");
    await checkStudy("Personal");
    const box = () => page.locator(".repSpace .lessonGrid").boundingBox();
    const beforeBox = await box();
    assert.equal(await page.locator(".repDetail.historical").count(), 0);
    assert.match(await page.innerText(".repOrigin"), /Black to move/);
    assert.match(await page.innerText(".previous"), /g4/);
    assert.equal(
      await page
        .locator(".lessonGrid [data-cell]")
        .first()
        .getAttribute("data-cell"),
      "h1",
    );
    await tap("b8");
    await tap("c6");
    assert.match(await page.innerText(".repCue"), /game move/);
    await click("[data-practice=hint]");
    assert.equal(await page.locator(".repSpace .focusCell").count(), 1);
    await click("[data-practice=hint]");
    assert.equal(await page.locator(".repSpace .focusCell").count(), 2);
    await click("[data-practice=reset]");
    assert.equal(await page.locator(".repSpace .focusCell").count(), 0);
    await tap("d8");
    await tap("h4");
    await shot("after");
    await checkStudy("Answer");
    assert.deepEqual(await box(), beforeBox);
    assert.match(await page.innerText(".repDetail.historical"), /1656/);
    assert.match(await page.innerText(".repTalk"), /g3 and f2/);
    assert.equal(
      await page.locator(".practiceLine [data-arrow=check]").count(),
      1,
    );
    assert.equal(await page.locator("[data-cell=e1].checked").count(), 1);
    assert.match(await page.innerText(".repCue"), /Checkmate/);
    await click("[data-compare=played]");
    assert(await page.isVisible("[data-cell=c6] img"));
    assert.deepEqual(await box(), beforeBox);
    assert.equal(await page.locator(".repDetail.historical").count(), 0);
    assert.equal(
      await page.locator(".practiceLine [data-bend=true]").count(),
      1,
    );
    await click("[data-compare=best]");
    assert(await page.isVisible("[data-cell=h4] img"));
    for (const [width, height] of [
      [320, 615],
      [344, 700],
      [590, 760],
      [430, 932],
      [720, 728],
      [720, 412],
      [393, 852],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(130);
      assert(
        await page.evaluate(() => {
          const root = document.querySelector("#learn");
          return (
            root.scrollWidth - root.clientWidth < 2 &&
            root.scrollHeight - root.clientHeight < 2
          );
        }),
        "practice fit " + width,
      );
    }
    await click("[data-practice=next]");
    await click("#pickSource");
    await shot("source");
    await click(".origin:nth-child(2) [data-as=w]");
    await click("[data-source='1']");
    await click("[data-start]");
    assert.match(await page.innerText(".repOrigin"), /42/);
    await tap("f7");
    await tap("g7");
    await click("[data-practice=next]");
    await page.waitForSelector(".focusCard");
    assert.match(await page.innerText(".focusCard"), /Caught up/);
    await click("[data-start]");
    await click("[data-practice=show]");
    await click("[data-practice=course]");
    await page.waitForSelector(".courseTools");
    await click(".courseBack");
    assert(await page.isVisible(".repSpace [data-cell=g7] img"));
    assert.equal(await page.locator(".historical").count(), 0);
    await click("[data-practice=course]");
    await tap("g1");
    await tap("g7");
    await click("[data-next]");
    assert(await page.isVisible(".repSpace [data-cell=g7] img"));
    assert.equal(await page.evaluate(() => localStorage.current), before);
    await click("nav button:nth-child(4)");
    await click('[data-index="1"]');
    await click("#practiceGame");
    await page.waitForSelector(".repSpace");
    assert.match(await page.innerText(".repOrigin"), /Black to move/);
    await tap("d8");
    await tap("h4");
    assert.match(await page.innerText(".repCue"), /Checkmate/);
    await click("[data-practice=next]");
    await page.waitForSelector(".focusCard");
    assert.match(await page.innerText(".focusCard"), /Caught up/);
    assert.deepEqual(errors, []);
    console.log(
      "Player side, archives, CPU exclusion, previous games, custom FEN, spaced practice, layout and lesson links passed",
    );
  } finally {
    await browser.close();
  }
})();
