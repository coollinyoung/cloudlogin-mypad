import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { X509Certificate } from "node:crypto";
import { webkit } from "playwright";
import plist from "../.local/board/node_modules/plist/index.js";
import {
  makeID,
  makeInvitation,
  registration,
} from "../tools/legacy-registration.mjs";
import { campus } from "../test/campus.mjs";
import { site, form } from "../test/harness.mjs";
import { version } from "../pilot/product.mjs";
import { Broker } from "../pilot/broker.mjs";
import { createProfile, exportProfile } from "../desktop/profile.mjs";
import { issue, inspect } from "../desktop/tls.mjs";
const ip = "10.1.17.100",
  origin = "https://" + ip + ":8943";
function pc(f, request = f.cloud) {
  const data = new Map();
  const vault = { read: (k) => data.get(k), write: (k, v) => data.set(k, v) };
  return {
    data,
    ...registration(vault, request, site),
    broker: () =>
      new Broker({ ...vault.read("host.bin"), origin }, f.cloud, site),
  };
}
function create(f, school = "學校甲") {
  const it = makeInvitation("IT"),
    id = makeID("sch");
  f.sql
    .prepare(
      "INSERT INTO pilot_campuses(id,school,setup_hash,expires) VALUES(?,?,?,?)",
    )
    .run(id, school, it.setup, Math.floor(Date.now() / 1000) + 86400);
  return { ...it, id };
}
async function ready(f, school) {
  const admin = pc(f),
    invite = create(f, school);
  await admin.activate(invite.code, true);
  return admin;
}
test("A public IPv4 grant belongs to one enabled PC and one exact HTTPS origin", async () => {
  const f = campus(),
    admin = await ready(f);
  const first = pc(f),
    other = pc(f);
  await first.activate((await admin.manage("invite", "一")).code);
  await other.activate((await admin.manage("invite", "二")).code);
  const h = first.data.get("host.bin");
  const ip = "203.0.113.77";
  const withAddress = (device, host = ip + ":8943") =>
    new Broker(
      { ...device.data.get("host.bin"), origin: "https://" + host },
      f.cloud,
      site,
    );
  const lookup = new Broker(h, f.cloud, site);
  assert.equal(await lookup.network(), null);
  f.env.PILOT_PUBLIC_IPS = JSON.stringify({ [h.id]: ip });
  assert.equal(await lookup.network(), ip);
  assert.equal(await other.broker().network(), null);
  await assert.rejects(
    new Broker(
      { ...h, key: other.data.get("host.bin").key },
      f.cloud,
      site,
    ).network(),
  );
  await assert.rejects(lookup.begin(f.context(), "login"));
  for (const rejected of [
    withAddress(other),
    withAddress(first, "203.0.113.78:8943"),
    withAddress(first, ip + ":9443"),
  ])
    await assert.rejects(rejected.begin(f.context(), "login"));
  const b = withAddress(first),
    context = f.context();
  const ticket = await b.begin(context, "login");
  assert.equal(
    (await b.finish(context, ticket.id, await f.approve(ticket))).profile.sub,
    "simulated-id",
  );
  f.env.PILOT_PUBLIC_IPS = "{}";
  assert.equal(await lookup.network(), null);
  await assert.rejects(b.begin(context, "login"));
  const lan = first.broker(),
    retry = await lan.begin(context, "login");
  await lan.finish(context, retry.id, null);
  f.env.PILOT_PUBLIC_IPS = JSON.stringify({ [h.id]: ip });
  await admin.manage("disable", h.id);
  await assert.rejects(lookup.network());
  await assert.rejects(b.begin(context, "login"));
});
test("Single-use manager and classroom invitations, no overwrite or plaintext in registry", async () => {
  const f = campus(),
    it = pc(f),
    other = pc(f),
    grant = create(f);
  await it.activate(grant.code, true);
  await assert.rejects(other.activate(grant.code, true));
  const room = await it.manage("invite", "一年甲班");
  const results = await Promise.allSettled([
    pc(f).activate(room.code),
    other.activate(room.code),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  await assert.rejects(it.activate(room.code));
  const status = await it.manage("list");
  assert.ok(status.items[0].activated);
  assert.equal(status.items[0].id, room.id);
  assert.doesNotMatch(JSON.stringify(status), /hash|setup|secret/);
  assert.equal(
    JSON.stringify(f.sql.prepare("SELECT * FROM pilot_devices").all()).includes(
      room.code,
    ),
    false,
  );
  assert.deepEqual(Object.keys(it.description()).sort(), ["id", "school"]);
  await assert.rejects(it.activate(grant.code, true));
});
test("Retry after a lost activation reply is bound to the original Windows credential", async () => {
  const f = campus(),
    admin = await ready(f),
    room = await admin.manage("invite", "電腦教室");
  let first = true;
  const device = pc(f, async (...args) => {
    const response = await f.cloud(...args);
    if (first) {
      first = false;
      throw Error("offline");
    }
    return response;
  });
  await assert.rejects(device.activate(room.code));
  await assert.rejects(pc(f).activate(room.code));
  await device.activate(room.code);
  assert.equal(device.data.get("host.bin").id, room.id);
  await assert.rejects(device.activate(room.code));
});
test("Manager reset stays scoped to one school and preserves the registered classroom", async () => {
  const f = campus(),
    admin = await ready(f),
    it = create(f, "乙"),
    replacement = makeInvitation("IT");
  const r = await admin.manage("invite", "自然教室");
  await admin.activate(r.code);
  const classroom = admin.data.get("host.bin");
  await assert.rejects(admin.activate(it.code, true));
  await pc(f).activate(it.code, true);
  f.sql
    .prepare(
      "UPDATE pilot_campuses SET manager_hash=NULL,setup_hash=? WHERE id=?",
    )
    .run(replacement.setup, admin.description().id);
  await assert.rejects(admin.manage("list"));
  await admin.activate(replacement.code, true);
  assert.equal((await admin.manage("list")).items[0].id, r.id);
  assert.deepEqual(admin.data.get("host.bin"), classroom);
});
test("Wrong role, invalid school, expired, cancelled, foreign, unauthenticated and forged requests are rejected", async () => {
  const f = campus(),
    a = await ready(f, "甲"),
    b = await ready(f, "乙"),
    client = pc(f);
  const room = await a.manage("invite", "第一間");
  await assert.rejects(client.activate(room.code, true));
  await assert.rejects(b.manage("disable", room.id));
  assert.equal((await b.manage("list")).items.length, 0);
  assert.equal((await f.cloud("/v3/list", form({ page: 0 }))).status, 403);
  await a.manage("disable", room.id);
  await assert.rejects(client.activate(room.code));
  const later = await a.manage("invite", "第二間");
  f.sql.exec("UPDATE pilot_devices SET expires=1");
  await assert.rejects(client.activate(later.code));
  const other = create(f);
  f.sql.exec("UPDATE pilot_campuses SET expires=1");
  await assert.rejects(client.activate(other.code, true));
  await assert.rejects(a.manage("invite", "<unsafe>"));
  const registered = await a.manage("invite", "第三間");
  await client.activate(registered.code);
  const forged = client.data.get("host.bin");
  assert.equal(
    (
      await f.cloud(
        "/v3/list",
        form(
          { page: 0 },
          {
            Authorization: "Bearer " + forged.key,
            "X-MyPad-Campus": forged.campus,
          },
        ),
      )
    ).status,
    403,
  );
});
test("Two schools on same IP share OAuth and cannot redeem each other’s login, revocation blocks pending results and certificate downloads", async () => {
  const f = campus(),
    a = await ready(f, "學校甲"),
    b = await ready(f, "學校乙"),
    first = pc(f),
    second = pc(f);
  const room = await a.manage("invite", "圖書館");
  await first.activate(room.code);
  await second.activate((await b.manage("invite", "圖書館")).code);
  const x = first.broker(),
    y = second.broker(),
    ctx = f.context();
  const start = await x.begin(ctx, "login");
  const box = await f.approve(start, { name: "測試甲" });
  await assert.rejects(y.finish(ctx, start.id, box));
  assert.equal((await x.finish(ctx, start.id, box)).profile.name, "測試甲");
  const pending = await x.begin(ctx, "login"),
    preview = await f.preview(pending);
  assert.match(preview.html, /學校甲/);
  const cert = await x.publishCA(inspect(await issue(ip), ip).der);
  assert.equal((await f.cloud(cert.url)).status, 200);
  await a.manage("disable", room.id);
  assert.equal((await f.cloud(cert.url)).status, 410);
  assert.notEqual((await preview.confirm()).status, 200);
  await assert.rejects(x.begin(ctx, "login"));
  const ok = await y.begin(ctx, "login");
  await y.finish(ctx, ok.id, null);
  f.sql
    .prepare("UPDATE pilot_campuses SET enabled=0 WHERE id=?")
    .run(b.description().id);
  await assert.rejects(y.begin(ctx, "login"));
  await assert.rejects(b.manage("list"));
});
test("Public classroom MDM installs only the certificate and never stores the shared invitation", async () => {
  const ip = "203.0.113.81",
    info = inspect(await issue(ip), ip);
  const context = {
    ip,
    info,
    host: {
      id: makeID("pc"),
      school: "示範學校",
      label: "電腦教室",
      key: "secret-key",
    },
    row: { ip, restricted: true },
    url: "https://" + ip + ":8943/class#private-invitation",
  };
  const profile = createProfile(context);
  const items = plist.parse(profile.plist).PayloadContent;
  assert.deepEqual(
    items.map((v) => v.PayloadType),
    ["com.apple.security.root"],
  );
  assert.equal(
    new X509Certificate(items[0].PayloadContent).fingerprint256,
    info.fingerprint,
  );
  assert.doesNotMatch(
    profile.plist + profile.notes,
    /secret-key|private-invitation|\/class#|webClip|PRIVATE KEY/,
  );
  assert.throws(() =>
    createProfile({
      ...context,
      row: { ip: "203.0.113.82", restricted: true },
    }),
  );
});
test("180-day per-room profile has one public trust anchor, Safari shortcut, stable IDs and no private data", async () => {
  const it = await issue(ip, true),
    info = inspect(it, ip),
    host = {
      id: makeID("pc"),
      school: "甲 & 乙",
      label: "教師研習",
      key: "fixture-must-not-appear",
    };
  const context = { info, ip, host },
    root = mkdtempSync(path.join(tmpdir(), "mypad-mdm-"));
  const file = exportProfile(root, context),
    raw = readFileSync(file, "utf8"),
    p = plist.parse(raw);
  assert.deepEqual(
    p.PayloadContent.map((c) => c.PayloadType),
    ["com.apple.security.root", "com.apple.webClip.managed"],
  );
  assert.equal(
    new X509Certificate(p.PayloadContent[0].PayloadContent).fingerprint256,
    info.fingerprint,
  );
  assert.equal(p.PayloadOrganization, host.school);
  assert.equal(p.PayloadContent[1].URL, origin + "/?view=home");
  assert.equal(p.PayloadContent[1].FullScreen, false);
  assert.ok(Math.abs(info.expiry - Date.now() - 180 * 86400000) < 60000);
  const nextIp = "10.1.17.110";
  const next = plist.parse(
    createProfile({
      ...context,
      ip: nextIp,
      info: inspect(await issue(nextIp, true), nextIp),
    }).plist,
  );
  assert.equal(next.PayloadUUID, p.PayloadUUID);
  assert.equal(next.PayloadIdentifier, p.PayloadIdentifier);
  assert.notEqual(next.PayloadContent[1].URL, p.PayloadContent[1].URL);
  assert.notEqual(
    next.PayloadIdentifier,
    plist.parse(
      createProfile({ ...context, host: { ...host, id: makeID("pc") } }).plist,
    ).PayloadIdentifier,
  );
  for (const name of readdirSync(path.dirname(file)))
    assert.doesNotMatch(
      readFileSync(path.join(path.dirname(file), name), "utf8"),
      /fixture-must-not-appear|PRIVATE KEY|pkcs12/,
    );
  assert.throws(() => createProfile({ ...context, ip: "8.8.8.8" }));
  assert.throws(() =>
    createProfile({ ...context, info: { ...info, fingerprint: "wrong" } }),
  );
});
test("Fresh installation: teacher launches directly from the home IP and can manage HTTPS without codes", async (t) => {
  const browser = await webkit.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(4800);
  const calls = [];
  const home = { name: "乙太網路 5", ip: "192.168.1.110", bits: 24 };
  await page.exposeFunction("bridge", async (action, value, ipad, managed) => {
    calls.push(action);
    if (action === "scan")
      return {
        registered: false,
        local: true,
        launcherVersion: version,
        rows: [home],
      };
    if (action === "start") {
      assert.deepEqual(value, home);
      return {
        ip: home.ip,
        local: true,
        managed,
        firstTeacher: true,
        canExport: true,
        name: "MyPad School CA 示範",
        fingerprint: "請核對您自己電腦顯示的完整指紋",
        expiry: Date.now() + 86400000,
      };
    }
    if (action === "openBoard") return { trusted: true, opened: true };
    if (action === "refresh")
      return {
        certificate:
          "data:image/png;base64," +
          readFileSync("desktop/host.png").toString("base64"),
        until: Date.now() + 600000,
      };
    if (action === "profile") return { file: "MyPad-iPad.mobileconfig" };
    return {};
  });
  await page.addInitScript(() => {
    window.pilot = { call: (...a) => window.bridge(...a), change: () => {} };
  });
  await page.goto(pathToFileURL(path.resolve("desktop/index.html")).href);
  const check = async () => {
    for (const width of [760, 940, 1100]) {
      await page.setViewportSize({ width, height: 830 });
      const issues = await page.evaluate(() => {
        const bounds = Array.from(
          document.querySelectorAll(
            "button:not(dialog button),input,select,summary",
          ),
        )
          .filter((e) => e.offsetWidth)
          .map((e) => ({
            ...e.getBoundingClientRect().toJSON(),
            id: e.id || e.parentElement.id,
          }));
        const failures = [];
        if (document.documentElement.scrollWidth > innerWidth)
          failures.push("scrollWidth " + document.documentElement.scrollWidth);
        for (const [i, a] of bounds.entries())
          for (const b of bounds.slice(i + 1)) {
            if (
              a.top < b.bottom &&
              a.bottom > b.top &&
              a.left < b.right &&
              a.right > b.left
            )
              failures.push([a.id, b.id, a.y, b.y]);
          }
        return failures;
      });
      assert.deepEqual(
        issues,
        [],
        "overlap at " + width + " " + JSON.stringify(issues),
      );
    }
  };

  await page.waitForSelector("#launch:enabled");
  assert.equal(
    await page
      .locator("#navSchool, #School, #classCode, #activate, #enrol, #manager")
      .count(),
    0,
  );
  assert.doesNotMatch(
    await page.locator("body").textContent(),
    /資訊組|啟用碼|匯入舊版登記檔/,
  );
  assert.ok(await page.locator("#ip input").isChecked());
  assert.ok(await page.isEnabled("#start"));
  await check();
  await page.setViewportSize({ width: 1160, height: 840 });
  await page.screenshot({ path: "results/launcher-fresh.png", fullPage: true });
  await page
    .locator("#setup")
    .first()
    .screenshot({ path: "results/launcher-selection.png" });
  await page.click("#launch");
  await page.waitForSelector("#openBoard:enabled");
  assert.deepEqual(calls, ["scan", "start", "openBoard"]);
  assert.ok(await page.isVisible("#firstTeacher"));
  assert.ok(await page.isHidden("#shareQr"));
  assert.ok(await page.isHidden("#shareLink"));
  await check();
  await page.click("#stop");
  await page.click("#mode summary");
  await page.check("#managed");
  await page.click("#start");
  await page.click("#navHttps");
  await page.waitForSelector("#profile");
  assert.equal(await page.innerText("#refresh"), "產生下載碼");
  await page
    .locator("#tlsLive")
    .screenshot({ path: "results/launcher-cert.png" });
  await page.click("#refresh");
  await page.waitForSelector("#cert");
  assert.equal(await page.innerText("#refresh"), "更新下載碼");
  await check();
  assert.match(await page.innerText("#mdmHelp"), /180/);
  await page.click("#profile");
  await page.waitForSelector("#notice");
  assert.match(await page.innerText("#notice"), /mobileconfig/);
  await page.click("#stop");
  await page.waitForSelector("#launch:enabled");
});
