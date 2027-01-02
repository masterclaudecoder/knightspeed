const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const ease = "cubic-bezier(.2,.76,.22,1)";
let active;
export function enter(el, dir = 1, distance = 10) {
  if (!el || reduced.matches) return;
  const old = el.getAnimations().find((a) => a.id === "incoming");
  const start = old
    ? {
        opacity: getComputedStyle(el).opacity,
        translate: getComputedStyle(el).translate,
      }
    : {
        opacity: 0.25,
        translate: "0 " + Math.sign(dir) * Math.min(distance, 10) + "px",
      };
  old?.cancel();
  el.animate([start, { opacity: 1, translate: "0 0" }], {
    id: "incoming",
    duration: 225,
    easing: ease,
  });
}

// Measure after the caller has added its controls. Preserve the native dialog
// lifecycle, including focus restoration and Android back.
export function replacePanel(dialog, height) {
  if (reduced.matches) return;
  dialog
    .getAnimations()
    .filter((a) => a.id === "panel")
    .forEach((a) => a.cancel());
  requestAnimationFrame(() => {
    if (!dialog.open || !dialog.isConnected) return;
    const goal = dialog.offsetHeight;
    if (Math.abs(height - goal) > 1)
      dialog.animate(
        [
          { height: height + "px", overflow: "clip" },
          { height: goal + "px", overflow: "clip" },
        ],
        { duration: 255, easing: ease, id: "panel" },
      );
    enter(dialog, 1, 6);
  });
}

const folds = new WeakMap();
function expand(d, open) {
  const height = d.offsetHeight;
  folds.get(d)?.cancel();
  folds.delete(d);
  d.toggleAttribute("data-closing", !open);
  d.open = true;
  const goal = open
    ? d.offsetHeight
    : d.querySelector("summary").offsetHeight;
  function finish() {
    d.open = open;
    d.removeAttribute("data-closing");
    folds.delete(d);
    const page = d.closest("#preferences");
    if (open && page && d.isConnected) {
      const delta =
        d.getBoundingClientRect().bottom - page.getBoundingClientRect().bottom;
      if (delta > 0 || d.offsetTop < page.scrollTop)
        page.scrollTo({
          top: Math.max(0, d.offsetTop - 4),
          behavior: reduced.matches ? "instant" : "smooth",
        });
    }
  }
  if (reduced.matches || Math.abs(height - goal) < 1) return finish();
  const anim = d.animate([{ height: height + "px" }, { height: goal + "px" }], {
    duration: Math.min(310, 180 + Math.abs(height - goal) * 0.42),
    easing: ease,
    id: "fold",
  });
  folds.set(d, anim);
  anim.onfinish = () => {
    if (folds.get(d) === anim) finish();
  };
}
document.addEventListener("click", (e) => {
  const head = e.target.closest?.("details > summary");
  if (!head || e.defaultPrevented || e.target.closest("button,a,input")) return;
  e.preventDefault();
  const d = head.parentElement;
  const opening = !d.open || d.hasAttribute("data-closing");
  if (opening)
    d.closest("#preferences")
      ?.querySelectorAll("details[open]:not([data-closing])")
      .forEach((other) => {
        if (other !== d) expand(other, false);
      });
  expand(d, opening);
});

export function switchPage(dir, paint) {
  active?.skipTransition();
  if (reduced.matches || !document.startViewTransition) {
    paint();
    enter(document.querySelector("main"), dir);
    return;
  }
  document.documentElement.style.setProperty("--travel", dir * 9 + "px");
  const transition = document.startViewTransition(paint);
  active = transition;
  transition.ready.catch(() => {});
  transition.finished.finally(() => {
    if (active === transition) active = null;
  });
}
