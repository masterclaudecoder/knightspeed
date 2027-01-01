// One set of paths for Android, the camera screen and the wordmark.
export const mark = [
  [
    "#99cf59",
    "M5 41l2-5h32l2 5z M9 33q2-9 12-15L10 22l-5-5L16 8l-1-6q21 4 22 31H24q8-11-3-19q6 10-6 19z",
  ],
  ["#242320", "M14 12l6-2-3 4z"],
  ["#99cf59", "M37 0q1 7 8 8q-7 1-8 8q-1-7-8-8q7-1 8-8z"],
];
export const paths = mark
  .map(([color, d]) => `<path fill="${color}" d="${d}"/>`)
  .join("");
export const logo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 46 46" width="42" height="42" aria-hidden="true">${paths}</svg>`;
