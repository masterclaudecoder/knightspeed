import { zoomSession } from "./lenses";
import { Camera, CameraOff, Grid2X2, RotateCw, Scan, Check, X } from "lucide";
import {
  anchor,
  diagonal,
  distance,
  fromCorners,
  locate,
  quad,
  rotate,
  startingTurn,
  trackGrid,
} from "./grid";
import { readLabels } from "./labels";
import { differences, identify, sample } from "./vision";

const corners = ["a8", "h8", "h1", "a1"];
const names = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};
const stop = (stream) => stream?.getTracks().forEach((t) => t.stop());
const inside = ([x, y], w, h) => x >= 0 && y >= 0 && x < w && y < h;

// A lesson owns its reference frame, legal moves and camera lifetime. It never
// updates the live match, clocks, training set or correction log.
export function physicalLesson(host, icon, releaseCamera) {
  let active, button, task;
  const find = (s) => host.querySelector(s);
  function close() {
    if (!active) return false;
    const run = active;
    active = null;
    run.dispose();
    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-label", "Play on a real board");
    button.innerHTML = icon(Camera, 20);
    return true;
  }
  function update(board, play, busy, finished) {
    task = { board, play, busy, finished };
    if (!button || !host.contains(button)) {
      close();
      button = find(".physicalToggle") || document.createElement("button");
      button.className = "physicalToggle";
      button.setAttribute("aria-label", "Play on a real board");
      button.setAttribute("aria-pressed", "false");
      button.innerHTML = icon(Camera, 20);
      button.onclick = () => {
        if (!close()) start();
      };
      find(".courseHead").append(button);
    }
    button.hidden = !!finished;
    if (finished) close();
    else active?.update();
  }
  async function start() {
    const run = (active = { dispose, update: sync });
    const space = find(".lessonSpace"),
      turn = find(".studyTurn");
    const bar = document.createElement("div");
    const preview = document.createElement("div");
    const video = document.createElement("video");
    const canvas = document.createElement("canvas");
    const frame = document.createElement("canvas");
    const ctx = frame.getContext("2d", { willReadFrequently: true });
    const pen = canvas.getContext("2d");
    let stream,
      timer,
      grid,
      map,
      manual,
      taps,
      rotation,
      current,
      previous,
      stable = 0;
    let base,
      fen,
      legal,
      pending,
      mirror,
      undo,
      candidate = "",
      repeats = 0,
      frameNo = 0;
    const action = (attr, label, glyph, text = "") =>
      "<button data-" +
      attr +
      ' aria-label="' +
      label +
      '">' +
      icon(glyph, 18) +
      text +
      "</button>";
    bar.className = "physicalBar studyTurn";
    bar.innerHTML =
      '<span role="status">Opening camera</span>' +
      action("diagram", "Switch camera and diagram", Grid2X2) +
      action("manual-corners", "Mark board corners", Scan) +
      action("rotate-grid", "Rotate board coordinates", RotateCw) +
      action("use-board", "Start with this position", Check, "Start") +
      action("resync", "Set up position again", Scan, "Setup");
    const el = (key) => bar.querySelector("[data-" + key + "]");
    const label = bar.firstElementChild;
    const say = (s) => {
      if (label.textContent !== s) label.textContent = s;
    };
    turn.before(bar);
    button.innerHTML = icon(CameraOff, 20);
    button.setAttribute("aria-pressed", "true");
    button.setAttribute("aria-label", "Stop lesson camera");
    video.muted = true;
    video.playsInline = true;
    preview.className = "physicalPreview";
    const lensButton = document.createElement("button");
    lensButton.className = "lessonLens";
    lensButton.hidden = true;
    let zoom,
      minimum = 1,
      switching = false,
      wide = false;
    lensButton.onclick = () => {
      if (!switching && !base) zoom.set(wide ? 1 : minimum);
    };
    preview.append(video, canvas, lensButton);
    space.append(preview);
    function showCamera(visible) {
      preview.hidden = !visible;
      el("diagram").innerHTML = icon(visible ? Grid2X2 : Camera, 18);
      el("diagram").setAttribute(
        "aria-label",
        visible ? "Show lesson position" : "Show camera",
      );
    }
    function setup() {
      lensButton.hidden = minimum >= 1;
      base = fen = mirror = pending = undo = taps = previous = null;
      stable = repeats = 0;
      el("resync").hidden = true;
      el("manual-corners").hidden =
        el("rotate-grid").hidden =
        el("use-board").hidden =
          false;
      el("use-board").disabled = true;
      el("manual-corners").innerHTML = icon(Scan, 18);
      showCamera(true);
    }
    setup();
    el("resync").onclick = setup;
    el("diagram").onclick = () => {
      showCamera(preview.hidden);
      if (!base && preview.hidden) say("Set up this position");
    };
    el("rotate-grid").onclick = () => {
      rotation = ((rotation || 0) + 1) % 4;
      previous = null;
      showCamera(true);
    };
    el("manual-corners").onclick = () => {
      taps = taps ? null : [];
      manual = grid = map = previous = rotation = null;
      el("manual-corners").innerHTML = icon(taps ? X : Scan, 18);
      el("rotate-grid").hidden = !!taps;
      el("use-board").disabled = true;
      showCamera(true);
    };
    canvas.onclick = (e) => {
      if (!taps || !canvas.width) return;
      const r = canvas.getBoundingClientRect();
      const scale = Math.min(r.width / canvas.width, r.height / canvas.height);
      const p = [
        (e.clientX - r.left - r.width / 2) / scale + canvas.width / 2,
        (e.clientY - r.top - r.height / 2) / scale + canvas.height / 2,
      ];
      if (!inside(p, canvas.width, canvas.height)) return;
      if (taps.some((q) => distance(q, p) < 20)) return;
      taps.push(p);
      if (taps.length < 4) return;
      const valid = taps.every(([x, y], i) => {
        const [u, v] = taps[(i + 1) % 4],
          [a, b] = taps[(i + 2) % 4];
        return (u - x) * (b - y) - (v - y) * (a - x) > 400;
      });
      const fitted = valid && fromCorners(taps);
      if (!fitted) {
        taps = [];
        return;
      }
      manual = grid = fitted;
      rotation = 0;
      taps = null;
      el("manual-corners").innerHTML = icon(Scan, 18);
      el("rotate-grid").hidden = false;
    };
    el("use-board").onclick = () => {
      if (!current || !map || !stable || task.busy) return;
      lensButton.hidden = true;
      commit(current, task.board.fen());
      el("manual-corners").hidden =
        el("rotate-grid").hidden =
        el("use-board").hidden =
          true;
      el("resync").hidden = false;
      showCamera(false);
    };
    function commit(samples, position) {
      base = samples;
      fen = position;
      pending = mirror = undo = null;
      legal = task.board.moves({ verbose: true });
      repeats = 0;
    }
    function sync() {
      if (!base) return;
      if (task.busy) showCamera(false);
      const target = task.board.fen();
      if (pending) {
        if (
          target === pending.move.after ||
          legal.some(
            (m) =>
              m.from === pending.move.from &&
              m.to === pending.move.to &&
              m.after === target,
          )
        ) {
          commit(pending.samples, target);
        } else if (!task.busy) {
          undo = pending.move;
          pending = null;
        } else return;
      }
      if (target === fen) {
        mirror = null;
        return;
      }
      mirror = legal.find((m) => m.after === target);
      if (!mirror) setup();
    }
    function process(samples) {
      if (!base) {
        el("use-board").disabled = !!task.busy || stable < 2;
        say(preview.hidden ? "Set up this position" : "Check a1 and h8");
        return;
      }
      if (task.busy || pending) {
        say("Checking move");
        return;
      }
      const diff = differences(base, samples);
      const changed = diff.filter((v) => v > 12).length;
      if (undo) {
        if (!changed && stable >= 2) undo = null;
        else {
          say(
            undo.captured || undo.piece === "k"
              ? "Restore the diagram"
              : "Return " + names[undo.piece] + " to " + undo.from,
          );
          return;
        }
      }
      const m = identify(diff, legal);
      const key = m?.lan || "";
      if (!stable || !key || key !== candidate) repeats = 0;
      candidate = key;
      if (mirror)
        say(
          "Move " +
            names[mirror.piece] +
            " " +
            mirror.from +
            " to " +
            mirror.to,
        );
      else if (changed && stable > 5 && !m) say("Match the diagram");
      else say((task.board.turn() === "w" ? "White" : "Black") + " to play");
      if (!m || !stable || ++repeats < 2) return;
      repeats = 0;
      if (mirror) {
        if (m.from === mirror.from && m.to === mirror.to)
          commit(samples, mirror.after);
        else undo = m;
      } else {
        pending = { move: m, samples };
        task.play(m.from, m.to);
        if (run === active) sync();
      }
    }
    function draw(points) {
      pen.clearRect(0, 0, canvas.width, canvas.height);
      if (!points.length) return;
      pen.strokeStyle = "#bce579";
      pen.lineWidth = 2;
      pen.beginPath();
      for (const [x, y] of points) pen.lineTo(x, y);
      if (points.length === 4) pen.closePath();
      pen.stroke();
      pen.font = "bold 14px sans-serif";
      points.forEach(([x, y], i) => {
        x = Math.max(15, Math.min(x, canvas.width - 15));
        y = Math.max(12, Math.min(y, canvas.height - 12));
        pen.fillStyle = "#24231f";
        pen.fillRect(x - 14, y - 11, 28, 22);
        pen.fillStyle = "white";
        pen.fillText(corners[i], x - 9, y + 5);
      });
    }
    function scan() {
      if (
        switching ||
        video.readyState < 2 ||
        !video.videoWidth ||
        document.querySelector("dialog[open]")
      )
        return;
      const scale = 512 / Math.max(video.videoWidth, video.videoHeight);
      const w = Math.round(scale * video.videoWidth),
        h = Math.round(scale * video.videoHeight);
      if (frame.width !== w || frame.height !== h) {
        canvas.width = frame.width = w;
        canvas.height = frame.height = h;
        grid = manual = null;
      }
      if (taps) {
        draw(taps);
        say(
          preview.hidden
            ? "Set up this position"
            : "Tap corner " + corners[taps.length],
        );
        return;
      }
      ctx.drawImage(video, 0, 0, w, h);
      const pixels = ctx.getImageData(0, 0, w, h).data;
      const gray = new Uint8Array(w * h);
      for (let i = 0, j = 0; i < gray.length; i++, j += 4)
        gray[i] = (pixels[j] + 2 * pixels[j + 1] + pixels[j + 2]) >> 2;
      const local = grid && trackGrid(grid, gray, w, h);
      const raw = !local && !manual && locate(gray, w, h, grid, true);
      const lock =
        local ||
        (raw && trackGrid(raw, gray, w, h)) ||
        anchor(raw, gray, w, h) ||
        (!manual && ++frameNo % 4 === 0 && diagonal(gray, w, h));
      map = null;
      if (lock?.grid || manual) {
        grid = lock?.grid || manual;
        if (rotation == null) {
          const orientation = readLabels(gray, w, h, grid)?.turn;
          rotation =
            orientation ??
            (task.board.history().length === 0 &&
            task.board.fen().startsWith("rnbqkbnr/pppppppp/")
              ? startingTurn(grid, gray, w, lock.light)
              : null) ??
            0;
        }
        map = rotate(grid, rotation);
        if (map && !quad(map).every((p) => inside(p, w, h))) map = null;
      }
      draw(map ? quad(map) : []);
      if (!map) {
        previous = null;
        repeats = stable = 0;
        el("use-board").disabled = true;
        say(
          preview.hidden
            ? base
              ? "Check camera view"
              : "Set up this position"
            : "Fit all four corners",
        );
        return;
      }
      current = sample(map, pixels, w);
      stable =
        previous && differences(previous, current).every((d) => d < 13)
          ? stable + 1
          : 0;
      previous = current;
      process(current);
    }
    function tick() {
      if (active !== run) return;
      if (!button.isConnected || document.hidden) {
        close();
        return;
      }
      try {
        scan();
      } catch (error) {
        console.warn("Lesson camera paused", error);
        unavailable();
        return;
      }
      if (active === run) timer = setTimeout(tick, map ? 95 : 210);
    }
    function hide() {
      if (document.hidden && active === run) close();
    }
    function unavailable() {
      if (active !== run) return;
      clearTimeout(timer);
      zoom?.close();
      stop(stream);
      video.srcObject = null;
      preview.remove();
      say("Camera unavailable. Tap the board to play.");
      bar.replaceChildren(label);
      run.update = () => {};
    }
    function dispose() {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
      zoom?.close();
      stop(stream);
      video.srcObject = null;
      bar.remove();
      preview.remove();
    }
    document.addEventListener("visibilitychange", hide);
    try {
      releaseCamera?.();
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      if (active !== run) {
        stop(stream);
        return;
      }
      stream.getVideoTracks()[0].onended = () => {
        if (active === run) close();
      };
      video.srcObject = stream;
      await video.play();
      if (active !== run) return;
      zoom = zoomSession(stream, {
        lost: unavailable,
        wait(on) {
          switching = on;
          if (on) {
            say("Switching lens");
            el("use-board").disabled = true;
          } else {
            grid = manual = map = previous = current = null;
            setup();
          }
        },
        range(min) {
          minimum = min;
          lensButton.hidden = min >= 1;
          lensButton.textContent = min + "×";
          lensButton.ariaLabel = "Use wide lens";
        },
        crop(value) {
          wide = value < 1;
          lensButton.textContent = wide ? "1×" : minimum + "×";
          lensButton.ariaLabel = wide ? "Use standard lens" : "Use wide lens";
        },
        async swap(next) {
          stream = next;
          stream.getVideoTracks()[0].onended = unavailable;
          video.srcObject = stream;
          await video.play();
        },
      });
      tick();
    } catch {
      unavailable();
    }
  }
  return { update, close };
}
