import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { publicRoots, publicClassroom, requireDedicated } from "../desktop/public-https.mjs";

const row = { name:"en0", ip:"192.168.40.55", bits:24 };
const name = "mp-"+"b".repeat(24)+".mypad.dns.army";
const origin = "https://"+name+":8943";

test("production enforces eligibility, ISRG roots and the issuer organization", () => {
  for (const invalid of [undefined, {...row,restricted:true}, {...row,hotspot:true}, {...row,ip:"127.0.0.1"}, {...row,ip:"198.51.100.1"}])
    assert.throws(()=>requireDedicated("dynv6",false,invalid,true));
  assert.throws(()=>requireDedicated("dynv6",false,row,false));
  assert.throws(()=>publicRoots({issuer:"O=Other CA\nCN=Let's Encrypt"}));
  assert.ok(publicRoots({issuer:"C=US\nO=Let's Encrypt\nCN=Example"}).length>=2);
});

test("disallow IP Host, missing or different SNI, and expired credentials before invitation routing", () => {
  let routed=0;
  const info={origin,name,expiry:Date.now()+60000};
  const room=publicClassroom({middleware:()=>routed++},info);
  const host=name+":8943";
  const call=(authority,servername)=>{
    let code;
    room.middleware({headers:{host:authority},socket:{servername}},
      {status(n){code=n;return this},end(){}},()=>assert.fail());
    return code;
  };
  assert.equal(call(host,name),undefined);
  assert.equal(call(host,undefined),403);
  assert.equal(call(host,"wrong.invalid"),403);
  assert.equal(call(row.ip+":8943",name),403);
  assert.equal(call(row.ip+":8943",undefined),403);
  info.expiry=Date.now()-1;
  assert.equal(call(host,name),403);
  assert.equal(routed,1);
});

test("real controller migrates saved IP preferences, refuses legacy IPC and never starts on allocation failure", async t=>{
  // Replace only OS discovery and the network boundary. No live network, Keychain or DNS.
  const dir=await mkdtemp(join(tmpdir(),"mac-public-only-"));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const hooks=registerHooks({load(url,context,next){
    if(url.endsWith("/desktop/interfaces.mjs"))return {format:"module",shortCircuit:true,source:
      'export async function discover(){return {rows:[{name:"en0",ip:"192.168.40.55",bits:24}],blocked:[]}} export const connected=()=>true,restrict=()=>()=>true,selectedInterface=rows=>rows[0];'};
    return next(url,context);
  }});
  t.after(()=>hooks.deregister());
  const { Broker }=await import("../pilot/broker.mjs");
  const {controller}=await import("../desktop/service.mjs");
  let plans=0;
  t.mock.method(Broker.prototype,"lan",async action=>{
    if(action==="plan")plans++;
    throw Error("offline");
  });
  const settings=JSON.stringify({preferred:row,accessMode:"invite",managed:true,limitedIP:"192.168.40.56"});
  const legacy=join(dir,"mode.bin");
  await writeFile(legacy,settings);
  const instance=()=>controller({directory:dir,base:resolve("."),notify:()=>{},
    crypto:{isEncryptionAvailable:()=>true,encryptString:s=>Buffer.from(s),decryptString:b=>b.toString()}});
  const host=instance();
  t.after(()=>host.stop());
  const scan=await host.scan();
  assert.deepEqual(scan.preferred,row);
  assert.equal(scan.limitedIP,"192.168.40.56");
  assert.equal(scan.accessMode,"dynv6");
  assert.equal(scan.managed,false);
  assert.equal(scan.lanAccepted,false);
  for(const mode of [undefined,"original","invite","invalid"])
    await assert.rejects(host.start(row,"",false,mode,true),/專屬網址/);
  await assert.rejects(host.start(row,"",true,"dynv6",true),/專屬網址/);
  await assert.rejects(host.start(row,"",false,"dynv6",false),/同意/);
  assert.equal(plans,0);
  assert.deepEqual(await readdir(dir),["mode.bin"]);
  await assert.rejects(host.start(row,"",false,"dynv6",true),/專屬網址/);
  assert.equal(plans,1);
  assert.equal(host.running(),false);
  assert.throws(()=>host.connectionURL());
  assert.equal(await readFile(legacy,"utf8"),settings);
  const id=await readFile(join(dir,"host.bin"));
  const next=instance();
  t.after(()=>next.stop());
  assert.equal((await next.scan()).lanAccepted,true);
  await assert.rejects(next.start(row,"",false,"dynv6",false),/專屬網址/);
  assert.equal(plans,2);
  assert.deepEqual(await readFile(join(dir,"host.bin")),id);
  assert.equal((await readdir(dir)).some(n=>n.endsWith(".cer")||n.startsWith("tls-")),false);
});

test("舊登記教室驗證原主機，獨立取得專屬網址且不變更教室或 Google 帳號對應", async t => {
  const { Broker, random } = await import("../pilot/broker.mjs");
  const { controller } = await import("../desktop/service.mjs");
  const { classroomLogin, classroomConnection } = await import("../desktop/registration.mjs");
  const dir = await mkdtemp(join(tmpdir(), "registered-upgrade-"));
  t.after(() => rm(dir, {recursive:true, force:true}));
  const h = { id:"registered-demo", desktop:true, key:random(), school:"Demo", label:"Teacher" };
  const file = join(dir,"host.bin");
  await writeFile(file, JSON.stringify(h));
  const instance = () => controller({directory:dir,base:resolve("."),notify:()=>{},
    crypto:{isEncryptionAvailable:()=>true,encryptString:s=>Buffer.from(s),decryptString:b=>b.toString()}});
  let enabled = false;
  const plans = [];
  t.mock.method(Broker.prototype, "network", async function () {
    assert.equal(this.id,h.id);
    if (!enabled) throw Error("registration denied");
    return null;
  });
  t.mock.method(Broker.prototype, "lan", async function (action) {
    assert.equal(action,"plan");
    plans.push(this.id);
    throw Error("offline");
  });
  const first=instance();
  assert.equal((await first.scan()).local,false);
  await assert.rejects(first.start(row,"",false,"dynv6",false),/同意/);
  await assert.rejects(first.start(row,"",false,"dynv6",true),/registration denied/);
  assert.equal(plans.length,0);
  enabled=true;
  for (const c of [first, instance()]) {
    await assert.rejects(c.start(row,"",false,"dynv6",false),/專屬網址/);
    assert.equal(c.running(),false);
  }
  assert.equal(plans.length,2);
  assert.match(plans[0],/^local-[a-f0-9]{32}$/);
  assert.equal(plans[0],plans[1]);
  assert.equal(await readFile(file,"utf8"),JSON.stringify(h));
  const deviceKey=JSON.parse(await readFile(join(dir,"lan-device-"+h.id+".bin"),"utf8"));
  const device=await classroomConnection(h,{read:()=>deviceKey});
  const login=classroomLogin(h,device,origin);
  assert.equal(login.id,h.id);
  assert.equal(login.origin,origin);
  t.mock.method(Broker.prototype,"begin",async function(){return [this.id,this.origin]});
  assert.deepEqual(await login.begin({},"login"),[plans[0],origin]);
  enabled=false;
  await assert.rejects(login.begin({},"login"),/registration denied/);
  await assert.rejects(login.finish({},"id","box"),/registration denied/);
});
