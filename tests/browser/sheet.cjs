"use strict";
// Light delivery files, and new versions of a library asset.
const assert=require("node:assert/strict"),fs=require("node:fs"),L=require("../../src/layers.js"),P=require("../../src/runtime.js"),E=require("../../src/core.js");
module.exports=async({puppet,puppetErrors,url})=>{
 require("./helpers.cjs").reveal(puppet);
 const $=s=>puppet.locator(s),page=url+"library/index.html",stored=()=>puppet.evaluate(async()=>(await (await PuppetLibraryStore.open()).read()).registry.entries);
 const pair=async button=>{const files=[],seen=new Promise(ok=>puppet.on("download",function on(d){files.push(d);if(files.length===2){puppet.off("download",on);ok();}}));await button.click();await seen;const out={};for(const d of files)out[d.suggestedFilename()]=fs.readFileSync(await d.path());return out;};
 const check=async(files,project)=>{const names=Object.keys(files),data=JSON.parse(files[names.find(n=>n.endsWith(".json"))]),png=new Uint8Array(files[data.image.file]),p=await P.loadSheet(data,png);
  for(const [n,c] of Object.entries(E.compile(project).clips)){let at=0;p.play(n,{restart:true});for(const f of c.frames){p.seek(at);assert.deepEqual(p.snapshot().pixels,f.pixels);at+=f.ms;}}return data;};
 const heart=await L.seal(L.migrate(require("../../library/heart.puppet.json"))),card=$("#local-assets .local-card");
 await puppet.goto(page);await $("#local-file").setInputFiles({name:"h.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(heart))});await puppet.getByText(/検証済み .*登録ボタン/).waitFor();
 await $("#local-name").fill("ハート");await $("#local-add").click();await puppet.getByText("新規素材を登録しました",{exact:true}).waitFor();
 // Edit it, reload the editor on the way, and send it back: a new version of the same asset.
 await card.getByRole("button",{name:"動作を編集"}).click();await puppet.getByText(/ライブラリの素材を編集用に複製しました/).waitFor();
 await $("#clip-id").fill("sway");await $("#add-clip").click();await $("#clip").selectOption("sway");
 await puppet.waitForFunction(()=>document.getElementById("autosave-status").dataset.state==="saved");await puppet.reload();await puppet.getByText("前回の続きを開きました。").waitFor();
 puppet.once("dialog",d=>d.accept());await $("#send-library").click();await puppet.getByText(/検証済み .*登録ボタン/).waitFor();
 assert.equal(await $("#local-target option:checked").textContent(),"「ハート」の新しい版にする");assert.equal(await $("#local-name").inputValue(),"ハート");await $("#local-add").click();await puppet.getByText("「ハート」の第2版として保存しました",{exact:true}).waitFor();
 let [a,...rest]=await stored();assert.equal(rest.length,0);assert.equal(a.revision,2);assert.deepEqual(a.older,[{revision:1,asset:heart}]);assert.equal(Object.keys(a.asset.clips).length,Object.keys(heart.clips).length+1);
 // Delivery files of the latest version, played outside the browser.
 const data=await check(await pair(card.getByRole("button",{name:/軽い組込用/})),L.compile(a.asset));assert.equal(data.revision,2);
 // Played inside the browser as well.
 const {png,data:own}=await require("../../src/sheet.js").pack(L.compile(a.asset));
 assert.equal(await puppet.evaluate(async([d,b])=>{const p=await Puppet.loadSheet(d,new Uint8Array(b)),host=document.createElement("div");document.body.append(host);p.mount(host).play(Object.keys(d.clips)[0]);const n=host.querySelector("canvas").width;p.destroy();host.remove();return n;},[own,[...png]]),heart.width);
 // Going back keeps the newer version too.
 await card.locator("summary",{hasText:"以前の版"}).click();await card.getByRole("button",{name:"この版に戻す"}).click();await puppet.getByText("第1版の内容を、第3版として保存しました。").waitFor();
 [a]=await stored();assert.equal(a.revision,3);assert.deepEqual(a.asset,heart);assert.deepEqual(a.older.map(v=>v.revision),[2,1]);
 await puppet.reload();await card.getByText(/第3版/).first().waitFor();await puppet.setViewportSize({width:320,height:700});assert.equal(await puppet.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await puppet.setViewportSize({width:900,height:800});
 // The same files from the export tab.
 await puppet.goto(url+"studio/motion.html");await $("#c08").click();await puppet.getByText("素材を読み込みました").waitFor();const c08=await check(await pair($("#save-sheet")),require("../../examples/c08.json"));assert.equal(c08.revision,null);
 assert.deepEqual(puppetErrors,[]);console.log("A9 light delivery files, new versions, going back, 320px layout PASS");
};
