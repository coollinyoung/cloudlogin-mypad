import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium, webkit } from "playwright";
import { vault } from "../desktop/service.mjs";
import { classroomHost } from "../desktop/registration.mjs";
import { shareCertificate } from "../desktop/local-certificate.mjs";
import { Broker, random } from "../pilot/broker.mjs";
import { schoolLogin } from "../pilot/client.js";
import { campus } from "../test/campus.mjs";
import { form, site } from "../test/harness.mjs";

const origin = "https://192.168.1.110:8943";
const crypto = {
  isEncryptionAvailable: () => true,
  encryptString: (s) => Buffer.from(s),
  decryptString: (b) => b.toString(),
};
function temp(t) {
  const dir = mkdtempSync(path.join(tmpdir(), "mypad-fresh-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("Existing Windows hosts keep the original key, missing or inconsistent records cannot shadow data", (t) => {
  const dir = temp(t),
    secret = vault(dir, crypto);
  const old = {
    desktop: true,
    id: "old-pc",
    key: random(),
    label: "教室",
    school: "學校",
  };
  secret.write("host.bin", old);
  assert.deepEqual(classroomHost(secret, dir, true), old);
  const other = temp(t),
    next = vault(other, crypto);
  const folder = path.join(other, "boards", old.id);
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, "mypad.sqlite"), "");
  assert.throws(() => classroomHost(next, other, true), /舊教室/);
  assert.equal(next.read("host.bin"), null);
  next.write("host.bin", { ...old, id: "local-" + "0".repeat(32) });
  assert.throws(() => classroomHost(next, other, true), /無法核對/);
});

test("New LAN computer can complete Google sign-in without a school record; origin, key and grants are enforced", async (t) => {
  const dir = temp(t),
    f = campus(),
    ctx = f.context();
  const h = classroomHost(vault(dir, crypto), dir, true);
  const connect = (opts) =>
    new Broker({ ...h, origin, ...opts }, f.cloud, site);
  const broker = connect();
  assert.equal(await broker.network(), null);
  await assert.rejects(connect({ key: random() }).begin(ctx, "login"));
  await assert.rejects(
    connect({ origin: "https://203.0.113.9:8943" }).begin(ctx, "login"),
  );
  await assert.rejects(broker.begin(ctx, "owner"));
  await assert.rejects(broker.publishCA("A".repeat(1024)));
  const r = await broker.begin(ctx, "login");
  for (const wrong of ["null", "https://192.168.1.111:8943"]) {
    const res = await f.cloud(
      "/begin",
      form({ launch: r.launch }, { Origin: wrong }),
    );
    assert.equal(res.status, 410);
  }
  const view = await f.preview(r, {}, origin);
  const html = await (await view.confirm()).text();
  const box = html.match(/data-box="([^"]+)"/)[1];
  assert.equal(
    (await broker.finish(ctx, r.id, box)).profile.sub,
    "simulated-id",
  );
  await assert.rejects(broker.finish(ctx, r.id, box));
});

test("Local certificate QR is on demand, restricted, and revocable", async () => {
  const der = Buffer.from("public test certificate").toString("base64");
  let allowed = false;
  await assert.rejects(shareCertificate("203.0.113.2", () => true, der));
  const channel = await shareCertificate("127.0.0.1", () => allowed, der);
  try {
    assert.equal((await fetch(channel.url)).status, 404);
    allowed = true;
    assert.equal((await fetch(channel.url + "x")).status, 404);
    assert.equal(
      await (await fetch(channel.url)).text(),
      "public test certificate",
    );
  } finally {
    channel.close();
  }
  await assert.rejects(fetch(channel.url));
});

for (const engine of [webkit, chromium])
  test(
    engine.name() +
      " Google popup sends only the LAN origin from a no-referrer board",
    async (t) => {
      const browser = await engine.launch(
        engine === chromium ? { channel: "chrome" } : {},
      );
      t.after(() => browser.close());
      const context = await browser.newContext();
      await context.route("**/*", (route) =>
        route.fulfill({
          contentType: "text/html",
          headers: { "Referrer-Policy": "no-referrer" },
          body: '<button id="schoolGoogle">Google</button><button id="schoolLink"></button><dialog id="schoolWait"><button id="schoolCancel"></button><button id="schoolReceive"></button><span id="schoolStatus"></span></dialog><span id="schoolError"></span>',
        }),
      );
      const page = await context.newPage();
      await page.goto(origin + "/?view=home#private");
      await page.evaluate(
        "(" +
          schoolLogin.toString() +
          ")({api:async()=>({id:'test',launch:'test'}),providers:()=>({google:true,service:'https://login.test'}),sessionToken:()=>null,handle:()=>{}})",
      );
      const [req] = await Promise.all([
        context.waitForEvent("request", {
          predicate: (r) => r.url().endsWith("/begin"),
          timeout: 6000,
        }),
        page.click("#schoolGoogle"),
      ]);
      assert.equal(req.headers().origin, origin);
      assert.ok(
        !req.headers().referer || req.headers().referer === origin + "/",
      );
    },
  );
