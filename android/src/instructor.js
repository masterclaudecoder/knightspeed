// One dedicated worker. All assets are served by the APK's WebView.
importScripts("ort.wasm.min.js", "piper_phonemize.js");
let ids;
ort.env.wasm.numThreads = 1;
ort.env.wasm.simd = true;
const ready = Promise.all([
  createPiperPhonemize({
    print(line) {
      if (line.startsWith("{")) ids = JSON.parse(line).phoneme_ids;
    },
    locateFile: (n) => n,
  }),
  ort.InferenceSession.create("instructor.onnx", {
    executionProviders: ["wasm"],
    enableCpuMemArena: false,
    enableMemPattern: false,
  }),
]);
async function speak({ text, key }) {
  const [piper, session] = await ready;
  ids = null;
  piper.callMain([
    "-l",
    "en-gb-x-rp",
    "--input",
    JSON.stringify([{ text }]),
    "--espeak_data",
    "/espeak-ng-data",
  ]);
  if (!ids?.length || ids.length > 600) throw Error("Invalid prompt");
  const result = await session.run({
    input: new ort.Tensor("int64", ids, [1, ids.length]),
    input_lengths: new ort.Tensor("int64", [ids.length], [1]),
    scales: new ort.Tensor("float32", [0.5, 1.04, 0.333], [3]),
  });
  const samples = result.output.data;
  self.postMessage({ samples, key }, [samples.buffer]);
}
let running = false,
  next;
self.onmessage = async (e) => {
  next = e.data;
  if (running) return;
  running = true;
  try {
    while (next) {
      const task = next;
      next = null;
      await speak(task);
    }
  } catch (e) {
    self.postMessage({ error: String(e) });
  } finally {
    running = false;
  }
};
