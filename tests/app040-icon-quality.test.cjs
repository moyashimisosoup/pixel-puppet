"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto"),I=require("../src/image-request.js"),E=require("../src/core.js"),bundle=require("../evaluation/app040-icon-quality/v2.json");
test("APP-040 shared v2 matches original artifact pixel content and all requests compile",async()=>{
 assert.equal(bundle.assets.length,60);
 assert.equal(crypto.createHash("sha256").update(JSON.stringify(bundle.assets)).digest("hex"),bundle.originalRowsSha256);
 assert.equal(new Set(bundle.assets.map(a=>a[0])).size,60);
 for(const [id,label,n,image] of bundle.assets){
  const q=I.makeRequest({requestId:"wwc-"+id+"-v1",caller:"weather-wellness-checker",width:n,height:n,maxColors:9,kind:"custom",brief:label+"。Quiet notebookの紙色・青灰・珊瑚色。透過背景、整数画素、既存素材を変更しない。"});
  const p=await I.proposal(q,image),r=await I.prepare(q,JSON.stringify(p)),a=await I.verifyResult(q,JSON.stringify(r)),c=E.compile(a);
  assert.deepEqual(a.rows,image.rows);assert.equal(c.width,n);assert.equal(c.height,n);
 }
});

test("APP-040 v3 revised samples match actual result rows and retain v2 IDs",async()=>{
 const v3=require("../evaluation/app040-icon-quality/v3.json");
 assert.equal(v3.assets.length,27);
 assert.equal(crypto.createHash("sha256").update(JSON.stringify(v3.assets)).digest("hex"),v3.originalRowsSha256);
 const prev=new Map(bundle.assets.map(a=>[a[0],a]));
 for(const [id,label,n,image] of v3.assets){
  const old=prev.get(id.replace(/-v3$/,""));assert.ok(old&&old[2]===n);assert.notDeepEqual(image,old[3]);
  const q=I.makeRequest({requestId:"wwc-"+id+"-v1",caller:"weather-wellness-checker",width:n,height:n,maxColors:9,kind:"custom",brief:label+"。Quiet notebookの紙色・青灰・珊瑚色。透過背景、整数画素、既存素材を変更しない。"});
  const p=await I.proposal(q,image),r=await I.prepare(q,JSON.stringify(p)),a=await I.verifyResult(q,JSON.stringify(r)),c=E.compile(a);
  assert.deepEqual(a.rows,image.rows);assert.equal(c.width,n);assert.equal(c.height,n);
 }
});
