const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let active;
export function enter(el, dir = 1, distance = 14) {
  if (!el || reduced.matches) return;
  el.getAnimations()
    .filter((a) => a.id === "incoming")
    .forEach((a) => a.cancel());
  el.animate(
    [
      { opacity: 0.42, transform: "translateX(" + dir * distance + "px)" },
      { opacity: 1, transform: "translateX(0)" },
    ],
    { id: "incoming", duration: 192, easing: "cubic-bezier(.19,.8,.25,1)" },
  );
}
export function switchPage(dir, paint) {
  active?.skipTransition();
  if (reduced.matches || !document.startViewTransition) {
    paint();
    enter(document.querySelector("main"), dir);
    return;
  }
  document.documentElement.style.setProperty("--travel", dir * 30 + "px");
  const transition = document.startViewTransition(paint);
  active = transition;
  transition.ready.catch(() => {});
  transition.finished.finally(() => {
    if (active === transition) active = null;
  });
}
