"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),D=require("../src/draft.js"),P=require("../src/checkpoint.js");
test("drawing workspace restores current, undo/redo, dimensions and palette without aliasing",()=>{
 const a=D.create(4,3);a.paint(0,0,1);a.reset(8,6);a.addColor("#123456ff");a.paint(7,5,5);a.undo();
 const data=JSON.parse(JSON.stringify(a.workspace())),b=D.create();b.restoreWorkspace(data);
 assert.deepEqual(b.workspace(),a.workspace());data.current.rows[0]="bad";assert.deepEqual(b.workspace(),a.workspace());
 b.redo();a.redo();assert.deepEqual(b.asset(),a.asset());b.undo();b.undo();b.undo();assert.equal(b.snapshot().width,4);assert.equal(b.snapshot().pixels[0],1);
});
test("invalid history rejected atomically; stroke and count limits enforced",()=>{
 const a=D.create(4,4);a.paint(1,1,1);const old=a.workspace();
 for(const mutate of [v=>v.undo[0].rows=["bad"],v=>v.current.palette[0]="#ffffff00",v=>v.redo=Array(65).fill(v.current),v=>v.current.extra=1]){
  const v=JSON.parse(JSON.stringify(old));mutate(v);assert.throws(()=>a.restoreWorkspace(v));assert.deepEqual(a.workspace(),old);
 }
 a.begin();assert.throws(()=>a.workspace(),/stroke/);assert.throws(()=>a.restoreWorkspace(old),/stroke/);a.cancel();assert.deepEqual(a.workspace(),old);
});
test("drawing-work checkpoint is independent of static and motion slots",()=>{
 const m=new Map(),s={setItem:(k,v)=>m.set(k,v),getItem:k=>m.get(k)??null,removeItem:k=>m.delete(k)},a=D.create();
 P.store(s,"drawing",a.asset());P.store(s,"drawing-work",a.workspace());P.store(s,"motion",{test:true});
 P.clear(s,"drawing-work");assert.equal(P.read(s,"drawing-work"),null);assert.deepEqual(P.read(s,"drawing"),a.asset());assert.deepEqual(P.read(s,"motion"),{test:true});
});
