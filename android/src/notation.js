// Display only. SAN and LAN in games, engine input and exports stay unchanged.
const pieces = {
  p: "Pawn",
  k: "King",
  n: "Knight",
  b: "Bishop",
  r: "Rook",
  q: "Queen",
};
export function isNatural() {
  return localStorage.getItem("naturalNotation") === "yes";
}
export function setNatural(value) {
  localStorage.setItem("naturalNotation", value ? "yes" : "no");
  document.documentElement.classList.toggle("natural", value);
}
export function moveText(row, compact = false) {
  const san = typeof row === "string" ? row : row?.san || "";
  if (!isNatural() || !san) return san;
  const end = san.endsWith("#") ? ", mate" : san.endsWith("+") ? ", check" : "";
  if (san.startsWith("O-O"))
    return "Castle " + (san.startsWith("O-O-O") ? "long" : "short") + end;
  const parts = san.match(
    /^([KQRBN])?([a-h]?[1-8]?)(x?)([a-h][1-8])(?:=([QRBN]))?[+#]?$/,
  );
  if (!parts) return san;
  const [, letter, source, capture, to, promote] = parts;
  const name = pieces[(letter || "p").toLowerCase()];
  const from = source ? row?.from || row?.lan?.slice(0, 2) || source : "";
  const action = capture ? " takes " : compact && !from ? " " : " to ";
  const ep =
    (typeof row?.isEnPassant === "function" && row.isEnPassant()) ||
    row?.flags?.includes("e");
  const promotion = promote
    ? (compact ? " into " : ", promotes to ") +
      pieces[promote.toLowerCase()].toLowerCase()
    : "";
  return (
    name +
    (from ? (compact ? " " : " from ") + from : "") +
    action +
    to +
    (ep && !compact ? " en passant" : "") +
    promotion +
    end
  );
}
