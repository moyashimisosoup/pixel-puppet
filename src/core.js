/* Copyright (c) 2026 moyashimisosoup. MIT License: keep the LICENSE file with this code. */
/* Pixel Puppet: experimental dependency-free indexed raster engine. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.PixelPuppet=api;})(globalThis,function(){
"use strict";
const fail=m=>{throw new Error(m);};
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const id=s=>typeof s==="string"&&/^[a-z][a-z0-9_-]{0,39}$/.test(s)&&!["constructor","prototype","__proto__"].includes(s);
function index(x,y,w,h){if(!int(x,0,w-1)||!int(y,0,h-1))fail("coordinate out of bounds");return y*w+x;}
function compile(p){
 if(!p||p.version!==1||!int(p.width,1,128)||!int(p.height,1,128))fail("unsupported dimensions or schema");
 const w=p.width,h=p.height,n=w*h;
 if(!Array.isArray(p.palette)||p.palette.length<2||p.palette.length>16||p.palette[0]!=="#00000000"||!p.palette.slice(1).every(c=>typeof c==="string"&&/^#[0-9a-fA-F]{6}ff$/i.test(c)))fail("palette: transparent index zero and opaque RGBA colors");
 if(!Array.isArray(p.rows)||p.rows.length!==h||p.rows.some(r=>typeof r!=="string"||r.length!==w||!/^[0-9a-f]+$/i.test(r)))fail("invalid original rows");
 const original=Uint8Array.from(p.rows.join(""),c=>parseInt(c,16));
 if(original.some(v=>v>=p.palette.length))fail("unknown color");
 const parts=Object.create(null);
 for(const [name,cells] of Object.entries(p.parts||{})){
  if(!id(name)||!Array.isArray(cells)||cells.length===0||cells.length>n||cells.some(q=>!int(q,0,n-1)||original[q]===0)||new Set(cells).size!==cells.length)fail("invalid part "+name);
  parts[name]=cells.slice();
 }
 const locked=p.locked||[];
 if(!Array.isArray(locked)||locked.length>n||locked.some(q=>!int(q,0,n-1))||new Set(locked).size!==locked.length)fail("invalid locked pixels");
 const names=Object.keys(p.clips||{});
 if(!names.length||names.length>32||names.some(name=>!id(name)))fail("invalid clips");
 const clips=Object.create(null);
 function apply(ops){
  if(!Array.isArray(ops)||ops.length>128)fail("invalid operations");
  let out=original.slice();
  for(const op of ops){
   if(!op||typeof op!=="object")fail("invalid operation");
   if(op.type==="patch"){
    if(!Array.isArray(op.pixels)||op.pixels.length>n)fail("invalid patch");
    const seen=new Set();
    for(const q of op.pixels){if(!Array.isArray(q)||q.length!==3||!int(q[2],0,p.palette.length-1))fail("invalid patch pixel");const i=index(q[0],q[1],w,h);if(seen.has(i))fail("duplicate patch coordinate");seen.add(i);out[i]=q[2];}
   }else if(op.type==="move"){
    const mask=op.part==="all"?Array.from(out.keys()).filter(i=>out[i]!==0):parts[op.part];
    if(!mask||!int(op.dx,-w,w)||!int(op.dy,-h,h))fail("invalid move");
    const moving=mask.map(i=>[i,out[i]]).filter(q=>q[1]!==0);
    const next=out.slice();for(const [i] of moving)next[i]=0;
    for(const [i,color] of moving){
     const j=index(i%w+op.dx,Math.floor(i/w)+op.dy,w,h);
     if(next[j]!==0)fail("move collision");
     next[j]=color;
    }
    out=next;
   }else fail("unknown operation");
  }
  for(const i of locked)if(out[i]!==original[i])fail("protected pixel changed");
  return out;
 }
 let count=0;
 for(const name of names){
  const c=p.clips[name];
  if(!c||typeof c.loop!=="boolean"||typeof c.returnToBase!=="boolean"||!Array.isArray(c.frames)||!c.frames.length||c.frames.length>256)fail("invalid clip "+name);
  count+=c.frames.length;if(count>512||count*n>8388608)fail("project too large");
  const frames=c.frames.map(f=>{if(!f||!int(f.ms,16,10000))fail("invalid frame duration");return {ms:f.ms,pixels:apply(f.ops)};});
  if(c.returnToBase&&frames.at(-1).pixels.some((v,i)=>v!==original[i]))fail("final frame differs from original");
  clips[name]={loop:c.loop,frames};
 }
 return {width:w,height:h,palette:p.palette.slice(),original,clips};
}
function sample(clip,ms){
 if(!Number.isFinite(ms))fail("invalid time");
 const frames=clip.frames,total=frames.reduce((n,f)=>n+f.ms,0);
 let t=Math.max(0,ms);if(clip.loop)t%=total;else if(t>=total)return frames.length-1;
 for(let i=0;i<frames.length;i++){if(t<frames[i].ms)return i;t-=frames[i].ms;}return frames.length-1;
}
function atlas(compiled,columns=6){
 if(!int(columns,1,32))fail("invalid atlas columns");
 const {width:w,height:h,clips}=compiled;
 const count=Object.values(clips).reduce((n,c)=>n+c.frames.length,0),aw=w*Math.min(columns,count),ah=h*Math.ceil(count/columns);
 if(aw*ah>8388608)fail("atlas too large");
 const pixels=new Uint8Array(aw*ah),frames=[],tags=[];let i=0;
 for(const [name,c] of Object.entries(clips)){
  const from=i;
  for(const f of c.frames){
   const x=(i%columns)*w,y=Math.floor(i/columns)*h;
   for(let k=0;k<h;k++)pixels.set(f.pixels.subarray(k*w,(k+1)*w),(y+k)*aw+x);
   frames.push({filename:name+"-"+String(i-from).padStart(3,"0"),frame:{x,y,w,h},rotated:false,trimmed:false,spriteSourceSize:{x:0,y:0,w,h},sourceSize:{w,h},duration:f.ms});i++;
  }
  tags.push({name,from,to:i-1,direction:"forward",loop:c.loop});
 }
 return {width:aw,height:ah,pixels,metadata:{frames,meta:{image:"sprites.png",size:{w:aw,h:ah},scale:"1",frameTags:tags}}};
}
function diff(base,next,w){if(base.length!==next.length||!int(w,1,128)||base.length%w)fail("size mismatch");const pixels=[];for(let i=0;i<base.length;i++)if(base[i]!==next[i])pixels.push([i%w,Math.floor(i/w),next[i]]);return {type:"patch",pixels};}
return {compile,sample,atlas,diff};
});
