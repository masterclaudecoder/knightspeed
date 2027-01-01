import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import vm from "node:vm";
import worker from "../dist/server/index.js";

const asset = (path) =>
  worker.fetch(
    new Request("https://test.site/" + path),
    {},
    { waitUntil() {} },
  );
async function page(me, hash = "") {
  const { document } = parseHTML(await (await asset("")).text());
  const $ = (s) => document.querySelector(s);
  const events = {},
    location = { hash };
  const window = {
    scrollTo() {},
    addEventListener(key, fn) {
      events[key] = fn;
    },
  };
  $("#modal").close = () => ($("#modal").open = false);
  $("#modal").showModal = () => ($("#modal").open = true);
  const fetch = async (p, opts) => {
    if (p === "/api/delete-game")
      me.games = me.games.filter((g) => g.id !== JSON.parse(opts.body).id);
    if (p === "/api/release") return Response.json({ size: 80947028 });
    return Response.json(p === "/api/me" ? me : []);
  };
  vm.runInNewContext(await (await asset("ui.js")).text(), {
    document,
    window,
    location,
    fetch,
    setInterval,
    clearInterval,
    setTimeout,
    clearTimeout,
    console,
  });
  await new Promise((r) => setImmediate(r));
  return {
    document,
    $,
    go(h) {
      location.hash = h;
      events.hashchange();
    },
  };
}
test("Public download and setup guide render before authentication", async () => {
  const html = await (await asset("")).text();
  assert.match(html, /Track moves/);
  assert.match(html, /Download for Android/);
  assert.match(html, /Set up your camera/);
  const img = await asset("knight.webp");
  assert.equal(img.headers.get("content-type"), "image/webp");
  assert.equal(
    Buffer.from(await img.arrayBuffer()).toString("ascii", 8, 12),
    "WEBP",
  );
  assert.doesNotMatch(
    await (await asset("ui.js")).text(),
    /Opera Game|Paul Morphy|Sample game/,
  );
  const { go, $ } = await page({ signedIn: false });
  assert.equal($(".install").getAttribute("href"), "/get");
  assert.equal($(".alternate").getAttribute("href"), "/download/single");
  assert.equal($(".fileSize").textContent, "77.2 MiB");
  go("#setup");
  for (const [corner, targets] of Object.entries({
    a8: ["g2", "h2"],
    h8: ["a2", "b2"],
    a1: ["g7", "h7"],
    h1: ["a7", "b7"],
  })) {
    $('[data-corner="' + corner + '"]').onclick();
    assert.equal($(".corners [aria-pressed=true]").dataset.corner, corner);
    assert.deepEqual(
      Array.from(
        $("#placementBoard").querySelectorAll(".last"),
        (t) => t.title,
      ),
      targets,
    );
    assert.ok($("#pawnTip").textContent.includes(targets.join(" and ")));
  }
  go("#replays");
  assert.ok($("#sign"));
  assert.equal($("#position"), null);
  go("#home");
  assert.ok($(".hero"));
  go("#reports");
  assert.ok($("#sign"));
  go("");
  assert.ok($(".guide"));
});
test("Empty replay lists distinguish paired and unpaired phones", async () => {
  for (const phone of [null, { paired: 123 }]) {
    const { $ } = await page({ signedIn: true, phone, games: [] }, "#replays");
    assert.match($("#main").textContent, /No saved games yet/);
    assert.ok(phone ? $("#refresh") : $('.emptyLibrary a[href="#account"]'));
    assert.equal($("#library"), null);
  }
});
test("Only actual saved games are selectable, with no fallback after last deletion", async () => {
  const me = {
    signedIn: true,
    games: [
      {
        id: "one",
        created: Date.now(),
        clock: "10 + 0",
        moves: "e2e4 e7e5",
        outcome: "Unfinished",
      },
    ],
  };
  const { $, go, document } = await page(me, "#replays");
  assert.equal(document.querySelectorAll(".tile").length, 64);
  $("#library").onclick();
  assert.equal(document.querySelectorAll("[data-game]").length, 1);
  assert.equal($("[data-game]").dataset.game, "one");
  $("#close").onclick();
  $("#deleteGame").onclick();
  await $("#yes").onclick({ currentTarget: $("#yes") });
  assert.equal(me.games.length, 0);
  assert.ok($(".emptyLibrary"));
  go("#home");
  go("#replays");
  assert.ok($(".emptyLibrary"));
});
test("Hint walkthrough and branded sign in", async () => {
  const { $ } = await page({ signedIn: false });
  $("#tryHint").onclick();
  assert.equal($("#example").querySelectorAll(".tile").length, 64);
  $("#hintAction").onclick();
  assert.match($("#comment").textContent, /c3 to d5/);
  $("#hintAction").onclick();
  assert.match($("#comment").textContent, /queen.*rook/);
  $("#close").onclick();
  $("#account").onclick();
  assert.ok($(".chatgpt svg"));
  assert.ok($("#login input[name='password']"));
});
