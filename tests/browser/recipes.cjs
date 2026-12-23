"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
module.exports=async({puppet,puppetErrors,url,browser})=>{
  await puppet.goto(url+"studio/motion.html");
  await puppet.locator("#practice-cat").click();await puppet.getByText("素材を読み込みました",{exact:true}).waitFor();
  await puppet.locator("#rig-panel > summary").click();assert.equal(await puppet.locator("#rig-panel").evaluate(e=>e.open),true);
  await puppet.locator('#rig-tree button[data-part="face"]').click();assert.equal(await puppet.locator("#pose-layer").inputValue(),"face");
  await puppet.locator("#edit-role").fill("custom-head");await puppet.locator("#apply-role").click();assert.match(await puppet.locator("#layer-info").textContent(),/custom-head/);
  await puppet.locator("#motion-undo").click();assert.equal(await puppet.locator("#edit-role").inputValue(),"head");
  const recipeCases=["breath","sleep","wake","turn","surprise","walk","stretch","poke"];
  for(const kind of recipeCases){
   await puppet.locator("#recipe-kind").selectOption(kind);await puppet.locator("#clip-id").fill("try-"+kind);
   if(kind==="walk"){await puppet.locator('#recipe-slots select[data-slot="left"]').selectOption("paw-a");await puppet.locator('#recipe-slots select[data-slot="right"]').selectOption("paw-b");}
   await puppet.locator("#recipe-linked").check();await puppet.locator("#recipe-preview-button").click();assert.equal(await puppet.locator("#recipe-preview").isVisible(),true,kind);
   await puppet.locator("#recipe-accept").click();assert.equal(await puppet.locator("#clip").inputValue(),"try-"+kind);
  }
  const e24dl=puppet.waitForEvent("download");await puppet.locator("#save-v2").click();const e24asset=JSON.parse(fs.readFileSync(await (await e24dl).path()));assert.equal(Object.keys(e24asset.clips).length,9);
  // E24b: quick naming, collision suffix, cancel, and real saved asset round trip.
  await puppet.locator("#recipe-kind").selectOption("breath");
  await puppet.locator("#recipe-auto-preview").click();assert.match(await puppet.locator("#recipe-count").textContent(),/^breath \/ /);
  await puppet.locator("#recipe-accept").click();assert.equal(await puppet.locator("#clip").inputValue(),"breath");
  await puppet.locator("#recipe-auto-preview").click();assert.match(await puppet.locator("#recipe-count").textContent(),/^breath-2 \/ /);
  await puppet.locator("#recipe-cancel").click();assert.equal(await puppet.locator("#clip option[value=breath-2]").count(),0);
  await puppet.locator("#recipe-auto-preview").click();await puppet.locator("#recipe-accept").click();assert.equal(await puppet.locator("#clip").inputValue(),"breath-2");
  const quickDl=puppet.waitForEvent("download");await puppet.locator("#save-v2").click();
  const quickBytes=fs.readFileSync(await (await quickDl).path()),quickAsset=JSON.parse(quickBytes);
  assert.equal(Object.keys(quickAsset.clips).length,11);
  await puppet.locator("#workspace-save").click();await puppet.getByText(/制作セッションを保存しました/).waitFor();
  await puppet.reload();await puppet.locator("#workspace-load").click();await puppet.getByText(/制作セッションを復元しました/).waitFor();
  assert.equal(await puppet.locator("#clip").inputValue(),"breath-2");
  await puppet.locator("#motion-undo").click();assert.equal(await puppet.locator("#clip option[value=breath-2]").count(),0);
  await puppet.locator("#motion-redo").click();assert.equal(await puppet.locator("#clip option[value=breath-2]").count(),1);
  await puppet.locator("#asset-file").setInputFiles({name:"practice-reopen.json",mimeType:"application/json",buffer:quickBytes});
  await puppet.getByText("素材を読み込みました",{exact:true}).waitFor();
  const reopenDl=puppet.waitForEvent("download");await puppet.locator("#save-v2").click();assert.deepEqual(JSON.parse(fs.readFileSync(await (await reopenDl).path())),quickAsset);
  await puppet.locator("#workspace-clear").click();
  console.log("E24b quick recipe names, collision, cancellation, workspace reload/undo/redo and v2 exact roundtrip PASS");
  const e24mobile=await browser.newPage({viewport:{width:320,height:700},hasTouch:true,isMobile:true});
  try{await e24mobile.goto(url+"studio/motion.html");await e24mobile.locator("#practice-cat").click();await e24mobile.getByText("素材を読み込みました",{exact:true}).waitFor();await e24mobile.locator("#rig-panel > summary").click();assert.equal(await e24mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await e24mobile.locator('#rig-tree button[data-part="gaze"]').click();assert.equal(await e24mobile.locator("#pose-layer").inputValue(),"gaze");}finally{await e24mobile.close();}
  assert.deepEqual(puppetErrors,[]);console.log("E24 guided navigation, role update/undo, hierarchy selection, eight recipe adoptions, v2 export and 320px layout PASS");
};
