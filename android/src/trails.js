// Fixed geometry keeps severity legible even when badges are small.
function repeat(count, step, form) {
  return Array.from({ length: count }, (_, i) =>
    form(12 + (i - (count - 1) / 2) * step),
  ).join("");
}
const stripe = (n) => repeat(n, 6, (x) => "M" + (x - 3) + " 18l6-12");
const diamond = (n) => repeat(n, 7.5, (x) => "M" + x + " 5l3.2 7-3.2 7-3.2-7Z");
const signs = {
  Brilliant: ["#704b84", "M5 11l7-6 7 6M5 19l7-6 7 6"],
  Great: ["#326653", "M5 15l7-6 7 6"],
  Best: ["#277144", stripe(3)],
  Excellent: ["#278343", stripe(2)],
  Good: ["#5c811d", stripe(1)],
  Inaccuracy: ["#ae7000", diamond(1), true],
  Mistake: ["#c65715", diamond(2), true],
  Blunder: ["#c13447", diamond(3), true],
  Miss: ["#a13e66", "M12 3 19 12 12 21 5 12ZM4 20 20 4"],
  Book: ["#806747", "M6 21V4h13l-3 5 3 5H6"],
  Forced: ["#526b81", "M5 20v-6a5 5 0 0 1 5-5h10M15 4l5 5-5 5"],
  Tricky: ["#916344", "M5 20 18 14 6 9l13-5"],
};
export const gradeOrder = Object.keys(signs);
export function trail(grade) {
  const [color, path, filled] = signs[grade];
  return [
    color,
    '<svg viewBox="0 0 24 24" width="18" height="18" style="fill:' +
      (filled ? "#fff" : "none") +
      ";stroke:#fff;stroke-width:" +
      (filled ? 0.35 : 3) +
      ';stroke-linecap:round;stroke-linejoin:round"><path d="' +
      path +
      '"/></svg>',
  ];
}
