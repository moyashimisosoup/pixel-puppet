"use strict";
const assert=require("node:assert/strict");
module.exports=async({puppet,puppetErrors,url})=>{
  const $=id=>puppet.locator("#"+id),status=t=>$("motion-status").filter({hasText:t}).waitFor(),base=()=>puppet.evaluate(()=>p.baseRows.join("/"));
  const red=()=>$("gap-overlay").evaluate(c=>c.getContext("2d").getImageData(0,0,c.width,c.height).data.filter((v,i)=>i%4===3&&v).length);
  await puppet.goto(url+"studio/motion.html");
  // Confirming a part offers the underlay with a comparison; nothing changes until it is accepted.
  await $("sample").click();await status("素材を読み込みました");
  const board=$("mask-board"),box=await board.boundingBox();
  for(const [x,y] of [[2,3],[3,3],[4,3],[5,3]])await board.click({position:{x:box.width*(x+.5)/8,y:box.height*(y+.5)/8}});
  await $("part-id").fill("かお");await $("add-part").click();assert.equal(await $("weld-panel").isVisible(),true);
  const plain=await base();assert.match(await $("weld-before-info").textContent(),/すき間 [1-9]\d*画素/);assert.match(await $("weld-after-info").textContent(),/すき間 0画素/);
  await $("weld-skip").click();assert.equal(await $("weld-panel").isVisible(),false);assert.equal(await base(),plain);
  // The gap count and markers follow the selected frame.
  await $("add-clip").click();await $("dy").fill("-1");assert.match(await $("gap-info").textContent(),/すき間: 4画素/);assert.equal(await red(),4);
  await $("show-gaps").uncheck();assert.equal(await red(),0);await $("show-gaps").check();
  await $("weld-open").click();await $("weld-radius").selectOption("2");await $("weld-accept").click();await status("下地を4画素付けました");
  assert.notEqual(await base(),plain);assert.match(await $("gap-info").textContent(),/すき間はありません/);assert.equal(await red(),0);
  await $("weld-open").click();await status("追加できる下地はありません");
  await $("motion-undo").click();assert.equal(await base(),plain);assert.equal(await red(),4);
  // The motion is short and ends by itself, so play, look and stop happen in one step.
  assert.equal(await puppet.evaluate(()=>{document.getElementById("play-motion").click();const c=document.getElementById("gap-overlay"),n=c.getContext("2d").getImageData(0,0,c.width,c.height).data.filter((v,i)=>i%4===3&&v).length;document.getElementById("pause-motion").click();return n;}),0);
  // Size and tempo change the recipe preview; the adopted motion matches it.
  await $("practice-cat").click();await status("素材を読み込みました");await $("recipe-kind").selectOption("breath");assert.equal(await $("recipe-size").inputValue(),"1");
  await $("recipe-auto-preview").click();const normal=await puppet.evaluate(()=>recipeView.compiled.clips.breath.frames.map(f=>f.ms));assert.match(await $("recipe-count").textContent(),/すき間 0画素/);
  await $("recipe-tempo").fill("200");assert.equal(await $("recipe-preview").isVisible(),false);await $("recipe-auto-preview").click();
  assert.deepEqual(await puppet.evaluate(()=>recipeView.compiled.clips.breath.frames.map(f=>f.ms)),normal.map(ms=>ms/2));
  await $("recipe-size").selectOption("2");await $("recipe-auto-preview").click();await $("recipe-accept").click();
  assert.deepEqual(await puppet.evaluate(()=>[p.clips.breath.generation.params.size,p.clips.breath.generation.params.tempo,Math.min(...p.clips.breath.frames.map(f=>f.poses.torso?.dy??0))]),[2,200,-2]);
  await $("recipe-kind").selectOption("part:nod");await $("recipe-slots").locator("select").selectOption("tail-tip");assert.equal(await $("layer").inputValue(),"tail-tip");assert.equal(await $("recipe-tempo").isDisabled(),true);
  await $("recipe-auto-preview").click();await $("recipe-accept").click();assert.deepEqual(await puppet.evaluate(()=>p.clips.nod.generation.params),{layer:"tail-tip",kind:"nod"});
  await puppet.setViewportSize({width:320,height:700});await $("weld-open").click();assert.equal(await puppet.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(puppetErrors,[]);console.log("A3 underlay comparison, gap markers, undo, recipe size and tempo and one-part motions PASS");
};
