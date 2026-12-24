"use strict";
// Looking at a drawing, comparing versions and saving it larger.
const assert=require("node:assert/strict"),fs=require("node:fs");
module.exports=async({puppet,puppetErrors,url})=>{
 const $=s=>puppet.locator(s),help=require("./helpers.cjs")(puppet),info=t=>$("#compare-info").getByText(t).waitFor();
 // Read by the browser: the importer of this project stops at 128 pixels.
 const decode=bytes=>puppet.evaluate(async b=>{const m=await createImageBitmap(new Blob([new Uint8Array(b)],{type:"image/png"})),c=document.createElement("canvas");c.width=m.width;c.height=m.height;const g=c.getContext("2d");g.drawImage(m,0,0);return {width:m.width,height:m.height,rgba:[...g.getImageData(0,0,m.width,m.height).data]};},[...bytes]);
 const save=async(button="#save-png")=>{const d=puppet.waitForEvent("download");await $(button).click();const f=await d;return {name:f.suggestedFilename(),...await decode(fs.readFileSync(await f.path()))};};
 const same=(big,small,n)=>{assert.deepEqual([big.width,big.height],[small.width*n,small.height*n]);for(let y=0;y<big.height;y++)for(let x=0;x<big.width;x++)for(let k=0;k<4;k++)if(big.rgba[(y*big.width+x)*4+k]!==small.rgba[(Math.floor(y/n)*small.width+Math.floor(x/n))*4+k])assert.fail(x+","+y);};
 await puppet.goto(url+"studio/index.html");await puppet.getByText("16 × 16 px").waitFor();
 // Six views: two backgrounds, three sizes.
 assert.deepEqual(await $("#views canvas").evaluateAll(a=>a.map(c=>[c.width,c.getBoundingClientRect().width])),[[16,16],[16,32],[16,64],[16,16],[16,32],[16,64]]);
 // Open a picture, correct it here, see the difference, keep it as a new version.
 const rows=Array.from({length:16},(_,y)=>y>3&&y<12?"0000111111110000":"0".repeat(16)),asset={version:1,width:16,height:16,palette:["#00000000","#4080c0ff"],rows,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}};
 await $("#file").setInputFiles({name:"icon.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(asset))});await puppet.getByText(/複製しました/).waitFor();
 await $("#compare-with").selectOption("opened");await info("違いはありません。");assert.equal(await $("#compare-view").isVisible(),true);
 await $("#show-lone").check();await $("#lone-info").getByText("ありません。").waitFor();
 await help.saved();await $("#color").evaluate(e=>{e.value="#c04040";});await $("#add-color").click();
 await $("#board").focus();await puppet.keyboard.press("Space");await info("違う所は1画素です（足した所 1、消した所 0、色を変えた所 0）。");await $("#lone-info").getByText(/^1個あります/).waitFor();
 assert.equal((await save()).rgba[0],0xc0);await help.saved();
 // Earlier saved version of this work.
 await puppet.waitForFunction(()=>document.getElementById("compare-with").options.length>=4);
 const saved=await $("#compare-with option").evaluateAll(a=>a.map(o=>[o.value,o.textContent]).filter(([,t])=>t.startsWith("保存した版")));
 await $("#compare-with").selectOption(saved[0][0]);await info("違いはありません。");await $("#compare-with").selectOption(saved.at(-1)[0]);await info(/違う所は1画素/);
 // A kept picture stays while drawing goes on; undo brings both together again.
 await $("#compare-keep").click();await info("違いはありません。");await $("#board").focus();await puppet.keyboard.press("ArrowRight");await puppet.keyboard.press("Space");await info(/違う所は1画素/);await $("#undo").click();await info("違いはありません。");
 // Marks never reach the picture, and every enlarged pixel is the original one.
 const small=await save();assert.equal(small.name,"draft.png");
 for(const n of [2,16]){await $("#png-scale").selectOption(String(n));const big=await save();assert.equal(big.name,"draft-"+n+"x.png");same(big,small,n);}
 await $("#width").fill("20");await $("#height").fill("128");puppet.once("dialog",d=>d.accept());await $("#new").click();await info(/大きさが違うため/);assert.equal(await $("#png-scale option").count(),8);assert.equal(await $("#png-scale").inputValue(),"8");
 await puppet.setViewportSize({width:320,height:700});assert.equal(await puppet.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await puppet.setViewportSize({width:900,height:800});
 // Motion: sizes between the three buttons.
 await puppet.goto(url+"studio/motion.html");await $("#export-scale").selectOption("3");assert.equal(await $('#export-sizes [aria-pressed="true"]').count(),0);const frame=await save("#save-frame");assert.equal(frame.width%3,0);
 await $("#export-sizes button").first().click();assert.equal(await $("#export-scale").inputValue(),"1");same(frame,await save("#save-frame"),3);
 assert.deepEqual(puppetErrors,[]);console.log("A8 views, comparison, single pixels, enlarged PNG, 320px layout PASS");
};
