/* Explicit local checkpoint slots. No network, or storage outside named slots. Autosave lives in project-store.js. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.PuppetCheckpoint=factory();})(globalThis,function(){
"use strict";
const LIMIT=4*1024*1024;
const key=slot=>{if(!["drawing","drawing-work","motion","motion-work","library"].includes(slot))throw Error("unknown checkpoint slot");return "pixel-puppet:checkpoint:v1:"+slot;};
function store(storage,slot,asset){
 const k=key(slot),data=JSON.stringify({format:1,slot,asset});
 if(new TextEncoder().encode(data).length>LIMIT)throw Error("checkpoint exceeds 4 MiB");
 storage.setItem(k,data);
 if(storage.getItem(k)!==data)throw Error("checkpoint readback failed");
}
function read(storage,slot){
 const raw=storage.getItem(key(slot));if(raw===null)return null;
 if(new TextEncoder().encode(raw).length>LIMIT)throw Error("checkpoint exceeds 4 MiB");
 const v=JSON.parse(raw);
 if(v?.format!==1||v.slot!==slot||!v.asset||typeof v.asset!=="object")throw Error("invalid checkpoint");
 return v.asset;
}
function clear(storage,slot){storage.removeItem(key(slot));}
return Object.freeze({store,read,clear});
});
