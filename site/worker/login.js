import { query, hash, requireThat as check } from "./records.js";
const random = () => crypto.randomUUID() + crypto.randomUUID();
const encode = (s) => new TextEncoder().encode(s);
const browserKey = (r) =>
  r.headers
    .get("Cookie")
    ?.match(/(?:^|; *)__Host-ks=([0-9a-f-]{72})(?:;|$)/)?.[1];
const cookie = (key = "", age = 0) =>
  "__Host-ks=" +
  key +
  "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" +
  age;
const week = 604800;
const hmacKey = (pepper) =>
  crypto.subtle.importKey(
    "raw",
    encode(pepper),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
async function derive(secret, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    encode(secret),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: encode(salt), hash: "SHA-512", iterations: 100000 },
    key,
    256,
  );
}
export async function allow(e, id, limit) {
  const now = Date.now(),
    window = 600000;
  const key = await hash(
    e.AUTH_PEPPER + ":" + id + ":" + Math.floor(now / window),
  );
  const row = await query(
    e,
    "INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1 RETURNING count",
    key,
    now + window,
  ).first();
  check(row.count <= limit, 429, "Too many attempts. Try in 10 minutes.");
}
export async function identity(r, e) {
  const token = browserKey(r);
  if (token) {
    const row = await query(
      e,
      "SELECT owner FROM sessions WHERE ticket=? AND expires>?",
      await hash(token),
      Date.now(),
    ).first();
    if (row) return { owner: row.owner, local: true };
  }
  const id = r.headers.get("oai-authenticated-user-id");
  return { owner: id ? "site:" + id : null, local: false };
}
export async function login(r, e, p, v, native = false) {
  const q = (...args) => query(e, ...args);
  const old = browserKey(r);
  const done = (value, session) =>
    Response.json(value, {
      headers: { "cache-control": "no-store", "set-cookie": session },
    });
  if (p === "/api/logout") {
    if (old)
      await q("DELETE FROM sessions WHERE ticket=?", await hash(old)).run();
    return done({ ok: true }, cookie());
  }
  check(e.AUTH_PEPPER, 503, "Sign-in unavailable");
  const { name, password } = v;
  check(
    typeof name === "string" && /^[a-zA-Z0-9_]{3,24}$/.test(name),
    400,
    "Use 3 to 24 letters, numbers or underscores",
  );
  check(
    typeof password === "string" &&
      password.length >= 12 &&
      password.length <= 128,
    400,
    "Use 12 to 128 characters for your password",
  );
  const username = name.toLowerCase(),
    creating = p === "/api/register";
  const ip = r.headers.get("CF-Connecting-IP");
  await allow(e, "account:" + username, 12);
  if (ip) await allow(e, "source:" + ip, creating ? 25 : 80);
  const pepper = await hmacKey(e.AUTH_PEPPER);
  const row = creating
    ? null
    : await q("SELECT * FROM logins WHERE username=?", username).first();
  const salt = row?.salt || random(),
    derived = await derive(password, salt);
  const owner = creating ? "player:" + crypto.randomUUID() : row?.owner;
  if (creating) {
    const verifier = btoa(
      String.fromCharCode(
        ...new Uint8Array(await crypto.subtle.sign("HMAC", pepper, derived)),
      ),
    );
    const [insert] = await e.DB.batch([
      q(
        "INSERT OR IGNORE INTO logins VALUES (?,?,?,?)",
        username,
        owner,
        salt,
        verifier,
      ),
      q(
        "INSERT INTO profiles SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM logins WHERE owner=?)",
        owner,
        name,
        Date.now(),
        owner,
      ),
    ]);
    check(insert.meta.changes, 409, "Username unavailable");
  } else {
    const ok = await crypto.subtle.verify(
      "HMAC",
      pepper,
      row
        ? Uint8Array.from(atob(row.verifier), (c) => c.charCodeAt(0))
        : new Uint8Array(32),
      derived,
    );
    check(owner && ok, 401, "Check your username and password");
  }
  const key = random();
  if (native) {
    await q(
      "INSERT INTO devices(owner,credential,paired,reports,photos) VALUES(?,?,?,0,0) ON CONFLICT(owner) DO UPDATE SET credential=excluded.credential,paired=excluded.paired,pairing=NULL,until_ms=NULL,reports=0,photos=0,boardClip=0,uiClip=0",
      owner,
      await hash(key),
      Date.now(),
    ).run();
    return Response.json(
      { ok: true, key },
      { headers: { "cache-control": "no-store" } },
    );
  }
  if (old)
    await q("DELETE FROM sessions WHERE ticket=?", await hash(old)).run();
  await q(
    "INSERT INTO sessions VALUES (?,?,?)",
    await hash(key),
    owner,
    Date.now() + week * 1000,
  ).run();
  return done({ ok: true }, cookie(key, week));
}
export async function tidy(e) {
  await e.DB.batch([
    query(e, "DELETE FROM sessions WHERE expires<=?", Date.now()),
    query(
      e,
      "DELETE FROM corrections WHERE owner='guest' AND created<=?",
      Date.now() - week * 1000,
    ),
    query(e, "DELETE FROM attempts WHERE expires<=?", Date.now()),
    query(
      e,
      "UPDATE devices SET pairing=NULL,until_ms=NULL WHERE until_ms<=?",
      Date.now(),
    ),
  ]);
}
