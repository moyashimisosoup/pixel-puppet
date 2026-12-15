/* E25b browser popup exchange; explicit trusted origins, no wildcard target. */
(function(root){ "use strict";
const B=root.PuppetImageRequest,fail=m=>{throw Error(m);};
const channel="pixel-puppet-image-link-v1",nonceOk=v=>typeof v==="string"&&/^[a-f0-9-]{36}$/.test(v),limit=128*1024;
function safe(url){const u=new URL(url);if(u.username||u.password||!(u.protocol==="https:"||(u.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(u.hostname))))fail("HTTPS or loopback required");return u;}
function valid(e,peer,origin,nonce){const m=e.data;return e.source===peer&&e.origin===origin&&m&&typeof m==="object"&&m.channel===channel&&m.nonce===nonce;}
const msg=(nonce,type,raw)=>({channel,nonce,type,raw});
function connect(request,creatorUrl,handlers={},codec=B){
 const q=codec.request(JSON.stringify(request)),max=codec.limit??limit,url=safe(creatorUrl),origin=url.origin,nonce=crypto.randomUUID();
 safe(location.origin);url.hash=new URLSearchParams({pixelLink:nonce,callerOrigin:location.origin}).toString();
 let popup=null,live=true,sent=false,checking=false,done=false;
 const status=s=>handlers.onStatus?.(s);
 function dispose(){live=false;root.removeEventListener("message",receive);}
 async function receive(e){
  if(!live||!valid(e,popup,origin,nonce))return;
  const m=e.data;
  if(m.type==="ready"&&!sent){sent=true;popup.postMessage(msg(nonce,"request",JSON.stringify(q)),origin);status("request-sent");}
  else if(m.type==="result"&&sent&&!done&&!checking&&typeof m.raw==="string"&&m.raw.length<=max){
   checking=true;try{const p=await codec.verifyResult(q,m.raw);if(!live)return;done=true;handlers.onResult?.(p,JSON.parse(m.raw));popup.postMessage(msg(nonce,"ack",q.requestId),origin);status("verified");}catch(e){if(live)status("rejected: "+e.message);}finally{checking=false;}
  }
 }
 root.addEventListener("message",receive);
 try{popup=root.open(url.href,"_blank");if(!popup)fail("popup blocked; use file exchange");}catch(e){dispose();throw e;}
 status("opened");return Object.freeze({dispose});
}
function listen(handlers={},codec=B){
 const max=codec.limit??limit;
 const args=new URLSearchParams(location.hash.slice(1)),nonce=args.get("pixelLink"),rawOrigin=args.get("callerOrigin");
 if(!nonce||!rawOrigin)return null;
 const origin=safe(rawOrigin).origin;if(origin!==rawOrigin||!nonceOk(nonce)||!root.opener)fail("invalid or unavailable caller; use file exchange");
 const peer=root.opener;let q=null,live=true,sent=false;const status=s=>handlers.onStatus?.(s);
 function dispose(){live=false;root.removeEventListener("message",receive);}
 function receive(e){
  if(!live||!valid(e,peer,origin,nonce))return;const m=e.data;
  if(m.type==="request"&&!q&&typeof m.raw==="string"&&m.raw.length<=max){
   try{q=codec.request(m.raw);handlers.onRequest?.(m.raw,origin);status("request-received");}catch(e){q=null;status("rejected: "+e.message);}
  }else if(m.type==="ack"&&sent&&q&&m.raw===q.requestId){status("verified");}
 }
 root.addEventListener("message",receive);peer.postMessage(msg(nonce,"ready",null),origin);
 return Object.freeze({origin,dispose,matches(request){return live&&q&&JSON.stringify(q)===JSON.stringify(request);},async send(result,stillApproved){if(typeof stillApproved!=="function"||!stillApproved())fail("approval changed");if(!live||!q||sent)fail("no active request or already sent");const raw=JSON.stringify(result);await codec.verifyResult(q,raw);if(!stillApproved())fail("approval changed");if(!live||sent||peer.closed)fail("caller unavailable; use result file");peer.postMessage(msg(nonce,"result",raw),origin);sent=true;status("result-sent");}});
}
root.PuppetImageLink=Object.freeze({connect,listen});
})(globalThis);
