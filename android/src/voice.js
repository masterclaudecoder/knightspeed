import { Volume2, Square } from "lucide";
const enabled = (channel) =>
  localStorage.getItem("speech." + channel) === "yes";
const names = {
  k: "king",
  q: "queen",
  r: "rook",
  n: "knight",
  b: "bishop",
  p: "pawn",
};
export function spokenMove(m) {
  const side = m.color === "w" ? "White" : "Black";
  if (m.san.startsWith("O-O"))
    return (
      side +
      " castles " +
      (m.san.startsWith("O-O-O") ? "queen" : "king") +
      " side"
    );
  return (
    side +
    " " +
    names[m.piece] +
    " from " +
    m.from +
    (m.captured ? " takes on " : " to ") +
    m.to +
    (m.promotion ? ", promoting to " + names[m.promotion] : "") +
    (m.san.endsWith("#") ? ". Checkmate" : m.san.endsWith("+") ? ". Check" : "")
  );
}
const spell = (s) =>
  s.replace(
    /\b([a-h])([1-8])\b/gi,
    (_, a, n) =>
      ({
        a: "ay",
        b: "bee",
        c: "see",
        d: "dee",
        e: "ee",
        f: "eff",
        g: "gee",
        h: "aitch",
      })[a.toLowerCase()] +
      " " +
      n,
  );
let worker,
  ctx,
  source,
  generation = 0,
  idle,
  preview;
function release() {
  worker?.terminate();
  worker = null;
  clearTimeout(idle);
}
export function stopVoice() {
  ++generation;
  if (source) {
    source.onended = null;
    source.stop();
    source.disconnect();
    source = null;
  }
  if (preview) {
    preview(false);
    preview = null;
  }
  if (worker) {
    worker.postMessage(null);
    clearTimeout(idle);
    idle = setTimeout(release, 60000);
  }
}
function failed() {
  stopVoice();
  release();
  const status = document.getElementById("voiceStatus");
  if (status)
    status.textContent = "Voice unavailable. Update Android System WebView.";
}
function speak(text, channel, watch) {
  if (!text || document.hidden || (!watch && !enabled(channel))) return;
  stopVoice();
  preview = watch;
  watch?.(true);
  const key = generation;
  try {
    ctx ??= new AudioContext();
    ctx.resume().catch(failed);
    if (!worker) {
      worker = new Worker("instructor.js");
      worker.onerror = failed;
      worker.onmessage = ({ data }) => {
        if (data.error) return failed();
        if (data.key !== generation || document.hidden) return;
        const samples = data.samples,
          buffer = ctx.createBuffer(1, samples.length, 22050);
        let peak = 0.05;
        for (const x of samples) peak = Math.max(peak, Math.abs(x));
        const audio = buffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++)
          audio[i] =
            ((samples[i] * 0.84) / peak) *
            Math.min(1, i / 150, (samples.length - i) / 300);
        source = ctx.createBufferSource();
        source.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.value =
          Number(localStorage.getItem("speech.volume") ?? 82) / 100;
        source.connect(gain);
        gain.connect(ctx.destination);
        source.onended = () => {
          gain.disconnect();
          stopVoice();
        };
        source.start();
      };
    }
    clearTimeout(idle);
    worker.postMessage({ text: spell(text).slice(0, 245), key });
  } catch {
    failed();
  }
}
export const sayLesson = (t) => speak(t, "lessons");
export const sayGame = (t) => speak(t, "games");
export function voicePanel(panel, icon) {
  panel.insertAdjacentHTML(
    "beforeend",
    '<div class="teacher"><div><b>Northern English</b><small id="voiceStatus">Offline male voice</small></div><button id="hearVoice"></button></div><label>Lessons<input id="speakLessons" type="checkbox"></label><label>Games<input id="speakGames" type="checkbox"></label><label>Volume<input type="range" min="5" max="100" step="1" id="speechLevel"></label>',
  );
  const button = panel.querySelector("#hearVoice");
  const watch = (on) => {
    button.innerHTML =
      icon(on ? Square : Volume2, 17) + (on ? "Stop" : "Listen");
    button.setAttribute("aria-pressed", on);
  };
  watch(false);
  button.onclick = () => {
    if (preview) return stopVoice();
    speak(
      "Bring your knight to f3. It protects the centre and prepares to castle.",
      null,
      watch,
    );
  };
  for (const key of ["lessons", "games"]) {
    const box = panel.querySelector(
      key === "lessons" ? "#speakLessons" : "#speakGames",
    );
    box.checked = enabled(key);
    box.onchange = () => {
      localStorage.setItem("speech." + key, box.checked ? "yes" : "no");
      stopVoice();
      if (!enabled("lessons") && !enabled("games")) release();
    };
  }
  const level = panel.querySelector("#speechLevel");
  level.value = localStorage.getItem("speech.volume") ?? 82;
  level.oninput = () => localStorage.setItem("speech.volume", level.value);
  panel.ontoggle = () => {
    if (!panel.open) stopVoice();
  };
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopVoice();
    release();
  }
});
