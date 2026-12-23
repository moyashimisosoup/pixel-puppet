"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),helpers=require("./helpers.cjs");
module.exports=async({puppet,puppetErrors,url})=>{
  const {saved}=helpers(puppet),$=id=>puppet.locator("#"+id),status=t=>$("motion-status").filter({hasText:t}).waitFor();
  const asset=async()=>{const [d]=await Promise.all([puppet.waitForEvent("download"),$("save-v2").click()]);return JSON.parse(fs.readFileSync(await d.path(),"utf8"));};
  const answer=async(accept,run)=>{let text="";puppet.once("dialog",d=>{text=d.message();accept?d.accept():d.dismiss();});await run();return text;};
  await puppet.goto(url+"studio/motion.html");await $("practice-cat").click();await status("素材を読み込みました");
  // Japanese part and motion names; IDs are generated and shown for embedding.
  await $("layer").selectOption("face");await $("layer-label").fill("かお");await $("rename-layer").click();await status("部位の名前を変更しました");
  assert.equal(await $("layer").locator("option:checked").textContent(),"かお");assert.match(await $("layer-info").textContent(),/ID face/);assert.equal(await $("rig-tree").locator("[data-part=face]").textContent().then(t=>t.startsWith("かお")),true);
  await $("layer-label").fill("gaze");await $("rename-layer").click();await status("同じ名前がすでにあります");
  await $("clip-id").fill("おどろく");await $("recipe-kind").selectOption("surprise");await $("recipe-preview-button").click();assert.match(await $("recipe-count").textContent(),/^おどろく/);await $("recipe-accept").click();
  assert.equal(await $("clip").inputValue(),"motion-1");assert.equal(await $("clip").locator("option:checked").textContent(),"おどろく");assert.match(await $("motion-clip-origin").textContent(),/組込用のID motion-1/);
  await $("clip-id").fill("うごき");await $("add-clip").click();assert.equal(await $("clip").inputValue(),"motion-2");
  // Values apply while typing, one run of typing is one undo step, and invalid values are reported.
  await $("add-frame").click();await $("frames").locator("button").first().click();
  const depth=()=>puppet.evaluate(()=>undo.length),start=await depth();
  await $("ms").click();await puppet.keyboard.press("Control+a");await puppet.keyboard.type("250",{delay:20});assert.equal(await puppet.evaluate(()=>current().ms),250);assert.equal(await depth(),start+1);
  await $("layer").selectOption("tail-tip");await $("dx").fill("1");assert.equal(await puppet.evaluate(()=>current().poses["tail-tip"].dx),1);
  await $("frames").locator("button").nth(1).click();await $("frames").locator("button").first().click();assert.equal(await $("dx").inputValue(),"1");
  await $("dx").fill("99");await status("横の移動量は-16〜16の整数で入力してください");await $("dy").focus();assert.equal(await $("dx").inputValue(),"1");
  await $("dx").fill("9");await status("画像の範囲からはみ出します");await $("dy").focus();assert.equal(await $("dx").inputValue(),"1");
  await $("fx").check();assert.equal(await puppet.evaluate(()=>current().poses["tail-tip"].flipX),true);
  await $("return").check();assert.equal(await puppet.evaluate(()=>p.clips[clipId].returnToBase),true);
  // Shortcuts work outside text fields only.
  await $("fx").focus();await puppet.keyboard.press("Control+z");assert.equal(await $("return").isChecked(),false);await puppet.keyboard.press("Control+Shift+Z");assert.equal(await $("return").isChecked(),true);
  const kept=await depth();await $("clip-id").focus();await puppet.keyboard.press("Control+z");await puppet.keyboard.press("Space");assert.equal(await depth(),kept);assert.equal(await puppet.evaluate(()=>player),null);
  await puppet.evaluate(()=>document.activeElement.blur());await puppet.keyboard.press("Space");assert.equal(await puppet.evaluate(()=>player.snapshot().state),"playing");await puppet.keyboard.press("Space");assert.equal(await puppet.evaluate(()=>player),null);
  await $("play-motion").focus();await puppet.keyboard.press("Space");assert.equal(await puppet.evaluate(()=>player.snapshot().state),"playing");await $("pause-motion").click();
  console.log("A2 names, immediate values, grouped undo and shortcuts PASS");

  // Removing a used part lists the effect, can be cancelled, keeps the original and is fully undone.
  const before=await asset();await $("layer").selectOption("face");
  const text=await answer(false,()=>$("remove-layer").click());assert.match(text,/「かお」を削除しますか.*\n動きがなくなる動作: おどろく（1コマ）\n解除する親子設定: 2件/);assert.deepEqual(await asset(),before);
  await answer(true,()=>$("remove-layer").click());await status("「かお」を削除しました");
  const after=await asset();assert.deepEqual([after.rows,after.originalHash],[before.rows,before.originalHash]);assert.ok(!after.layers.some(l=>l.id==="face"));
  assert.equal(await puppet.evaluate(()=>{const c=PixelPuppet.compile(PuppetLayers.compile({...p,clips:{rest:{loop:false,returnToBase:true,frames:[{ms:100,poses:{}}]}}}));return c.clips.rest.frames[0].pixels.every((v,i)=>v===c.original[i]);}),true);
  await $("motion-undo").click();assert.deepEqual(await asset(),before);
  await $("clip").selectOption("motion-1");await $("remove-clip").click();await status("動作「おどろく」を削除しました");await $("motion-undo").click();assert.deepEqual(await asset(),before);
  for(const name of ["motion-1","motion-2"]){await $("clip").selectOption(name);await $("remove-clip").click();}assert.equal(await $("remove-clip").isDisabled(),true);
  for(const name of ["motion-undo","motion-undo"])await $(name).click();
  await saved();await puppet.reload();await status("前回の続きを開きました");assert.deepEqual(await asset(),before);
  for(const width of [320,390]){await puppet.setViewportSize({width,height:740});assert.equal(await puppet.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
  assert.deepEqual(puppetErrors,[]);console.log("A2 part and motion removal, effect list, exact undo and reload PASS");
};
