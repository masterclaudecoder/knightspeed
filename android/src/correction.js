import { feedbackField } from "./cloud";
import { Chess } from "chess.js";
import { diagram, labels, orient } from "./layout";
import * as vision from "./vision";
const get = (id) => document.getElementById(id);
const pieces = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};
const side = (c) => (c === "w" ? "White" : "Black");
const square = (i) => "abcdefgh"[i % 8] + (8 - (i >> 3));
const describe = (m) =>
  side(m.color) +
  " " +
  pieces[m.piece] +
  " " +
  m.from +
  " to " +
  m.to +
  (m.promotion ? " (" + pieces[m.promotion] + ")" : "");

// A quick reply can leave four endpoints in one camera frame. Only offer
// a pair if the legal sequence is unique and explains every changed square.
export function pairFor(board, cells) {
  if (cells?.length !== 4) return;
  const changed = new Set(cells.map(square));
  const fits = (m) =>
    changed.has(m.from) && changed.has(m.to) && !/[ekqp]/.test(m.flags);
  let pair;
  for (const first of board.moves({ verbose: true }).filter(fits)) {
    const next = new Chess(first.after);
    for (const reply of next.moves({ verbose: true }).filter(fits)) {
      if (new Set([first.from, first.to, reply.from, reply.to]).size !== 4)
        continue;
      if (pair) return;
      pair = [first, reply];
    }
  }
  return pair;
}
export function correction(game, cells, recovery, rotateIcon, commit) {
  const draft = new Chess(game.fen()),
    hint = vision.suggestedMove();
  let angle = vision.orientation(),
    from,
    promotions = [];
  const proposal =
    pairFor(draft, cells) || (hint && !hint.promotion ? [hint] : []);
  if (hint?.promotion && !proposal.length) {
    from = hint.from;
    promotions = draft
      .moves({ verbose: true })
      .filter((m) => m.from === from && m.to === hint.to);
  }
  for (const m of proposal) draft.move(m);
  recovery(
    proposal.length ? "Review move" : "Add move",
    '<div id="manualMove"><div class="row"><strong id="moveSide"></strong><button id="rotateFix" aria-label="Rotate board">' +
      rotateIcon +
      '</button></div><div id="fixBoard"></div><p id="moveHelp"></p><div id="promotions"></div><div id="staged"></div>' +
      feedbackField() +
      '<div class="row"><button id="backFix">Undo</button><button class="primary" id="confirmFix">Save move</button></div></div>',
  );
  if (!get("manualMove")) return;
  function stage(m) {
    draft.move(m);
    from = null;
    promotions = [];
    draw();
  }
  function draw() {
    const moves = draft.moves({ verbose: true }),
      history = draft.history({ verbose: true }),
      last = history.at(-1);
    get("moveSide").textContent = draft.isGameOver()
      ? "Game over"
      : side(draft.turn()) + " to move";
    get("fixBoard").innerHTML = diagram(
      labels(draft.board()),
      history.length ? [] : cells,
    );
    orient(angle);
    const help = get("moveHelp");
    help.textContent = promotions.length
      ? "Choose a promotion"
      : from
        ? "Tap where the " + pieces[draft.get(from).type] + " landed."
        : last
          ? "Save this move or add the reply."
          : "Tap the original square.";
    get("staged").innerHTML = history
      .map(
        (m) =>
          '<div><img width="24" src="' +
          m.color +
          m.piece.toUpperCase() +
          '.png">' +
          describe(m) +
          "</div>",
      )
      .join("");
    get("staged").scrollTop = get("staged").scrollHeight;
    get("confirmFix").disabled = !last || !!from;
    get("backFix").hidden = !last && !from;
    get("backFix").textContent = from ? "Deselect" : "Undo";
    get("confirmFix").textContent =
      history.length > 1 ? "Save moves" : "Save move";
    get("promotions").replaceChildren();
    for (const m of promotions) {
      const b = document.createElement("button");
      b.innerHTML =
        '<img width="34" alt="' +
        pieces[m.promotion] +
        '" src="' +
        m.color +
        m.promotion.toUpperCase() +
        '.png">';
      b.onclick = () => stage(m);
      get("promotions").append(b);
    }
    get("setupGrid")
      .querySelectorAll(".square")
      .forEach((el, i) => {
        const s = square(i),
          possible = moves.filter((m) => m.from === from && m.to === s);
        el.dataset.cell = s;
        el.tabIndex = 0;
        el.setAttribute("role", "button");
        el.setAttribute(
          "aria-label",
          s + " " + (pieces[draft.get(s)?.type] || "empty"),
        );
        if (s === from) el.classList.add("chosen");
        if (!from && last && [last.from, last.to].includes(s))
          el.classList.add("last");
        if (possible.length)
          el.classList.add("target", draft.get(s) ? "capture" : "quiet");
        el.onkeydown = (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            el.click();
          }
        };
        el.onclick = () => {
          if (possible.length === 1) return stage(possible[0]);
          if (possible.length) promotions = possible;
          else if (moves.some((m) => m.from === s)) {
            from = s === from ? null : s;
            promotions = [];
          } else {
            help.textContent = from
              ? "Choose a marked square."
              : "Choose a " + side(draft.turn()) + " piece that can move.";
            return;
          }
          draw();
        };
      });
  }
  get("rotateFix").onclick = () => {
    angle = (angle + 1) % 4;
    draw();
  };
  get("backFix").onclick = () => {
    if (!from) draft.undo();
    from = null;
    promotions = [];
    draw();
  };
  get("confirmFix").onclick = () => {
    if (!commit(draft.history({ verbose: true })))
      get("moveHelp").textContent = "Hold steady and retry.";
  };
  draw();
}
