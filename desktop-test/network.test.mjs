import test from "node:test";
import assert from "node:assert/strict";
import { webkit, request } from "playwright";
import {
  mkdtempSync,
  rmSync,
  mkdirSync,
  readdirSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import os from "node:os";
import { pathToFileURL } from "node:url";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import {
  selectInterfaces,
  selectedInterface,
  connected,
  authorizedInterfaces,
  restrict,
} from "../desktop/interfaces.mjs";
import { controller, copyConnectionURL, qr } from "../desktop/service.mjs";
import { approved, boardURL, publicIP } from "../pilot/address.mjs";
import { createClassroom } from "../pilot/classroom.mjs";

const ip1 = "192.168.50.31",
  ip2 = "10.12.15.60";
const wired = { name: "校內有線網路", ip: ip1, bits: 24 },
  wireless = { name: "Wi-Fi 7", ip: ip2, bits: 22 };
function address(ip, bits = 24) {
  return { family: "IPv4", address: ip, cidr: ip + "/" + bits };
}
function decode(data) {
  const png = PNG.sync.read(Buffer.from(data.split(",")[1], "base64"));
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data;
}
test("Only the granted NIC is selectable, and an unavailable broker leaves LAN usable", async () => {
  const ip = "203.0.113.81",
    ipad = "10.251.10.20";
  const cards = {
    LAN: [address(ip1)],
    Real: [address(ip)],
    Other: [address("203.0.113.82")],
  };
  const physical = new Set(Object.keys(cards));
  const lookup = (network) =>
    authorizedInterfaces(cards, physical, { network });
  const result = await lookup(async () => ip);
  assert.deepEqual(
    result.rows.map((row) => row.ip),
    [ip1, ip],
  );
  assert.equal(result.blocked.length, 1);
  const row = result.rows[1];
  assert.ok(row.restricted);
  // A public adapter can only use the classroom gate, never the LAN filter.
  assert.throws(() => restrict(row, ipad), /班級入口/);
  assert.throws(() => restrict(row), /班級入口/);
  const offline = await lookup(async () => {
    throw Error("offline");
  });
  assert.match(offline.blocked[0].reason, /無法核對/);
  for (const denied of [
    offline,
    await lookup(async () => null),
    await authorizedInterfaces(cards, physical),
  ]) {
    assert.deepEqual(
      denied.rows.map((r) => r.ip),
      [ip1],
    );
    assert.throws(() =>
      selectedInterface(denied.rows, { ...row, restricted: false }),
    );
  }
  for (const extraIP of [
    "127.0.0.1",
    "0.0.0.0",
    "169.254.0.1",
    "224.1.1.1",
    "255.255.255.255",
    "bad.test",
    "203.0.113.81/24",
    "203.0.113.999",
  ]) {
    assert(!publicIP(extraIP));
    assert(
      !approved({ desktop: true, extraIP }, "https://" + extraIP + ":8943"),
    );
  }
});
test("Multiple NICs and multiple IPs, disabled public adapter and no ambiguous bindings", () => {
  const raw = {
    Ethernet: [address(ip1), address("192.168.50.32")],
    WiFi: [address(ip2, 22)],
    External: [address("203.0.113.81")],
    vEthernet: [address("172.24.4.4")],
  };
  const excluded = [];
  const adapters = selectInterfaces(
    raw,
    new Set(Object.keys(raw)),
    undefined,
    excluded,
  );
  assert.equal(adapters.length, 3);
  assert.deepEqual(
    excluded.map((r) => r.name),
    ["External"],
  );
  const chosen = selectedInterface(adapters, { ...wireless, name: "WiFi" });
  assert.equal(chosen.ip, ip2);
  assert.ok(connected(chosen, raw));
  assert.throws(() =>
    selectedInterface(adapters, { ...chosen, name: "Ethernet" }),
  );
  assert.throws(() =>
    selectedInterface(adapters, { ...chosen, ip: excluded[0].ip }),
  );
  assert.equal(connected(chosen, { WiFi: [address(ip2, 24)] }), false);
  assert.equal(connected(chosen, { Other: [address(ip2, 22)] }), false);
  raw.Duplicate = [address(ip2, 22)];
  assert.equal(connected(chosen, raw), false);
  assert.equal(
    selectInterfaces(raw, new Set(Object.keys(raw))).some((r) => r.ip === ip2),
    false,
  );
});
test("Idle launcher counts local boards without touching the database or creating WAL files", async () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "示範 launcher #1-"));
  const host = controller({
    directory,
    crypto: { isEncryptionAvailable: () => true },
    simulate: true,
  });
  assert.deepEqual(host.inventory(), { boardCount: 0, hasData: false });
  const folder = host.dataDirectory();
  mkdirSync(folder, { recursive: true });
  const file = path.join(folder, "mypad.sqlite");
  const db = new DatabaseSync(file);
  db.exec(
    "PRAGMA journal_mode=WAL;CREATE TABLE boards (id TEXT); INSERT INTO boards VALUES ('one'),('two')",
  );
  db.close();
  const before = readFileSync(file);
  assert.equal((await host.scan()).boardCount, 2);
  assert.deepEqual(host.inventory(), { boardCount: 2, hasData: true });
  assert.deepEqual(readdirSync(folder), ["mypad.sqlite"]);
  assert.deepEqual(readFileSync(file), before);
  writeFileSync(file + "-wal", "pending changes");
  assert.deepEqual(host.inventory(), { boardCount: null, hasData: true });
  assert.equal(readFileSync(file + "-wal", "utf8"), "pending changes");
});
test("Isolated HTTPS service, QR and copy agree. Stop invalidates copy and failures can be handled manually", async (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "mypad-test-network-"));
  const host = controller({
    directory: dir,
    crypto: {
      isEncryptionAvailable: () => true,
      encryptString: (s) => Buffer.from(s),
      decryptString: (b) => b.toString(),
    },
    base: process.cwd(),
    simulate: true,
    notify: () => {},
  });
  t.after(() => host.stop());
  let copied = "";
  const clipboard = {
    writeText: (s) => {
      copied = s;
    },
  };
  assert.throws(() => copyConnectionURL(host, clipboard));
  const row = (await host.scan()).rows[0];
  await assert.rejects(host.start({ ...row, name: "missing" }, ""), /變動/);
  const run = await host.start(row, "");
  assert.deepEqual(copyConnectionURL(host, clipboard), { copied: true });
  assert.equal(copied, "https://127.0.0.1:8943/?view=home");
  assert.equal(copied, decode(run.board));
  assert.equal(run.url, copied);
  assert.deepEqual(
    copyConnectionURL(host, {
      writeText() {
        throw Error("busy");
      },
    }),
    { copied: false },
  );
  await host.stop();
  assert.throws(() => copyConnectionURL(host, clipboard));
});
test("One class link for QR and clipboard, stale QR and browser pass expire on teacher restart", async (t) => {
  const host = controller({
    directory: mkdtempSync(path.join(os.tmpdir(), "mypad-class-")),
    crypto: {
      isEncryptionAvailable: () => true,
      encryptString: (s) => Buffer.from(s),
      decryptString: (b) => b.toString(),
    },
    base: process.cwd(),
    simulate: "classroom",
    notify: () => {},
  });
  t.after(() => host.stop());
  const row = (await host.scan()).rows[0];
  const first = await host.start(row, "");
  assert.equal(first.classroom, true);
  assert.equal(first.limited, false);
  assert.equal(decode(first.board), first.url);
  assert.equal(host.connectionURL(), first.url);
  const client = await request.newContext({
    baseURL: first.origin,
    ignoreHTTPSErrors: true,
  });
  t.after(() => client.dispose());
  const enter = (url) =>
    client.post("/class", {
      headers: {
        Origin: first.origin,
        "X-MyPad-Class": new URL(url).hash.slice(1),
      },
    });
  assert.equal((await enter(first.url)).status(), 204);
  assert.equal((await client.get("/")).status(), 200);
  await host.stop();
  assert.throws(() => host.connectionURL());
  const second = await host.start(row, "10.0.1.5");
  assert.deepEqual(host.inventory(), { boardCount: 1, hasData: true });
  assert.equal(host.activeCertificate().fingerprint, second.fingerprint);
  assert.equal(second.limited, false);
  assert.equal(second.code, first.code);
  assert.equal(second.fingerprint, first.fingerprint);
  assert.notEqual(second.url, first.url);
  assert.equal((await client.get("/")).status(), 403);
  assert.equal((await enter(first.url)).status(), 403);
  assert.equal((await enter(second.url)).status(), 204);
  assert.equal((await client.get("/")).status(), 200);
});
test("Teacher picks and switches networks, handles missing adapter, copies exact URL, no button overlaps", async (t) => {
  const browser = await webkit.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 960, height: 900 } });
  page.setDefaultTimeout(5000);
  let rows = [wired, wireless],
    preferred,
    session,
    clipboard = "",
    locked = false;
  const blocked = [
    { name: "外部連線", ip: "203.0.113.10", reason: "非內網位址，未核准使用" },
  ];
  await page.exposeFunction(
    "desktopCall",
    async (cmd, selected, ipad, managed) => {
      if (cmd === "checkTrust") return { trusted: false };
      if (cmd === "scan")
        return {
          registered: true,
          school: "示範學校",
          rows,
          blocked,
          preferred,
        };
      if (cmd === "stop") {
        session = null;
        return {};
      }
      if (cmd === "start") {
        const row = selectedInterface(rows, selected);
        if (row.restricted) {
          assert.equal(ipad, "");
          assert.equal(managed, false);
        }
        preferred = row;
        const url = row.restricted
          ? createClassroom(new URL(boardURL(row.ip)).origin).url
          : boardURL(row.ip);
        session = {
          ip: row.ip,
          adapter: row.name,
          origin: new URL(url).origin,
          url,
          board: await qr(url),
          classroom: !!row.restricted,
          canExport: true,
          expiry: Date.now() + 86400000,
          name: "MyPad School CA",
          code: "123456",
        };
        return session;
      }
      if (cmd === "copyUrl")
        return copyConnectionURL(
          { connectionURL: () => session.url },
          {
            writeText: (url) => {
              if (locked) throw Error("busy");
              clipboard = url;
            },
          },
        );
      throw Error("unknown");
    },
  );
  await page.addInitScript(() => {
    window.pilot = {
      call: (...args) => window.desktopCall(...args),
      change: (cb) => (window.onChange = cb),
    };
  });
  await page.goto(pathToFileURL(path.resolve("desktop/index.html")).href);
  const check = async () => {
    for (const width of [760, 940, 1100]) {
      await page.setViewportSize({ width, height: 840 });
      assert.ok(
        await page.evaluate(() => {
          const rects = [
            ...document.querySelectorAll("button,select,input,img,summary"),
          ]
            .filter((el) => el.offsetWidth)
            .map((el) => el.getBoundingClientRect());
          return (
            document.documentElement.scrollWidth <= innerWidth &&
            rects.every((a, i) =>
              rects
                .slice(i + 1)
                .every(
                  (b) =>
                    b.left >= a.right ||
                    b.right <= a.left ||
                    b.top >= a.bottom ||
                    b.bottom <= a.top,
                ),
            )
          );
        }),
        "control overlap at " + width,
      );
    }
  };
  await page.waitForSelector("#ip input");
  assert.equal(await page.locator("#ip input").count(), 2);
  assert.match(await page.innerText("#blocked"), /未核准/);
  assert.ok(await page.isDisabled("#start"));
  const option = (ip) => '#ip input[value="' + ip + '"]';
  await page.check(option(ip2));
  rows.reverse();
  await page.click("#scan");
  await page.waitForSelector("#scan:enabled");
  assert.ok(await page.isChecked(option(ip2)));
  await check();
  mkdirSync("results", { recursive: true });
  await page.screenshot({ path: "results/adapters.png", fullPage: true });
  await page.click("#start");
  await page.waitForSelector("#copyUrl:enabled");
  assert.equal(await page.inputValue("#connectionUrl"), boardURL(ip2));
  assert.match(await page.innerText("#network"), /Wi-Fi 7/);
  await check();
  await page.click("#copyUrl");
  await page.waitForSelector('#copyUrl:has-text("已複製")');
  assert.equal(clipboard, decode(await page.getAttribute("#board", "src")));
  assert.equal(clipboard, boardURL(ip2));
  locked = true;
  await page.click("#copyUrl");
  await page.waitForSelector('#notice:has-text("Ctrl+C")');
  assert.equal(
    await page.evaluate(
      () => document.querySelector("#connectionUrl").selectionEnd,
    ),
    clipboard.length,
  );
  await page.click("#switchAdapter");
  await page.click("#confirm button[value=cancel]");
  assert.equal(session.ip, ip2);
  await page.click("#switchAdapter");
  await page.click("#confirmYes");
  await page.waitForSelector("#start:enabled");
  assert.equal(session, null);
  assert.ok(await page.isChecked(option(ip2)));
  assert.equal(await page.inputValue("#connectionUrl"), "");
  rows = [wired];
  await page.click("#scan");
  await page.waitForSelector("#scan:enabled");
  assert.ok(await page.isDisabled("#start"));
  assert.match(await page.innerText("#selectionHint"), /重新選擇/);
  await page.check(option(ip1));
  await page.click("#start");
  await page.waitForSelector("#copyUrl:enabled");
  locked = false;
  await page.click("#copyUrl");
  await page.waitForSelector('#copyUrl:has-text("已複製")');
  assert.equal(clipboard, boardURL(ip1));
  assert.equal(session.ip, ip1);
  await page.evaluate(() => window.onChange({ offline: true }));
  assert.ok(await page.isHidden("#copyUrl"));
  assert.ok(await page.isDisabled("#start"));
  rows = [wireless, wired];
  await page.reload();
  await page.waitForSelector("#start:enabled");
  assert.ok(await page.isChecked(option(ip1)));
  await page.click("#mode summary");
  await page.fill("#ipad", "10.10.1.5");
  const real = {
    name: "真實IP",
    ip: "203.0.113.81",
    bits: 24,
    restricted: true,
  };
  rows = [wired, real];
  await page.click("#scan");
  await page.waitForSelector(option(real.ip));
  await page.check(option(real.ip));
  assert.ok(await page.isHidden("#ipad"));
  assert.ok(await page.isEnabled("#start"));
  assert.match(await page.innerText("#classMode"), /全班/);
  rows = [real];
  preferred = real;
  await page.reload();
  await page.waitForSelector(option(real.ip));
  assert.ok(!(await page.isChecked(option(real.ip))));
  assert.ok(await page.isDisabled("#start"));
  await page.check(option(real.ip));
  assert.ok(await page.isHidden("#mode"));
  assert.ok(await page.isHidden("#ipad"));
  assert.ok(await page.isEnabled("#start"));
  assert.match(await page.innerText("#scope"), /公網/);
  await check();
  await page.click("#start");
  await page.waitForSelector("#copyUrl:enabled");
  await page.click("#navHttps");
  assert.ok(await page.isVisible("#batch"));
  assert.match(await page.innerText("#mdmHelp"), /只含公開憑證/);
  await check();
  await page.click("#navHome");
  await page.click("#copyUrl");
  await page.waitForSelector('#copyUrl:has-text("已複製")');
  assert.match(clipboard, /^https:\/\/203\.0\.113\.81:8943\/class#[\w-]{43}$/);
  assert.equal(clipboard, decode(await page.getAttribute("#board", "src")));
  await page.click("#present");
  assert.equal(clipboard, decode(await page.getAttribute("#projectQR", "src")));
  assert.equal(await page.innerText("#projectCode"), "123456");
  for (const [width, height] of [
    [760, 560],
    [1100, 825],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    assert.ok(
      await page.evaluate(() => {
        const dialog = document.querySelector("#projection");
        const qr = document.querySelector("#projectQR").getBoundingClientRect();
        return (
          dialog.open &&
          dialog.scrollHeight <= dialog.clientHeight &&
          dialog.scrollWidth <= dialog.clientWidth &&
          qr.width > 300 &&
          qr.top >=
            dialog.querySelector("button").getBoundingClientRect().bottom &&
          qr.bottom <=
            dialog.querySelector(".classCode").getBoundingClientRect().top
        );
      }),
      "projection " + width,
    );
  }
  await page.keyboard.press("Escape");
  assert.ok(await page.isHidden("#projection"));
  rows = [wired, real];
  await page.click("#stop");
  await page.waitForSelector("#scan:enabled");
  assert.ok(!(await page.isChecked(option(real.ip))));
  await page.check(option(ip1));
  assert.ok(await page.isVisible("#mode"));
  await page.click("#mode summary");
  assert.ok(await page.isVisible("#ipad"));
  assert.ok(await page.isEnabled("#start"));
});

// Keep all tests binding the real HTTPS port in one file so they run sequentially.
test("Fresh install starts HTTPS without any registration or cloud call and reopens the same classroom", async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "mypad-fresh-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const open = () =>
    controller({
      directory,
      crypto: { isEncryptionAvailable: () => true, encryptString: s => Buffer.from(s), decryptString: b => b.toString() },
      notify() {},
      simulate: "fresh",
      base: process.cwd(),
    });
  const host = open();
  const initial = await host.scan();
  assert.equal(initial.registered, false);
  let first, folder;
  try {
    first = await host.start(initial.rows[0], "");
    assert.equal(first.local, true);
    assert.equal(first.firstTeacher, true);
    assert.equal(first.boardCount, 1);
    assert.ok((await host.renew()).certificate.startsWith("data:image/png"));
    assert.ok((await host.renew()).certificate.startsWith("data:image/png"));
    folder = host.dataDirectory();
  } finally {
    await host.stop();
  }
  const next = open();
  try {
    const state = await next.scan();
    assert.equal(state.registered, true);
    assert.equal(state.hasData, true);
    const again = await next.start(state.rows[0], "");
    assert.equal(next.dataDirectory(), folder);
    assert.equal(again.fingerprint, first.fingerprint);
    assert.equal(again.code, first.code);
    assert.equal(again.url, first.url);
  } finally {
    await next.stop();
  }
});
