"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),E=require("../src/core.js"),L=require("../src/layers.js");
function fixture(){
 const p={version:1,width:5,height:5,palette:["#00000000","#334455ff","#ff8800ff"],rows:["00000","01020","00000","00000","00000"],parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}};
 let q=L.cut(L.migrate(p),"left",[6],[1,1]);q=L.cut(q,"right",[8],[3,1]);
 q.clips.a={loop:true,returnToBase:true,frames:[{ms:100,poses:{left:{dy:1}}},{ms:100,poses:{}}]};
 q.clips.b={loop:false,returnToBase:true,frames:[{ms:150,poses:{right:{dy:1}}},{ms:100,poses:{}}]};
 L.compile(q);return q;
}
test("parallel combines exact independent poses at union boundaries and preserves source",()=>{
 const p=fixture(),before=JSON.stringify(p),q=L.combine(p,"a","b","parallel","both"),c=E.compile(L.compile(q)),fs=c.clips.both.frames;
 assert.equal(JSON.stringify(p),before);assert.deepEqual(fs.map(f=>f.ms),[100,50,50,50]);assert.equal(c.clips.both.loop,false);assert.equal(fs[0].pixels[11],1);assert.equal(fs[0].pixels[13],2);assert.equal(fs[1].pixels[6],1);assert.equal(fs[1].pixels[13],2);assert.deepEqual(fs.at(-1).pixels,c.original);
});
test("short track holds terminal pose, sequence retains exact source frames",()=>{
 const p=fixture();p.clips.a.returnToBase=false;p.clips.a.frames[1].poses={left:{dy:1}};
 const q=L.combine(p,"a","b","parallel","both"),c=E.compile(L.compile(q));assert.equal(c.clips.both.frames.at(-1).pixels[11],1);assert.equal(q.clips.both.returnToBase,false);
 const s=L.combine(p,"a","b","sequence","serial"),d=E.compile(L.compile(s));assert.deepEqual(d.clips.serial.frames,[...d.clips.a.frames,...d.clips.b.frames]);assert.equal(s.clips.serial.returnToBase,true);
});
test("reject shared layers, patch, custom order, short boundaries and duplicate names without mutation",()=>{
 const p=fixture();assert.throws(()=>L.combine(p,"a","a","parallel","both"),/same layer/);assert.throws(()=>L.combine(p,"a","b","sequence","a"),/selection/);
 p.clips.b.frames[0].ms=105;assert.throws(()=>L.combine(p,"a","b","parallel","both"),/16 ms/);
 p.clips.b.frames[0].ms=150;p.clips.b.frames[0].patch=[[0,0,1]];assert.throws(()=>L.combine(p,"a","b","sequence","both"),/pure poses/);
 delete p.clips.b.frames[0].patch;p.clips.b.frames[0].order=["right","left"];assert.throws(()=>L.combine(p,"a","b","sequence","both"),/pure poses/);assert.equal(Object.hasOwn(p.clips,"both"),false);
});
