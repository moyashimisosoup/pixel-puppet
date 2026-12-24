/* Copyright (c) 2026 moyashimisosoup. MIT License: keep the LICENSE file with this code. */
/* Pixel Puppet E2a: v1 playback and Canvas adapter. */
(function(root,factory){
  if(typeof module==="object"&&module.exports)module.exports=factory(require("./core.js"),root);
  else root.Puppet=factory(root.PixelPuppet,root);
})(globalThis,function(E,root){
"use strict";
if(!E)throw Error("Load PixelPuppet core first");
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const finite=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
const active=new Set();
let raf=null,previous=null;
const doc=root.document;
function resetClock(){previous=null;}
function schedule(){
  if(raf===null&&active.size&&root.requestAnimationFrame)raf=root.requestAnimationFrame(tick);
}
function tick(now){
  raf=null;
  const dt=previous===null||doc?.hidden?0:Math.max(0,now-previous);
  previous=doc?.hidden?null:now;
  for(const p of [...active])if(active.has(p))p.advance(dt);
  schedule();
}
function add(p){
  if(!active.size){resetClock();doc?.addEventListener("visibilitychange",resetClock);}
  active.add(p);schedule();
}
function remove(p){
  active.delete(p);
  if(!active.size){
    if(raf!==null)root.cancelAnimationFrame(raf);
    raf=null;resetClock();doc?.removeEventListener("visibilitychange",resetClock);
  }
}
function rgba(pixels,palette){
  const colors=palette.map(c=>[0,1,2,3].map(i=>parseInt(c.slice(1+i*2,3+i*2),16)));
  const out=new Uint8ClampedArray(pixels.length*4);
  pixels.forEach((v,i)=>out.set(colors[v],i*4));
  return out;
}
const create=project=>player(E.compile(project));
function player(c){
  let palette=c.palette.slice(),name=null,elapsed=0,loop=false,next=null,
      state="stopped",canvas=null,ctx=null,owned=false,scale=1,lastFrame=null,destroyed=false;
  let motionQuery=null;
  const duration=n=>c.clips[n].frames.reduce((s,f)=>s+f.ms,0);
  function guard(){if(destroyed)throw Error("player destroyed");}
  function clip(n){if(!own(c.clips,n))throw Error("unknown clip: "+n);return c.clips[n];}
  function frame(){return name===null?-1:E.sample({frames:c.clips[name].frames,loop},elapsed);}
  function pixels(){return name===null?c.original:c.clips[name].frames[frame()].pixels;}
  function render(force=false){
    const key=name+":"+frame();
    if(ctx&&(force||key!==lastFrame)){
      const img=ctx.createImageData(c.width,c.height);img.data.set(rgba(pixels(),palette));
      ctx.imageSmoothingEnabled=false;ctx.putImageData(img,0,0);lastFrame=key;
    }
  }
  function sync(){if(canvas&&state==="playing")add(api);else remove(api);}
  function reduced(){return Boolean((motionQuery??root.matchMedia?.("(prefers-reduced-motion: reduce)"))?.matches);}
  function motionChanged(){
    if(canvas&&state==="playing"&&reduced()){state="paused";sync();}
  }
  function watchMotion(){
    if(motionQuery)return;
    motionQuery=root.matchMedia?.("(prefers-reduced-motion: reduce)")??null;
    if(motionQuery?.addEventListener)motionQuery.addEventListener("change",motionChanged);
    else motionQuery?.addListener?.(motionChanged);
  }
  function unwatchMotion(){
    if(motionQuery?.removeEventListener)motionQuery.removeEventListener("change",motionChanged);
    else motionQuery?.removeListener?.(motionChanged);
    motionQuery=null;
  }
  function unmount(){
    unwatchMotion();remove(api);
    if(owned&&canvas)canvas.remove();
    canvas=null;ctx=null;owned=false;lastFrame=null;
  }
  function start(n,opts={}){
    const target=clip(n);
    if(opts.loop!==undefined&&typeof opts.loop!=="boolean")throw Error("invalid loop");
    if(opts.next!=null)clip(opts.next);
    if(opts.restart!==undefined&&typeof opts.restart!=="boolean")throw Error("invalid restart");
    if((opts.loop??target.loop)&&opts.next!=null)throw Error("loop cannot have next");
    if(name===n&&state==="playing"&&!opts.restart)return;
    name=n;elapsed=0;loop=opts.loop??target.loop;next=opts.next??null;
    state=canvas&&reduced()?"paused":"playing";render(true);sync();
  }
  const api={
    mount(target,opts={}){
      guard();
      const s=opts.scale??1;
      if(!Number.isInteger(s)||s<1||s>32)throw Error("scale must be an integer 1..32");
      const el=typeof target==="string"?doc?.querySelector(target):target;
      if(!el||!el.ownerDocument)throw Error("mount target unavailable");
      const isCanvas=el.tagName==="CANVAS";
      const cv=isCanvas?el:el.ownerDocument.createElement("canvas");
      const context=cv.getContext("2d");
      if(!context)throw Error("Canvas 2D unavailable");
      // Re-mounting the owned canvas itself keeps it attached.
      const keep=canvas===cv&&owned;
      if(!keep)unmount();
      canvas=cv;ctx=context;owned=keep||!isCanvas;scale=s;
      cv.width=c.width;cv.height=c.height;
      cv.style.width=c.width*scale+"px";cv.style.height=c.height*scale+"px";
      cv.style.imageRendering="pixelated";
      if(!isCanvas)el.appendChild(cv);
      watchMotion();
      if(state==="playing"&&reduced())state="paused";
      render(true);sync();return api;
    },
    play(n,opts){guard();start(n,opts);return api;},
    pause(){guard();if(state==="playing"){state="paused";sync();}return api;},
    resume(){guard();if(state==="paused"&&name!==null&&!(canvas&&reduced())){state="playing";sync();}return api;},
    seek(ms){guard();if(!finite(ms)||name===null)throw Error("invalid seek");elapsed=loop?ms%duration(name):Math.min(ms,duration(name));render();return api;},
    advance(ms){
      guard();if(!finite(ms))throw Error("invalid elapsed time");
      if(state!=="playing"||name===null)return api;
      const total=duration(name);
      if(loop)elapsed=(elapsed+ms%total)%total;
      else if(ms>=total-elapsed){
        const successor=next;elapsed=total;state="ended";next=null;render();
        // A successor starts at time zero; do not replay accumulated reactions.
        if(successor!==null){start(successor,{restart:true});return api;}
        sync();
      }else elapsed+=ms;
      render();return api;
    },
    stop(){guard();name=null;elapsed=0;next=null;state="stopped";render(true);sync();return api;},
    setPalette(colors){
      guard();
      if(!Array.isArray(colors)||colors.length!==palette.length||colors[0]!=="#00000000"||!colors.slice(1).every(v=>typeof v==="string"&&/^#[0-9a-f]{6}ff$/i.test(v)))throw Error("invalid replacement palette");
      palette=colors.slice();render(true);return api;
    },
    snapshot(){guard();return {width:c.width,height:c.height,clip:name,frame:frame(),elapsed,state,pixels:pixels().slice(),palette:palette.slice()};},
    destroy(){if(!destroyed){unmount();destroyed=true;state="destroyed";} }
  };
  return api;
}
async function load(source){
  if(typeof source!=="string")return create(source);
  const response=await root.fetch(source);
  if(!response.ok)throw Error("asset load failed: "+response.status);
  const data=await response.text();
  if(data.length>4*1024*1024)throw Error("asset JSON too large");
  return create(JSON.parse(data));
}
// Light format: a small JSON and one indexed PNG sheet, written by sheet.js.
const SHEET=4*1024*1024,CELLS=513;
const bad=m=>{throw Error("invalid sheet: "+m);};
const whole=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
async function inflate(parts,size){
  if(typeof DecompressionStream!=="function")throw Error("sheet decoding unavailable");
  const reader=new Blob(parts).stream().pipeThrough(new DecompressionStream("deflate")).getReader(),out=new Uint8Array(size);let at=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;if(at+value.length>size)bad("image size");out.set(value,at);at+=value.length;}}
  finally{reader.cancel().catch(()=>{});}
  if(at!==size)bad("image size");
  return out;
}
// Accepts only what sheet.js writes: 4-bit indexed color, no row filter, the palette of the JSON.
async function cells(d,png){
  const {width:w,height:h}=d,{columns,cells:count}=d.image,W=w*columns,H=h*Math.ceil(count/columns);
  if(png.length>SHEET||[137,80,78,71,13,10,26,10].some((v,i)=>png[i]!==v))bad("image");
  if(root.crypto?.subtle){
    const hash=Array.from(new Uint8Array(await root.crypto.subtle.digest("SHA-256",png)),v=>v.toString(16).padStart(2,"0")).join("");
    if(hash!==d.image.sha256)bad("image does not match the JSON");
  }
  const view=new DataView(png.buffer,png.byteOffset,png.byteLength),parts=[];let head=false,colors=false,end=false;
  for(let at=8;at+12<=png.length&&!end;){
    const n=view.getUint32(at),name=String.fromCharCode(...png.subarray(at+4,at+8)),b=png.subarray(at+8,at+8+n);
    if(at+12+n>png.length)bad("image");
    if(name==="IHDR"){if(n!==13||view.getUint32(at+8)!==W||view.getUint32(at+12)!==H||b[8]!==4||b[9]!==3||b[10]||b[11]||b[12])bad("image header");head=true;}
    else if(name==="PLTE"){if(n!==d.palette.length*3||d.palette.some((c,i)=>[0,1,2].some(k=>parseInt(c.slice(1+k*2,3+k*2),16)!==b[i*3+k])))bad("image colors");colors=true;}
    else if(name==="IDAT")parts.push(b);
    else if(name==="IEND")end=true;
    at+=12+n;
  }
  if(!head||!colors||!end)bad("image");
  const stride=Math.ceil(W/2)+1,raw=await inflate(parts,stride*H);
  for(let y=0;y<H;y++)if(raw[y*stride])bad("image filter");
  return Array.from({length:count},(_,n)=>{
    const X=n%columns*w,Y=Math.floor(n/columns)*h,out=new Uint8Array(w*h);
    for(let i=0;i<out.length;i++){const x=X+i%w,v=raw[(Y+Math.floor(i/w))*stride+1+(x>>1)]>>(x&1?0:4)&15;if(v>=d.palette.length)bad("unknown color");out[i]=v;}
    return out;
  });
}
function checkSheet(d){
  if(!object(d)||d.format!=="pixel-puppet-sheet"||d.version!==1)bad("format or version");
  if(!whole(d.width,1,128)||!whole(d.height,1,128))bad("dimensions");
  if(!Array.isArray(d.palette)||d.palette.length<2||d.palette.length>16||d.palette[0]!=="#00000000"||!d.palette.slice(1).every(v=>typeof v==="string"&&/^#[0-9a-f]{6}ff$/i.test(v)))bad("palette");
  const m=d.image;
  if(!object(m)||typeof m.file!=="string"||!/^[a-z0-9][a-z0-9._-]{0,99}\.png$/i.test(m.file)||!/^[0-9a-f]{64}$/.test(m.sha256)||!whole(m.columns,1,16)||!whole(m.cells,1,CELLS)||m.cells*d.width*d.height>8388608+16384)bad("image description");
  const names=object(d.clips)?Object.keys(d.clips):[];let total=0;
  if(!names.length||names.length>32)bad("clips");
  for(const n of names){
    const c=d.clips[n];
    if(!/^[a-z][a-z0-9_-]{0,39}$/.test(n)||n==="constructor"||n==="prototype"||!object(c)||typeof c.loop!=="boolean"||!Array.isArray(c.frames)||!c.frames.length||c.frames.length>256||(total+=c.frames.length)>512||c.frames.some(f=>!object(f)||!whole(f.cell,0,m.cells-1)||!whole(f.ms,16,10000)))bad("clip "+n);
  }
}
async function get(url){const r=await root.fetch(url);if(!r.ok)throw Error("asset load failed: "+r.status);return r;}
// source: URL or parsed JSON. image: URL or bytes; by default the named file beside the JSON.
async function loadSheet(source,image){
  let d=source;
  if(typeof source==="string"){
    const text=await (await get(source)).text();if(text.length>SHEET)throw Error("asset JSON too large");
    d=JSON.parse(text);
  }else d=JSON.parse(JSON.stringify(source));
  checkSheet(d);
  if(image===undefined){
    if(typeof source!=="string")throw Error("sheet image required");
    image=new URL(d.image.file,new URL(source,doc?.baseURI)).href;
  }
  const png=typeof image==="string"?new Uint8Array(await (await get(image)).arrayBuffer()):image instanceof ArrayBuffer?new Uint8Array(image):image;
  if(!(png instanceof Uint8Array))throw Error("sheet image required");
  const list=await cells(d,png),clips=Object.create(null);
  for(const [n,c] of Object.entries(d.clips))clips[n]={loop:c.loop,frames:c.frames.map(f=>({ms:f.ms,pixels:list[f.cell]}))};
  return player({width:d.width,height:d.height,palette:d.palette,original:list[0],clips});
}
return Object.freeze({create,load,loadSheet});
});
