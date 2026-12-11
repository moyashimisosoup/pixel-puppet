"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),zlib=require("node:zlib"),fs=require("node:fs"),path=require("node:path");
const P=require("../src/png.js"),E=require("../src/core.js"),R=require("../src/runtime.js");
const sig=Buffer.from([137,80,78,71,13,10,26,10]);
function chunk(name,data){
 const n=Buffer.from(name),body=Buffer.concat([n,data]),out=Buffer.alloc(data.length+12);
 out.writeUInt32BE(data.length);body.copy(out,4);
 let c=0xffffffff;for(const v of body){c^=v;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}
 out.writeUInt32BE((c^0xffffffff)>>>0,out.length-4);return out;
}
function png(w,h,type,depth,rows,extra=[],tail=[]){
 const hdr=Buffer.alloc(13);hdr.writeUInt32BE(w);hdr.writeUInt32BE(h,4);hdr[8]=depth;hdr[9]=type;
 return Buffer.concat([sig,chunk("IHDR",hdr),...extra,chunk("IDAT",zlib.deflateSync(Buffer.from(rows))),...tail,chunk("IEND",Buffer.alloc(0))]);
}
const normal=png(2,2,6,8,[0,17,34,51,255,9,8,7,0,0,17,34,51,255,255,0,0,255]);
test("strict RGBA import preserves opaque samples and normalizes transparent RGB",async()=>{
 const d=await P.decode(normal);assert.deepEqual([...d.rgba],[17,34,51,255,9,8,7,0,17,34,51,255,255,0,0,255]);
 const p=await P.importPNG(normal);assert.deepEqual(p.palette,["#00000000","#112233ff","#ff0000ff"]);assert.deepEqual(p.rows,["10","12"]);
 assert.deepEqual([...R.create(p).snapshot().pixels],[1,0,1,2]);
});
test("packed indexed PNG and palette transparency",async()=>{
 const img=png(3,1,3,2,[0,0x18],[chunk("PLTE",Buffer.from([3,4,5,10,20,30,40,50,60])),chunk("tRNS",Buffer.from([0]))]);
 const p=await P.importPNG(img);assert.deepEqual(p.rows,["012"]);assert.deepEqual(p.palette,["#00000000","#0a141eff","#28323cff"]);
});
test("all five PNG filters reconstruct RGB samples",async()=>{
 const rows=[0,10,20,30,40,50,60,1,10,20,30,30,30,30,2,0,0,0,0,0,0,3,5,10,15,15,15,15,4,0,0,0,0,0,0];
 const d=await P.decode(png(2,5,2,8,rows));for(let y=0;y<5;y++)assert.deepEqual([...d.rgba.slice(y*8,y*8+8)],[10,20,30,255,40,50,60,255]);
});
test("strict PNG rejects excess colors, partial alpha, invalid CRC, bounds and animation",async()=>{
 const bad=Buffer.from(normal);bad[bad.length-1]^=1;
 await assert.rejects(P.importPNG(bad),/CRC/);
 await assert.rejects(P.importPNG(png(129,1,6,8,[0])),/dimensions/);
 await assert.rejects(P.importPNG(png(1,1,6,8,[0,1,2,3,128])),/semi-transparent/);
 await assert.rejects(P.importPNG(png(1,1,6,8,[0,1,2,3,255,9])),/size/);
 await assert.rejects(P.importPNG(png(1,1,6,8,[0,1,2,3,255],[chunk("acTL",Buffer.alloc(8))])),/animated/);
 const colors=Uint8Array.from({length:64},(_,i)=>i%4===3?255:i%4===0?i/4:0);
 assert.throws(()=>P.fromRGBA(16,1,colors),/15 opaque/);
 const empty=P.fromRGBA(1,1,new Uint8Array(4));assert.deepEqual(empty.rows,["0"]);E.compile(empty);
});
test("core + runtime gzip budget is at most 20 KiB",()=>{
 const source=["core.js","runtime.js"].map(n=>fs.readFileSync(path.resolve(__dirname,"../src",n),"utf8")).join("\n");
 const bytes=zlib.gzipSync(source).length;console.log("Core + Runtime gzip bytes: "+bytes);assert.ok(bytes<=20*1024);
});
