import test from "node:test";
import assert from "node:assert/strict";
import {updateRecords} from "../src/lan-dns.mjs";
const label="mp-"+"c".repeat(24),zone="mypad.dns.army",pub="163.20.25.11";
const env={DYNV6_TOKEN:"fixture",DYNV6_ZONE:zone,MYPAD_ACME_TERMS:"accepted",MYPAD_LAN_HOSTS:JSON.stringify({teacher:label})};
const call=(value,source,send)=>updateRecords(env,{id:"teacher",local:true},new URLSearchParams({action:"address",name:label+"."+zone,value}),send,source);
test("NET-01 公網 A 只接受同一來源，私有 IPv4 仍可使用，拒絕特殊位址",async()=>{
 const writes=[];
 const send=async(url,{method,body})=>{
  if(method==="POST")writes.push(JSON.parse(body).data);
  return {ok:true,json:async()=>url.includes("by-name")?{id:1,name:zone}:[]};
 };
 for(const ip of [null,"10.0.0.2","163.20.25.12",pub+", 10.0.0.1"])assert.equal(await call(pub,ip,send),null);
 for(const ip of ["127.0.0.1","100.64.0.1","198.51.100.1","203.0.113.1","224.1.1.1","0.0.0.0","169.254.1.2","::1"])assert.equal(await call(ip,ip,send),null);
 assert.deepEqual(await call(pub,pub,send),{ok:true});
 assert.deepEqual(await call("10.20.0.11",null,send),{ok:true});
 assert.deepEqual(writes,[pub,"10.20.0.11"]);
});
