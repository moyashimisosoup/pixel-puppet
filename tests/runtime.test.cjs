"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const P=require("../src/runtime.js"),E=require("../src/core.js");
const make=()=>({version:1,width:3,height:2,palette:["#00000000","#112233ff"],rows:["010","000"],clips:{
 idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]},{ms:200,ops:[]}]},
 hop:{loop:false,returnToBase:true,frames:[{ms:50,ops:[{type:"move",part:"all",dx:0,dy:1}]},{ms:70,ops:[]}]}
}});
test("runtime clock, seek, pause, one-shot and successor",()=>{
 const p=P.create(make());p.play("idle").advance(100);assert.equal(p.snapshot().frame,1);
 p.advance(200);assert.equal(p.snapshot().frame,0);
 p.pause().advance(100);assert.equal(p.snapshot().elapsed,0);
 p.resume().seek(299).advance(1);assert.equal(p.snapshot().frame,0);
 p.play("hop",{next:"idle"}).advance(49);assert.equal(p.snapshot().frame,0);
 p.advance(1);assert.equal(p.snapshot().frame,1);
 p.advance(70);assert.equal(p.snapshot().clip,"idle");assert.equal(p.snapshot().elapsed,0);
 p.play("hop").advance(120);assert.equal(p.snapshot().state,"ended");assert.equal(p.snapshot().frame,1);
 p.stop();assert.equal(p.snapshot().clip,null);assert.deepEqual([...p.snapshot().pixels],[0,1,0,0,0,0]);
});
test("runtime refuses invalid calls and isolates original and snapshots",()=>{
 const source=make(),before=JSON.stringify(source),p=P.create(source);
 p.play("idle").advance(20).play("idle");assert.equal(p.snapshot().elapsed,20);
 p.play("idle",{restart:true});assert.equal(p.snapshot().elapsed,0);
 assert.throws(()=>p.play("missing"),/unknown/);
 assert.throws(()=>p.play("idle",{next:"hop"}),/loop/);
 assert.throws(()=>p.seek(-1),/seek/);
 assert.throws(()=>p.advance(Infinity),/elapsed/);
 assert.throws(()=>p.setPalette(["#00000000","#12345680"]),/palette/);
 const s=p.snapshot();s.pixels[1]=0;s.palette[1]="bad";
 p.setPalette(["#00000000","#ffeeccff"]);
 assert.equal(p.snapshot().pixels[1],1);assert.equal(JSON.stringify(source),before);
 p.destroy();p.destroy();assert.throws(()=>p.play("idle"),/destroyed/);
});
test("C08 runtime matches every compiled frame, including legacy 36",()=>{
 const fixture=require("../examples/c08.json"),compiled=E.compile(fixture),p=P.create(fixture);
 for(const [name,clip] of Object.entries(compiled.clips)){
   p.play(name,{restart:true,loop:false});let ms=0;
   for(const f of clip.frames){p.seek(ms);assert.deepEqual(p.snapshot().pixels,f.pixels);ms+=f.ms;}
 }
 p.destroy();
});

test("mounted runtime pauses on live reduced motion, never auto-resumes, and releases listeners",()=>{
 const original={matchMedia:globalThis.matchMedia,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};
 const listeners=new Set(),pending=new Set();let seq=0;
 const media={matches:false,addEventListener(type,fn){assert.equal(type,"change");listeners.add(fn);},removeEventListener(type,fn){assert.equal(type,"change");listeners.delete(fn);}};
 const change=matches=>{media.matches=matches;for(const fn of [...listeners])fn({matches});};
 const canvas=()=>({tagName:"CANVAS",ownerDocument:{},style:{},getContext(){return {createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},putImageData(){}};}});
 let p,q;
 try{
  globalThis.matchMedia=()=>media;
  globalThis.requestAnimationFrame=()=>{pending.add(++seq);return seq;};
  globalThis.cancelAnimationFrame=id=>pending.delete(id);
  p=P.create(make());q=P.create(make());
  p.mount(canvas()).play("hop");q.mount(canvas()).play("idle");
  assert.equal(listeners.size,2);assert.equal(pending.size,1);
  p.advance(20);change(true);
  assert.equal(p.snapshot().state,"paused");assert.equal(p.snapshot().elapsed,20);assert.equal(q.snapshot().state,"paused");assert.equal(pending.size,0);
  p.resume().advance(10);assert.equal(p.snapshot().elapsed,20);
  change(false);assert.equal(p.snapshot().state,"paused");assert.equal(pending.size,0);
  p.resume().advance(10);assert.equal(p.snapshot().elapsed,30);
  p.mount(canvas());assert.equal(listeners.size,2);
  q.destroy();assert.equal(listeners.size,1);
  p.destroy();assert.equal(listeners.size,0);assert.equal(pending.size,0);
 }finally{p?.destroy();q?.destroy();for(const [k,v] of Object.entries(original)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}}
});
