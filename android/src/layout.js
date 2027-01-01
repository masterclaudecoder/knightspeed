import { point } from "./grid";
import { Chess } from "chess.js";
import { learn, predict, personalize } from "./classifier";
import { ask } from "./crops";
import * as vision from "./vision";

export const labels = (board) =>
  board.flat().map((p) => (p ? p.color + p.type.toUpperCase() : ""));
export const standard = labels(new Chess().board());
export function diagram(board, mismatches = []) {
  return (
    '<div id="setupGrid">' +
    board
      .map(
        (piece, i) =>
          '<div class="square ' +
          ((i + (i >> 3)) % 2 ? "dark " : "") +
          (mismatches.includes(i) ? "unsure" : "") +
          '">' +
          (i % 8 ? "" : "<i>" + (8 - (i >> 3)) + "</i>") +
          (i < 56 ? "" : "<b>" + "abcdefgh"[i % 8] + "</b>") +
          (piece ? '<img src="' + piece + '.png">' : "") +
          "</div>",
      )
      .join("") +
    "</div>"
  );
}
// A learned wood-grain patch can be nearly identical across two frames.
// Check for visible structure relative to the square's own outer corners,
// independently of model outputs and stored templates.
function visibleBase({ gray, map, photo }, i, rgb) {
  const u = (i % 8) + 0.5,
    v = (i >> 3) + 0.5;
  function sample(dx, dy) {
    const [x, y] = point(map, u + dx, v + dy);
    const j = Math.floor(x) + photo.width * Math.floor(y);
    return rgb ? rgb[4 * j] - rgb[4 * j + 2] : gray[j];
  }
  const rim = [-0.395, 0.395]
    .flatMap((x) => [-0.395, 0.395].map((y) => sample(x, y)))
    .sort((a, b) => a - b);
  const floor = (rim[1] + rim[2]) / 2;
  const core = [];
  for (let a = -2; a <= 2; a++)
    for (let b = -2; b <= 2; b++)
      core.push(Math.abs(sample(a * 0.097, b * 0.097) - floor));
  core.sort((a, b) => a - b);
  return rgb ? core[17] >= 18 : core[17] >= 10 || core[21] >= 16;
}
// Training labels come exclusively from the confirmed setup. Validation
// reads a later frame without applying the game's expected-position prior.
export function validateSet({
  modal,
  dialog,
  icons,
  save,
  views,
  details,
  angles = [],
}) {
  const get = (id) => document.getElementById(id);
  function screen(title, body) {
    modal(title, body);
    dialog.scrollTop = 0;
  }
  function commit(useDefault = false) {
    if (save(views, details, useDefault)) dialog.close();
  }
  function verify(scan, live = scan, selected = -1) {
    const photo = scan.shot.photo;
    const rgb = photo
      .getContext("2d")
      .getImageData(0, 0, photo.width, photo.height).data;
    const found = scan.map((p, i) =>
      p.piece && (visibleBase(scan.shot, i) || visibleBase(scan.shot, i, rgb))
        ? p.piece
        : "",
    );
    const wrong = found.flatMap((p, i) => (p === standard[i] ? [] : [i]));
    const perfect = !wrong.length;
    screen(
      64 - wrong.length + " of 64 match",
      (angles.length
        ? '<select id="angle" aria-label="Compare view"><option value="-1">Fresh scan</option>' +
          angles
            .map(
              (_, i) =>
                '<option value="' +
                i +
                '">Training view ' +
                (i + 1) +
                "</option>",
            )
            .join("") +
          "</select>"
        : "") +
        '<div id="cropCheck" hidden></div>' +
        diagram(found, wrong) +
        (selected !== -1
          ? '<p>Check amber squares.</p><button class="primary" id="fresh">Back to fresh scan</button>'
          : perfect
            ? '<p>Board matches?</p><button class="primary" id="confirmSet">Confirm set</button>'
            : '<p>Check amber squares.</p><button class="primary" id="retryLearn">Learn & rescan</button><button class="wide" id="fallback">Default layout</button>') +
        '<button class="wide" id="rescan">Rescan only</button>',
    );
    compare(scan.shot);
    if (angles.length) {
      get("angle").value = selected;
      get("angle").onchange = () => {
        const n = Number(get("angle").value);
        if (n === -1) return verify(live);
        const shot = angles[n],
          { gray, photo, map } = shot,
          refs = views.flat().concat(details);
        const predictions = standard.map((_, i) =>
          personalize(predict(gray, photo.width, photo.height, map, i), refs),
        );
        predictions.shot = shot;
        verify(predictions, live, n);
      };
    }
    get("rescan").onclick = rescan;
    if (selected !== -1) {
      get("fresh").onclick = () => verify(live);
      return;
    }
    // The chosen starting layout supplies labels for the empty ranks.
    // Highlight differences, but never walk the player through 32 blanks.
    const prompts = wrong.filter((i) => standard[i]);
    const inspect = (i) => {
      ask(
        scan.shot,
        i,
        standard[i],
        "abcdefgh"[i % 8] + (8 - (i >> 3)) + "  ",
        (label) => {
          if (label !== standard[i]) {
            screen(
              "Restore starting pieces",
              diagram(standard) +
                '<p>Reset pieces and check corners.</p><button class="primary" id="rescan">Rescan</button>',
            );
            get("rescan").onclick = rescan;
            return;
          }
          const next = prompts[prompts.indexOf(i) + 1];
          if (next == null) get("cropCheck").hidden = true;
          else inspect(next);
        },
        icons,
      );
    };
    if (perfect) {
      get("confirmSet").onclick = () => commit();
      return;
    }
    get("setupGrid")
      .querySelectorAll(".square")
      .forEach((el, i) => (el.onclick = () => inspect(i)));
    if (prompts.length) inspect(prompts[0]);
    get("retryLearn").onclick = () => {
      screen(
        "Default layout",
        diagram(standard) +
          '<p>Was this the scanned layout?</p><button class="primary" id="agree">Learn & rescan</button><button class="wide" id="backVerify">Back</button>',
      );
      get("agree").onclick = () => {
        views = [...views.slice(-5), learn(scan, standard)];
        rescan();
      };
      get("backVerify").onclick = () => verify(scan);
    };
    get("fallback").onclick = () => {
      screen(
        "Default layout",
        diagram(standard) +
          '<p>Default starts a new game. Moves go to History.</p><button class="primary" id="useDefault">Use default layout</button><button class="wide" id="samples">Save samples only</button><button class="wide" id="backVerify">Back</button>',
      );
      get("useDefault").onclick = () => commit(true);
      get("samples").onclick = () => commit();
      get("backVerify").onclick = () => verify(scan);
    };
  }
  function rescan() {
    screen(
      "Checking layout",
      '<canvas id="verifyPreview"></canvas><p id="waiting">Hold the full board in view.</p>',
    );
    const waiting = get("waiting");
    // Wait for a fresh camera frame and stop the observer on cancellation.
    const source = document.querySelector("#lens video"),
      time = source.currentTime;
    let count = 0,
      busy = false;
    function stop() {
      vision.watch(null);
      dialog.removeEventListener("close", stop);
    }
    dialog.addEventListener("close", stop);
    vision.watch(async (buf, overlay, gray, map) => {
      if (!waiting.isConnected || !dialog.open) {
        stop();
        return;
      }
      const preview = get("verifyPreview");
      preview.width = buf.width;
      preview.height = buf.height;
      const ctx = preview.getContext("2d");
      ctx.drawImage(buf, 0, 0);
      ctx.drawImage(overlay, 0, 0);
      if (!map || source.currentTime === time) {
        count = 0;
        return;
      }
      if (busy || ++count < 4) return;
      busy = true;
      waiting.textContent = "Reading squares…";
      const pending = vision.scanPosition(false, views.flat().concat(details));
      const result = await pending;
      busy = false;
      if (!result || !waiting.isConnected || !dialog.open) return;
      stop();
      verify(result);
    });
  }
  rescan();
}

export function orient(n = vision.orientation()) {
  document.querySelectorAll("#setupGrid .square").forEach((el, i) => {
    let x = i % 8,
      y = i >> 3;
    for (let j = 0; j < n; j++) [x, y] = [7 - y, x];
    el.style.order = y * 8 + x;
    el.querySelectorAll("i,b").forEach((label) => label.remove());
    if (!x)
      el.insertAdjacentHTML(
        "beforeend",
        "<i>" + (n % 2 ? "abcdefgh"[i % 8] : 8 - (i >> 3)) + "</i>",
      );
    if (y === 7)
      el.insertAdjacentHTML(
        "beforeend",
        "<b>" + (n % 2 ? 8 - (i >> 3) : "abcdefgh"[i % 8]) + "</b>",
      );
  });
}

// Sample the playing surface in board coordinates for a direct visual comparison.
export function compare(shot, caption = "Detected", angle = 0) {
  if (!shot) return;
  const grid = document.getElementById("setupGrid"),
    wrap = document.createElement("div");
  wrap.className = "comparison";
  wrap.innerHTML =
    "<span>Camera</span><span>" +
    caption +
    '</span><canvas width="320" height="320"></canvas>';
  grid.before(wrap);
  wrap.append(grid);
  const { photo, map } = shot,
    w = photo.width,
    h = photo.height;
  const pixels = new Uint32Array(
    photo.getContext("2d").getImageData(0, 0, w, h).data.buffer,
  );
  const canvas = wrap.querySelector("canvas"),
    ctx = canvas.getContext("2d"),
    im = ctx.createImageData(320, 320),
    out = new Uint32Array(im.data.buffer);
  for (let y = 0; y < 320; y++)
    for (let x = 0; x < 320; x++) {
      const [u, v] = point(map, (x + 0.5) / 40, (y + 0.5) / 40);
      out[y * 320 + x] = pixels[Math.floor(v) * w + Math.floor(u)];
    }
  ctx.putImageData(im, 0, 0);
  canvas.style.transform = "rotate(" + 90 * angle + "deg)";
  orient(angle);
}
