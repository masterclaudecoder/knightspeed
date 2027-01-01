const { chromium } = require("playwright");
const { Chess } = require("chess.js");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const p = await b.newPage();
  await p.goto("http://127.0.0.1:3123");
  const board = new Chess();
  const fens = "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O"
    .split(" ")
    .map((m) => board.move(m).after);
  console.log(
    await p.evaluate(async (fens) => {
      const out = [];
      for (const fast of [false, true]) {
        const w = new Worker("stockfish-19-lite-single.js");
        async function run(fen, d, n) {
          return new Promise((resolve) => {
            w.onmessage = ({ data }) => {
              if (data.startsWith("bestmove")) resolve(data.split(" ")[1]);
            };
            w.postMessage("setoption name MultiPV value " + n);
            w.postMessage("position fen " + fen);
            w.postMessage("go depth " + d);
          });
        }
        w.postMessage("uci");
        await run(fens[0], 5, 2);
        const t = performance.now();
        const moves = [];
        for (const fen of fens) {
          if (fast) await run(fen, 7, 2);
          moves.push(await run(fen, 10, fast ? 1 : 2));
        }
        out.push({ ms: performance.now() - t, moves });
        w.terminate();
      }
      return out;
    }, fens),
  );
  await b.close();
})();
