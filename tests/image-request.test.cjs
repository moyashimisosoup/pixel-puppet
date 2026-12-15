"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),B=require("../src/image-request.js"),E=require("../src/core.js");
const q=B.makeRequest({requestId:"test-12345",caller:"example-app",width:16,height:12,maxColors:2,kind:"spark",brief:"小さな星"});
test("E25 local preset and result roundtrip; exact bound request and image",async()=>{
 const p=await B.preset(q),r=await B.prepare(q,JSON.stringify(p)),a=await B.verifyResult(q,JSON.stringify(r));assert.equal(a.width,16);assert.equal(a.height,12);assert.ok(E.compile(a).original.some(Boolean));
 await assert.rejects(()=>B.verifyResult({...q,brief:"different"},JSON.stringify(r)),/match/);
 await assert.rejects(()=>B.verifyResult(q,JSON.stringify({...r,outputHash:"bad"})),/hash/);
 const tampered=JSON.parse(JSON.stringify(r));tampered.image.rows[0]="1".repeat(16);await assert.rejects(()=>B.verifyResult(q,JSON.stringify(tampered)),/hash/);
 assert.deepEqual(await B.preset(q),p);
});
test("E25 custom image rows and strict envelope validation",async()=>{
 const custom={...q,kind:"custom"};await assert.rejects(()=>B.preset(custom),/custom/);
 const image={palette:["#00000000","#112233ff"],rows:Array(12).fill("1".repeat(16))};
 const p=await B.proposal(custom,image);assert.match(await B.prompt(custom),new RegExp(p.requestHash));
 await B.verifyResult(custom,JSON.stringify(await B.prepare(custom,JSON.stringify(p))));
 await assert.rejects(()=>B.proposal(custom,{...image,rows:["x"]}),/rows/);
 await assert.rejects(()=>B.proposal(custom,{...image,rows:Array(12).fill("0".repeat(16))}),/empty/);
 await assert.rejects(()=>B.proposal(custom,{...image,palette:["#00000000","#112233ff","#123456ff","#abcdefFF"]}),/palette/);
 await assert.rejects(()=>B.prepare(custom,JSON.stringify({...p,callback:"https://example.invalid"})),/match/);
 assert.throws(()=>B.request(JSON.stringify({...q,width:129})),/invalid/);
 assert.throws(()=>B.request(JSON.stringify({...q,extra:"script"})),/invalid/);
 assert.throws(()=>B.request(" ".repeat(131073)),/size/);
});
