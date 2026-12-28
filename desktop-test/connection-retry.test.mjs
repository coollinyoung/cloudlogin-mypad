import {createClassroom} from "../pilot/classroom.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as pause } from "node:timers/promises";
import { runInNewContext } from "node:vm";
import { serveEntryRetry, verifyConnection } from "../pilot/connection-retry.mjs";

const ip = "10.11.12.13", title = "/class";
const info = {name:"classroom.invalid", expiry:Date.now()+600000};
const refused = () => { throw Object.assign(Error(), {code:"ECONNREFUSED"}); };
const good = {matches:async()=>true, probe:async()=>"ok", pause:async()=>{}};

test("換卡先查到新 IP 再回舊值，拒絕多次後須連續兩次正確才通過", async () => {
  let lookups=0, probes=0, now=0;
  const result = await verifyConnection(info, ip, {
    switched:true, clock:()=>now, pause:async ms=>{now+=ms;},
    matches:async(name, address)=>{
      assert.deepEqual([name,address],[info.name,ip]);
      return ++lookups !== 2;
    },
    probe:async()=>{
      probes++;
      if (probes > 1 && probes < 8) refused();
      return "ready";
    },
  });
  assert.equal(result,"ready");
  assert.deepEqual([lookups,probes],[10,9]);
  assert.ok(now > 30000 && now < 65000);
});

test("正常同卡立即開啟，最多十二次，DNS 不符不連線，安全錯誤立即停止", async () => {
  assert.equal(await verifyConnection(info,ip,{...good,pause:assert.fail}),"ok");
  let count=0;
  await assert.rejects(verifyConnection(info,ip,{...good,probe:()=>{count++;refused();}}));
  assert.equal(count,12);
  count=0;
  await assert.rejects(verifyConnection(info,ip,{...good,matches:()=>{count++;return false;},probe:assert.fail}));
  assert.equal(count,12);
  for (const code of ["CERT_HAS_EXPIRED","ERR_TLS_CERT_ALTNAME_INVALID",undefined]) {
    count=0;
    await assert.rejects(verifyConnection(info,ip,{...good,probe:()=>{count++;throw Object.assign(Error(),{code});}}),/安全核對/);
    assert.equal(count,1);
  }
});

test("取消、換卡、憑證過期及晚到的成功結果都不能放行", async () => {
  const c=new AbortController();
  await assert.rejects(verifyConnection(info,ip,{...good,signal:c.signal,probe:refused,onRetry:()=>c.abort()}),/取消/);
  let now=0, valid=true;
  await assert.rejects(verifyConnection(info,ip,{...good,valid:()=>valid,matches:async()=>{valid=false;return true;},probe:assert.fail}),/網卡/);
  await assert.rejects(verifyConnection(info,ip,{...good,clock:()=>now,probe:async()=>{now=65001;}}),/逾時/);
  const expiring={...info};
  await assert.rejects(verifyConnection(expiring,ip,{...good,probe:async()=>{expiring.expiry=0;}}),/過期/);
});

test("瀏覽器只重試指定入口的 GET 導覽，HTTP 拒絕、邀請兌換、登入及寫入不重送", async () => {
  const origin="https://classroom.invalid";
  let listener, response, calls=0;
  const res={setHeader(){},end(script){
    runInNewContext(script, {
      self:{location:{origin},addEventListener:(name,fn)=>{if(name==="fetch")listener=fn;}},
      URL, performance, AbortController, setTimeout:(fn,ms)=>{if(ms!==6500)fn();}, clearTimeout, Response,
      fetch:async()=>{if (++calls<6) throw new TypeError("network");return new Response(null,{status:403});},
    });
  }};
  assert.ok(serveEntryRetry({method:"GET",originalUrl:"/teacher-entry-retry.js"},res));
  const request={mode:"navigate",url:origin+title,method:"GET",signal:new AbortController().signal};
  for (const changes of [{method:"POST"},{mode:"cors"},{url:origin+"/api/rpc"},{url:origin+"/?join=fake"},
    {url:origin+"/auth/ntpc/callback"},{url:"https://other.invalid"+title},{url:origin+title+"extra"}]) {
    listener({request:{...request,...changes},respondWith:assert.fail});
  }
  listener({request,respondWith:r=>{response=r;}});
  assert.equal((await response).status,403);
  assert.equal(calls,6);
});

// 使用正式班級入口的 CSP 和 JavaScript，僅用測試主機模擬 TLS 已核對的 socket。
function fixture() {
  const host = "classroom.invalid:8943";
  const room = createClassroom("https://"+host,{localIP:ip});
  let exchanges = 0;
  function handle(path, remote=ip, method="GET", headers={}) {
    const req = {method, originalUrl:path, path, headers:{host,...headers},
      socket:{encrypted:true,servername:"classroom.invalid",remoteAddress:remote,localAddress:ip}};
    const res = {
      headers:{}, statusCode:200,
      status(code){this.statusCode=code;return this;},
      setHeader(k,v){this.headers[k]=v;},
      set(k,v){this.setHeader(k,v);return this;},
      type(){return this.set("Content-Type","text/html; charset=utf-8");},
      send(data){this.end(data);},
      end(data){this.data=data;},
    };
    if (method==="POST") exchanges++;
    room.middleware(req,res,assert.fail);
    return res;
  }
  return {handle, get exchanges(){return exchanges;}, fragment:new URL(room.url).hash};
}

test("只在本機教師入口註冊，學生班級頁沒有重試腳本或存取權", () => {
  const {handle}=fixture();
  const student="10.11.12.14";
  assert.match(handle("/class").data,/navigator\.serviceWorker\.register/);
  assert.doesNotMatch(handle("/class",student).data,/navigator\.serviceWorker\.register/);
  assert.equal(handle("/teacher-entry-retry.js",student).statusCode,403);
  assert.equal(handle("/teacher-entry-retry.js").headers["Service-Worker-Allowed"],"/class");
});

// 只在隔離的臨時瀏覽器與 loopback 測試。先完整關閉監聽，再用原埠恢復。
if (process.env.MYPAD_RETRY_BROWSER) test("教師入口在實際 TCP 拒絕後於原分頁恢復，保留片段且不快取", async t=>{
  const { chromium, webkit } = await import("playwright");
  const engine=process.env.MYPAD_RETRY_BROWSER;
  const browser=await (engine==="webkit"?webkit.launch():chromium.launch({channel:engine}));
  t.after(()=>browser.close());
  const page=await browser.newPage();
  const room=fixture();
  const server=createServer((req,res)=>{
    if (req.url.startsWith("/?view=home") || req.url==="/previous") {
      res.setHeader("Content-Type","text/html");
      return res.end("<title>ready</title>");
    }
    const result=room.handle(req.url, ip, req.method, {
      origin:"https://classroom.invalid:8943", "x-mypad-class":req.headers["x-mypad-class"],
    });
    res.writeHead(result.statusCode,result.headers);
    res.end(result.data);
  });
  t.after(()=>{server.closeAllConnections();server.close();});
  async function listen(port){server.listen(port,"127.0.0.1");await once(server,"listening");}
  await listen(0);
  const port=server.address().port;
  const target="http://127.0.0.1:"+port+title;
  await page.goto(target+room.fragment);
  await page.waitForURL("**/?view=home",{timeout:5000});
  const active = await page.evaluate(async scope=>{
    for(let n=0;n<100;n++) {
      if ((await navigator.serviceWorker.getRegistration(scope))?.active?.state === "activated") return true;
      await new Promise(resolve=>setTimeout(resolve,30));
    }
    return false;
  },title);
  assert.ok(active, "教師入口尚未完成註冊");
  await page.goto("http://127.0.0.1:"+port+"/previous");
  server.closeAllConnections();
  await new Promise(done=>server.close(done));
  const outage=Number(process.env.MYPAD_RETRY_DELAY_MS || 2200);
  const restore=pause(outage).then(()=>listen(port));
  let reply;
  try { reply=await page.goto(target+room.fragment+"&vault=save",{timeout:outage+12000}); }
  finally { await restore; }
  if (engine !== "webkit") assert.equal(reply.fromServiceWorker(),true);
  await page.waitForURL("**/?view=home&vault=save",{timeout:5000});
  assert.equal(await page.title(),"ready");
  assert.equal(room.exchanges,2);
  assert.equal(page.context().pages().length,1);
  assert.deepEqual(await page.evaluate(()=>caches.keys()),[]);
});
