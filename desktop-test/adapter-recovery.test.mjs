import test from "node:test";
import { prepareLan } from "../desktop/lan-https.mjs";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium, webkit } from "playwright";
const engine = process.env.PILOT_CHROME ? {launch: () => chromium.launch({channel:"chrome"})} : webkit;
import { replacement } from "../desktop/service.mjs";
const launcherPath = "desktop/index.html";

// 不觸碰正式 DNS、教師資料或硬體網卡。模擬兩次驗證及原卡離線的通知。
test("換卡只採用本次已驗證且唯一的替代網卡，拒絕同 IP 不同硬體與過期清單", () => {
  const a = {ip:"10.1.1.1", name:"虛擬IP", bits:24};
  const b = {ip:"163.20.70.20", name:"真實IP", bits:24, publicAddress:true};
  const other = {...a, ip:"10.2.1.7", name:"Wi-Fi"};
  const mac = "02:00:00:00:00:01";
  const hw = row => ({mac, address:row.ip, cidr:row.ip + "/24"});
  const adapters = Object.fromEntries([a,b,other].map(row => [row.name, [hw(row)]]));
  const known = new Map([[a.ip,{...a,mac}],[b.ip,{...b,mac}]]);
  const pick = rows => replacement(rows, a, known, adapters);
  assert.equal(pick([b]), b);
  assert.equal(replacement([a], b, known, adapters), a);
  assert.equal(pick([]), undefined);
  assert.equal(pick([other]), undefined);
  assert.equal(pick([b,a]), undefined);
  assert.equal(pick([{...b,restricted:true}]), undefined);
  assert.equal(pick([{...b,hotspot:true}]), undefined);
  assert.equal(pick([{...b,bits:23}]), undefined);
  known.set(other.ip,{...other,mac});
  assert.equal(pick([other,b]), undefined);
  adapters[b.name][0].mac = "02:00:00:00:00:02";
  assert.equal(pick([b]), undefined);
});

test("換卡後先撤舊碼並驗證再開教師看板，停板或取消不重開", async t => {
  const browser = await engine.launch();
  t.after(() => browser.close());
  const p = await browser.newPage();
  p.setDefaultTimeout(5500);
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  await p.addInitScript(() => {
    const a = {ip:"10.1.1.1", name:"內網", bits:24};
    const b = {ip:"163.20.70.20", name:"教室", bits:24, publicAddress:true};
    let previous = a;
    window.starts = [];
    window.opens = [];
    window.pilot = {
      change(fn) { window.change = fn; },
      async call(cmd,row,limit,managed,mode) {
        if (cmd === "scan") return {registered:true,local:true,rows:window.lost?[a]:[a,b],
          preferred:previous, reconnect:window.lost && !window.unknown ? a : undefined};
        if (cmd === "start") {
          window.starts.push([row.ip,!!row.automatic,limit,mode]);
          const reply = () => {
            previous = row;
            return {origin:"https://teacher.invalid", ip:row.ip, name:"teacher.invalid",
              url:"https://teacher.invalid/class#new"+window.starts.length, classroom:true,
              publicTLS:true, expiry:Date.now()+60000, firstTeacher:false, code:"000000"};
          };
          if (!row.automatic) return reply();
          window.change({startup:"waiting",seconds:60});
          return new Promise(resolve => { window.finish = ok => resolve(ok ? reply() : {error:"已取消等待"}); });
        }
        if (cmd === "cancelDNS") window.finish(false);
        if (cmd === "openBoard") window.opens.push(row || "default");
        return {};
      }
    };
  });
  await p.goto(pathToFileURL(launcherPath).href);
  await p.click("#launch");
  await p.waitForSelector("#switchAdapter:enabled");
  const swap = async () => {
    await p.click("#switchAdapter");
    await p.click("#confirmYes");
    await p.check('#ip input[value="163.20.70.20"]');
    await p.waitForSelector("#switchAdapter:enabled");
    await p.evaluate(() => { window.lost = true; window.change({offline:true,adapterLost:true}); });
    await p.waitForSelector("#cancelDNS:visible");
  };
  await swap();
  assert.equal(await p.inputValue("#connectionUrl"), "");
  assert.equal(await p.evaluate(()=>window.opens.length), 2);
  assert.deepEqual(await p.evaluate(()=>window.starts), [
    ["10.1.1.1",false,"","dynv6"],["163.20.70.20",false,"","dynv6"],["10.1.1.1",true,"","dynv6"]
  ]);
  await p.evaluate(()=>window.finish(true));
  await p.waitForSelector("#switchAdapter:enabled");
  assert.match(await p.inputValue("#connectionUrl"), /new3$/);
  await p.evaluate(()=>window.lost=false);
  await swap();
  await p.click("#cancelDNS");
  await p.waitForSelector("#launch:enabled");
  assert.equal(await p.evaluate(()=>window.opens.length),4);
  await p.evaluate(()=>window.change({offline:true,adapterLost:true}));
  assert.equal(await p.evaluate(()=>window.starts.length),5);
  // 原卡已拔除，唯一可見但未驗證的 IP 不能自動啟動。另選後維持只顯示 QR 的模式。
  const opened = await p.evaluate(()=>window.opens.length);
  await p.evaluate(()=>{ window.lost = false; window.unknown = true; });
  await p.click("#scan");
  await p.check('#ip input[value="163.20.70.20"]');
  await p.click("#start");
  await p.waitForSelector("#switchAdapter:enabled");
  await p.evaluate(()=>{ window.lost = true; window.change({offline:true,adapterLost:true}); });
  const alt = '#ip input[value="10.1.1.1"]';
  await p.waitForSelector(alt+":enabled");
  assert.equal(await p.evaluate(()=>window.starts.length),6);
  await p.check(alt);
  await p.waitForSelector("#switchAdapter:enabled");
  assert.equal(await p.evaluate(()=>window.starts.length),7);
  assert.equal(await p.evaluate(()=>window.opens.length),opened);
  await p.click("#stop");
  await p.waitForSelector("#launch:enabled");
  await p.evaluate(()=>window.change({offline:true,adapterLost:true}));
  assert.equal(await p.evaluate(()=>window.starts.length),7);
  assert.deepEqual(errors,[]);
});

test("換卡時若回傳不同的專屬網址，在 DNS 和憑證異動前停止",async()=>{
  const calls = [];
  const domain = digit => "mp-" + digit.repeat(24) + ".mypad.dns.army";
  await assert.rejects(prepareLan({
    ip:"10.1.1.1", previousIP:"163.20.70.20", expectedName:domain("a"),
    broker:{lan:async action => {calls.push(action);return {name:domain("b")};}},
    secret:{read:()=>calls.push("read"),write:()=>calls.push("write")},
    resolve:async()=>{calls.push("dns");return [];},pause:async()=>{throw Error();}
  }), /專屬網址/);
  assert.deepEqual(calls,["plan"]);
});
