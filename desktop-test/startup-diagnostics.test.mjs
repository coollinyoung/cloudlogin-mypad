import test from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium, webkit } from "playwright";
const engine = process.env.PILOT_CHROME ? {launch: () => chromium.launch({channel:"chrome"})} : webkit;
import { readyClassroom } from "../desktop/service.mjs";
const launcherPath = "desktop/index.html";

// No DNS or certificate issuance. Drive the actual launcher with a synthetic IPC boundary.
async function launcher(t, switching = false) {
  const browser = await engine.launch();
  t.after(() => browser.close());
  const p = await browser.newPage({viewport:{width:840,height:720}});
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  t.after(() => assert.deepEqual(errors, []));
  await p.addInitScript(switching => {
    const row = {ip:"10.0.0.4", name:"secret-adapter", bits:24};
    window.count = 0;
    Object.defineProperty(navigator, "clipboard", {value:{writeText:async s => {
      if (window.deny) throw Error("blocked");
      window.copied = s;
    }}});
    window.pilot = {
      change(fn) { window.signalStage = fn; },
      async call(cmd) {
        if (cmd === "scan") return {launcherVersion:"1.2.3", registered:true, rows:window.empty ? [] : switching ? [row,{...row,name:"second",ip:"163.20.25.11",publicAddress:true}] : [row], preferred:row};
        if (cmd === "start") return new Promise(resolve => { window.finishStart = resolve; });
        if (cmd === "cancelDNS") (window.finishOpen || window.finishStart)({error:"已取消等待。"});
        if (cmd === "openBoard") {
          window.count++;
          if (window.delayOpen) return new Promise(done => { window.finishOpen = done; });
          if (window.failOpen) return {error:"無法開啟瀏覽器"};
        }
        return {};
      }
    };
    window.ready = () => window.finishStart({publicTLS:true,classroom:true,firstTeacher:true,
      name:"teacher.invalid",origin:"https://teacher.invalid",url:"https://teacher.invalid/class#TOKEN",
      ip:row.ip,version:"1.2.3",expiry:Date.now()+60000});
  }, switching);
  await p.goto(pathToFileURL(launcherPath).href);
  await p.waitForSelector("#launch:enabled");
  return p;
}

test("每個啟動階段可定位失敗、複製去識別結果，重試時清除前次錯誤", async t => {
  const p = await launcher(t);
  for (const [step, expected] of [["adapter","網卡"],["registration","專屬網址"],["plan","專屬網址"],
    ["address","DNS"],["waiting","DNS"],["certificate","公開憑證"],["issue","公開憑證"],
    ["service","HTTPS"],["verifyDNS","DNS"],["https","HTTPS"]]) {
    await p.click("#launch");
    await p.evaluate(startup => window.signalStage({startup,seconds:32}),step);
    assert.equal(await p.getAttribute("#startupDiagnostics","data-result"),"running");
    assert.ok(await p.isHidden("#diagnosticHint"));
    assert.equal(await p.locator("#diagnosticSteps li:visible").count(),7);
    await p.evaluate(() => window.finishStart({error:"失敗 https://teacher.invalid/#TOKEN 10.0.0.4 teacher@example.org"}));
    await p.waitForSelector("#launch:enabled");
    assert.ok((await p.innerText("#diagnosticTitle")).includes(expected));
    assert.equal(await p.locator('#diagnosticSteps [data-state="error"]').count(),1);
    await p.click("#copyDiagnostics");
    const text = await p.evaluate(() => window.copied);
    assert.ok(text.includes(expected) && text.includes("未通過") && text.includes("已等待"));
    assert.doesNotMatch(text,/TOKEN|secret|10\.0\.0\.4|teacher|https:|@/);
  }
  assert.equal(await p.evaluate(() => window.count),0);
  await p.evaluate(() => window.empty = true);
  await p.click("#scan");
  assert.match(await p.innerText("#diagnosticTitle"),/網卡/);
  assert.ok(await p.isDisabled("#launch"));
});

test("等待時可複製、拒絕剪貼簿可手動複製，取消、QR 與瀏覽器回應分流", async t => {
  const p = await launcher(t);
  await p.click("#launch");
  await p.evaluate(() => {
    window.deny = true;
    window.signalStage({startup:"waiting",seconds:63});
  });
  await p.click("#copyDiagnostics");
  await p.waitForSelector("#diagnosticReport");
  assert.match(await p.inputValue("#diagnosticReport"),/等待 DNS 更新/);
  await p.click("#cancelDNS");
  await p.waitForSelector("#launch:enabled");
  assert.equal(await p.getAttribute("#startupDiagnostics","data-result"),"cancelled");
  assert.ok(await p.isHidden("#diagnosticReport"));
  await p.click("#start");
  await p.evaluate(() => window.ready());
  await p.waitForSelector("#openBoard:enabled");
  assert.equal(await p.getAttribute("#startupDiagnostics","data-result"),"ready");
  assert.equal(await p.evaluate(() => window.count),0);
  await p.evaluate(() => window.failOpen = true);
  await p.click("#openBoard");
  assert.match(await p.innerText("#diagnosticTitle"),/瀏覽器未通過/);
  assert.ok(await p.isVisible("#live"));
  await p.evaluate(() => window.failOpen = false);
  await p.click("#openBoard");
  assert.equal(await p.getAttribute("#startupDiagnostics","data-result"),"pending");
  for (const [connected, expected] of [[false,"delayed"],[true,"connected"]]) {
    await p.evaluate(browserConnected => window.signalStage({browserConnected}), connected);
    assert.equal(await p.getAttribute("#startupDiagnostics","data-result"),expected);
  }
  await p.evaluate(() => window.signalStage({offline:true}));
  assert.ok(await p.isHidden("#startupDiagnostics"));
});

test("HTTPS 再驗證區分 DNS、憑證到期和暫時拒絕，診斷不另發請求", async () => {
  const stages = [];
  const info = {name:"teacher.invalid", expiry:Date.now()+10000};
  const opts = {matches:async()=>false, pause:async()=>{}, progress:s=>stages.push(s)};
  await assert.rejects(readyClassroom(info,"10.0.0.1",opts));
  assert.deepEqual(stages, Array(12).fill("verifyDNS"));
  await assert.rejects(readyClassroom({...info,expiry:0},"10.0.0.1",opts));
  assert.equal(stages.at(-1),"certificate");
  stages.length = 0;
  await assert.rejects(readyClassroom(info,"10.0.0.1",{...opts,matches:async()=>true,
    probe:async()=>{throw Object.assign(Error(),{code:"ECONNREFUSED"});}}));
  assert.deepEqual(stages, [...Array(12).fill(["verifyDNS","https"]).flat(),"refused"]);
  stages.length = 0;
  await assert.rejects(readyClassroom(info,"10.0.0.1",{...opts,matches:async()=>true,
    probe:async()=>{throw Object.assign(Error(),{code:"ETIMEDOUT"});}}));
  assert.equal(stages.at(-1),"timeout");
});

test("重試顯示次數，開啟前可取消並保留使用中的教室", async t => {
  const p = await launcher(t);
  await p.click("#launch");
  await p.evaluate(()=>window.signalStage({attempt:5,total:12}));
  assert.match(await p.innerText("#startupText"),/5／12/);
  await p.click("#cancelDNS");
  await p.waitForSelector("#launch:enabled");
  await p.click("#start");
  await p.evaluate(()=>window.ready());
  await p.waitForSelector("#openBoard:enabled");
  await p.evaluate(()=>window.delayOpen=true);
  await p.click("#openBoard");
  await p.evaluate(()=>window.signalStage({attempt:6,total:12}));
  assert.match(await p.innerText("#cancelDNS"),/6／12/);
  await p.click("#cancelDNS");
  await p.waitForSelector("#openBoard:enabled");
  assert.equal(await p.getAttribute("#startupDiagnostics","data-result"),"cancelled");
  assert.ok(await p.isVisible("#live"));
  assert.ok(await p.isHidden("#cancelDNS"));
});

test("換卡提示逐字顯示，DNS 和 HTTPS 進度不遮蓋取消按鈕", async t => {
  const p = await launcher(t);
  await p.click("#launch");
  await p.evaluate(()=>window.signalStage({attempt:1,total:3}));
  await p.evaluate(()=>window.signalStage({startup:"verifyDNS"}));
  await p.evaluate(()=>window.signalStage({startup:"https"}));
  assert.equal(await p.innerText("#startupText"),"換網卡重新連線，自動嘗試3次，可以按取消。第一次連接成功後，往後可加快速度，請耐心等待...（第 1／3 次）");
  await p.click("#cancelDNS");
  await p.waitForSelector("#launch:enabled");
  await p.click("#start");
  await p.evaluate(()=>window.ready());
  await p.waitForSelector("#openBoard:enabled");
  await p.evaluate(()=>window.delayOpen=true);
  await p.click("#openBoard");
  await p.evaluate(()=>window.signalStage({attempt:2,total:3}));
  assert.equal(await p.innerText("#switchText"),"換網卡重新連線，自動嘗試3次，可以按取消。第一次連接成功後，往後可加快速度，請耐心等待...（第 2／3 次）");
  await p.click("#cancelDNS");
  await p.waitForSelector("#openBoard:enabled");
  assert.equal(await p.getAttribute("#startupDiagnostics","data-result"),"cancelled");
  assert.ok(await p.isVisible("#live"));
  assert.ok(await p.isHidden("#cancelDNS"));
});

test("換卡點啟動即顯示完整原文，等待位址更新時可取消，倒數至第二次不跳失敗", async t => {
  const p = await launcher(t, true);
  const message = "換網卡重新連線，自動嘗試3次，可以按取消。第一次連接成功後，往後可加快速度，請耐心等待...";
  await p.locator("#ip label").nth(1).click();
  await p.click("#launch");
  for (const [startup,seconds,addressAttempt,match] of [
    [null,null,null,/第 1／3 次/],["adapter",null,null,/第 1／3 次/],
    ["plan",null,null,/第 1／3 次/],["address",null,1,/第 1／3 次/],
    ["addressReconnect",10,2,/10 秒後.*第 2／3 次/],["addressReconnect",1,2,/1 秒後.*第 2／3 次/],
    ["address",null,2,/第 2／3 次/],["addressReconnect",10,3,/10 秒後.*第 3／3 次/]
  ]) {
    if (startup) await p.evaluate(m=>window.signalStage(m), {startup,seconds,addressAttempt,switched:true});
    const text = await p.innerText("#startupText");
    assert.ok(text.startsWith(message));
    assert.match(text,match);
    assert.ok(await p.isVisible("#cancelDNS"));
    assert.ok(await p.isEnabled("#cancelDNS"));
    assert.equal(await p.getAttribute("#startupDiagnostics","data-result"),"running");
  }
  await p.click("#cancelDNS");
  await p.waitForSelector("#launch:enabled");
  assert.equal(await p.getAttribute("#startupDiagnostics","data-result"),"cancelled");
  assert.ok(await p.isHidden("#cancelDNS"));
});

test('B01 上課前檢查辨識連線遭拒、磁碟不足、過期備份，複製結果不含主機資訊',async t=>{

  const page=await launcher(t);
  await page.evaluate(()=>{
    const call=window.pilot.call;
    window.pilot.call=async(cmd,...args)=>{
      if(cmd==='classHealth')return {free:512,last:Date.now()-8*86400000,host:true,adapter:true,dns:'ready',tls:'refused'};
      if(cmd==='updateCheck')return {state:'current',version:'1.2.3'};
      if(cmd==='macCheck')return {current:'1.2.3',latest:'1.2.3'};
      return call(cmd,...args);
    };
  });
  await page.click('#classHealth');
  await page.waitForFunction(()=>document.querySelector('#classHealth + button')?.hidden===false);
  const text=await page.innerText('#classHealth ~ p');
  for(const label of ['拒絕連線','空間偏低','超過 7 天','更新檢查'])assert.ok(text.includes(label),text);
  assert.doesNotMatch(text,/secret|https:|TOKEN|@|10\.0\.0|10\.55/);
  await page.click('#classHealth + button');
  assert.equal(await page.innerText('#classHealth + button'),'已複製');
});
