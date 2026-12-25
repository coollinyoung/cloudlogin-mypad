import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { webkit } from "playwright";
import { campusFixture, site } from "../test/lan-fixture.mjs";
import { Broker, random } from "../pilot/broker.mjs";
import { createClassroom } from "../pilot/classroom.mjs";
import { trialSite, updateRecords } from "../src/lan-dns.mjs";
import { restrict } from "../desktop/interfaces.mjs";
import { prepareLan } from "../desktop/lan-https.mjs";

const teacher = "10.195.227.35",
  student = "10.157.190.30";
const row = { ip: teacher, name: "Wi-Fi", bits: 24 };
const ipOrigin = "https://" + teacher + ":8943";
const enrollment = () => {
  const f = campusFixture();
  const plan = trialSite(f.env, f.host);
  return { ...f, ...plan };
};

test("NET-01 only an enrolled host can obtain its assigned name and use it for sign-in", async () => {
  const { host, env, cloud, origin, name, label } = enrollment();
  const connect = (where, owner = host) =>
    new Broker({ ...owner, origin: where }, cloud, site);
  assert.deepEqual(await connect(ipOrigin).lan("plan"), { name });
  await assert.rejects(
    connect(ipOrigin, { ...host, key: random() }).lan("plan"),
  );
  const begin = (where) =>
    connect(where).begin(
      { browser: "test", tab: random(), boardId: "" },
      "login",
    );
  assert.ok((await begin(origin)).id);
  await assert.rejects(begin(origin.replace(label, "mp-" + "b".repeat(24))));
  await assert.rejects(begin(origin.replace("8943", "8443")));
  env.MYPAD_LAN_HOSTS = JSON.stringify({ [host.id]: label, other: label });
  await assert.rejects(connect(ipOrigin).lan("plan"));
  env.MYPAD_LAN_HOSTS = "{}";
  await assert.rejects(begin(origin));
  assert.ok((await begin(ipOrigin)).id);
});

test("NET-01 DNS updates reject invalid addresses, arbitrary record names and unapproved terms before calling dynv6", async () => {
  const { env, host, name } = enrollment();
  const update = (action, value, target = name) =>
    updateRecords(
      env,
      host,
      new URLSearchParams({ action, value, name: target }),
      () => assert.fail("unexpected network"),
    );
  for (const ip of [
    "localhost",
    "127.0.0.1",
    "8.8.8.8",
    "10.0.0.256",
    "10.0.0.1:8943",
    "::1",
    "10.1.0.01",
  ])
    assert.equal(await update("address", ip), null);
  assert.equal(await update("address", teacher, "elsewhere.example"), null);
  assert.equal(await update("present", ""), null);
  assert.equal(await update("remove", ""), null);
  assert.equal(trialSite({ ...env, DYNV6_ZONE: "other.dns.army" }, host), null);
  assert.equal(
    trialSite({ ...env, DYNV6_ZONE: "mypad.dns.army.example" }, host),
    null,
  );
  delete env.MYPAD_ACME_TERMS;
  assert.equal(await update("plan", ""), null);
  assert.equal(
    trialSite(
      {
        ...env,
        MYPAD_ACME_TERMS: "accepted",
        DYNV6_ZONE: "a.dynv6.net.example",
      },
      host,
    ),
    null,
  );
});

test("NET-02 TXT cleanup touches only the matching challenge and refuses conflicting DNS data", async () => {
  const { env, host, name, label } = enrollment();
  const target = "_acme-challenge." + label,
    value = random();
  const records = [
    { id: 1, type: "TXT", name: target, data: random() },
    { id: 2, type: "TXT", name: target, data: value },
    { id: 3, type: "TXT", name: "other", data: value },
  ];
  const deleted = [];
  const api = async (url, o) => {
    const path = new URL(url).pathname;
    if (path.includes("/by-name/"))
      return Response.json({ id: 98, name: env.DYNV6_ZONE });
    if (o.method === "GET") return Response.json(records);
    assert.equal(o.method, "DELETE");
    deleted.push(path);
    records.splice(1, 1);
    return new Response(null, { status: 204 });
  };
  const run = () =>
    updateRecords(
      env,
      host,
      new URLSearchParams({ action: "cleanup", name, value }),
      api,
    );
  await run();
  await run();
  assert.deepEqual(deleted, ["/api/v2/zones/98/records/2"]);
  records[0].type = "CNAME";
  await assert.rejects(run(), /Conflict/);
  assert.equal(records.length, 2);
});

test("NET-02 interrupted TXT cleanup precedes new requests and DNS failures cannot issue a QR", async () => {
  const { name } = enrollment();
  const pending = "txt-" + name + ".bin",
    value = random(),
    files = new Map([[pending, { value }]]);
  const actions = [];
  const cfg = {
    ip: teacher,
    secret: { read: (k) => files.get(k), write: (k, v) => files.set(k, v) },
    client: () => assert.fail(),
    resolve: async () => [{ address: teacher }, { address: "10.1.2.3" }],
    pause: async () => {},
  };
  const broker = {
    lan: async (a, n, v) => {
      actions.push(a);
      if (a === "plan") return { name };
      if (a === "cleanup") {
        assert.equal(v, value);
        if (actions.length === 2) throw Error("private failure");
      }
      return { ok: true };
    },
  };
  await assert.rejects(prepareLan({ ...cfg, broker }), /驗證紀錄/);
  assert.equal(files.get(pending).value, value);
  await assert.rejects(prepareLan({ ...cfg, broker }), /校園 DNS/);
  assert.deepEqual(actions, ["plan", "cleanup", "plan", "cleanup", "address"]);
  assert.equal(files.get(pending), null);
  assert.equal(files.size, 1);
});

// 用與 Express 相同的 request / response 欄位跑入站檢查，不讀取真實網卡。
function dispatch(entry, remote, opts = {}) {
  const u = new URL(entry.url),
    {
      path = "/",
      method = "GET",
      host = u.host,
      sni = u.hostname,
      headers = {},
    } = opts;
  const req = {
    headers: { host, ...headers },
    socket: { remoteAddress: remote, servername: sni },
    method,
    path,
    originalUrl: path,
  };
  const res = {
    code: 200,
    headers: {},
    set(k, v) {
      this.headers[k] = v;
      return this;
    },
    status(n) {
      this.code = n;
      return this;
    },
    type() {
      return this;
    },
    end() {},
    send(s) {
      this.text = s;
    },
  };
  entry.middleware(req, res, () => (res.allowed = true));
  return { ...res, req };
}
const exchange = (entry, remote, headers = {}) =>
  dispatch(entry, remote, {
    method: "POST",
    path: "/class",
    headers: {
      origin: new URL(entry.url).origin,
      "x-mypad-class": entry.url.split("#")[1],
      ...headers,
    },
  });
test("NET-03 a pass is origin-bound, cannot be replaced by proxy headers and expires at restart", () => {
  const { origin } = enrollment();
  const create = () =>
    createClassroom(origin, { localIP: teacher, legacy: restrict(row) });
  const entry = create();
  assert.equal(exchange(entry, student, { origin: ipOrigin }).code, 403);
  const result = exchange(entry, student);
  assert.equal(result.code, 204);
  const cookie = result.headers["Set-Cookie"];
  assert.match(cookie, /Secure; HttpOnly; SameSite=Lax/);
  const headers = { cookie: cookie.split(";")[0] };
  assert.ok(dispatch(entry, student, { headers }).req.pilotSeat);
  assert.equal(dispatch(create(), student, { headers }).code, 403);
  assert.equal(
    dispatch(entry, "198.51.100.2", {
      headers: { ...headers, "x-forwarded-for": teacher },
    }).code,
    403,
  );
  assert.equal(
    dispatch(entry, student, { sni: "wrong.example", headers }).code,
    403,
  );
  assert.equal(dispatch(entry, "10.195.227.37").code, 403);
});

test("NET-04 original IP stays on the existing subnet, cross-subnet access needs an invitation", () => {
  const entry = createClassroom(ipOrigin, {
    localIP: teacher,
    legacy: restrict(row),
  });
  assert.equal(dispatch(entry, "10.195.227.40").allowed, true);
  assert.equal(dispatch(entry, student).code, 403);
  const auth = exchange(entry, student);
  assert.equal(auth.code, 204);
  const cookie = auth.headers["Set-Cookie"].split(";")[0];
  assert.ok(
    dispatch(entry, "::ffff:" + student, { headers: { cookie } }).req.pilotSeat,
  );
  assert.equal(exchange(entry, "198.51.100.2").code, 403);
});

test("NET-04 single-device limit applies to invitation, API and original IP", () => {
  const { origin } = enrollment();
  const entry = createClassroom(origin, {
    localIP: teacher,
    legacy: restrict(row, student),
    single: true,
  });
  const other = "10.195.227.39";
  assert.equal(exchange(entry, other).code, 403);
  const cookie = exchange(entry, student).headers["Set-Cookie"].split(";")[0];
  assert.ok(dispatch(entry, student, { headers: { cookie } }).req.pilotSeat);
  assert.equal(dispatch(entry, other, { headers: { cookie } }).code, 403);
  const ip = { host: new URL(ipOrigin).host, sni: "" };
  assert.equal(dispatch(entry, other, ip).code, 403);
  assert.equal(dispatch(entry, teacher, ip).req.legacyOrigin, ipOrigin);
});

test("NET-05 denied navigations have a readable response, API requests have no private details", () => {
  const { origin } = enrollment();
  const entry = createClassroom(origin, {
    localIP: teacher,
    legacy: restrict(row),
  });
  const refused = dispatch(entry, "198.51.100.2");
  assert.equal(refused.code, 403);
  assert.equal(refused.headers["Cache-Control"], "no-store");
  assert.match(refused.text, /掃描老師/);
  assert.ok(!refused.text.includes(teacher));
  const reply = dispatch(entry, student, { path: "/api/rpc" });
  assert.equal(reply.code, 403);
  assert.equal(reply.text, undefined);
});

test("NET-05 launcher with simulated IPC will not show a failed QR, request root import or show a stale address", async (t) => {
  const { host, origin, name } = enrollment();
  const browser = await webkit.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 850, height: 900 } });
  page.setDefaultTimeout(6500);
  const url = createClassroom(origin).url;
  let started = 0;
  const calls = [];
  await page.exposeFunction("desktopCall", async (cmd, ...args) => {
    calls.push([cmd, ...args]);
    if (cmd === "scan")
      return {
        registered: true,
        local: true,
        enrollment: host.id,
        rows: [row],
      };
    if (cmd === "start") {
      if (!started++) return { error: "這台電腦尚未開通校內專屬網址。" };
      return {
        publicTLS: true,
        classroom: true,
        canExport: false,
        local: true,
        firstTeacher: false,
        url,
        name,
        origin,
        expiry: Date.now() + 86400000,
        code: "000000",
        board: "data:image/png;base64,AA==",
      };
    }
    if (cmd === "checkTrust") return { trusted: true };
    return {};
  });
  await page.addInitScript(() => {
    window.pilot = {
      call: (...args) => window.desktopCall(...args),
      change: (fn) => (window.changed = fn),
    };
  });
  await page.goto(pathToFileURL(resolve("desktop/index.html")).href);
  await page.waitForSelector("#startup:visible");
  assert.equal(await page.locator("#accessMode,#managed,#manualCert,#trust").count(),0);
  assert.ok(await page.isEnabled("#start"));
  assert.equal(await page.locator("#lanConsent,#lanTerms").count(),0);
  await page.click("#start");
  await page.waitForSelector("#error:visible");
  assert.equal(await page.isVisible("#shareQr"), false);
  assert.equal(await page.inputValue("#connectionUrl"), "");
  await page.click("#start");
  await page.waitForSelector("#shareQr:visible");
  assert.equal(await page.inputValue("#connectionUrl"), url);
  assert.equal(
    calls
      .filter(([cmd]) => cmd === "start")
      .every((call) => call[4] === "dynv6" && !call[3] && call.length === 5),
    true,
  );
  await page.click('[data-panel="Https"]');
  await page.waitForSelector("#trustState:visible");
  assert.match(await page.innerText("#trustState"), /無需安裝憑證/);
  for (const id of ["trust", "manualCert", "batch"])
    assert.ok(await page.isHidden("#" + id));
  await page.evaluate(() => window.changed({ offline: true }));
  assert.equal(await page.inputValue("#connectionUrl"), "");
  assert.equal(await page.getAttribute("#board", "src"), null);
  assert.ok(
    !calls.some(([cmd]) => ["trust", "profile", "refresh"].includes(cmd)),
  );
});

test("NET-01 automatic allocation persists, excludes other hosts, and preserves IP login", async () => {
 const {env,host,cloud,sql}=campusFixture();
 delete env.MYPAD_LAN_HOSTS;
 env.MYPAD_LAN_AUTO="1";
 const other=campusFixture().host;
 const connect=(owner, origin=ipOrigin)=>new Broker({...owner,origin},cloud,site);
 const begin=(owner,where)=>connect(owner,where).begin({browser:"test",tab:random(),boardId:""},"login");
 await assert.rejects(connect({...host,key:random()}).lan("plan"));
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM lan_sites").get().n,0);
 const [a,b]=await Promise.all([connect(host).lan("plan"),connect(host).lan("plan")]);
 assert.equal(a.name,b.name);
 assert.match(a.name,/^mp-[0-9a-f]{24}\.mypad\.dns\.army$/);
 assert.notEqual(a.name,(await connect(other).lan("plan")).name);
 const uri="https://"+a.name+":8943";
 assert.ok((await begin(host,uri)).id);
 await assert.rejects(begin(other,uri));
 assert.ok((await begin(other,ipOrigin)).id);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM lan_sites").get().n,2);
 for(let i=0;i<38;i++) sql.prepare("INSERT INTO lan_sites(host,label,created) VALUES(?,?,unixepoch())").run(i,i);
 await assert.rejects(connect(campusFixture().host).lan("plan"));
 assert.deepEqual(await connect(host).lan("plan"),a);
});

test("NET-01 worker rejects redirects and targets only the verified record with bounded updates", async () => {
  const {env, host, sql} = campusFixture();
  delete env.MYPAD_LAN_HOSTS;
  env.MYPAD_LAN_AUTO="1";
  const {schoolHost} = await import("../src/lan-dns.mjs");
  const allocated = await schoolHost(env,host,true);
  const {name,label}=trialSite(env,allocated);
  const params=new URLSearchParams({action:"address",value:teacher,name});
  await assert.rejects(updateRecords(env,allocated,params, async (url,opts)=>{
    assert.equal(opts.redirect,"manual");
    return new Response(null,{status:302,headers:{location:"https://other.invalid/"}});
  }), /DNS_302/);
  let writes=0;
  const mock=async(url,opts)=>{
    if(url.includes("by-name")) return Response.json({id:8,name:env.DYNV6_ZONE});
    if(opts.method==="GET")return Response.json([{id:11,type:"A",name:label,data:"10.2.3.4"}]);
    assert.equal(opts.method,"PATCH");
    assert.ok(url.endsWith("/8/records/11"));
    assert.deepEqual(JSON.parse(opts.body),{name:label,type:"A",data:teacher});
    writes++;return new Response(null,{status:204});
  };
  await updateRecords(env,allocated,params,mock);
  sql.exec("UPDATE lan_sites SET operations=30");
  await assert.rejects(updateRecords(env,allocated,params,mock),/DNS/);
  assert.equal(writes,1);
});

test("NET-03 已登記主機升級後可經專屬網址登入原 Google 帳號，停權後不可換取新工作階段", async t => {
  const { createHash } = await import("node:crypto");
  const { classroomConnection, classroomLogin } = await import("../desktop/registration.mjs");
  const { createPilot } = await import("../pilot/integration.mjs");
  const f = campusFixture();
  const host = {...f.hosts[0],desktop:true};
  f.registry[0].desktop = true;
  f.env.PILOT_HOSTS = JSON.stringify(f.registry);
  delete f.env.MYPAD_LAN_HOSTS;
  f.env.MYPAD_LAN_AUTO = "1";
  t.mock.method(globalThis,"fetch",(url,options) => f.cloud(new URL(url).pathname,options));
  const files = new Map();
  const connection = await classroomConnection(host,{read:k=>files.get(k)??null,write:(k,v)=>files.set(k,v)});
  const {name} = await new Broker({...connection,origin:ipOrigin}).lan("plan");
  const origin = "https://"+name+":8943";
  const broker = classroomLogin(host,connection,origin);
  const original = "google:"+createHash("sha256").update(JSON.stringify([host.id,"simulated-id"])).digest("hex");
  const pilot = createPilot({broker,store:{},auth:{
    ready:()=>true,
    links:{resolve:(provider,subject)=>{assert.equal(provider,"google");assert.equal(subject,original);return {sub:original};}},
    handoff:()=>({url:origin+"/#login=mock-login"}),
    finish:()=>({token:"mock-session"})
  }});
  const ctx=f.context();
  const rpc=(method,...args)=>pilot.rpc(method,{...ctx,origin,args:[ctx.tab,null,...args]});
  const pending = await rpc("beginSchoolLogin","login");
  async function confirm(attempt) {
    const preview=await f.preview(attempt,{},origin);
    const reply=await preview.confirm();
    assert.equal(reply.status,200);
    return (await reply.text()).match(/data-box="([^"]+)"/)[1];
  }
  const box = await confirm(pending);
  assert.equal((await rpc("finishSchoolLogin",pending.id,box)).token,"mock-session");
  await assert.rejects(rpc("finishSchoolLogin",pending.id,box));
  const second = await rpc("beginSchoolLogin","login");
  const nextBox = await confirm(second);
  f.registry[0].enabled=false;
  f.env.PILOT_HOSTS=JSON.stringify(f.registry);
  await assert.rejects(rpc("finishSchoolLogin",second.id,nextBox),/停用/);
});
