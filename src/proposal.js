/* E17 local-only motion proposal boundary. Existing compiler is authoritative. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./core.js"),require("./layers.js"));else root.PuppetProposal=factory(root.PixelPuppet,root.PuppetLayers);})(globalThis,function(E,L){
"use strict";
const fail=m=>{throw Error(m);},obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const exact=(o,keys)=>obj(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const id=s=>typeof s==="string"&&/^[a-z][a-z0-9_-]{0,39}$/.test(s)&&!["constructor","prototype","__proto__"].includes(s);
const request=s=>typeof s==="string"&&/^[a-zA-Z0-9_-]{8,80}$/.test(s);
const clone=x=>JSON.parse(JSON.stringify(x));
const limit=256*1024,assetLimit=4*1024*1024,ttl=10*60*1000,enc=new TextEncoder();
const bounded=(s,n)=>typeof s==="string"&&s.length<=n&&enc.encode(s).length<=n;
async function digest(text){
 if(!globalThis.crypto?.subtle)fail("SHA-256 unavailable; use HTTPS or localhost");
 const b=await globalThis.crypto.subtle.digest("SHA-256",enc.encode(text));
 return "sha256:"+Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,"0")).join("");
}
async function source(asset){
 const raw=JSON.stringify(asset);if(!bounded(raw,assetLimit))fail("source asset size");
 const sealed=await L.seal(JSON.parse(raw));
 return {raw,sealed,identity:{id:sealed.id,revision:sealed.revision,originalHash:sealed.originalHash,contentHash:await digest(JSON.stringify(sealed))}};
}
function bounds(pixels){
 if(!pixels.length)return null;
 let x=Infinity,y=Infinity,X=-1,Y=-1;
 for(const [a,b] of pixels){x=Math.min(x,a);y=Math.min(y,b);X=Math.max(X,a);Y=Math.max(Y,b);}
 return [x,y,X,Y];
}
async function context(asset){
 const {sealed:p,identity}=await source(asset);
 return {format:"pixel-puppet-motion-context",version:1,source:identity,width:p.width,height:p.height,clips:Object.keys(p.clips),layers:p.layers.map(l=>({id:l.id,role:l.role??null,anchor:l.anchor.slice(),bounds:bounds(l.pixels),variants:Object.entries(l.variants||{}).map(([name,pixels])=>({name,bounds:bounds(pixels)}))})),instructions:"Return only a pixel-puppet-motion-proposal v1 JSON object. Keep source unchanged. Add a new named clip with frames of {ms,poses}. Only existing layers/variants, integer dx/dy, boolean visible/flipX/flipY. No patch or order. Use a unique requestId. Last frame must restore the original if returnToBase is true. No image or network access.",example:{format:"pixel-puppet-motion-proposal",version:1,requestId:"replace-with-unique-id",intent:"propose-motion",source:identity,payload:{name:"new-motion",clip:{loop:true,returnToBase:true,frames:[{ms:100,poses:{}}]}},expectedOutput:"v2-asset"}};
}
function parse(raw){
 if(!bounded(raw,limit))fail("proposal size exceeds 256 KiB");
 const q=JSON.parse(raw);
 if(!exact(q,["format","version","requestId","intent","source","payload","expectedOutput"])||q.format!=="pixel-puppet-motion-proposal"||q.version!==1||!request(q.requestId)||q.intent!=="propose-motion"||q.expectedOutput!=="v2-asset")fail("invalid proposal envelope");
 if(!exact(q.source,["id","revision","originalHash","contentHash"])||!id(q.source.id)||!Number.isInteger(q.source.revision)||!/^sha256:[0-9a-f]{64}$/.test(q.source.originalHash)||!/^sha256:[0-9a-f]{64}$/.test(q.source.contentHash))fail("invalid source identity");
 const p=q.payload;
 if(!exact(p,["name","clip"])||!id(p.name)||!exact(p.clip,["loop","returnToBase","frames"])||typeof p.clip.loop!=="boolean"||typeof p.clip.returnToBase!=="boolean"||!Array.isArray(p.clip.frames)||!p.clip.frames.length||p.clip.frames.length>256)fail("invalid clip proposal");
 for(const frame of p.clip.frames){
  if(!exact(frame,["ms","poses"])||!Number.isInteger(frame.ms)||frame.ms<16||frame.ms>10000||!obj(frame.poses)||Object.keys(frame.poses).length>32)fail("invalid proposal frame");
  for(const [name,pose] of Object.entries(frame.poses)){
   if(!id(name)||!obj(pose)||Object.keys(pose).some(k=>!["dx","dy","visible","flipX","flipY","variant"].includes(k)))fail("invalid proposal pose");
   for(const [k,v] of Object.entries(pose))if(k==="variant"?!(v==="base"||id(v)):["dx","dy"].includes(k)?!Number.isInteger(v):typeof v!=="boolean")fail("invalid pose value");
  }
 }
 return q;
}
function create(now=()=>Date.now()){
 let pending=null,generation=0,busy=false;const used=new Set();
 function cancel(){generation++;pending=null;}
 async function prepare(asset,raw){
  if(busy)fail("acceptance in progress");cancel();const gen=generation;
  const q=parse(raw);if(used.has(q.requestId))fail("request already accepted");
  if(used.size>=128)fail("session acceptance limit reached");
  const s=await source(asset);
  if(Object.keys(s.identity).some(k=>s.identity[k]!==q.source[k]))fail("stale source identity");
  if(Object.hasOwn(s.sealed.clips,q.payload.name))fail("clip already exists");
  const candidate=clone(s.sealed);candidate.revision++;candidate.clips[q.payload.name]=clone(q.payload.clip);
  const portable=L.compile(candidate),c=E.compile(portable);
  const sealed=await L.seal(candidate),candidateRaw=JSON.stringify(sealed);
  if(!bounded(candidateRaw,assetLimit))fail("candidate asset size");
  const hash=await digest(candidateRaw),frames=c.clips[q.payload.name].frames;
  const summary={requestId:q.requestId,name:q.payload.name,source:s.identity,outputHash:hash,revision:sealed.revision,totalMs:frames.reduce((n,f)=>n+f.ms,0),loop:q.payload.clip.loop,returnToBase:q.payload.clip.returnToBase,frames:frames.map(f=>({ms:f.ms,changed:f.pixels.reduce((n,v,i)=>n+(v!==c.original[i]),0),pixels:Array.from(f.pixels)}))};
  if(gen!==generation)fail("preview superseded");
  pending={raw,sourceRaw:s.raw,candidateRaw,portable,summary,expires:now()+ttl};
  return clone(summary);
 }
 function check(asset,raw){
  if(!pending)fail("no prepared proposal");
  if(now()>=pending.expires){cancel();fail("preview expired");}
  if(raw!==pending.raw||JSON.stringify(asset)!==pending.sourceRaw){cancel();fail("proposal or source changed; prepare again");}
  if(used.has(pending.summary.requestId))fail("request already accepted");
  return pending;
 }
 function preview(asset,raw){return clone(check(asset,raw).portable);}
 function accept(asset,raw,apply){
  if(busy)fail("acceptance in progress");
  const p=check(asset,raw);
  if(typeof apply!=="function")fail("explicit local apply required");
  busy=true;
  try{
   if(apply(JSON.parse(p.candidateRaw))!==true)fail("local acceptance failed");
   used.add(p.summary.requestId);cancel();
   return {status:"accepted-in-editor",requestId:p.summary.requestId,clip:p.summary.name,revision:p.summary.revision,originalHash:p.summary.source.originalHash,outputHash:p.summary.outputHash,persistence:"not-saved"};
  }finally{busy=false;}
 }
 return Object.freeze({prepare,preview,accept,cancel});
}
return Object.freeze({create,context,parse});
});
