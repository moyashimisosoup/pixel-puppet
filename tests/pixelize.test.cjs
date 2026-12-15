"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),P=require("../src/pixelize.js"),B=require("../src/image-request.js");
function source(w,h,fn){return {width:w,height:h,rgba:Uint8Array.from(Array.from({length:w*h},(_,i)=>fn(i%w,Math.floor(i/w))).flat())};}
test("E26 exact small palette, contain and alpha threshold",()=>{
 const s=source(4,2,(x,y)=>x===0?[5,6,7,0]:x===1?[20,30,40,127]:[255,0,0,255]);
 const v=P.convert(s,4,4,3);assert.deepEqual(v.palette,["#00000000","#ff0000ff"]);assert.deepEqual(v.rows,["0000","0011","0011","0000"]);
 assert.equal(P.convert(s,4,4,3,{threshold:1}).palette.length,3);
 assert.throws(()=>P.convert(source(1,1,()=>[1,2,3,0]),4,4,3),/empty/);
});
test("E26 area alpha-weighted average and deterministic bounded reduction",async()=>{
 const s=source(2,2,(x,y)=>x?[0,0,255,0]:[255,0,0,255]);
 assert.deepEqual(P.convert(s,1,1,1,{mode:"area",threshold:127}),{palette:["#00000000","#ff0000ff"],rows:["1"]});
 const g=source(64,64,(x,y)=>[x*4,y*4,(x+y)*2,255]),a=P.convert(g,24,24,5,{mode:"area"});
 assert.deepEqual(a,P.convert(g,24,24,5,{mode:"area"}));assert.equal(a.palette.length,6);
 const q=B.makeRequest({requestId:"test-12345",caller:"test-app",width:24,height:24,maxColors:5,kind:"custom",brief:"gradient"});
 await B.verifyResult(q,JSON.stringify(await B.prepare(q,JSON.stringify(await B.proposal(q,a)))));
});
test("E26 malformed and oversized PNG header refusal",()=>{
 assert.throws(()=>P.inspect(new Uint8Array(45)),/PNG/);
 const b=new Uint8Array(45),v=new DataView(b.buffer);b.set([137,80,78,71,13,10,26,10]);v.setUint32(8,13);b.set([73,72,68,82],12);v.setUint32(16,2049);v.setUint32(20,1);
 assert.throws(()=>P.inspect(b),/2048/);
});
