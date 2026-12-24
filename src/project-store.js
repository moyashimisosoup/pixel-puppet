/* Local project storage (IndexedDB) and autosave timing. No network. Saves never overwrite a revision this editor has not seen. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.PuppetProjectStore=factory();})(globalThis,function(){
"use strict";
const DB="pixel-puppet-projects",KEEP=5,KINDS=["drawing","motion"];
const fail=(message,code)=>{throw Object.assign(Error(message),code?{code}:{});};
const checkKind=k=>{if(!KINDS.includes(k))fail("unknown project kind");};
const newId=()=>Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
const done=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
function open(idb=globalThis.indexedDB){
 return new Promise((ok,no)=>{
  if(!idb){no(Error("IndexedDB is not available"));return;}
  const r=idb.open(DB,1);
  // works: small list entries. versions: full data, latest KEEP revisions per work.
  r.onupgradeneeded=()=>{const db=r.result;db.createObjectStore("works",{keyPath:"id"});db.createObjectStore("versions",{keyPath:["id","revision"]});db.createObjectStore("meta");};
  r.onerror=()=>no(r.error);r.onblocked=()=>no(Error("IndexedDB is blocked"));
  r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>db.close();ok(api(db));};
 });
}
function api(db){
 const range=(id,to)=>IDBKeyRange.bound([id,0],[id,to]);
 // Resolve only after the transaction commits; a quota error can arrive after the last request succeeded.
 const run=(stores,mode,fn)=>new Promise((ok,no)=>{
  const tx=db.transaction(stores,mode);let result,error;
  tx.oncomplete=()=>ok(result);tx.onabort=()=>no(error||tx.error||Error("transaction aborted"));
  Promise.resolve(fn(tx)).then(v=>{result=v;},e=>{error=e;try{tx.abort();}catch{no(e);}});
 });
 return Object.freeze({
  save({id,kind,revision,title,data}){
   checkKind(kind);
   return run(["works","versions"],"readwrite",async tx=>{
    const works=tx.objectStore("works"),versions=tx.objectStore("versions");
    if(id){const old=await done(works.get(id));if(!old||old.kind!==kind||old.revision!==revision)fail("another editor saved this project","conflict");}
    const work={id:id||newId(),kind,revision:id?revision+1:1,title:String(title||""),updatedAt:Date.now()};
    works.put(work);versions.put({id:work.id,revision:work.revision,savedAt:work.updatedAt,data});
    if(work.revision>KEEP)versions.delete(range(work.id,work.revision-KEEP));
    return work;
   });
  },
  async list(kind){checkKind(kind);const all=await run(["works"],"readonly",tx=>done(tx.objectStore("works").getAll()));return all.filter(w=>w.kind===kind).sort((a,b)=>b.updatedAt-a.updatedAt);},
  async versions(id){const all=await run(["versions"],"readonly",tx=>done(tx.objectStore("versions").getAll(range(id,Infinity))));return all.map(({revision,savedAt})=>({revision,savedAt})).sort((a,b)=>b.revision-a.revision);},
  load(id,revision){return run(["versions"],"readonly",async tx=>(await done(tx.objectStore("versions").get([id,revision])))?.data??null);},
  remove(id){return run(["works","versions"],"readwrite",tx=>{tx.objectStore("works").delete(id);tx.objectStore("versions").delete(range(id,Infinity));});},
  getMeta(key){return run(["meta"],"readonly",tx=>done(tx.objectStore("meta").get(key)));},
  setMeta(key,value){return run(["meta"],"readwrite",tx=>{tx.objectStore("meta").put(value,key);});}
 });
}
/*
 * signature(): cheap array identifying the current content. capture(): takes its snapshot synchronously, then may
 * finish asynchronously; returns {title,data} or null while an edit is in progress.
 */
function autosave({store,kind,signature,capture,onState=()=>{},onWork=()=>{},delay=1000,setTimer=setTimeout,clearTimer=clearTimeout}){
 checkKind(kind);
 let work={id:null,revision:0},saved=signature(),timer=null,running=null,broken=false;
 const same=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
 const dirty=()=>!same(signature(),saved);
 function schedule(){if(timer===null)timer=setTimer(()=>{timer=null;save();},delay);}
 function cancel(){if(timer!==null){clearTimer(timer);timer=null;}}
 async function write(){
  const target=work,sig=signature();let state="saved";
  try{
   onState("saving");
   const shot=await capture();if(!shot){schedule();return false;}
   let entry;const record={kind,title:shot.title,data:shot.data},db=await store;
   try{entry=await db.save({...record,id:target.id,revision:target.revision});}
   catch(e){if(e.code!=="conflict")throw e;entry=await db.save({...record,id:null,revision:0});state="forked";}
   target.id=entry.id;target.revision=entry.revision;
   if(target===work){saved=sig;broken=false;onWork(entry);onState(dirty()?"pending":state,entry);if(dirty())schedule();}
   return true;
  }catch(e){if(target===work){broken=true;onState("error",e);}return false;}
  finally{if(target!==work)onState(dirty()?"pending":"idle");}
 }
 async function save(){
  while(running)await running;
  cancel();if(!dirty())return true;
  running=write();
  try{return await running;}finally{running=null;}
 }
 return Object.freeze({
  notify(){
   if(dirty()){if(!broken)onState("pending");schedule();}
   // Undo followed by redo can lead back to the saved content.
   else if(timer!==null){cancel();broken=false;onState("clean");}
  },
  // Saves everything up to now. Returns false when something is still unsaved.
  async flush(){for(let i=0;i<3&&dirty();i++)if(!await save())return false;return !dirty();},
  unsaved(){return dirty();},
  current(){return {...work};},
  // changed=true: the content on screen differs from the latest revision (an older version was opened).
  adopt(entry,changed){cancel();work={id:entry.id,revision:entry.revision};saved=changed?null:signature();broken=false;onWork(entry);if(changed)schedule();},
  // Start a separate project. keep=true: the content now on screen must be saved even without a further edit.
  detach(keep){cancel();work={id:null,revision:0};broken=false;saved=keep?null:signature();onWork(null);if(keep)schedule();}
 });
}
return Object.freeze({open,autosave,KEEP});
});
