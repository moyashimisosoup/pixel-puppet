/* E2b: strict PNG sample import, no resampling or color quantization. */
(function(root,factory){
 if(typeof module==="object"&&module.exports)module.exports=factory(require("./core.js"));
 else root.PuppetPNG=factory(root.PixelPuppet);
})(globalThis,function(E){
"use strict";
const fail=m=>{throw Error(m);};
const MAX_FILE=2*1024*1024;
const SIGN=[137,80,78,71,13,10,26,10];
function crc(bytes,start,end){
 let c=0xffffffff;
 for(let i=start;i<end;i++){c^=bytes[i];for(let b=0;b<8;b++)c=(c>>>1)^((c&1)?0xedb88320:0);}
 return (c^0xffffffff)>>>0;
}
function inspect(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length>MAX_FILE||bytes.length<45||SIGN.some((v,i)=>bytes[i]!==v))fail("invalid PNG or file size");
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let off=8,w=0,h=0,depth=0,type=-1,plte=null,trns=null,ended=false,idat=false,closed=false;
 const data=[];
 while(off+12<=bytes.length){
  const n=view.getUint32(off),start=off+8,end=start+n;
  if(end+4>bytes.length)fail("truncated PNG chunk");
  const name=String.fromCharCode(...bytes.subarray(off+4,start));
  if(!/^[A-Za-z]{4}$/.test(name)||name[2]!==name[2].toUpperCase())fail("invalid PNG chunk name");
  if(crc(bytes,off+4,end)!==view.getUint32(end))fail("PNG CRC mismatch");
  const b=bytes.subarray(start,end);
  if(off===8&&name!=="IHDR")fail("IHDR must be first");
  if(idat&&name!=="IDAT")closed=true;
  if(name==="IHDR"){
   if(off!==8||n!==13)fail("invalid IHDR");
   w=view.getUint32(start);h=view.getUint32(start+4);depth=b[8];type=b[9];
   if(w<1||h<1||w>128||h>128)fail("PNG dimensions must be 1..128");
   if(b[10]||b[11]||b[12])fail("unsupported PNG compression/filter/interlace");
   if(!((type===2||type===6)&&depth===8)&&!(type===3&&[1,2,4,8].includes(depth)))fail("unsupported PNG color type or bit depth");
  }else if(name==="PLTE"){
   if(plte||idat||trns||!n||n%3||n>768||(type===3&&n/3>2**depth))fail("invalid PLTE");
   plte=b;
  }else if(name==="tRNS"){
   if(trns||idat||type!==3||!plte||!n||n>plte.length/3)fail("unsupported or invalid tRNS");
   trns=b;
  }else if(name==="IDAT"){
   if(closed||(type===3&&!plte))fail("invalid IDAT sequence");
   idat=true;data.push(b);
  }else if(name==="IEND"){
   if(n||!idat||end+4!==bytes.length)fail("invalid IEND");
   ended=true;break;
  }else if(["acTL","fcTL","fdAT"].includes(name))fail("animated PNG is unsupported");
  else if(name[0]===name[0].toUpperCase())fail("unsupported critical PNG chunk");
  off=end+4;
 }
 if(!ended)fail("missing IEND");
 const channels=type===6?4:type===2?3:1;
 const stride=Math.ceil(w*channels*depth/8),bpp=Math.max(1,Math.ceil(channels*depth/8));
 return {w,h,depth,type,plte,trns,data,stride,bpp};
}
async function inflate(parts,size){
 if(typeof DecompressionStream!=="function")fail("PNG decoding unavailable in this browser");
 const packed=new Uint8Array(parts.reduce((s,b)=>s+b.length,0));
 let pos=0;for(const b of parts){packed.set(b,pos);pos+=b.length;}
 const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
 const out=new Uint8Array(size);pos=0;
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;if(pos+value.length>size)fail("PNG decompressed size exceeds expected");out.set(value,pos);pos+=value.length;}
 }finally{try{await reader.cancel();}catch{}reader.releaseLock();}
 if(pos!==size)fail("PNG decompressed size mismatch");
 return out;
}
function paeth(a,b,c){
 const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);
 return pa<=pb&&pa<=pc?a:pb<=pc?b:c;
}
async function decode(input){
 let bytes;
 if(input instanceof Uint8Array)bytes=input;
 else if(input instanceof ArrayBuffer)bytes=new Uint8Array(input);
 else if(input instanceof Blob){if(input.size>MAX_FILE)fail("PNG file too large");bytes=new Uint8Array(await input.arrayBuffer());}
 else fail("PNG bytes or Blob required");
 const {w,h,depth,type,plte,trns,data,stride,bpp}=inspect(bytes);
 const raw=await inflate(data,h*(stride+1)),raster=new Uint8Array(h*stride);
 for(let y=0;y<h;y++){
  const filter=raw[y*(stride+1)];if(filter>4)fail("invalid PNG row filter");
  for(let x=0;x<stride;x++){
   const i=y*stride+x,a=x>=bpp?raster[i-bpp]:0,b=y?raster[i-stride]:0,c=y&&x>=bpp?raster[i-stride-bpp]:0;
   raster[i]=(raw[y*(stride+1)+1+x]+[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter])&255;
  }
 }
 const rgba=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,k=y*stride;
  if(type===3){
   const q=(raster[k+Math.floor(x*depth/8)]>>(8-depth-(x*depth)%8))&((1<<depth)-1);
   if(q>=plte.length/3)fail("PNG palette index out of range");
   rgba.set([plte[q*3],plte[q*3+1],plte[q*3+2],trns?.[q]??255],i*4);
  }else{
   const j=k+x*bpp;rgba.set([raster[j],raster[j+1],raster[j+2],type===6?raster[j+3]:255],i*4);
  }
 }
 return {width:w,height:h,rgba};
}
function fromRGBA(width,height,rgba){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>128||height>128||
 !(rgba instanceof Uint8Array||rgba instanceof Uint8ClampedArray)||rgba.length!==width*height*4)fail("invalid RGBA dimensions");
 const palette=["#00000000"],lookup=new Map(),rows=[];
 for(let y=0;y<height;y++){
  let row="";
  for(let x=0;x<width;x++){
   const i=(y*width+x)*4,a=rgba[i+3];
   if(a!==0&&a!==255)fail("semi-transparent pixel at "+x+","+y);
   if(!a){row+="0";continue;}
   const color="#"+Array.from(rgba.subarray(i,i+4),v=>v.toString(16).padStart(2,"0")).join("");
   if(!lookup.has(color)){
    if(palette.length===16)fail("more than 15 opaque colors");
    lookup.set(color,palette.length);palette.push(color);
   }
   row+=lookup.get(color).toString(16);
  }
  rows.push(row);
 }
 // v1 requires at least two palette entries; reserve an unused opaque color for a fully transparent image.
 if(palette.length===1)palette.push("#000000ff");
 const p={version:1,width,height,palette,rows,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}};
 E.compile(p);return p;
}
async function importPNG(input){const d=await decode(input);return fromRGBA(d.width,d.height,d.rgba);}
return Object.freeze({decode,fromRGBA,importPNG});
});
