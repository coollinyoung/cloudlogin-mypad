import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import https from "node:https";
import { generate } from "selfsigned";
import { startServer } from "../.local/board/src/server/server.mjs";
import { hash, randomId } from "../.local/board/src/server/database.mjs";
import { createClassroom } from "../pilot/classroom.mjs";
import { publicClassroom } from "../desktop/public-https.mjs";

const name = "mp-" + "b".repeat(24) + ".mypad.dns.army";
const cert = await generate([{ name: "commonName", value: name }], {
  keySize: 2048,
  algorithm: "sha256",
  extensions: [{ name: "subjectAltName", altNames: [{ type: 2, value: name }] }],
});
const pub = "163.20.25.11",
  lan = "10.20.0.11";
for (const [before, after, provider] of [
  [pub, lan, "google"],
  [lan, pub, "ntpc"],
]) {
  test("NET-03 免啟用碼版換卡後只由有效教師帳號恢復主機首頁 " + provider, async (t) => {
    const directory = mkdtempSync(path.join(os.tmpdir(), "mypad-teacher-resume-"));
    let room, ip, source;
    const pilot = { prune() {} };
    const classroom = {
      boardURL: (id) => room.boardURL(id),
      middleware(req, res, next) {
        // 實際連線只在隔離回環，模擬 Windows 雙網卡與外部裝置。
        Object.defineProperties(req.socket, {
          localAddress: { configurable: true, value: ip },
          remoteAddress: { configurable: true, value: source },
        });
        return room.middleware(req, res, next);
      },
    };
    const app = await startServer({
      directory,
      dist: ".local/board/dist",
      host: "127.0.0.1",
      port: 0,
      tls: { key: cert.private, cert: cert.cert },
      authOptions: { pilot, classroom, dedicated: true },
    });
    t.after(async () => {
      await app.close();
      rmSync(directory, { recursive: true, force: true, maxRetries: 3 });
    });
    const origin = (pilot.origin = "https://" + name + ":" + app.port);
    function switchCard(card) {
      ip = source = card;
      room = publicClassroom(createClassroom(origin, { localIP: ip, legacy: () => false }), {
        ip,
        name,
        origin,
        expiry: Date.now() + 60000,
      });
    }
    function send(pathname, cookie = "", headers = {}, data) {
      return new Promise((resolve, reject) => {
        const req = https.request(
          origin + pathname,
          {
            ca: cert.cert,
            agent: false,
            family: 4,
            lookup: (_h, _o, cb) => cb(null, "127.0.0.1", 4),
            method: data ? "POST" : "GET",
            headers: {
              Cookie: cookie,
              Origin: origin,
              "Content-Type": "application/json",
              "X-MyPad-Request": "1",
              ...headers,
            },
          },
          (res) => {
            let body = "";
            res.on("data", (b) => (body += b));
            res.on("error", reject);
            res.on("end", () =>
              resolve({ status: res.statusCode, body, pass: res.headers["set-cookie"]?.[0] }),
            );
          },
        );
        req.on("error", reject);
        req.end(data ? JSON.stringify(data) : undefined);
      });
    }
    const { store, boards } = app;
    const owner = { sub: provider + ":owner", name: "測試教師", authProvider: provider };
    boards.initialize(owner);
    function login(identity, studentOnly = false, ttl = 60000) {
      const token = randomId();
      store.put("session", hash(token), { identity, studentOnly, signedInAt: Date.now() }, ttl);
      return "mypad_pilot_session=" + token;
    }
    const auth = login(owner);
    switchCard(before);
    const previous = new URL(room.url).hash.slice(1);
    const exchange = () => send("/class", auth, { "X-MyPad-Class": previous }, {});
    const first = await exchange();
    assert.equal(first.status, 204);
    const old = first.pass.split(";")[0];
    switchCard(after);
    const home = "/?view=home";
    const saved = auth + "; " + old;
    assert.match((await send("/class")).body, /開啟我的看板/);
    assert.equal((await exchange()).status, 403);
    assert.equal((await send("/?view=board", saved)).status, 403);
    source = "10.2.3.9";
    assert.match((await send("/class")).body, /掃描老師/);
    assert.equal((await send(home, saved, { "X-Forwarded-For": ip })).status, 403);
    source = ip;
    const recovered = await send(home, saved);
    assert.equal(recovered.status, 200);
    assert.match(recovered.pass, /^__Host-mypad_class=.*; Path=\/; Secure; HttpOnly; SameSite=Lax$/);
    const fresh = recovered.pass.split(";")[0];
    assert.notEqual(old, fresh);
    const resume = async (cookie) => send("/api/rpc", cookie, {}, { name: "resumeLogin", args: [null] });
    assert.equal(JSON.parse((await resume(fresh)).body).value, null);
    const session = JSON.parse((await resume(fresh + "; " + auth)).body).value;
    assert.equal(session.identity.sub, owner.sub);
    const list = await send(
      "/api/rpc",
      fresh + "; " + auth,
      {},
      { name: "listMyBoards", args: [session.token] },
    );
    assert.deepEqual(
      JSON.parse(list.body).value.boards.map((b) => b.id),
      [""],
    );
    const other = { ...owner, sub: provider + ":other" };
    const second = login(other);
    for (const invalid of [old, second, login(owner, true), login(owner, false, -10)]) {
      const reply = await send(home, invalid);
      assert.equal(reply.status, 403);
      assert.equal(reply.pass, undefined);
      assert.match(reply.body, /開啟我的看板/);
    }
    const row = store.board("");
    row.data.coTeachers = [{ sub: other.sub }];
    store.saveBoard(row);
    assert.equal((await send(home, second)).status, 200);
    store.setSetting("schoolRole:" + other.sub, { role: "student" });
    assert.equal((await send(home, second)).status, 403);
    app.auth.logout(session.token);
    assert.equal((await send(home, saved)).status, 403);
  });
}
