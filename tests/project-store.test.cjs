"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),S=require("../src/project-store.js");
// In-memory store with the same save rules as the IndexedDB one; that one is covered by tests/browser/autosave.cjs.
function memory(){
 const works=new Map();let n=0;
 return {works,log:[],error:null,async save({id,kind,revision,title,data}){
  if(this.error)throw this.error;
  if(id&&works.get(id)?.revision!==revision)throw Object.assign(Error("conflict"),{code:"conflict"});
  const w={id:id||"w"+ ++n,kind,revision:id?revision+1:1,title,data,updatedAt:1};works.set(w.id,w);this.log.push(w);return w;
 }};
}
function setup(store=memory()){
 let value=0,fire=null,busy=false,gate=null;const states=[];
 const auto=S.autosave({store:Promise.resolve(store),kind:"drawing",signature:()=>[value],capture:()=>{if(busy)return null;const shot={title:"t",data:value};return gate?gate.then(()=>shot):shot;},
  onState:s=>states.push(s),setTimer:f=>{fire=f;return 1;},clearTimer:()=>{fire=null;}});
 return {store,auto,states,set:v=>{value=v;auto.notify();},setBusy:v=>{busy=v;},setGate:g=>{gate=g;},scheduled:()=>!!fire,async tick(){const f=fire;fire=null;f?.();await new Promise(r=>setImmediate(r));}};
}
test("autosave writes one second after the first change and not without a change",async()=>{
 const t=setup();t.auto.notify();assert.equal(t.scheduled(),false);
 t.set(1);t.set(2);assert.equal(t.auto.unsaved(),true);await t.tick();
 assert.deepEqual(t.store.log.map(w=>[w.id,w.revision,w.data]),[["w1",1,2]]);assert.equal(t.auto.unsaved(),false);assert.equal(t.states.at(-1),"saved");
 t.set(3);await t.tick();assert.deepEqual([t.store.log[1].id,t.store.log[1].revision],["w1",2]);
});
test("returning to the saved content cancels the pending save",async()=>{
 const t=setup();t.set(1);await t.tick();t.set(2);t.set(1);
 assert.equal(t.scheduled(),false);assert.equal(t.states.at(-1),"clean");assert.equal(await t.auto.flush(),true);assert.equal(t.store.log.length,1);
});
test("an edit made while saving stays unsaved until the next save",async()=>{
 const t=setup();let release;t.setGate(new Promise(r=>{release=r;}));
 t.set(1);await t.tick();t.set(2);t.setGate(null);release();await new Promise(r=>setImmediate(r));
 assert.equal(t.store.log[0].data,1);assert.equal(t.auto.unsaved(),true);assert.equal(t.scheduled(),true);
 assert.equal(await t.auto.flush(),true);assert.equal(t.store.log[1].data,2);
});
test("a project changed elsewhere is saved as a separate copy, never overwritten",async()=>{
 const store=memory(),a=setup(store),b=setup(store);a.set(1);await a.tick();
 b.auto.adopt(store.works.get("w1"));a.set(5);await a.tick();b.set(9);await b.tick();
 assert.equal(store.works.get("w1").data,5);assert.equal(store.works.get("w2").data,9);assert.equal(b.states.at(-1),"forked");
 b.set(10);await b.tick();assert.equal(store.works.get("w2").revision,2);
});
test("failures keep the edit unsaved, unfinished edits wait, and detach starts a new project",async()=>{
 const t=setup();t.store.error=Object.assign(Error("full"),{name:"QuotaExceededError"});t.set(1);
 assert.equal(await t.auto.flush(),false);assert.equal(t.auto.unsaved(),true);assert.equal(t.states.at(-1),"error");
 t.store.error=null;t.setBusy(true);assert.equal(await t.auto.flush(),false);assert.equal(t.store.log.length,0);assert.equal(t.scheduled(),true);
 t.setBusy(false);assert.equal(await t.auto.flush(),true);
 t.auto.detach(false);assert.equal(t.auto.unsaved(),false);t.set(2);await t.tick();assert.equal(t.store.log.at(-1).id,"w2");
 t.auto.detach(true);assert.equal(t.auto.unsaved(),true);await t.tick();assert.equal(t.store.log.at(-1).id,"w3");
 t.auto.adopt(t.store.works.get("w1"),true);await t.tick();assert.deepEqual([t.store.log.at(-1).id,t.store.log.at(-1).revision],["w1",2]);
});
test("switching projects during a save stores the old content under the old project",async()=>{
 const t=setup();t.set(1);await t.tick();t.set(2);const pending=t.auto.flush();t.auto.detach(false);await pending;
 assert.deepEqual([t.store.works.get("w1").data,t.store.works.size],[2,1]);assert.equal(t.auto.current().id,null);
});
