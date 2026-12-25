import test from "node:test";
import assert from "node:assert/strict";
import { X509Certificate } from "node:crypto";
import { selectInterfaces, restrict } from "../desktop/interfaces.mjs";
import { issue, inspect } from "../desktop/tls.mjs";
import { qr } from "../desktop/service.mjs";
import { Broker } from "../pilot/broker.mjs";
import { site } from "../test/harness.mjs";
import { campus } from "../test/campus.mjs";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { webkit } from "playwright";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { mkdirSync } from "node:fs";
const ip = "192.168.10.11",
  origin = "https://" + ip + ":8943";
const material = await issue(ip);
const cert = inspect(material, ip);
test("IP selection excludes unapproved, disconnected, link-local and virtual adapters; scoped ACL", () => {
  const address = (ip) => [{ family: "IPv4", address: ip, cidr: ip + "/24" }];
  const list = selectInterfaces(
    {
      Ethernet: address(ip),
      vEthernet: address("172.24.8.1"),
      Offline: address("192.168.2.3"),
      WiFi: address("169.254.33.3"),
      Real: address("203.0.113.12"),
    },
    new Set(["Ethernet", "vEthernet", "WiFi", "Real"]),
  );
  assert.equal(list.length, 1);
  assert.equal(list[0].ip, ip);
  const allow = restrict(list[0]);
  assert(allow("192.168.10.123"));
  assert(!allow("192.168.11.123"));
  const single = restrict(list[0], "10.2.3.4");
  assert(single("10.2.3.4"));
  assert(!single("192.168.10.123"));
  assert(single(ip));
  assert.throws(() => restrict({ ...list[0], restricted: true }, ""));
});
test("SAN, CA signature, non-CA server leaf and no retained CA key", () => {
  const root = new X509Certificate(material.ca),
    leaf = new X509Certificate(material.cert);
  assert(root.ca && !leaf.ca && leaf.verify(root.publicKey));
  assert.ok(leaf.checkIP(ip));
  assert.ok(leaf.keyUsage.includes("1.3.6.1.5.5.7.3.1"));
  assert.equal(
    Object.keys(material).filter((k) => material[k].includes("PRIVATE KEY"))
      .length,
    1,
  );
  assert.throws(() => inspect(material, "10.0.0.1"));
});
function fixture() {
  const f = campus(site, origin);
  const h = { ...f.registry[0], desktop: true };
  delete h.origin;
  f.env.PILOT_HOSTS = JSON.stringify([h, f.registry[1]]);
  return f;
}
test("Mobile host accepts registered LAN origin, signed identities return only to that IP", async () => {
  const f = fixture(),
    b = f.brokers[0],
    c = f.context();
  for (const bad of [
    "https://8.8.8.8:8943",
    "https://192.168.1.5:9443",
    "https://192.168.1.9.example.test:8943",
  ])
    await assert.rejects(
      new Broker({ ...f.hosts[0], origin: bad }, f.cloud, site).begin(
        c,
        "login",
      ),
    );
  const r = await b.begin(c, "login"),
    box = await f.approve(r);
  assert.equal((await b.finish(c, r.id, box)).profile.sub, "simulated-id");
});
test("Certificate link delivers only the public DER over HTTPS, expires, rotates and revokes", async () => {
  const f = fixture(),
    [b, other] = f.brokers;
  await assert.rejects(other.publishCA(cert.der));
  await assert.rejects(b.publishCA("invalid"));
  const one = await b.publishCA(cert.der);
  const reply = await f.cloud(one.url);
  assert.equal(reply.status, 200);
  assert.match(reply.headers.get("content-type"), /x-x509-ca-cert/);
  assert.equal(
    new X509Certificate(Buffer.from(await reply.arrayBuffer())).fingerprint256,
    cert.fingerprint,
  );
  const two = await b.publishCA(cert.der);
  assert.equal((await f.cloud(one.url)).status, 410);
  await b.revokeCA(two.ticket);
  assert.equal((await f.cloud(two.url)).status, 410);
  const three = await b.publishCA(cert.der);
  f.sql.exec("UPDATE pilot_ca SET expires=1");
  assert.equal((await f.cloud(three.url)).status, 410);
});
test("Both QR images decode exactly without host keys or sign-in credentials", async () => {
  const f = fixture(),
    ca = await f.brokers[0].publishCA(cert.der);
  for (const url of [ca.url, origin + "/?view=home"]) {
    const png = PNG.sync.read(
      Buffer.from((await qr(url)).split(",")[1], "base64"),
    );
    assert.equal(
      jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data,
      url,
    );
  }
});
test("Controller layout at three desktop widths; offline recovery, safe busy states and independent login lights", async (t) => {
  const browser = await webkit.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const data = {
    origin,
    publicTLS:true, classroom:true, url: origin + "/?view=home",
    board: await qr("示意畫面，請掃描實際示範程式的看板碼"),
    certificate: await qr("示意畫面，請掃描實際示範程式的憑證碼"),
    until: Date.now() + 600000,
    code: "123456",
    ip,
    name: cert.name,
    expiry: cert.expiry,
    fingerprint: cert.fingerprint,
  };
  await page.addInitScript((data) => {
    let first = true;
    window.pilot = {
      change: (fn) => (window.signal = fn),
      call: async (cmd) => {
        if (cmd === "start") return data;
        const rows = first ? [] : [{ name: "校內網路", ip: data.ip }];
        first = false;
        return {
          registered: true,
          school: "MyPad 校內示範",
          rows,
          boardCount: 1,
          hasData: true,
        };
      },
    };
  }, data);
  page.setDefaultTimeout(4000);
  await page.goto(pathToFileURL(path.resolve("desktop/index.html")).href);
  await page.locator("#offline").waitFor();
  assert(await page.locator("#start").isDisabled());
  await page.click("#scan");
  async function check() {
    for (const width of [760, 940, 1100]) {
      await page.setViewportSize({ width, height: 840 });
      const ok = await page.evaluate(() => {
        const rects = Array.from(
          document.querySelectorAll("button,select,input,img,summary"),
        )
          .filter((e) => e.offsetWidth)
          .map((e) => e.getBoundingClientRect());
        return (
          document.documentElement.scrollWidth <= innerWidth &&
          !rects.some((a, i) =>
            rects
              .slice(i + 1)
              .some(
                (b) =>
                  a.top < b.bottom &&
                  a.bottom > b.top &&
                  a.left < b.right &&
                  a.right > b.left,
              ),
          )
        );
      });
      assert.ok(ok, "width " + width);
    }
  }
  await check();
  await page.waitForSelector("#start:enabled");
  await page.click("#start");
  await page.locator("#board").waitFor();
  await check();
  await page.evaluate(() =>
    window.signal({ provider: "ntpc", at: Date.now() }),
  );
  assert.match(await page.innerText("#ntpc"), /已登入/);
  assert.match(await page.innerText("#google"), /尚未登入/);
  mkdirSync("results", { recursive: true });
  await page.screenshot({ path: "results/desktop-screen.png", fullPage: true });
  await page.click("#navHttps");
  await page.locator("#fingerprint").waitFor();
  await check();
  await page.click("#stop");
  await page.locator("#setup").waitFor();
});
