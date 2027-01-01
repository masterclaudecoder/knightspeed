// A bounded, local trace of decisions, never camera pixels.
const key = "tracking-log-v1";
export let recording = localStorage.getItem("record-tracking") === "yes";
let entries = [],
  dirty = false,
  previous = "",
  at = 0;
try {
  entries = JSON.parse(localStorage.getItem(key) || "[]");
} catch {}
export function trace(event, data = {}) {
  if (!recording) return;
  entries.push({ time: Date.now(), event, ...data });
  if (entries.length > 1600) entries.splice(0, 100);
  dirty = true;
}
export function frameLog(status, stable, misses, diff, candidate, votes) {
  if (!recording) return;
  const now = performance.now(),
    signature = status + "/" + candidate;
  if (signature === previous && now - at < (status === "Tracking" ? 3000 : 500))
    return;
  previous = signature;
  at = now;
  const cells = diff
    ? Object.fromEntries(
        diff
          .map((n, i) => [i, n])
          .filter(([, n]) => n >= 3)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([i, n]) => ["abcdefgh"[i % 8] + (8 - (i >> 3)), Math.round(n)]),
      )
    : undefined;
  trace("frame", { status, stable, misses, candidate, votes, cells });
}
function flush() {
  if (!dirty) return;
  try {
    localStorage.setItem(key, JSON.stringify(entries));
    dirty = false;
  } catch {
    entries = entries.slice(-400);
  }
}
setInterval(flush, 4000);
document.addEventListener("visibilitychange", flush);
export function logSettings(host, position) {
  const panel = document.createElement("div");
  panel.innerHTML =
    '<label>Record tracking log<input type="checkbox" id="recordLog"></label><small>Moves and square changes only.</small><div class="grid"><button id="exportLog">Save log</button><button id="clearLog">Clear log</button></div>';
  host.append(panel);
  const [toggle, save, clear] = panel.querySelectorAll("input,button");
  toggle.checked = recording;
  toggle.onchange = () => {
    if (!toggle.checked) trace("stop");
    recording = toggle.checked;
    localStorage.setItem("record-tracking", recording ? "yes" : "no");
    if (recording) trace("start", { fen: position() });
    flush();
    refresh();
  };
  function refresh() {
    save.disabled = clear.disabled = !entries.length;
  }
  refresh();
  clear.onclick = () => {
    entries = [];
    dirty = true;
    flush();
    refresh();
  };
  save.onclick = () => {
    flush();
    const data = JSON.stringify({
      app: "Knightspeed",
      version: "4.0.1",
      entries,
    });
    if (window.KnightLogs) return window.KnightLogs.save(data);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([data], { type: "application/json" }),
    );
    link.download = "Knightspeed-" + Date.now() + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
}
