const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { buildSync } = require("esbuild");

(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage();
    await p.route("http://127.0.0.1:3123/mix-test", (r) =>
      r.fulfill({ contentType: "text/html", body: "<button>Start</button>" }),
    );
    await p.goto("http://127.0.0.1:3123/mix-test");
    await p.evaluate(() => {
      window.heard = [];
      window.ready = 0;
      const proto = AudioBufferSourceNode.prototype;
      const { start, connect, stop } = proto;
      const decode = AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData = async function (data) {
        const result = await decode.call(this, data);
        ready++;
        return result;
      };
      proto.connect = function (gain) {
        this.gainNode = gain;
        return connect.call(this, gain);
      };
      proto.start = function (at) {
        this.entry = {
          at,
          len: this.buffer.duration,
          level: this.gainNode.gain.value,
        };
        heard.push(this.entry);
        start.call(this, at);
      };
      proto.stop = function () {
        this.entry.cancelled = true;
        stop.call(this);
      };
    });
    const js = buildSync({
      entryPoints: ["src/sound.js"],
      bundle: true,
      format: "iife",
      target: "chrome100",
      globalName: "mix",
      loader: { ".wav": "binary" },
      write: false,
    });
    await p.addScriptTag({ content: js.outputFiles[0].text });
    await p.click("button");
    await p.waitForFunction(() => ready === 19);
    const play = async (san, grade, lag = 0) =>
      p.evaluate(
        async ([san, grade, lag]) => {
          heard.length = 0;
          const gradeMove = mix.moveSound(san);
          if (lag) await new Promise((resolve) => setTimeout(resolve, lag));
          gradeMove(grade);
          return heard;
        },
        [san, grade, lag],
      );
    const ms = (events) => events.map((e) => Math.round(e.len * 1000));
    for (const [san, name, grade, king, lag] of [
      ["Bb5+", "Forced", 37, 61, 0],
      ["Bb5+", "Tricky", 84, 61, 410],
      ["Qh4#", "Best", 76, 134, 0],
    ]) {
      const events = await play(san, name, lag);
      assert.deepEqual(ms(events), [19, 26, grade, king]);
      assert(events.every((e) => e.level === 1));
      const [start, registration, g, k] = events;
      assert(Math.abs(k.at - g.at - g.len - 0.09) < 0.00001);
      if (!lag) {
        assert(Math.abs(registration.at - start.at - 0.066) < 0.01);
        assert(Math.abs(g.at - registration.at - 0.075) < 0.0001);
      }
    }
    assert(
      await p.evaluate(() => {
        mix.invalidate();
        return heard.at(-1).cancelled;
      }),
    );
    assert.deepEqual(ms(await play("Bb5+", null)), [19, 26, 61]);
    assert.deepEqual(ms(await play("Qh4#", "Best", 1650)), [19, 26, 134]);
    await p.evaluate(() => localStorage.setItem("volume-king", "0"));
    assert.deepEqual(ms(await play("Qh4#", "Best")), [19, 26, 76]);
    console.log(
      "Bounce sequence, gain, timing, cancellation, mute and slow engine fallback passed",
    );
  } finally {
    await b.close();
  }
})();
