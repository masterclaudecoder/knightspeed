const assert = require("node:assert/strict"),
  { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    for (const mode of ["hardware", "native", "unsupported", "busy"]) {
      const p = await browser.newPage({
        viewport: { width: 393, height: 852 },
      });
      p.setDefaultTimeout(4500);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.addInitScript((mode) => {
        window.stops = 0;
        window.ratio = 1;
        window.activeStreams = [];
        const canvas = document.createElement("canvas");
        canvas.width = 480;
        canvas.height = 640;
        const ctx = canvas.getContext("2d");
        setInterval(() => {
          ctx.fillStyle = "#a67";
          ctx.fillRect(0, 0, 480, 640);
        }, 33);
        if (["native", "busy"].includes(mode)) {
          window.KnightLens = {
            minimum: () => 0.5,
            start: () => (mode === "busy" ? -1 : 90),
            stop() {
              stops++;
            },
          };
          const request = window.fetch;
          window.fetch = (url, ...args) =>
            url === "wide-frame"
              ? new Promise((resolve) =>
                  canvas.toBlob(
                    (blob) => resolve(new Response(blob)),
                    "image/jpeg",
                  ),
                )
              : request(url, ...args);
        }
        navigator.mediaDevices.getUserMedia = async () => {
          const stream = canvas.captureStream(24);
          const t = stream.getVideoTracks()[0];
          activeStreams.push(t);
          t.getCapabilities = () =>
            mode === "hardware" ? { zoom: { min: 0.5, max: 2 } } : {};
          t.getSettings = () => ({ zoom: window.ratio });
          t.applyConstraints = async (c) => {
            window.ratio = c.advanced[0].zoom;
          };
          return stream;
        };
      }, mode);
      await p.goto("http://127.0.0.1:3123");
      await p.click("#seats [data-seat=w]");
      await p.click("#camera");
      await p.click("#zoomLevel");
      if (mode === "unsupported") assert(await p.isHidden("#wideZoom"));
      else {
        await p.click("#wideZoom");
        if (mode === "busy")
          await p.waitForFunction(
            () => document.querySelector("#wideZoom").hidden,
          );
        else {
          assert.equal(await p.textContent("#zoomLevel"), "0.5×");
          if (mode === "hardware") await p.waitForFunction(() => ratio === 0.5);
          else
            await p.waitForFunction(
              () => document.querySelector("#lens video").videoWidth === 640,
            );
          await p.click("#autoZoom");
          await p.waitForFunction(
            () =>
              ratio === 1 &&
              document.querySelector("#lens video").videoWidth === 480,
          );
        }
      }
      await p.click("nav button:nth-child(2)");
      await p.waitForFunction(() =>
        activeStreams.every((t) => t.readyState === "ended"),
      );
      if (mode === "native") assert(await p.evaluate(() => stops > 0));
      assert.deepEqual(errors, []);
      console.log(mode, "lens test passed");
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();
