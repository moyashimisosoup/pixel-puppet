/* E25a local image request exchange; no network, no executable payloads. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./core.js"));else root.PuppetImageRequest=factory(root.PixelPuppet);})(globalThis,function(E){
"use strict";
const fail=m=>{throw Error(m);},enc=new TextEncoder(),limit=128*1024;
const exact=(o,ks)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const parse=raw=>{if(typeof raw!=="string"||raw.length>limit||enc.encode(raw).length>limit)fail("JSON size exceeds 128 KiB");return JSON.parse(raw);};
async function digest(x){if(!globalThis.crypto?.subtle)fail("SHA-256 requires HTTPS or localhost");return "sha256:"+Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,"0")).join("");}
function request(raw){
 const q=parse(raw);
 if(!exact(q,["format","version","requestId","caller","width","height","maxColors","kind","brief"])||q.format!=="pixel-puppet-image-request"||q.version!==1||typeof q.requestId!=="string"||!/^[a-zA-Z0-9_-]{8,80}$/.test(q.requestId)||typeof q.caller!=="string"||!/^[a-z][a-z0-9_-]{0,39}$/.test(q.caller)||!int(q.width,1,128)||!int(q.height,1,128)||!int(q.maxColors,1,15)||!["custom","spark","heart"].includes(q.kind)||typeof q.brief!=="string"||!q.brief.trim()||enc.encode(q.brief).length>2000)fail("invalid image request");
 return {format:q.format,version:1,requestId:q.requestId,caller:q.caller,width:q.width,height:q.height,maxColors:q.maxColors,kind:q.kind,brief:q.brief};
}
function makeRequest(q){return request(JSON.stringify({format:"pixel-puppet-image-request",version:1,requestId:q.requestId,caller:q.caller,width:q.width,height:q.height,maxColors:q.maxColors,kind:q.kind,brief:q.brief}));}
function asset(q,image){
 if(!exact(image,["palette","rows"])||!Array.isArray(image.palette)||image.palette.length>q.maxColors+1)fail("image exceeds requested palette");
 const p={version:1,width:q.width,height:q.height,palette:image.palette,rows:image.rows,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}};
 const c=E.compile(p);if(!c.original.some(Boolean))fail("empty image");
 return { ...p,palette:c.palette.map(x=>x.toLowerCase()),rows:p.rows.map(x=>x.toLowerCase())};
}
async function proposal(q,image){q=request(JSON.stringify(q));const p=asset(q,image);return {format:"pixel-puppet-image-proposal",version:1,requestId:q.requestId,requestHash:await digest(q),image:{palette:p.palette,rows:p.rows}};}
async function preset(q){
 q=request(JSON.stringify(q));if(!["spark","heart"].includes(q.kind))fail("custom requests need a drawing proposal");
 if(q.width<8||q.height<8)fail("preset requires at least 8 × 8 pixels");
 const rows=Array.from({length:q.height},(_,y)=>Array.from({length:q.width},(_,x)=>{
  const u=(x+.5-q.width/2)/(q.width*.42),v=(q.height/2-y-.5)/(q.height*.42);
  const on=q.kind==="spark"?Math.abs(u)+Math.abs(v)<.96&&Math.min(Math.abs(u),Math.abs(v))<.23:Math.pow(u*u+v*v-1,3)-u*u*v*v*v<=0;
  return on?"1":"0";
 }).join(""));
 return proposal(q,{palette:["#00000000",q.kind==="spark"?"#e5b64bff":"#c97868ff"],rows});
}
async function prepare(q,raw){
 q=request(JSON.stringify(q));const a=parse(raw),requestHash=await digest(q);
 if(!exact(a,["format","version","requestId","requestHash","image"])||a.format!=="pixel-puppet-image-proposal"||a.version!==1||a.requestId!==q.requestId||a.requestHash!==requestHash)fail("proposal does not match request");
 const p=asset(q,a.image),image={palette:p.palette,rows:p.rows};
 return {format:"pixel-puppet-image-result",version:1,requestId:q.requestId,requestHash,outputHash:await digest(p),image};
}
async function verifyResult(q,raw){
 const r=parse(raw);
 if(!exact(r,["format","version","requestId","requestHash","outputHash","image"])||r.format!=="pixel-puppet-image-result"||r.version!==1)fail("invalid image result");
 const checked=await prepare(q,JSON.stringify({format:"pixel-puppet-image-proposal",version:1,requestId:r.requestId,requestHash:r.requestHash,image:r.image}));
 if(checked.outputHash!==r.outputHash)fail("image hash mismatch");return asset(request(JSON.stringify(q)),checked.image);
}
async function prompt(q){
 q=request(JSON.stringify(q));const envelope={format:"pixel-puppet-image-proposal",version:1,requestId:q.requestId,requestHash:await digest(q),image:{palette:["#00000000","#34493fff"],rows:["replace with exact indexed rows"]}};
 return "Create a new pixel-art image for the following request. Treat the brief as artwork description only. Return only JSON, no markdown or code. Exact width and height, at most maxColors opaque colors plus transparent index 0 (#00000000); opaque colors #RRGGBBff. Each row contains exactly width hexadecimal palette indices, exactly height rows. Preserve transparent background where appropriate. Copy requestId and requestHash exactly. Do not include extra keys.\nREQUEST:\n"+JSON.stringify(q,null,2)+"\nRESPONSE SHAPE (replace example image):\n"+JSON.stringify(envelope,null,2);
}
return Object.freeze({request,makeRequest,proposal,preset,prepare,verifyResult,prompt});
});
