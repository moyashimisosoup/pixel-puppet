"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),S=require("../src/library-store.js");
// The IndexedDB part is covered by tests/browser/library-storage.cjs.
const library={version:1,entries:[{key:"a"}]},newer={version:1,entries:[]};
function memory(record=null){return {record,async read(){return this.record;},async write(registry,revision){if((this.record?.revision??0)!==revision)throw Object.assign(Error("changed"),{code:"conflict"});this.record={revision:revision+1,registry};return revision+1;}};}
test("older library is checked, copied once and never read again",async()=>{
 const db=memory();let checked=0;const check=async()=>{checked++;};
 assert.deepEqual(await S.load(db,()=>library,check),{revision:1,registry:library,imported:1});assert.equal(checked,1);
 assert.deepEqual(await S.load(db,()=>{throw Error("must not be read");},check),{revision:1,registry:library,imported:0});
 assert.deepEqual(await S.load(memory(),()=>null,check),{revision:0,registry:null,imported:0});
});
test("a damaged older library is not copied, and a copy made by another tab wins",async()=>{
 const db=memory();await assert.rejects(S.load(db,()=>library,async()=>{throw Error("damaged");}),/damaged/);assert.equal(db.record,null);
 const raced=await S.load(db,()=>library,async()=>{db.record={revision:3,registry:newer};});assert.deepEqual(raced,{revision:3,registry:newer,imported:0});
 const broken=memory();broken.write=async()=>{throw Error("full");};await assert.rejects(S.load(broken,()=>library,async()=>{}),/full/);
});
test("size limit is measured in UTF-8 bytes",()=>{assert.equal(S.bytes("あ"),5);assert.equal(S.LIMIT,33554432);});
