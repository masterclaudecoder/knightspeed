const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 393, height: 852 } });
    p.setDefaultTimeout(5000);
    p.on("pageerror", console.error);
    await p.addInitScript(() => {
      window.sent = [];
      let paired = false;
      window.KnightCloud = {
        paired: () => paired,
        visit() {},
        post(id, a, d) {
          sent.push([a, JSON.parse(d)]);
          if (a === "pair" || a.startsWith("native-")) paired = true;
          if (a === "unlink") paired = false;
          setTimeout(() => window.ksReply(id, ""), 20);
        },
      };
    });
    await p.goto("http://127.0.0.1:3123");
    await p.click("#seats [data-seat=w]");
    const click = (s) => p.click(s);
    const settings = async () => {
      await click("#settings");
      await click("#cloudPanel summary");
    };
    await settings();
    assert(!(await p.isChecked("#ksGuest")));
    await p.check("#ksGuest");
    assert.equal(await p.evaluate(() => localStorage.guestSharing), "yes");
    await p.fill("#ksCode", "abcd 1234 5678");
    await click("#ksPair");
    await p.waitForSelector("#ksReports");
    assert(!(await p.isChecked("#ksReports")));
    assert(await p.isDisabled("#ksPhotos"));
    assert(await p.isDisabled("#ksSave"));
    await click("#ksReports");
    assert(!(await p.isChecked("#ksBoardClip")));
    assert(!(await p.isChecked("#ksUIClip")));
    await click("#ksBoardClip");
    await p.waitForFunction(() => localStorage.shareBoardClip === "yes");
    await click("#ksUIClip");
    await p.waitForFunction(() => localStorage.shareUIClip === "yes");
    await click("#ksPhotos");
    await p.waitForFunction(() => localStorage.sharePhotos === "yes");
    await click("#ksReports");
    await p.waitForFunction(
      () =>
        !localStorage.shareReports &&
        !localStorage.sharePhotos &&
        !localStorage.shareUIClip &&
        !localStorage.shareBoardClip,
    );
    await click("#close");
    await click("nav button:nth-child(2)");
    await click("[data-s=e2]");
    await click("[data-s=e4]");
    await p.waitForTimeout(500);
    await settings();
    await click("#ksSave");
    await p.waitForFunction(
      () => document.querySelector("#ksInfo").textContent === "Replay saved",
    );
    await click("#ksUnlink");
    await p.waitForSelector("#ksPair");
    const sent = await p.evaluate(() => window.sent);
    assert.deepEqual(
      sent.map((s) => s[0]),
      [
        "pair",
        "privacy",
        "privacy",
        "privacy",
        "privacy",
        "privacy",
        "game",
        "unlink",
      ],
    );
    await p.fill("#ksName", "PlayerTest");
    await p.fill("#ksPass", "Local Test Password");
    await click("#ksLogin");
    await p.waitForSelector("#ksReports");
    assert(!(await p.isChecked("#ksReports")));
    assert.equal(await p.evaluate(() => localStorage.guestSharing), undefined);
    assert.equal(await p.evaluate(() => sent.at(-1)[0]), "native-login");
    assert.deepEqual(sent[6][1].moves, ["e2e4"]);
    assert.deepEqual(sent[5][1], {
      reports: false,
      photos: false,
      boardClip: false,
      uiClip: false,
    });
    console.log(
      "Mock Android bridge: pairing, opt-in, revocation, explicit replay and unlink passed",
    );
  } finally {
    await browser.close();
  }
})();
