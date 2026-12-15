/* E26a: deliberately lossy, local-only raster-to-indexed candidate. Strict PNG importer remains unchanged. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.PuppetPixelize=factory();})(globalThis,function(){
"use strict";
const fail=m=>{throw Error(m);},int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b,MAX=2048,MAX_FILE=8*1024*1024;
const signature=[137,80,78,71,13,10,26,10];
function inspect(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<45||bytes.length>MAX_FILE||signature.some((v,i)=>bytes[i]!==v))fail("invalid PNG or file size");
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(v.getUint32(8)!==13||String.fromCharCode(...bytes.subarray(12,16))!=="IHDR")fail("invalid PNG header");
 const w=v.getUint32(16),h=v.getUint32(20);
 if(!int(w,1,MAX)||!int(h,1,MAX))fail("source must be at most 2048 × 2048");
 let end=false,data=false;
 for(let i=8;i+12<=bytes.length;){
  const len=v.getUint32(i),next=i+12+len;if(next>bytes.length)fail("truncated PNG");
  const type=String.fromCharCode(...bytes.subarray(i+4,i+8));
  if(["acTL","fcTL","fdAT"].includes(type))fail("animated PNG is unsupported");
  if(type==="IHDR"&&i!==8)fail("duplicate PNG header");
  if(type==="IDAT")data=true;
  if(type==="IEND"){if(len!==0||next!==bytes.length||!data)fail("invalid PNG end");end=true;break;}
  i=next;
 }
 if(!end)fail("missing PNG end");
 return {width:w,height:h};
}
async function decode(file){
 if(!(file instanceof Blob)||file.size>MAX_FILE)fail("PNG file exceeds 8 MiB");
 const bytes=new Uint8Array(await file.arrayBuffer()),{width,height}=inspect(bytes);
 if(typeof createImageBitmap!=="function"||typeof document==="undefined")fail("PNG raster decoding unavailable; use indexed JSON instead");
 const bitmap=await createImageBitmap(new Blob([bytes],{type:"image/png"}));
 try{
  if(bitmap.width!==width||bitmap.height!==height)fail("decoded dimensions differ from header");
  const c=document.createElement("canvas");c.width=width;c.height=height;
  const ctx=c.getContext("2d",{willReadFrequently:true});if(!ctx)fail("canvas unavailable");
  ctx.drawImage(bitmap,0,0);
  return {width,height,rgba:ctx.getImageData(0,0,width,height).data};
 }finally{bitmap.close();}
}
function sampleRaster(source,width,height,maxColors,options={}){
 const {width:sw,height:sh,rgba}=source||{},mode=options.mode??"nearest",threshold=options.threshold??128;
 if(!int(sw,1,MAX)||!int(sh,1,MAX)||!(rgba instanceof Uint8Array||rgba instanceof Uint8ClampedArray)||rgba.length!==sw*sh*4)fail("invalid source raster");
 if(!int(width,1,128)||!int(height,1,128)||!int(maxColors,1,15)||!["nearest","area","detail"].includes(mode)||!int(threshold,1,255))fail("invalid conversion options");
 // Aspect ratio retained, centered with transparent padding; no cropping.
 const scale=Math.min(width/sw,height/sh),dw=Math.max(1,Math.min(width,Math.round(sw*scale))),dh=Math.max(1,Math.min(height,Math.round(sh*scale))),ox=Math.floor((width-dw)/2),oy=Math.floor((height-dh)/2);
 const pixels=new Int32Array(width*height).fill(-1),hist=new Map();
 function sample(x,y){
  if(mode==="nearest"){
   const i=(Math.min(sh-1,Math.floor((y+.5)*sh/dh))*sw+Math.min(sw-1,Math.floor((x+.5)*sw/dw)))*4;
   return rgba[i+3]>=threshold?[rgba[i],rgba[i+1],rgba[i+2]]:null;
  }
  const x0=x*sw/dw,x1=(x+1)*sw/dw,y0=y*sh/dh,y1=(y+1)*sh/dh;
  let weight=0,a=0,r=0,g=0,b=0;
  const bins=mode==="detail"?Array.from({length:32},()=>[0,0,0,0]):null;
  for(let sy=Math.floor(y0);sy<Math.min(sh,Math.ceil(y1));sy++)for(let sx=Math.floor(x0);sx<Math.min(sw,Math.ceil(x1));sx++){
   const w=(Math.min(x1,sx+1)-Math.max(x0,sx))*(Math.min(y1,sy+1)-Math.max(y0,sy)),i=(sy*sw+sx)*4,aw=w*rgba[i+3];
   weight+=w;a+=aw;r+=aw*rgba[i];g+=aw*rgba[i+1];b+=aw*rgba[i+2];
   if(bins&&aw>0){const l=.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2],bin=bins[Math.min(31,Math.floor(l/8))];bin[0]+=aw;bin[1]+=aw*rgba[i];bin[2]+=aw*rgba[i+1];bin[3]+=aw*rgba[i+2];}
  }
  if(!(a>0&&a/weight>=threshold))return null;
  const average=[Math.round(r/a),Math.round(g/a),Math.round(b/a)];
  if(bins){
   // Preserve thin dark details only when they have measurable area support.
   // Use the darkest fifth of the alpha-weighted area, not a single minimum pixel.
   let n=0,rr=0,gg=0,bb=0;const target=a*.20;
   for(const [w,cr,cg,cb] of bins){if(!w)continue;const take=Math.min(w,target-n);if(take<=0)break;const f=take/w;n+=take;rr+=cr*f;gg+=cg*f;bb+=cb*f;}
   const lum=c=>.2126*c[0]+.7152*c[1]+.0722*c[2],dark=n?[Math.round(rr/n),Math.round(gg/n),Math.round(bb/n)]:average;
   if(lum(average)-lum(dark)>=14)return [...dark,1];
  }
  return average;
 }
 for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){
  const c=sample(x,y);if(!c)continue;
  const k=(c[0]<<16)|(c[1]<<8)|c[2];pixels[(oy+y)*width+ox+x]=k;hist.set(k,(hist.get(k)||0)+(c[3]?4:1));
 }
 return {pixels,hist};
}
function quantize(samples,width,height,maxColors){
 const hist=new Map();for(const s of samples)for(const [k,n] of s.hist)hist.set(k,(hist.get(k)||0)+n);
 if(!hist.size)fail("conversion produced an empty image; lower alpha threshold or choose another source");
 const colors=[...hist].map(([k,n])=>({k,n,r:k>>16,g:k>>8&255,b:k&255})).sort((a,b)=>a.k-b.k);
 // Weighted median-cut: retain exact colors when already within budget.
 function bounds(box){
  let score=-1,axis="r";
  for(const c of ["r","g","b"]){let lo=255,hi=0;for(const p of box){lo=Math.min(lo,p[c]);hi=Math.max(hi,p[c]);}if(hi-lo>score){score=hi-lo;axis=c;}}
  return {score,axis};
 }
 let boxes=[colors];
 while(boxes.length<maxColors){
  let best=-1,index=-1,axis="r";
  boxes.forEach((box,i)=>{const b=bounds(box);if(box.length>1&&b.score>best){best=b.score;index=i;axis=b.axis;}});
  if(index<0)break;
  const box=boxes[index].slice().sort((a,b)=>a[axis]-b[axis]||a.k-b.k),half=box.reduce((s,p)=>s+p.n,0)/2;let sum=0,k=0;
  while(k<box.length-1){sum+=box[k++].n;if(sum>=half)break;}
  boxes.splice(index,1,box.slice(0,k),box.slice(k));
 }
 const centers=boxes.map(box=>{const n=box.reduce((s,p)=>s+p.n,0);return ["r","g","b"].map(c=>Math.round(box.reduce((s,p)=>s+p[c]*p.n,0)/n));});
 const palette=["#00000000",...centers.map(c=>"#"+c.map(v=>v.toString(16).padStart(2,"0")).join("")+"ff")];
 const lookup=new Map();
 for(const p of colors){let j=0,best=Infinity;centers.forEach((c,i)=>{const dist=(p.r-c[0])**2+(p.g-c[1])**2+(p.b-c[2])**2;if(dist<best){best=dist;j=i;}});lookup.set(p.k,j+1);}
 return samples.map(({pixels})=>({palette:palette.slice(),rows:Array.from({length:height},(_,y)=>Array.from(pixels.subarray(y*width,(y+1)*width),v=>v<0?"0":lookup.get(v).toString(16)).join(""))}));
}
function convert(source,width,height,maxColors,options={}){return quantize([sampleRaster(source,width,height,maxColors,options)],width,height,maxColors)[0];}
function convertGroup(sources,width,height,maxColors,options={}){
 if(!Array.isArray(sources)||sources.length<1||sources.length>2)fail("one or two source rasters required");
 const samples=sources.map(s=>sampleRaster(s,width,height,maxColors,options));
 if(samples.some(s=>!s.hist.size))fail("one pose became empty");
 return quantize(samples,width,height,maxColors);
}
return Object.freeze({inspect,decode,convert,convertGroup});
});
