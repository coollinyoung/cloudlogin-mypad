import { PNG } from "pngjs";
import jsQR from "jsqr";
import { qr as launcherQR } from "../desktop/service.mjs";
// 與 iPad 共用隔離教室、兩種模擬登入及實際看板 QR 解碼流程。
const phone = process.env.MYPAD_IPHONE;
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
import { completeLogin, loginManager, sessionRole } from "../pilot/roles.mjs";
import { Store, randomId } from "../.local/board/src/server/database.mjs";
import { BoardService } from "../.local/board/src/server/boards.mjs";
test("Role assignments and student cutoff survive restart, unassigned sessions expire without extra directory records", (t) => {
  const temp = mkdtempSync(path.join(tmpdir(), "mypad-login-roles-"));
  let store = new Store(temp);
  t.after(() => {
    store.close();
    rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
  });
  const id = {
    sub: "google:assigned",
    name: "Teacher",
    authProvider: "google",
  };
  const visitor = { ...id, sub: "google:visitor" };
  const manager = loginManager(store, new BoardService(store));
  store.put("session", "first", completeLogin(store, id), 60000);
  store.put("session", "second", completeLogin(store, visitor), 60000);
  assert.equal(manager.status().accounts.length, 2);
  manager.assign({ sub: id.sub, role: "teacher", boardIds: [] });
  const { from } = manager.schedule("now");
  store.remove("session", "first");
  store.remove("session", "second");
  store.close();
  store = new Store(temp);
  const service = new BoardService(store),
    after = loginManager(store, service);
  assert.equal(after.status().from, from);
  assert.deepEqual(
    after.status().accounts.map((a) => [a.sub, a.role]),
    [[id.sub, "teacher"]],
  );
  assert.equal(
    service.canCreate(sessionRole(store, completeLogin(store, id))),
    false,
  );
  after.schedule("off");
  assert.equal(
    service.canCreate(sessionRole(store, completeLogin(store, id))),
    true,
  );
});
const pem = await generate([{ name: "commonName", value: "localhost" }], {
  keySize: 2048,
  algorithm: "sha256",
});
const tls = { cert: pem.cert, key: pem.private };
async function setup(
  t,
  offline = false,
  testProvider = false,
  shared = false,
  workshop = false,
) {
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
  let updatesOpened = 0;
  const app = await startServer({
    openUpdates: () => updatesOpened++,
    directory: temp,
    dist: ".local/board/dist",
    port,
    host: "127.0.0.1",
    tls,
    authOptions: {
      pilot: f.brokers[0],
      workshop,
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
    updatesOpened: () => updatesOpened,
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
test("First login gate survives restart, opens to other devices only after teacher verification", (t) => {
  const temp = mkdtempSync(path.join(tmpdir(), "mypad-login-roles-"));
  let store = new Store(temp);
  t.after(() => {
    store.close();
    rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
  });
  const start = () => {
    const manager = loginManager(store, new BoardService(store));
    manager.initialize();
    return manager;
  };
  const pc = { localAddress: "192.168.1.12", remoteAddress: "192.168.1.12" };
  const ipad = { ...pc, remoteAddress: "192.168.1.13" };
  const first = start();
  assert.ok(first.canConnect(pc));
  assert.equal(first.canConnect(ipad), false);
  store.close();
  store = new Store(temp);
  const again = start();
  assert.equal(again.canConnect(ipad), false);
  const u = { sub: "google:trainer", authProvider: "google", name: "講師" };
  store.transaction(() =>
    store.put("session", "simulated", completeLogin(store, u), 60000),
  );
  assert.ok(again.canConnect(ipad));
  store.close();
  store = new Store(temp);
  assert.equal(start().pending(), false);
  assert.equal(store.setting("owner").sub, u.sub);
});
test("Fresh Windows workshop gives only the first completed Google login the default classroom", async (t) => {
  const { pilot, store, auth, boards, enter, origin } = await setup(
    t,
    false,
    false,
    false,
    true,
  );
  assert.ok(pilot.roles.pending());
  assert.throws(() => pilot.roles.schedule("now"), /請先/);
  const row = store.board("");
  const first = await enter("lecturer");
  const second = await enter("participant");
  assert.equal(pilot.roles.pending(), false);
  assert.equal(store.setting("owner").sub, first.identity.sub);
  assert.equal(store.board("").data.ownerSub, first.identity.sub);
  assert.deepEqual(store.board("").meta, row.meta);
  assert.ok(
    boards.call("", "getBoard", [], auth.session(first.token).identity, origin)
      .isBoardOwner,
  );
  assert.equal(boards.canCreate(auth.session(second.token).identity), false);
  assert.equal(
    pilot.roles.status().accounts.find((a) => a.sub === first.identity.sub)
      .role,
    "teacher",
  );
  pilot.roles.assign({
    sub: first.identity.sub,
    role: "student",
    boardIds: [],
  });
  auth.logout(first.token);
  pilot.roles.initialize();
  assert.equal(
    boards.canCreate(auth.session((await enter("lecturer")).token).identity),
    false,
  );
  assert.equal(
    boards.canCreate(
      auth.session((await enter("participant3")).token).identity,
    ),
    false,
  );
});
test("First NTPC login requires completed handoff and atomically rolls back if saving the session fails", async (t) => {
  const { auth, store, pilot, enter, boards, origin, rpc } = await setup(
    t,
    false,
    false,
    false,
    true,
  );
  const tab = random(),
    ticket = await rpc("beginSchoolLogin", [tab, null, "login", null]);
  await rpc("cancelSchoolLogin", [tab, null, ticket.id]);
  assert.ok(pilot.roles.pending());
  const id = auth.links.resolve("ntpc", "workshop-teacher", {
    name: "研習講師",
  });
  function finish(proof = tab) {
    const p = {
      boardId: "",
      origin,
      kind: "login",
      view: "home",
      verifierHash: digest(tab),
    };
    const code = auth.handoff(p, id).url.split("#login=")[1];
    return auth.finish("", code, proof);
  }
  assert.throws(() => finish(random()));
  const old = store.setting("owner").sub;
  store.db.exec(
    "CREATE TEMP TRIGGER blocked BEFORE INSERT ON records WHEN NEW.kind='session' BEGIN SELECT RAISE(ABORT,'full'); END",
  );
  assert.throws(() => finish(), /full/);
  assert.ok(pilot.roles.pending());
  assert.equal(store.board("").data.ownerSub, old);
  assert.equal(store.setting("schoolRole:" + id.sub), null);
  store.db.exec("DROP TRIGGER blocked");
  const u = finish();
  assert.equal(u.landingView, "home");
  assert.equal(store.setting("owner").sub, id.sub);
  assert.equal(
    boards.accountProfile(auth.session(u.token).identity).loginRole,
    "授課教師",
  );
  assert.equal(
    boards.canCreate(auth.session((await enter("other")).token).identity),
    false,
  );
  pilot.roles.schedule("now");
  assert.equal(boards.canCreate(auth.session(finish().token).identity), false);
  assert.equal(boards.canCreate(auth.session(u.token).identity), true);
});
test("Legacy synthetic owner is never a new first-login invitation", async (t) => {
  const { boards, store, pilot, auth, enter } = await setup(t);
  boards.initialize({ sub: "pilot:" + "a".repeat(64), name: "共學教室" });
  const original = store.board("");
  pilot.roles.initialize();
  assert.equal(pilot.roles.pending(), false);
  const visitor = await enter("upgrade-visitor");
  assert.equal(boards.canCreate(auth.session(visitor.token).identity), false);
  assert.deepEqual(store.board(""), original);
});
test("舊教室的授課教師登入後，看板名稱與首頁相同，啟動器可開啟 Drive 授權", async t => {
  const { app, boards, store, pilot, enter, auth, origin } = await setup(t);
  const { desktopActions } = await import("../desktop/drive.mjs");
  const placeholder = { sub: "pilot:" + "c".repeat(64), name: "共學教室" };
  boards.initialize(placeholder);
  pilot.roles.initialize();
  const teacher = await enter("teacher");
  const sub = teacher.identity.sub;
  const call = (method, args = []) =>
    boards.call("", method, args, auth.session(teacher.token).identity, origin);
  app.drive.clientId = "demo.apps.googleusercontent.com";
  app.drive.vault = { encrypt: String, decrypt: String };
  const opened = [];
  const run = desktopActions(app, {openExternal: url => opened.push(new URL(url))});
  assert.deepEqual((await run("driveStatus")).teachers, []);
  call("joinByCode", [store.board("").meta.joinCode]);
  pilot.roles.assign({sub, role: "teacher", boardIds: []});
  const course = call("createBlankBoard", [{operationId: "d".repeat(64), title: "課程教學領導人工作坊"}]);
  const before = store.board(course.boardId);
  const status = pilot.roles.status();
  const account = status.accounts.find(a => a.sub === sub);
  assert.deepEqual(account.owned, [course.boardId]);
  assert.ok(account.joined.includes(""));
  for (const card of call("listMyBoards").boards)
    assert.equal(status.boards.find(b => b.id === card.id)?.title, card.title);
  assert.deepEqual((await run("driveStatus")).teachers.map(t => t.sub), [sub]);
  await run("driveAuthorize", "", sub);
  assert.equal(opened[0].origin, "https://accounts.google.com");
  assert.equal((await run("driveStatus")).pending.status, "waiting");
  await run("driveCancel");
  assert.equal(store.setting("owner").sub, placeholder.sub);
  assert.deepEqual(store.board(course.boardId), before);
});
for (const engine of [chromium, webkit]) {
  test("舊教室授權前、確認後與撤銷後，首頁和 Drive 管理均無整機備份 " + engine.name(), async t => {
    const { app, boards, store, pilot, enter, origin } = await setup(t);
    const { desktopActions } = await import("../desktop/drive.mjs");
    const placeholder = { sub: "pilot:" + "c".repeat(64), name: "共學教室" };
    boards.initialize(placeholder);
    pilot.roles.initialize();
    const user = await enter("drive-teacher");
    const sub = user.identity.sub;
    pilot.roles.assign({ sub, role: "teacher", boardIds: [] });
    const run = desktopActions(app, {});
    const email = "drive-backup@example.test";
    app.drive.clientId = "fixture.apps.googleusercontent.com";
    app.drive.vault = { encrypt: String, decrypt: String };
    app.drive.restoreBackup = async () => false;
    app.drive.save(sub, {
      clientId: app.drive.clientId, profile: { name: "備份", email, accountId: "mock" },
      connectionId: "drive-test", accessToken: "fixture", expiresAt: Date.now() + 600000,
    });
    app.drive.fetcher = async url => {
      assert.equal(new URL(url).pathname, "/drive/v3/files");
      return Response.json({ files: [{
        id: "sample", name: "MyPad-20261218-1.zip", size: "1024", sha256Checksum: "f".repeat(64),
        ownedByMe: true, mimeType: "application/zip", appProperties: { mypadBackup: "1" },
      }] });
    };
    const browser = await engine.launch(engine === chromium ? { channel: "chrome" } : {});
    t.after(() => browser.close());
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
    await ctx.route("**/*", r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
    await ctx.addCookies([{name:"mypad_pilot_session", value:user.token, url:origin, httpOnly:true,secure:true,sameSite:"Strict"}]);
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    const focus = () => page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.goto(origin + "/");
    await page.click("#homeTeacherDrive");
    await page.locator("#teacherDriveAccount").filter({hasText:email}).waitFor();
    assert.equal(await page.locator("#homeDriveBackups,#teacherDriveBackups,#homeDriveExport,#homeDriveImport,#teacherDriveImport,#teacherDriveBackup,#teacherDriveFolderLink,#teacherDriveBackupLink,#homeHostPrefix,#teacherHostPrefix").count(), 0);
    assert.doesNotMatch(await page.locator("#teacherHome").textContent(), /整機|MyPad\s*\/\s*Server|匯入備份 ZIP|備份 ZIP 到|已驗證的 ZIP/);
    assert.doesNotMatch(await page.locator("#teacherDriveDialog").textContent(), /整機|MyPad\s*\/\s*Server|匯入備份 ZIP|備份 ZIP 到|已驗證的 ZIP/);
    await page.click("#teacherDriveClose");
    await run("driveAuthorize", "", sub);
    assert.equal((await run("driveStatus")).email, email);
    await focus();
    await page.click("#homeTeacherDrive");
    await page.locator("#teacherDriveAccount").filter({hasText:email}).waitFor();
    assert.equal(await page.locator("#homeDriveBackups,#teacherDriveBackups,#homeDriveExport,#homeDriveImport,#teacherDriveImport,#teacherDriveBackup,#teacherDriveFolderLink,#teacherDriveBackupLink,#homeHostPrefix,#teacherHostPrefix").count(), 0);
    assert.doesNotMatch(await page.locator("#teacherHome").textContent(), /整機|MyPad\s*\/\s*Server|匯入備份 ZIP|備份 ZIP 到|已驗證的 ZIP/);
    assert.doesNotMatch(await page.locator("#teacherDriveDialog").textContent(), /整機|MyPad\s*\/\s*Server|匯入備份 ZIP|備份 ZIP 到|已驗證的 ZIP/);
    await page.click("#teacherDriveClose");
    assert.equal(app.drive.jobs.size, 0);
    await run("driveCancel");
    await focus();
    await page.reload();
    await page.click("#homeTeacherDrive");
    await page.locator("#teacherDriveAccount").filter({hasText:email}).waitFor();
    assert.equal(await page.locator("#homeDriveBackups,#teacherDriveBackups,#homeDriveExport,#homeDriveImport,#teacherDriveImport,#teacherDriveBackup,#teacherDriveFolderLink,#teacherDriveBackupLink,#homeHostPrefix,#teacherHostPrefix").count(), 0);
    assert.doesNotMatch(await page.locator("#teacherHome").textContent(), /整機|MyPad\s*\/\s*Server|匯入備份 ZIP|備份 ZIP 到|已驗證的 ZIP/);
    assert.doesNotMatch(await page.locator("#teacherDriveDialog").textContent(), /整機|MyPad\s*\/\s*Server|匯入備份 ZIP|備份 ZIP 到|已驗證的 ZIP/);
    await page.click("#teacherDriveClose");
    assert.deepEqual(store.setting("owner"), placeholder);
  });
}
test("Host assigns teacher, scoped assistant and student by verified subject, including existing sessions", async (t) => {
  const { auth, boards, pilot, store, enter, origin } = await setup(t);
  const owner = await enter(
    "owner",
    "owner",
    null,
    pilot.ownerUrl().split("=")[2],
  );
  const a = await enter("learner-1");
  const b = await enter("learner-2");
  const sub = a.identity.sub;
  const call = (user, cmd, args = [], id = "") =>
    boards.call(id, cmd, args, auth.session(user.token).identity, origin);
  const profile = (user) => call(user, "listMyBoards");
  const denied = (e) => e.code === "FORBIDDEN";
  const scope = "b".repeat(64);
  call(owner, "createBlankBoard", [{ operationId: scope, title: "隔離看板" }]);
  assert.equal(profile(a).identity.loginRole, "學生");
  assert.throws(() =>
    pilot.roles.assign({ sub: "unknown", role: "teacher", boardIds: [] }),
  );
  assert.throws(() =>
    pilot.roles.assign({ sub, role: "assistant", boardIds: [] }),
  );
  assert.throws(() =>
    pilot.roles.assign({ sub, role: "assistant", boardIds: ["bad"] }),
  );
  assert.throws(() =>
    call(a, "roleAssign", [{ sub, role: "teacher", boardIds: [] }]),
  );
  call(a, "joinByCode", [store.board("").meta.joinCode]);
  pilot.roles.assign({ sub, role: "assistant", boardIds: [""] });
  assert.equal(profile(a).identity.loginRole, "協同教師");
  assert.equal(profile(a).canCreate, false);
  assert.deepEqual(
    profile(a).boards.map((x) => x.id),
    [""],
  );
  assert.equal(call(a, "getBoard").schoolAssistant, true);
  assert.ok(
    call(a, "addSection", [{ operationId: random(), name: "教學活動" }]).saved,
  );
  assert.throws(
    () =>
      call(a, "addSection", [{ operationId: random(), name: "越界" }], scope),
    denied,
  );
  for (const cmd of [
    "copyBoard",
    "createBlankBoard",
    "beginCourseImport",
    "deleteBoard",
    "setCoTeacher",
  ])
    assert.throws(() => call(a, cmd, [{}]), denied);
  assert.equal(profile(b).canCreate, false);
  pilot.roles.assign({ sub, role: "teacher", boardIds: [""] });
  const own = "c".repeat(64);
  assert.ok(
    call(a, "createBlankBoard", [{ operationId: own, title: "教師課程" }])
      .saved,
  );
  assert.equal(profile(a).identity.loginRole, "授課教師");
  assert.equal(call(a, "getBoard", [], own).isBoardOwner, true);
  assert.equal(store.board("").data.ownerSub, owner.identity.sub);
  pilot.roles.assign({ sub, role: "student", boardIds: [] });
  assert.equal(profile(a).canCreate, false);
  assert.equal(call(a, "getBoard").role, "student");
  assert.throws(() => call(a, "exportTeacherCourse", [], own), denied);
  assert.throws(
    () => call(a, "addSection", [{ name: "拒絕", operationId: random() }]),
    denied,
  );
  assert.equal(store.board(own).data.ownerSub, sub);
  const relog = await enter("learner-1");
  assert.equal(profile(relog).identity.loginRole, "學生");
  pilot.roles.assign({ sub, role: "teacher", boardIds: [] });
  assert.equal(call(relog, "getBoard", [], own).isBoardOwner, true);
});

test("Cutoff applies at login completion to Google owners and verified NTPC teachers, even on resume", async (t) => {
  const { auth, boards, pilot, store, enter, origin } = await setup(t);
  const owner = await enter(
    "adult",
    "owner",
    null,
    pilot.ownerUrl().split("=")[2],
  );
  const ntpc = auth.links.resolve("ntpc", "demo-teacher", {
    name: "新北教師",
    email: "adult@example.test",
  });
  const login = () => {
    const tab = random();
    const pending = {
      boardId: "",
      origin,
      kind: "login",
      view: "home",
      verifierHash: digest(tab),
    };
    return () =>
      auth.finish("", auth.handoff(pending, ntpc).url.split("#login=")[1], tab);
  };
  const { hash } = await import("../.local/board/src/server/database.mjs");
  store.setSetting("ntpcVerified:" + hash(ntpc.sub), {
    sub: ntpc.sub,
    affiliations: [{ role: "教師" }],
  });
  const can = (u) => boards.canCreate(auth.session(u.token).identity);
  const old = login()();
  assert.equal(can(old), true);
  const at = Date.now() + 60000;
  pilot.roles.schedule("schedule", at);
  assert.equal(completeLogin(store, ntpc, at - 1).studentOnly, false);
  assert.equal(completeLogin(store, ntpc, at).studentOnly, true);
  assert.throws(() => pilot.roles.schedule("schedule", Date.now() - 1));
  assert.throws(() => pilot.roles.schedule("schedule", NaN));
  assert.equal(pilot.roles.status().from, at);
  const pending = login();
  pilot.roles.schedule("now");
  const late = pending();
  const second = await enter("adult");
  assert.equal(can(owner), true);
  assert.equal(can(old), true);
  assert.equal(can(late), false);
  assert.equal(can(second), false);
  assert.equal(second.identity.sub, owner.identity.sub);
  assert.equal(
    pilot.roles.status().accounts.find((a) => a.sub === ntpc.sub).limited,
    1,
  );
  assert.throws(
    () =>
      boards.call(
        "",
        "addSection",
        [{ operationId: random(), name: "無權" }],
        auth.session(second.token).identity,
        origin,
      ),
    /只有老師/,
  );
  const client = await request.newContext({
    baseURL: origin,
    ignoreHTTPSErrors: true,
  });
  t.after(() => client.dispose());
  const rpc = async (name, args) =>
    (
      await client.post("/api/rpc", {
        headers: { "X-MyPad-Request": "1", Origin: origin },
        data: { name, args },
      })
    ).json();
  assert.equal(
    (await rpc("roleSchedule", [second.token, { mode: "off" }])).ok,
    false,
  );
  assert.equal(
    (await rpc("resumeLogin", [second.token])).value.identity.loginRole,
    "學生（本次登入限定）",
  );
  assert.equal((await rpc("getSoftwareUpdateInfo", [second.token])).ok, false);
  pilot.roles.schedule("off");
  assert.equal(can(late), false);
  assert.equal(can(second), false);
  assert.equal(can(await enter("adult")), true);
  assert.equal(can(login()()), true);
});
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
    app.pilot.roles.schedule("now");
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
        assert.equal(user.identity.loginRole, "學生（本次登入限定）");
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
test("Browser sessions cannot open desktop updates, including the local owner", async (t) => {
  const { origin, pilot, enter, updatesOpened } = await setup(t);
  const owner = await enter(
    "adult",
    "owner",
    null,
    pilot.ownerUrl().split("=")[2],
  );
  const learner = await enter("student");
  const client = await request.newContext({
    baseURL: origin,
    ignoreHTTPSErrors: true,
  });
  t.after(() => client.dispose());
  const invoke = async (name, user, from = origin) =>
    (
      await client.post("/api/rpc", {
        headers: { "X-MyPad-Request": "1", Origin: from },
        data: { name, args: [user.token] },
      })
    ).json();
  const status = await invoke("getSoftwareUpdateInfo", owner);
  assert.equal(status.ok, false);
  assert.equal((await invoke("openSoftwareUpdate", learner)).ok, false);
  assert.equal(
    (await invoke("openSoftwareUpdate", owner, "https://example.test")).ok,
    false,
  );
  assert.equal((await invoke("updateInstall", owner)).ok, false);
  assert.equal(updatesOpened(), 0);
  assert.equal((await invoke("openSoftwareUpdate", owner)).ok, false);
  assert.equal(updatesOpened(), 0);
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
import {mockNtpc,submitMockGoogle} from "../test/mock-identity.mjs";
function readQR(dataURL) {
  const png = PNG.sync.read(Buffer.from(dataURL.split(",")[1], "base64"));
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  assert.ok(decoded, "應可從實際畫布或下載的圖片解碼");
  return decoded.data;
}

test("直接掃描教師看板 QR · 全新 WebKit 登入後保留指定看板與班級資格檢查 " + (phone || "iPad Mini"),
  { timeout: 60000 }, async (t) => {
    const { classroom, store, enter, origin, boards, auth, site } =
      await setup(t, false, true, true, true);
    const teacher = await enter("qr-teacher");
    const identity = auth.session(teacher.token).identity;
    const id = "b".repeat(64);
    boards.call("", "createBlankBoard", [{ operationId: id, title: "指定看板" }], identity, origin);
    const browser = await webkit.launch();
    t.after(() => browser.close());
    async function tablet() {
      const ctx = await browser.newContext({
        ...devices[phone || "iPad Mini"], ignoreHTTPSErrors: true,
      });
      ctx.setDefaultTimeout(8000);
      await ctx.route("**/*", (route) => {
        const u = new URL(route.request().url());
        if (u.host === "accounts.google.com" && u.pathname === "/gsi/client")
          return route.fulfill({
            contentType: "application/javascript",
            body: 'document.cookie="g_csrf_token=test-csrf; Path=/; Secure; SameSite=None";',
          });
        return [site, origin].includes(u.origin) ? route.continue() : route.abort();
      });
      return ctx.newPage();
    }
    const teacherPage = await tablet();
    await teacherPage.context().addCookies([{
      name: "mypad_pilot_session", value: teacher.token, url: origin,
      httpOnly: true, secure: true, sameSite: "Strict",
    }]);
    await teacherPage.goto(classroom.url);
    await teacherPage.waitForURL(origin + "/?view=home");
    const boardPath = (key) => origin + (key ? "/?board=" + key : "/?view=board");
    const canvas = async (selector) => readQR(await teacherPage.locator(selector).evaluate(c => c.toDataURL()));
    for (const key of [id, ""]) {
      const course = store.board(key);
      await teacherPage.goto(boardPath(key));
      await teacherPage.click("#menuButton");
      await teacherPage.click("#classAccessButton");
      await teacherPage.waitForSelector("#downloadQRImage:enabled");
      assert.equal(await teacherPage.innerText("#qrJoinCode"), course.meta.joinCode);
      const qr = await canvas("#qrCanvas");
      assert.equal(qr, classroom.boardURL(key));
      assert.equal(await teacherPage.inputValue("#shareURL"), qr);
      assert.ok((await teacherPage.inputValue("#shareInvitationText")).includes(qr));
      await teacherPage.click("#projectQR");
      assert.equal(await canvas("#qrProjectionCanvas"), qr);
      await teacherPage.click("#closeQRProjection");
      await teacherPage.click("#downloadQRImage");
      const image = teacherPage.locator('#shareOutput a[download$=".png"]');
      assert.equal(readQR(await image.getAttribute("href")), qr);
      await teacherPage.click("#downloadQRPDF");
      const pdf = teacherPage.locator('#shareOutput a[download$=".pdf"]');
      assert.ok((await pdf.getAttribute("href")).startsWith("data:application/pdf;base64,"));
      await teacherPage.click("#shareBack");
      await teacherPage.click('[data-share-action="embed"]');
      assert.ok(!(await teacherPage.inputValue("#embed-board")).includes("/class#"));

      // 每次掃碼都從未掃過啟動器、沒有任何 Cookie 的瀏覽器開始。
      const page = await tablet();
      const ctx = page.context();
      assert.equal((await ctx.request.get(boardPath(key))).status(), 403);
      await page.goto(qr);
      await page.waitForURL(boardPath(key));
      await page.waitForSelector("#schoolGoogle:enabled");
      assert.ok((await ctx.cookies()).some(c => c.name === "__Host-mypad_class" && c.httpOnly && c.secure));
      if (key) {
        const popup = ctx.waitForEvent("page");
        await page[phone ? "tap" : "click"]("#schoolGoogle");
        const win = await popup;
        await win.waitForURL(site + "/begin");
        await submitMockGoogle(win, site);
        await win.locator("[value=yes]").click({ noWaitAfter: true });
      } else {
        await mockNtpc(ctx, origin);
        await page[phone ? "tap" : "click"]("#ntpcLoginButton");
      }
      await page.waitForSelector("#joinPanel:visible");
      assert.equal(page.url(), boardPath(key));
      await page.fill("#joinCode", store.board(key ? "" : id).meta.joinCode);
      await page.click("#joinForm button");
      await page.waitForSelector("#joinForm button:enabled");
      assert.ok(await page.isVisible("#joinPanel"));
      if (phone) await page.waitForSelector("#joinPanel #boardFeedback.error:visible");
      await page.fill("#joinCode", course.meta.joinCode);
      await page.click("#joinForm button");
      await page.waitForSelector("#board:visible");
      assert.equal(await page.innerText("#boardTitle"), course.data.title);
      const student = store.board(key).data.members.find(m => m.sub !== identity.sub);
      assert.ok(student);
      const share = boards.call(key, "getShareInfo", [], student, origin);
      assert.equal(share.classUrl, undefined);
      assert.equal(share.url, boardPath(key));
      const again = await ctx.newPage();
      await again.goto(qr);
      await again.waitForSelector("#board:visible");
      assert.equal(await again.innerText("#boardTitle"), course.data.title);
      if (key) {
        await teacherPage.click("#closeShare");
        await teacherPage.click("#menuButton");
        await teacherPage.click('[data-settings-page="tools"]');
        await teacherPage.click("#wordCloudButton");
        await teacherPage.fill("#cloudTitleInput", "今天學到什麼");
        await teacherPage.click("#cloudCreate");
        await teacherPage.click("#cloudQRButton");
        await teacherPage.waitForSelector("#cloudQRCanvas:visible");
        const activity = await canvas("#cloudQRCanvas");
        assert.equal(activity, qr + "&wordcloud=" + store.board(key).data.wordClouds[0].id);
        await ctx.clearCookies({ name: "__Host-mypad_class" });
        await again.goto(activity);
        await again.waitForSelector("#cloudQuestion:visible");
        assert.equal(await again.innerText("#cloudQuestion"), "今天學到什麼");
      }
      await ctx.close();
    }
    const invalid = await tablet();
    for (const url of [createClassroom(origin).boardURL(id), classroom.url + "&board=https://example.test", classroom.boardURL(id) + "&next=/"]) {
      await invalid.goto(url);
      await invalid.waitForURL(origin + "/class");
      await invalid.locator("#state").filter({hasText:"無法使用"}).waitFor();
      assert.equal(invalid.url(), origin + "/class");
      assert.equal((await invalid.context().request.get(boardPath(id))).status(), 403);
    }
    await invalid.goto(classroom.boardURL(id));
    await invalid.waitForURL(boardPath(id));
    await invalid.waitForSelector("#schoolGoogle:enabled");
  },
);

for (const model of phone ? [phone] : [
  "iPad Mini",
  "iPad Pro 11 landscape",
  ...(process.env.PILOT_CHROME ? ["Desktop Chrome"] : []),
]) {
  test(
    "Isolated MyPad board · Google popup and direct NTPC coexist · " + model,
    { timeout: 45000 },
    async (t) => {
      const {
        app,
        site,
        origin,
        store,
        f,
        indicators,
        classroom,
        updatesOpened,
      } = await setup(t, false, true, model !== "iPad Pro 11 landscape");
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
      const entry = classroom?.url ?? origin + "/?view=home";
      const decoded = phone ? readQR(await launcherQR(entry)) : entry;
      assert.equal(decoded, entry);
      await main.goto(decoded);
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
      await submitMockGoogle(win, site);
      const yes = win.locator("[value=yes]"),
        no = win.locator("[value=no]");
      await gap(yes, no);
      if (process.env.PILOT_SCREENSHOTS && model === "iPad Mini")
        await win
          .locator("main")
          .screenshot({ path: "docs/confirm.png", scale: "css" });
      if (phone || model === "iPad Mini")
        await win.evaluate(() => {
          window.opener = null;
        });
      await yes.click({ noWaitAfter: true });
      if (phone || model === "iPad Mini") {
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
      assert.equal(await main.locator("#homeLoginRole").innerText(), "學生");
      assert.equal(await main.isVisible("#homeSoftwareUpdate"), false);
      assert.match(await main.locator("#homeGreeting").innerText(), /王小明/);
      await gap(
        main.locator("#homeAccountLinks"),
        main.locator("#homeDisplayName"),
      );
      await gap(main.locator("#homeDisplayName"), main.locator("#homeLogout"));
      const credit = main.locator(".home-sidebar .maker-credit");
      assert.equal(await credit.locator("span").innerText(), "MyPad由板橋國小 楊凱文製作");
      assert.equal(await credit.locator("a").getAttribute("href"), "mailto:coollinyoung@gmail.com");
      await gap(main.locator("#homeLogout"), credit);
      assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM pilot").get().n, 0);
      await main.reload();
      await greetingFor("王小明");
      assert.deepEqual(indicators, ["google"]);
      if (phone || model === "iPad Mini") {
        await main.locator("#homeLogout").click();
        await ntpc.waitFor({ state: "visible" });
        await mockNtpc(ctx, origin);
        await ntpc.click();
        await greetingFor("新北示範教師");
        assert.match(
          await main.locator("#homeGreeting").innerText(),
          /新北示範教師/,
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
            m.sub.startsWith(phone || model === "iPad Mini" ? "ntpc:" : "google:"),
          ).length,
        1,
      );
      if (!phone && model !== "iPad Mini") {
        const record = store.board("");
        const member = record.data.members.find((m) =>
          m.sub.startsWith("google:"),
        );
        record.data.coTeachers = [{ sub: member.sub, name: "測試教師" }];
        store.saveBoard(record);
        store.setSetting("owner", { sub: member.sub });
        await main.reload();
        await main.locator("#menuButton").click();
        assert.equal(await main.locator("#softwareUpdateButton, #softwareUpdateDialog").count(), 0);
        assert.equal(updatesOpened(), 0);
        await main.goto(origin + "/?view=home");
        await main.locator("#homeLoginRole").filter({ hasText: "授課教師" }).waitFor();
        assert.equal(await main.locator("#homeSoftwareUpdate").count(), 0);
        assert.equal(
          await main.locator("#homeLoginRole").innerText(),
          "授課教師",
        );
        await gap(main.locator("#homeAccountLinks"), main.locator("#homeDisplayName"));
      }
    },
  );
}

test("Workshop practice: first teacher and participant publish in the same room using separate sessions", async (t) => {
  const { store, auth, enter, boards, origin, pilot } = await setup(
    t,
    false,
    false,
    false,
    true,
  );
  const teacher = await enter("trainer-demo");
  const call = (user, name, args) =>
    boards.call("", name, args, auth.session(user.token).identity, origin);
  pilot.roles.schedule("now");
  const student = await enter("group-one");
  call(teacher, "setDisplayName", ["研習講師"]);
  call(student, "setDisplayName", ["第一組"]);
  const row = store.board("");
  row.data.title = "校園裡，哪裡最涼快？";
  row.data.description = "找一處陰涼的角落，說說你觀察到的線索。";
  row.data.moderationRequired = false;
  store.saveBoard(row);
  call(student, "joinByCode", [row.meta.joinCode]);
  const post = (user, sectionId, title, body) =>
    call(user, "submitPost", [
      { operationId: random(), sectionId, title, body },
    ]);
  post(
    teacher,
    "notice",
    "找一個你想停下來的地方",
    "下課時，你會選操場還是樹下？記下地面摸起來的感覺，再說明原因。",
  );
  post(
    student,
    "share",
    "大榕樹下的石椅",
    "樹葉擋住陽光。石椅摸起來涼涼的，旁邊的跑道卻有點燙。",
  );
  post(
    student,
    "question",
    "換個時間也一樣嗎？",
    "早上和中午的樹影位置不同，會讓石椅變熱嗎？",
  );
  assert.equal(call(teacher, "getBoard", []).posts.length, 3);
  assert.equal(call(student, "getBoard", []).role, "student");
  const browser = await webkit.launch();
  t.after(() => browser.close());
  const ctx = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 1100, height: 690 },
  });
  await ctx.addCookies([
    {
      name: "mypad_pilot_session",
      value: student.token,
      url: origin,
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
    },
  ]);
  await ctx.route("**/*", (r) =>
    new URL(r.request().url()).origin === origin ? r.continue() : r.abort(),
  );
  const page = await ctx.newPage();
  page.setDefaultTimeout(6500);
  await page.goto(origin + "/?view=board");
  await page.getByText("大榕樹下的石椅", { exact: true }).first().waitFor();
  if (process.env.WORKSHOP_SCREENSHOTS)
    await page.screenshot({ path: "results/workshop-board.png" });
});

test("WebKit 教師從班級與資料自動分組，學生看不到他組投稿入口", async t => {
  const { store, auth, enter, boards, origin, pilot } = await setup(t, false, false, false, true);
  const teacher = await enter("group-teacher");
  const call = (user, name, args = []) => boards.call("", name, args, auth.session(user.token).identity, origin);
  pilot.roles.schedule("now");
  const a = await enter("group-a"), b = await enter("group-b");
  for (const student of [a, b]) call(student, "joinByCode", [store.board("").meta.joinCode]);
  const browser = await webkit.launch();
  t.after(() => browser.close());
  async function visit(user) {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, ...(phone ? devices[phone] : { viewport: { width: 768, height: 1024 } }) });
    await ctx.addCookies([{ name: "mypad_pilot_session", value: user.token, url: origin,
      httpOnly: true, secure: true, sameSite: "Strict" }]);
    await ctx.route("**/*", r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(origin + "/?view=board");
    await page.waitForSelector("#menuButton:visible");
    return page;
  }
  const page = await visit(teacher);
  await page.click("#menuButton");
  await page.click('[data-settings-page="classroom"]');
  await page.click("#groupsButton");
  await page.waitForSelector("#groupAuto:enabled");
  await page.fill("#groupCount", "2");
  await page.click("#groupAuto");
  await page.waitForSelector("#groupCounts .group-tag:nth-child(2)");
  assert.equal(await page.locator("#groupStudents .group-tag").first().textContent(), "第1組");
  const data = call(teacher, "getStudentGroups");
  const first = data.sections.find(s => s.groupId === data.groups[0].id);
  const other = data.sections.find(s => s.groupId === data.groups[1].id);
  const student = await visit(a);
  await student.waitForSelector("#section-" + first.id + " .add");
  assert.equal(await student.locator("#section-" + other.id + " .add").count(), 0);
  assert.equal(await student.locator('#postSection option[value="' + other.id + '"]').count(), 0);
  assert.throws(() => call(a, "submitPost", [{ operationId: random(), sectionId: other.id,
    title: "他組", body: "拒絕" }]), e => e.code === "GROUP_POST_FORBIDDEN");
  await page.click('#groupsPractice');
  await page.waitForSelector('#groupStudents .group-member-row:nth-child(12)');
  await page.click('#groupsReal');
  await page.waitForSelector('#groupsReal[aria-pressed="true"]:enabled');
  assert.equal(await page.locator('#groupStudents .group-member-row').count(),2);
  await page.locator('#groupStudents .group-member-row button').first().click();
  await page.click('#groupMemberConfirm');
  await page.click('#groupRemovedTitle');
  assert.equal(call(teacher,'getStudentGroups').removedStudents[0].key,data.students[0].key);
  assert.throws(()=>call(a,'submitPost',[{operationId:random(),sectionId:first.id,title:'移除後拒絕',body:'練習'}]),
    {code:'JOIN_REQUIRED'});
  await page.click('#groupRemovedRows button');
  await page.click('#groupMemberConfirm');
  await page.waitForSelector('#groupStudents .group-member-row:nth-child(2)');
  assert.equal(call(teacher,'getStudentGroups').removedStudents.length,0);
  assert.equal(call(teacher,'getStudentGroups').students[0].groupId,null);
});

// 測試學生名單：獨立分頁副本
for (const engine of [chromium, webkit]) {
  test("欄名單行自動加寬、短名稱復原，左右移動按各欄實際位置 " + engine.name(), async t => {
    const { enter, auth, boards, origin } = await setup(t, false, false, false, true);
    const teacher = await enter("column-teacher");
    const identity = auth.session(teacher.token).identity;
    const setWidth = (postWidth, baseRevision) => boards.call("", "setBoardAppearance", [{
      title: "欄寬測試", description: "", backgroundId: null, postWidth,
      operationId: random(), baseRevision,
    }], identity, origin);
    const standard = setWidth("standard", 1);
    const browser = await engine.launch(engine === chromium ? { channel: "chrome" } : {});
    t.after(() => browser.close());
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
    await ctx.route("**/*", r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
    await ctx.addCookies([{ name: "mypad_pilot_session", value: teacher.token, url: origin,
      httpOnly: true, secure: true, sameSite: "Strict" }]);
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    await page.goto(origin + "/?view=board");
    const columns = page.locator('#board[data-layout="columns"] > .column');
    const target = columns.nth(1);
    async function rename(name) {
      await target.locator(".column-menu summary").click();
      await target.getByRole("button", { name: "修改名稱" }).click();
      await page.fill("#manageSectionName", name);
      await page.click("#saveSectionChange");
      await target.getByRole("heading", { name, exact: true }).waitFor();
    }
    async function width() {
      return target.evaluate(col => {
        const header = col.querySelector(".column-header");
        const title = header.querySelector("h2");
        const range = document.createRange();
        range.selectNodeContents(title);
        const boxes = [...header.querySelectorAll(".column-drag-handle, h2, .count, summary")]
          .map(item => item.getBoundingClientRect());
        if (range.getClientRects().length !== 1 || title.scrollWidth > title.clientWidth + 1 ||
            boxes.some((box, i) => i && box.left < boxes[i - 1].right) ||
            boxes.at(-1).right > header.getBoundingClientRect().right) return -1;
        return col.offsetWidth;
      });
    }
    await rename("短");
    assert.equal(await width(), 230);
    await rename("結構化提示詞");
    const sample = await width();
    assert.ok(sample >= 230);
    await rename("第六組作品發表與課堂心得交流");
    assert.ok(await width() > sample);
    await page.setViewportSize({ width: 450, height: 800 });
    const left = () => columns.evaluateAll(cols => cols.map(c => c.getBoundingClientRect().left));
    const [start] = await left();
    await page.click("#boardScrollRight");
    await page.click("#boardScrollRight");
    assert.ok(Math.abs((await left())[2] - start) <= 1);
    await page.click("#boardScrollLeft");
    assert.ok(Math.abs((await left())[1] - start) <= 1);
    const track = page.locator("#boardScrollTrack");
    // 150% 時第一欄仍放得下，但加上欄距已超過兩側留白之間的寬度。
    await page.setViewportSize({ width: 390, height: 820 });
    const zoom = (percent) => page.locator("#boardZoomSlider").evaluate((slider, value) => {
      slider.value = value;
      slider.dispatchEvent(new Event("input"));
    }, percent);
    await zoom(150);
    await track.press("Home");
    await track.press("PageDown");
    assert.ok(Math.abs((await left())[1] - start) <= 1);
    await track.press("PageUp");
    assert.ok(Math.abs((await left())[0] - start) <= 1);
    await zoom(100);
    await rename("小組");
    assert.equal(await width(), 230);
    setWidth("wide", standard.board.appearance.revision);
    await page.reload();
    assert.equal(await width(), 340);
    await rename("長".repeat(80));
    assert.ok(await width() > 340);
  });
}

test("功能與設定的版權宣告在捲動、窄螢幕及平板橫向時仍可閱讀與操作", async t => {
  const { enter, origin } = await setup(t, false, false, false, true);
  const teacher = await enter("credit-teacher");
  const browser = await webkit.launch();
  t.after(() => browser.close());
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  await ctx.addCookies([{ name: "mypad_pilot_session", value: teacher.token, url: origin,
    httpOnly: true, secure: true, sameSite: "Strict" }]);
  await ctx.route("**/*", r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(origin + "/?view=board");
  await page.click("#menuButton");
  const credit = page.locator("#functionDrawer .maker-credit");
  assert.equal(await credit.locator("strong").innerText(), "© 2026 MyPad");
  assert.equal(await credit.locator("span").innerText(), "MyPad由板橋國小 楊凱文製作");
  const email = credit.locator("a");
  assert.equal(await email.innerText(), "Email:coollinyoung@gmail.com");
  assert.equal(await email.getAttribute("href"), "mailto:coollinyoung@gmail.com");
  for (const [width, height] of [[1280, 800], [768, 1024], [844, 390], [681, 640], [680, 640], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await page.locator(".settings-nav").evaluate(nav => {
      nav.scrollLeft = nav.scrollWidth;
      nav.scrollTop = nav.scrollHeight;
    });
    await email.click({ trial: true });
    assert.ok(await credit.evaluate(el => {
      const a = el.getBoundingClientRect();
      return a.left >= 0 && a.right <= innerWidth && a.bottom <= innerHeight &&
        el.scrollWidth <= el.clientWidth &&
        el.querySelector("a").offsetHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1 &&
        [...el.parentElement.querySelectorAll(".settings-nav, .drawer-body")].every(other => {
          const b = other.getBoundingClientRect();
          return a.top >= b.bottom - 1 || a.right <= b.left + 1;
        });
    }), "版權區超出範圍、折行或覆蓋操作區 " + width);
  }
  await page.click('[data-settings-page="account"]');
  assert.ok(await credit.isVisible());
  await page.click("#closeDrawer");
});

test("12 位測試學生切換、投稿、返回教師與窄螢幕排版", async t => {

  const { store, auth, enter, boards, origin, pilot } = await setup(t, false, false, false, true);
  const teacher = await enter("group-teacher");
  const call = (user, name, args = []) => boards.call("", name, args, auth.session(user.token).identity, origin);
  pilot.roles.schedule("now");
  const a = await enter("group-a"), b = await enter("group-b");
  for (const student of [a, b]) call(student, "joinByCode", [store.board("").meta.joinCode]);
  const browser = await webkit.launch();
  t.after(() => browser.close());
  async function visit(user) {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, ...(phone ? devices[phone] : { viewport: { width: 768, height: 1024 } }) });
    await ctx.addCookies([{ name: "mypad_pilot_session", value: user.token, url: origin,
      httpOnly: true, secure: true, sameSite: "Strict" }]);
    await ctx.route("**/*", r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(origin + "/?view=board");
    await page.waitForSelector("#menuButton:visible");
    return page;
  }
  const page = await visit(teacher);
  const original = JSON.stringify(store.board('').data);
  const errors = [];
  page.on('pageerror', error => { errors.push(error.message); t.diagnostic(error.stack); });
  page.setDefaultTimeout(10000);
  const widths = [1440, 1024, 820, 768, 681, 680, 375, 320];
  async function checkSwitch() {
    for (const width of widths) {
      await page.setViewportSize({width, height: 800});
      // 旋轉或縮小視窗後，等候「更多」選單移動原按鈕。
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
      const issue = await page.locator('#testStudentButton').evaluate(el => {
        const a = el.getBoundingClientRect();
        if (a.left < 0 || a.right > innerWidth+1 || el.scrollWidth > el.clientWidth+1) return '按鈕超出範圍';
        for (const other of document.querySelectorAll('.topbar button, .topbar .account-identity')) {
          if (other === el || !other.getClientRects().length) continue;
          const b = other.getBoundingClientRect();
          if (other.matches('button')) {
            if (Math.abs(a.y + a.height/2 - b.y - b.height/2) > 1) return '功能按鈕換行 ' + other.id;
            if (b.left < 0 || b.right > innerWidth+1) return '功能按鈕超出範圍 ' + other.id;
          }
          if (Math.min(a.right,b.right) > Math.max(a.left,b.left) &&
              Math.min(a.bottom,b.bottom) > Math.max(a.top,b.top)) return other.innerText;
        }
        return '';
      });
      assert.equal(issue,'',width + 'px 按鈕重疊或超出範圍 ' + issue);
    }
  }
  await page.waitForSelector('#testStudentButton:visible');
  await checkSwitch();
  await page.setViewportSize({width: 1200, height: 800});
  await page.waitForSelector('#teacherHomeButton:visible');
  // 長帳號仍只佔姓名下方的一行，且畫布可從頁首一直落筆到頁尾。
  assert.ok(await page.evaluate(() => {
    const name = document.getElementById('accountName'), email = document.getElementById('accountEmail');
    const saved = [email.textContent, email.hidden];
    email.textContent = 'Google Drive：' + 'teacher@example.test'.repeat(5);
    email.hidden = false;
    const a = name.getBoundingClientRect(), b = email.getBoundingClientRect();
    const fits = a.height > 0 && a.bottom <= b.top && b.height > 0 && b.height <= 20 &&
      b.right <= document.getElementById('teacherHomeButton').getBoundingClientRect().left;
    [email.textContent, email.hidden] = saved;
    return fits;
  }));
  await page.click('#wallInkButton');
  assert.ok(await page.evaluate(() => {
    const root = document.getElementById('wallInkLayer').shadowRoot;
    return [3, innerWidth-3].every(x => [3, innerHeight-3].every(y => root.elementFromPoint(x,y)?.id === 'ink'));
  }));
  await page.click('#wallInkButton');
  const teacherName = await page.innerText('#accountName');
  const stored = await page.evaluate(() => sessionStorage.getItem('mypad:session'));
  await page.click('#menuButton');
  await page.click('[data-settings-page="classroom"]');
  await page.click('#testStudentMenu');
  const list = page.locator('#testStudentList button');
  assert.equal(await list.count(), 12);
  assert.equal(await list.filter({hasText:'已登入'}).count(), 12);
  for (const width of widths) {
    await page.setViewportSize({width, height: 800});
    const issues = await page.locator('#testStudentDialog').evaluate(dialog => {
      const issues = [];
      const controls = [...dialog.querySelectorAll('button, select')].filter(el => el.getClientRects().length);
      if (dialog.scrollWidth > dialog.clientWidth + 1) issues.push('overflow');
      for (const [i, el] of controls.entries()) {
        const a = el.getBoundingClientRect();
        if (a.left < 0 || a.right > innerWidth + 1) issues.push(el.innerText);
        for (const other of controls.slice(i+1)) {
          const b = other.getBoundingClientRect();
          if (Math.min(a.right,b.right) + 7 > Math.max(a.left,b.left) &&
              Math.min(a.bottom,b.bottom) + 7 > Math.max(a.top,b.top)) issues.push(el.innerText + '/'+other.innerText);
        }
      }
      return issues;
    });
    assert.deepEqual(issues, [], width + 'px ' + issues.join(','));
  }
  // 練習分組測試開始
  await page.click('#testStudentGroups');
  const rows = page.locator('#groupStudents .group-member-row');
  await rows.nth(11).waitFor();
  assert.equal(await rows.count(),12);
  assert.equal(await page.getAttribute('#groupsPractice','aria-pressed'),'true');
  await page.fill('#groupCount','3');
  // 未勾選時僅在分頁試教，不改動正式看板與名單。
  await page.uncheck('#groupAutoSections');
  await page.click('#groupAuto');
  await page.waitForSelector('#groupStudents .group-tag.assigned');
  const tags = page.locator('#groupStudents .group-tag');
  assert.deepEqual(await tags.allTextContents(),['第1組','第2組','第3組'].flatMap(g=>Array(4).fill(g)));
  for (const width of [320, 375, 820, 1200]) {
    await page.setViewportSize({width,height:800});
    const ok = await page.locator('#groupsDialog').evaluate(dialog=>{
      const row = dialog.querySelector('.group-member-row');
      const label = row.querySelector('label').getBoundingClientRect();
      const remove = row.querySelector('button').getBoundingClientRect();
      const a = dialog.querySelector('#groupsReal').getBoundingClientRect();
      const b = dialog.querySelector('#groupsPractice').getBoundingClientRect();
      return dialog.scrollWidth <= dialog.clientWidth + 1 &&
        (remove.left >= label.right + 4 || remove.top >= label.bottom + 4) &&
        (b.left >= a.right + 4 || b.top >= a.bottom + 4) && remove.right <= innerWidth;
    });
    assert.ok(ok,width+'px 分組名單或按鈕超出範圍或重疊');
  }
  await rows.last().locator('button').click();
  await page.click('#groupMemberCancel');
  assert.equal(await rows.count(),12);
  await rows.last().locator('button').click();
  await page.click('#groupMemberConfirm');
  await page.click('#groupRemovedTitle');
  assert.equal(await rows.count(),11);
  await page.click('#groupTryStudent');
  assert.equal(await list.count(),11);
  assert.equal(await list.filter({hasText:'測試學生 12'}).count(),0);
  await page.click('#testStudentGroups');
  await page.click('#groupRemovedTitle');
  await page.click('#groupRemovedRows button');
  await page.click('#groupMemberConfirm');
  await rows.nth(11).waitFor();
  assert.equal(await tags.last().innerText(),'未分組');
  await rows.last().locator('input').check();
  await page.selectOption('#groupAssignTarget',{index:2});
  await page.click('#groupAssign');
  await page.click('#groupTryStudent');
  assert.equal(await page.inputValue('#testStudentGroup'),'assigned');
  assert.match(await list.nth(11).innerText(),/第2組/);
  await list.nth(11).click();
  await page.waitForSelector('body.testing-student #testStudentButton:enabled');
  assert.match(await page.innerText('#testStudentButton'), /返回授課教師/);
  assert.equal(await page.innerText('#accountName'), '測試學生 12');
  assert.equal(await page.isVisible('#teacherHomeButton'), false);
  assert.equal(await page.isVisible('#studentViewButton'), false);
  assert.equal(await page.evaluate(() => sessionStorage.getItem('mypad:session')), stored);
  await checkSwitch();
  await page.click('#newPostButton');
  await page.fill('#postTitle', '學生模擬作品');
  await page.fill('#postBody', '只在練習副本');
  await page.click('#submitButton');
  await page.locator('#board').getByText('學生模擬作品', {exact:true}).first().waitFor();
  await page.click('#testStudentButton');
  await page.waitForSelector('#studentViewButton:visible');
  assert.equal(await page.innerText('#accountName'), teacherName);
  assert.doesNotMatch(await page.innerText('#board'), /學生模擬作品/);
  assert.equal(await page.evaluate(() => sessionStorage.getItem('mypad:session')), stored);
  await page.setViewportSize({width: 1024, height: 780});
  await page.click('#testStudentButton');
  await list.first().click();
  await page.waitForSelector('body.testing-student #testStudentButton:enabled');
  assert.equal(await page.innerText('#accountName'), '測試學生 01');
  await page.click('#testStudentButton');
  await page.waitForSelector('#studentViewButton:visible');
  await page.click('#testStudentButton');
  page.once('dialog', d => d.accept());
  await page.click('#testStudentReset');
  await page.locator('#testStudentStatus').getByText('已清除本頁練習內容。').waitFor();
  await list.last().click();
  await page.waitForSelector('body.testing-student #testStudentButton:enabled');
  assert.doesNotMatch(await page.innerText('#board'), /學生模擬作品/);
  await page.click('#testStudentButton');
  await page.waitForSelector('#studentViewButton:visible');
  await page.click('#studentViewButton');
  await page.waitForSelector('body.student-preview #studentViewButton:enabled');
  assert.equal(await page.isVisible('#testStudentButton'), false);
  await page.click('#studentViewButton');
  await page.waitForSelector('#testStudentButton:visible');
  assert.equal(await page.innerText('#accountName'), teacherName);
  assert.deepEqual(errors, []);
  assert.equal(JSON.stringify(store.board('').data), original);
  const real = await visit(a);
  assert.equal(await real.isVisible('#testStudentButton'),false);
});
test("教師 Windows 桌面與我的看板共用 Google Drive，學生看不到入口", async t => {
  const { enter, origin, app } = await setup(t, false, false, false, true);
  const owner = await enter("drive-owner");
  const student = await enter("drive-student");
  const { desktopActions } = await import("../desktop/drive.mjs");
  const run = desktopActions(app, {});
  app.drive.clientId = "fixture.apps.googleusercontent.com";
  app.drive.vault = {encrypt:s=>Buffer.from(s).toString("base64"),decrypt:s=>Buffer.from(s,"base64").toString()};
  app.drive.restoreBackup = async () => false;
  assert.equal((await run("driveStatus")).available, true);
  const browser = await webkit.launch();
  t.after(() => browser.close());
  const ctx = await browser.newContext({ignoreHTTPSErrors:true});
  const page = await ctx.newPage();
  page.setDefaultTimeout(7000);
  await ctx.route("**/*", r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
  async function home(user) {
    await ctx.addCookies([{name:"mypad_pilot_session", value:user.token, url:origin, httpOnly:true,secure:true,sameSite:"Strict"}]);
    await page.goto(origin+"/");
    await page.waitForSelector("#homeJoin:visible:enabled");
    assert.equal(await page.innerText("#homeLoginRole"), user === owner ? "授課教師" : "學生");
  }
  await home(owner);
  await page.waitForSelector("#homeDriveAuthorize:visible:enabled");
  assert.ok(await page.isVisible("#homeTeacherDrive"));
  await page.click("#homePadMenu");
  assert.ok(await page.isVisible("#padOptions"));
  assert.ok(await page.isHidden("#teacherDriveDialog"));
  await page.locator("#padOptions form button").click();
  assert.ok(await page.isHidden("#homeDriveExport"));
  const email = "drive-backup@example.test";
  app.drive.save(owner.identity.sub, {clientId:app.drive.clientId,profile:{name:"教室備份",email,accountId:"mock"},connectionId:"drive1"});
  assert.equal((await run("driveStatus")).email,email);
  await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await page.waitForSelector("#homeDriveSetup", {state:"hidden"});
  for (const width of [390,768,1366]) {
    await page.setViewportSize({width,height:810});
    await page.click("#homeTeacherDrive");
    await page.locator("#teacherDriveAccount").filter({hasText:email}).waitFor();
    assert.equal(await page.locator("#homeDriveBackups,#teacherDriveBackups,#homeDriveExport,#homeDriveImport,#teacherDriveImport,#teacherDriveBackup,#teacherDriveFolderLink,#teacherDriveBackupLink,#homeHostPrefix,#teacherHostPrefix").count(), 0);
    assert.doesNotMatch(await page.locator("#teacherHome").textContent(), /整機|MyPad\s*\/\s*Server|匯入備份 ZIP|備份 ZIP 到|已驗證的 ZIP/);
    assert.doesNotMatch(await page.locator("#teacherDriveDialog").textContent(), /整機|MyPad\s*\/\s*Server|匯入備份 ZIP|備份 ZIP 到|已驗證的 ZIP/);
    await page.click("#teacherDriveClose");
    await page.click("#homePadMenu");
    assert.equal(await page.locator("#padOptions .pad-choice button:visible").count(),2);
    await page.locator("#padOptions form button").click();
  }
  await page.setViewportSize({width:1200,height:840});
  await page.click("#homeTeacherDrive");
  assert.equal(app.drive.jobs.size,0);
  await page.click("#teacherDriveClose");
  await page.goto(origin+"/?view=board");
  await page.click("#menuButton");
  await page.waitForSelector("#teacherDriveButton");
  await page.click("#teacherDriveButton");
  await page.locator("#padOptions").waitFor();
  assert.equal(await page.locator("#padOptions .pad-choice button:visible").count(), 2);
  assert.doesNotMatch(await page.locator("#padOptions").innerText(), /整機|Server|主機|全部看板/);
  assert.ok(await page.isHidden("#teacherDriveDialog"));
  await page.locator("#padOptions form button").click();
  // 先走正式登出流程，單改 Cookie 不會清除同分頁已保存的登入狀態。
  await page.goto(origin+"/?view=home");
  await page.click("#homeLogout");
  await page.waitForSelector("#loginPanel");
  await home(student);
  assert.ok(await page.isHidden("#homeDriveAuthorize"));
  assert.ok(await page.isHidden("#homeTeacherDrive"));
  assert.ok(await page.isHidden("#homePadMenu"));
  assert.ok(await page.isHidden("#homeDriveExport"));
});

test('COL-02 教師自己的貼文和他人貼文都能在卡片直接刪除整個便利貼白板', async t => {
  const { store, auth, enter, boards, origin, pilot } = await setup(t, false, false, false, true);
  const teacher = await enter("group-teacher");
  const call = (user, name, args = []) => boards.call("", name, args, auth.session(user.token).identity, origin);
  pilot.roles.schedule("now");
  const a = await enter("group-a"), b = await enter("group-b");
  for (const student of [a, b]) call(student, "joinByCode", [store.board("").meta.joinCode]);
  const browser = await webkit.launch();
  t.after(() => browser.close());
  async function visit(user) {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, ...(phone ? devices[phone] : { viewport: { width: 768, height: 1024 } }) });
    await ctx.addCookies([{ name: "mypad_pilot_session", value: user.token, url: origin,
      httpOnly: true, secure: true, sameSite: "Strict" }]);
    await ctx.route("**/*", r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(origin + "/?view=board");
    await page.waitForSelector("#menuButton:visible");
    return page;
  }
  const student = a;
  const teacherPost = randomId(), studentPost = randomId();
  for (const [postId, user] of [[teacherPost,teacher], [studentPost,student]]) {
    call(user,'submitPost', [{operationId:postId, sectionId:'share', title:'請貼文貼上個便利貼白板', body:'請發布便利貼貼文，共作共享你的看法。', whiteboardEnabled:true}]);
    if (user === student) call(teacher,'moderatePost',[postId,'published',1]);
    call(user,'saveStickyNote', [{operationId:randomId(), postId, kind:'add', x:35, y:65, width:310, height:260, color:'pink', body:'貼上你的想法'}]);
  }
  const page = await visit(teacher);
  if (!phone) await page.setViewportSize({width:390, height:844});
  await page.reload();
  const cardFor = postId => page.locator('#board .card[data-post-id="' + postId + '"]');
  for (const postId of [teacherPost,studentPost]) {
    const card = cardFor(postId);
    const controls = card.locator('.sticky-card-actions');
    await controls.waitFor();
    assert.deepEqual(await controls.locator('button').allTextContents(), ['刪除單張便利貼','刪除整個便利貼白板']);
    assert.ok(await controls.evaluate(el => el.scrollWidth <= el.clientWidth+1 &&
      [...el.children].every(b => b.offsetHeight >= 44 && b.scrollWidth <= b.clientWidth+1)));
    await controls.evaluate(el => el.scrollIntoView({block:'center',inline:'center'}));
    await page.waitForTimeout(220);
    assert.ok(await controls.evaluate(el => [...el.children].every(b => {
      const r = b.getBoundingClientRect();
      return b.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
    })));
    const remove = controls.locator('.sticky-remove-board');
    await remove.click();
    assert.match(await page.innerText('.sticky-remove-confirm'), /全部 1 張/);
    assert.equal(await page.isVisible('#editorOverlay'),false);
    await page.click('.sticky-remove-confirm .quiet');
    assert.equal(call(teacher,'getStickyBoard',[postId]).notes.length,1);
    await remove.click();
    await page.click('.sticky-remove-confirm .danger');
    await controls.waitFor({state:'detached'});
    assert.equal(call(teacher,'getBoard').posts.find(p=>p.id===postId).whiteboardEnabled,false);
    if (postId === teacherPost) assert.equal(call(teacher,'getStickyBoard',[studentPost]).notes.length,1);
  }
  await page.reload();
  for (const id of [teacherPost, studentPost]) {
    await cardFor(id).waitFor();
    assert.match(await cardFor(id).innerText(),/共作共享/);
    assert.equal(await cardFor(id).locator('.sticky-card-preview').count(),0);
  }
});
