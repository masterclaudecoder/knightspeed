import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "../dist/server/index.js";
const sql = new DatabaseSync(":memory:");
sql.exec(
  readFileSync("drizzle/0000_knightspeed.sql", "utf8").replaceAll(
    "--> statement-breakpoint",
    "",
  ),
);
sql.exec(readFileSync("drizzle/0001_reason.sql", "utf8"));
const files = new Map();
const env = {
  REVIEWER: "owner@example.test",
  RELEASE_KEY: "test",
  AUTH_PEPPER: "test",
  BUCKET: {
    put: (k, v) => files.set(k, v),
    delete: (keys) => [keys].flat().forEach((k) => files.delete(k)),
    get: (k) =>
      files.has(k)
        ? {
            body: files.get(k),
            json: async () => JSON.parse(files.get(k)),
            arrayBuffer: () => files.get(k),
          }
        : null,
    head: (k) => ({ size: files.get(k).byteLength }),
  },
  DB: {
    prepare(s) {
      const stmt = sql.prepare(s);
      let args = [];
      return {
        bind(...params) {
          args = params;
          return this;
        },
        first() {
          return stmt.get(...args);
        },
        run() {
          return { meta: stmt.run(...args) };
        },
        all() {
          return { results: stmt.all(...args) };
        },
      };
    },
    batch: async (l) => l.map((t) => t.run()),
  },
};
const origin = "https://test.site";
const call = (p, h = {}, v) =>
  worker.fetch(
    new Request(origin + "/" + p, {
      method: v ? "POST" : "GET",
      headers: { origin, "content-type": "application/json", ...h },
      body: v ? JSON.stringify(v) : undefined,
    }),
    env,
    { waitUntil() {} },
  );
const user = { "oai-authenticated-user-id": "player" };
const admin = {
  "oai-authenticated-user-id": "author",
  "oai-authenticated-user-email": env.REVIEWER,
};
test("independent login, signed-in accounts, one-use device, consent, expiry, revocation", async () => {
  const cred = { name: "Alex", password: "An example test password!" };
  const res = await call("api/register", {}, cred);
  assert.equal(res.status, 200);
  const a = { cookie: res.headers.get("set-cookie").split(";")[0] };
  assert.equal((await (await call("api/me", a)).json()).local, true);
  assert.equal(
    (await call("api/login", {}, { ...cred, password: "a wrong password" }))
      .status,
    401,
  );
  assert.equal((await call("api/register", {}, cred)).status, 409);
  assert.equal((await call("api/login", {}, cred)).status, 200);
  assert.equal((await call("api/code", {}, {})).status, 401);
  assert.equal(
    (await call("api/code", { ...a, origin: "https://other.invalid" }, {}))
      .status,
    403,
  );
  const code = await (await call("api/code", a, {})).json();
  const phone = {
    "X-Knight-Device": (await (await call("api/pair", {}, code)).json()).key,
  };
  assert.equal((await call("api/pair", {}, code)).status, 401);
  const correction = {
    before: Array(64).fill(""),
    after: ["wK", ...Array(63).fill("")],
    version: "3.1",
    kind: "scan",
    mode: "auto",
    consent: true,
  };
  const report = (v) => call("api/device/report", phone, v);
  assert.equal((await report(correction)).status, 403);
  await call("api/device/privacy", phone, { reports: true, photos: false });
  assert.equal((await report(correction)).status, 200);
  const same = { ...correction, kind: "compare", after: correction.before };
  assert.equal((await report(same)).status, 400);
  assert.equal(
    (await report({ ...same, reason: "unexpected data" })).status,
    400,
  );
  const match = await (
    await report({ ...same, reason: "Camera shifted" })
  ).json();
  assert.equal(
    sql.prepare("SELECT reason FROM corrections WHERE id=?").get(match.id)
      .reason,
    "Camera shifted",
  );
  const pic = {
    ...correction,
    photo: btoa("\xff\xd8\xff" + "a".repeat(500) + "\xff\xd9"),
    photoConsent: true,
  };
  assert.equal((await report(pic)).status, 403);
  await call("api/device/privacy", phone, { reports: true, photos: true });
  const { id } = await (await report(pic)).json();
  const img = "api/image?id=" + id;
  assert.equal((await call(img, a)).status, 200);
  assert.equal((await call(img, user)).status, 404);
  assert.equal((await call("api/inbox", user)).status, 403);
  assert.equal((await call("api/review", user, { id })).status, 403);
  assert.equal((await call("api/review", admin, { id })).status, 200);
  assert.equal(files.size, 0);
  const both = {
    ...pic,
    media: "both",
    boardConsent: true,
    uiConsent: true,
    photoConsent: false,
  };
  assert.equal((await report(both)).status, 403);
  await call("api/device/privacy", phone, {
    reports: true,
    photos: false,
    uiClip: true,
  });
  assert.equal((await report(both)).status, 403);
  assert.equal((await report(pic)).status, 403);
  const ui = await (
    await report({ ...both, media: "ui", boardConsent: false })
  ).json();
  assert.ok(ui.id);
  await call("api/device/privacy", phone, {
    reports: true,
    photos: false,
    boardClip: true,
    uiClip: true,
  });
  assert.equal((await report({ ...both, uiConsent: false })).status, 403);
  const recording = await (await report(both)).json();
  assert.equal(
    sql.prepare("SELECT media FROM corrections WHERE id=?").get(recording.id)
      .media,
    "both",
  );
  assert.equal((await call("api/image?id=" + recording.id, user)).status, 404);
  await call("api/review", admin, { id: recording.id });
  assert.equal((await call("api/image?id=" + recording.id, a)).status, 404);
  await call("api/device/privacy", phone, { reports: true, photos: true });
  assert.equal((await report(both)).status, 403);
  const again = await (await report(pic)).json();
  assert.ok(again.id);
  sql.exec("UPDATE corrections SET expires=1 WHERE image IS NOT NULL");
  assert.equal((await call("api/image?id=" + again.id, admin)).status, 404);
  assert.equal((await call("api/expire", {}, {})).status, 200);
  assert.equal(files.size, 0);
  const game = { fen: "", moves: ["e2e4", "c7c5"], clock: "10 + 0" };
  assert.equal(
    (await call("api/device/game", phone, { ...game, moves: ["e2e5"] })).status,
    400,
  );
  for (let i = 0; i < 2; i++)
    assert.equal((await call("api/device/game", phone, game)).status, 200);
  assert.equal((await (await call("api/me", user)).json()).games.length, 0);
  assert.equal((await (await call("api/me", a)).json()).games.length, 1);
  assert.equal((await call("api/unlink", a, {})).status, 200);
  assert.equal((await report(correction)).status, 401);
  assert.equal(
    (await call("api/delete-account", a, { confirm: true })).status,
    200,
  );
  for (const t of [
    "logins",
    "sessions",
    "profiles",
    "games",
    "corrections",
    "devices",
  ])
    assert.equal(sql.prepare("SELECT count(*) AS n FROM " + t).get().n, 0);
});
test("Release downloads include the length and handle valid, stale and invalid ranges", async () => {
  const data = new TextEncoder().encode("abcdefg");
  let reads = 0;
  const store = env.BUCKET;
  const obj = {
    size: 7,
    customMetadata: { id: "hash", version: "3.1.1" },
    etag: "tag",
  };
  const bucket = {
    head: async () => obj,
    get: async (k, options) => {
      reads++;
      assert.equal(k, "current/apk");
      if (options) assert.equal(options.onlyIf.etagMatches, "tag");
      const range = options?.range;
      return {
        ...obj,
        body: range
          ? data.slice(range.offset, range.offset + range.length)
          : data,
      };
    },
  };
  env.BUCKET = bucket;
  try {
    let r = await call("download");
    assert.equal(r.headers.get("content-length"), "7");
    assert.equal(r.headers.get("accept-ranges"), "bytes");
    assert.equal(await r.text(), "abcdefg");
    assert.equal(reads, 1);
    // The alternate route always responds with the entire signed file even
    // when the client sends a Range header.
    for (const headers of [
      {},
      { range: "bytes=2-" },
      { range: "bytes=1-3", "if-range": '"hash"' },
    ]) {
      const file = await call("download/single", headers);
      assert.equal(file.status, 200);
      assert.equal(file.headers.get("accept-ranges"), "none");
      assert.equal(file.headers.get("content-length"), "7");
      assert.equal(file.headers.get("etag"), '"hash"');
      assert.equal(file.headers.get("content-range"), null);
      assert.equal(await file.text(), "abcdefg");
    }
    const head = await worker.fetch(
      new Request(origin + "/download/single", { method: "HEAD" }),
      env,
      { waitUntil() {} },
    );
    assert.equal(head.status, 200);
    assert.equal(head.headers.get("accept-ranges"), "none");
    assert.equal(head.headers.get("content-length"), "7");
    assert.equal(await head.text(), "");
    assert.equal(reads, 4);
    for (const [range, text, contentRange] of [
      ["bytes=1-3", "bcd", "bytes 1-3/7"],
      ["bytes=4-", "efg", "bytes 4-6/7"],
      ["bytes=-2", "fg", "bytes 5-6/7"],
      ["bytes=6-90", "g", "bytes 6-6/7"],
    ]) {
      r = await call("download", { range, "if-range": '"hash"' });
      assert.equal(r.status, 206);
      assert.equal(r.headers.get("content-range"), contentRange);
      assert.equal(r.headers.get("content-length"), String(text.length));
      assert.equal(await r.text(), text);
    }
    r = await call("download", { range: "bytes=4-", "if-range": '"old"' });
    assert.equal(r.status, 200);
    assert.equal(await r.text(), "abcdefg");
    assert.equal((await call("download", { range: "bytes=7-" })).status, 416);
    assert.equal(
      (await call("download", { "if-none-match": '"hash"' })).status,
      304,
    );
  } finally {
    env.BUCKET = store;
  }
});
test("Installer routes only to a matching public release and otherwise falls back", async (t) => {
  const original = env.BUCKET;
  const id = "a".repeat(64);
  env.BUCKET = {
    head: async () => ({ size: 42, customMetadata: { version: "3.2", id } }),
  };
  const url =
    "https://github.com/masterclaudecoder/knightspeed/releases/download/v3.2/Knightspeed-3.2.apk";
  const asset = {
    state: "uploaded",
    size: 42,
    name: "Knightspeed-3.2.apk",
    browser_download_url: url,
    digest: "sha256:" + id,
  };
  let reply;
  t.mock.method(globalThis, "fetch", async (address, init) => {
    assert.equal(
      address,
      "https://api.github.com/repos/masterclaudecoder/knightspeed/releases/tags/v3.2",
    );
    assert.deepEqual(Object.keys(init.headers).sort(), [
      "accept",
      "user-agent",
    ]);
    if (!reply) throw Error("offline");
    return reply;
  });
  try {
    for (const failure of [
      null,
      new Response("", { status: 404 }),
      Response.json({
        tag_name: "v3.2",
        assets: [{ ...asset, digest: "sha256:wrong" }],
      }),
      Response.json({ tag_name: "v3.2", draft: true, assets: [asset] }),
    ]) {
      reply = failure;
      assert.equal((await call("get")).headers.get("location"), "/download");
    }
    reply = Response.json({ tag_name: "v3.2", assets: [asset] });
    const r = await call("get");
    assert.equal(r.status, 302);
    assert.equal(r.headers.get("location"), url);
  } finally {
    env.BUCKET = original;
  }
});
test("Phone login replaces the previous device without inheriting consent", async () => {
  const cred = { name: "Pilot", password: "A private example password" };
  const res = await call("api/native-register", {}, cred);
  assert.equal(res.headers.get("set-cookie"), null);
  const phone = { "X-Knight-Device": (await res.json()).key };
  assert.equal(phone["X-Knight-Device"].length, 72);
  assert.deepEqual(await (await call("api/device/profile", phone, {})).json(), {
    ok: true,
    name: cred.name,
  });
  assert.equal(
    (await call("api/device/privacy", phone, { reports: true, photos: true }))
      .status,
    200,
  );
  const next = await call("api/native-login", {}, cred);
  assert.equal(next.status, 200);
  assert.equal((await call("api/device/profile", phone, {})).status, 401);
  assert.equal(
    (await call("api/device/privacy", phone, { reports: true, photos: true }))
      .status,
    401,
  );
  const current = { "X-Knight-Device": (await next.json()).key };
  assert.equal(
    (await call("api/device/report", current, { consent: true })).status,
    403,
  );
  assert.equal((await call("api/device/unlink", current, {})).status, 200);
});
test("Guest consent, no photos, no linking and scheduled expiry", async () => {
  const v = {
    kind: "scan",
    version: "3.3",
    mode: "auto",
    before: Array(64).fill(""),
    after: ["wQ", ...Array(63).fill("")],
  };
  const send = (extra) => call("api/guest", {}, { ...v, ...extra });
  assert.equal((await send({})).status, 403);
  assert.equal((await send({ consent: true, photo: "photo" })).status, 403);
  assert.equal((await send({ consent: true })).status, 200);
  const count = () =>
    sql
      .prepare(
        "SELECT COUNT(*) AS n FROM corrections WHERE owner='guest' AND image IS NULL",
      )
      .get().n;
  assert.equal(count(), 1);
  sql.exec("UPDATE corrections SET created=1 WHERE owner='guest'");
  await call("api/expire", {}, {});
  assert.equal(count(), 0);
});
test("Known public 4.0.2 APK gets the fast link only for the verified file", async (t) => {
  const original = env.BUCKET;
  const item = {
    size: 156322365,
    customMetadata: {
      version: "4.0.2",
      id: "8ad869c79a4a8bdd9e91dfd987f471545e451714de0dfbf92b8e9837484599b6",
    },
  };
  env.BUCKET = { head: async () => item };
  t.mock.method(globalThis, "fetch", async () => {
    throw Error("offline");
  });
  try {
    assert.equal(
      (await call("get")).headers.get("location"),
      "https://github.com/masterclaudecoder/knightspeed/releases/download/v4.0.2/Knightspeed-4.0.2.apk",
    );
    item.size--;
    assert.equal((await call("get")).headers.get("location"), "/download");
    item.size++;
    item.customMetadata.id = "b".repeat(64);
    assert.equal((await call("get")).headers.get("location"), "/download");
  } finally {
    env.BUCKET = original;
  }
});
