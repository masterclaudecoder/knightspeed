const { chromium } = require("playwright"),
  assert = require("node:assert");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 393, height: 852 } });
    p.setDefaultTimeout(5000);
    p.on("pageerror", console.error);
    await p.goto("http://127.0.0.1:3123");
    await p.evaluate(() => {
      const c = document.createElement("canvas"),
        x = c.getContext("2d");
      c.width = 600;
      c.height = 780;
      window.step = 0;
      window.hand = false;
      window.zoom = false;
      function draw() {
        x.fillStyle = "#333";
        x.fillRect(0, 0, 600, 780);
        if (zoom) return;
        const proj = (f, r) => [
          300 + ((4 - f) * 48) / (1 + (r - 4) * 0.04),
          390 + ((4 - r) * 42) / (1 + (r - 4) * 0.04),
        ];
        for (let r = 0; r < 8; r++)
          for (let f = 0; f < 8; f++) {
            const dark = (f + r) % 2;
            x.fillStyle = dark ? "#704320" : "#ecc495";
            x.beginPath();
            for (const [a, b] of [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ])
              x.lineTo(...proj(f + a, r + b));
            x.closePath();
            x.strokeStyle = x.fillStyle;
            x.stroke();
            x.fill();
            let occupied = r < 2 || r >= 6;
            for (const [file, from, to] of [
              [4, 6, 4],
              [6, 0, 2],
              [7, 6, 4],
              [0, 1, 2],
              [6, 6, 5],
            ].slice(0, step)) {
              if (f === file && r === from) occupied = false;
              if (f === (file === 6 && from === 0 ? 5 : file) && r === to)
                occupied = true;
            }
            if (occupied) {
              x.beginPath();
              x.fillStyle =
                r <= 2
                  ? "#151515"
                  : f >= 6 && r <= 6
                    ? dark
                      ? "#7b4e2b"
                      : "#e1b98a"
                    : "white";
              x.ellipse(...proj(f + 0.5, r + 0.5), 14, 11, 0, 0, 7);
              x.fill();
            }
          }
        if (hand) {
          x.fillStyle = "#ca8d74";
          x.fillRect(0, 260, 197, 122);
        }
      }
      navigator.mediaDevices.getUserMedia = async () => {
        setInterval(draw, 70);
        return c.captureStream(20);
      };
    });
    const status = (t) => p.waitForSelector('#status:text("' + t + '")');
    await p.click("#time");
    await p.fill("#inc", "2");
    await p.click("dialog .primary");
    await p.click("#camera");
    await status("Board found");
    await p.evaluate(() => (window.zoom = true));
    await status("Finding board");
    await p.click("#scanHub");
    await p.click("#savedScan");
    await p.waitForSelector("#setupGrid");
    const detected = await p.locator("#setupGrid").innerHTML();
    assert.equal(
      await p.locator("#setupGrid .unsure:not(:has(img))").count(),
      0,
    );
    await p.click("#setupGrid [aria-label=a8]");
    if (await p.isVisible("#noCrop")) await p.click("#noCrop");
    await p.click("#tools [aria-label=wP]");
    await p.click("#scanBack");
    await p.evaluate(() => window.back());
    assert.equal(await p.locator("#setupGrid").innerHTML(), detected);
    await p.click("#scanBack");
    await p.waitForSelector("#scanMenu");
    await p.click("#scanHub");
    await p.evaluate(() => (window.zoom = false));
    await status("Board found");
    await p.click("#scanHub");
    await p.click("#closeup");
    await p.waitForFunction(() => {
      const video = document.querySelector("#near video");
      return (
        video.readyState >= 2 &&
        getComputedStyle(video).opacity === "1" &&
        video.parentElement.offsetHeight > 100
      );
    });
    await p.click("#capture");
    if (await p.isVisible("#noCrop")) await p.click("#noCrop");
    await p.click("#tools [aria-label=wN]");
    await p.waitForSelector("#setupGrid");
    await p.click("#close");
    await status("Board found");
    await p.click("#camera");
    for (const [i, sq] of ["e4", "f6", "h4", "a6", "g3"].entries()) {
      if (i === 2) {
        await status("Tracking");
        await p.evaluate(() => {
          window.hand = true;
          window.step = 3;
        });
        await status("Hand in view");
        await p.waitForTimeout(700);
        await status("Check alignment");
        await p.waitForSelector("#sync");
        assert.equal(await p.locator("[data-s=h4] img").count(), 0);
        await p.evaluate(() => {
          window.hand = false;
          window.cameraMoved();
        });
      }
      await p.evaluate((n) => (window.step = n), i + 1);
      await p.waitForSelector("[data-s=" + sq + "] img", { state: "attached" });
      if (i === 0) await p.waitForSelector('#cameraGrade [title="Book"] svg');
      console.log("Detected", sq);
    }
    const current = () => p.evaluate(() => JSON.parse(localStorage.current));
    const after = await current(),
      before = after.rows.at(-1).time;
    assert.equal(after.times.w, before.w + 2000);
    await p.waitForTimeout(1250);
    await p.click("#undo");
    // Opening the dialog applies the last tick. Measure the hold from here.
    const black = await p.innerText("#clockb");
    assert.match(await p.innerText(".restoreStep"), /g3 to g2/);
    await p.waitForTimeout(1250);
    assert(await p.isDisabled("#confirmUndo"));
    assert.equal((await current()).rows.length, 5);
    assert.equal(await p.innerText("#clockb"), black);
    await p.click("#close");
    assert.equal((await current()).rows.length, 5);
    await p.click("#undo");
    await p.evaluate(() => (window.step = 4));
    await p.waitForSelector("#confirmUndo:enabled");
    await p.click("#confirmUndo");
    const restored = await current();
    assert(!restored.paused);
    assert.equal(restored.rows.length, 4);
    assert.deepEqual(restored.times, before);
    assert.equal(await p.locator("[data-s=g2] img").count(), 1);
    assert(
      await p.evaluate(
        () => document.querySelector("#lens video").srcObject.active,
      ),
    );
    await p.waitForTimeout(350);
    await p.evaluate(() => (window.step = 5));
    await p.waitForSelector("[data-s=g3] img", { state: "attached" });
    await p.click("#run");
    await p.click("#undo");
    await p.evaluate(() => (window.step = 4));
    await p.click("#confirmUndo");
    assert((await current()).paused);
    const white = await p.innerText("#clockw");
    await p.waitForTimeout(1200);
    assert.equal(await p.innerText("#clockw"), white);
    console.log(
      "Camera undo checks, cancellation, increment removal, replay and paused undo passed",
    );
  } finally {
    await b.close();
  }
})();
