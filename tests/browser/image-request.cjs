"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const core=require("../../src/core.js");
module.exports=async({url,browser})=>{
  // E25a: two separate browser pages exchange a real request/result file.
  const caller=await browser.newPage({acceptDownloads:true}),creator=await browser.newPage({acceptDownloads:true,viewport:{width:390,height:800}});
  const errs=[];caller.on("pageerror",e=>errs.push(e.message));creator.on("pageerror",e=>errs.push(e.message));
  try{
   await caller.goto(url+"examples/image-request.html");const reqDl=caller.waitForEvent("download");await caller.locator("#send").click();const reqBytes=fs.readFileSync(await (await reqDl).path());
   await creator.goto(url+"studio/image-request.html");await creator.locator("#request-file").setInputFiles({name:"request.json",mimeType:"application/json",buffer:reqBytes});
   await creator.getByText("依頼を確認しました",{exact:true}).waitFor();await creator.locator("#preset").click();await creator.getByText("試写できます。まだ返却されていません。").waitFor();assert.equal(await creator.locator("#save-result").isEnabled(),false);
   await creator.locator("#cancel").click();assert.equal(await creator.locator("#image").isVisible(),false);await creator.locator("#preset").click();await creator.locator("#accept").click();const rd=creator.waitForEvent("download");await creator.locator("#save-result").click();const resultBytes=fs.readFileSync(await (await rd).path());
   const pngDl=creator.waitForEvent("download");await creator.locator("#save-png").click();const png=await require("../../src/png.js").decode(fs.readFileSync(await (await pngDl).path()));
   const p=await require("../../src/image-request.js").verifyResult(JSON.parse(reqBytes),resultBytes.toString()),c=core.compile(p);
   assert.deepEqual([...png.rgba],Array.from(c.original).flatMap(v=>[0,1,2,3].map(i=>parseInt(c.palette[v].slice(1+2*i,3+2*i),16))));
   await caller.locator("#result").setInputFiles({name:"result.json",mimeType:"application/json",buffer:resultBytes});await caller.getByText("依頼と画像を照合しました。受取成功").waitFor();
   assert.deepEqual(await caller.locator("#preview").evaluate(c=>[...c.getContext("2d").getImageData(0,0,c.width,c.height).data]),[...png.rgba]);
   // Custom image handoff: use a synthetic AI response, never contact an external service.
   await caller.locator("#kind").selectOption("custom");const customDl=caller.waitForEvent("download");await caller.locator("#send").click();const customBytes=fs.readFileSync(await (await customDl).path()),custom=JSON.parse(customBytes);
   await creator.locator("#request-file").setInputFiles({name:"custom.json",mimeType:"application/json",buffer:customBytes});await creator.getByText("依頼を確認しました",{exact:true}).waitFor();assert.equal(await creator.locator("#preset").isEnabled(),false);
   await creator.locator("#ai-prompt").click();await creator.waitForFunction(()=>document.getElementById("prompt").value.includes("requestHash"));
   const B=require("../../src/image-request.js"),proposal=await B.proposal(custom,{palette:["#00000000","#34493fff"],rows:Array(custom.height).fill("1"+"0".repeat(custom.width-1))});
   assert.ok((await creator.locator("#prompt").inputValue()).includes(proposal.requestHash));
   await creator.locator("#proposal-raw").fill(JSON.stringify({...proposal,requestId:"incorrect-request"}));await creator.locator("#prepare").click();await creator.getByText(/提案拒否/).waitFor();assert.equal(await creator.locator("#accept").isEnabled(),false);
   await creator.locator("#proposal-raw").fill(JSON.stringify(proposal));await creator.locator("#prepare").click();await creator.locator("#accept").click();const customResult=creator.waitForEvent("download");await creator.locator("#save-result").click();
   await caller.locator("#result").setInputFiles({name:"custom-result.json",mimeType:"application/json",buffer:fs.readFileSync(await (await customResult).path())});await caller.getByText("依頼と画像を照合しました。受取成功").waitFor();
   await creator.locator("#request-raw").fill("{}");assert.equal(await creator.locator("#save-result").isEnabled(),false);
   assert.deepEqual(errs,[]);
  }finally{await caller.close();await creator.close();}
  console.log("E25a independent caller/creator file exchange, approval gate, native PNG pixel equality and verified return PASS");
  // E25b actual popup exchange across two different origins; use loopback hostname as second origin.
  const direct=await browser.newPage({viewport:{width:900,height:800}});
  try{
   await direct.goto(url+"examples/image-request.html");
   const other=new URL(url+"studio/image-request.html");other.hostname="localhost";
   await direct.evaluate(href=>{window.directResult=null;const q=PuppetImageRequest.makeRequest({requestId:crypto.randomUUID(),caller:"test-app",width:16,height:16,maxColors:4,kind:"heart",brief:"synthetic heart"});document.getElementById("direct").onclick=()=>{window.testConnection=PuppetImageLink.connect(q,href,{onResult(p){window.directResult=p;},onStatus(s){window.linkStatus=s;}});};},other.href);
   const pp=direct.waitForEvent("popup");await direct.locator("#direct").click();const pop=await pp;
   await pop.getByText("依頼を確認しました",{exact:true}).waitFor();
   assert.match(await pop.locator("#link-info").textContent(),/127\.0\.0\.1/);assert.notEqual(new URL(pop.url()).origin,new URL(direct.url()).origin);
   assert.equal(await pop.locator("#return-direct").isEnabled(),false);await pop.locator("#preset").click();await pop.getByText("試写できます。まだ返却されていません。").waitFor();assert.equal(await pop.locator("#return-direct").isEnabled(),false);
   await pop.locator("#accept").click();await pop.locator("#return-direct").click();await direct.waitForFunction(()=>window.linkStatus==="verified"&&window.directResult);
   await pop.getByText("依頼元で結果の照合が完了しました。").waitFor();
   const project=await direct.evaluate(()=>window.directResult);assert.equal(project.width,16);assert.ok(core.compile(project).original.some(Boolean));
   await pop.close();
  }finally{await direct.close();}
  console.log("E25b cross-origin popup, explicit return, bound result and caller acknowledgement PASS");
  const rasterPage=await browser.newPage({acceptDownloads:true,viewport:{width:390,height:800}});
  try{
   await rasterPage.goto(url+"studio/image-request.html");
   const B=require("../../src/image-request.js"),q=B.makeRequest({requestId:"raster-12345",caller:"test-app",width:16,height:16,maxColors:3,kind:"custom",brief:"synthetic gradient"});
   await rasterPage.locator("#request-raw").fill(JSON.stringify(q));await rasterPage.locator("#read-request").click();
   await rasterPage.locator("#raster-prompt").click();assert.match(await rasterPage.locator("#prompt").inputValue(),/16 × 16/);
   const bytes=await rasterPage.evaluate(async()=>{const c=document.createElement("canvas");c.width=256;c.height=128;const x=c.getContext("2d"),g=x.createLinearGradient(0,0,256,128);g.addColorStop(0,"#f00");g.addColorStop(1,"#00f");x.fillStyle=g;x.fillRect(0,0,256,128);return [...new Uint8Array(await (await new Promise(r=>c.toBlob(r,"image/png"))).arrayBuffer())];});
   await rasterPage.locator("#raster-file").setInputFiles({name:"gradient.png",mimeType:"image/png",buffer:Buffer.from(bytes)});
   await rasterPage.getByText("PNGを読み込みました。変換方法を選んでください。").waitFor();await rasterPage.locator("#raster-prepare").click();await rasterPage.getByText("試写できます。まだ返却されていません。").waitFor();
   await rasterPage.locator("#accept").click();assert.equal(await rasterPage.locator("#save-result").isEnabled(),true);
   await rasterPage.locator("#raster-mode").selectOption("area");assert.equal(await rasterPage.locator("#save-result").isEnabled(),false);
   await rasterPage.locator("#raster-compare").click();await rasterPage.getByText("変換候補を比較できます。").waitFor();
   assert.equal(await rasterPage.locator("#compare").isVisible(),true);assert.equal(await rasterPage.locator("#accept").isEnabled(),false);
   const area=await rasterPage.locator("#compare-area").evaluate(c=>[...c.getContext("2d").getImageData(0,0,c.width,c.height).data]);
   await rasterPage.locator("#choose-area").click();assert.equal(await rasterPage.locator("#save-result").isEnabled(),false);
   assert.deepEqual(await rasterPage.locator("#image").evaluate(c=>[...c.getContext("2d").getImageData(0,0,c.width,c.height).data]),area);
   await rasterPage.locator("#accept").click();const dl=rasterPage.waitForEvent("download");await rasterPage.locator("#save-result").click();
   const result=await B.verifyResult(q,fs.readFileSync(await (await dl).path(),"utf8"));assert.equal(result.width,16);assert.equal(result.height,16);assert.ok(result.palette.length<=4);assert.equal(result.rows[0],"0".repeat(16));assert.equal(result.rows[15],"0".repeat(16));
   await rasterPage.locator("#stamp-kind").selectOption("butterfly");assert.equal(await rasterPage.locator("#save-result").isEnabled(),false);await rasterPage.locator("#stamp-preview").click();await rasterPage.getByText("試写できます。まだ返却されていません。").waitFor();await rasterPage.locator("#accept").click();const sd=rasterPage.waitForEvent("download");await rasterPage.locator("#save-result").click();const stamp=await B.verifyResult(q,fs.readFileSync(await (await sd).path(),"utf8"));assert.deepEqual({palette:stamp.palette,rows:stamp.rows},require("../../src/image-stamps.js").create("butterfly",16,16,3));
  }finally{await rasterPage.close();}
  console.log("E26a/b local 256px PNG conversion, color limit, aspect padding, exact side-by-side selection, approval invalidation and verified return PASS");
};
