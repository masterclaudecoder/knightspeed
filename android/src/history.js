import {
  Archive,
  ArchiveRestore,
  Trash2,
  Ellipsis,
  ChevronRight,
  Plus,
  Clock3,
} from "lucide";
import { enter } from "./motion";

// The foreground tracks the finger, including when a settling row is
// grabbed again. Vertical gestures remain with the native scroll container.
function swipe(row, closeOther) {
  const face = row.querySelector(".gameFace"),
    actions = row.querySelector(".gameActions");
  const options = row.querySelector(".gameOptions");
  let start,
    open = false,
    swallowed = false;
  const width = () => actions.offsetWidth;
  function place(x) {
    face.style.transform = "translate3d(" + x + "px,0,0)";
    actions.style.setProperty(
      "--offset",
      Math.max(0, width() + x) * 0.28 + "px",
    );
  }
  function snap(on) {
    open = on;
    row.classList.remove("dragging");
    options.setAttribute("aria-expanded", String(on));
    actions.inert = !on;
    place(on ? -width() : 0);
    if (on) closeOther(row);
  }
  row.closeRow = () => snap(false);
  snap(false);
  options.onclick = () => snap(!open);
  row.onkeydown = (e) => {
    if (e.key === "Escape") snap(false);
  };
  face.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    closeOther(row);
    swallowed = false;
    const pos = new DOMMatrix(getComputedStyle(face).transform).m41;
    start = {
      x: e.clientX,
      y: e.clientY,
      pos,
      time: e.timeStamp,
      last: e.clientX,
      speed: 0,
      id: e.pointerId,
    };
  };
  face.onpointermove = (e) => {
    if (!start || start.id !== e.pointerId) return;
    const dx = e.clientX - start.x,
      dy = e.clientY - start.y;
    if (!swallowed) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        start = null;
        return;
      }
      swallowed = true;
      face.setPointerCapture(e.pointerId);
      row.classList.add("dragging");
    }
    const dt = Math.max(1, e.timeStamp - start.time);
    start.speed = 0.55 * start.speed + (0.45 * (e.clientX - start.last)) / dt;
    start.time = e.timeStamp;
    start.last = e.clientX;
    const w = width(),
      x = start.pos + dx;
    place(
      x > 0
        ? Math.min(x * 0.12, 9)
        : x < -w
          ? -w - Math.min((-w - x) * 0.14, 12)
          : x,
    );
  };
  face.onpointerup = (e) => {
    if (!start || start.id !== e.pointerId) return;
    if (swallowed) {
      const velocity = e.timeStamp - start.time > 90 ? 0 : start.speed;
      snap(
        start.pos +
          e.clientX -
          start.x +
          Math.max(-55, Math.min(55, velocity * 90)) <
          -width() / 2,
      );
    }
    start = null;
  };
  face.onpointercancel = () => {
    start = null;
    swallowed = false;
    snap(open);
  };
  face.addEventListener(
    "click",
    (e) => {
      if (swallowed || (open && e.target.closest("[data-index]"))) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!swallowed) snap(false);
        swallowed = false;
      }
    },
    true,
  );
}
export function gameList(
  root,
  items,
  current,
  icon,
  read,
  create,
  mutate,
  archived,
) {
  const fresh = items.filter((a) => !a.archived);
  const active = items.length - fresh.length;
  const time = (a) =>
    "<small>" + icon(Clock3, 14) + a.minutes + " + " + a.inc + "</small>";
  const entry = (game, i, title) =>
    '<button data-index="' +
    i +
    '"><span>' +
    title +
    "<small>" +
    game.result +
    "</small></span><span>" +
    time(game) +
    "<small>" +
    game.rows.length +
    " plies</small></span></button>";
  root.innerHTML =
    '<h2>History<button id="plus" aria-label="New game">' +
    icon(Plus) +
    "</button></h2>" +
    '<div class="historyTabs"><button aria-pressed="' +
    !archived +
    '">Recent</button><button aria-pressed="' +
    archived +
    '">' +
    icon(Archive, 16) +
    "Archive (" +
    active +
    ')</button></div><div class="records">' +
    (archived
      ? ""
      : '<div class="record current">' +
        entry(current, 0, "Current game") +
        icon(ChevronRight, 17) +
        "</div>") +
    items
      .map((g, i) =>
        !!g.archived !== archived
          ? ""
          : '<div class="record saved"><div class="gameActions"><button class="store">' +
            icon(archived ? ArchiveRestore : Archive, 19) +
            (archived ? "Restore" : "Archive") +
            '</button><button class="erase">' +
            icon(Trash2, 19) +
            'Delete</button></div><div class="gameFace">' +
            entry(g, i + 1, g.date) +
            '<button aria-expanded="false" class="gameOptions" aria-label="Game options">' +
            icon(Ellipsis, 19) +
            "</button></div></div>",
      )
      .join("") +
    (archived && !active ? "<small>No archived games</small>" : "") +
    "</div>";
  root.querySelector("#plus").onclick = create;
  root.querySelectorAll(".historyTabs button").forEach(
    (el, i) =>
      (el.onclick = () => {
        if (archived === !!i) return;
        mutate("filter", !!i);
        enter(root.querySelector(".records"), i ? 1 : -1);
      }),
  );
  const saved = root.querySelectorAll(".saved");
  function closeOther(row) {
    saved.forEach((node) => {
      if (node !== row) node.closeRow?.();
    });
  }
  for (const row of saved) {
    const game =
      items[Number(row.querySelector("[data-index]").dataset.index) - 1];
    swipe(row, closeOther);
    row.querySelector(".store").onclick = () => mutate("store", game);
    row.querySelector(".erase").onclick = () => mutate("delete", game);
  }
  root
    .querySelectorAll("[data-index]")
    .forEach(
      (b) => (b.onclick = () => read(items[Number(b.dataset.index) - 1])),
    );
}
