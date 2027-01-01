const { chromium } = require("playwright"),
  assert = require("node:assert");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 720, height: 728 } });
    p.setDefaultTimeout(6500);
    p.on("pageerror", console.error);
    p.on("console", (m) => console.log(m.text()));
    await p.goto("http://127.0.0.1:3123");
    await p.click("#seats [data-seat=w]");
    await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 820;
      const ctx = c.getContext("2d");
      let t = 0;
      window.rank = 6;
      window.shift = 0;
      window.blank = false;
      function draw() {
        t += 0.27;
        ctx.fillStyle = "#414040";
        ctx.fillRect(0, 0, c.width, c.height);
        if (window.blank) return;
        const x = 310 + Math.sin(t) * 13 + shift,
          y = 405 + Math.cos(t) * 11;
        function project(i, j) {
          const u = i - 4,
            v = j - 4,
            z = 1 - v * 0.048;
          return [
            x + (u * 53 - v * (5 + Math.cos(t) * 2)) / z,
            y + (u * (6 + Math.sin(t) * 2) + v * 43) / z,
          ];
        }
        for (let r = 0; r < 8; r++)
          for (let f = 0; f < 8; f++) {
            ctx.fillStyle = (r + f) % 2 ? "#724520" : "#e5bf89";
            ctx.beginPath();
            for (const [a, b] of [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ])
              ctx.lineTo(...project(f + a, r + b));
            ctx.closePath();
            ctx.strokeStyle = ctx.fillStyle;
            ctx.stroke();
            ctx.fill();
            if (
              ((r < 2 || r >= 6) && !(r === 6 && f === 4)) ||
              (r === window.rank && f === 4)
            ) {
              const [a, b] = project(f + 0.5, r + 0.5);
              ctx.beginPath();
              ctx.fillStyle = r < 2 ? "#161413" : "#fafafa";
              ctx.ellipse(
                a,
                b,
                16 / (1 - (r - 3.5) * 0.048),
                12 / (1 - (r - 3.5) * 0.048),
                0.12,
                0,
                Math.PI * 2,
              );
              ctx.fill();
            }
          }
      }
      navigator.mediaDevices.getUserMedia = async () => {
        setInterval(draw, 75);
        return c.captureStream(14);
      };
    });
    await p.click("#camera");

    await p.waitForSelector('#status:text("Board found")');
    await p.click("#camera");

    await p.waitForTimeout(1400);
    const beforeLoss = await p.textContent("#clockb");

    await p.evaluate(() => (window.blank = true));
    await p.waitForSelector('#status:text("Reacquiring")');
    await p.evaluate(() => {
      window.cameraMoved();
      window.shift = 32;
      window.blank = false;
    });
    await p.waitForSelector('#status:text("Tracking")');
    await p.waitForTimeout(1000);
    assert.equal(await p.locator(".square.last").count(), 0);
    assert.equal(
      await p.textContent("#clockb"),
      beforeLoss,
      "Recovery must not switch clocks",
    );
    await p.evaluate(() => (window.rank = 4));
    await p.waitForSelector("[data-s=e4] img", { state: "attached" });
    await p.waitForTimeout(1100);
    assert.notEqual(await p.textContent("#clockb"), "10:00");
    await p.screenshot({ path: "tracking.png" });
    await p.click("nav button:nth-child(2)");
    await p.waitForSelector("[data-s=e4] img", { state: "visible", timeout: 2500 });
    assert.equal(await p.locator("[data-s=e4] img").isVisible(), true);
    await p.click("nav button:nth-child(1)");
    await p.waitForSelector('#status:text("Tracking")');
    console.log("Tilt, wobble, loss, recovery, e4 and live view switch passed");
  } finally {
    await b.close();
  }
})();
