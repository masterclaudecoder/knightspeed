import { identity, login, tidy } from "./login.js";
import {
  query,
  all,
  pairCode,
  pair,
  saveCorrection,
  saveGame,
  purge,
  hash,
  eraseImage,
  listReports,
  requireThat as check,
} from "./records.js";
const headers = {
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
};
const json = (v, s = 200) => Response.json(v, { status: s, headers });
const response = (body, type, extra = {}) =>
  new Response(body, {
    headers: { ...headers, "content-type": type, ...extra },
  });
const auth = (r) => r.headers.get("oai-authenticated-user-id");
const reviewer = (r, e) =>
  !!auth(r) &&
  !!e.REVIEWER &&
  r.headers.get("oai-authenticated-user-email")?.toLowerCase() ===
    e.REVIEWER.toLowerCase();
const bytes = (s) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
const as64 = (raw) => {
  let s = "";
  for (let i = 0; i < raw.length; i += 4096)
    s += String.fromCharCode(...raw.subarray(i, i + 4096));
  return btoa(s);
};
async function body(r) {
  check(
    r.method === "POST" &&
      r.headers.get("content-type")?.startsWith("application/json"),
    405,
  );
  check(+r.headers.get("content-length") <= 104000, 413);
  const t = await r.text();
  check(t.length <= 104000, 413);
  const v = JSON.parse(t);
  check(v && typeof v === "object" && !Array.isArray(v));
  return v;
}
async function findReport(e, id, owner) {
  const row = await query(
    e,
    "SELECT * FROM corrections WHERE id=?",
    id,
  ).first();
  check(row && (!owner || owner === row.owner), 404, "Report unavailable");
  return row;
}
async function photo(e, row) {
  check(row.image && row.expires > Date.now(), 404, "Image expired");
  const f = await e.BUCKET.get(row.image);
  check(f, 404);
  return f;
}
const reviewTools = [
  [
    "pending_corrections",
    "List up to 100 unreviewed Knightspeed camera corrections, without account identity.",
  ],
  [
    "inspect_correction",
    "Read one correction with original and corrected squares (a8 through h1) and the optional board image.",
  ],
  [
    "finish_correction",
    "Mark one correction reviewed and permanently remove its board photo after analysis.",
  ],
];
async function mcp(r, e) {
  const v = await body(r);
  const rpc = (result) => json({ jsonrpc: "2.0", id: v.id, result });
  if (v.method === "server/discover")
    return rpc({
      supportedVersions: ["2026-07-28"],
      capabilities: { tools: {} },
    });
  if (v.method === "initialize")
    return rpc({
      protocolVersion: v.params.protocolVersion,
      serverInfo: { name: "Knightspeed", version: "3.1" },
      capabilities: { tools: {} },
    });
  if (v.method === "tools/list")
    return rpc({
      tools: reviewTools.map(([name, description], i) => ({
        name,
        description,
        inputSchema: {
          type: "object",
          properties: i ? { id: { type: "string" } } : {},
          required: i ? ["id"] : [],
          additionalProperties: false,
        },
        annotations: {
          readOnlyHint: i !== 2,
          destructiveHint: i === 2,
          openWorldHint: false,
        },
      })),
    });
  if (v.method?.startsWith("notifications/"))
    return new Response(null, { status: 202 });
  if (v.method !== "tools/call")
    return json({
      jsonrpc: "2.0",
      id: v.id,
      error: { code: -32601, message: "Unknown operation" },
    });
  const txt = (value) => ({ type: "text", text: JSON.stringify(value) });
  try {
    check(reviewer(r, e), 403);
    const { name, arguments: args } = v.params;
    if (name === "pending_corrections")
      return rpc({
        content: [
          txt((await listReports(e, null)).map(({ before, after, ...a }) => a)),
        ],
      });
    const row = await findReport(e, args.id);
    if (name === "finish_correction") {
      await eraseImage(e, row);
      return rpc({ content: [txt({ reviewed: true })] });
    }
    check(name === "inspect_correction");
    const content = [
      txt({
        kind: row.kind,
        mode: row.mode,
        version: row.version,
        before: JSON.parse(row.prior),
        after: JSON.parse(row.corrected),
      }),
    ];
    if (row.image && row.expires > Date.now())
      content.push({
        type: "image",
        mimeType: "image/jpeg",
        data: as64(new Uint8Array(await (await photo(e, row)).arrayBuffer())),
      });
    return rpc({ content });
  } catch {
    return rpc({
      isError: true,
      content: [txt("Owner access required or report unavailable")],
    });
  }
}
// Only the current release is addressable. Each part is immutable during a download.
async function release(r, e, path) {
  const b = e.BUCKET;
  if (path === "/api/publish") {
    check(
      r.method === "POST" &&
        e.RELEASE_KEY &&
        r.headers.get("X-Release-Key") === e.RELEASE_KEY,
      403,
    );
    const { searchParams: q } = new URL(r.url);
    const kind = q.get("kind"),
      id = q.get("id"),
      index = Number(q.get("part"));
    check(["apk", "source"].includes(kind) && /^[a-f0-9]{64}$/.test(id));
    const key = "build/" + kind + "/" + id + "/";
    if (q.has("part")) {
      check(Number.isInteger(index) && index >= 0 && index < 64);
      const part = await r.arrayBuffer();
      check(part.byteLength > 0 && part.byteLength <= 4194304);
      await b.put(key + index, part);
      return json({ ok: true });
    }
    const { count, size, version } = await body(r);
    check(
      count === Math.ceil(size / 4194304) &&
        count <= 64 &&
        count > 0 &&
        version === "3.1",
    );
    let total = 0;
    for (let i = 0; i < count; i++) {
      const part = await b.head(key + i);
      check(part);
      total += part.size;
    }
    check(total === size);
    const previous = await b.get("latest/" + kind);
    await b.put(
      "latest/" + kind,
      JSON.stringify({ id, key, count, size, version }),
    );
    if (previous) {
      const old = await previous.json();
      if (old.id !== id)
        await b.delete(
          Array.from({ length: old.count }, (_, i) => old.key + i),
        );
    }
    return json({ ok: true, id, size });
  }
  const kind = path === "/source" ? "source" : "apk";
  const obj = await b.get("latest/" + kind);
  check(obj, 503, "Build is being uploaded");
  const meta = await obj.json();
  if (path === "/api/release")
    return json({ version: meta.version, size: meta.size, sha256: meta.id });
  let i = 0;
  const stream =
    r.method === "HEAD"
      ? null
      : new ReadableStream({
          async pull(controller) {
            if (i >= meta.count) return controller.close();
            const chunk = await b.get(meta.key + i++);
            if (!chunk) throw Error("Missing part");
            controller.enqueue(new Uint8Array(await chunk.arrayBuffer()));
          },
        });
  return response(
    stream,
    kind === "apk"
      ? "application/vnd.android.package-archive"
      : "application/zip",
    {
      "content-disposition":
        'attachment; filename="Knightspeed-' +
        meta.version +
        (kind === "apk" ? ".apk" : "-source.zip") +
        '"',
      "content-length": String(meta.size),
    },
  );
}
async function handle(r, e, ctx) {
  const url = new URL(r.url),
    p = url.pathname;
  const q = (...args) => query(e, ...args);
  if (p === "/") {
    ctx.waitUntil(purge(e).catch(() => {}));
    return response(
      ASSETS.html.replace("<!--logo-->", ASSETS.logo),
      "text/html;charset=utf-8",
      {
        "content-security-policy":
          "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'",
      },
    );
  }
  if (p === "/knight.svg") return response(ASSETS.logo, "image/svg+xml");
  if (p === "/ui.js")
    return response(ASSETS.app, "text/javascript;charset=utf-8");
  if (p === "/style.css") return response(ASSETS.css, "text/css;charset=utf-8");
  if (p === "/licenses")
    return response(ASSETS.licenses, "text/plain;charset=utf-8");
  if (Object.hasOwn(ASSETS.images, p.slice(1)))
    return response(
      bytes(ASSETS.images[p.slice(1)]),
      p.endsWith("woff2")
        ? "font/woff2"
        : p.endsWith(".webp")
          ? "image/webp"
          : "image/png",
      { "cache-control": "public,max-age=86400" },
    );
  if (["/api/publish", "/download", "/source", "/api/release"].includes(p))
    return release(r, e, p);
  if (p === "/mcp") return mcp(r, e);
  if (p === "/api/expire") {
    check(r.method === "POST", 405);
    await tidy(e);
    return json({ removed: await purge(e) });
  }
  if (p === "/api/expiry-status")
    return json({
      clean: !(await q(
        "SELECT 1 FROM corrections WHERE expires<=? LIMIT 1",
        Date.now(),
      ).first()),
    });
  if (p === "/api/pair") return json(await pair(e, (await body(r)).code));
  if (p.startsWith("/api/device/")) {
    const token = r.headers.get("X-Knight-Device");
    check(token?.length === 72, 401);
    const device = await q(
      "SELECT * FROM devices WHERE credential=?",
      await hash(token),
    ).first();
    check(device, 401, "Pair again");
    const v = await body(r);
    if (p === "/api/device/game")
      return json(await saveGame(e, device.owner, v));
    if (p === "/api/device/report") {
      ctx.waitUntil(purge(e).catch(() => {}));
      return json(await saveCorrection(e, device, v));
    }
    if (p === "/api/device/privacy") {
      check(typeof v.reports === "boolean" && typeof v.photos === "boolean");
      await q(
        "UPDATE devices SET reports=?, photos=? WHERE credential=?",
        +v.reports,
        +(v.reports && v.photos),
        device.credential,
      ).run();
      return json({ ok: true });
    }
    if (p === "/api/device/unlink") {
      await q(
        "DELETE FROM devices WHERE credential=?",
        device.credential,
      ).run();
      return json({ ok: true });
    }
    check(false, 404);
  }
  if (["/api/register", "/api/login", "/api/logout"].includes(p)) {
    check(r.headers.get("origin") === url.origin, 403);
    return login(r, e, p, await body(r));
  }
  const { owner: user, local } = await identity(r, e);
  if (p === "/api/me" && !user) return json({ signedIn: false });
  check(user, 401, "Sign in");
  const admin = !local && reviewer(r, e);
  if (p === "/api/me") {
    const profile = await q(
      "SELECT name FROM profiles WHERE owner=?",
      user,
    ).first();
    const phone = await q(
      "SELECT paired,reports,photos FROM devices WHERE owner=?",
      user,
    ).first();
    const games = await all(
      q(
        "SELECT id,created,fen,moves,clock,outcome FROM games WHERE owner=? ORDER BY created DESC LIMIT 200",
        user,
      ),
    );
    return json({ signedIn: true, admin, local, profile, phone, games });
  }
  if (p === "/api/reports") return json(await listReports(e, user));
  if (p === "/api/inbox") {
    check(admin, 403);
    return json(await listReports(e, null));
  }
  if (p === "/api/image")
    return response(
      (
        await photo(
          e,
          await findReport(e, url.searchParams.get("id"), admin ? null : user),
        )
      ).body,
      "image/jpeg",
    );
  check(r.headers.get("origin") === url.origin, 403);
  const v = await body(r);
  if (p === "/api/profile") {
    check(typeof v.name === "string" && v.name.trim() && v.name.length <= 30);
    await q(
      "INSERT INTO profiles VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET name=excluded.name",
      user,
      v.name.trim(),
      Date.now(),
    ).run();
  } else if (p === "/api/code") return json(await pairCode(e, user));
  else if (p === "/api/unlink")
    await q("DELETE FROM devices WHERE owner=?", user).run();
  else if (p === "/api/delete-game")
    await q("DELETE FROM games WHERE owner=? AND id=?", user, v.id).run();
  else if (p === "/api/review") {
    check(admin, 403);
    await eraseImage(e, await findReport(e, v.id));
  } else if (p === "/api/delete-report") {
    const row = await findReport(e, v.id, user);
    if (row.image) await e.BUCKET.delete(row.image);
    await q("DELETE FROM corrections WHERE owner=? AND id=?", user, v.id).run();
  } else if (p === "/api/delete-account") {
    check(v.confirm === true);
    await q("DELETE FROM devices WHERE owner=?", user).run();
    const photos = await all(
      q(
        "SELECT image FROM corrections WHERE owner=? AND image IS NOT NULL",
        user,
      ),
    );
    if (photos.length) await e.BUCKET.delete(photos.map((x) => x.image));
    await e.DB.batch(
      ["profiles", "games", "corrections", "sessions", "logins"].map((t) =>
        q("DELETE FROM " + t + " WHERE owner=?", user),
      ),
    );
  } else check(false, 404);
  return json({ ok: true });
}
export default {
  async fetch(r, e, ctx) {
    try {
      return await handle(r, e, ctx);
    } catch (err) {
      const status =
        err.status ||
        ((err.message || "").includes("Invalid move") ||
        err.message?.includes("Invalid FEN") ||
        err instanceof SyntaxError
          ? 400
          : 500);
      return json(
        {
          error: err.status
            ? err.message
            : status === 400
              ? "Invalid game or request"
              : "Request unavailable",
        },
        status,
      );
    }
  },
};
