// Each fork reuses its parent's exact moves and coaching up to the split.
// A route illustrates a plan, not a claim that each move is forced.
export const families = [];
function family(id, title, color, principle, prompt, trap = false) {
  const group = { id, title, color, principle, prompt, trap, routes: [] };
  families.push(group);
  return function route(name, base, length, entries) {
    const steps = (base?.slice(0, length) || []).concat(
      entries
        .trim()
        .split("\n")
        .map((row) => {
          const [san, ...text] = row.trim().split(" ");
          return { san, why: text.join(" ") };
        }),
    );
    group.routes.push({ name, steps });
    return steps;
  };
}
const italian = family(
  "italian",
  "Italian Game",
  "w",
  "Development",
  "Develop with a threat. Aim at f7, then prepare a central break.",
);
const open = italian(
  "Classical",
  null,
  0,
  `
e4 The pawn claims d5 and opens the bishop’s diagonal.
e5 Black controls d4 and frees the f8 bishop.
Nf3 The knight attacks e5 while clearing the way to castle.
Nc6 The knight defends e5 and controls d4.
Bc4 The bishop targets f7, guarded only by the king.
Bc5 Black mirrors the pressure on f2 and contests d4.
c3 The pawn supports a future push to d4.
Nf6 Black attacks e4 before White can build a broad center.
d4 The pawn hits the bishop and challenges e5 at once.
`,
);
italian(
  "Two Knights",
  open,
  5,
  `
Nf6 Black threatens the e4 pawn instead of mirroring the bishop.
d3 The d-pawn guards e4 and frees the c1 bishop.
Bc5 The bishop adds pressure to f2 and prepares castling.
O-O With e4 secure, White shelters the king.
`,
);
italian(
  "Quiet game",
  open,
  6,
  `
d3 White supports e4 before opening the center.
Nf6 Black develops with pressure on e4.
O-O White connects the king’s rook to the center.
`,
);
const spanish = family(
  "spanish",
  "Ruy Lopez",
  "w",
  "Pressure",
  "Attack the knight defending e5. Keep the bishop or trade it to change Black’s pawns.",
);
const lopez = spanish(
  "Morphy Defense",
  open,
  4,
  `
Bb5 The bishop attacks the knight defending e5.
a6 Black asks the bishop to retreat or trade.
Ba4 The bishop keeps pressure on c6 from a safer square.
Nf6 Black counterattacks e4 while developing.
O-O White secures the king and prepares a rook on e1.
`,
);
spanish(
  "Berlin Defense",
  lopez,
  5,
  `
Nf6 Black attacks e4 immediately, saving a pawn move.
d3 White reinforces e4 and opens the c1 bishop’s diagonal.
Bc5 Black points the bishop at f2.
O-O White castles before the center opens.
`,
);
spanish(
  "Exchange",
  lopez,
  6,
  `
Bxc6 White trades a bishop to damage Black’s pawn structure.
dxc6 Black accepts doubled pawns and frees the c8 bishop.
O-O Taking e5 now would allow the queen to d4, attacking e4 and the knight.
`,
);
const gambit = family(
  "gambit",
  "Queen’s Gambit",
  "w",
  "Central control",
  "Use a wing pawn to challenge the center. If Black takes it, build a center before winning it back.",
);
const qgd = gambit(
  "Declined",
  null,
  0,
  `
d4 The queen backs the pawn as it claims e5.
d5 Black controls e4 and blocks the advance.
c4 White offers a wing pawn to remove Black’s central pawn.
e6 Black reinforces d5, temporarily blocking the c8 bishop.
Nc3 White attacks d5 and adds support for e4.
Nf6 The knight defends d5 and contests e4.
Bg5 White pins the knight to the queen, weakening its control of d5.
`,
);
gambit(
  "Accepted",
  qgd,
  3,
  `
dxc4 Black gives up the central pawn to win the offered pawn.
e3 The bishop now has a clear path to c4.
Nf6 Black develops and controls e4 instead of protecting the extra pawn.
Bxc4 White recovers the pawn while developing a bishop.
`,
);
gambit(
  "Slav Defense",
  qgd,
  3,
  `
c6 The c-pawn reinforces d5 without blocking the c8 bishop.
Nf3 The knight supports d4 and controls e5.
Nf6 Black adds a second defender to d5.
Nc3 The knight increases pressure on d5.
`,
);
const sicilian = family(
  "sicilian",
  "Sicilian Defense",
  "b",
  "Uneven trades",
  "Use the c-pawn to challenge d4. A trade there opens a file for a rook.",
);
const sic = sicilian(
  "Open Sicilian",
  open,
  1,
  `
c5 Black challenges d4 from the flank and keeps the e-pawn.
Nf3 White develops a knight to support a push to d4.
d6 Black guards c5 and controls e5.
d4 White opens the center while ahead in development.
cxd4 Black trades a wing pawn for a central pawn.
Nxd4 The knight recovers the pawn and controls c6.
Nf6 Black develops with an attack on e4.
`,
);
sicilian(
  "Closed Sicilian",
  sic,
  2,
  `
Nc3 White guards e4 without committing to an early push to d4.
Nc6 Black contests d4 with a second piece.
g3 White prepares to aim the bishop down the long diagonal.
g6 Black prepares a matching bishop on g7.
`,
);
sicilian(
  "Alapin",
  sic,
  2,
  `
c3 White wants a pawn on d4 even after the exchange.
d5 Black strikes before White can take the center.
exd5 White trades the e-pawn to remove Black’s central pawn.
Qxd5 The queen can recapture safely because c3 blocks the knight.
`,
);
const caro = family(
  "caro",
  "Caro-Kann",
  "b",
  "Bishop activity",
  "Prepare d5 with the c-pawn. Bring the light bishop out before closing its diagonal.",
);
const ck = caro(
  "Advance",
  open,
  1,
  `
c6 Black prepares d5 while leaving a path for the c8 bishop.
d4 White claims the center before the challenge arrives.
d5 The c-pawn supports an attack on e4.
e5 White gains space and takes f6 away from the knight.
Bf5 The bishop escapes the pawn chain before Black plays e6.
`,
);
caro(
  "Classical",
  ck,
  4,
  `
Nc3 White develops a knight to defend e4.
dxe4 Black draws the knight onto a square the bishop can attack.
Nxe4 The knight recovers the pawn and controls d6.
Bf5 The bishop develops with an attack on the knight.
`,
);
caro(
  "Exchange",
  ck,
  4,
  `
exd5 White releases the tension and opens the e-file.
cxd5 Black restores a central pawn and opens the c-file.
Bd3 White develops while controlling f5.
Nc6 Black increases pressure on d4.
`,
);
const french = family(
  "french",
  "French Defense",
  "b",
  "Pawn chains",
  "Challenge d4. If White pushes past you, attack the base of the chain.",
);
const fr = french(
  "Advance",
  open,
  1,
  `
e6 Black prepares d5, accepting a quieter light bishop.
d4 White takes space and backs up the e5 square.
d5 Black challenges White’s e4 pawn.
e5 White gains space and stops a knight coming to f6.
c5 Black attacks d4, the base supporting e5.
`,
);
french(
  "Exchange",
  fr,
  4,
  `
exd5 White opens the e-file instead of gaining space.
exd5 Black restores the center and frees the c8 bishop.
Nf3 White protects d4 and prepares to castle.
Nf6 Black develops a knight to defend d5.
`,
);
french(
  "Winawer",
  fr,
  4,
  `
Nc3 White defends e4 with a developing move.
Bb4 The bishop pins the knight, undermining e4.
e5 White gains space and avoids losing e4.
c5 Black challenges the pawn that supports e5.
`,
);

// Trap routes are paired with a way out. Only the attacker rehearses the
// tactical punishment. The defender trains the safer alternative.
const scholar = family(
  "scholar",
  "Scholar’s mate",
  "w",
  "Watch f7",
  "Count attackers on f7. Block the queen’s diagonal before chasing it.",
  true,
);
const sm = scholar(
  "The trap",
  open,
  2,
  `
Qh5 The queen attacks both e5 and f7.
Nc6 Black develops and protects e5.
Bc4 A second attacker aims at f7. White threatens mate.
Nf6 The knight chases the queen but leaves f7 exposed.
Qxf7# The bishop protects the queen. The king has no escape.
`,
);
scholar(
  "Defuse it",
  sm,
  5,
  `
g6 Black blocks the queen’s diagonal and attacks her at once.
Qf3 White tries to renew the mate threat down the f-file.
Nf6 The knight now blocks the attack on f7.
`,
);
const legal = family(
  "legal",
  "Légal’s trap",
  "w",
  "Relative pins",
  "Before grabbing a queen, check whether your king can survive the next checks.",
  true,
);
const lg = legal(
  "The trap",
  open,
  3,
  `
d6 Black defends e5 with a pawn but restricts the f8 bishop.
Bc4 The bishop points at the vulnerable f7 pawn.
Bg4 The bishop pins the knight to White’s queen.
Nc3 White brings the second knight within reach of d5.
g6 Black prepares to develop the bishop but overlooks a tactic.
Nxe5 The knight attacks the bishop and offers the queen.
Bxd1 Black grabs the queen, ignoring the threat to f7.
Bxf7+ The knight guards the bishop, forcing the king to e7.
Ke7 The king has only one safe square.
Nd5# The second knight closes the net around the king.
`,
);
legal(
  "Defuse it",
  lg,
  9,
  `
dxe5 Black takes the dangerous knight instead of grabbing the queen.
Qxg4 White recovers a bishop, but the mating attack is gone.
`,
);
const elephant = family(
  "elephant",
  "Elephant trap",
  "b",
  "False pins",
  "A pinned piece can still move if a forcing check wins the queen back.",
  true,
);
const el = elephant(
  "The trap",
  qgd,
  7,
  `
Nbd7 The second knight supports f6. The d5 pawn looks vulnerable.
cxd5 White removes one defender of the center.
exd5 The e-pawn replaces it on d5.
Nxd5 White counts on the pin and grabs the pawn.
Nxd5 The knight breaks the pin. Black has a check in reserve.
Bxd8 White takes the exposed queen.
Bb4+ The bishop checks along a diagonal the knight abandoned.
Qd2 Only the queen can block the check.
Bxd2+ Black wins the queen back with check.
Kxd2 White recaptures the bishop but has lost castling rights.
Kxd8 Black takes the last bishop and is a knight ahead for a pawn.
`,
);
elephant(
  "Defuse it",
  el,
  10,
  `
e3 White frees the f1 bishop and avoids the poisoned pawn.
c6 Black adds another defender to d5.
`,
);

export const openingReasons = Object.fromEntries(
  families
    .filter((f) => !f.trap)
    .map((f) => [
      f.id,
      f.routes[0].steps.slice(f.color === "b" ? 1 : 0).map((s) => s.why),
    ]),
);
