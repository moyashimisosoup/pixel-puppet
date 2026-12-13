"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),E=require("../src/core.js"),L=require("../src/layers.js"),P=require("../src/proposal.js");
async function fixture(){
 const v={version:1,width:5,height:5,palette:["#00000000","#334455ff"],rows:["00000","01000","00000","00000","00000"],parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}};
 const p=L.cut(L.migrate(v,"test"),"ear",[6],[1,1]),c=await P.context(p),q=c.example;
 q.requestId="unique_test_001";q.payload.name="hop";q.payload.clip.frames=[{ms:80,poses:{ear:{dy:-1}}},{ms:120,poses:{}}];return {p,q,c};
}
test("context is minimized; prepare is isolated; exact frame pixels and explicit receipt",async()=>{
 const {p,q,c}=await fixture(),old=JSON.stringify(p),api=P.create(),raw=JSON.stringify(q);
 assert.deepEqual(c.layers[0].bounds,[1,1,1,1]);assert.equal(Object.hasOwn(c,"rows"),false);assert.equal(Object.hasOwn(c.layers[0],"pixels"),false);
 const v=await api.prepare(p,raw);assert.equal(JSON.stringify(p),old);assert.equal(v.totalMs,200);assert.deepEqual(v.frames.map(f=>f.changed),[2,0]);assert.equal(v.frames[0].pixels[1],1);v.frames[0].pixels[1]=0;
 let accepted;const receipt=api.accept(p,raw,a=>{accepted=a;return true;});assert.equal(receipt.persistence,"not-saved");assert.equal(receipt.outputHash,v.outputHash);assert.equal(accepted.revision,p.revision+1);assert.equal(JSON.stringify(p),old);
 assert.equal(E.compile(L.compile(accepted)).clips.hop.frames[0].pixels[1],1);assert.deepEqual(accepted.clips.idle,p.clips.idle);assert.equal(accepted.originalHash,await L.hash(p));
 await assert.rejects(api.prepare(p,raw),/already accepted/);
});
test("rejects unrecognized fields, malformed or oversized input, arbitrary actions and domain violations",async()=>{
 const {p,q}=await fixture();const api=P.create();
 await assert.rejects(api.prepare(p,"{"));await assert.rejects(api.prepare(p," ".repeat(262145)),/size/);
 for(const change of [v=>v.intent="delete",v=>v.extra=true,v=>v.payload.clip.frames[0].patch=[],v=>v.payload.clip.frames[0].poses.ear.dx=0.5,v=>v.payload.clip.frames[0].poses.ear.variant=null,v=>v.payload.clip.frames[0].poses.ear.dy=-5,v=>v.payload.clip.frames[0].poses.ghost={},v=>v.payload.clip.frames[1].poses.ear={dy:-1},v=>v.payload.name="idle"]){
  const v=JSON.parse(JSON.stringify(q));change(v);await assert.rejects(api.prepare(p,JSON.stringify(v)));
 }
 const fixed=JSON.parse(JSON.stringify(p));fixed.locked=[6];const v=JSON.parse(JSON.stringify(q));v.source=(await P.context(fixed)).source;await assert.rejects(api.prepare(fixed,JSON.stringify(v)),/protected/);
});
test("source content fingerprint, input changes, cancel, expiry and failed commit block adoption",async()=>{
 const {p,q}=await fixture(),raw=JSON.stringify(q);let t=10;const api=P.create(()=>t);let writes=0;const apply=()=>{writes++;return true;};
 const other=JSON.parse(JSON.stringify(p));other.clips.idle.frames[0].ms=101;
 await assert.rejects(api.prepare(other,raw),/stale/);
 await api.prepare(p,raw);assert.throws(()=>api.accept(other,raw,apply),/changed/);
 await api.prepare(p,raw);assert.throws(()=>api.accept(p,raw+" ",apply),/changed/);
 await api.prepare(p,raw);api.cancel();assert.throws(()=>api.accept(p,raw,apply),/no prepared/);
 await api.prepare(p,raw);t+=600000;assert.throws(()=>api.accept(p,raw,apply),/expired/);
 await api.prepare(p,raw);assert.throws(()=>api.accept(p,raw,()=>false),/failed/);assert.equal(writes,0);
 api.accept(p,raw,apply);assert.equal(writes,1);
});
test("new prepare supersedes pending async verification and duplicate IDs cannot replay after undo",async()=>{
 const {p,q}=await fixture(),raw=JSON.stringify(q),api=P.create();
 const first=api.prepare(p,raw);api.cancel();await assert.rejects(first,/superseded/);
 await api.prepare(p,raw);api.accept(p,raw,()=>true);
 const other=JSON.parse(JSON.stringify(q));other.payload.name="hop2";await assert.rejects(api.prepare(p,JSON.stringify(other)),/already accepted/);
});
