import test from "node:test";
import assert from "node:assert/strict";
import { webkit } from "playwright";
import { mkdtempSync, mkdirSync } from "node:fs";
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
  for (const invalid of [
    "",
    ip,
    "0.0.0.0",
    "127.0.0.1",
    "169.254.0.2",
    "224.0.0.2",
    "255.255.255.255",
    "10.2.2.1/24",
  ])
    assert.throws(() => restrict(row, invalid));
  const allow = restrict(row, ipad);
  assert(allow(ip) && allow(ipad) && allow("::ffff:" + ipad));
  assert(!allow("10.251.10.21") && !allow("203.0.113.82"));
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
          assert.equal(ipad, "10.10.1.5");
          assert.equal(managed, false);
        }
        preferred = row;
        const url = boardURL(row.ip);
        session = {
          ip: row.ip,
          adapter: row.name,
          origin: new URL(url).origin,
          url,
          board: await qr(url),
          canExport: !row.restricted,
          expiry: Date.now() + 86400000,
          name: "MyPad Pilot CA",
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
  const real = {
    name: "真實IP",
    ip: "203.0.113.81",
    bits: 24,
    restricted: true,
  };
  rows = [real];
  preferred = real;
  await page.reload();
  await page.waitForSelector(option(real.ip));
  assert.ok(!(await page.isChecked(option(real.ip))));
  assert.ok(await page.isDisabled("#start"));
  await page.check(option(real.ip));
  assert.ok(await page.isHidden("#mode"));
  assert.ok(await page.isDisabled("#start"));
  assert.match(await page.innerText("#scope"), /公網/);
  await page.fill("#ipad", "10.10.1.5");
  await check();
  await page.click("#start");
  await page.waitForSelector("#copyUrl:enabled");
  assert.ok(await page.isHidden("#batch"));
  await page.click("#copyUrl");
  await page.waitForSelector('#copyUrl:has-text("已複製")');
  assert.equal(clipboard, boardURL(real.ip));
  assert.equal(clipboard, decode(await page.getAttribute("#board", "src")));
  rows = [wired, real];
  await page.click("#stop");
  await page.waitForSelector("#scan:enabled");
  assert.ok(!(await page.isChecked(option(real.ip))));
  await page.check(option(ip1));
  assert.ok(await page.isVisible("#mode"));
  assert.ok(await page.isEnabled("#start"));
});
