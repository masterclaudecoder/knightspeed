const { chromium } = require("playwright"),
  assert = require("node:assert");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 360, height: 770 } });
    p.setDefaultTimeout(5000);
    p.on("pageerror", console.error);
    await p.goto("http://127.0.0.1:3123");
    await p.click("#seats [data-seat=w]");
    await p.screenshot({ path: "preview22.png" });
    await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 820;
      const x = c.getContext("2d");
      const text = CanvasRenderingContext2D.prototype.fillText;
      window.observed = {};
      CanvasRenderingContext2D.prototype.fillText = function (
        t,
        a,
        b,
        ...args
      ) {
        if (this.canvas.id === "overlay" || this.canvas.matches("#lens canvas"))
          window.observed[t] = [a, b];
        return text.call(this, t, a, b, ...args);
      };
      window.draw = (angle, font, dx = 0, dy = 0, scale = 1) => {
        x.fillStyle = "#484038";
        x.fillRect(0, 0, 640, 820);
        x.save();
        x.translate(320 + dx, 410 + dy);
        x.rotate((angle * Math.PI) / 180);
        x.scale(scale, scale);
        x.fillStyle = "#e1b688";
        x.fillRect(-222, -222, 444, 444);
        x.lineWidth = 3.2;
        x.strokeStyle = "#2b1711";
        x.strokeRect(-222, -222, 444, 444);
        for (let i = 0; i < 8; i++) {
          x.fillStyle = "#281910";
          x.textAlign = "center";
          x.textBaseline = "middle";
          x.font = font;
          for (const y of [-207, 207]) {
            x.fillText("ABCDEFGH"[i], (i - 3.5) * 48, y);
            x.fillText(8 - i, y, (i - 3.5) * 48);
          }
          for (let j = 0; j < 8; j++) {
            x.fillStyle = (i + j) % 2 ? "#b06a4b" : "#f2d3a9";
            x.fillRect((i - 4) * 48, (j - 4) * 48, 48, 48);
          }
        }
        for (let i = -192; i <= 192; i += 48) {
          x.beginPath();
          x.moveTo(i, -222);
          x.lineTo(i, 222);
          x.moveTo(-222, i);
          x.lineTo(222, i);
          x.stroke();
        }
        const m = x.getTransform();
        window.expected = Object.fromEntries(
          [
            ["a8", -1, -1],
            ["h8", 1, -1],
            ["h1", 1, 1],
            ["a1", -1, 1],
          ].map(([t, u, v]) => {
            const pt = m.transformPoint(new DOMPoint(u * 206.88, v * 206.88));
            return [t, [(pt.x * 531) / 640, (pt.y * 680) / 820 + 5]];
          }),
        );
        window.observed = {};
        x.restore();
      };
      navigator.mediaDevices.getUserMedia = async () => {
        const stream = c.captureStream(12);
        setTimeout(() => draw(180, "bold 19px serif"), 50);
        return stream;
      };
    });
    await p.click("#camera");
    await p.waitForSelector('#status:text("Board found")');
    async function check(name) {
      const data = await p.evaluate(() => ({
        expected,
        observed,
        status: document.querySelector("#status").textContent,
      }));
      for (const [t, [x, y]] of Object.entries(data.expected)) {
        const [a, b] = data.observed[t] || [];
        assert(Math.hypot(a - x, b - y) < 12, name + JSON.stringify(data));
      }
      console.log(name, "passed");
    }
    await check("Upside-down labels");
    await p.evaluate(() => draw(180, "bold 19px serif", 175));
    await p.waitForTimeout(750);
    assert.equal(
      await p.locator("#camera").isDisabled(),
      true,
      "Cropped board must not start",
    );
    await p.evaluate(() => draw(180, "bold 19px serif"));
    await p.waitForSelector('#status:text("Board found")');
    await p.click("#camera");
    for (const args of [
      [90, "17px sans-serif", 25, -55],
      [0, "bold 17px monospace", -32, 50],
      [30, "bold 19px serif", 4, 15, 0.9],
      [210, "bold 19px serif", -13, -16, 0.9],
      [180, "bold 19px serif", 36, 54],
      [180, "bold 19px serif", -12, 6],
    ]) {
      await p.evaluate((a) => draw(...a), args);
      await p.waitForTimeout(1000);
      await p.waitForSelector('#status:text("Tracking")');
      await check(args.join(" "));
      assert.equal(await p.locator(".square.last").count(), 0);
    }
  } finally {
    await b.close();
  }
})();
