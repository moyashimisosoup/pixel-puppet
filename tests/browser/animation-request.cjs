"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const core=require("../../src/core.js");
module.exports=async({url,browser})=>{
  // E27a actual direct animated delivery across independent origins plus file and v2 import.
  const ac=await browser.newPage({acceptDownloads:true});
  try{
   await ac.goto(url+"examples/animation-request.html");
   const other=new URL(url+"studio/animation-request.html");other.hostname="localhost";
   await ac.evaluate(href=>{const A=PuppetAnimationRequest;window.animResult=null;const q=A.makeRequest({requestId:crypto.randomUUID(),caller:"game-test",width:16,height:16,maxColors:4,brief:"butterfly",motions:[{name:"flutter",loop:true},{name:"hover",loop:true}]});document.getElementById("direct").onclick=()=>PuppetImageLink.connect(q,href,{onResult(p){window.animResult=p;},onStatus(s){window.animStatus=s;}},A);},other.href);
   const pp=ac.waitForEvent("popup");await ac.locator("#direct").click();const ap=await pp;
   await ap.getByText("依頼を確認しました",{exact:true}).waitFor();await ap.locator("#template").selectOption("butterfly");await ap.locator("#generate").click();await ap.getByText("試写できます。まだ返却されていません。").waitFor();
   assert.equal(await ap.locator("#return-direct").isEnabled(),false);const pixels=()=>ap.locator("#preview").evaluate(c=>[...c.getContext("2d").getImageData(0,0,c.width,c.height).data]);const initial=await pixels();await ap.locator("#next").click();assert.notDeepEqual(await pixels(),initial);
   await ap.locator("#accept").click();const gifDl=ap.waitForEvent("download");await ap.locator("#save-gif").click();assert.equal(fs.readFileSync(await (await gifDl).path()).subarray(0,6).toString(),"GIF89a");
   await ap.locator("#return-direct").click();await ac.waitForFunction(()=>window.animStatus==="verified"&&window.animResult);await ap.getByText("依頼元で結果の照合が完了しました。").waitFor();
   const received=await ac.evaluate(()=>window.animResult);assert.deepEqual(Object.keys(received.clips),["flutter","hover"]);assert.ok(core.compile(received).clips.flutter.frames.length>1);await ap.close();
   // Real caller UI file exchange, import v2 from existing rig engine, then verify Runtime playback.
   await ac.reload();await ac.locator("#kind").selectOption("cat");const rq=ac.waitForEvent("download");await ac.locator("#file").click();const req=fs.readFileSync(await (await rq).path()),request=JSON.parse(req);
   const creator=await browser.newPage({acceptDownloads:true});try{
    await creator.goto(url+"studio/animation-request.html");await creator.locator("#request-file").setInputFiles({name:"request.json",mimeType:"application/json",buffer:req});await creator.getByText("依頼を確認しました",{exact:true}).waitFor();
    const L=require("../../src/layers.js"),R=require("../../src/rig.js");let p=R.practice();p=R.recipe(p,"sleep",{eyes:"gaze"},"sleep",true);p=R.recipe(p,"wake",{eyes:"gaze"},"wake",true);p=R.recipe(p,"walk",{left:"paw-a",right:"paw-b"},"walk",true);
    await creator.locator("#asset-file").setInputFiles({name:"motion-v2.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(await L.seal(p)))});await creator.getByText("試写できます。まだ返却されていません。").waitFor();await creator.locator("#accept").click();
    const dl=creator.waitForEvent("download");await creator.locator("#save-result").click();const result=fs.readFileSync(await (await dl).path());await ac.locator("#result").setInputFiles({name:"animation.json",mimeType:"application/json",buffer:result});await ac.getByText("動作セットを照合しました。受取成功").waitFor();
    await ac.locator("#clip").selectOption("walk");await ac.locator("#play").click();assert.equal(await ac.locator("#preview").isVisible(),true);
    const A=require("../../src/animation-request.js");const delivered=await A.verifyResult(request,result.toString());assert.deepEqual(core.compile(delivered).clips.walk,core.compile(L.compile(p)).clips.walk);
   }finally{await creator.close();}
  }finally{await ac.close();}
  console.log("E27a cross-origin animation request, native GIF, v2 import, verified multi-clip delivery and caller Runtime PASS");
  // E27b actual three-window user workflow: app -> creator -> Motion Studio -> creator approval -> app.
  const app=await browser.newPage({acceptDownloads:true,viewport:{width:900,height:800}});
  try{
   await app.goto(url+"examples/animation-request.html");await app.locator("#kind").selectOption("cat");
   const cp=app.waitForEvent("popup");await app.locator("#direct").click();const creator=await cp;
   await creator.getByText("依頼を確認しました",{exact:true}).waitFor();
   const mp=creator.waitForEvent("popup");await creator.locator("#editor-open").click();const motion=await mp;
   await motion.locator("#request-guide").waitFor({state:"visible"});
   assert.equal(await motion.locator("#request-guide-return").isEnabled(),false);
   await motion.locator("#practice-cat").click();await motion.getByText("素材を読み込みました",{exact:true}).waitFor();
   for(const name of ["sleep","wake","walk"]){
    await motion.locator('#request-guide-motions button[data-motion="'+name+'"]').click();
    assert.equal(await motion.locator("#clip-id").inputValue(),name);assert.equal(await motion.locator("#recipe-kind").inputValue(),name);
    if(name==="walk"){await motion.locator('#recipe-slots select[data-slot="left"]').selectOption("paw-a");await motion.locator('#recipe-slots select[data-slot="right"]').selectOption("paw-b");}
    await motion.locator("#recipe-linked").check();await motion.locator("#recipe-preview-button").click();await motion.locator("#recipe-accept").click();
   }
   assert.equal(await motion.locator("#request-guide-return").isEnabled(),true);
   await motion.locator("#request-guide-return").click();await creator.getByText("試写できます。まだ返却されていません。").waitFor();
   assert.equal(await creator.locator("#return-direct").isEnabled(),false);
   await motion.getByText("制作依頼画面で照合完了。まだ依頼元へは返却していません。").waitFor();await motion.close();
   await creator.locator("#accept").click();await creator.locator("#return-direct").click();await app.getByText("動作セットを照合しました。受取成功").waitFor();
   assert.deepEqual(await app.locator("#clip option").evaluateAll(os=>os.map(o=>o.value)),["sleep","wake","walk"]);await app.locator("#clip").selectOption("walk");await app.locator("#play").click();await app.locator("#stop").click();
   await creator.close();
  }finally{await app.close();}
  console.log("E27b real app -> creator -> Motion Studio request guide, recipe editing, re-preview approval and return PASS");
};
