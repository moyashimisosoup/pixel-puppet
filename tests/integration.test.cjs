"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),crypto=require("node:crypto");
const L=require("../src/layers.js"),E=require("../src/core.js"),R=require("../src/runtime.js");
function source(){return {version:1,width:4,height:4,palette:["#00000000","#112233ff","#aabbccff"],rows:["0000","0110","0000","0000"],parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}};}
test("variant and blink template keep original and compile to old runtime",()=>{
 const p=L.cut(L.migrate(source()),"eye",[5,6],[1,1],"eyes");
 const q=L.setVariant(p,"eye","closed",[[1,1,2]]);assert.equal(p.layers[0].variants,undefined);
 const r=L.template(q,"eye","blink","blink");const c=E.compile(L.compile(r));assert.deepEqual(c.clips.blink.frames[1].pixels,Uint8Array.from([0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0]));assert.deepEqual(c.clips.blink.frames.at(-1).pixels,c.original);
 const player=R.create(L.compile(r));player.play("blink").seek(900);assert.equal(player.snapshot().pixels[5],2);
 assert.throws(()=>L.setVariant(p,"eye","base",[]),/variant/);assert.throws(()=>L.setVariant(p,"eye","bad",[[1,1,1],[1,1,2]]),/duplicate/);assert.throws(()=>L.template(p,"eye","blink","blink"),/closed/);
 const broken=structuredClone(r);broken.clips.blink.frames[1].poses.eye.variant="absent";assert.throws(()=>L.compile(broken),/unknown variant/);
});
test("bob and sway use absolute integer poses; bounds and locks remain guarded",()=>{
 const p=L.cut(L.migrate(source()),"eye",[5,6],[1,1]);
 for(const kind of ["bob","sway"]){const c=E.compile(L.compile(L.template(p,"eye",kind,kind)));assert.deepEqual(c.clips[kind].frames.at(-1).pixels,c.original);}
 const q=structuredClone(p);q.locked=[5];assert.throws(()=>L.template(q,"eye","bob","bob"),/protected/);
});
test("evaluation package is pinned, hashed and works outside source tree",()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"puppet-consumer-")),out=path.join(tmp,"package");
 try{const {build}=require("../tools/build-consumer.cjs"),m=build(out);assert.match(m.sourceCommit,/^[a-f0-9]{40}$/);assert.ok(m.runtimeGzipBytes<=20480);
 assert.ok(m.files.LICENSE,"the package carries the code license");
 for(const [name,v] of Object.entries(m.files)){const b=fs.readFileSync(path.join(out,name));assert.equal(b.length,v.bytes);assert.equal(crypto.createHash("sha256").update(b).digest("hex"),v.sha256);}
 const p=require(path.join(out,"runtime.js")).create(require(path.join(out,"spark.puppet.json")));p.play("bounce").seek(250);assert.equal(p.snapshot().frame,1);assert.throws(()=>build(out),/already exists/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
