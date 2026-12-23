"use strict";
// The ordinary route through the four tabs, using only what is visible.
const assert=require("node:assert/strict"),fs=require("node:fs");
module.exports=async({puppet,puppetErrors,url,browser})=>{
  const pageTools=page=>{
   const $=s=>page.locator(s),tab=async name=>{await $(".tabs").getByRole("button",{name,exact:true}).click();if(name==="描く")await page.waitForURL(/\/studio\/index\.html(#art)?$/);},say=text=>$("#motion-status").getByText(text).waitFor();
   const cell=async(canvas,x,y,w,h)=>{const b=await $(canvas).boundingBox();return [b.x+(x+.5)*b.width/w,b.y+(y+.5)*b.height/h];};
   const drag=async(canvas,w,h,...pts)=>{await page.mouse.move(...await cell(canvas,...pts[0],w,h));await page.mouse.down();for(const q of pts.slice(1))await page.mouse.move(...await cell(canvas,...q,w,h),{steps:4});await page.mouse.up();};
   // Buttons on the first screen that nothing covers.
   const visible=()=>page.evaluate(()=>[...document.querySelectorAll("button,summary")].filter(e=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return r.width&&y>0&&y<innerHeight&&e.contains(document.elementFromPoint(x,y));}).map(e=>!!e.closest("#frames")));
   return {$,tab,say,drag,visible};
  };
  const {$,tab,say,drag,visible}=pageTools(puppet),asset=()=>puppet.evaluate(()=>p),download=async s=>{const d=puppet.waitForEvent("download");await $(s).click();return fs.readFileSync(await (await d).path());};
  // Draw a small figure and name its body: head rows 2-6, body rows 7-12.
  await puppet.goto(url+"studio/index.html");await $("[data-tool=rect]").click();await drag("#board",16,16,[5,2],[10,6]);await drag("#board",16,16,[4,7],[11,12]);
  await $("[data-tool=fill]").click();await drag("#board",16,16,[7,4]);await drag("#board",16,16,[7,9]);assert.equal(await $("#play-motion").isDisabled(),true);
  await tab("部位");await say("描画した原画を転送しました。");assert.equal(await puppet.evaluate(()=>document.body.dataset.tab),"parts");
  // A motion that lacks a part explains what to add and leads there.
  await tab("動き");await $("[data-card=breath]").click();await say(/からだの部位が必要です/);assert.equal(await puppet.evaluate(()=>document.body.dataset.tab),"parts");
  await $("#start-part").click();await drag("#mask-board",16,16,[2,7],[13,7],[13,14],[2,14],[2,8]);await $("#part-kind").selectOption({label:"からだ"});await $("#add-part").click();
  assert.deepEqual(await puppet.evaluate(()=>p.layers.map(l=>[l.label,l.role,l.pixels.length])),[["からだ","body",48]]);
  if(await $("#weld-panel").isVisible())await $("#weld-accept").click();
  await tab("動き");await $("[data-card=breath]").click();await say("「呼吸」を追加しました。");assert.equal(await $("#pause-motion").isVisible(),true);assert.equal(await $("[data-card=breath]").getAttribute("aria-pressed"),"true");
  await $("[data-card=breath]").click();assert.equal(await puppet.evaluate(()=>Object.keys(p.clips).length),2);
  // Size and tempo rebuild the same motion in one history entry.
  const total=()=>puppet.evaluate(()=>current&&p.clips[clipId].frames.reduce((n,f)=>n+f.ms,0)),steps=()=>puppet.evaluate(()=>undo.length),normal=await total(),history=await steps();
  await $("#tune-tempo").fill("200");assert.ok(Math.abs(await total()*2-normal)<20);await $("#tune-tempo").fill("100");await $("#tune-size").fill("2");assert.equal(await steps(),history+1);
  assert.deepEqual(await puppet.evaluate(()=>[p.clips[clipId].generation.params.size,p.clips[clipId].generation.edited,p.clips[clipId].label]),[2,undefined,"呼吸"]);
  // Grab the body on the picture: one step, limited to the picture, undone at once.
  await $("#pause-motion").click();await $("#frames button").first().click();const before=await steps();await drag("#pose-preview",16,16,[7,9],[8,9],[9,10]);
  assert.deepEqual(await puppet.evaluate(()=>[current().poses[layerId].dx,current().poses[layerId].dy]),[2,1]);assert.equal(await steps(),before+1);assert.equal(await $("#tune").isVisible(),false);
  await drag("#pose-preview",16,16,[9,10],[15,15]);assert.deepEqual(await puppet.evaluate(()=>[current().poses[layerId].dx,current().poses[layerId].dy]),[4,3]);
  await $("#pose-preview").press("ArrowLeft");assert.equal(await puppet.evaluate(()=>current().poses[layerId].dx),3);
  for(let i=0;i<3;i++)await $("#motion-undo").click();assert.equal(await puppet.evaluate(()=>current().poses[layerId]?.dx??0),0);assert.equal(await $("#tune").isVisible(),true);
  // Redraw the picture: parts and motions stay, an added pixel joins the body, and one undo removes the change.
  await tab("描く");await $("#frames button").nth(1).waitFor();await $("[data-tool=pencil]").click();await drag("#board",16,16,[12,9],[12,10]);await drag("#board",16,16,[0,0]);
  await $("#play-motion").press("Enter");assert.equal(await $("#pose-preview").isVisible(),true);assert.equal(await puppet.evaluate(()=>document.activeElement.id),"pause-motion");await $("#pause-motion").click();assert.equal(await $("#board").isVisible(),true);
  await tab("動き");await say(/部位と動きはそのまま使えます/);
  assert.deepEqual(await puppet.evaluate(()=>[p.layers[0].pixels.length,p.rows[0][0],p.baseRows[0][0],p.clips.breath.label,compiled.clips.breath.frames.length>1]),[50,"1","1","呼吸",true]);
  await $("#motion-undo").click();assert.equal((await asset()).layers[0].pixels.length,48);await $("#motion-redo").click();
  // Going back without changes keeps the drawing history. A reload keeps the link.
  await tab("描く");await puppet.waitForURL(/index\.html$/);await puppet.waitForFunction(()=>draft.history().undo>=2);await puppet.reload();await $("#frames button").nth(1).waitFor();await tab("書き出す");await $("#save-gif").waitFor();
  // Export by purpose.
  await $("#clip").selectOption("breath");assert.equal((await download("#save-gif")).readUInt16LE(6),256);await $("[data-scale='4']").click();assert.equal((await download("#save-gif")).readUInt16LE(6),64);assert.equal((await download("#save-frame")).readUInt32BE(16),64);
  await puppet.getByText("アプリに組み込む").click();assert.equal(JSON.parse(await download("#save-v1")).version,1);await puppet.getByText("別の端末で続きを作る").click();assert.equal(JSON.parse(await download("#save-v2")).layers.length,1);
  // Remove a motion that is not needed.
  await tab("動き");await $("#remove-clip").click();assert.deepEqual(Object.keys((await asset()).clips),["idle"]);
  console.log("A6 draw, part, motion, grab, redraw and export route PASS");

  // First screen of the motion tab. Frame pictures are counted apart.
  for(const [size,limit] of [[{width:1280,height:800},20],[{width:390,height:844},12],[{width:320,height:640},12]]){
   const page=await browser.newPage({viewport:size});page.on("pageerror",e=>puppetErrors.push(e.message));await page.goto(url+"studio/motion.html");
   const t=pageTools(page);await t.$("#resume-toggle").click();await t.$("#practice-cat").click();await t.say("素材を読み込みました");
   const seen=(await t.visible()).filter(frame=>!frame).length;assert.ok(seen<=limit,size.width+"px: "+seen);
   for(const name of ["部位","動き","書き出す"]){await t.tab(name);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+" "+size.width);}
   await t.tab("描く");await t.$("#frames button").first().waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.close();
  }
  console.log("A6 first screen within the agreed number of buttons at 1280, 390 and 320px PASS");
};
