"use strict";
// Dependency-free CLI. Only explicit local paths; new outputs, never overwrite.
const fs=require("node:fs"),zlib=require("node:zlib");
const E=require("../src/core.js"),L=require("../src/layers.js"),D=require("../src/draft.js"),P=require("../src/png.js");
function read(file){if(fs.statSync(file).size>4*1024*1024)throw Error("input too large");return JSON.parse(fs.readFileSync(file,"utf8"));}
function write(file,data){fs.writeFileSync(file,data,{flag:"wx"});}
function json(file,p){const data=JSON.stringify(p,null,2)+"\n";if(Buffer.byteLength(data)>4*1024*1024)throw Error("JSON output too large");write(file,data);}
async function portable(p){if(p?.version===2)return L.compile(await L.seal(p));E.compile(p);return p;}
function create(spec){
 if(!spec||!Number.isInteger(spec.width)||!Number.isInteger(spec.height)||!Array.isArray(spec.ops)||spec.ops.length>4096)throw Error("invalid authoring spec");
 const d=D.create(spec.width,spec.height);
 if(spec.palette!==undefined){
  // Use exact palette, not default draft colors. Starting with a validated empty asset.
  d.fork({version:1,width:spec.width,height:spec.height,palette:spec.palette,rows:Array(spec.height).fill("0".repeat(spec.width)),clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}});
 }
 for(const o of spec.ops){
  if(!o||typeof o!=="object"||!Array.isArray(o.args))throw Error("invalid draw operation");
  const sizes={paint:3,line:5,rect:5,fill:3,flip:1};if(!Object.hasOwn(sizes,o.type)||o.args.length!==sizes[o.type])throw Error("unknown draw operation");
  d[o.type](...o.args);
 }
 return d.asset();
}
function encodePNG(pixels,w,h,palette){
 const raw=Buffer.alloc(h*(1+w*4));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const color=Buffer.from(palette[pixels[y*w+x]].slice(1),"hex");color.copy(raw,y*(1+w*4)+1+x*4);}
 const hdr=Buffer.alloc(13);hdr.writeUInt32BE(w);hdr.writeUInt32BE(h,4);hdr[8]=8;hdr[9]=6;
 function chunk(name,b){const body=Buffer.concat([Buffer.from(name),b]),out=Buffer.alloc(b.length+12);out.writeUInt32BE(b.length);body.copy(out,4);let c=0xffffffff;for(const v of body){c^=v;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}out.writeUInt32BE((c^0xffffffff)>>>0,out.length-4);return out;}
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",hdr),chunk("IDAT",zlib.deflateSync(raw)),chunk("IEND",Buffer.alloc(0))]);
}
async function main(args){
 const [cmd,...a]=args;
 if(cmd==="create"&&a.length===2){json(a[1],create(read(a[0])));return;}
 if(cmd==="import"&&a.length===2){if(fs.statSync(a[0]).size>2*1024*1024)throw Error("PNG too large");json(a[1],await P.importPNG(fs.readFileSync(a[0])));return;}
 if(cmd==="migrate"&&a.length===3){json(a[2],await L.seal(L.migrate(read(a[0]),a[1])));return;}
 if(cmd==="compile"&&a.length===2){json(a[1],await portable(read(a[0])));return;}
 if(cmd==="template"&&a.length===5){const p=await L.seal(read(a[0]));json(a[4],await L.seal(L.template(p,a[1],a[2],a[3])));return;}
 if(cmd==="validate"&&a.length===1){const p=await portable(read(a[0]));console.log(JSON.stringify({valid:true,width:p.width,height:p.height}));return;}
 if(cmd==="inspect"&&a.length===1){const p=read(a[0]),c=E.compile(await portable(p));console.log(JSON.stringify({version:p.version,width:c.width,height:c.height,palette:c.palette,opaque:c.original.filter(Boolean).length,hash:await L.hash(p),layers:p.layers?.map(l=>({id:l.id,role:l.role,anchor:l.anchor,variants:Object.keys(l.variants||{})}))||[],clips:Object.fromEntries(Object.entries(c.clips).map(([k,v])=>[k,{loop:v.loop,frames:v.frames.length,ms:v.frames.reduce((n,f)=>n+f.ms,0)}]))},null,2));return;}
 if(cmd==="render"&&(a.length===2||a.length===4)){const c=E.compile(await portable(read(a[0])));let pixels=c.original;if(a.length===4){const clip=c.clips[a[2]],i=Number(a[3]);if(!clip||!Number.isInteger(i)||i<0||i>=clip.frames.length)throw Error("invalid frame");pixels=clip.frames[i].pixels;}write(a[1],encodePNG(pixels,c.width,c.height,c.palette));return;}
 if(cmd==="diff"&&a.length===3){const x=E.compile(await portable(read(a[0]))),y=E.compile(await portable(read(a[1])));if(x.width!==y.width||x.height!==y.height||JSON.stringify(x.palette)!==JSON.stringify(y.palette))throw Error("same dimensions and palette required");json(a[2],E.diff(x.original,y.original,x.width));return;}
 throw Error("usage: create SPEC OUT | import PNG OUT | migrate V1 ID OUT | compile ASSET OUT | template V2 LAYER KIND NAME OUT | validate ASSET | inspect ASSET | render ASSET PNG [CLIP FRAME] | diff A B OUT");
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={create,encodePNG,main};
