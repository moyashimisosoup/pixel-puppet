"use strict";
// Runs tests/browser/*.cjs against one staged site. Each check gets its own browser context.
// Usage: node tests/browser-smoke.cjs [check-name ...]
// PIXEL_BROWSER=chromium|webkit, PIXEL_BROWSER_CHANNEL=msedge (local Edge), PIXEL_BROWSER_JOBS=3, PIXEL_BROWSER_TIMEOUT=ms per action (default 30000)
const playwright=require("playwright"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const checks=fs.readdirSync(path.join(__dirname,"browser")).filter(f=>f.endsWith(".cjs")&&f!=="helpers.cjs").map(f=>f.slice(0,-4)).sort();
const names=process.argv.slice(2),browserName=process.env.PIXEL_BROWSER||"chromium",channel=process.env.PIXEL_BROWSER_CHANNEL,jobs=Number(process.env.PIXEL_BROWSER_JOBS||3);
const unknown=names.filter(n=>!checks.includes(n));
if(unknown.length)throw Error("unknown check: "+unknown.join(", ")+" (available: "+checks.join(", ")+")");
if(!["chromium","webkit"].includes(browserName))throw Error("unsupported PIXEL_BROWSER");
if(!Number.isInteger(jobs)||jobs<1||jobs>8)throw Error("PIXEL_BROWSER_JOBS must be 1 to 8");
(async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"puppet-stage-browser-")),root=path.join(temp,"web");
 let browser,server;const failed=[];
 try{
  require("../tools/stage-web.cjs").build(root);
  server=require("./static-server.cjs")(root);
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const url="http://127.0.0.1:"+server.address().port+"/";
  browser=await playwright[browserName].launch({headless:true,...(channel?{channel}:{})});
  const queue=[...(names.length?names:checks)],total=queue.length;
  const worker=async()=>{
   for(let name;(name=queue.shift());){
    const start=Date.now(),context=await browser.newContext({acceptDownloads:true,viewport:{width:900,height:800}});if(process.env.PIXEL_BROWSER_TIMEOUT)context.setDefaultTimeout(Number(process.env.PIXEL_BROWSER_TIMEOUT));
    try{
     const puppet=await context.newPage(),puppetErrors=[];require("./browser/helpers.cjs").reveal(puppet);puppet.on("pageerror",e=>puppetErrors.push(e.message));
     await require("./browser/"+name+".cjs")({browser,browserName,puppet,puppetErrors,url});
     if(puppetErrors.length)throw Error("page errors: "+puppetErrors.join("; "));
     console.log("ok "+name+" ("+((Date.now()-start)/1000).toFixed(1)+"s)");
    }catch(e){failed.push(name);console.error("FAILED "+name+" ["+browserName+"]\n"+(e.stack||e));}
    finally{await context.close();}
   }
  };
  await Promise.all(Array.from({length:jobs},worker));
  if(failed.length)throw Error(failed.length+" of "+total+" browser checks failed: "+failed.join(", "));
  console.log("All "+total+" browser checks passed ["+browserName+"]");
 }finally{if(browser)await browser.close();if(server?.listening)await new Promise(r=>server.close(r));fs.rmSync(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
