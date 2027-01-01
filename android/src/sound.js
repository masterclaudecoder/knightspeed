import tile0 from "./sounds/tile0.wav";
import tile1 from "./sounds/tile1.wav";
import tile2 from "./sounds/tile2.wav";
import clock from "./sounds/clock.wav";
import best from "./sounds/best.wav";
import good from "./sounds/good.wav";
import error from "./sounds/error.wav";

const clips = { tile0, tile1, tile2, clock, best, good, error };
const choices = {
  tile: "Buttons",
  clock: "Clock switch",
  move: "Move grades",
};
function volume(key) {
  const saved = localStorage.getItem("volume-" + key);
  if (saved != null) return Number(saved);
  return key === "tile" && localStorage.getItem("sound-tile") !== "off"
    ? 85
    : 0;
}
let context,
  previous = 0,
  sequence = 0;
const buffers = {};
function prepare() {
  if (!window.AudioContext) return;
  if (!context || context.state === "closed") {
    context = new AudioContext({ latencyHint: "interactive" });
    for (const [name, bytes] of Object.entries(clips))
      context
        .decodeAudioData(bytes.slice().buffer)
        .then((sample) => (buffers[name] = sample))
        .catch(() => {});
  }
}
prepare();
function unlock() {
  prepare();
  if (context && context.state !== "running") context.resume().catch(() => {});
}
document.addEventListener("pointerdown", unlock, {
  capture: true,
  passive: true,
});
document.addEventListener("keydown", unlock, true);
document.addEventListener("pointerup", unlock, true);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) unlock();
});
// A completed native click excludes touches cancelled by panning.
document.addEventListener(
  "click",
  (e) => {
    const button = e.target.closest("button:enabled");
    if (
      e.isTrusted &&
      button?.matches(".primary,.wide,#scanMenu button,#toolMenu button") &&
      button.offsetWidth >= 105
    )
      tile();
  },
  true,
);
function cue(key, name, delay = 0) {
  if (
    !volume(key) ||
    !buffers[name] ||
    document.hidden ||
    context.state === "closed"
  )
    return;
  const source = context.createBufferSource();
  source.buffer = buffers[name];
  const gain = context.createGain();
  gain.gain.value = volume(key) / 100;
  source.connect(gain);
  gain.connect(context.destination);
  source.start(context.currentTime + delay);
}
function tile() {
  previous = (previous + 1 + Math.floor(Math.random() * 2)) % 3;
  cue("tile", "tile" + previous);
}
export function invalidate() {
  sequence++;
}
document.addEventListener("visibilitychange", invalidate);
export function moveSound(switched) {
  const token = ++sequence,
    time = performance.now();
  if (switched) cue("clock", "clock", 0.025);
  return (grade) => {
    const elapsed = performance.now() - time;
    if (elapsed > 3500) return;
    const name = /^(Blunder|Miss|Mistake|Inaccuracy)$/.test(grade)
      ? "error"
      : /^(Great|Brilliant|Best)$/.test(grade)
        ? "best"
        : "good";
    setTimeout(
      () => {
        if (sequence === token) cue("move", name);
      },
      Math.max(0, 145 - elapsed),
    );
  };
}
export function soundPanel(host, icon) {
  const box = document.createElement("details");
  box.id = "sounds";
  box.innerHTML = "<summary>" + icon + "Sounds</summary>";
  for (const [key, label] of Object.entries(choices)) {
    const field = document.createElement("label");
    field.innerHTML =
      label +
      '<input type="range" min="0" max="100" step="5" id="sound-' +
      key +
      '"><output></output>';
    const input = field.querySelector("input"),
      out = field.lastElementChild;
    input.value = volume(key);
    function paint() {
      out.value = input.value === "0" ? "Off" : input.value + "%";
    }
    paint();
    input.oninput = () => {
      localStorage.setItem("volume-" + key, input.value);
      paint();
    };
    input.onchange = () => {
      if (!volume(key)) return;
      unlock();
      if (key === "tile") tile();
      else cue(key, key === "move" ? "good" : "clock");
    };
    box.append(field);
  }
  host.before(box);
}
