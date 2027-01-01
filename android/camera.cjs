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
    await p.addInitScript(() => {
      window.sent = [];
      window.KnightCloud = {
        paired: () => true,
        post(id, a, d) {
          sent.push(JSON.parse(d));
          setTimeout(() => window.ksReply(id, ""), 20);
        },
      };
      localStorage.shareReports = "yes";
      localStorage.shareBoardClip = "yes";
      localStorage.shareUIClip = "yes";
    });
    await p.goto("http://127.0.0.1:3123");
    await p.click("#seats [data-seat=w]");
    await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = c.height = 800;
      const ctx = c.getContext("2d");
      window.draw = (square) => {
        ctx.fillStyle = "#444";
        ctx.fillRect(0, 0, 800, 800);
        for (let r = 0; r < 8; r++)
          for (let f = 0; f < 8; f++) {
            ctx.fillStyle = (r + f) % 2 ? "#704320" : "#ecc495";
            ctx.fillRect(40 + 90 * f, 40 + 90 * r, 90, 90);
            if (
              ((r < 2 || r >= 6) && !(r === 6 && f === 4)) ||
              (r === square && f === 4)
            ) {
              ctx.beginPath();
              const shade =
                (r < 2 ? 10 : 242) +
                (r < 2 ? 1 : -1) *
                  (r === 0 || r === 7
                    ? [14, 27, 42, 55, 68, 42, 27, 14][f]
                    : 0);
              ctx.fillStyle = "rgb(" + [shade, shade, shade].join(",") + ")";
              ctx.arc(85 + 90 * f, 85 + 90 * r, 31, 0, 7);
              ctx.fill();
              ctx.fillStyle = r < 2 ? "#444" : "#bbb";
              ctx.font = "bold 38px sans-serif";
              ctx.fillText(
                r === 0 || r === 7 ? "RNBQKBNR"[f] : "P",
                70 + 90 * f,
                98 + 90 * r,
              );
            }
          }
      };
      window.reflection = () => {
        ctx.fillStyle = "#262626";
        ctx.beginPath();
        ctx.arc(85, 175, 31, 0, Math.PI * 2);
        ctx.fill();
      };
      draw(6);
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        window.requestedRate = constraints.video.frameRate.ideal;
        const stream = c.captureStream(60);
        const track = stream.getVideoTracks()[0];
        track.getCapabilities = () => ({ torch: true });
        track.getSettings = () => ({ torch: !!window.lit });
        track.applyConstraints = async ({ advanced }) => {
          window.lit = advanced[0].torch;
        };
        window.animation = setInterval(() => {
          ctx.fillStyle = Date.now() % 2 ? "red" : "blue";
          ctx.fillRect(0, 0, 8, 8);
        }, 16);
        setTimeout(() => draw(6), 100);
        return stream;
      };
    });
    await p.click("#camera");
    await p.waitForSelector('#status:text("Board found")');
    const stats = await p.evaluate(async () => {
      const v = document.querySelector("#lens video"),
        overlay = document.querySelector("#lens canvas");
      const before = v.getVideoPlaybackQuality().totalVideoFrames;
      await new Promise((resolve) => setTimeout(resolve, 1200));
      clearInterval(window.animation);
      return [
        window.requestedRate,
        getComputedStyle(v).opacity,
        overlay.getContext("2d").getImageData(5, 5, 1, 1).data[3],
        v.getVideoPlaybackQuality().totalVideoFrames - before,
      ];
    });
    assert.deepEqual(stats.slice(0, 3), [60, "1", 0]);
    console.log("Simulated camera frames over 1.2 seconds", stats[3]);
    await p.click("#settings");
    await p.click("#lighting summary");
    assert(await p.isChecked("#lowLight"));
    await p.click("#lamp");
    await p.waitForSelector('#lamp[aria-pressed="true"]');
    assert(await p.evaluate(() => window.lit));
    await p.click("#lamp");
    assert(!(await p.evaluate(() => window.lit)));
    await p.click("#close");
    await p.waitForSelector('#status:text("Board found")');
    await p.click("#scanHub");
    await p.click("#scan");
    await p.click("#trainSet");
    await p.click("#confirmLearn");
    await p.waitForSelector("#waiting");
    await p.evaluate(() => setTimeout(() => draw(6), 120));
    await p.waitForSelector("#rescan");
    console.log("verification", await p.innerText("dialog h2"));
    let views = 1;
    while ((await p.locator("#retryLearn").count()) && views < 4) {
      await p.click("#retryLearn");
      await p.click("#agree");
      await p.waitForSelector("#waiting");
      await p.evaluate(() => setTimeout(() => draw(6), 120));
      await p.waitForSelector("#rescan");
      views++;
      console.log("verification", await p.innerText("dialog h2"));
    }
    await p.click("#confirmSet");
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage["set-v1"]).length),
      views,
    );
    await p.waitForSelector('#status:text("Board found")');
    await p.click("#cameraTools");
    await p.click("#manual");
    await p.waitForSelector('#status:text("Tap a8")');
    assert.equal(await p.locator("#lens video").isVisible(), false);
    const r = await p.locator("#lens canvas").boundingBox();
    for (const [x, y] of [
      [0.05, 0.05],
      [0.95, 0.05],
      [0.95, 0.95],
      [0.05, 0.95],
    ])
      await p.mouse.click(r.x + x * r.width, r.y + y * r.height);
    await p.waitForSelector('#status:text("Board found")');
    await p.click("#camera");
    await p.evaluate(() => reflection());
    await p.waitForTimeout(1000);
    assert.equal(await p.textContent("#status"), "Tracking");
    assert.equal(await p.locator(".square.last").count(), 0);
    await p.evaluate(() => draw(3));
    await p.waitForSelector("#line.warn");
    assert.match(await p.innerText("#line"), /e2 to e5 is illegal/);
    await p.waitForSelector('#status[data-illegal="true"]');
    assert.equal(await p.textContent("#status"), "Illegal move");
    assert.equal(await p.textContent("#missed"), "Add move");
    assert(await p.isHidden("#missed"));
    await p.click("#line");
    assert.equal(await p.inputValue("#reportReason"), "");
    await p.selectOption("#reportReason", { label: "Wrong squares" });
    await p.click("#recoverMove");
    assert.equal(await p.inputValue("#reportReason"), "Wrong squares");
    await p.click("#close");
    assert.equal(
      await p.evaluate(() => sent.filter((x) => x.kind === "compare").length),
      0,
    );
    await p.click("#line");
    await p.selectOption("#reportReason", { label: "Wrong squares" });
    assert.equal(await p.locator("#setupGrid .unsure").count(), 2);
    assert.match(await p.innerText("#syncHelp"), /cannot play e2 to e5/);
    await p.evaluate(() => draw(6));
    await p.waitForTimeout(700);
    await p.click("#confirmSync");
    const report = await p.evaluate(async () => {
      const data = sent.filter((x) => x.kind === "compare").at(-1);
      const img = new Image();
      img.src = "data:image/jpeg;base64," + data.photo;
      await img.decode();
      return [
        data.reason,
        data.media,
        data.boardConsent,
        data.uiConsent,
        img.width,
        img.height,
        data.photo.length < 415000,
      ];
    });
    assert.deepEqual(report, [
      "Wrong squares",
      "both",
      true,
      true,
      1152,
      768,
      true,
    ]);
    await p.waitForSelector('#status:text("Tracking")');
    assert.equal(await p.locator(".square.last").count(), 0);
    assert.equal(await p.textContent("#clockw"), "10:00");
    await p.click("#settings");
    await p.click("#lighting summary");
    await p.selectOption("#trackMode", "full");
    await p.click("#lamp");
    await p.click("#close");
    await p.waitForSelector('#status:text("Adjusting light")');
    await p.waitForSelector('#status:text("Tracking")');
    assert.equal(await p.locator(".square.last").count(), 0);
    await p.evaluate(() => {
      window.cues = [];
      const orig = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        cues.push(Math.round(this.buffer.duration * 1000));
        return orig.apply(this, args);
      };
      draw(4);
    });
    await p.waitForSelector("[data-s=e4] img", { state: "attached" });
    await p.waitForTimeout(1200);
    assert.notEqual(await p.textContent("#clockb"), "10:00");
    assert.deepEqual(await p.evaluate(() => cues.slice(0, 2)), [38, 66]);
    async function held() {
      const before = await p.textContent("#clockb");
      await p.waitForTimeout(1200);
      assert.equal(await p.textContent("#clockb"), before);
    }
    await p.click("#settings");
    await held();
    await p.click("#close");
    await p.click("#line");
    await p.waitForSelector("dialog[open]");
    await held();
    await p.click("#close");
    for (const n of [3, 4, 2]) {
      await p.click("nav button:nth-child(" + n + ")");
      await p.waitForSelector("nav button.active:nth-child(" + n + ")");
      await held();
    }
    await p.click("nav button:first-child");
    await p.waitForSelector("#finder.stream");
    const resume = await p.textContent("#clockb");
    await p.waitForTimeout(1200);
    assert.notEqual(await p.textContent("#clockb"), resume);
    await p.click("#run");
    await p.click("#settings");
    await p.click("#close");
    await held();
    await p.click("#settings");
    await p.click("#endGame");
    await p.click("#stay");
    assert.equal(await p.locator("#finder.stream").count(), 1);
    await p.click("#settings");
    await p.click("#endGame");
    await p.click("#finish");
    await p.waitForSelector("#review");
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.archives)[0].rows[0].lan),
      "e2e4",
    );
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.current).rows.length),
      0,
    );
    console.log(
      "Background holds, manual pause, feedback and explicit finish passed",
    );
    console.log(
      "Camera calibration, illegal move rejection, e4 and clock switch passed",
    );
  } finally {
    await b.close();
  }
})();
