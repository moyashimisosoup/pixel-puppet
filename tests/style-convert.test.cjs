"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),X=require("../src/pixelize.js"),S=require("../src/style-convert.js"),E=require("../src/core.js");
function raster(flip){const width=80,height=80,rgba=new Uint8Array(width*height*4);for(let y=8;y<72;y++)for(let x=10;x<62;x++){const i=(y*width+(flip?width-1-x:x))*4;rgba.set([x*3,y*3,90,255],i);}return {width,height,rgba};}
test("E30a paired style candidates have shared palette, fixed dimensions, preserved input and deterministic output",()=>{
 const a=raster(false),b=raster(true),before=a.rgba.slice(),out=S.compare([a,b]);
 assert.equal(out.length,8);for(const c of out){assert.ok(!c.error,c.error);const p=S.list().find(x=>x.id===c.id);assert.equal(c.assets.length,2);assert.deepEqual(c.assets[0].palette,c.assets[1].palette);assert.ok(c.assets[0].palette.length<=p.colors+1);for(const asset of c.assets){assert.equal(asset.width,p.size);assert.equal(asset.height,p.size);assert.ok(E.compile(asset).original.some(Boolean));}assert.ok(c.metrics.every(m=>m.opaque>0&&m.components>=1));}
 assert.deepEqual(a.rgba,before);assert.deepEqual(S.compare([a,b]),out);assert.deepEqual(X.convertGroup([a],32,32,8,{mode:"area"}),[X.convert(a,32,32,8,{mode:"area"})]);
 assert.throws(()=>S.candidate([a,b],"unknown"),/unknown/);assert.ok(S.compare([a,{...b,rgba:new Uint8Array(b.rgba.length)}]).every(c=>c.error));
});
test("E30a static WebP header preflight and quality diagnostics",()=>{
 const b=Buffer.alloc(26);b.write("RIFF");b.writeUInt32LE(18,4);b.write("WEBP",8);b.write("VP8L",12);b.writeUInt32LE(5,16);b[20]=47;b.writeUInt32LE(15|(31<<14),21);
 assert.deepEqual(S.inspectWebP(b),{width:16,height:32});const bad=Buffer.from(b);bad[20]=0;assert.throws(()=>S.inspectWebP(bad),/VP8L/);
 const oversized=Buffer.from(b);oversized.writeUInt32LE(2048,21);assert.throws(()=>S.inspectWebP(oversized),/dimensions/);
 const p={version:1,width:4,height:3,palette:["#00000000","#000000ff"],rows:["1100","0000","0001"],parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}};const m=S.audit(p);assert.equal(m.components,2);assert.equal(m.isolated,1);assert.equal(m.opaque,3);assert.deepEqual(m.bounds,[0,0,3,2]);
});

test("E30b detail sampling protects dark supported lines without changing alpha coverage",()=>{
 const rgba=new Uint8Array(64*64*4);for(let y=0;y<64;y++)for(let x=0;x<64;x++)rgba.set([x%4===0?48:125,x%4===0?48:125,x%4===0?48:125,255],(y*64+x)*4);
 const src={width:64,height:64,rgba},a=X.convert(src,16,16,4,{mode:"area"}),b=X.convert(src,16,16,4,{mode:"detail"});
 const color=p=>parseInt(p.palette[parseInt(p.rows[0][0],16)].slice(1,3),16);assert.ok(color(b)<color(a));assert.deepEqual(a.rows.map(r=>r.replace(/[^0]/g,"1")),b.rows.map(r=>r.replace(/[^0]/g,"1")));
});
test("E30b explicit boundary matte removal preserves source and enclosed details; mismatched corners refuse",()=>{
 const rgba=new Uint8Array(7*7*4);for(let i=0;i<49;i++)rgba.set([240,238,232,255],i*4);
 for(let y=2;y<=4;y++)for(let x=2;x<=4;x++)if(x!==3||y!==3)rgba.set([65,60,55,255],(y*7+x)*4);
 const src={width:7,height:7,rgba},before=rgba.slice(),r=S.removeMatte(src,12);assert.equal(r.removed,40);assert.equal(r.rgba[3],0);assert.equal(r.rgba[(3*7+3)*4+3],255);assert.deepEqual(rgba,before);
 const bad=rgba.slice();bad.set([0,0,0,255]);assert.throws(()=>S.removeMatte({...src,rgba:bad},12),/corner/);
 const flat=new Uint8Array(4*4*4).fill(255);assert.throws(()=>S.removeMatte({width:4,height:4,rgba:flat},12),/entire/);
});
