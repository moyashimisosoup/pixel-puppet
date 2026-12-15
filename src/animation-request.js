/* E27a request-bound animated v1 delivery. Reuse Core and Layers. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./core.js"),require("./layers.js"),require("./image-request.js"));else root.PuppetAnimationRequest=factory(root.PixelPuppet,root.PuppetLayers,root.PuppetImageRequest);})(globalThis,function(E,L,I){
"use strict";
const fail=m=>{throw Error(m);},enc=new TextEncoder(),limit=1024*1024;
const exact=(o,ks)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const id=s=>typeof s==="string"&&/^[a-z][a-z0-9_-]{0,39}$/.test(s)&&!["constructor","prototype","__proto__"].includes(s);
function parse(raw){if(typeof raw!=="string"||raw.length>limit||enc.encode(raw).length>limit)fail("JSON exceeds 1 MiB");return JSON.parse(raw);}
function bounded(p){const raw=JSON.stringify(p);parse(raw);return raw;}
async function digest(p){if(!globalThis.crypto?.subtle)fail("SHA-256 requires HTTPS or localhost");return "sha256:"+Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(JSON.stringify(p)))),x=>x.toString(16).padStart(2,"0")).join("");}
function request(raw){
 const q=parse(raw);
 if(!exact(q,["format","version","requestId","caller","width","height","maxColors","brief","motions"])||q.format!=="pixel-puppet-animation-request"||q.version!==1||!Array.isArray(q.motions)||q.motions.length<1||q.motions.length>8)fail("invalid animation request");
 const i=I.makeRequest({...q,kind:"custom"}),seen=new Set();
 const motions=q.motions.map(m=>{if(!exact(m,["name","loop"])||!id(m.name)||typeof m.loop!=="boolean"||seen.has(m.name))fail("invalid or duplicate motion");seen.add(m.name);return {name:m.name,loop:m.loop};});
 return {format:q.format,version:1,requestId:i.requestId,caller:i.caller,width:i.width,height:i.height,maxColors:i.maxColors,brief:i.brief,motions};
}
function makeRequest(q){return request(JSON.stringify({format:"pixel-puppet-animation-request",version:1,requestId:q.requestId,caller:q.caller,width:q.width,height:q.height,maxColors:q.maxColors,brief:q.brief,motions:q.motions}));}
async function normalize(q,source){
 q=request(bounded(q));bounded(source);
 const p=source?.version===2?L.compile(await L.seal(source)):source;
 const c=E.compile(p);
 if(c.width!==q.width||c.height!==q.height||c.palette.length>q.maxColors+1||!c.original.some(Boolean))fail("requested dimensions, colors or nonempty original not satisfied");
 const clips=Object.create(null);let total=0;
 for(const m of q.motions){
  const cl=c.clips[m.name];if(!cl||cl.loop!==m.loop)fail("missing motion or wrong loop: "+m.name);
  total+=cl.frames.length;if(total>128)fail("delivery exceeds 128 frames");
  // Reject empty frames and motion names that merely duplicate a static pose.
  if(cl.frames.some(f=>!f.pixels.some(Boolean)))fail("empty animation frame: "+m.name);
  if(!cl.frames.some(f=>f.pixels.some((v,i)=>v!==cl.frames[0].pixels[i])))fail("motion is static: "+m.name);
  clips[m.name]={loop:cl.loop,returnToBase:p.clips[m.name].returnToBase,frames:cl.frames.map(f=>({ms:f.ms,ops:[E.diff(c.original,f.pixels,c.width)]}))};
 }
 const project={version:1,width:c.width,height:c.height,palette:c.palette.map(x=>x.toLowerCase()),rows:Array.from({length:c.height},(_,y)=>Array.from(c.original.subarray(y*c.width,(y+1)*c.width),v=>v.toString(16)).join("")),parts:{},locked:[...(p.locked||[])],clips};
 E.compile(project);bounded(project);return project;
}
async function prepare(q,source){
 q=request(bounded(q));const project=await normalize(q,source);
 const result={format:"pixel-puppet-animation-result",version:1,requestId:q.requestId,requestHash:await digest(q),outputHash:await digest(project),project};
 bounded(result);return result;
}
async function verifyResult(q,raw){
 q=request(bounded(q));const r=parse(raw);
 if(!exact(r,["format","version","requestId","requestHash","outputHash","project"])||r.format!=="pixel-puppet-animation-result"||r.version!==1||r.requestId!==q.requestId||r.requestHash!==await digest(q))fail("result does not match request");
 const checked=await prepare(q,r.project);
 if(checked.outputHash!==r.outputHash||JSON.stringify(checked.project)!==JSON.stringify(r.project))fail("project hash or canonical form mismatch");
 return checked.project;
}
return Object.freeze({request,makeRequest,normalize,prepare,verifyResult,limit});
});
