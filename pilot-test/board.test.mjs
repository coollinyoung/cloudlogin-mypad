import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { once } from "node:events";
import { createServer } from "node:https";
import { tmpdir } from "node:os";
import path from "node:path";
import { generate } from "selfsigned";
import { webkit, devices, chromium, request } from "playwright";
import { createClassroom } from "../pilot/classroom.mjs";
import { campus } from "../test/campus.mjs";
import { sign } from "../test/harness.mjs";
import { random, digest } from "../pilot/broker.mjs";
import { startServer } from "../.local/board/src/server/server.mjs";
const pem = await generate([{ name: "commonName", value: "localhost" }], {
  keySize: 2048,
  algorithm: "sha256",
});
const tls = { cert: pem.cert, key: pem.private };
async function setup(t, offline = false, testProvider = false, shared = false) {
  const indicators = [];
  const temp = mkdtempSync(path.join(tmpdir(), "mypad-pilot-"));
  const proxy = createServer(tls, async (req, res) => {
    const input = new Request(new URL(req.url, site), {
      method: req.method,
      headers: req.headers,
      ...(req.method === "POST" ? { body: req, duplex: "half" } : {}),
    });
    const reply = await f.worker.fetch(input, f.env);
    res.writeHead(reply.status, Object.fromEntries(reply.headers));
    res.end(Buffer.from(await reply.arrayBuffer()));
  });
  proxy.listen(0, "127.0.0.1");
  await once(proxy, "listening");
  t.after(() => {
    proxy.closeAllConnections();
    proxy.close();
  });
  const site = "https://localhost:" + proxy.address().port;
  const reserve = createServer(tls);
  reserve.listen(0, "127.0.0.1");
  await once(reserve, "listening");
  const port = reserve.address().port;
  await new Promise((resolve) => reserve.close(resolve));
  const origin = "https://127.0.0.1:" + port;
  const f = campus(site, origin);
  const classroom = shared ? createClassroom(origin) : null;
  if (offline) f.env.DB = null;
  const app = await startServer({
    directory: temp,
    dist: ".local/board/dist",
    port,
    host: "127.0.0.1",
    tls,
    authOptions: {
      pilot: f.brokers[0],
      classroom,
      onSignedIn: (provider) => indicators.push(provider),
      ...(offline || testProvider
        ? {
            verifyNtpc: async (params) =>
              assert.equal(params["openid.sig"], "local-test-only"),
          }
        : {}),
    },
  });
  t.after(async () => {
    await app.close();
    if (
      path.dirname(temp) === path.resolve(tmpdir()) &&
      path.basename(temp).startsWith("mypad-pilot-")
    )
      rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
  });
  const { auth, store, pilot, boards } = app;
  const rpc = (name, args, browser = "test-browser", boardId = "") =>
    pilot.rpc(name, { browser, args, origin, boardId });
  async function enter(
    sub,
    mode = "login",
    token = null,
    cap = null,
    boardId = "",
  ) {
    const tab = random();
    const ticket = await rpc(
      "beginSchoolLogin",
      [tab, token, mode, cap],
      undefined,
      boardId,
    );
    const box = await f.approve(ticket, {
      name: sub,
      email: "same@example.test",
      sub,
    });
    const args = [tab, token, ticket.id, box];
    await assert.rejects(
      rpc("finishSchoolLogin", args, "other-browser", boardId),
    );
    return rpc("finishSchoolLogin", args, undefined, boardId);
  }
  return {
    site,
    classroom,
    app,
    f,
    auth,
    store,
    pilot,
    boards,
    origin,
    enter,
    rpc,
    indicators,
  };
}
test(
  "40 independent browsers sharing one source IP and one class QR can sign in and join the same class",
  { timeout: 45000 },
  async (t) => {
    const { app, origin, classroom, f, store, indicators } = await setup(
      t,
      false,
      false,
      true,
    );
    app.boards.initialize({ sub: "ntpc:mock-teacher", name: "教師" });
    const invited = new URL(classroom.url);
    const key = invited.hash.slice(1);
    const clients = await Promise.all(
      Array.from({ length: 40 }, () =>
        request.newContext({ baseURL: origin, ignoreHTTPSErrors: true }),
      ),
    );
    t.after(() => Promise.all(clients.map((c) => c.dispose())));
    const first = clients[0];
    const entry = await first.get("/class");
    assert.equal(entry.status(), 200);
    assert(!(await entry.text()).includes(key));
    const enter = (client, key, source = origin) =>
      client.post("/class", {
        headers: { Origin: source, "X-MyPad-Class": key },
      });
    assert.equal((await enter(first, random())).status(), 403);
    assert.equal((await enter(first, key, "https://other.test")).status(), 403);
    assert.equal((await first.get("/?view=home")).status(), 403);
    assert.equal((await first.get("/static/index.html")).status(), 403);
    assert.equal(
      (
        await first.post("/api/rpc", { data: { name: "getPublicInfo" } })
      ).status(),
      403,
    );
    const code = store.board("").meta.joinCode;
    const passes = new Set();
    const results = await Promise.all(
      clients.map(async (client, i) => {
        const reply = await enter(client, key);
        assert.equal(reply.status(), 204);
        const pass = reply.headers()["set-cookie"];
        assert.match(pass, /HttpOnly; SameSite=Lax/);
        assert(!pass.includes(key));
        passes.add(pass);
        async function rpc(name, args = []) {
          const res = await client.post("/api/rpc", {
            headers: { "X-MyPad-Request": "1", Origin: origin },
            data: { name, boardId: "", args },
          });
          assert.equal(res.status(), 200, name);
          const data = await res.json();
          assert.ok(data.ok, name + " " + (data.error?.code || ""));
          return data.value;
        }
        assert.ok((await rpc("getPublicInfo")).ready);
        const tab = random();
        const ticket = await rpc("beginSchoolLogin", [tab, null, "login"]);
        const box = await f.approve(ticket, {
          sub: "learner-" + i,
          name: "測試" + i,
          email: "student" + i + "@example.test",
        });
        const user = await rpc("finishSchoolLogin", [
          tab,
          null,
          ticket.id,
          box,
        ]);
        assert.equal(user.landingView, "home");
        assert(!app.boards.canCreate(user.identity));
        await rpc("joinByCode", [user.token, code]);
        return user.identity.sub;
      }),
    );
    assert.equal(passes.size, 40);
    assert.equal(new Set(results).size, 40);
    assert.equal(indicators.length, 40);
    assert.equal(
      store.board("").data.members.filter((m) => results.includes(m.sub))
        .length,
      40,
    );
  },
);
test("Direct NTPC adapter remains independent when Google relay is unavailable (simulated provider)", async (t) => {
  const { app, auth, origin, enter } = await setup(t, true);
  app.boards.initialize({ sub: "ntpc:mock-teacher", name: "教師" });
  await assert.rejects(enter("student"), /無法連線/);
  const browser = "d".repeat(64);
  const started = auth.beginNtpcBrowser("", browser, origin);
  const url = new URL(started.url);
  assert.equal(url.origin, "https://openid.ntpc.edu.tw");
  const back = new URL(url.searchParams.get("openid.return_to"));
  assert.equal(back.origin, origin);
  const subject = url.origin + "/OpenId/simulated";
  const fields = {
    state: back.searchParams.get("state"),
    "openid.ns": "http://specs.openid.net/auth/2.0",
    "openid.mode": "id_res",
    "openid.op_endpoint": url.origin + url.pathname,
    "openid.return_to": back.href,
    "openid.claimed_id": subject,
    "openid.identity": subject,
    "openid.assoc_handle": "local-only",
    "openid.response_nonce": new Date().toISOString() + random(),
    "openid.sreg.fullname": "新北模擬帳號",
    "openid.sig": "local-test-only",
    "openid.signed":
      "op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle,sreg.fullname",
  };
  const result = await auth.ntpcCallback(fields, origin);
  const code = result.url.split("#login=")[1];
  assert.throws(() => auth.finishNtpcBrowser("", code, "0".repeat(64)));
  assert.equal(
    auth.finishNtpcBrowser("", code, browser).identity.authProvider,
    "ntpc",
  );
  await assert.rejects(auth.ntpcCallback(fields, origin));
});
test("Only local setup can claim owner. Same email grants no rights. Joining by code survives a fresh login.", async (t) => {
  const { auth, store, pilot, boards, origin, enter, rpc } = await setup(t);
  await assert.rejects(enter("first"));
  await assert.rejects(enter("visitor", "owner", null, random()));
  const cap = pilot.ownerUrl().split("=")[2];
  const owner = await enter("adult", "owner", null, cap);
  assert.equal(store.setting("owner").sub, owner.identity.sub);
  assert.equal(boards.canCreate(owner.identity), true);
  await assert.rejects(enter("visitor", "owner", null, cap));
  const learner = await enter("student");
  assert.equal(learner.landingView, "home");
  assert.equal(boards.canCreate(learner.identity), false);
  const list = (i) => boards.call("", "listMyBoards", [], i, origin).boards;
  assert.equal(list(learner.identity).length, 0);
  const row = store.board("");
  assert.ok(
    boards.call("", "joinByCode", [row.meta.joinCode], learner.identity, origin)
      .saved,
  );
  auth.logout(learner.token);
  const later = await enter("student");
  assert.equal(later.identity.sub, learner.identity.sub);
  assert.equal(list(later.identity).length, 1);
  assert.equal(boards.canCreate(later.identity), false);
  const other = await enter("other");
  assert.equal(list(other.identity).length, 0);
  const course = "a".repeat(64);
  const create = (identity) =>
    boards.call(
      "",
      "createBlankBoard",
      [{ operationId: course, title: "第二班" }],
      identity,
      origin,
    );
  assert.throws(() => create(other.identity));
  create(owner.identity);
  assert.equal(
    (await enter("other", "login", null, null, course)).landingView,
    "home",
  );
  assert.ok(
    boards.call(
      "",
      "joinByCode",
      [store.board(course).meta.joinCode],
      other.identity,
      origin,
    ).saved,
  );
  assert.equal(
    (await enter("other", "login", null, null, course)).landingView,
    "board",
  );
  store.setSetting("pilotTeachers", [other.identity.sub]);
  assert.equal(boards.canCreate(other.identity), true);
  store.setSetting("pilotTeachers", []);
  assert.equal(boards.canCreate(other.identity), false);
  await assert.rejects(
    rpc("beginSchoolLogin", [random(), other.token, "link"]),
  );
  const ntpc = auth.links.resolve("ntpc", "sample", {
    name: "測試新北",
    email: "same@example.test",
  });
  const tab = random(),
    pending = {
      boardId: "",
      origin,
      kind: "login",
      view: "home",
      verifierHash: digest(tab),
    };
  const code = auth.handoff(pending, ntpc).url.split("#login=")[1];
  const original = auth.finish("", code, tab);
  await assert.rejects(
    enter("student", "link", original.token),
    (e) => e.code === "IDENTITY_IN_USE",
  );
  const link = await enter("unoccupied", "link", original.token);
  assert.ok(link.confirmLink);
  assert.deepEqual(auth.account(original.token).linked, ["ntpc"]);
  assert.throws(() => auth.confirmLink(other.token, link.ticket));
  auth.confirmLink(original.token, link.ticket);
  assert.equal((await enter("unoccupied")).identity.sub, ntpc.sub);
  assert.deepEqual(auth.account(original.token).linked, ["ntpc", "google"]);
});
for (const model of [
  "iPad Mini",
  "iPad Pro 11 landscape",
  ...(process.env.PILOT_CHROME ? ["Desktop Chrome"] : []),
]) {
  test(
    "Isolated MyPad board · Google popup and direct NTPC coexist · " + model,
    { timeout: 45000 },
    async (t) => {
      const { app, site, origin, store, f, indicators, classroom } =
        await setup(t, false, true, model !== "iPad Pro 11 landscape");
      app.boards.initialize({
        sub: "ntpc:mock-teacher",
        name: "測試教師",
        email: "teacher@example.test",
      });
      const browser =
        model === "Desktop Chrome"
          ? await chromium.launch({ channel: "chrome" })
          : await webkit.launch();
      t.after(() => browser.close());
      const ctx = await browser.newContext({
        ...devices[model],
        ignoreHTTPSErrors: true,
      });
      ctx.setDefaultTimeout(8000);
      await ctx.route("**/*", (route) => {
        const u = new URL(route.request().url());
        if (u.host === "accounts.google.com" && u.pathname === "/gsi/client")
          return route.fulfill({
            contentType: "application/javascript",
            body: 'document.cookie="g_csrf_token=test-csrf; Path=/; Secure; SameSite=None";',
          });
        if (![site, origin].includes(u.origin)) return route.abort();
        return route.continue();
      });
      const main = await ctx.newPage();
      main.on("pageerror", (e) =>
        console.log("Page error", e.message.slice(0, 140)),
      );
      await main.goto(classroom?.url ?? origin + "/?view=home");
      const google = main.locator("#schoolGoogle"),
        ntpc = main.locator("#ntpcLoginButton");
      await google.waitFor({ state: "visible" });
      if (classroom) {
        assert.equal(new URL(main.url()).hash, "");
        assert.equal(new URL(main.url()).pathname, "/");
        assert(
          !(await main.evaluate(() => document.cookie)).includes("mypad_class"),
        );
      }
      assert.ok((await google.isEnabled()) && (await ntpc.isEnabled()));
      async function gap(x, y) {
        const a = await x.boundingBox(),
          b = await y.boundingBox();
        assert.ok(
          a &&
            b &&
            Math.max(
              a.x - b.x - b.width,
              b.x - a.x - a.width,
              a.y - b.y - b.height,
              b.y - a.y - a.height,
            ) >= 8,
        );
      }
      await gap(google, ntpc);
      if (process.env.PILOT_SCREENSHOTS && model === "iPad Mini")
        await main.screenshot({ path: "docs/dual-login.png", scale: "css" });
      await main.evaluate(() => {
        window.originalOpen = window.open;
        window.open = () => null;
      });
      await google.click();
      assert.match(
        await main.locator("#schoolError").innerText(),
        /彈出式視窗/,
      );
      assert.ok(await ntpc.isEnabled());
      await main.evaluate(() => {
        window.open = window.originalOpen;
      });
      const popup = async () => {
        const w = ctx.waitForEvent("page");
        await google.click();
        const win = await w;
        await win.waitForURL(site + "/begin");
        await win.locator("#g_id_onload").waitFor({ state: "attached" });
        return win;
      };
      await popup();
      await main.bringToFront();
      await gap(main.locator("#schoolCancel"), main.locator("#schoolReceive"));
      await main.locator("#schoolCancel").click();
      assert.ok(await ntpc.isEnabled());
      const win = await popup();
      const nonce = await win
        .locator("#g_id_onload")
        .getAttribute("data-nonce");
      const token = await sign(nonce, {
        name: "王小明",
        email: "person@example.test",
      });
      await win.evaluate((jwt) => {
        const form = document.createElement("form");
        form.method = "post";
        form.action = "/auth/google/callback";
        for (const [name, value] of Object.entries({
          credential: jwt,
          g_csrf_token: "test-csrf",
        })) {
          const input = document.createElement("input");
          input.name = name;
          input.value = value;
          form.append(input);
        }
        document.body.append(form);
        form.submit();
      }, token);
      await win.waitForURL(site + "/auth/google/callback");
      const yes = win.locator("[value=yes]"),
        no = win.locator("[value=no]");
      await gap(yes, no);
      if (process.env.PILOT_SCREENSHOTS && model === "iPad Mini")
        await win
          .locator("main")
          .screenshot({ path: "docs/confirm.png", scale: "css" });
      if (model === "iPad Mini")
        await win.evaluate(() => {
          window.opener = null;
        });
      await yes.click({ noWaitAfter: true });
      if (model === "iPad Mini") {
        await win.waitForURL(site + "/v2/confirm");
        await main.bringToFront();
        await main.locator("#schoolReceive").click();
      }
      // The home shell is visible before the authenticated identity has rendered.
      const greetingFor = (name) =>
        main
          .locator("#homeGreeting")
          .filter({ hasText: name })
          .waitFor({ state: "visible" });
      await greetingFor("王小明");
      assert.match(await main.locator("#homeGreeting").innerText(), /王小明/);
      await gap(
        main.locator("#homeAccountLinks"),
        main.locator("#homeDisplayName"),
      );
      await gap(main.locator("#homeDisplayName"), main.locator("#homeLogout"));
      assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM pilot").get().n, 0);
      await main.reload();
      await greetingFor("王小明");
      assert.deepEqual(indicators, ["google"]);
      if (model === "iPad Mini") {
        await main.locator("#homeLogout").click();
        await ntpc.waitFor({ state: "visible" });
        await ctx.route("https://openid.ntpc.edu.tw/**", (route) => {
          const url = new URL(route.request().url());
          const back = new URL(url.searchParams.get("openid.return_to"));
          assert.equal(back.origin, origin);
          const subject = url.origin + "/OpenId/simulated";
          const fields = {
            ns: "http://specs.openid.net/auth/2.0",
            mode: "id_res",
            op_endpoint: url.origin + url.pathname,
            return_to: back.href,
            claimed_id: subject,
            identity: subject,
            assoc_handle: "test",
            response_nonce: new Date().toISOString() + random(),
            "sreg.fullname": "新北試辦教師",
            sig: "local-test-only",
            signed:
              "op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle,sreg.fullname",
          };
          for (const [key, value] of Object.entries(fields))
            back.searchParams.set("openid." + key, value);
          return route.fulfill({
            contentType: "text/html",
            body:
              "<script>location.replace(" +
              JSON.stringify(back.href) +
              ")</script>",
          });
        });
        await ntpc.click();
        await greetingFor("新北試辦教師");
        assert.match(
          await main.locator("#homeGreeting").innerText(),
          /新北試辦教師/,
        );
        assert.deepEqual(indicators, ["google", "ntpc"]);
      }
      await main.locator("#homeJoin").click();
      await main.locator("#homeJoinCode").fill(store.board("").meta.joinCode);
      await main.locator("#homeJoinSubmit").click();
      await main.waitForURL(origin + "/?view=board");
      assert.equal(
        store
          .board("")
          .data.members.filter((m) =>
            m.sub.startsWith(model === "iPad Mini" ? "ntpc:" : "google:"),
          ).length,
        1,
      );
    },
  );
}
