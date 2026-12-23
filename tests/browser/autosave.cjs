"use strict";
const assert=require("node:assert/strict"),helpers=require("./helpers.cjs");
const INK=[40,59,54,255],NONE=[0,0,0,0];
module.exports=async({puppet,url,browser})=>{
  const {readPixel,saved}=helpers(puppet),drawing=url+"studio/index.html";
  const count=()=>puppet.locator("#resume-work option").count(),restored=page=>page.getByText("前回の続きを開きました。").waitFor();
  const leaveBlocked=()=>puppet.evaluate(()=>!dispatchEvent(new Event("beforeunload",{cancelable:true})));
  // A stroke, its history and the tool survive a reload two seconds later.
  await puppet.goto(drawing);assert.equal(await leaveBlocked(),false);
  await puppet.locator("#board").focus();await puppet.keyboard.press("Space");await puppet.keyboard.press("ArrowRight");await puppet.keyboard.press("Space");await puppet.locator("#undo").click();
  assert.equal(await leaveBlocked(),true);await saved();assert.equal(await leaveBlocked(),false);
  await puppet.reload();await restored(puppet);
  assert.deepEqual(await readPixel(0,0),INK);assert.deepEqual(await readPixel(1,0),NONE);
  await puppet.locator("#redo").click();assert.deepEqual(await readPixel(1,0),INK);
  // Draw -> animate -> draw -> animate without waiting for the timer.
  await puppet.locator("#send-motion").click();await puppet.getByText("描画した原画を転送しました。").waitFor();
  const board=puppet.locator("#mask-board"),box=await board.boundingBox();await board.click({position:{x:box.width*.5/16,y:box.height*.5/16}});
  await puppet.locator("#part-id").fill("ear");await puppet.locator("#add-part").click();await puppet.locator("#add-clip").click();await puppet.locator("#dy").fill("1");
  await puppet.getByRole("button",{name:"描く",exact:true}).click();await restored(puppet);
  assert.deepEqual(await readPixel(0,0),INK);assert.deepEqual(await readPixel(1,0),INK);
  await puppet.getByRole("button",{name:"動き",exact:true}).click();await restored(puppet);
  assert.equal(await puppet.locator("#layer").inputValue(),"ear");assert.equal(await puppet.locator("#clip").inputValue(),"wave");assert.equal(await puppet.locator("#dy").inputValue(),"1");
  await puppet.locator("#motion-undo").click();assert.equal(await puppet.locator("#dy").inputValue(),"0");await puppet.locator("#motion-redo").click();
  await saved();await puppet.reload();await restored(puppet);assert.equal(await puppet.locator("#dy").inputValue(),"1");assert.equal(await puppet.locator("#motion-undo").isEnabled(),true);
  // Looking at a built-in sample does not add a project.
  const motions=await count();await puppet.locator("#practice-cat").click();await puppet.getByText("素材を読み込みました",{exact:true}).waitFor();await puppet.waitForTimeout(1500);assert.equal(await count(),motions);
  console.log("A1 autosave: reload, draw/motion round trip, history and leave guard PASS");

  // "New" asks only when there is a drawing, and the old one stays available.
  await puppet.goto(drawing);await restored(puppet);
  puppet.once("dialog",d=>d.dismiss());await puppet.locator("#new").click();assert.deepEqual(await readPixel(0,0),INK);
  puppet.once("dialog",d=>d.accept());await puppet.locator("#new").click();assert.deepEqual(await readPixel(0,0),NONE);
  let asked=0;const ask=d=>{asked++;d.accept();};puppet.on("dialog",ask);await puppet.locator("#new").click();puppet.off("dialog",ask);assert.equal(asked,0);
  await puppet.locator("#resume-toggle").click();await puppet.locator("#resume-open").click();await puppet.getByText("保存した作品を開きました。").waitFor();assert.deepEqual(await readPixel(0,0),INK);
  // Five versions remain, and an older one can be opened again.
  for(let y=1;y<=6;y++){await puppet.locator("#board").focus();await puppet.keyboard.press("ArrowDown");await puppet.keyboard.press("Space");await saved();}
  await puppet.waitForFunction(()=>document.querySelectorAll("#resume-version option").length===5);
  const cursor=(await puppet.locator("#coord").textContent()).split(", ").map(Number);assert.deepEqual(await readPixel(...cursor),INK);
  await puppet.locator("#resume-version").selectOption({index:1});await puppet.locator("#resume-open").click();await puppet.waitForFunction(p=>document.getElementById("preview").getContext("2d").getImageData(...p,1,1).data[3]===0,cursor);
  await saved();assert.equal(await count(),1);
  console.log("A1 saved projects: new drawing guard, reopening and five versions PASS");

  // The same project in two tabs: the later save becomes a separate project.
  const other=await puppet.context().newPage();
  try{
   const id=await puppet.evaluate(()=>sessionStorage.getItem("pixel-puppet:work:drawing"));assert.ok(id);
   await other.goto(drawing);assert.equal(await other.locator("#resume-body").evaluate(e=>!e.hidden),true);
   await other.evaluate(v=>sessionStorage.setItem("pixel-puppet:work:drawing",v),id);await other.reload();await restored(other);
   await puppet.locator("#flip-x").click();await saved();
   await other.locator("#flip-y").click();await other.getByText(/別の作品として保存しました/).waitFor();
   const stored=await other.evaluate(async()=>{const s=await PuppetProjectStore.open(),out=[];for(const w of await s.list("drawing"))out.push([w.id,(await s.load(w.id,w.revision)).history.current.rows.join("/")]);return out;});
   assert.equal(stored.length,2);assert.notEqual(stored[0][1],stored[1][1]);
   const [x,y]=[15,0],live=await readPixel(x,y);await puppet.reload();await restored(puppet);assert.deepEqual(await readPixel(x,y),live);assert.deepEqual(live,INK);
  }finally{await other.close();}
  puppet.once("dialog",d=>d.accept());await puppet.locator("#resume-toggle").click();await puppet.locator("#resume-delete").click();await puppet.getByText("保存した作品を削除しました。").waitFor();
  await puppet.waitForFunction(()=>document.querySelectorAll("#resume-work option").length===1);
  // Storage errors are shown in Japanese and keep the leave guard on.
  await puppet.evaluate(()=>{window.realPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=()=>{throw new DOMException("full","QuotaExceededError");};});
  await puppet.locator("#flip-y").click();await puppet.getByText(/保存する場所が足りません。ファイルに保存/).waitFor();assert.equal(await leaveBlocked(),true);
  await puppet.evaluate(()=>{IDBObjectStore.prototype.put=window.realPut;});await puppet.locator("#flip-x").click();await saved();
  console.log("A1 conflict copy, deletion and storage-full message PASS");

  // Older explicit saves are copied into the list once; the originals stay. Unreadable ones are left alone.
  const context=await browser.newContext();
  try{
   const page=await context.newPage();await page.goto(url+"examples/import.html");
   const c08=require("../../examples/c08.json"),raw=await page.evaluate(asset=>{const v=JSON.stringify({format:1,slot:"drawing",asset});localStorage.setItem("pixel-puppet:checkpoint:v1:drawing",v);localStorage.setItem("pixel-puppet:checkpoint:v1:drawing-work",'{"format":1,"slot":"drawing-work","asset":{"version":9}}');return v;},c08);
   await page.goto(drawing);await page.waitForFunction(()=>document.querySelectorAll("#resume-work option").length===1);
   await page.locator("#resume-open").click();await page.getByText("保存した作品を開きました。").waitFor();await page.getByText("24 × 24 px",{exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>localStorage.getItem("pixel-puppet:checkpoint:v1:drawing")),raw);
   await page.reload();await restored(page);assert.equal(await page.locator("#resume-work option").count(),1);
   await page.setViewportSize({width:320,height:700});for(const name of ["index","motion"]){await page.goto(url+"studio/"+name+".html");assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name);}
  }finally{await context.close();}
  console.log("A1 import of older saves and 320px layout PASS");
};
