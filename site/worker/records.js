import { Chess } from "chess.js";
export function requireThat(ok, status = 400, message = "Invalid request") {
  if (!ok) throw Object.assign(new Error(message), { status });
}
const sq = /^(?:[wb][PRNBQK]|)$/;
export function squares(v) {
  requireThat(
    Array.isArray(v) &&
      v.length === 64 &&
      v.every((s) => typeof s === "string" && sq.test(s)),
  );
  return JSON.stringify(v);
}
export const week = 604800000;
const day = 86400000;
export const all = async (q) => (await q.all()).results;
const uid = () => crypto.randomUUID();
export async function hash(t) {
  return [
    ...new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)),
    ),
  ]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
}
export const query = (e, sql, ...params) =>
  params.length ? e.DB.prepare(sql).bind(...params) : e.DB.prepare(sql);
export async function purge(e) {
  const rows = await all(
    query(
      e,
      "SELECT id,image FROM corrections WHERE expires<=? LIMIT 500",
      Date.now(),
    ),
  );
  if (rows.length) {
    await e.BUCKET.delete(rows.map((x) => x.image));
    await query(
      e,
      "UPDATE corrections SET image=NULL,expires=NULL,media=NULL WHERE expires<=? AND id IN (SELECT value FROM json_each(?))",
      Date.now(),
      JSON.stringify(rows.map((r) => r.id)),
    ).run();
  }
  return rows.length;
}
export async function eraseImage(e, row) {
  if (row.image) await e.BUCKET.delete(row.image);
  await query(
    e,
    "UPDATE corrections SET image=NULL,expires=NULL,media=NULL,reviewed=? WHERE id=?",
    Date.now(),
    row.id,
  ).run();
}
export async function saveCorrection(e, device, data) {
  requireThat(
    device.reports === 1 && data.consent === true,
    403,
    "Enable correction sharing first",
  );
  const { kind, mode, version, reason = null } = data;
  requireThat(
    reason === null ||
      [
        "Move missed",
        "Wrong piece",
        "Wrong squares",
        "Extra move",
        "Moves out of order",
        "Camera shifted",
        "Hand in view",
        "Poor lighting",
        "Intentional takeback",
        "Other",
      ].includes(reason),
  );
  requireThat(
    ["scan", "undo", "missed", "manual", "compare"].includes(kind) &&
      ["auto", "steady", "review", "full"].includes(mode) &&
      typeof version === "string" &&
      /^\d{1,3}\.\d{1,3}(?:\.\d{1,3})?$/.test(version),
  );
  const before = squares(data.before),
    after = squares(data.after);
  requireThat(
    kind === "compare" ? before === after && !!reason : before !== after,
    400,
    "No correction",
  );
  const owner = device.owner,
    now = Date.now(),
    id = uid(),
    photo = data.photo;
  const count = await query(
    e,
    "SELECT count(*) AS n FROM corrections WHERE owner=? AND created>?",
    owner,
    now - day,
  ).first();
  requireThat(
    count.n < (owner === "guest" ? 1000 : 100),
    429,
    "Daily report limit",
  );
  if (owner === "guest") {
    requireThat(!photo && !data.photoConsent, 403);
    await query(
      e,
      "INSERT INTO corrections (id,owner,created,kind,mode,version,prior,corrected,image,expires,reason) VALUES(?,?,?,?,?,?,?,?,NULL,NULL,?)",
      id,
      owner,
      now,
      kind,
      mode,
      version,
      before,
      after,
      reason,
    ).run();
    return { ok: true };
  }
  const media = data.media ?? null;
  requireThat(
    media === null || (["board", "ui", "both"].includes(media) && !!photo),
  );
  const board = media === "both" || media === "board",
    ui = media === "both" || media === "ui";
  let image = null;
  if (photo) {
    requireThat(
      media
        ? (!board || (device.boardClip === 1 && data.boardConsent === true)) &&
            (!ui || (device.uiClip === 1 && data.uiConsent === true))
        : device.photos === 1 && data.photoConsent === true,
      403,
      "Media sharing is off",
    );
    requireThat(
      typeof photo === "string" &&
        photo.length < (media ? 415000 : 89000) &&
        /^\/9j\/[A-Za-z0-9+/]+=*$/.test(photo),
    );
    const raw = Uint8Array.from(atob(photo), (ch) => ch.charCodeAt(0));
    requireThat(
      raw.length >= 100 &&
        raw.length <= (media ? 312000 : 65536) &&
        raw.at(-2) === 255 &&
        raw.at(-1) === 217,
    );
    image = "reports/" + id + ".jpg";
    await e.BUCKET.put(image, raw);
  }
  try {
    const saved = await query(
      e,
      "INSERT INTO corrections (id,owner,created,kind,mode,version,prior,corrected,image,expires,reason,media) SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM devices WHERE credential=? AND reports=1 AND photos>=? AND boardClip>=? AND uiClip>=?)",
      id,
      owner,
      now,
      kind,
      mode,
      version,
      before,
      after,
      image,
      image ? now + week : null,
      reason,
      media,
      device.credential,
      image && !media ? 1 : 0,
      +board,
      +ui,
    ).run();
    requireThat(saved.meta.changes === 1, 403, "Sharing changed");
  } catch (err) {
    if (image) await e.BUCKET.delete(image);
    throw err;
  }
  return { ok: true, id };
}
export async function saveGame(e, owner, v) {
  requireThat(
    typeof v.fen === "string" &&
      v.fen.length <= 110 &&
      Array.isArray(v.moves) &&
      v.moves.length > 0 &&
      v.moves.length <= 600 &&
      /^\d{1,3} \+ \d{1,3}$/.test(v.clock),
  );
  const game = new Chess(v.fen || undefined),
    fen = game.fen();
  for (const m of v.moves) {
    requireThat(
      typeof m === "string" && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m),
    );
    game.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
  }
  const outcome = game.isCheckmate()
    ? game.turn() === "b"
      ? "White wins"
      : "Black wins"
    : game.isDraw()
      ? "Draw"
      : v.flag === "w"
        ? "Black on time"
        : v.flag === "b"
          ? "White on time"
          : "Unfinished";
  const moves = v.moves.join(" ");
  await query(
    e,
    "INSERT INTO games VALUES(?,?,?,?,?,?,?) ON CONFLICT(owner,fen,moves,clock) DO UPDATE SET created=excluded.created,outcome=excluded.outcome",
    uid(),
    owner,
    Date.now(),
    fen,
    moves,
    v.clock,
    outcome,
  ).run();
  return { ok: true };
}
export async function pairCode(e, owner) {
  const code = uid().replaceAll("-", "").slice(0, 12).toUpperCase();
  await query(
    e,
    "INSERT INTO devices(owner,pairing,until_ms) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET pairing=excluded.pairing,until_ms=excluded.until_ms",
    owner,
    await hash(code),
    Date.now() + 300000,
  ).run();
  return { code };
}
export async function pair(e, code) {
  requireThat(typeof code === "string" && /^[A-F0-9]{12}$/.test(code));
  const key = uid() + uid();
  const row = await query(
    e,
    "UPDATE devices SET pairing=NULL,until_ms=NULL,credential=?,paired=?,reports=0,photos=0,boardClip=0,uiClip=0 WHERE pairing=? AND until_ms>? RETURNING owner",
    await hash(key),
    Date.now(),
    await hash(code),
    Date.now(),
  ).first();
  requireThat(row, 401, "Invalid or expired code");
  return { ok: true, key };
}
export async function listReports(e, owner) {
  const rows = await all(
    owner
      ? query(
          e,
          "SELECT * FROM corrections WHERE owner=? ORDER BY created DESC LIMIT 100",
          owner,
        )
      : query(
          e,
          "SELECT * FROM corrections WHERE reviewed IS NULL ORDER BY created LIMIT 100",
        ),
  );
  return rows.map(({ owner, image, prior, corrected, ...r }) => ({
    ...r,
    photo: !!image && r.expires > Date.now(),
    before: JSON.parse(prior),
    after: JSON.parse(corrected),
  }));
}
