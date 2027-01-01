// Feed a sequence of numbered JPEG frames to the live tracker on localhost.
// Run from project root, e.g. node training/replay.cjs frames 10 full 1
const fs = require("node:fs"),
  { chromium } = require("playwright"),
  esbuild = require("esbuild");
const [folder, rate = "10", mode = "auto", light = "1", limit = "2000"] =
  process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage();
    p.on("pageerror", console.error);
    // Keep the app's camera logic. Replace only capture, the clock and the engine.
    const code = await esbuild.build({
      entryPoints: ["src/app.js"],
      bundle: true,
      loader: { ".bin": "binary", ".wav": "binary" },
      write: false,
      plugins: [
        {
          name: "replay",
          setup(build) {
            build.onLoad({ filter: /vision\.js$/ }, (args) => ({
              contents: fs
                .readFileSync(args.path, "utf8")
                .replace(
                  "job = setInterval(frame, 45);",
                  "window.stepFrame=frame;",
                )
                .replace(
                  "ui.status(text, ready);",
                  "window.state={text,ready,grid:!!grid&&!misses,stable,turn,diff:frameDiff};ui.status(text, ready);",
                ),
            }));
            build.onLoad({ filter: /engine\.js$/ }, () => ({
              contents:
                'export const analyze=()=>new Promise(()=>{}),tactic=()=>"",stopReview=()=>{},switchEngine=()=>{},edition="Lite";',
            }));
          },
        },
      ],
    });
    await p.route("**/app.js", (route) =>
      route.fulfill({
        body: code.outputFiles[0].text,
        contentType: "application/javascript",
      }),
    );
    await p.addInitScript((mode) => {
      localStorage.trackingMode = mode;
      window.simTime = 100;
      performance.now = () => window.simTime;
    }, mode);
    await p.goto("http://127.0.0.1:3123");
    const read = (i) =>
      "data:image/jpeg;base64," +
      fs.readFileSync(folder + "/" + i + ".jpg").toString("base64");
    await p.evaluate(
      async ({ src, light }) => {
        const c = document.createElement("canvas"),
          x = c.getContext("2d");
        window.draw = async (src) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          if (c.width !== img.width) {
            c.width = img.width;
            c.height = img.height;
          }
          x.filter = "brightness(" + light + ")";
          x.drawImage(img, 0, 0);
        };
        await window.draw(src);
        navigator.mediaDevices.getUserMedia = async () => c.captureStream(30);
        const draw = CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage = function (
          source,
          ...args
        ) {
          return draw.call(
            this,
            source instanceof HTMLVideoElement ? c : source,
            ...args,
          );
        };
        document.getElementById("camera").click();
      },
      { src: read(1), light: Number(light) },
    );
    await p.waitForFunction(() => window.stepFrame);
    const n = Math.min(
      Number(limit),
      fs.readdirSync(folder).filter((f) => /^\d+\.jpg$/.test(f)).length,
    );
    const counts = {};
    let grids = 0,
      ready = 0,
      started = false,
      history = "";
    for (let i = 1; i <= n; i++) {
      const r = await p.evaluate(
        async ({ src, ms, start }) => {
          await window.draw(src);
          simTime += ms;
          stepFrame();
          if (start && state.ready) document.getElementById("camera").click();
          return {
            ...state,
            history: JSON.parse(localStorage.current)
              .rows.map((r) => r.san)
              .join(" "),
            line: document.querySelector("#line").innerText,
          };
        },
        {
          src: read(i),
          ms: 1000 / Number(rate),
          start: !started && Number(rate) >= 8,
        },
      );
      grids += +r.grid;
      ready += +!!r.ready;
      counts[r.text] = (counts[r.text] || 0) + 1;
      if (!started && r.text === "Tracking") {
        started = true;
        console.log("start", i, r.turn);
      }
      if (history !== r.history) {
        history = r.history;
        console.log("move", i, history);
      }
      if (process.env.DEBUG && i % 10 === 0)
        console.log(
          i,
          r.text,
          r.line,
          r.diff
            ?.map((d, j) => [j, Math.round(d)])
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5),
        );
    }
    console.log(folder, n, { grids, ready, counts, history });
  } finally {
    await browser.close();
  }
})();
