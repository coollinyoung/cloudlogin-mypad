// 隔離驗收專用。只在 127.0.0.1 使用 Pebble、暫存金鑰與模擬的 dynv6 REST 服務。
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { resolve, join } from "node:path";
import { createServer } from "node:net";
import { Agent, get } from "node:https";
import { once } from "node:events";
import { Resolver } from "node:dns/promises";
import { setTimeout as pause } from "node:timers/promises";
import assert from "node:assert/strict";
import acme from "acme-client";
import { issue } from "../desktop/tls.mjs";
import {
  prepareLan,
  prepareCertificate,
  verifyMaterial,
  dualTLS,
} from "../desktop/lan-https.mjs";
import { updateRecords, trialSite } from "../src/lan-dns.mjs";
import { launchBoard } from "../desktop/launcher.mjs";
import { createClassroom } from "../pilot/classroom.mjs";
import { restrict } from "../desktop/interfaces.mjs";
import { random, Broker } from "../pilot/broker.mjs";
import { checkServerIdentity } from "node:tls";
import { site, campusFixture } from "../test/lan-fixture.mjs";
import { startServer } from "../.local/board/src/server/server.mjs";
import { qr, checkHealth } from "../desktop/service.mjs";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import { webkit, devices } from "playwright";

const home = resolve(process.argv[2] || ".local/pebble"),
  dir = mkdtempSync(join(tmpdir(), "mp-net-"));
const ip = "127.0.0.1",
  children = [],
  exe = process.platform === "win32" ? ".exe" : "";
async function port() {
  const server = createServer();
  server.listen(0, ip);
  await once(server, "listening");
  const n = server.address().port;
  await new Promise((r) => server.close(r));
  return n;
}
function start(name, args) {
  const proc = spawn(join(home, name + exe), args, {
    cwd: dir,
    windowsHide: true,
    env: {
      ...process.env,
      PEBBLE_VA_NOSLEEP: "1",
      PEBBLE_WFE_NONCEREJECT: "0",
      PEBBLE_AUTHZREUSE: "0",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  proc.stdout.resume();
  proc.stderr.on("data", (chunk) => {
    if (/fatal|error listening|failed to bind/i.test(chunk))
      console.error(String(chunk).slice(0, 130));
  });
  children.push(proc);
}
async function ready(fn) {
  for (let i = 0; ; i++)
    try {
      return await fn();
    } catch (e) {
      if (i === 40) throw e;
      await pause(150);
    }
}
function read(url, ca, extra = {}) {
  return new Promise((ok, fail) => {
    const req = get(
      url,
      { ca, agent: false, rejectUnauthorized: true, timeout: 4000, ...extra },
      (res) => {
        const data = [],
          fingerprint = res.socket.getPeerCertificate().fingerprint256;
        res.on("data", (b) => data.push(b));
        res.on("end", () =>
          ok({
            fingerprint,
            status: res.statusCode,
            text: Buffer.concat(data).toString(),
            headers: res.headers,
          }),
        );
      },
    );
    req.on("timeout", () => req.destroy(Error("timeout")));
    req.on("error", fail);
  });
}
const decode = (uri) => {
  const p = PNG.sync.read(Buffer.from(uri.split(",")[1], "base64"));
  return jsQR(new Uint8ClampedArray(p.data), p.width, p.height).data;
};
let app, browser;
try {
  const cred = await issue(ip),
    api = ip + ":" + (await port()),
    admin = ip + ":" + (await port()),
    dns = ip + ":" + (await port()),
    control = "http://" + ip + ":" + (await port());
  const config = {
    pebble: {
      listenAddress: api,
      managementListenAddress: admin,
      certificate: "test.crt",
      privateKey: "test.key",
      httpPort: 5002,
      tlsPort: 5001,
      profiles: {
        default: { description: "MyPad lab", validityPeriod: 7776000 },
      },
    },
  };
  writeFileSync(join(dir, "config.json"), JSON.stringify(config));
  writeFileSync(join(dir, "test.crt"), cred.cert);
  writeFileSync(join(dir, "test.key"), cred.key);
  start("pebble-challtestsrv", [
    "-dnsserver",
    dns,
    "-management",
    control.slice(7),
    "-http01=",
    "-https01=",
    "-doh=",
    "-tlsalpn01=",
  ]);
  start("pebble", ["-config", "config.json", "-dnsserver", dns]);
  const ca = (await ready(() => read("https://" + admin + "/roots/0", cred.ca)))
    .text;
  assert.match(ca, /BEGIN CERTIFICATE/);
  console.log("OK Pebble local ACME + isolated DNS");
  const resolver = new Resolver({ timeout: 1500, tries: 1 });
  resolver.setServers([dns]);
  const trial = campusFixture(),
    { env, host } = trial;
  const plan = trialSite(env, host),
    { name, origin } = plan;
  const teacher = "10.195.227.35",
    student = "10.195.228.50";
  const records = [],
    actions = [];
  const dnsApi = async (url, options) => {
    const u = new URL(url);
    assert.equal(u.origin, "https://dynv6.com");
    assert.equal(options.headers.Authorization, "Bearer " + env.DYNV6_TOKEN);
    const p = u.pathname;
    if (p.endsWith("/by-name/" + env.DYNV6_ZONE))
      return Response.json({ id: 31, name: env.DYNV6_ZONE });
    if (options.method === "GET") return Response.json(records);
    const body = options.body ? JSON.parse(options.body) : null;
    const record = records.find((r) => p.endsWith("/" + r.id));
    if (options.method === "DELETE") records.splice(records.indexOf(record), 1);
    else if (options.method === "PATCH") Object.assign(record, body);
    else records.push({ ...body, id: records.length + 1 });
    const entry = body || record;
    const set = entry.type === "A" ? "set-a" : body ? "set-txt" : "clear-txt";
    const payload = {
      host: entry.name + "." + env.DYNV6_ZONE + ".",
      ...(set === "set-a"
        ? { addresses: [entry.data] }
        : body
          ? { value: entry.data }
          : {}),
    };
    if (set === "set-a") {
      payload.host = payload.host.slice(0, -1);
      await fetch(control + "/clear-a", {
        method: "POST",
        body: JSON.stringify({ host: payload.host }),
      });
    }
    const res = await fetch(control + "/" + (set === "set-a" ? "add-a" : set), {
      method: "POST",
      body: JSON.stringify(payload),
    });
    assert.ok(res.ok, "DNS " + set);
    return Response.json({});
  };
  const broker = {
    lan: async (action, name, value) => {
      actions.push(action);
      const res = await updateRecords(
        env,
        host,
        new URLSearchParams({ action, name, value }),
        dnsApi,
      ).catch((e) => {
        console.error(action, e.message.slice(0, 100));
        throw e;
      });
      assert.ok(res);
      return res;
    },
  };
  const keys = new Map(),
    secret = { read: (k) => keys.get(k), write: (k, v) => keys.set(k, v) };
  const lookup = async (n) =>
    (await resolver.resolve4(n)).map((address) => ({ address }));
  acme.axios.defaults.httpsAgent = new Agent({ ca: cred.ca });
  acme.axios.defaults.proxy = false;
  acme.axios.defaults.timeout = 6000;
  acme.axios.defaults.acmeSettings.retryMaxAttempts = 1;
  const client = (accountKey, accountUrl) => {
    const c = new acme.Client({
      directoryUrl: "https://" + api + "/dir",
      accountKey,
      accountUrl,
      backoffMin: 200,
      backoffMax: 1000,
    });
    c.verifyChallenge = async (a, ch) =>
      assert.deepEqual(await resolver.resolveTxt("_acme-challenge." + name), [
        [await c.getChallengeKeyAuthorization(ch)],
      ]);
    const auto = c.auto.bind(c);
    c.auto = async (opts) => {
      try {
        return await auto(opts);
      } catch (e) {
        console.error("lab ACME:", e.message.slice(0, 145));
        throw e;
      }
    };
    return c;
  };
  const cfg = {
    broker,
    secret,
    ip: teacher,
    resolve: lookup,
    client,
    ca,
    pause: async () => pause(120),
  };
  const cert = await prepareCertificate({ ...cfg, ip: undefined });
  assert.deepEqual(actions, ["plan", "present", "cleanup"]);
  assert.equal(records.length, 0);
  assert.ok(!("origin" in cert || "material" in cert || "url" in cert));
  const first = await prepareLan(cfg);
  assert.deepEqual(actions, ["plan", "present", "cleanup", "plan", "address"]);
  assert.equal(first.info.fingerprint, cert.fingerprint);
  console.log(
    "OK TXT-only certificate with no address or QR, subsequently reused on verified LAN",
  );
  assert.equal(records.length, 1);
  assert.equal(first.info.name, name);
  await assert.rejects(verifyMaterial(name, first.material));
  await assert.rejects(
    verifyMaterial(name, { ...first.material, key: cred.key }, ca),
  );
  console.log(
    "OK DNS-01 order, exact TXT cleanup, local CA trusted only inside test, bad key rejected",
  );
  const next = await prepareLan({ ...cfg, ip: "10.195.227.39" });
  assert.equal(first.info.fingerprint, next.info.fingerprint);
  assert.equal(records[0].data, "10.195.227.39");
  assert.equal(actions.filter((a) => a === "present").length, 1);
  await assert.rejects(
    prepareLan({ ...cfg, resolve: async () => [{ address: "192.0.2.1" }] }),
    /DNS/,
  );
  const renewal = await prepareLan({
    ...cfg,
    now: () => first.info.expiry - 86400000,
  });
  assert.notEqual(renewal.info.fingerprint, first.info.fingerprint);
  assert.equal(records.length, 1);
  console.log(
    "OK address change, cached certificate, stale DNS blocked, reissuance before expiry",
  );
  const original = await issue(teacher);
  const dual = dualTLS(original, first);
  const legacy = restrict({ ip: teacher, bits: 24 });
  const entry = createClassroom(origin, { localIP: teacher, legacy });
  const url = decode(await qr(entry.url));
  assert.equal(url, entry.url);
  await launchBoard(
    {
      activeCertificate: () => ({ ...first.info, ip: teacher }),
      connectionURL: () => url,
    },
    { open: () => assert.fail(), trust: () => assert.fail() },
  ).then(
    () => assert.fail(),
    (e) => assert.match(e.message, /連線已變更/),
  );
  const info = { ...first.info, ip: teacher };
  let opened;
  await launchBoard(
    { activeCertificate: () => info, connectionURL: () => url },
    { open: (u) => (opened = u), trust: () => assert.fail() },
  );
  assert.equal(opened, url);
  const bind = await port();
  const localOrigin = "https://" + ip + ":" + bind;
  const localBroker = new Broker(
    { ...host, origin: "https://" + teacher + ":8943" },
    trial.cloud,
    site,
  );
  app = await startServer({
    host: ip,
    port: bind,
    tls: dual.options,
    dist: ".local/board/dist",
    directory: join(dir, "board"),
    authOptions: {
      pilot: new Broker({ ...host, origin }, trial.cloud, site),
      verifyNtpc: async (p) => assert.equal(p["openid.sig"], "local-test-only"),
      workshop: true,
      classroom: entry,
      legacyBroker: localBroker,
    },
  });
  // 所有連線均為回環。測試端模擬不同來源，程式本身仍只讀 TCP，不採用代理標頭。
  let peer = teacher;
  app.server.prependListener("request", (req) => {
    Object.defineProperty(req.socket, "remoteAddress", {
      configurable: true,
      value: peer,
    });
    Object.defineProperty(req.socket, "localAddress", {
      configurable: true,
      value: teacher,
    });
  });
  // 只將目的 TCP 位址換為回環，舊 IP 保留自己的名稱核對、測試 CA、Host 和子網限制。
  const old = {
    servername: "",
    headers: { host: teacher + ":8943" },
    checkServerIdentity: (_, leaf) => checkServerIdentity(teacher, leaf),
  };
  const oldIP = () => read(localOrigin + "/health", original.ca, old);
  assert.equal((await oldIP()).status, 200);
  const opts = { servername: name, headers: { host: new URL(origin).host } };
  for (const expected of [first, renewal]) {
    if (expected === renewal) dual.replace(renewal);
    const reply = await read(localOrigin + "/health", ca, opts);
    assert.equal(reply.status, 200);
    assert.equal(reply.fingerprint, expected.info.fingerprint);
  }
  await assert.rejects(read(localOrigin + "/health", cred.ca, opts));
  console.log(
    "OK QR, launcher without root installation, SNI and live certificate replacement",
  );
  peer = student;
  assert.equal((await read(localOrigin + "/class", ca, opts)).status, 403);
  peer = teacher;
  // 測試資料只存在暫存教室。
  browser = await webkit.launch();
  await testTablet({
    browser,
    app,
    origin,
    site,
    trial,
    entry,
    ca,
    ip,
    bind,
    setPeer: (value) => {
      peer = value;
    },
    teacher,
    student,
  });
  peer = "10.195.227.36";
  assert.equal((await oldIP()).status, 200);
  peer = student;
  const refused = await oldIP();
  assert.equal(refused.status, 403);
  assert.match(refused.text, /連線提示/);
  assert.equal(
    (await read(localOrigin + "/", ca, { ...opts, headers: old.headers }))
      .status,
    403,
  );
  console.log(
    "OK original IP certificate + same-subnet entry, cross-subnet direct IP and SNI mismatch refused",
  );
  // 退回原 IP 模式並重開同一間隔離教室。比對實際 SQLite 內容和原模式的拒絕頁。
  const boardID = "b".repeat(64);
  const previous = app.store.board(boardID);
  assert.equal(previous.data.title, "指定看板");
  await app.close();
  app = null;
  app = await startServer({
    host: ip,
    port: bind,
    tls: { key: cred.key, cert: cred.cert },
    directory: join(dir, "board"),
    dist: ".local/board/dist",
    authOptions: {
      pilot: new Broker({ ...host, origin: localOrigin }, trial.cloud, site),
      workshop: true,
      allow: () => legacy(peer),
    },
  });
  assert.equal(app.pilot.roles.pending(), false);
  const restored = app.store.board(boardID);
  assert.equal(restored.data.title, previous.data.title);
  assert.equal(restored.meta.joinCode, previous.meta.joinCode);
  assert.deepEqual(restored.data.members, previous.data.members);
  const blocked = await read(localOrigin + "/", cred.ca);
  assert.equal(blocked.status, 403);
  assert.match(blocked.text, /連線提示/);
  assert.ok(!blocked.text.includes(previous.meta.joinCode));
  peer = teacher;
  const ping = await read(localOrigin + "/health", cred.ca);
  assert.equal(ping.status, 200);
  await checkHealth(localOrigin, cred.ca, {
    ip,
    fingerprint: ping.fingerprint,
  });
  await assert.rejects(
    checkHealth(localOrigin, cred.ca, {
      ip,
      fingerprint: first.info.fingerprint,
    }),
    /教師電腦/,
  );
  console.log(
    "OK restored IP-only mode, local classroom title, membership, join code, TLS endpoint check and readable refusal",
  );
} finally {
  await browser?.close();
  await app?.close();
  for (const proc of children.reverse()) {
    if (proc.exitCode === null) {
      const stopped = once(proc, "exit");
      proc.kill();
      await stopped;
    }
  }
  rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
}
import { request as requestHTTPS } from "node:https";
import { submitMockGoogle, mockNtpc } from "../test/mock-identity.mjs";

async function testTablet({
  browser,
  app,
  origin,
  site,
  trial,
  entry,
  ca,
  ip,
  bind,
  setPeer,
  teacher,
  student,
}) {
  const { store, boards, auth, pilot } = app;
  setPeer(teacher);
  const tab = random();
  const rpc = (name, args) =>
    pilot.rpc(name, { boardId: "", browser: "local-teacher", origin, args });
  const pending = await rpc("beginSchoolLogin", [tab, null, "login"]);
  const { confirm } = await trial.preview(
    pending,
    { sub: "lab-only-staff" },
    origin,
  );
  const signed = (await (await confirm()).text()).match(
    /data-box="([^"]+)"/,
  )[1];
  const user = await rpc("finishSchoolLogin", [tab, null, pending.id, signed]);
  const identity = auth.session(user.token).identity;
  assert.equal(pilot.roles.pending(), false);
  const id = "b".repeat(64);
  boards.call(
    "",
    "createBlankBoard",
    [{ operationId: id, title: "指定看板" }],
    identity,
    origin,
  );
  async function tablet() {
    const context = await browser.newContext(devices["iPad Mini"]);
    context.setDefaultTimeout(8500);
    await context.route("**/*", async (route) => {
      const r = route.request(),
        u = new URL(r.url()),
        headers = await r.allHeaders(),
        body = r.postDataBuffer();
      if (u.host === "accounts.google.com" && u.pathname === "/gsi/client")
        return route.fulfill({
          contentType: "application/javascript",
          body: 'document.cookie="g_csrf_token=test-csrf; Path=/; Secure; SameSite=None";',
        });
      // WebKit 的攔截層不提供 Cookie 標頭。只轉送目前測試來源自己的瀏覽器 Cookie。
      if (!headers.cookie && [site, origin].includes(u.origin)) {
        const cookies = await context.cookies(u.href);
        if (cookies.length)
          headers.cookie = cookies
            .map((c) => c.name + "=" + c.value)
            .join("; ");
      }
      if (u.origin === site) {
        const res = await trial.cloud(u.href, {
          method: r.method(),
          headers,
          ...(body ? { body } : {}),
        });
        return route.fulfill({
          status: res.status,
          headers: Object.fromEntries(res.headers),
          body: Buffer.from(await res.arrayBuffer()),
        });
      }
      if (u.origin !== origin) return route.abort();
      // 只將測試名稱送回本機 HTTPS。驗證原名稱、測試鏈和 SNI，不更改電腦 DNS 或信任庫。
      const result = await new Promise((ok, fail) => {
        const req = requestHTTPS(
          {
            hostname: ip,
            port: bind,
            path: u.pathname + u.search,
            servername: u.hostname,
            headers: {
              ...headers,
              host: u.host,
              "accept-encoding": "identity",
            },
            method: r.method(),
            agent: false,
            ca,
            rejectUnauthorized: true,
          },
          (res) => {
            const chunks = [];
            res.on("data", (chunk) => chunks.push(chunk));
            res.on("end", () => {
              const out = { ...res.headers };
              delete out["transfer-encoding"];
              delete out.connection;
              if (out["set-cookie"])
                out["set-cookie"] = out["set-cookie"].join("\n");
              ok({
                status: res.statusCode,
                headers: out,
                body: Buffer.concat(chunks),
              });
            });
          },
        );
        req.on("error", fail);
        req.end(body || undefined);
      });
      // Playwright 無法以 fulfill 回覆 303。僅在新北回呼時模擬同來源重新導向。
      if (result.status === 303 && u.pathname === "/auth/ntpc/callback") {
        const target = new URL(result.headers.location, origin);
        assert.equal(target.origin, origin);
        return route.fulfill({
          contentType: "text/html",
          body:
            "<script>location.replace(" +
            JSON.stringify(target.href) +
            ")</script>",
        });
      }
      return route.fulfill(result);
    });
    const page = await context.newPage();
    page.on("pageerror", (e) =>
      console.log("page error", e.message.slice(0, 75)),
    );
    return page;
  }
  const staff = await tablet();
  await staff.context().addCookies([
    {
      name: "mypad_pilot_session",
      value: user.token,
      url: origin,
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
    },
  ]);
  const classroomQR = decode(await qr(entry.url));
  await staff.goto(classroomQR);
  await staff.waitForURL(origin + "/?view=home");
  const codes = [];
  for (const key of [id, ""]) {
    const path = origin + (key ? "/?board=" + key : "/?view=board");
    await staff.goto(path);
    await staff.click("#menuButton");
    await staff.click("#classAccessButton");
    await staff.waitForSelector("#downloadQRImage:enabled");
    const link = decode(
      await staff.locator("#qrCanvas").evaluate((c) => c.toDataURL()),
    );
    assert.equal(link, entry.boardURL(key));
    codes.push({ link, key, path });
  }
  await staff.context().close();
  console.log("OK iPad Mini WebKit: launch QR and two in-board QRs decoded");
  setPeer(student);
  for (const { key, link, path } of codes) {
    const p = await tablet();
    const ctx = p.context();
    await p.goto(link);
    await p.waitForURL(path);
    await p.waitForSelector("#schoolGoogle:enabled");
    if (key) {
      const popup = ctx.waitForEvent("page");
      await p.click("#schoolGoogle");
      const win = await popup;
      await win.waitForURL(site + "/begin");
      await submitMockGoogle(win, site);
      await win.locator("[value=yes]").click({ noWaitAfter: true });
    } else {
      await mockNtpc(ctx, origin);
      await p.click("#ntpcLoginButton");
    }
    await p.waitForSelector("#joinPanel:visible");
    assert.equal(p.url(), path);
    const expected = store.board(key);
    await p.fill("#joinCode", store.board(key ? "" : id).meta.joinCode);
    await p.click("#joinForm button");
    await p.waitForSelector("#joinForm button:enabled");
    assert.ok(await p.isVisible("#joinPanel"));
    await p.fill("#joinCode", expected.meta.joinCode);
    await p.click("#joinForm button");
    await p.waitForSelector("#board:visible");
    assert.equal(await p.innerText("#boardTitle"), expected.data.title);
    assert.equal(
      boards.canCreate(
        store.board(key).data.members.find((m) => m.sub !== identity.sub),
      ),
      false,
    );
    await ctx.close();
    console.log(
      "OK WebKit cross-network",
      key ? "Google" : "NTPC",
      "simulated login, wrong code, retry, assigned board",
    );
  }
  const invalid = await tablet();
  await invalid.goto(createClassroom(origin).url);
  await invalid.locator("#state").filter({ hasText: "無法使用" }).waitFor();
  setPeer("203.0.113.27");
  await invalid.goto("about:blank");
  const res = await invalid.goto(entry.url);
  assert.equal(res.status(), 403);
  assert.match(await invalid.innerText("body"), /這台裝置目前無法進入看板/);
  await invalid.context().close();
  console.log("OK retired QR refused, non-LAN denied with readable 403 page");
}
