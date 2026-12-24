/* Asset library storage (IndexedDB). No network. A write succeeds only when the library is still the one that was read. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.PuppetLibraryStore=factory();})(globalThis,function(){
"use strict";
const DB="pixel-puppet-library",KEY="current",LIMIT=32*1024*1024;
const fail=message=>{throw Error(message);};
const bytes=registry=>new TextEncoder().encode(JSON.stringify(registry)).length;
function open(idb=globalThis.indexedDB){
 return new Promise((ok,no)=>{
  if(!idb){no(Error("IndexedDB is not available"));return;}
  const r=idb.open(DB,1);
  r.onupgradeneeded=()=>r.result.createObjectStore("registry");
  r.onerror=()=>no(r.error);r.onblocked=()=>no(Error("IndexedDB is blocked"));
  r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>db.close();ok(api(db));};
 });
}
function api(db){
 return Object.freeze({
  // {revision,registry}, or null when nothing was ever stored here.
  read(){return new Promise((ok,no)=>{const tx=db.transaction("registry","readonly"),r=tx.objectStore("registry").get(KEY);tx.oncomplete=()=>ok(r.result??null);tx.onabort=()=>no(tx.error||Error("transaction aborted"));});},
  // revision: the one returned by read(), or 0 for the first write. Compared and written in one transaction.
  async write(registry,revision){
   if(bytes(registry)>LIMIT)fail("library exceeds 32 MiB");
   return new Promise((ok,no)=>{
    const tx=db.transaction("registry","readwrite"),store=tx.objectStore("registry"),r=store.get(KEY);let error=null;
    tx.oncomplete=()=>ok(revision+1);tx.onabort=()=>no(error||tx.error||Error("transaction aborted"));
    r.onsuccess=()=>{
     if((r.result?.revision??0)!==revision){error=Error("library changed elsewhere");error.code="conflict";tx.abort();return;}
     try{store.put({revision:revision+1,registry},KEY);}catch(e){error=e;tx.abort();}
    };
   });
  }
 });
}
/*
 * Reads the library. On the first use, copies the older localStorage library (legacy() returns it or null); the older
 * data itself is left untouched. check() must reject invalid data, so a damaged older library is never copied.
 */
async function load(db,legacy,check){
 let found=await db.read();
 if(found)return {...found,imported:0};
 const old=legacy();
 if(!old)return {revision:0,registry:null,imported:0};
 await check(old);
 try{return {revision:await db.write(old,0),registry:old,imported:old.entries.length};}
 catch(e){if(e.code!=="conflict")throw e;found=await db.read();return {...found,imported:0};}
}
return Object.freeze({open,load,bytes,LIMIT});
});
