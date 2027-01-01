const { chromium } = require("playwright"),
  assert = require("node:assert");
async function checkFaintPair() {
  const source = require("node:fs").readFileSync(
    require.resolve("./src/evidence.js"),
    "utf8",
  );
  const {
    faintPair,
    captureEvidence,
    occupancyMove,
    surfaceMove,
    settledMove,
  } = await import(
    "data:text/javascript;base64," + Buffer.from(source).toString("base64")
  );
  const { Chess } = require("chess.js");
  // A low contrast pawn leaving wood, a bright destination and incidental changes.
  const start = new Chess(),
    legal = start.moves({ verbose: true }),
    position = start.board().flat();
  const diff = Array(64).fill(0);
  diff[51] = 8;
  diff[43] = 84;
  diff[42] = 16;
  diff[0] = 11;
  const sample = (n) => Array(70).fill(n);
  const oldSquares = position.map((p) =>
      sample(p?.color === "w" ? 110 : p ? 20 : 170),
    ),
    newSquares = oldSquares.slice();
  newSquares[51] = sample(170);
  newSquares[43] = sample(110);
  const occupied = (i) => ({ empty: position[i] ? 0.05 : 0.98 });
  const after = (i) =>
    i === 51 ? { empty: 0.8 } : i === 43 ? { empty: 0.04 } : occupied(i);
  const infer = () => occupancyMove(diff, diff, legal, occupied, after);
  assert.equal(infer()?.lan, "d2d3");
  assert.equal(
    surfaceMove(diff, legal, position, oldSquares, newSquares)?.lan,
    "d2d3",
  );
  assert.equal(settledMove(diff, infer())?.lan, "d2d3");
  assert(!settledMove(diff, infer(), legal[0]));
  assert(!occupancyMove(diff, diff, legal, occupied, occupied));
  diff[21] = 60;
  assert(!infer());
  // Bishop capture with a pawn nudged on e5 and spill onto d6.
  const game = new Chess(
    "r2qk2r/ppp2ppp/2npbn2/4p3/2B1P3/2NPPN2/PPP3PP/R2QK2R w KQkq - 1 9",
  );
  const delta = Array(64).fill(0);
  const old = Array.from(delta, () => Array(70).fill(0)),
    next = structuredClone(old);
  delta[34] = 74;
  delta[20] = 61;
  delta[28] = 51;
  delta[19] = 19;
  old[20][34] = 99;
  next[20][34] = 168;
  old[28][4] = 35;
  next[28][4] = 53;
  const capture = () =>
    captureEvidence(
      delta,
      game.moves({ verbose: true }),
      game.board().flat(),
      old,
      next,
    );
  assert.equal(capture().move.san, "Bxe6");
  assert(capture().safe);
  next[28][4] = 130;
  assert(!capture().safe);
  next[28][4] = 53;
  delta[48] = 33;
  assert(!capture().safe);
  delta[34] = 0;
  assert(!capture());
  // Strong e4 with a shadow on the h-file, then a hand covering a8/b8.
  for (const sample of [...old, ...next]) sample.texture = Array(20).fill(0);
  delta.fill(0);
  delta[52] = 61;
  delta[36] = 71;
  delta[39] = 15;
  delta[47] = 14;
  delta[46] = 12;
  old[52].texture[4] = 126;
  next[52].texture[4] = 209;
  old[36].texture[4] = 217;
  next[36].texture[4] = 150;
  const g = new Chess();
  const check = () =>
    captureEvidence(
      delta,
      g.moves({ verbose: true }),
      g.board().flat(),
      old,
      next,
    );
  assert(check().safe);
  for (const m of "e4 e5 Nf3 Nf6 Nc3 Nc6 Bc4 d6 d3".split(" ")) g.move(m);
  delta.fill(0);
  delta[0] = 138;
  delta[1] = 60;
  delta[11] = 24;
  assert(!check().safe);
  assert(!settledMove(delta, null, null, check()?.move));
  delta.fill(0);
  delta[2] = 184;
  delta[38] = 187;
  delta[11] = 24;
  old[2].texture[4] = 33;
  next[2].texture[4] = 219;
  old[38].texture[4] = 228;
  next[38].texture[4] = 49;
  assert(check().safe);
  const moves = () => new Chess().moves({ verbose: true });
  const d = Array(64).fill(0);
  d[52] = 6;
  assert(!faintPair(d, d, moves));
  d[36] = 4;
  d[0] = 4.2;
  assert.equal(faintPair(d, d, moves).lan, "e2e4");
  d[44] = 4;
  assert(!faintPair(d, d, moves));
  d[44] = 0;
  d[0] = 12;
  assert(!faintPair(d, d, moves));
  console.log(
    "Faint move, unrelated shadow, ambiguity, single endpoint and contradictory change passed",
  );
}

(async () => {
  await checkFaintPair();
  const { undoInstructions } = await import(
    "data:text/javascript;base64," +
      require("node:fs").readFileSync("./src/undo.js").toString("base64")
  );
  for (const [fen, san, steps] of [
    ["r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", "O-O", ["g1 to e1", "f1 to h1"]],
    ["r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1", "O-O-O", ["c8 to e8", "d8 to a8"]],
    ["4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1", "exd6", ["d6 to e5", "pawn on d5"]],
    [
      "1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1",
      "axb8=Q+",
      ["Remove queen from b8", "pawn on a7", "rook on b8"],
    ],
  ]) {
    const text = undoInstructions(
      new (require("chess.js").Chess)(fen).move(san),
    );
    for (const step of steps) assert(text.includes(step), text);
  }
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 393, height: 852 } });
    p.setDefaultTimeout(5000);
    p.on("pageerror", console.error);
    await p.goto("http://127.0.0.1:3123");
    await p.click("#seats [data-seat=w]");
    const game = new (require("chess.js").Chess)();
    await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = c.height = 800;
      const ctx = c.getContext("2d");
      window.draw = (board) => {
        ctx.fillStyle = "#444";
        ctx.fillRect(0, 0, 800, 800);
        board.forEach((v, i) => {
          const r = i >> 3,
            f = i % 8,
            x = 85 + 90 * f,
            y = 85 + 90 * r,
            dark = (r + f) % 2;
          ctx.fillStyle = dark ? "#704320" : "#ecc495";
          ctx.fillRect(x - 45, y - 45, 90, 90);
          if (!v) return;
          ctx.fillStyle = v === "w" ? "#fafafa" : "#161616";
          if (f === 7 && r < 3 && r > 0)
            ctx.fillStyle = dark ? "#764926" : "#e6be8f";
          ctx.beginPath();
          ctx.arc(x, y, 30, 0, 7);
          ctx.fill();
        });
      };
      navigator.mediaDevices.getUserMedia = async () => {
        const stream = c.captureStream(30);
        setInterval(() => ctx.fillRect(0, 0, 3, 3), 34);
        return stream;
      };
      window.feedback = [];
      new MutationObserver(() =>
        feedback.push(document.querySelector("#status").textContent),
      ).observe(document.querySelector("#status"), { childList: true });
    });
    const draw = () =>
      p.evaluate(
        (board) => draw(board),
        game
          .board()
          .flat()
          .map((x) => x?.color),
      );
    await draw();
    await p.click("#settings");
    assert(!(await p.isChecked("#recordLog")));
    await p.click("#diagnostics summary");
    await p.check("#recordLog");
    await p.click("#close");
    await p.click("#camera");
    await p.waitForSelector('#status:text("Board found")');
    await p.click("#camera");
    const times = [];
    for (const san of "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 d4 exd4 Qxd4 Qxd4 Nxd4 Nf6 Nc3 h6".split(
      " ",
    )) {
      const m = game.move(san);
      const t = Date.now();
      await draw();
      await p.waitForFunction(
        (lan) =>
          JSON.parse(localStorage.current || "{}").rows?.at(-1)?.lan === lan,
        m.lan,
      );
      times.push(Date.now() - t);
      console.log(m.lan, times.at(-1));
      if (san === "Bxc6") {
        await p.click("#undo");
        assert.match(await p.innerText("dialog"), /Restore knight on c6/);
        game.undo();
        await draw();
        await p.click("#confirmUndo");
        assert.equal(
          await p.locator("[data-s=c6] img").getAttribute("alt"),
          "bn",
        );
        game.move(san);
        await draw();
        await p.waitForFunction(
          () => JSON.parse(localStorage.current).rows.at(-1)?.san === "Bxc6",
        );
      }
      if (san === "e4") {
        await p.waitForSelector("#cameraGrade svg");
        assert(
          await p.evaluate(
            () =>
              document
                .querySelector("#board")
                .style.getPropertyValue("--move") ===
              document
                .querySelector("#cameraGrade .mark")
                .style.getPropertyValue("--grade"),
          ),
        );
        const badge = await p.evaluate(() => {
          const marker = document.querySelector("#cameraGrade");
          return [
            parseFloat(marker.style.left),
            parseFloat(marker.style.top),
            marker.getBoundingClientRect().width,
            feedback,
          ];
        });
        assert(
          Math.abs(badge[0] - 55.625) < 1 && Math.abs(badge[1] - 66.875) < 1,
        );
        assert(Math.abs(badge[2] - 18) < 1);
        assert(
          badge[3].includes("e4 recorded") &&
            !badge[3].includes("Check position"),
        );
      }
    }
    await p.waitForTimeout(380);
    await p.click("#missed");
    const held = await p.innerText("#clockw");
    await p.waitForTimeout(1200);
    assert.equal(await p.innerText("#clockw"), held);
    game.move("h3");
    await draw();
    await p.waitForTimeout(400);
    await p.click("[data-cell=h2]");
    await p.click("[data-cell=h3]");
    assert.match(await p.innerText("#staged"), /White pawn h2 to h3/);
    await p.click("#confirmFix");
    await p.waitForSelector("[data-s=h3] img", { state: "attached" });
    game.move("a5");
    await draw();
    await p.waitForSelector("[data-s=a5] img", { state: "attached" });
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.current).rows.length),
      18,
    );
    await p.click("#settings");
    await p.click("#close");
    game.move("a3");
    game.move("g6");
    await draw();
    await p.waitForFunction(
      () => JSON.parse(localStorage.current).rows.length === 20,
    );
    assert.deepEqual(
      await p.evaluate(() =>
        JSON.parse(localStorage.current)
          .rows.slice(-2)
          .map((m) => m.san),
      ),
      ["a3", "g6"],
    );
    await p.click("#settings");
    await p.selectOption("#trackMode", "review");
    await p.click("#close");
    game.move("g4");
    await draw();
    await p.waitForSelector("#missed.primary");
    assert.equal(await p.locator("[data-s=g4] img").count(), 0);
    await p.click("#missed");
    assert.match(await p.innerText("#staged"), /White pawn g2 to g4/);
    await p.click("#rotateFix");
    game.move("b6");
    await draw();
    await p.click("[data-cell=b7]");
    await p.click("[data-cell=b6]");
    await p.click("#backFix");
    assert.equal(await p.innerText("#moveSide"), "Black to move");
    await p.click("[data-cell=b7]");
    await p.click("[data-cell=b6]");
    await p.waitForTimeout(300);
    await p.click("#confirmFix");
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.current).rows.length),
      22,
    );
    await p.click("#settings");
    await p.click("#diagnostics summary");
    await p.uncheck("#recordLog");
    await p.evaluate(
      () =>
        (window.KnightLogs = {
          save(text) {
            window.saved = JSON.parse(text);
          },
        }),
    );
    await p.click("#exportLog");
    const log = await p.evaluate(() => window.saved.entries);
    assert(log.some((e) => e.event === "move" && e.san === "e4"));
    assert(log.some((e) => e.cells?.e4));
    assert(log.some((e) => e.event === "undo"));
    await p.click("#clearLog");
    assert(await p.isDisabled("#exportLog"));
    console.log(
      "Recovered in camera, median simulated delay",
      times.sort((a, b) => a - b)[8],
    );
  } finally {
    await b.close();
  }
})();
