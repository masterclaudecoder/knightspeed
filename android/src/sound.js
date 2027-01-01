import tile0 from "./sounds/tile0.wav";
import tile1 from "./sounds/tile1.wav";
import tile2 from "./sounds/tile2.wav";
import clock from "./sounds/clock.wav";
import Brilliant from "./sounds/Brilliant.wav";
import Great from "./sounds/Great.wav";
import Best from "./sounds/Best.wav";
import Excellent from "./sounds/Excellent.wav";
import Good from "./sounds/Good.wav";
import Inaccuracy from "./sounds/Inaccuracy.wav";
import Mistake from "./sounds/Mistake.wav";
import Miss from "./sounds/Miss.wav";
import Blunder from "./sounds/Blunder.wav";
import Book from "./sounds/Book.wav";
import Forced from "./sounds/Forced.wav";
import Tricky from "./sounds/Tricky.wav";
import checking from "./sounds/checking.wav";
import check from "./sounds/Check.wav";
import mate from "./sounds/Checkmate.wav";
const clips = {
  check,
  mate,
  checking,
  tile0,
  tile1,
  tile2,
  clock,
  Brilliant,
  Great,
  Best,
  Excellent,
  Good,
  Inaccuracy,
  Mistake,
  Miss,
  Blunder,
  Book,
  Forced,
  Tricky,
};
const choices = {
  tile: "Buttons",
  checking: "Processing",
  clock: "Move registered",
  move: "Move grades",
  king: "Check and checkmate",
};
function volume(key) {
  const saved = localStorage.getItem("volume-" + key);
  if (saved != null) return Number(saved);
  if (localStorage.getItem("sound-" + key) === "off") return 0;
  return { tile: 55, checking: 35, clock: 75, move: 60, king: 75 }[key];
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
    ) {
      tile();
      pulse("button");
    }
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
  pendingCheck = false;
}
document.addEventListener("visibilitychange", invalidate);
function pulse(kind) {
  if (!document.hidden && localStorage.getItem("haptics") !== "off")
    window.KnightCloud?.haptic?.(kind);
}
let lastCheck = -Infinity,
  pendingCheck = false;
export function checkingSound() {
  const now = performance.now();
  if (pendingCheck && now - lastCheck < 1000) return;
  lastCheck = now;
  pendingCheck = true;
  cue("checking", "checking");
}
// Chess.js marks the actual legal move. Repaints and engine replies never trigger it.
function kingCue(san) {
  return san.endsWith("#") ? "mate" : san.endsWith("+") ? "check" : null;
}
export function lessonCue(san) {
  const name = kingCue(san);
  if (name) cue("king", name);
}
export function moveSound(san) {
  const token = ++sequence,
    time = performance.now();
  pulse("move");
  if (!pendingCheck || time - lastCheck >= 1000) checkingSound();
  pendingCheck = false;
  const wait = Math.max(0, 90 - (time - lastCheck));
  cue("clock", "clock", wait / 1000);
  const alert = kingCue(san);
  const alertDelay = wait + 102;
  if (alert)
    setTimeout(() => {
      if (sequence === token) cue("king", alert);
    }, alertDelay);
  return (grade) => {
    // Let mate conclude the game. With alerts muted, keep normal grade audio.
    const audible = alert && volume("king") > 0;
    if (audible && alert === "mate") return;
    const elapsed = performance.now() - time;
    const name = clips[grade] ? grade : "Good";
    setTimeout(
      () => {
        if (sequence === token) cue("move", name);
      },
      Math.max(0, (audible ? alertDelay + 245 : wait + 150) - elapsed),
    );
  };
}
export function soundPanel(host, icon) {
  const box = document.createElement("details");
  box.id = "sounds";
  box.innerHTML =
    "<summary>" +
    icon +
    'Sound & touch</summary><label class="vibration">Haptics<input id="haptics" type="checkbox"></label>';
  const enabled = box.querySelector("#haptics");
  enabled.checked = localStorage.getItem("haptics") !== "off";
  enabled.onchange = () => {
    localStorage.setItem("haptics", enabled.checked ? "on" : "off");
    pulse("move");
  };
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
      else cue(key, key === "king" ? "check" : key === "move" ? "Good" : key);
    };
    box.append(field);
    if (key === "king") {
      const previews = document.createElement("div");
      previews.className = "kingPreviews";
      for (const [name, title] of [
        ["check", "Check"],
        ["mate", "Checkmate"],
      ]) {
        const b = document.createElement("button");
        b.type = "button";
        b.innerHTML = icon + title;
        b.ariaLabel = "Preview " + title.toLowerCase() + " sound";
        b.onclick = () => {
          unlock();
          cue("king", name);
        };
        b.disabled = !volume(key);
        input.addEventListener(
          "input",
          () => (b.disabled = Number(input.value) === 0),
        );
        previews.append(b);
      }
      box.append(previews);
    }
  }
  host.before(box);
}

export const previewGrade = (grade) => {
  unlock();
  cue("move", grade);
};
