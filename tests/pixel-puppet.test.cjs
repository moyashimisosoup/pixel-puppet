"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const E=require("../src/core.js"),fixture=require("../tools/build-fixture.cjs"),legacy=require("./fixtures/legacy-c08.cjs");
const make=()=>({version:1,width:4,height:3,palette:["#00000000","#141414ff","#ffffffff"],rows:["0000","0110","0000"],parts:{left:[5]},locked:[],clips:{idle:{loop:false,returnToBase:true,frames:[{ms:100,ops:[]}]}}});
test("C08 portable project: committed fixture reproduces all 36 approved frames",()=>{
 const p=fixture(),saved=JSON.parse(fs.readFileSync(path.join(__dirname,"../examples/c08.json"),"utf8"));assert.deepEqual(p,saved);
 const c=E.compile(p),old=legacy();
 for(const name of old.poses)for(let i=0;i<6;i++)assert.deepEqual(c.clips[name].frames[i].pixels,old.frame(name,i));
 assert.deepEqual(c.original,old.frame("idle",0));
});
test("generic part movement is integer and preserves input",()=>{
 const p=make();p.clips.move={loop:false,returnToBase:true,frames:[{ms:100,ops:[{type:"move",part:"left",dx:0,dy:-1}]},{ms:120,ops:[]}]};
 const before=JSON.stringify(p),c=E.compile(p);
 assert.deepEqual(Array.from(c.clips.move.frames[0].pixels),[0,1,0,0,0,0,1,0,0,0,0,0]);
 assert.equal(JSON.stringify(p),before);assert.deepEqual(c.clips.move.frames[1].pixels,c.original);
});
test("clip guards reject collisions, clipping, invalid palette, protected pixels, and invalid terminal pose",()=>{
 const op=(p,ops)=>{p.clips.idle.frames[0].ops=ops;return p};
 assert.throws(()=>E.compile(op(make(),[{type:"move",part:"left",dx:1,dy:0}])),/collision/);
 assert.throws(()=>E.compile(op(make(),[{type:"move",part:"all",dx:4,dy:0}])),/bounds/);
 assert.throws(()=>E.compile(op(make(),[{type:"patch",pixels:[[1,1,9]]}])),/patch/);
 const p=make();p.locked=[5];assert.throws(()=>E.compile(op(p,[{type:"patch",pixels:[[1,1,0]]}])),/protected/);
 assert.throws(()=>E.compile(op(make(),[{type:"patch",pixels:[[1,1,0]]}])),/final frame/);
 assert.throws(()=>E.compile(op(make(),[{type:"patch",pixels:[[1,1,0],[1,1,2]]}])),/duplicate/);
});
test("timing respects durations, looping and terminal frame; atlas metadata addresses every frame",()=>{
 const p=make();p.clips.idle.frames.push({ms:200,ops:[]});
 const c=E.compile(p),clip=c.clips.idle;
 assert.equal(E.sample(clip,99),0);assert.equal(E.sample(clip,100),1);assert.equal(E.sample(clip,300),1);
 p.clips.idle.loop=true;assert.equal(E.sample(E.compile(p).clips.idle,300),0);
 const a=E.atlas(E.compile(fixture()));
 assert.equal(a.metadata.frames.length,42);assert.equal(a.metadata.meta.frameTags.length,7);
 for(const f of a.metadata.frames)assert.ok(f.frame.x+f.frame.w<=a.width&&f.frame.y+f.frame.h<=a.height);
 assert.deepEqual(a,E.atlas(E.compile(fixture())));
});
