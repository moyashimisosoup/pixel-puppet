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
  console.log("Pixel Puppet Chromium: C08 fixture, frame seek, locked original, validation and JSON export PASS");
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
