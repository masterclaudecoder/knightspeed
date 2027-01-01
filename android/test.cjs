const { chromium } = require("playwright"),
  assert = require("node:assert");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 393, height: 852 } });
    p.setDefaultTimeout(5000);
    p.on("pageerror", console.error);
    p.on("console", (m) => console.log(m.text()));
    await p.goto("http://127.0.0.1:3123");
    await p.click("#seats [data-seat=w]");
    await p.waitForTimeout(500);
    const engine = await p.evaluate(
      () =>
        new Promise((resolve) => {
          const w = new Worker("stockfish-19-lite-single.js");
          w.onmessage = ({ data }) => {
            if (data.startsWith("id name")) {
              w.terminate();
              resolve(data);
            }
          };
          w.postMessage("uci");
          setTimeout(() => resolve("unavailable"), 5000);
        }),
    );
    assert.match(engine, /Stockfish 19 Lite/);
    await p.click("#settings");
    await p.click("#analysisOptions summary");
    assert.equal(await p.inputValue("#indicatorStyle"), "trails");
    assert(await p.isDisabled("#lamp"));
    await p.selectOption("#indicatorStyle", "classic");
    assert.equal(await p.inputValue("#liveDepth"), "10");
    assert.equal(await p.inputValue("#reviewDepth"), "14");
    await p.selectOption("#liveDepth", "8");
    await p.selectOption("#reviewDepth", "16");
    await p.click("#close");
    await p.reload();
    await p.click("#settings");
    await p.click("#analysisOptions summary");
    assert.equal(await p.inputValue("#indicatorStyle"), "classic");
    await p.selectOption("#indicatorStyle", "trails");
    assert.equal(await p.inputValue("#liveDepth"), "8");
    assert.equal(await p.inputValue("#reviewDepth"), "16");
    await p.selectOption("#reviewDepth", "14");
    await p.click("#close");
    await p.click("nav button:nth-child(2)");
    await p.screenshot({ path: "board.png" });
    const move = async (a, b) => {
      await p.click("[data-s=" + a + "]");
      await p.click("[data-s=" + b + "]");
    };
    await move("e2", "e5");
    assert.equal(await p.textContent("#toast"), "e2 to e5 is illegal");
    await move("e2", "e4");
    await p.waitForSelector(".square .mark", { timeout: 12000 });
    assert.equal(await p.getAttribute(".square .mark", "title"), "Book");
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.current).rows[0].a.depth),
      8,
    );
    await p.waitForTimeout(1100);
    assert.equal(await p.textContent("#clockw"), "10:00");
    assert.equal(await p.textContent("#clockb"), "10:00");
    await move("e7", "e5");
    await p.click("#undo");
    assert.equal(await p.textContent("#line .notation"), "e4");
    assert.equal(await p.locator(".moving .playerName").innerText(), "Black");
    assert.doesNotMatch(await p.textContent("#line"), /Paused/);
    await p.click("#line .notation");
    assert.match(await p.innerText("#translation"), /Pawn from e2 to e4/);
    await p.click("#close");
    await p.click("#time");
    await p.click('[data-m="3"]');
    await p.click("dialog .primary");
    await p.click("#seats [data-seat=w]");
    for (const san of ["f2f3", "e7e5", "g2g4", "d8h4"])
      await move(san.slice(0, 2), san.slice(2));
    await p.waitForSelector(".square .mark");
    assert.equal(await p.textContent("#line strong"), "Checkmate");
    assert.equal(await p.textContent("#line span"), "Black wins");
    assert.equal(await p.getAttribute(".square.mated", "data-s"), "e1");
    assert.equal(await p.textContent("#clockw"), "03:04");
    await p.click("#line");
    await p.click("#movesTab");
    await p.waitForSelector('[data-row="2"] .mark[title="Blunder"]');

    await p.click('[data-row="2"]');
    await p.waitForSelector(".advice");
    assert.match(await p.innerText(".advice"), /mate/i);
    await p.click("#close");
    await p.click("#gradesTab");
    assert.equal(await p.locator(".legend button").count(), 12);
    assert.equal(await p.locator(".legend .mark.trail svg").count(), 12);
    await p.click('[data-grade="Brilliant"]');
    assert.match(await p.innerText("dialog"), /sacrifice/);
    await p.click("#close");
    await p.click("#movesTab");
    await p.click('[data-row="3"]');
    assert.match(await p.innerText("dialog"), /Checkmate/);
    await p.click("#close");
    await p.waitForFunction(
      () =>
        JSON.parse(localStorage.current).rows.every(
          (r) => r.a?.engine === 19 && r.a.depth === 14,
        ),
      null,
      { timeout: 60000 },
    );
    await p.click("nav button:nth-child(4)");
    await p.click('[data-index="1"]');
    await p.click("#deepReview");
    await p.waitForFunction(
      () => JSON.parse(localStorage.archives)[0].rows[0].a.depth === 14,
      null,
      { timeout: 30000 },
    );
    await p.click("#settings");
    await p.click("#analysisOptions summary");
    await p.selectOption("#reviewDepth", "18");
    await p.click("#close");
    await p.click("#deepReview");
    assert.match(await p.innerText("#deepReview"), /Reanalyze game/);
    await p.click("#settings");
    await p.click("#analysisOptions summary");
    await p.click("#new");
    await p.click("dialog .primary");
    await p.click("dialog [data-seat=w]");
    await p.click("nav button:nth-child(2)");
    await move("d2", "d4");
    await p.waitForFunction(
      () => JSON.parse(localStorage.current).rows[0]?.a?.depth === 8,
      null,
      { timeout: 12000 },
    );
    assert.equal(
      await p.getAttribute("#run", "aria-label"),
      "Return to camera",
    );
    await p.click("#settings");
    await p.click("#analysisOptions summary");
    assert.equal(await p.inputValue("#edition"), "Lite");
    await p.selectOption("#edition", "Standard");
    await p.selectOption("#reviewDepth", "14");
    await p.click("#close");
    await p.reload();
    await p.click("#settings");
    await p.click("#analysisOptions summary");
    assert.equal(await p.inputValue("#edition"), "Standard");
    await p.click("#close");
    await p.click("#moveList");
    await p.click("#deepReview");
    await p.waitForFunction(
      () => JSON.parse(localStorage.current).rows[0].a.edition === "Standard",
      null,
      { timeout: 45000 },
    );
    await p.click('[data-row="0"]');
    await p.click("#engineInfo");
    assert.match(
      await p.innerText("dialog"),
      /Stockfish 19 Standard, depth 14/,
    );
    await p.click("#close");
    await p.click("#settings");
    await p.click("#analysisOptions summary");
    await p.selectOption("#edition", "Lite");
    await p.click("#close");
    await p.click("#deepReview");
    await p.waitForFunction(
      () => JSON.parse(localStorage.current).rows[0].a.edition === "Lite",
      null,
      { timeout: 24000 },
    );
    await p.evaluate(
      () =>
        (localStorage.current = JSON.stringify({
          startFen: "k7/8/8/8/4p3/8/8/4Q2K w - - 0 1",
          rows: [
            {
              color: "w",
              san: "Qxe4+",
              lan: "e1e4",
              a: {
                grade: "Excellent",
                eval: 655,
                depth: 10,
                engine: 19,
                loss: 15,
                best: "Qb4",
              },
            },
          ],
        })),
    );
    await p.reload();
    assert.equal(await p.getAttribute("#line img", "src"), "wQ.png");
    await p.click("#line .notation");
    assert.equal(
      await p.innerText("#translation"),
      "Queen from e1 takes the pawn on e4. Check.",
    );
    await p.click("#better");
    assert.equal(await p.innerText("#translation"), "Queen from e1 to b4.");
    await p.click("#close");
    await p.click("#moveList");
    await p.click("#statsTab");
    await p.click("#advantage");
    assert.equal(await p.locator("#positionView .last").count(), 2);
    console.log(
      "Stockfish 19 Standard and Lite switching, settings, live grades, mate, automatic and archived review passed",
    );
  } finally {
    await browser.close();
  }
})();
