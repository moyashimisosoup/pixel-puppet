"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const core=require("../../src/core.js");
module.exports=async({puppet,puppetErrors,url,browserName})=>{
  await puppet.goto(url+"studio/motion.html");
  await puppet.locator('[data-tab="parts"]').click();await puppet.getByText(/0画素選択/).waitFor();
  const maskBoard=puppet.locator("#mask-board"),mbox=await maskBoard.boundingBox();
  await maskBoard.click({position:{x:mbox.width*1.5/8,y:mbox.height*1.5/8}});
  await puppet.getByText(/1画素選択/).waitFor();
  await puppet.locator("#part-id").fill("ear");await puppet.locator("#add-part").click();
  assert.equal(await puppet.locator("#layer").inputValue(),"ear");
  await puppet.locator("#add-clip").click();assert.equal(await puppet.locator("#clip").inputValue(),"wave");
  await puppet.locator("#dx").fill("1");
  const posePixel=(x,y)=>puppet.locator("#pose-preview").evaluate((c,p)=>Array.from(c.getContext("2d").getImageData(p[0],p[1],1,1).data),[x,y]);
  assert.deepEqual(await posePixel(1,1),[0,0,0,0]);assert.deepEqual(await posePixel(2,1),[52,73,63,255]);
  await puppet.locator("#add-frame").click();await puppet.locator("#base-frame").click();
  assert.deepEqual(await posePixel(1,1),[52,73,63,255]);assert.deepEqual(await posePixel(2,1),[0,0,0,0]);
  assert.equal(await puppet.locator("#frames canvas").count(),2);
  assert.match(await puppet.locator("#timeline-summary").textContent(),/2コマ \/ 合計 200ms/);
  const thumbnail=(i,x,y)=>puppet.locator("#frames canvas").nth(i).evaluate((c,p)=>Array.from(c.getContext("2d").getImageData(p[0],p[1],1,1).data),[x,y]);
  assert.deepEqual(await thumbnail(0,2,1),[52,73,63,255]);assert.deepEqual(await thumbnail(1,2,1),[0,0,0,0]);
  await puppet.locator("#frames button").nth(1).focus();await puppet.keyboard.press("ArrowLeft");
  assert.equal(await puppet.locator("#frames button").nth(0).getAttribute("aria-pressed"),"true");
  assert.deepEqual(await posePixel(2,1),[52,73,63,255]);await puppet.keyboard.press("End");
  assert.equal(await puppet.locator("#frames button").nth(1).getAttribute("aria-pressed"),"true");
  await puppet.locator("#return").check();
  await puppet.locator("#motion-undo").click();assert.equal(await puppet.locator("#return").isChecked(),false);
  await puppet.locator("#motion-redo").click();assert.equal(await puppet.locator("#return").isChecked(),true);
  const dl2=puppet.waitForEvent("download");await puppet.locator("#save-v2").click();const d2=await dl2,v2=JSON.parse(fs.readFileSync(await d2.path(),"utf8"));
  assert.equal(v2.version,2);assert.equal(v2.layers[0].id,"ear");assert.match(v2.originalHash,/^sha256:[a-f0-9]{64}$/);
  const dl1=puppet.waitForEvent("download");await puppet.locator("#save-v1").click();const d1=await dl1,v1=JSON.parse(fs.readFileSync(await d1.path(),"utf8"));
  const L=require("../../src/layers.js");assert.deepEqual(core.compile(v1),core.compile(L.compile(v2)));
  const result=core.compile(v1);assert.equal(result.clips.wave.frames[0].pixels[10],1);assert.equal(result.clips.wave.frames[0].pixels[9],0);assert.deepEqual(result.clips.wave.frames[1].pixels,result.original);
  await puppet.locator("#asset-file").setInputFiles({name:"motion.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(v2))});
  await puppet.getByText("素材を読み込みました").waitFor();await puppet.locator("#clip").selectOption("wave");assert.deepEqual(await posePixel(2,1),[52,73,63,255]);
  // Both in one step: this motion is short and ends by itself.
  assert.deepEqual(await puppet.evaluate(()=>{const play=document.getElementById("play-motion"),pause=document.getElementById("pause-motion"),out=[];play.focus();play.click();out.push(play.hidden,pause.hidden,document.activeElement===pause);pause.click();return [...out,play.hidden,pause.hidden,document.activeElement===play];}),[true,false,true,false,true,true]);
  const motionDownloads=[];const motionCollect=d=>motionDownloads.push(d);puppet.on("download",motionCollect);
  await puppet.locator("#save-atlas").click();for(let i=0;i<100&&motionDownloads.length<2;i++)await new Promise(r=>setTimeout(r,50));puppet.off("download",motionCollect);
  assert.equal(motionDownloads.length,2);
  const atlasJson=motionDownloads.find(d=>d.suggestedFilename()==="sprites.json"),atlasPng=motionDownloads.find(d=>d.suggestedFilename()==="sprites.png");assert.ok(atlasJson&&atlasPng);
  const expectedAtlas=core.atlas(result);assert.deepEqual(JSON.parse(fs.readFileSync(await atlasJson.path(),"utf8")),expectedAtlas.metadata);
  const actualAtlas=await require("../../src/png.js").decode(fs.readFileSync(await atlasPng.path()));assert.equal(actualAtlas.width,expectedAtlas.width);assert.equal(actualAtlas.height,expectedAtlas.height);
  assert.deepEqual([...actualAtlas.rgba],Array.from(expectedAtlas.pixels).flatMap(v=>[0,1,2,3].map(i=>parseInt(result.palette[v].slice(1+2*i,3+2*i),16))));
  const gifDl=puppet.waitForEvent("download");await puppet.locator('[data-scale="1"]').click();await puppet.locator("#save-gif").click();const gifBytes=fs.readFileSync(await (await gifDl).path());
  const expectedGif=require("../../src/gif.js").encode(v1,"wave");
  assert.deepEqual([...gifBytes],[...expectedGif.bytes]);
  if(await puppet.evaluate(()=>typeof ImageDecoder==="function")){
  const decodedGif=await puppet.evaluate(async bytes=>{
   const d=new ImageDecoder({data:new Uint8Array(bytes),type:"image/gif"});try{await d.tracks.ready;const frames=[];const t=d.tracks.selectedTrack;
   for(let i=0;i<t.frameCount;i++){const {image}=await d.decode({frameIndex:i});try{const c=document.createElement("canvas");c.width=image.displayWidth;c.height=image.displayHeight;const x=c.getContext("2d");x.drawImage(image,0,0);frames.push({ms:image.duration/1000,rgba:[...x.getImageData(0,0,c.width,c.height).data]});}finally{image.close();}}
   return {frames,repeat:t.repetitionCount===Infinity?"infinite":t.repetitionCount};}finally{d.close();}
  },[...gifBytes]);
  assert.equal(decodedGif.frames.length,result.clips.wave.frames.length);
  for(let i=0;i<decodedGif.frames.length;i++){assert.equal(decodedGif.frames[i].ms,expectedGif.delays[i]);assert.deepEqual(decodedGif.frames[i].rgba,Array.from(result.clips.wave.frames[i].pixels).flatMap(v=>[0,1,2,3].map(j=>parseInt(result.palette[v].slice(1+2*j,3+2*j),16))));}
  console.log("E14 actual GIF download and browser decoder pixel/timing PASS");
  }else{
   assert.notEqual(browserName,"chromium","Chromium must decode the GIF natively");
   console.log("E14 GIF bytes match the encoder PASS; native decoding SKIPPED (no ImageDecoder in "+browserName+")");
  }
  await puppet.locator("#c08").click();await puppet.getByText("素材を読み込みました").waitFor();
  const oldDl=puppet.waitForEvent("download");await puppet.locator("#save-v1").click();const oldData=JSON.parse(fs.readFileSync(await (await oldDl).path(),"utf8"));
  assert.deepEqual(core.compile(oldData),core.compile(require("../../examples/c08.json")));
  assert.deepEqual(puppetErrors,[]);
  console.log("Motion Studio mask, pose, timeline, hash, v2 restore, v1/atlas export, C08 migration PASS");
};
