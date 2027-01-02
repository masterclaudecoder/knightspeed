import { identity, login, tidy, allow } from "./login.js";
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
async function body(r, limit = 104000) {
  check(
    r.method === "POST" &&
      r.headers.get("content-type")?.startsWith("application/json"),
    405,
  );
  check(+r.headers.get("content-length") <= limit, 413);
  const t = await r.text();
  check(t.length <= limit, 413);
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
    "Read one correction with original and corrected squares (a8 through h1) and the optional photo or 12-frame replay.",
  ],
  [
    "finish_correction",
    "Mark one correction reviewed and permanently remove its board photo or replay after analysis.",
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
      serverInfo: { name: "Knightspeed", version: "4.1" },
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
        reason: row.reason,
        replay:
          row.image && row.expires > Date.now() && row.media
            ? {
                type: row.media,
                columns: 3,
                rows: 4,
                fps: 3,
                order: "left to right, oldest first",
              }
            : null,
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
// Upload in bounded parts. Store the finished file and release metadata together
// so normal downloads take one bucket read and have a known length.
const partSize = 4194304;
const fileKey = (kind) => "current/" + kind;
function joinParts(bucket, key, count, size) {
  let index = 0;
  const stream = new ReadableStream({
    async pull(controller) {
      if (index >= count) return controller.close();
      const chunk = await bucket.get(key + index++);
      if (!chunk) throw Error("Missing part");
      const data = await chunk.arrayBuffer();
      if (data.byteLength !== Math.min(partSize, size - (index - 1) * partSize))
        throw Error("Wrong part length");
      controller.enqueue(new Uint8Array(data));
    },
  });
  const pipe = new FixedLengthStream(size);
  const pumped = stream.pipeTo(pipe.writable);
  return { stream: pipe.readable, pumped };
}
async function publish(r, e) {
  check(
    r.method === "POST" &&
      e.RELEASE_KEY &&
      r.headers.get("X-Release-Key") === e.RELEASE_KEY,
    403,
  );
  const b = e.BUCKET,
    q = new URL(r.url).searchParams;
  const kind = q.get("kind"),
    id = q.get("id"),
    index = Number(q.get("part"));
  check(["apk", "source"].includes(kind) && /^[a-f0-9]{64}$/.test(id));
  const key = "build/" + kind + "/" + id + "/";
  if (q.has("part")) {
    check(Number.isInteger(index) && index >= 0 && index < 64);
    check(+r.headers.get("content-length") <= partSize, 413);
    const part = await r.arrayBuffer();
    check(part.byteLength > 0 && part.byteLength <= partSize);
    await b.put(key + index, part);
    return json({ ok: true });
  }
  const { count, size, version } = await body(r);
  check(
    Number.isSafeInteger(size) &&
      count === Math.ceil(size / partSize) &&
      count <= 64 &&
      count > 0 &&
      version === "4.1",
  );
  const latest = fileKey(kind);
  const current = await b.head(latest);
  if (current?.customMetadata?.id !== id || current.size !== size) {
    const { stream, pumped } = joinParts(b, key, count, size);
    const [file] = await Promise.all([
      b.put(latest, stream, { sha256: id, customMetadata: { version, id } }),
      pumped,
    ]);
    check(file?.size === size, 500);
  }
  await b.delete(Array.from({ length: count }, (_, i) => key + i));
  // Retire storage used by the original release after the new file is live.
  const legacy = await b.get("latest/" + kind);
  if (legacy) {
    const old = await legacy.json();
    await b.delete([
      ...Array.from({ length: old.count }, (_, i) => old.key + i),
      "latest/" + kind,
    ]);
  }
  return json({ ok: true, id, size });
}
function byteRange(value, size) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const offset = match[1]
    ? Number(match[1])
    : Math.max(0, size - Number(match[2]));
  const last =
    match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    offset >= size ||
    last < offset
  )
    return null;
  return { offset, length: last - offset + 1 };
}
// Do not send a player to a private release or an APK from a different
// build. This request is anonymous and carries no player or device data.
let verifiedAsset;
async function githubDownload(file) {
  const { version, id } = file.customMetadata;
  if (!/^\d+\.\d+(?:\.\d+)?$/.test(version) || !/^[a-f0-9]{64}$/.test(id))
    return;
  const repo = "masterclaudecoder/knightspeed";
  const tag = "v" + version;
  const name = "Knightspeed-" + version + ".apk";
  const url =
    "https://github.com/" + repo + "/releases/download/" + tag + "/" + name;
  // Verified by downloading the public v4.0.2 asset and comparing its SHA-256
  // with the signed local APK. A new build falls through to the live check.
  if (
    version === "4.0.2" &&
    file.size === 156322365 &&
    id === "8ad869c79a4a8bdd9e91dfd987f471545e451714de0dfbf92b8e9837484599b6"
  )
    return url;
  if (
    verifiedAsset?.id === id &&
    verifiedAsset.url === url &&
    verifiedAsset.until > Date.now()
  )
    return url;
  const controller = new AbortController();
  const fail = setTimeout(() => controller.abort(), 1900);
  try {
    const response = await fetch(
      "https://api.github.com/repos/" + repo + "/releases/tags/" + tag,
      {
        headers: {
          "user-agent": "Knightspeed-downloads",
          accept: "application/vnd.github+json",
        },
        redirect: "error",
        signal: controller.signal,
      },
    );
    if (!response.ok) return;
    const release = await response.json();
    if (release.draft || release.prerelease || release.tag_name !== tag) return;
    if (
      release.assets?.some(
        (a) =>
          a.name === name &&
          a.state === "uploaded" &&
          a.browser_download_url === url &&
          a.size === file.size &&
          a.digest === "sha256:" + id,
      )
    ) {
      verifiedAsset = { url, id, until: Date.now() + 300000 };
      return url;
    }
  } catch {
    // Network failures, API limits and timeouts use the local copy.
  } finally {
    clearTimeout(fail);
  }
}
async function release(r, e, path) {
  if (path === "/api/publish") return publish(r, e);
  check(r.method === "GET" || r.method === "HEAD", 405);
  const b = e.BUCKET,
    kind = path === "/source" ? "source" : "apk",
    key = fileKey(kind);
  if (path === "/get") {
    const current = await b.head(key);
    const link = current && (await githubDownload(current));
    return new Response(null, {
      status: 302,
      headers: { ...headers, location: link || "/download" },
    });
  }
  const head = r.method === "HEAD",
    info = path === "/api/release";
  // Some Android download managers launch several overlapping, open-ended
  // ranges. The optional single-stream URL serves one full file like the
  // private Cloud download. Keep resuming available on the regular URL.
  const single = path === "/download/single";
  const requestRange = !single && !head && !info && r.headers.get("range");
  const metadataOnly = head || info || requestRange;
  let file = metadataOnly ? await b.head(key) : await b.get(key);
  // Keep the prior build available until the first single-file upload completes.
  if (!file) {
    const obj = await b.get("latest/" + kind);
    check(obj, 503, "Build is being uploaded");
    const old = await obj.json();
    file = { size: old.size, customMetadata: old };
    if (!head && !info) {
      const combined = joinParts(b, old.key, old.count, old.size);
      combined.pumped.catch(() => {});
      file.body = combined.stream;
    }
  }
  const { version, id } = file.customMetadata,
    size = file.size,
    tag = '"' + id + '"';
  if (info) return json({ version, size, sha256: id });
  const h = {
    "content-type":
      kind === "apk"
        ? "application/vnd.android.package-archive"
        : "application/zip",
    "content-disposition":
      'attachment; filename="Knightspeed-' +
      version +
      (kind === "apk" ? ".apk" : "-source.zip") +
      '"',
    "cache-control": "public, max-age=0, must-revalidate, no-transform",
    "x-content-type-options": "nosniff",
    "content-length": String(size),
    etag: tag,
  };
  if (file.etag) h["accept-ranges"] = single ? "none" : "bytes";
  if (!requestRange && r.headers.get("if-none-match") === tag)
    return new Response(null, {
      status: 304,
      headers: { etag: tag, "cache-control": h["cache-control"] },
    });
  let status = 200;
  if (requestRange && file.etag) {
    const validator = r.headers.get("if-range");
    const range =
      (!validator || validator === tag) && byteRange(requestRange, size);
    if (range === null)
      return new Response(null, {
        status: 416,
        headers: {
          "content-range": "bytes */" + size,
          "accept-ranges": "bytes",
        },
      });
    const options = { onlyIf: { etagMatches: file.etag } };
    if (range) {
      options.range = range;
      h["content-range"] =
        "bytes " +
        range.offset +
        "-" +
        (range.offset + range.length - 1) +
        "/" +
        size;
      h["content-length"] = String(range.length);
      status = 206;
    }
    file = await b.get(key, options);
    check(file?.body, 412, "File changed. Restart the download.");
  }
  return new Response(head ? null : file.body, {
    status,
    headers: h,
    encodeBody: "manual",
  });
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
  if (
    [
      "/api/publish",
      "/get",
      "/download",
      "/download/single",
      "/source",
      "/api/release",
    ].includes(p)
  )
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
  if (p === "/api/native-login" || p === "/api/native-register")
    return login(
      r,
      e,
      p.endsWith("login") ? "/api/login" : "/api/register",
      await body(r),
      true,
    );
  if (p === "/api/guest") {
    const v = await body(r);
    check(v.photo === undefined && v.photoConsent !== true, 403);
    const ip = r.headers.get("CF-Connecting-IP");
    if (ip) await allow(e, "guest:" + ip, 35);
    return json(
      await saveCorrection(e, { owner: "guest", reports: 1, photos: 0 }, v),
    );
  }
  if (p === "/api/pair") return json(await pair(e, (await body(r)).code));
  if (p.startsWith("/api/device/")) {
    const token = r.headers.get("X-Knight-Device");
    check(token?.length === 72, 401);
    const device = await q(
      "SELECT * FROM devices WHERE credential=?",
      await hash(token),
    ).first();
    check(device, 401, "Pair again");
    const v = await body(r, p === "/api/device/report" ? 430000 : 104000);
    if (p === "/api/device/profile") {
      const profile = await q(
        "SELECT name FROM profiles WHERE owner=?",
        device.owner,
      ).first();
      return json({ ok: true, name: profile?.name || "" });
    }
    if (p === "/api/device/game")
      return json(await saveGame(e, device.owner, v));
    if (p === "/api/device/report") {
      ctx.waitUntil(purge(e).catch(() => {}));
      return json(await saveCorrection(e, device, v));
    }
    if (p === "/api/device/privacy") {
      check(typeof v.reports === "boolean" && typeof v.photos === "boolean");
      await q(
        "UPDATE devices SET reports=?, photos=?, boardClip=?, uiClip=? WHERE credential=?",
        +v.reports,
        +(v.reports && v.photos),
        +(v.reports && v.boardClip === true),
        +(v.reports && v.uiClip === true),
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
      "SELECT paired,reports,photos,boardClip,uiClip FROM devices WHERE owner=?",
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
