"use strict";
const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),os=require("node:os"),http=require("node:http"),cp=require("node:child_process"),crypto=require("node:crypto");
const repo=path.resolve(__dirname,".."),consumer=path.resolve(process.argv[2]||".something-cat-check"),head="9befa860e0c4f263a666fcf82291a66e950f6206";
const git=(...a)=>cp.execFileSync("git",a,{cwd:consumer,encoding:"utf8"}).trim();
assert.equal(git("rev-parse","HEAD"),head);assert.equal(git("status","--porcelain","--untracked-files=no"),"");
const assetHash=()=>crypto.createHash("sha256").update(fs.readFileSync(path.join(consumer,"assets/cat.webp"))).digest("hex");
const evidence=process.env.PIXEL_PILOT_EVIDENCE?path.resolve(process.env.PIXEL_PILOT_EVIDENCE):null;
if(evidence)fs.mkdirSync(evidence,{recursive:true});
const before=assetHash(),temp=fs.mkdtempSync(path.join(os.tmpdir(),"pixel-consumer-")),stage=path.join(temp,"pixel");
require("../tools/stage-web.cjs").build(stage);
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".webp":"image/webp",".ttf":"font/ttf"};
async function server(root){
 const s=http.createServer((req,res)=>{try{const pathname=new URL(req.url,"http://localhost").pathname;const name=path.resolve(root,"."+pathname+(pathname.endsWith("/")?"index.html":""));if(!name.startsWith(root+path.sep)){res.writeHead(403).end();return;}const data=fs.readFileSync(name);res.writeHead(200,{"Content-Type":types[path.extname(name)]||"application/octet-stream"});res.end(data);}catch(e){res.writeHead(404).end();}});
 await new Promise(r=>s.listen(0,"127.0.0.1",r));return {s,url:"http://127.0.0.1:"+s.address().port+"/"};
}
async function scripts(page){for(const name of ["core.js","runtime.js","layers.js","image-request.js","animation-request.js","image-link.js"])await page.addScriptTag({path:path.join(repo,"src",name)});await page.addScriptTag({path:path.join(repo,"evaluation/something-cat-pilot.js")});}
(async()=>{
 let browser,app,pixel;try{
  app=await server(path.join(consumer,"_site"));pixel=await server(stage);browser=await chromium.launch({headless:true,args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  const errors=[],page=await browser.newPage({viewport:{width:390,height:844}});
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>{window.pilotRolls=[];Math.random=()=>window.pilotRolls.shift()??.99;});
  await page.goto(app.url);await page.locator("#cat-front").evaluate(i=>i.decode());await page.waitForFunction(()=>document.getElementById("cat").dataset.pose==="front");const originalSrc=await page.locator("#cat-front").getAttribute("src");
  await scripts(page);
  // Add developer-only controls to the isolated browser document, not consumer source.
  await page.evaluate(url=>{
   const req=PuppetAnimationRequest.makeRequest({requestId:crypto.randomUUID(),caller:"something-cat-evaluation",width:16,height:16,maxColors:4,brief:"小さな蝶",motions:[{name:"flutter",loop:true}]});
   window.pilot=PixelSomethingCatPilot.create(document.getElementById("environment"));
   window.pilotResult=null;window.pilotStatus="";const toolbar=document.createElement("div");toolbar.id="pilot-tools";toolbar.style.cssText="position:fixed;top:0;left:0;z-index:1000;background:white";
   const ask=document.createElement("button"),adopt=document.createElement("button");ask.id="pilot-ask";ask.textContent="評価用の蝶を依頼";adopt.id="pilot-adopt";adopt.textContent="受取素材を採用";adopt.disabled=true;toolbar.append(ask,adopt);document.body.append(toolbar);
   ask.onclick=()=>{window.pilotConnection=PuppetImageLink.connect(req,url,{onResult(p){window.pilotResult=p;adopt.disabled=false;},onStatus(s){window.pilotStatus=s;}},PuppetAnimationRequest);};
   adopt.onclick=()=>{window.pilot.install("butterfly",window.pilotResult,"flutter");toolbar.remove();};
  },pixel.url+"studio/animation-request.html");
  const pp=page.waitForEvent("popup");await page.locator("#pilot-ask").click();const creator=await pp;
  await creator.getByText("依頼を確認しました",{exact:true}).waitFor();await creator.locator("#template").selectOption("butterfly");await creator.locator("#generate").click();await creator.getByText("試写できます。まだ返却されていません。").waitFor();
  if(evidence){await creator.locator("#preview").scrollIntoViewIfNeeded();await creator.screenshot({path:path.join(evidence,"01-creator.png"),fullPage:true});}
  assert.equal(await page.locator("#pilot-adopt").isEnabled(),false);await creator.locator("#accept").click();await creator.locator("#return-direct").click();
  await page.waitForFunction(()=>window.pilotStatus==="verified"&&window.pilotResult);assert.equal(await page.locator("#pilot-adopt").isEnabled(),true);await creator.close();
  await page.locator("#pilot-adopt").click();assert.equal(await page.locator("#pilot-tools").count(),0);
  // Real pinned application's blank-tap -> environment spawn, not a mocked node.
  await page.evaluate(()=>window.pilotRolls=[0,.4,.1,0,.99]);await page.mouse.click(12,120);
  const obj=page.locator('.environment-object[data-kind="butterfly"]');await obj.waitFor({state:"attached"});
  await obj.locator("canvas[data-pixel-pilot]").waitFor({state:"attached"});assert.equal(await obj.getAttribute("aria-label"),"蝶");assert.equal(await obj.locator("svg").isVisible(),false);
  await page.waitForFunction(()=>window.pilot.snapshot()?.state.clip==="flutter");
  assert.equal(await page.locator("#cat-front").getAttribute("src"),originalSrc);
  if(evidence){
   await page.waitForFunction(()=>{const el=document.querySelector(".environment-object");return el&&Number(getComputedStyle(el).opacity)>.98;});
   await page.screenshot({path:path.join(evidence,"02-connected-cat.png")});
   const p=await page.evaluate(()=>window.pilotResult),c=require("../src/core.js").compile(p),g=require("../src/gif.js").encode(p,"flutter");
   fs.writeFileSync(path.join(evidence,"03-butterfly.gif"),g.bytes);
   fs.writeFileSync(path.join(evidence,"04-delivered-runtime.json"),JSON.stringify(p,null,2));
   const sheet=await browser.newPage({viewport:{width:660,height:238}});
   await sheet.setContent('<body style="margin:16px;background:#f7f3ec;font:14px system-ui;color:#34493f"><h2 style="font-size:17px">Pixel Puppet / butterfly · flutter</h2><div id="frames" style="display:flex;gap:12px"></div></body>');
   await sheet.evaluate(({palette,frames,w,h})=>{for(const [i,f] of frames.entries()){const box=document.createElement("div"),cv=document.createElement("canvas"),x=cv.getContext("2d");cv.width=w;cv.height=h;cv.style.cssText="width:128px;height:128px;image-rendering:pixelated;background:#fff;border:1px solid #ddd";const img=x.createImageData(w,h);f.pixels.forEach((v,k)=>{for(let b=0;b<4;b++)img.data[k*4+b]=parseInt(palette[v].slice(1+b*2,3+b*2),16);});x.putImageData(img,0,0);box.append(cv);const label=document.createElement("p");label.textContent=(i+1)+" / "+f.ms+" ms";box.append(label);document.getElementById("frames").append(box);}}, {palette:c.palette,w:c.width,h:c.height,frames:c.clips.flutter.frames.map(f=>({ms:f.ms,pixels:[...f.pixels]}))});
   await sheet.screenshot({path:path.join(evidence,"05-frame-sheet.png")});await sheet.close();
  }
  await page.emulateMedia({reducedMotion:"reduce"});await page.waitForFunction(()=>window.pilot.snapshot()?.state.clip===null);
  const actual=await page.evaluate(()=>[...window.pilot.snapshot().state.pixels]);const expected=require("../src/core.js").compile(await page.evaluate(()=>window.pilotResult)).original;assert.deepEqual(actual,[...expected]);
  await obj.focus();await obj.click();await obj.waitFor({state:"detached"});await page.waitForFunction(()=>window.pilot.snapshot()===null);
  // Restore original environment behavior in the absence of an approved asset.
  await page.evaluate(()=>{window.pilot.destroy();window.pilotConnection.dispose();});await page.reload();
  await page.locator("#cat-front").evaluate(i=>i.decode());await page.evaluate(()=>window.pilotRolls=[0,.1,.1,0,.99]);await page.mouse.click(12,120);
  const mouse=page.locator('.environment-object[data-kind="mouse"]');await mouse.waitFor({state:"attached"});assert.equal(await mouse.locator("canvas").count(),0);assert.equal(await mouse.locator("svg").count(),1);
  if(evidence){
   const baseline=await browser.newPage({viewport:{width:390,height:844}});await baseline.addInitScript(()=>{window.pilotRolls=[];Math.random=()=>window.pilotRolls.shift()??.99;});await baseline.goto(app.url);await baseline.locator("#cat-front").evaluate(i=>i.decode());await baseline.evaluate(()=>window.pilotRolls=[0,.4,.1,0,.99]);await baseline.mouse.click(12,120);await baseline.locator('.environment-object[data-kind="butterfly"] svg').waitFor({state:"visible"});await baseline.waitForFunction(()=>{const el=document.querySelector(".environment-object");return el&&Number(getComputedStyle(el).opacity)>.98;});await baseline.screenshot({path:path.join(evidence,"06-original-cat.png")});await baseline.close();
  }
  assert.deepEqual(errors,[]);assert.equal(assetHash(),before);assert.equal(git("status","--porcelain","--untracked-files=no"),"");
  console.log("E28a pinned APP-041 actual world: request/return, explicit evaluation adoption, butterfly runtime, reduced-motion base, touch/removal cleanup, original SVG fallback and cat bytes unchanged PASS");
 }finally{await browser?.close();for(const x of [app,pixel])if(x)await new Promise(r=>x.s.close(r));fs.rmSync(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
