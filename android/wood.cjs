const { chromium } = require("playwright"),
  assert = require("node:assert");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 720, height: 728 } });
    p.setDefaultTimeout(7500);
    p.on("pageerror", console.error);
    await p.goto("http://127.0.0.1:3123");
    await p.click("#seats [data-seat=w]");
    await p.waitForSelector("#position");
    assert.equal(await p.locator("video").isVisible(), false);
    await p.screenshot({ path: "idle.png" });
    await p.click("#position");
    await p.click("#empty");
    for (const [piece, square] of [
      ["wK", "c1"],
      ["wP", "c2"],
      ["bK", "a1"],
    ]) {
      await p.click('#brushes [aria-label="' + piece + '"]');
      await p.click('#setupGrid [aria-label="' + square + '"]');
    }
    await p.click("#apply");
    await p.reload();
    assert.equal(await p.locator("#board img").count(), 3);
    await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 535;
      c.height = 714;
      const x = c.getContext("2d");
      let seed = 762;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const draw = (moved = false, shift = 0, angle = 0) => {
        x.save();
        x.fillStyle = "#79503a";
        x.fillRect(0, 0, 535, 714);
        x.translate(267 + shift, 350);
        x.rotate((angle * Math.PI) / 180);
        x.scale(0.84, 0.84);
        x.translate(-190, -190);
        x.transform(1, -0.01, -0.01, 1, 0, 0);
        x.lineWidth = 3.5;
        x.strokeStyle = "#251915";
        x.fillStyle = "#e7c296";
        x.fillRect(-30, -30, 440, 440);
        x.strokeRect(-30, -30, 440, 440);
        for (let i = 0; i < 8; i++) {
          x.fillStyle = "#2e1a10";
          x.font = "bold 17px serif";
          for (let j of [-12, 398]) {
            x.fillText("HGFEDCBA"[i], i * 47.5 + 17, j + 4);
            x.fillText(i + 1, j - 6, i * 47.5 + 28);
          }
          for (let j = 0; j < 8; j++) {
            x.fillStyle = (i + j) % 2 ? "#a46746" : "#efd09b";
            x.fillRect(i * 47.5, j * 47.5, 47.5, 47.5);
            for (let k = 0; k < 110; k++) {
              x.fillStyle = random() > 0.5 ? "#44221122" : "#ffffff24";
              x.fillRect(
                i * 47.5 + random() * 30,
                j * 47.5 + random() * 47,
                random() * 18,
                random() * 1.5,
              );
            }
          }
        }
        for (let i = 0; i <= 8; i++) {
          x.beginPath();
          x.moveTo(i * 47.5, -30);
          x.lineTo(i * 47.5, 410);
          x.moveTo(-30, i * 47.5);
          x.lineTo(410, i * 47.5);
          x.stroke();
        }
        function piece(px, py, white) {
          const a = px * 47.5 + 23,
            b = py * 47.5 + 23;
          x.fillStyle = "#2d190999";
          x.beginPath();
          x.ellipse(a + 5, b + 3, 19, 17, 0, 0, 7);
          x.fill();
          const f = x.createRadialGradient(a - 3, b - 4, 2, a, b, 16);
          f.addColorStop(0, white ? "#e9bd7a" : "#533023");
          f.addColorStop(1, white ? "#986231" : "#211210");
          x.fillStyle = f;
          x.beginPath();
          x.arc(a, b, 16, 0, 7);
          x.fill();
        }
        if (window.fullSet) {
          for (let x = 0; x < 8; x++)
            for (const y of [0, 1, 6, 7]) piece(x, y, y < 2);
        } else {
          piece(7, 0, false);
          piece(5, 0, true);
          piece(5, moved ? 2 : 1, true);
        }
        for (let i = 0; i < 20; i++)
          piece(
            random() * 10 - 1,
            i % 2 ? 9 + random() * 2 : -2 - random(),
            i % 3,
          );
        x.restore();
      };
      window.draw = draw;
      navigator.mediaDevices.getUserMedia = async () => {
        const stream = c.captureStream(12);
        setInterval(() => x.fillRect(0, 0, 1, 1), 90);
        setTimeout(draw, 50);
        return stream;
      };
    });
    await p.click("#camera");
    await p.waitForSelector('#status:text("Board found")');
    await p.screenshot({ path: "wood.png" });
    await p.click("#scanHub");
    await p.click("#scan");
    await p.waitForSelector("#setupGrid button");
    assert.equal(await p.locator("#setupGrid button").count(), 64);
    await p.click("#empty");
    assert(await p.locator("#setupGrid img").count() > 0);
    await p.click("#empty");
    await p.click("#setupGrid [aria-label=a8]");
    assert.equal(await p.locator("#setupGrid img").count(), 1);
    await p.click("#close");
    assert.equal(await p.locator("[data-s=c2] img").count(), 1);
    await p.click("#scanHub");
    await p.click("#scan");
    await p.click("#trainSet");
    await p.click("#confirmLearn");
    await p.waitForSelector("#retryLearn");
    assert.equal(await p.evaluate(() => localStorage.getItem("set-v1")), null);
    await p.click("#retryLearn");
    assert.equal(await p.locator("#setupGrid img").count(), 32);
    await p.click("#agree");
    await p.waitForSelector("#retryLearn");
    await p.click("#fallback");
    await p.click("#close");
    assert.equal(await p.evaluate(() => localStorage.getItem("set-v1")), null);
    assert.equal(await p.locator("[data-s=c2] img").count(), 1);
    await p.setViewportSize({ width: 360, height: 740 });
    await p.click("#scanHub");
    await p.click("#sweep");
    await p.click("#startSweep");
    await p.click("#close");
    await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => localStorage.getItem("set-v1")), null);
    await p.evaluate(() => {
      window.fullSet = true;
      draw();
    });
    await p.click("#scanHub");
    await p.click("#sweep");
    await p.click("#startSweep");
    for (const angle of [0, 18, 36, 55, 72, 90]) {
      await p.evaluate((a) => draw(false, 0, a), angle);
      await p.waitForTimeout(650);
    }
    await p.waitForSelector("#viewCards");
    const count = await p.locator("#viewCards>div").count();
    console.log("Sweep views", count);
    assert(count >= 3 && count <= 6);
    assert(await p.isDisabled("#saveSweep"));
    await p.click('[aria-label="Keep view 1"]');
    // Drag a corner on an approved view. Any edit requires fresh approval.
    await p.click("#viewCards > div:first-child button:first-child");
    const photo = p.locator("#reviewPhoto canvas");
    const pos = await photo.evaluate((c) => {
      const r = c.getBoundingClientRect(),
        ctx = c.getContext("2d");
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      for (let y = 0; y < c.height; y++)
        for (let x = 0; x < c.width; x++) {
          const k = (y * c.width + x) * 4;
          if (data[k] === 25 && data[k + 1] === 29 && data[k + 2] === 22)
            return [
              r.left + ((x + 25) * r.width) / c.width,
              r.top + ((y + 18) * r.height) / c.height,
            ];
        }
    });
    await p.mouse.move(...pos);
    await p.mouse.down();
    await p.mouse.move(pos[0] + 5, pos[1] + 4, { steps: 4 });
    await p.mouse.up();
    assert(await p.isDisabled("#saveSweep"));
    await p.click('[aria-label="Keep view 1"]');
    await p.click('[aria-label="Reject view 2"]');
    await p.click("#turnView");
    await p.click('[aria-label="Keep view 3"]');
    await p.screenshot({ path: "sweep24.png" });
    await p.setViewportSize({ width: 720, height: 728 });
    await p.click("#saveSweep");
    await p.waitForSelector("#rescan", { timeout: 20000 });
    await p.selectOption("#angle", "0");
    await p.waitForSelector(".comparison canvas");
    await p.selectOption("#angle", "1");
    await p.click("#fresh");
    await p.click("#rescan");
    await p.waitForSelector("#rescan");
    if (await p.locator("#confirmSet").count()) await p.click("#confirmSet");
    else {
      await p.click("#fallback");
      await p.click("#samples");
    }
    const saved = await p.evaluate(() =>
      JSON.parse(localStorage.getItem("set-v1")),
    );
    assert.equal(saved.length, 2);
    assert.equal(saved[0].filter((x) => x.piece).length, 32);
    assert.equal(saved[1][0].piece, "bR");

    await p.click("#settings");
    await p.click("#new");
    assert.match(await p.innerText("dialog"), /Saved set active/);
    await p.click("dialog .primary");
    await p.click("dialog [data-seat=w]");
    await p.waitForSelector('#status:text("Board found")');
    await p.click("#scanHub");
    assert(await p.isChecked("#useSet"));
    await p.uncheck("#useSet");
    await p.check("#useSet");
    await p.click("#scanHub");
    await p.click("#settings");
    await p.getByText("Forget learned set").click();
    await p.click("#close");
    await p.evaluate(() => {
      window.fullSet = false;
      draw();
    });
    await p.waitForTimeout(900);
    await p.waitForSelector('#status:text("Board found")');
    // The coordinate border is upside down, with h1 at top left.

    await p.click("#camera");
    await p.evaluate(() => draw(false, 5));
    await p.waitForTimeout(1000);
    assert.equal(await p.locator(".square.last").count(), 0);
    for (const angle of [90, 180, 210, 270, 30]) {
      await p.evaluate((n) => draw(false, -8, n), angle);
      await p.waitForTimeout(800);
      await p.waitForSelector('#status:text("Tracking")');
      assert.equal(await p.locator(".square.last").count(), 0);
      assert.equal(await p.locator("#line.warn").count(), 0);
    }
    await p.evaluate(
      () =>
        new Promise((resolve) => {
          let angle = 30;
          const interval = setInterval(() => {
            angle += 5;
            draw(false, Math.sin(angle * 0.1) * 11, angle);
            if (angle >= 210) {
              clearInterval(interval);
              resolve();
            }
          }, 70);
        }),
    );
    await p.waitForTimeout(1000);
    await p.waitForSelector('#status:text("Tracking")');
    assert.equal(await p.locator(".square.last").count(), 0);
    assert.equal(await p.locator("#line.warn").count(), 0);
    await p.evaluate(() => draw(true, 7, 210));
    await p.waitForSelector("[data-s=c3] img", { state: "attached" });
    await p.waitForTimeout(500);
    await p.screenshot({ path: "sweep22.png" });
    console.log(
      "Engraved grid, coordinate border, setup, reload, drift and c3 passed",
    );
  } finally {
    await b.close();
  }
})();
