/* Writes the light delivery format: one indexed PNG sheet and a small JSON. Puppet.loadSheet plays it. No network. */
(function(root,factory){
 if(typeof module==="object"&&module.exports)module.exports=factory(require("./core.js"));
 else root.PuppetSheet=factory(root.PixelPuppet);
})(globalThis,function(E){
"use strict";
const COLUMNS=16;
function crc(bytes){let c=0xffffffff;for(const v of bytes){c^=v;for(let b=0;b<8;b++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(name,data){
 const out=new Uint8Array(data.length+12),view=new DataView(out.buffer);view.setUint32(0,data.length);
 for(let i=0;i<4;i++)out[4+i]=name.charCodeAt(i);
 out.set(data,8);view.setUint32(8+data.length,crc(out.subarray(4,8+data.length)));return out;
}
async function deflate(raw){
 if(typeof CompressionStream!=="function")throw Error("sheet compression unavailable");
 return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
}
// project: v1. Cell 0 is the original picture and equal frames share one cell.
async function pack(project,{name="sprite",revision=null}={}){
 if(!/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(name)||(revision!==null&&(!Number.isInteger(revision)||revision<1)))throw Error("invalid sheet name or revision");
 if(!globalThis.crypto?.subtle)throw Error("SHA-256 requires HTTPS or localhost");
 const c=E.compile(project),{width:w,height:h}=c,cells=[],seen=new Map();
 const cell=pixels=>{const key=String.fromCharCode(...pixels);if(!seen.has(key)){seen.set(key,cells.length);cells.push(pixels);}return seen.get(key);};
 cell(c.original);
 const clips={};for(const [id,clip] of Object.entries(c.clips))clips[id]={loop:clip.loop,frames:clip.frames.map(f=>({cell:cell(f.pixels),ms:f.ms}))};
 const columns=Math.min(COLUMNS,Math.ceil(Math.sqrt(cells.length))),W=w*columns,H=h*Math.ceil(cells.length/columns),stride=Math.ceil(W/2)+1,raw=new Uint8Array(stride*H);
 cells.forEach((pixels,n)=>{const X=n%columns*w,Y=Math.floor(n/columns)*h;for(let i=0;i<pixels.length;i++){const x=X+i%w;raw[(Y+Math.floor(i/w))*stride+1+(x>>1)]|=pixels[i]<<(x&1?0:4);}});
 const head=new Uint8Array(13),view=new DataView(head.buffer);view.setUint32(0,W);view.setUint32(4,H);head[8]=4;head[9]=3;
 const parts=[Uint8Array.of(137,80,78,71,13,10,26,10),chunk("IHDR",head),chunk("PLTE",Uint8Array.from(c.palette.flatMap(v=>[1,3,5].map(i=>parseInt(v.slice(i,i+2),16))))),chunk("tRNS",Uint8Array.of(0)),chunk("IDAT",await deflate(raw)),chunk("IEND",new Uint8Array(0))];
 const png=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){png.set(p,at);at+=p.length;}
 const sha256=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",png)),v=>v.toString(16).padStart(2,"0")).join("");
 return {png,data:{format:"pixel-puppet-sheet",version:1,revision,rights:"unverified",width:w,height:h,palette:c.palette,image:{file:name+".sheet.png",sha256,columns,cells:cells.length},clips}};
}
return Object.freeze({pack});
});
