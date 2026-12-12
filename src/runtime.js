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
function create(project){
  const c=E.compile(project);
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
return Object.freeze({create,load});
});
