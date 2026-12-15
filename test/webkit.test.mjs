import { test } from "node:test";
import assert from "node:assert/strict";
import { webkit, devices } from "playwright";
import { fixture, sign } from "./harness.mjs";
import { createServer } from "node:https";
import { once } from "node:events";
import { generate } from "selfsigned";
const tls = await generate([{ name: "commonName", value: "localhost" }], {
  keySize: 2048,
  algorithm: "sha256",
});
async function local(t, host, handle) {
  const server = createServer(
    { key: tls.private, cert: tls.cert },
    async (req, res) => {
      const url = new URL(req.url, "https://" + req.headers.host);
      const body = req.method === "POST" ? { body: req, duplex: "half" } : {};
      const r = await handle(
        new Request(url, { method: req.method, headers: req.headers, ...body }),
      );
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
    },
  );
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return "https://" + host + ":" + server.address().port;
}

// Only ephemeral loopback listeners. No credentials or traffic leave the test harness.
for (const model of ["iPad Mini", "iPad Pro 11 landscape"]) {
  test(
    "WebKit simulated full-page POST and return to LAN · " + model,
    { timeout: 30000 },
    async (t) => {
      const school = await local(t, "127.0.0.1", (req) => f.lan(req));
      const site = await local(t, "localhost", (req) =>
        f.worker.fetch(req, f.env),
      );
      const provider = await local(
        t,
        "127.0.0.1",
        () =>
          new Response("<!doctype html><title>Simulated IdP</title>", {
            headers: { "content-type": "text/html" },
          }),
      );
      const f = fixture(site, school),
        browser = await webkit.launch();
      t.after(() => browser.close());
      const ctx = await browser.newContext({
        ...devices[model],
        ignoreHTTPSErrors: true,
      });
      ctx.setDefaultTimeout(5000);
      let served = 0;
      await ctx.route("**/*", async (route) => {
        const req = route.request(),
          u = new URL(req.url());
        if (u.host === "accounts.google.com" && u.pathname === "/gsi/client") {
          served++;
          return route.fulfill({
            contentType: "application/javascript",
            body: 'document.cookie="g_csrf_token=test-csrf; Path=/; Secure; SameSite=None";',
          });
        }
        if (![site, school, provider].includes(u.origin)) return route.abort();
        await route.continue();
      });
      const main = await ctx.newPage();
      await main.goto(school);
      const next = ctx.waitForEvent("page");
      await main.getByRole("button", { name: /前往 Google/ }).click();
      const other = await next;
      await other.waitForURL(site + "/begin");
      const nonce = await other
        .locator("#g_id_onload")
        .getAttribute("data-nonce");
      assert.equal(served, 1);
      assert.equal(
        await other.locator("#g_id_onload").getAttribute("data-ux_mode"),
        "redirect",
      );
      const token = await sign(nonce);
      await other.goto(provider);
      await other.evaluate(
        ([tok, origin]) => {
          const form = document.createElement("form");
          form.method = "post";
          form.action = origin + "/auth/google/callback";
          for (const [name, value] of Object.entries({
            credential: tok,
            g_csrf_token: "test-csrf",
          })) {
            const field = document.createElement("input");
            field.name = name;
            field.value = value;
            form.append(field);
          }
          document.body.append(form);
          form.submit();
        },
        [token, site],
      );
      await other.waitForURL(site + "/auth/google/callback");
      assert.match(await other.locator("h1").innerText(), /成功/);
      await other.close();
      await main.bringToFront();
      if (
        (await main.locator("#check").isVisible()) &&
        (await main.locator("#check").isEnabled())
      )
        await main
          .locator("#check")
          .click({ timeout: 800 })
          .catch(() => {});
      await main
        .getByText("校內主機已確認 Google 登入成功。測試完成。")
        .waitFor();
      assert.equal(
        await main.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
    },
  );
}
