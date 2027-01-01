import { point, quad, rotate, distance, fromCorners } from "./grid";
import { learn, predict } from "./classifier";

const limit = 6;
// Use the measured shape of the playing surface, ignoring translations.
function pose(map) {
  const corners = quad(map);
  const lengths = corners.map((p, i) => distance(p, corners[(i + 1) % 4]));
  const size = lengths.reduce((a, b) => a + b) / 4;
  const [a, b] = corners;
  return {
    size,
    vector: [
      (b[0] - a[0]) / lengths[0],
      (b[1] - a[1]) / lengths[0],
      ...lengths.map((x) => (2 * x) / size),
      Math.log(size) * 0.65,
    ],
  };
}
function sharpness(gray, w, map) {
  let sum = 0;
  for (let r = 1; r < 8; r++)
    for (let c = 1; c < 8; c++) {
      const [x, y] = point(map, c, r);
      let peak = 0;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const i = (Math.round(y) + dy) * w + Math.round(x) + dx;
          peak = Math.max(
            peak,
            Math.abs(gray[i] - gray[i + 1]) + Math.abs(gray[i] - gray[i + w]),
          );
        }
      sum += peak;
    }
  return sum / 49;
}
function remember(views, buf, gray, map) {
  const { width: w, height: h } = buf;
  if (
    !map ||
    quad(map).some(([x, y]) => x < 2 || y < 2 || x >= w - 2 || y >= h - 2)
  )
    return;
  const { size, vector } = pose(map);
  if (size < 150) return;
  const score = sharpness(gray, w, map);
  if (score < 24) return;
  const diff = views.map((v) =>
    Math.hypot(...v.vector.map((n, i) => n - vector[i])),
  );
  const nearest = Math.min(...diff);
  let index = nearest < 0.22 ? diff.indexOf(nearest) : views.length;
  if (views[index]?.score >= score) return;
  // Continue sampling through the end of the sweep. Make room for a
  // new angle by removing the less sharp of the two closest views.
  if (index === limit) {
    let closest = nearest;
    for (let i = 1; i < limit; i++)
      for (let j = 0; j < i; j++) {
        const gap = Math.hypot(
          ...views[i].vector.map((n, k) => n - views[j].vector[k]),
        );
        if (gap < closest) {
          closest = gap;
          index = views[i].score < views[j].score ? i : j;
        }
      }
    if (index === limit) return;
  }
  const photo = document.createElement("canvas");
  photo.width = w;
  photo.height = h;
  photo.getContext("2d").drawImage(buf, 0, 0);
  views[index] = { vector, score, photo, gray, map, decision: null };
}
function preview(canvas, view) {
  const { photo, map } = view;
  const points = quad(map);
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const x = Math.min(...xs),
    y = Math.min(...ys);
  // Keep the crop stationary while a corner is being dragged.
  if (!view.crop) {
    const side = Math.max(Math.max(...xs) - x, Math.max(...ys) - y) * 1.35;
    view.crop = {
      side,
      left: (x + Math.max(...xs) - side) / 2,
      top: (y + Math.max(...ys) - side) / 2,
    };
  }
  const { side, left, top } = view.crop;
  canvas.width = canvas.height = 600;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(photo, left, top, side, side, 0, 0, 600, 600);
  const xy = ([u, v]) => [((u - left) * 600) / side, ((v - top) * 600) / side];
  ctx.strokeStyle = "#ffffff55";
  for (let i = 1; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(...xy(point(map, i, 0)));
    ctx.lineTo(...xy(point(map, i, 8)));
    ctx.moveTo(...xy(point(map, 0, i)));
    ctx.lineTo(...xy(point(map, 8, i)));
    ctx.stroke();
  }
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#adf067";
  ctx.beginPath();
  points.forEach((p) => ctx.lineTo(...xy(p)));
  ctx.closePath();
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = "800 27px Nunito";
  points.forEach((p, i) => {
    const [x, y] = xy(p);
    ctx.fillStyle = "#191d16";
    ctx.fillRect(x - 25, y - 18, 50, 36);
    ctx.fillStyle = "white";
    ctx.fillText(["a8", "h8", "h1", "a1"][i], x, y + 9);
  });
}

// A dialog owns the entire sweep. Dropping it discards all unsaved frames.
export function setupSweep({ modal, dialog, watch, save, labels, icons }) {
  const get = (id) => document.getElementById(id);
  let cleanup;
  function stop() {
    cleanup?.();
    cleanup = null;
    watch(null);
  }
  dialog.addEventListener("close", () => {
    if (!dialog.open && get("sweepBody")) {
      stop();
      dialog.replaceChildren();
    }
  });
  function screen(title, html) {
    modal(title, '<div id="sweepBody">' + html + "</div>");
    dialog.scrollTop = 0;
  }
  function start() {
    screen(
      "Learn set",
      '<p>All 32 pieces in starting position?</p><button class="primary" id="startSweep">Start 7s scan</button>',
    );
    get("startSweep").onclick = capture;
  }
  function capture() {
    stop();
    screen(
      "Move slowly",
      '<div id="liveSweep"><video muted autoplay playsinline></video><canvas></canvas></div><progress id="sweepProgress" max="7000"></progress><div class="sweepRow"><span id="sweepCount">Finding board</span><button id="finishSweep" disabled>Review</button></div>',
    );
    const views = [],
      live = get("liveSweep").querySelector("canvas"),
      begin = performance.now();
    const stream = get("liveSweep").querySelector("video");
    stream.srcObject = get("lens").querySelector("video").srcObject;
    let last = 0;
    watch((buf, overlay, gray, map) => {
      if (!dialog.open) return;
      live.width = overlay.width;
      live.height = overlay.height;
      live.getContext("2d").drawImage(overlay, 0, 0);
      const now = performance.now();
      if (now - last > 140) {
        remember(views, buf, gray, map);
        last = now;
        get("sweepCount").textContent = map
          ? views.length
            ? views.length + " of " + limit + " views"
            : "Hold steady"
          : "Finding board";
        get("finishSweep").disabled = !views.length;
      }
    });
    function finish() {
      stop();
      if (!views.length) {
        screen(
          "No clear views",
          '<p>Show all four corners or align manually.</p><button id="retrySweep" class="primary">Try again</button>',
        );
        get("retrySweep").onclick = capture;
      } else review(views);
    }
    get("finishSweep").onclick = finish;
    const timer = setInterval(() => {
      if (!dialog.open || !get("liveSweep")) return stop();
      const elapsed = performance.now() - begin;
      get("sweepProgress").value = elapsed;
      if (elapsed >= 7000) finish();
    }, 80);
    cleanup = () => {
      clearInterval(timer);
      stream.srcObject = null;
    };
  }
  function review(views) {
    screen(
      "Review views",
      '<div id="reviewPhoto"><canvas></canvas><button id="turnView" aria-label="Rotate labels">' +
        icons.rotate +
        '</button></div><div id="viewProgress"><small>Drag corners to align</small><span id="saveHint" role="status"></span></div><div id="viewCards"></div><div class="sweepRow"><button id="redoSweep">Retake</button><button class="primary" id="saveSweep">Save set</button></div>',
    );
    const cards = get("viewCards"),
      saveButton = get("saveSweep");
    let current = 0;
    function update() {
      preview(get("reviewPhoto").firstChild, views[current]);
      const count = views.filter((v) => v.decision).length;
      const checked = views.filter((v) => v.decision !== null).length;
      get("saveHint").textContent =
        checked + " of " + views.length + " reviewed";
      saveButton.disabled = !count;
      saveButton.textContent = count
        ? "Verify " + count + (count === 1 ? " view" : " views")
        : "Keep a view";
      views.forEach((v, i) => {
        const row = cards.children[i];
        row.classList.toggle("chosen", i === current);
        if (i === current) {
          const top =
            row.getBoundingClientRect().top - cards.getBoundingClientRect().top;
          if (top < 0) cards.scrollTop += top;
          else if (top + row.offsetHeight > cards.clientHeight)
            cards.scrollTop += top + row.offsetHeight - cards.clientHeight;
        }
        row.children[0].setAttribute("aria-pressed", i === current);
        row.children[1].setAttribute("aria-pressed", v.decision === true);
        row.children[2].setAttribute("aria-pressed", v.decision === false);
      });
    }
    views.forEach((v, i) => {
      const row = document.createElement("div");
      row.innerHTML =
        "<button><canvas></canvas>View " +
        (i + 1) +
        '</button><button aria-label="Keep view ' +
        (i + 1) +
        '">' +
        icons.check +
        '</button><button aria-label="Reject view ' +
        (i + 1) +
        '">' +
        icons.x +
        "</button>";
      cards.append(row);
      preview(row.querySelector("canvas"), v);
      row.children[0].onclick = () => {
        current = i;
        update();
      };
      for (const k of [1, 2])
        row.children[k].onclick = () => {
          v.decision = k === 1;
          const next = views.findIndex((v) => v.decision === null);
          current = next < 0 ? i : next;
          update();
        };
    });
    const photo = get("reviewPhoto").firstChild;
    let drag;
    function position(e) {
      const { left, top, side } = views[current].crop;
      const rect = photo.getBoundingClientRect();
      return [
        left + ((e.clientX - rect.x) * side) / rect.width,
        top + ((e.clientY - rect.y) * side) / rect.height,
      ];
    }
    photo.onpointerdown = (e) => {
      const v = views[current],
        start = position(e),
        corners = quad(v.map);
      const distances = corners.map((p) => distance(start, p));
      const nearest = Math.min(...distances);
      if (nearest > v.crop.side * 0.105) return;
      photo.setPointerCapture(e.pointerId);
      drag = {
        start,
        corners,
        index: distances.indexOf(nearest),
        pointer: e.pointerId,
        v,
      };
    };
    photo.onpointermove = (e) => {
      if (!drag || drag.pointer !== e.pointerId || drag.v !== views[current])
        return;
      const { start, corners, index, v } = drag;
      const target = position(e);
      const points = corners.slice();
      points[index] = target.map((n, k) =>
        Math.max(
          1,
          Math.min(
            (k ? v.photo.height : v.photo.width) - 2,
            corners[index][k] + n - start[k],
          ),
        ),
      );
      if (
        points.some(([x, y], i) => {
          const [a, b] = points[(i + 1) % 4],
            [c, d] = points[(i + 2) % 4];
          return (
            (a - x) * (d - b) - (b - y) * (c - x) < v.crop.side ** 2 * 0.09
          );
        })
      )
        return;
      const map = fromCorners(points);
      if (!map) return;
      v.map = map;
      v.decision = null;
      update();
    };
    photo.onlostpointercapture = () => {
      if (drag)
        preview(
          cards.children[views.indexOf(drag.v)].querySelector("canvas"),
          drag.v,
        );
      drag = null;
    };
    get("turnView").onclick = () => {
      const v = views[current];
      v.map = rotate(v.map, 1);
      v.decision = null;
      preview(cards.children[current].querySelector("canvas"), v);
      update();
    };
    get("redoSweep").onclick = capture;
    saveButton.onclick = () => train(views.filter((v) => v.decision));
    update();
  }
  async function train(views) {
    screen(
      "Learning set",
      '<progress id="learnProgress"></progress><small id="learnStatus"></small>',
    );
    const progress = get("learnProgress");
    progress.max = views.length * 64;
    const profiles = [];
    for (const { photo, gray, map } of views) {
      const scan = [];
      for (let i = 0; i < 64; i++) {
        if (i % 4 === 0) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
          if (!dialog.open || !progress.isConnected) return;
          progress.value = profiles.length * 64 + i;
          get("learnStatus").textContent =
            "View " + (profiles.length + 1) + " of " + views.length;
        }
        scan.push(predict(gray, photo.width, photo.height, map, i));
      }
      profiles.push(learn(scan, labels));
    }
    save(profiles, views);
  }
  return start;
}
