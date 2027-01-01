import { Chess } from "chess.js";

// Each line starts on the student's turn. Even-indexed plies are played by
// the student. The intervening replies illustrate one specific continuation.
export const chapters = [
  ["First moves", "Pieces and captures"],
  ["Special moves", "Checks, castling and promotion"],
  ["Opening lab", "Three lines for each color"],
  ["Tactics", "Forks, pins and discoveries"],
  ["Checkmate", "Finish in one to three moves"],
  ["Endgames", "Pawns, opposition and stalemate"],
];

function position(white, black) {
  const b = new Chess();
  b.clear();
  for (const [color, pieces] of [
    ["w", white],
    ["b", black],
  ])
    for (const code of pieces.split(" ")) {
      if (!b.put({ type: code[0].toLowerCase(), color }, code.slice(1)))
        throw Error(code);
    }
  return b.fen();
}
function lesson(id, title, setup, line, goals, summary) {
  return { id, title, setup, line, goals: goals.split("|"), summary };
}
export function gameFor(task) {
  if (Array.isArray(task.setup)) return new Chess(position(...task.setup));
  const b = new Chess();
  if (task.setup) for (const san of task.setup.split(" ")) b.move(san);
  return b;
}
export const lessons = [
  lesson(
    "pawns",
    "Pawn steps",
    "",
    "e4 d5 exd5",
    "Push the king’s pawn two squares.|Capture the pawn on d5.",
    "Pawns advance straight and capture diagonally.",
  ),
  lesson(
    "knight",
    "Leap the line",
    "e4 e5",
    "Nf3",
    "Jump a knight out to attack e5.",
    "Knights jump over pieces in an L shape.",
  ),
  lesson(
    "bishop",
    "Open diagonal",
    ["Kg1 Bc1 Pe4", "Kg8 Rg5"],
    "Bxg5",
    "Take the rook with your bishop.",
    "Bishops stay on one square color.",
  ),
  lesson(
    "rook",
    "Down the file",
    ["Kg1 Ra1", "Kh8 Ra6"],
    "Rxa6",
    "Take the rook on the a-file.",
    "Rooks slide along files and ranks.",
  ),
  lesson(
    "queen",
    "Change direction",
    ["Kg1 Qd1", "Kg8 Rd6 Bg3"],
    "Qxd6 Kf7 Qxg3",
    "Take the rook up the file.|Now take the bishop diagonally.",
    "A queen combines rook and bishop moves.",
  ),
  lesson(
    "king",
    "Find safety",
    ["Ke1", "Ka8 Re8 Rd8"],
    "Kf2",
    "Escape check onto the second rank.",
    "The rooks cover the d-file and e-file.",
  ),
  lesson(
    "capture",
    "Capture the checker",
    ["Kg1 Qc1", "Kg8 Qc5"],
    "Qxc5",
    "Stop the check by taking the attacker.",
    "The white queen controls the c-file.",
  ),
  lesson(
    "block",
    "Block a check",
    ["Kh1 Rf2", "Ke8 Rh8"],
    "Rh2 Rxh2+ Kxh2",
    "Block the check with your rook.|Recapture with the king.",
    "You can block a long-range attack.",
  ),
  lesson(
    "castle",
    "Castle short",
    "e4 e5 Nf3 Nc6 Bc4 Bc5",
    "O-O",
    "Castle by moving your king two squares.",
    "The king reaches g1 and the rook jumps to f1.",
  ),
  lesson(
    "pass",
    "En passant",
    "e4 h5 e5 d5",
    "exd6",
    "Black just played d7 to d5. Capture as if it stopped on d6.",
    "En passant is only legal on the next move.",
  ),
  lesson(
    "crown",
    "Crown a pawn",
    ["Ka1 Pb7", "Kh7"],
    "b8=Q",
    "Promote your pawn to a queen.",
    "On the last rank, a pawn must become a new piece.",
  ),
  lesson(
    "under",
    "A surprise knight",
    ["Kg1 Pe7", "Kf6 Rd6"],
    "e8=N+ Kf7 Nxd6+",
    "Promote with a fork on king and rook.|Now take the rook.",
    "Only a knight could attack both targets.",
  ),
  lesson(
    "italian",
    "Italian Game",
    "",
    "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4",
    "Take the center with the e-pawn.|Bring out a knight to attack e5.|Aim your bishop at f7.|Prepare d4 with the c-pawn.|Play the central break on d4.",
    "The pawn on c3 supports your push to d4.",
  ),
  lesson(
    "spanish",
    "Ruy Lopez",
    "",
    "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O",
    "Play the king’s pawn to e4.|Attack e5 with your knight.|Target its defender with your bishop.|Retreat along the diagonal to a4.|Castle to safety.",
    "Pressure on c6 makes e5 harder to defend.",
  ),
  lesson(
    "gambit",
    "Queen’s Gambit",
    "",
    "d4 d5 c4 e6 Nc3 Nf6 Bg5",
    "Start with the queen’s pawn two squares.|Offer the c-pawn to challenge d5.|Attack d5 with a knight.|Pin Black’s knight to the queen.",
    "Your c-pawn challenges Black’s center.",
  ),
  lesson(
    "sicilian",
    "Sicilian Defense",
    "e4",
    "c5 Nf3 d6 d4 cxd4 Nxd4 Nf6",
    "Contest d4 with the c-pawn.|Support c5 with the d-pawn.|Trade your c-pawn for the d-pawn.|Develop a knight to attack e4.",
    "The exchange opens the c-file for Black.",
  ),
  lesson(
    "caro",
    "Caro-Kann",
    "e4",
    "c6 d4 d5 e5 Bf5",
    "Support a future d5 with the c-pawn.|Challenge White’s center with d5.|Bring the c8 bishop out to f5.",
    "The bishop escapes before the e-pawn moves.",
  ),
  lesson(
    "french",
    "French Defense",
    "e4",
    "e6 d4 d5 e5 c5",
    "Prepare d5 by moving the e-pawn one step.|Push the d-pawn to d5.|Attack the base of the pawn chain on d4.",
    "The c-pawn attacks d4, the support for e5.",
  ),
  lesson(
    "fork",
    "Knight fork",
    ["Kh1 Nc3", "Kf6 Qb6"],
    "Nd5+ Kg7 Nxb6",
    "Check the king and attack the queen.|Collect the queen.",
    "The king had to answer the check first.",
  ),
  lesson(
    "pin",
    "Absolute pin",
    ["Kg1 Bc4", "Ke8 Nd7"],
    "Bb5",
    "Pin the knight to the king.",
    "Moving the knight would expose its own king.",
  ),
  lesson(
    "skewer",
    "Rook skewer",
    ["Kg1 Ra1", "Kd6 Qh6"],
    "Ra6+ Kd5 Rxh6",
    "Check along the queen’s rank.|Take the queen behind the king.",
    "The king moved out of the rook’s path.",
  ),
  lesson(
    "discover",
    "Discovered check",
    ["Kg1 Rd1 Nd4", "Kd8 Qf4"],
    "Ne2+ Kc8 Nxf4",
    "Jump to rank two to uncover a check and attack the queen.|Win the queen.",
    "The rook gives check while the knight attacks.",
  ),
  lesson(
    "guard",
    "Remove the guard",
    ["Kg1 Rd1 Bg5", "Kb8 Qd7 Nf6 Pg7"],
    "Bxf6 gxf6 Rxd7",
    "Remove the knight defending the queen.|Now capture the undefended queen.",
    "Without the knight, Black cannot recapture.",
  ),
  lesson(
    "double",
    "Double check",
    ["Kg1 Re1 Ne6", "Ke8 Ra8"],
    "Nc7+ Kd7 Nxa8",
    "Give two checks at once and threaten the rook.|Take the rook.",
    "Only a king move can answer double check.",
  ),
  lesson(
    "backrank",
    "Back rank",
    ["Kg1 Re1", "Kg8 Pf7 Pg7 Ph7"],
    "Re8#",
    "Trap the king behind its pawns. Mate in one.",
    "The pawns block every escape to the seventh rank.",
  ),
  lesson(
    "support",
    "Royal teamwork",
    ["Kf6 Qg1", "Kh8"],
    "Qg7#",
    "Mate with the queen beside the king.",
    "Your king protects the queen on g7.",
  ),
  lesson(
    "ladder",
    "Ladder mate",
    ["Kg1 Rb7 Rc1", "Kh8"],
    "Rc8#",
    "One rook seals rank seven. Finish with the other.",
    "The rooks control two adjacent ranks.",
  ),
  lesson(
    "battery",
    "Break through",
    ["Kg1 Re1 Qe2", "Kg8 Ra8 Pf7 Pg7 Ph7"],
    "Qe8+ Rxe8 Rxe8#",
    "Sacrifice the queen on the back rank.|Finish with your rook.",
    "The rook followed the queen up the e-file.",
  ),
  lesson(
    "smother",
    "Smothered mate",
    ["Ka1 Qc4 Nh6", "Kh8 Rf8 Pg7 Ph7"],
    "Qg8+ Rxg8 Nf7#",
    "Force the rook onto the king’s escape square.|Find the knight mate.",
    "Black’s own pieces trap the king.",
  ),
  lesson(
    "legal",
    "Légal’s trap",
    "e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6",
    "Nxe5 Bxd1 Bxf7+ Ke7 Nd5#",
    "Offer your queen by taking e5.|Black took the bait. Give check on f7.|Finish with the c3 knight.",
    "Both knights and the bishop seal the net.",
  ),
  lesson(
    "race",
    "Beat the king",
    ["Ka1 Pa5", "Ke5"],
    "a6 Kd5 a7 Kc6 a8=Q+",
    "Race up the a-file before the king catches you.|Keep going. The king is still too far away.|Promote with check.",
    "The king started outside the pawn’s square.",
  ),
  lesson(
    "catch",
    "Catch the runner",
    ["Kd4", "Kh8 Pa4"],
    "Kc3 a3 Kb3 a2 Kxa2",
    "Step diagonally toward a1 to catch the pawn.|Get beside the pawn on rank three.|Take the pawn to draw.",
    "Moving diagonally brought your king into the pawn’s square.",
  ),
  lesson(
    "behind",
    "Stop a passer",
    ["Kg1 Rb1", "Kh7 Pa4"],
    "Ra1 a3 Rxa3",
    "Put your rook on the same file as the black pawn.|Catch the pawn before it promotes.",
    "The rook controls every square ahead of the pawn.",
  ),
  lesson(
    "opposition",
    "Opposition",
    ["Ke4 Pe3", "Ke7"],
    "Ke5 Kd7 Kf6",
    "Face the king with one square between you.|Outflank the king on the f-file.",
    "Black had to give way. Your king can lead the pawn.",
  ),
  lesson(
    "break",
    "Breakthrough",
    ["Ka1 Pf5 Pg5 Ph5", "Ka7 Pf7 Pg7 Ph7"],
    "g6 fxg6 h6 gxh6 f6",
    "Offer the middle pawn to pull a defender away.|Give up the h-pawn to divert the g-pawn.|Push the newly passed pawn.",
    "Two sacrifices cleared the path for the f-pawn.",
  ),
  lesson(
    "avoid",
    "Avoid stalemate",
    ["Kc6 Pc7", "Ka7"],
    "c8=R",
    "A queen draws. Promote to a winning piece.",
    "A rook leaves a6 open. A queen would cover it.",
  ),
].map((t, index) => ({
  ...t,
  chapter: Math.floor(index / 6),
  line: t.line.split(" "),
}));
