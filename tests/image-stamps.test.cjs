"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),S=require("../src/image-stamps.js"),B=require("../src/image-request.js");
test("E26c original icon stamps are distinct and fit requested dimensions and colors",async()=>{
 const seen=new Set();
 assert.equal(S.list().length,9);
 for(const {id} of S.list()){
  const q=B.makeRequest({requestId:"stamp-"+id,caller:"test-app",width:24,height:16,maxColors:3,kind:"custom",brief:id});
  const image=S.create(id,q.width,q.height,q.maxColors);
  const result=await B.prepare(q,JSON.stringify(await B.proposal(q,image)));
  const asset=await B.verifyResult(q,JSON.stringify(result));assert.equal(asset.width,24);assert.equal(asset.height,16);assert.ok(asset.palette.length<=4);assert.ok(asset.rows.some(r=>r.includes("0")));
  assert.ok(!seen.has(result.outputHash));seen.add(result.outputHash);
  const mono=S.create(id,16,16,1);assert.equal(mono.palette.length,2);assert.ok(mono.rows.some(r=>r.includes("1")));
 }
 assert.throws(()=>S.create("constructor",16,16,2),/unknown/);
});
