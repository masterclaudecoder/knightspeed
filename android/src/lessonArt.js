// Small, independent examples. Coordinates run from a1 to e5 in the inset.
const cards = {
  pawns: [
    "Pawn",
    "A pawn can’t jump. Both squares must be clear for a double step.",
    "Pc2",
    "c3 c4",
    "b3 d3",
  ],
  knight: [
    "Knight",
    "A knight can jump over a full row of pieces. It always changes square color.",
    "Nc3",
    "a2 a4 b1 b5 d1 d5 e2 e4",
  ],
  bishop: [
    "Bishop",
    "A bishop stays on one square color for the entire game.",
    "Bc3",
    "a1 a5 b2 b4 d2 d4 e1 e5",
  ],
  rook: [
    "Rook",
    "An open file has no pawns on it. It gives a rook room to travel.",
    "Rc3",
    "c1 c2 c4 c5 a3 b3 d3 e3",
  ],
  queen: [
    "Queen",
    "A queen can switch from a file to a diagonal on her next turn.",
    "Qc3",
    "a1 a5 b2 b4 d2 d4 e1 e5 c1 c2 c4 c5 a3 b3 d3 e3",
  ],
  king: [
    "King",
    "Kings can never stand next to each other. Each controls the squares around it.",
    "Kc3",
    "b2 b3 b4 c2 c4 d2 d3 d4",
  ],
  capture: [
    "Escape check",
    "Before taking a checking piece with your king, look for its defenders.",
    "Kc2 rc3",
    "b1 d1",
    "c3",
  ],
  block: [
    "Interpose",
    "You can block a long-range check, but never a knight check.",
    "Kc1 rc5 Re2",
    "c2",
    "c3 c4",
  ],
  castle: [
    "King safety",
    "You can’t castle out of check, through check or into check.",
    "Ka1 Rd1",
    "b1 c1",
  ],
  pass: [
    "Pawn capture",
    "The chance lasts one turn. Capture on the square the other pawn crossed.",
    "Pb3 pc3",
    "c4",
  ],
  crown: [
    "Promotion",
    "You can choose a queen even when your original queen is still in play.",
    "Pc4",
    "c5",
  ],
  under: [
    "Underpromotion",
    "A knight can attack two squares that a queen cannot reach together.",
    "Nc5 ka4 rd3",
    "",
    "a4 d3",
  ],
  italian: [
    "Aim at f7",
    "At the start, only the king guards f7. A bishop can aim there from c4.",
    "Ba1 pd4 kc5",
    "b2 c3",
    "d4",
  ],
  spanish: [
    "Pressure on e5",
    "Attack a defender to make your opponent decide how to protect the center.",
    "Ba2 nb3 pd2",
    "",
    "b3",
  ],
  gambit: [
    "Central control",
    "A wing pawn can challenge a more central pawn and open a file.",
    "Pb2 Pd2 pc3",
    "",
    "c3",
  ],
  sicilian: [
    "Uneven trades",
    "Exchanging a c-pawn for a d-pawn gives Black a half-open c-file.",
    "pb4 Pc3",
    "",
    "c3",
  ],
  caro: [
    "Free the bishop",
    "The c-pawn supports d5 without blocking the light-squared bishop.",
    "ba5 pb3 pc4",
    "b4 c3 d2 e1",
  ],
  french: [
    "Pawn chains",
    "A pawn chain is hardest to defend when you attack its base.",
    "Pb2 Pc3 pa3",
    "",
    "b2",
  ],
  fork: [
    "Double attack",
    "A check buys time. The king must be safe before the other target can move.",
    "Nc3 ka4 qe4",
    "",
    "a4 e4",
  ],
  pin: [
    "Line of attack",
    "A piece may not move if it would expose its own king to check.",
    "Ba1 nc3 ke5",
    "b2 d4",
    "c3",
  ],
  skewer: [
    "Force a retreat",
    "Look beyond the king. When it moves, the piece behind it may be lost.",
    "Ra3 kc3 qe3",
    "b3 d3",
    "e3",
  ],
  discover: [
    "Open a line",
    "One piece moves away and another attacks through the gap.",
    "Rc1 Nc3 kc5",
    "a4 e4",
    "c2 c4",
  ],
  guard: [
    "Deflection",
    "Trace the defender of a valuable piece, then see if you can take it.",
    "Ba1 nc3 qe4",
    "",
    "c3",
  ],
  double: [
    "Two checks",
    "Only a king move can answer a double check.",
    "Rc1 Na4 kc5",
    "c2 c3 c4",
    "c5",
  ],
  backrank: [
    "Escape squares",
    "A row of friendly pawns can become a wall behind the king.",
    "Ra5 kd5 pc4 pd4 pe4",
    "b5 c5",
  ],
  support: [
    "Protected queen",
    "A queen beside the enemy king needs protection to avoid being captured.",
    "Kc3 Qd4 ke5",
    "",
    "e5",
  ],
  ladder: [
    "Cut off a rank",
    "One rook controls the escape route while the other gives check.",
    "Ra5 Rb4 ke5",
    "a4 c4 d4 e4",
  ],
  battery: [
    "Stacked attackers",
    "Two heavy pieces on one file can attack the same square in succession.",
    "Rc1 Qc2 ke5",
    "c3 c4 c5",
  ],
  smother: [
    "Box in the king",
    "Even a single knight can mate when the king is trapped by its own pieces.",
    "Nc4 ke5 rd5 pd4 pe4",
    "",
    "e5",
  ],
  legal: [
    "Relative pin",
    "A piece pinned to a queen is free to move if it has a stronger threat.",
    "Qa1 Nc3 be5",
    "b2 d4",
  ],
  race: [
    "Count the moves",
    "Draw a square from the pawn to promotion. Can the king step inside it?",
    "Pa2 ke4",
    "a5 b5 c5 d5 d4 d3 d2 c2 b2",
  ],
  catch: [
    "Diagonal shortcut",
    "A king can move closer to the pawn and the promotion rank in one step.",
    "Ka4 pe4",
    "b3 c2 d1",
  ],
  behind: [
    "Rook against pawn",
    "Keep a rook on the pawn’s file so the pawn cannot run past it.",
    "Rc1 pc5",
    "c2 c3 c4",
  ],
  opposition: [
    "King maneuver",
    "With one empty square between the kings, the player to move must yield or spend a pawn move.",
    "Kc2 kc4",
    "",
    "b3 c3 d3",
  ],
  break: [
    "Create a passer",
    "Draw the enemy pawns away so a neighboring pawn can run through.",
    "Pb2 Pc2 Pd2 pb4 pc4 pd4",
    "c3",
  ],
  avoid: [
    "Winning promotion",
    "Before promoting, count the opponent’s legal replies. A stronger piece can leave none.",
    "Kc3 Pc4 ka4",
    "a3",
  ],
};
export function concept(task) {
  const [title, tip, men, dots = "", takes = ""] = cards[task.id];
  const pos = (s) =>
    'style="grid-area:' +
    (6 - Number(s[1])) +
    " / " +
    (s.charCodeAt(0) - 96) +
    '"';
  const art =
    '<span class="sketch" aria-hidden="true">' +
    [dots, takes]
      .map((set, i) =>
        set
          ? set
              .split(" ")
              .map(
                (s) =>
                  '<i class="' + (i ? "threat" : "") + '" ' + pos(s) + "></i>",
              )
              .join("")
          : "",
      )
      .join("") +
    men
      .split(" ")
      .map(
        ([p, ...s]) =>
          '<img alt="" ' +
          pos(s.join("")) +
          ' src="' +
          (p === p.toUpperCase() ? "w" : "b") +
          p.toUpperCase() +
          '.png">',
      )
      .join("") +
    "</span>";
  return { title, tip, art };
}
// Faceted wooden pieces on the chapter podium. The centre piece changes with the lesson theme.
const shapes = {
  P: "M16 40Q22 36 22 26A10 10 0 1 1 34 26Q34 36 40 40Z",
  B: "M15 40Q21 35 21 29C9 22 20 12 28 4L32 9 25 20 35 12Q46 23 35 29Q35 36 41 40Z",
  R: "M14 40Q20 34 19 20L13 16V5H20V11H25V5H31V11H36V5H43V16L37 20Q36 34 42 40Z",
  Q: "M15 40Q20 35 19 28L10 10 22 18 28 3 34 18 46 10 37 28Q36 35 41 40Z",
  K: "M15 40Q22 34 19 28C3 9 20 11 26 17V11H21V7H26V2H30V7H35V11H30V17C36 11 53 9 37 28Q34 34 41 40Z",
  N: "M10 40Q12 32 25 20L13 25 6 19 20 7 19 2Q43 6 44 40H29Q38 28 25 15Q32 24 20 40ZM16 15 22 12 19 16Z",
};
export function vignette(i) {
  const trio = ["PNB", "RKP", "PBP", "NQR", "QKR", "KPP"][i];
  return (
    '<div class="vignette" aria-hidden="true"><div></div>' +
    [...trio]
      .map((p, j) => {
        const [light, mid, dark] = [
          ["#f2ca78", "#d89f4a", "#996730"],
          ["#fff6d8", "#dfd0a6", "#b7a982"],
          ["#302e29", "#23211e", "#13130f"],
        ][j];
        return `<svg viewBox="0 0 56 56"><defs><clipPath id="cut${j}"><path clip-rule="evenodd" d="${shapes[p]}"/></clipPath></defs>
   <g clip-path="url(#cut${j})"><path fill="${light}" d="M0 0H56V42H0Z"/><path fill="${mid}" d="M31 0Q41 23 24 44H56V0Z"/>
   <path fill="${dark}" d="M49 0 33 42H56V0Z"/></g>
   <path fill="${mid}" d="M13 40H43L47 48H9Z"/><path fill="${light}" d="M13 40H32L27 48H9Z"/><path fill="${dark}" d="M9 48H47L49 52H7Z"/></svg>`;
      })
      .join("") +
    "</div>"
  );
}
