"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),E=require("../src/core.js"),L=require("../src/layers.js"),R=require("../src/runtime.js");
const source=()=>({version:1,width:5,height:4,palette:["#00000000","#112233ff","#aa8844ff"],rows:["00000","01200","01100","00000"],parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}});
test("v1 C08 migration preserves every frame, duration, loop and original",async()=>{
 const old=require("../examples/c08.json"),before=JSON.stringify(old),p=await L.seal(L.migrate(old,"c08")),v1=L.compile(p),a=E.compile(old),b=E.compile(v1);
 assert.deepEqual(a,b);assert.equal(JSON.stringify(old),before);
 assert.equal(p.originalHash,await L.hash(p));const player=R.create(v1);player.play("hop").seek(0);assert.deepEqual(player.snapshot().pixels,a.clips.hop.frames[0].pixels);
 const changed={...p,originalHash:"sha256:"+"0".repeat(64)};await assert.rejects(L.seal(changed),/hash mismatch/);
});
test("cut, explicit underlay, absolute move, hide and rest identity",()=>{
 const p=L.migrate(source()),q=L.cut(p,"ear",[7],[2,1],"ear");
 assert.equal(q.baseRows[1],"01000");assert.equal(p.layers.length,0);
 const r=L.underlay(q,2,1,1);
 r.clips.wave={loop:false,returnToBase:true,frames:[{ms:80,poses:{ear:{dx:-1,dy:1}}},{ms:80,poses:{ear:{visible:false}}},{ms:100,poses:{}}]};
 const c=E.compile(L.compile(r));assert.equal(c.original[7],2);assert.equal(c.clips.wave.frames[0].pixels[11],2);assert.equal(c.clips.wave.frames[0].pixels[7],1);assert.equal(c.clips.wave.frames[1].pixels[7],1);assert.deepEqual(c.clips.wave.frames[2].pixels,c.original);
});
test("integer anchor flip and explicit order; frames are independent",()=>{
 let p=L.cut(L.migrate(source()),"ear",[7],[1,1]);p=L.cut(p,"body",[11,12],[1,2]);
 p.clips.move={loop:false,returnToBase:false,frames:[{ms:100,poses:{ear:{flipX:true}}},{ms:100,poses:{ear:{dx:0,dy:1}},order:["body","ear"]},{ms:100,poses:{ear:{dx:0,dy:1}},order:["ear","body"]},{ms:100,poses:{}}]};
 const f=E.compile(L.compile(p)).clips.move.frames;assert.equal(f[0].pixels[5],2);assert.equal(f[1].pixels[12],2);assert.equal(f[2].pixels[12],1);assert.equal(f[3].pixels[7],2);
});
test("reject overlapping cut, wrong rest, invalid poses, clipping, protected pixels and wrong terminal frame",()=>{
 const p=L.cut(L.migrate(source()),"ear",[7],[2,1]);
 assert.throws(()=>L.cut(p,"again",[7],[2,1]),/unassigned/);
 assert.throws(()=>L.underlay(p,0,0,1),/rest composition/);
 const pose=t=>{const q=structuredClone(p);q.clips.idle={loop:false,returnToBase:false,frames:[{ms:100,poses:t}]};return q;};
 assert.throws(()=>L.compile(pose({ear:{dx:0.5}})),/invalid pose/);
 assert.throws(()=>L.compile(pose({ear:{dx:5}})),/bounds/);
 assert.throws(()=>L.compile(pose({bad:{}})),/unknown pose/);
 const q=pose({ear:{visible:false}});q.locked=[7];assert.throws(()=>L.compile(q),/protected/);q.locked=[];q.clips.idle.returnToBase=true;assert.throws(()=>L.compile(q),/final frame/);
});
