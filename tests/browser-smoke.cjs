"use strict";
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".png":"image/png",".gif":"image/gif",".webmanifest":"application/manifest+json"};
const server=http.createServer((req,res)=>{
 const target=path.resolve(root,"."+new URL(req.url,"http://localhost").pathname);
 if(target!==root&&!target.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 const file=target===root?path.join(root,"index.html"):target;
 try{const data=fs.readFileSync(file);res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"});res.end(data);}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const url="http://127.0.0.1:"+server.address().port+"/";
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const puppet=await browser.newPage({acceptDownloads:true,viewport:{width:900,height:800}});
  const puppetErrors=[];puppet.on("pageerror",e=>puppetErrors.push(e.message));
  await puppet.goto(url);
  await puppet.getByText("検証成功: 7動作").waitFor();
  await puppet.locator("#clip").selectOption("hop");
  const pixels=()=>puppet.locator("#motion").evaluate(c=>Array.from(c.getContext("2d").getImageData(0,0,c.width,c.height).data));
  const p0=await pixels();
  await puppet.locator("#frame").evaluate(el=>{el.value=2;el.dispatchEvent(new Event("input"));});
  assert.notDeepEqual(await pixels(),p0);
  await puppet.locator("#frame").evaluate(el=>{el.value=5;el.dispatchEvent(new Event("input"));});
  assert.deepEqual(await pixels(),p0);
  const project=await puppet.locator("#project").inputValue();
  const invalid=JSON.parse(project);invalid.rows[0]="1"+invalid.rows[0].slice(1);
  await puppet.locator("#project").fill(JSON.stringify(invalid));
  await puppet.locator("#apply").click();
  await puppet.getByText(/検証失敗/).waitFor();assert.deepEqual(await pixels(),p0);
  await puppet.locator("#reset").click();
  await puppet.getByText("検証成功: 7動作").waitFor();
  const saved=puppet.waitForEvent("download");await puppet.locator("#save").click();
  assert.equal((await saved).suggestedFilename(),"project.json");
  assert.deepEqual(puppetErrors,[]);
  // Verify both exported files, not only download events.
  const downloads=[];
  const collect=d=>downloads.push(d);
  puppet.on("download",collect);
  await puppet.locator("#export").click();
  await puppet.waitForFunction(()=>true);
  for(let i=0;i<100&&downloads.length<2;i++)await new Promise(r=>setTimeout(r,50));
  puppet.off("download",collect);
  assert.equal(downloads.length,2);
  const png=downloads.find(d=>d.suggestedFilename()==="sprites.png");
  const json=downloads.find(d=>d.suggestedFilename()==="sprites.json");
  assert.ok(png&&json);
  const pngBytes=fs.readFileSync(await png.path()),meta=JSON.parse(fs.readFileSync(await json.path(),"utf8"));
  const core=require("../src/core.js"),a=core.atlas(core.compile(require("../examples/c08.json")));
  assert.deepEqual(meta,a.metadata);
  const decoded=await puppet.evaluate(async b64=>{
    const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const bmp=await createImageBitmap(new Blob([bytes],{type:"image/png"}));
    const canvas=document.createElement("canvas");canvas.width=bmp.width;canvas.height=bmp.height;
    const ctx=canvas.getContext("2d");ctx.drawImage(bmp,0,0);bmp.close();
    return {width:canvas.width,height:canvas.height,pixels:Array.from(ctx.getImageData(0,0,canvas.width,canvas.height).data)};
  },pngBytes.toString("base64"));
  assert.equal(decoded.width,a.width);assert.equal(decoded.height,a.height);
  const palette=core.compile(require("../examples/c08.json")).palette;
  const expected=Array.from(a.pixels).flatMap(v=>[0,1,2,3].map(i=>parseInt(palette[v].slice(1+2*i,3+2*i),16)));
  assert.deepEqual(decoded.pixels,expected);
  await puppet.goto(url+"examples/runtime.html");
  await puppet.getByText("2素材の読み込み成功").waitFor();
  assert.equal(await puppet.locator("canvas").count(),2);
  const details=await puppet.evaluate(()=>{
    const p=Puppet.create({version:1,width:2,height:1,palette:["#00000000","#112233ff"],rows:["10"],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}});
    const holder=document.createElement("div");document.body.append(holder);
    p.mount(holder,{scale:4});
    const canvas=holder.querySelector("canvas"),ctx=canvas.getContext("2d");
    const result={width:canvas.width,css:canvas.style.width,smoothing:ctx.imageSmoothingEnabled,pixels:Array.from(ctx.getImageData(0,0,2,1).data)};
    p.destroy();result.removed=holder.children.length===0;holder.remove();return result;
  });
  assert.deepEqual(details,{width:2,css:"8px",smoothing:false,pixels:[17,34,51,255,0,0,0,0],removed:true});
  await puppet.locator("#cat-hop").click();await puppet.locator("#icon-play").click();
  await puppet.locator("#cat-stop").click();await puppet.locator("#icon-stop").click();
  assert.deepEqual(puppetErrors,[]);
  // Create a real PNG, import via file picker, save both products, and reimport exported PNG.
  const tiny=await puppet.evaluate(()=>{
    const c=document.createElement("canvas");c.width=2;c.height=2;
    const ctx=c.getContext("2d"),img=ctx.createImageData(2,2);
    img.data.set([17,34,51,255,0,0,0,0,255,0,0,255,17,34,51,255]);ctx.putImageData(img,0,0);
    return c.toDataURL("image/png").split(",")[1];
  });
  await puppet.goto(url+"examples/import.html");
  await puppet.locator("#file").setInputFiles({name:"tiny.png",mimeType:"image/png",buffer:Buffer.from(tiny,"base64")});
  await puppet.getByText("取り込み成功：新規素材として作成").waitFor();
  const imported=JSON.parse(await puppet.locator("#json").inputValue());
  assert.deepEqual(imported.rows,["10","21"]);assert.deepEqual(imported.palette,["#00000000","#112233ff","#ff0000ff"]);
  const pngSaved=puppet.waitForEvent("download");await puppet.locator("#save-png").click();
  const pngAgain=fs.readFileSync(await (await pngSaved).path());
  const jsonSaved=puppet.waitForEvent("download");await puppet.locator("#save-json").click();
  assert.deepEqual(JSON.parse(fs.readFileSync(await (await jsonSaved).path(),"utf8")),imported);
  await puppet.locator("#file").setInputFiles({name:"again.png",mimeType:"image/png",buffer:pngAgain});
  await puppet.getByText("取り込み成功：新規素材として作成").waitFor();
  assert.deepEqual(JSON.parse(await puppet.locator("#json").inputValue()),imported);
  await puppet.locator("#file").setInputFiles({name:"bad.png",mimeType:"image/png",buffer:Buffer.from("bad")});
  await puppet.getByText(/取り込み拒否/).waitFor();assert.equal(await puppet.locator("#save-json").isDisabled(),true);
  assert.equal(await puppet.locator("#preview canvas").count(),0);
  assert.deepEqual(puppetErrors,[]);
  console.log("Strict PNG import, export, reimport and rejection PASS");
  console.log("Pixel Puppet Chromium: C08 fixture, frame seek, locked original, validation and JSON export PASS");
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
