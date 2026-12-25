
import {dedicatedInterfaces} from "../desktop/interfaces.mjs";
import {requireDedicated} from "../desktop/public-https.mjs";
import {boundAddressRequest} from "../pilot/broker.mjs";
import {createClassroom} from "../pilot/classroom.mjs";
import {EventEmitter} from "node:events";
import test from "node:test";
import assert from "node:assert/strict";
const pub="163.20.25.11", lan="10.20.0.11";
const nic=address=>[{address,family:"IPv4",internal:false,cidr:address+"/24"}];
test("NET-01 實體網卡同時列出公網和私有 IPv4，特殊位址與重複 IP 不得啟動",()=>{
  const rows={"真實IP":nic(pub),"虛擬IP":nic(lan),vEthernet:nic("10.1.1.1"),VM:nic("10.2.1.1")};
  const active=new Set(["真實IP","虛擬IP","vEthernet"]);
  const {rows:list}=dedicatedInterfaces(rows,active);
  assert.deepEqual(list.map(x=>[x.ip,x.publicAddress]),[[lan,false],[pub,true]]);
  for(const x of list)requireDedicated("dynv6",false,x,true);
  for(const ip of ["0.0.0.0","100.64.1.2","127.0.0.1","169.254.1.2","192.0.2.1","198.51.100.2","203.0.113.1","224.0.0.1","255.255.255.255"]){
    assert.throws(()=>requireDedicated("dynv6",false,{ip,publicAddress:true},true));
  }
  assert.equal(dedicatedInterfaces({...rows,other:nic(pub)},active).rows.length,1);
});
test("NET-01 A 紀錄的 HTTPS 請求綁定公網卡，拒絕轉址與來源不符",async()=>{
 const url="https://mypad-login-lab.pages.dev/v2/lan",options={body:new URLSearchParams({action:"address",value:pub})};
 const result=await boundAddressRequest(url,options,pub,(href,args,done)=>{
  assert.equal(args.localAddress,pub);assert.equal(args.family,4);assert.equal(args.agent,false);
  const request=new EventEmitter();request.end=()=>{
   const res=Object.assign(new EventEmitter(),{statusCode:302,setEncoding(){}});
   done(res);res.emit("end");
  };return request;
 });
 assert.equal(result.ok,false);
 assert.throws(()=>boundAddressRequest(url,options,"163.20.25.12"));
 assert.throws(()=>boundAddressRequest("https://invalid.example/",options,pub));
});
test("NET-04 公網主機可健康檢查，兩種來源沒有邀請時都不能直接進入教室",()=>{
 const host="mp-"+"b".repeat(24)+".mypad.dns.army",authority=host+":8943";
 const cls=createClassroom("https://"+authority,{localIP:pub,legacy:()=>false});
 for(const [remote,path,expect] of [[pub,"/health",true],[pub,"/",false],[lan,"/",false],[lan,"/health",false]]){
  let passed=false;const response=new Proxy({},{get:()=>()=>response});
  cls.middleware({headers:{host:authority},socket:{remoteAddress:remote,servername:host},method:"GET",originalUrl:path,path},response,()=>passed=true);
  assert.equal(passed,expect);
 }
});
