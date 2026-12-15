"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),A=require("../src/animation-request.js"),S=require("../src/animation-stamps.js"),E=require("../src/core.js"),L=require("../src/layers.js"),R=require("../src/rig.js");
const q=(motions,extra={})=>A.makeRequest({requestId:"anim-test-123",caller:"test-app",width:16,height:16,maxColors:4,brief:"synthetic",motions,...extra});
test("E27a all local animation presets produce nonstatic valid frames and preserve original",async()=>{
 for(const s of S.list()) {
  const request=q(s.motions.map(name=>({name,loop:!["sleep","wake","surprise","stretch","poke"].includes(name)})));
  const result=await S.create(request,s.id),p=await A.verifyResult(request,JSON.stringify(result)),c=E.compile(p);
  assert.deepEqual(Object.keys(c.clips),s.motions);
  for(const cl of Object.values(c.clips))assert.ok(cl.frames.some(f=>f.pixels.some((v,i)=>v!==cl.frames[0].pixels[i])));
  if(s.id==="practice-cat")assert.deepEqual(p.rows,L.compile(R.practice()).rows);
 }
});
test("E27a request binding, v2 import, output normalization and rejection",async()=>{
 const request=q([{name:"walk",loop:true}]);const p=R.recipe(R.practice(),"walk",{left:"paw-a",right:"paw-b"},"walk",true),sealed=await L.seal(p);
 const r=await A.prepare(request,sealed),a=await A.verifyResult(request,JSON.stringify(r));
 assert.deepEqual(Object.keys(a.clips),["walk"]);assert.deepEqual(E.compile(a).clips.walk,E.compile(L.compile(sealed)).clips.walk);
 await assert.rejects(()=>A.prepare(request,{...sealed,originalHash:"sha256:"+"0".repeat(64)}),/hash/);
 await assert.rejects(()=>A.verifyResult({...request,brief:"different"},JSON.stringify(r)),/match/);
 await assert.rejects(()=>A.verifyResult(request,JSON.stringify({...r,project:{...r.project,metadata:"extra"}})),/canonical/);
 await assert.rejects(()=>A.verifyResult(request,JSON.stringify({...r,outputHash:"bad"})),/hash/);
 await assert.rejects(()=>A.prepare(q([{name:"walk",loop:false}]),a),/loop/);
 await assert.rejects(()=>A.prepare(q([{name:"idle",loop:true}]),L.compile(R.practice())),/static/);
 assert.throws(()=>q([{name:"walk",loop:true},{name:"walk",loop:false}]),/duplicate/);
});
