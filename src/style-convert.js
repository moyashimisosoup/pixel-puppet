/* E30a evaluation: original-preserving, paired-pose style candidates. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./core.js"),require("./pixelize.js"));else root.PuppetStyle=factory(root.PixelPuppet,root.PuppetPixelize);})(globalThis,function(E,X){
"use strict";
const fail=m=>{throw Error(m);},MAX=2048,MAX_FILE=8*1024*1024;
const profiles=Object.freeze([
 {id:"fine",label:"繊細 64px・15色",size:64,colors:15,mode:"area"},
 {id:"classic",label:"レトロ 32px・8色",size:32,colors:8,mode:"area"},
 {id:"tiny",label:"ミニ 16px・4色",size:16,colors:4,mode:"area"},
 {id:"sharp",label:"くっきり 32px・8色",size:32,colors:8,mode:"nearest"},
 {id:"handheld",label:"携帯ゲーム風 32px・4色",size:32,colors:4,mode:"area",tones:["#233c31ff","#526f43ff","#91a960ff","#d9e7a8ff"]},
 {id:"mono",label:"白黒 32px・2色",size:32,colors:2,mode:"area",tones:["#242424ff","#f8f6f0ff"]}
].map(x=>Object.freeze({...x,...(x.tones?{tones:Object.freeze(x.tones)}:{})})));
function list(){return profiles.map(p=>({...p,tones:p.tones?.slice()}));}
const u24=(b,i)=>b[i]+b[i+1]*256+b[i+2]*65536;
function inspectWebP(b){
 if(!(b instanceof Uint8Array)||b.length<25||b.length>MAX_FILE)fail("invalid WebP size");
 const tag=(i)=>String.fromCharCode(...b.subarray(i,i+4)),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(tag(0)!=="RIFF"||tag(8)!=="WEBP"||v.getUint32(4,true)+8!==b.length)fail("invalid WebP container");
 let extended=null,actual=null;
 for(let i=12;i+8<=b.length;){
  const name=tag(i),len=v.getUint32(i+4,true),s=i+8,end=s+len,next=end+(len%2);
  if(next>b.length)fail("truncated WebP");
  if(name==="ANIM"||name==="ANMF")fail("animated WebP unsupported");
  if(name==="VP8X"){if(i!==12||len!==10||extended||(b[s]&2))fail("invalid or animated extended WebP");extended=[1+u24(b,s+4),1+u24(b,s+7)];}
  if(name==="VP8 "||name==="VP8L"){
   if(actual)fail("duplicate WebP image");
   if(name==="VP8 "){if(len<10||(b[s]&1)||b[s+3]!==157||b[s+4]!==1||b[s+5]!==42)fail("invalid VP8 image");actual=[v.getUint16(s+6,true)&16383,v.getUint16(s+8,true)&16383];}
   else{if(len<5||b[s]!==47||(b[s+4]>>5)!==0)fail("invalid VP8L image");const bits=v.getUint32(s+1,true);actual=[1+(bits&16383),1+((bits>>>14)&16383)];}
  }
  if(next===b.length){i=next;break;}if(b.length-next<8)fail("trailing WebP data");i=next;
 }
 if(!actual||actual.some(n=>n<1||n>MAX)||extended&&extended.some((n,i)=>n!==actual[i]))fail("unsupported WebP dimensions");
 return {width:actual[0],height:actual[1]};
}
async function decode(file){
 if(!(file instanceof Blob)||file.size>MAX_FILE)fail("image exceeds 8 MiB");
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(bytes[0]===137)return X.decode(new Blob([bytes],{type:"image/png"}));
 const {width,height}=inspectWebP(bytes),bitmap=await createImageBitmap(new Blob([bytes],{type:"image/webp"}));
 try{
  if(bitmap.width!==width||bitmap.height!==height)fail("decoded dimensions mismatch");
  const c=document.createElement("canvas");c.width=width;c.height=height;const ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(bitmap,0,0);
  return {width,height,rgba:ctx.getImageData(0,0,width,height).data};
 }finally{bitmap.close();}
}
function asset(image,size){
 const p={version:1,width:size,height:size,palette:image.palette,rows:image.rows,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}};E.compile(p);return p;
}
function luminance(s){return .2126*parseInt(s.slice(1,3),16)+.7152*parseInt(s.slice(3,5),16)+.0722*parseInt(s.slice(5,7),16);}
function tone(image,tones){
 // Absolute luminance bins, same mapping for every pose; no background removal.
 const palette=["#00000000",...tones],map=image.palette.map((c,i)=>i?1+Math.min(tones.length-1,Math.floor(luminance(c)*tones.length/256)):0);
 return {palette,rows:image.rows.map(r=>Array.from(r,v=>map[parseInt(v,16)].toString(16)).join(""))};
}
function audit(p){
 const c=E.compile(p),w=c.width,h=c.height,b=c.original,seen=new Set(),sizes=[];let opaque=0,isolated=0,x0=w,y0=h,x1=-1,y1=-1;
 const neighbors=i=>{const x=i%w,y=Math.floor(i/w);return [x>0?i-1:-1,x<w-1?i+1:-1,y>0?i-w:-1,y<h-1?i+w:-1].filter(j=>j>=0);};
 for(let i=0;i<b.length;i++){
  if(!b[i])continue;opaque++;const x=i%w,y=Math.floor(i/w);x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
  if(!neighbors(i).some(j=>b[j]))isolated++;
  if(seen.has(i))continue;let n=0,stack=[i];seen.add(i);while(stack.length){const j=stack.pop();n++;for(const k of neighbors(j))if(b[k]&&!seen.has(k)){seen.add(k);stack.push(k);}}sizes.push(n);
 }
 return {opaque,coverage:opaque/b.length,bounds:opaque?[x0,y0,x1,y1]:null,components:sizes.length,isolated,usedColors:new Set(b.filter(Boolean)).size,largestComponent:sizes.length?Math.max(...sizes):0};
}
function candidate(sources,id,threshold=128){
 const profile=profiles.find(p=>p.id===id);if(!profile)fail("unknown style");
 const images=X.convertGroup(sources,profile.size,profile.size,profile.tones?15:profile.colors,{mode:profile.mode,threshold});
 const assets=images.map(i=>asset(profile.tones?tone(i,profile.tones):i,profile.size));
 return {id,assets,metrics:assets.map(audit)};
}
function compare(sources,threshold=128){return profiles.map(p=>{try{return candidate(sources,p.id,threshold);}catch(e){return {id:p.id,error:e.message};}});}
return Object.freeze({list,inspectWebP,decode,candidate,compare,audit});
});
