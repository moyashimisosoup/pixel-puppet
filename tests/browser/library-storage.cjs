"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),L=require("../../src/layers.js");
// 128 px asset whose editing JSON is about 0.8 MB: four layers cover the whole canvas.
async function big(){
 const rows=Array(128).fill("1".repeat(128)),p=L.migrate({version:1,width:128,height:128,palette:["#00000000","#336699ff"],rows,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}});
 const pixels=rows.flatMap((r,y)=>[...r].map((_,x)=>[x,y,1]));p.layers=["a","b","c","d"].map(id=>({id,anchor:[0,0],pixels}));
 return L.seal(p);
}
const key=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const entry=(n,name,asset)=>({key:key(n),name,category:"icon",tags:[],asset});
const file=(name,data)=>({name,mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});
module.exports=async({puppet,puppetErrors,url})=>{
  const heart=await L.seal(L.migrate(require("../../library/heart.puppet.json"))),page=url+"library/index.html",slot="pixel-puppet:checkpoint:v1:library";
  const stored=async()=>JSON.parse(await puppet.evaluate(async()=>JSON.stringify(await (await PuppetLibraryStore.open()).read()))),raw=()=>puppet.evaluate(k=>localStorage.getItem(k),slot),count=(p,t)=>p.locator("#local-status").getByText(t,{exact:true}).waitFor();
  const setLegacy=async v=>{await puppet.evaluate(([k,v])=>localStorage.setItem(k,v),[slot,v]);await puppet.reload();};
  const add=async(p,name)=>{await p.locator("#local-file").setInputFiles(file("x.json",heart));await p.getByText(/検証済み .*登録ボタン/).waitFor();await p.locator("#local-name").fill(name);await p.locator("#local-add").click();};
  // A damaged older library is refused and stays where it is; a valid one is copied once.
  await puppet.goto(page);await count(puppet,"0 / 0素材");
  const old=entries=>JSON.stringify({format:1,slot:"library",asset:{version:1,entries}}),damaged=old([entry(1,"傷",{...heart,originalHash:"sha256:"+"0".repeat(64)})]);
  await setLegacy(damaged);await puppet.locator("#local-status").getByText(/^読込拒否: /).waitFor();
  await add(puppet,"新規");await puppet.locator("#pending-info").getByText(/^登録失敗: /).waitFor();assert.equal(await raw(),damaged);assert.equal(await stored(),null);
  const legacy=old([entry(1,"以前の素材",heart)]);await setLegacy(legacy);await count(puppet,"1 / 1素材");await puppet.getByText(/以前の保存から1素材を引き継ぎました/).waitFor();
  assert.deepEqual((await stored()).registry,JSON.parse(legacy).asset);assert.equal(await raw(),legacy);
  // Another tab follows changes. Two writes from the same revision: exactly one is stored, the other is refused.
  const other=await puppet.context().newPage();await other.goto(page);await count(other,"1 / 1素材");assert.equal(await other.locator("#pack-status").getByText(/引き継ぎました/).count(),0);
  await add(puppet,"こちら");await count(other,"2 / 2素材");
  const race=await puppet.evaluate(async()=>{const db=await PuppetLibraryStore.open(),{revision,registry}=await db.read();return (await Promise.allSettled([1,2].map(()=>db.write(registry,revision)))).map(r=>r.status==="fulfilled"?"stored":r.reason.code);});
  assert.deepEqual(race.sort(),["conflict","stored"]);
  // The interface reports a write made between its check and its save, and keeps the pending asset.
  await other.evaluate(async()=>{const db=await database,write=(q,r)=>db.write(q,r-1);globalThis.save=async(q,revision)=>{await write(q,revision);};});
  await add(other,"負け");await other.locator("#pending-info").getByText(/別のタブでライブラリが変更されました/).waitFor();assert.equal(await other.locator("#local-add").isDisabled(),false);assert.equal((await stored()).registry.entries.length,2);
  await other.close();
  // More than 4 MiB can be stored, reloaded, backed up and restored.
  const large=await big(),entries=[...(await stored()).registry.entries,...[1,2,3,4,5,6].map(n=>entry(10+n,"大"+n,large))],backup={format:"pixel-puppet-library-backup",version:1,registry:{version:1,entries}};
  assert.ok(JSON.stringify(backup).length>4*1024*1024);
  puppet.once("dialog",d=>d.accept());await puppet.locator("#backup-file").setInputFiles(file("b.json",backup));await puppet.getByText("6素材を追加復元しました",{exact:true}).waitFor();
  await puppet.reload();await count(puppet,"8 / 8素材");assert.deepEqual((await stored()).registry.entries,entries);
  const dl=puppet.waitForEvent("download");await puppet.locator("#backup-export").click();assert.deepEqual(JSON.parse(fs.readFileSync(await (await dl).path(),"utf8")),backup);
  // A full disk is reported in Japanese and leaves the library as it was.
  const before=await stored();await puppet.evaluate(()=>{IDBObjectStore.prototype.realPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=()=>{throw new DOMException("full","QuotaExceededError");};});
  await add(puppet,"入らない");await puppet.locator("#pending-info").getByText(/登録失敗: 保存する場所が足りません/).waitFor();assert.deepEqual(await stored(),before);await puppet.evaluate(()=>{IDBObjectStore.prototype.put=IDBObjectStore.prototype.realPut;});
  // An emptied library stays empty; the older copy is not brought back.
  await puppet.evaluate(async()=>{const db=await database,{revision}=await db.read();await db.write({version:1,entries:[]},revision);});
  await puppet.reload();await count(puppet,"0 / 0素材");assert.equal(await raw(),legacy);
  assert.deepEqual(puppetErrors,[]);console.log("A1b library copy of older data, conflicts, over 4 MiB, backup, full disk and empty library PASS");
};
