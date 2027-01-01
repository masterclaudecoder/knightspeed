// Stripe count rises with quality. Diamonds count the severity of a loss.
// Special situations occupy a neutral row at the end of the legend.
const stripes = [
  "M8 19 16 5",
  "M4 19 12 5M12 19 20 5",
  "M2 19 10 5M8 19 16 5M14 19 22 5",
];
const mountain = "M2 19 12 4l10 15Z";
const signs = {
  Brilliant: ["#3161bb", mountain + "M7 12l5-3 5 3M7 18l5-3 5 3"],
  Great: ["#1986ba", mountain + "M7 14l5-3 5 3"],
  Best: ["#149b8a", stripes[2]],
  Excellent: ["#45a462", stripes[1]],
  Good: ["#86ae3c", stripes[0]],
  Inaccuracy: ["#e8b532", "M12 3 19 12 12 21 5 12Z"],
  Mistake: ["#ee8938", "M6.5 4 11 12 6.5 20 2 12ZM17.5 4 22 12 17.5 20 13 12Z"],
  Miss: ["#e66846", "M12 2 21 12 12 22 3 12ZM4 20 20 4"],
  Blunder: [
    "#d94151",
    "M5 6 8 12 5 18 2 12ZM12 6 15 12 12 18 9 12ZM19 6 22 12 19 18 16 12Z",
  ],
  Book: ["#947861", "M6 21V4h13l-3 5 3 5H6"],
  Forced: ["#6d8191", "M5 20v-6a5 5 0 0 1 5-5h10M15 4l5 5-5 5"],
  Tricky: ["#8776a3", "M5 20 18 14 6 9l13-5"],
};
export const gradeOrder = Object.keys(signs);
export function trail(grade) {
  const [color, path] = signs[grade];
  const severe = ["Inaccuracy", "Mistake", "Blunder"].includes(grade);
  const stripe = stripes.includes(path);
  return [
    color,
    '<svg viewBox="0 0 24 24" width="18" height="18" style="fill:' +
      (severe ? "#281e20" : "none") +
      ";stroke:" +
      (severe ? "#281e20" : "#fff") +
      ";stroke-width:" +
      (severe ? 1.5 : stripe ? 3.6 : 2.5) +
      ';stroke-linecap:round;stroke-linejoin:round"><path d="' +
      path +
      '"/></svg>',
  ];
}
