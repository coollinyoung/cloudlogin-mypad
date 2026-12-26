import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createServer } from "node:https";
import { X509Certificate } from "node:crypto";
import selfsigned from "selfsigned";
import { version } from "../pilot/product.mjs";
import { pathToFileURL } from "node:url";
import { chromium, webkit } from "playwright";
import { addressMatches, prepareLan, syncAddress } from "../desktop/lan-https.mjs";
import { publicClassroom } from "../desktop/public-https.mjs";
import { readyClassroom, checkHealth } from "../desktop/service.mjs";
import { launchBoard } from "../desktop/launcher.mjs";
import { Broker, random } from "../pilot/broker.mjs";

const name = "mp-" + "b".repeat(24) + ".mypad.dns.army", ip = "10.55.1.7", other = "10.55.2.8";
const origin = "https://" + name + ":8943";
const correct = () => [{ address:ip }];
const info = { ip, name, origin, publicTLS:true, expiry:Date.now()+600000, fingerprint:"test" };

test("NET-05 同卡私有 IP 不等待、不寫入，公網仍需核對來源", async () => {
  await syncAddress({name,ip,previousIP:ip,resolve:correct,update:assert.fail,pause:assert.fail});
  const publicIP = "163.20.25.11", calls = [];
  await syncAddress({name,ip:publicIP,previousIP:publicIP,resolve:()=>[{address:publicIP}],
    update:(...args)=>calls.push(args),pause:assert.fail});
  assert.deepEqual(calls, [["address",publicIP]]);
});

test("NET-05 換卡與首次啟用先更新 DNS，短延遲與超過舊上限都能恢復，僅更新一次", async () => {
  for (const after of [100, 32000, 60500]) {
    let time=0, writes=0;
    const countdown=[];
    await syncAddress({name,ip,previousIP:after===100?undefined:other,fresh:after===100,
      clock:()=>time, pause:async ms=>{time+=ms;},
      progress:(step,left)=>{if(step==="waiting")countdown.push(left);},
      update:async (action,value)=>{assert.equal(action,"address");assert.equal(value,ip);writes++;},
      resolve:async () => {
        assert.equal(writes,1);
        if (!time) throw Error("暫時查無記錄");
        return time<after?[...correct(),{address:other}]:correct();
      }});
    assert.equal(writes,1);
    assert.ok(time>=after && time<=after+3000);
    if (after===100) assert.equal(time,250);
    assert.equal(countdown[0],75);
    assert.ok(countdown.at(-1)<=75);
  }
});

test("NET-05 持續錯誤或混合解析必須在期限內停止，拒絕簽發",async()=>{
  let elapsed=0;
  await assert.rejects(syncAddress({name,ip,resolve:()=>[{address:other},...correct()],
    update:async()=>{},pause:async ms=>{elapsed+=ms;},clock:()=>elapsed}),/DNS/);
  assert.equal(elapsed,75000);
  assert.equal(await addressMatches(name,ip,()=>new Promise(()=>{}),15),false);
  const calls=[];
  await assert.rejects(prepareLan({ip,secret:{read:()=>null,write:assert.fail},client:assert.fail,
    broker:{lan:async action=>{calls.push(action);return {name};}},resolve:()=>[],pause:async()=>{}}),/DNS/);
  assert.deepEqual(calls,["plan","address"]);
});

test("NET-05 取消後延遲回覆不能再開板、重寫 DNS 或申請憑證",async()=>{
  const ctrl=new AbortController(), calls=[];
  let reply;
  const pending=prepareLan({ip,secret:{read:()=>null,write:assert.fail},client:assert.fail,
    broker:{lan:async action=>{calls.push(action);return {name};}},
    signal:ctrl.signal,resolve:()=>new Promise(done=>{reply=done;setImmediate(()=>ctrl.abort());})});
  await assert.rejects(pending,/取消/);
  reply(correct());
  await new Promise(done=>setImmediate(done));
  assert.deepEqual(calls,["plan","address"]);
});

test("NET-05 取消切換後選回舊網卡，快取相符仍重新核對遠端指向",async()=>{
  const files = new Map([["lan-"+name+".bin",{}]]);
  const secret = {read:k=>files.get(k),write:(k,v)=>files.set(k,v)};
  const writes = [];
  for(const selected of [other,ip]){
    const ctrl=new AbortController();
    await assert.rejects(prepareLan({ip:selected,previousIP:ip,secret,client:assert.fail,
      broker:{lan:async (a,n,v)=>{if(a==="address")writes.push(v);return {name};}},
      signal:ctrl.signal,resolve:correct,progress:step=>{if(step==="waiting")ctrl.abort();}}),/取消/);
  }
  assert.deepEqual(writes,[other,ip]);
});

test("NET-05 登記與網址規劃只在暫時錯誤重試，拒絕與 DNS 寫入不重送",async()=>{
  for(const [action,status,retries] of [["network",503,1],["plan",502,1],["plan",403,0],["address",503,0]]) {
    let calls=0;
    const broker=new Broker({id:"test-host",desktop:true,key:random()},async()=>{
      calls++;
      return calls===1?new Response("",{status}):Response.json({name,extraIP:null});
    });
    const op=action==="network"?broker.network({startup:true}):broker.lan(action,name,ip);
    if (retries) await op;
    else await assert.rejects(op);
    assert.equal(calls,1+retries);
  }
});

test("NET-05 暫時拒絕連線後恢復，錯誤 DNS、指紋或版本不得開瀏覽器",async()=>{
  let probes=0, opens=0;
  const url=origin+"/class#"+random();
  const host={activeCertificate:()=>info,connectionURL:()=>url};
  const open=u=>{assert.equal(u,url);opens++;};
  const opts={pause:async()=>{},matches:async()=>true,probe:async (url,_ca,expected)=>{
    assert.equal(url,origin);
    assert.deepEqual(expected,{ip,fingerprint:info.fingerprint});
    if(++probes<3)throw Object.assign(Error("refused"),{code:"ECONNREFUSED"});
  }};
  await launchBoard({...host,beforeOpen:()=>readyClassroom(info,ip,opts)},{open});
  assert.equal(probes,3);
  for(const variant of [
    {matches:async()=>false,probe:assert.fail},
    {probe:async()=>{throw Object.assign(Error("busy"),{code:"ECONNREFUSED"});}},
    {probe:async()=>{throw Error("fingerprint");}},
    {probe:async()=>{throw Error("version");}},
  ]) {
    await assert.rejects(launchBoard({...host,beforeOpen:()=>readyClassroom(info,ip,{...opts,...variant})},{open}));
  }
  assert.equal(opens,1);
});

test("NET-05 實際 TCP 拒絕後恢復，核對 HTTPS 名稱、IP、指紋及應用程式版本",async t=>{
  const {cert,private:key}=await selfsigned.generate([{name:"commonName",value:name}],
    {algorithm:"sha256",keySize:2048,extensions:[{name:"subjectAltName",altNames:[{type:2,value:name}]}]});
  const local="127.0.0.1";
  const server=createServer({key,cert},(req,res)=>{
    assert.equal(req.socket.servername,name);
    assert.equal(req.url,"/health");
    res.end(JSON.stringify({ok:true,version}));
  });
  const listen=port=>new Promise(resolve=>server.listen(port,local,resolve));
  await listen(0);
  const port=server.address().port;
  await new Promise(resolve=>server.close(resolve));
  t.after(()=>server.close());
  const fixture={...info,origin:"https://"+name+":"+port,fingerprint:new X509Certificate(cert).fingerprint256};
  let attempts=0;
  const opts={
    matches:async()=>true,
    probe:(url,_ca,expected)=>{attempts++;return checkHealth(url,cert,expected);},
    pause:async()=>listen(port)
  };
  assert.equal(await readyClassroom(fixture,local,opts),version);
  assert.equal(attempts,2);
  await assert.rejects(readyClassroom({...fixture,fingerprint:"bad"},local,opts),/安全核對/);
  assert.equal(attempts,3);
});

test("NET-05 只有主機瀏覽器成功兌換當次邀請才停止顯示重開提示",()=>{
  let received=0;
  const cls=publicClassroom({middleware:()=>{}},info,()=>received++);
  for(const [method,address,status] of [["GET",ip,200],["POST",other,204],["POST",ip,403],["POST",ip,204]]){
    const res=Object.assign(new EventEmitter(),{statusCode:status});
    cls.middleware({headers:{host:name+":8943"},socket:{servername:name,remoteAddress:address},
      originalUrl:"/class",method},res,()=>{});
    assert.equal(received,0);
    res.emit("finish");
  }
  assert.equal(received,1);
});

for(const engine of ["webkit",...(process.env.PILOT_CHROME?["chrome"]:[])]){
  test("NET-05 "+engine+" 啟動進度、取消等待及重開提示",async t=>{
    const browser=await (engine==="webkit"?webkit.launch():chromium.launch({channel:"chrome"}));
    t.after(()=>browser.close());
    const p=await browser.newPage({viewport:{width:920,height:720}});
    p.setDefaultTimeout(6000);
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    await p.addInitScript(({ip,origin,name})=>{
      let pending;
      const row={ip,name:"Wi-Fi",bits:24};
      window.openCount=0;
      window.pilot={
        change:fn=>window.emitStage=fn,
        call:async cmd=>{
          if(cmd==="scan")return {registered:true,rows:[row],preferred:row};
          if(cmd==="start")return new Promise(done=>{
            pending=done;
            window.emitStage({startup:"waiting",seconds:60});
          });
          if(cmd==="cancelDNS")pending({error:"已取消等待。"});
          if(cmd==="openBoard")window.openCount++;
          return {};
        }
      };
      window.finishTest=()=>pending({publicTLS:true,classroom:true,origin,ip,name,expiry:Date.now()+60000,
        version:"test",firstTeacher:true,google:false,code:"123456",url:origin+"/class#test"});
    },{ip,origin,name});
    await p.goto(pathToFileURL("desktop/index.html").href);
    await p.click("#launch");
    assert.match(await p.innerText("#startupText"),/60 秒/);
    await p.click("#cancelDNS");
    await p.waitForSelector("#launch:enabled");
    assert.equal(await p.evaluate(()=>window.openCount),0);
    assert.ok(await p.isHidden("#live"));
    await p.click("#launch");
    await p.evaluate(()=>window.finishTest());
    await p.waitForSelector("#openBoard:enabled");
    assert.equal(await p.evaluate(()=>window.openCount),1);
    assert.ok(await p.isHidden("#startup"));
    await p.evaluate(()=>window.emitStage({browserConnected:false}));
    assert.ok(await p.isVisible("#browserHint"));
    await p.click("#openBoard");
    assert.equal(await p.evaluate(()=>window.openCount),2);
    await p.evaluate(()=>window.emitStage({browserConnected:true}));
    assert.ok(await p.isHidden("#browserHint"));
    assert.deepEqual(errors,[]);
  });
}

test("換網卡後直接啟動，等待秒數跨步驟持續，取消停止且重試歸零",async t=>{
  const browser=await webkit.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:910,height:680}});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.clock.install();
  await page.addInitScript(()=>{
    const row={ip:"192.168.1.4",name:"Wi-Fi",bits:24};
    let finish;
    window.pilot={
      change:handler=>window.progress=handler,
      call:async cmd=>{
        if(cmd==="scan")return {rows:[row,{name:"Ethernet",ip:"8.8.4.4",publicAddress:true,bits:24}],local:true,registered:true};
        if(cmd==="start")return new Promise(resolve=>{finish=resolve});
        if(cmd==="cancelDNS")finish({error:"已取消等待。"});
        return {};
      }
    };
  });
  await page.goto(pathToFileURL("desktop/index.html").href);
  assert.equal(await page.locator("#lanConsent,#lanTerms,#enrollment,#publicMode,aside #state").count(),0);
  assert.ok(await page.isVisible("#setup .config #startup"));
  assert.ok(await page.isHidden("#waitTime"));
  for(const index of [0,1]){
    await page.locator("#ip input").nth(index).check();
    await page.click(index ? "#launch" : "#start");
    assert.equal(await page.innerText("#waitTime"),"已等待 0 秒");
    await page.clock.fastForward(3100);
    await page.evaluate(()=>window.progress({startup:"waiting",seconds:70}));
    assert.match(await page.innerText("#startupText"),/DNS.*70 秒/);
    assert.equal(await page.getAttribute("#startup","data-phase"),"waiting");
    assert.equal(await page.innerText("#waitTime"),"已等待 3 秒");
    await page.clock.fastForward(2000);
    assert.equal(await page.innerText("#waitTime"),"已等待 5 秒");
    await page.click("#cancelDNS");
    await page.waitForSelector("#start:enabled");
    assert.match(await page.innerText("#startupText"),/已取消/);
    assert.equal(await page.getAttribute("#startup","data-phase"),"idle");
    await page.clock.fastForward(2100);
    assert.equal(await page.innerText("#waitTime"),"已等待 5 秒");
  }
  assert.deepEqual(errors,[]);
});

async function offlinePanel(t) {
  const browser = await webkit.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 760, height: 610 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.clock.install();
  await page.addInitScript(() => {
    window.rows = [{ name: "Wi-Fi", ip: "192.168.1.4", bits: 24 }];
    window.starts = window.opens = 0;
    window.pilot = {
      change: cb => window.notify = cb,
      call: async cmd => {
        if (cmd === "scan") return window.rows
          ? { rows: window.rows, local: true, registered: true }
          : { error: "無法偵測網卡" };
        if (cmd === "start") {
          window.starts++;
          return new Promise(resolve => {
            window.finish = () => resolve({
              publicTLS: true, classroom: true, firstTeacher: true,
              origin: "https://teacher.invalid", url: "https://teacher.invalid/class#test",
              board: "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="
            });
          });
        }
        if (cmd === "openBoard") {
          window.opens++;
          return new Promise(resolve => window.finishOpen = resolve);
        }
        return {};
      }
    };
  });
  await page.goto(pathToFileURL("desktop/index.html").href);
  await page.waitForSelector("#start:enabled");
  return page;
}

test("NET-05 運作中斷線清除綠燈與秒數，重新偵測有效網卡後才可手動啟動", async t => {
  const page = await offlinePanel(t);
  await page.click("#start");
  await page.clock.fastForward(5100);
  assert.equal(await page.innerText("#waitTime"), "已等待 5 秒");
  await page.evaluate(() => window.finish());
  await page.waitForSelector("#stop:enabled");
  assert.equal(await page.getAttribute("#startup", "data-phase"), "ready");
  await page.evaluate(() => window.notify({ offline: true }));
  assert.equal(await page.getAttribute("#startup", "data-phase"), "error");
  assert.match(await page.innerText("#startupText"), /已停止.*重新偵測/);
  assert.ok(await page.isHidden("#waitTime") && await page.isHidden("#cancelDNS"));
  assert.equal(await page.textContent("#waitTime"), "");
  assert.equal(await page.inputValue("#connectionUrl"), "");
  assert.equal(await page.getAttribute("#board", "src"), null);
  assert.equal(await page.locator("#ip input").count(), 0);
  assert.ok(await page.isDisabled("#launch") && await page.isDisabled("#start"));
  await page.click("#navData");
  await page.click("#navHome");
  assert.match(await page.innerText("#startupText"), /已停止/);
  for (const rows of [null, [], [{ name: "Ethernet", ip: "192.168.1.5", bits: 24 }]]) {
    await page.evaluate(rows => { window.rows = rows; }, rows);
    await page.click("#scan");
    assert.ok(await page.isDisabled("#launch") && await page.isDisabled("#start"));
    assert.ok(await page.isHidden("#waitTime"));
  }
  await page.check("#ip input");
  assert.equal(await page.getAttribute("#startup", "data-phase"), "idle");
  assert.equal(await page.evaluate(() => window.starts), 1);
  assert.ok(await page.isEnabled("#launch") && await page.isEnabled("#start"));
  await page.click("#launch");
  assert.equal(await page.innerText("#waitTime"), "已等待 0 秒");
  await page.evaluate(() => window.finish());
  await page.waitForSelector("#live:visible");
  await page.evaluate(() => window.notify({ offline: true, restricted: true }));
  await page.waitForSelector("#scan:enabled");
  await page.evaluate(() => window.finishOpen({ error: "遲到的瀏覽器回覆" }));
  assert.match(await page.innerText("#error"), /公網授權/);
  assert.equal(await page.getAttribute("#startup", "data-phase"), "error");
  assert.ok(await page.isHidden("#waitTime"));
});

test("NET-05 等待期間停板，遲到的啟動結果不得覆蓋新狀態或開啟登入", async t => {
  const page = await offlinePanel(t);
  await page.click("#launch");
  await page.evaluate(() => window.notify({ startup: "waiting", seconds: 70 }));
  assert.ok(await page.isVisible("#cancelDNS"));
  await page.evaluate(() => window.notify({ offline: true }));
  await page.clock.fastForward(6000);
  assert.ok(await page.isHidden("#waitTime") && await page.isHidden("#cancelDNS"));
  assert.equal(await page.textContent("#waitTime"), "");
  await page.click("#scan");
  await page.waitForSelector("#start:enabled");
  await page.evaluate(() => window.finish());
  assert.equal(await page.evaluate(() => window.opens), 0);
  assert.equal(await page.getAttribute("#startup", "data-phase"), "idle");
  assert.ok(await page.isHidden("#live") && await page.isEnabled("#launch"));
});
