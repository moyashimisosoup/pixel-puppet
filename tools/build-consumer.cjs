"use strict";
// Internal evaluation package. Code is MIT; no artwork license or public release is implied.
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),cp=require("node:child_process"),zlib=require("node:zlib");
const root=path.resolve(__dirname,"..");
const E=require("../src/core.js"),L=require("../src/layers.js");
const sha=b=>crypto.createHash("sha256").update(b).digest("hex");
const git=(...args)=>cp.execFileSync("git",args,{cwd:root,encoding:"utf8"}).trim();
function build(out){
 const dir=path.resolve(out);
 if(fs.existsSync(dir))throw Error("output directory already exists; choose a new directory");
 const commit=git("rev-parse","HEAD");
 if(git("status","--porcelain","--untracked-files=normal","--","src/core.js","src/runtime.js","src/layers.js","LICENSE","tools/build-consumer.cjs"))throw Error("package inputs must be committed");
 const base={version:1,width:8,height:8,palette:["#00000000","#34493fff","#e5b86aff"],rows:["00000000","00010000","00111000","01121100","00111000","00010000","00000000","00000000"],parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}};
 const v2=L.cut(L.migrate(base,"spark"),"spark",[11,18,19,20,25,26,27,28,29,34,35,36,43],[3,3]);
 const asset=L.compile(L.template(v2,"spark","bob","bounce"));E.compile(asset);
 const html='<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pixel Puppet consumer</title><h1>Pixel Puppet / standalone consumer</h1><div id="sprite"></div><button id="play">再生</button><button id="stop">停止</button><p id="status" role="status">読み込み中</p><script src="core.js"></script><script src="runtime.js"></script><script src="consumer.js"></script></html>';
 const js='"use strict";Puppet.load("./spark.puppet.json").then(p=>{p.mount("#sprite",{scale:8});document.getElementById("play").onclick=()=>p.play("bounce");document.getElementById("stop").onclick=()=>p.stop();document.getElementById("status").textContent="ready";addEventListener("pagehide",e=>{if(!e.persisted)p.destroy();});}).catch(e=>{document.getElementById("status").textContent=e.message;});\n';
 const files={"LICENSE":fs.readFileSync(path.join(root,"LICENSE")),"core.js":fs.readFileSync(path.join(root,"src/core.js")),"runtime.js":fs.readFileSync(path.join(root,"src/runtime.js")),"spark.puppet.json":Buffer.from(JSON.stringify(asset,null,2)),"index.html":Buffer.from(html),"consumer.js":Buffer.from(js),"README.md":Buffer.from("Internal evaluation package. The code is MIT licensed (LICENSE); the spark artwork is not licensed for redistribution. Serve this folder over static HTTP. Pin the source commit and verify file hashes in manifest.json. No third-party runtime dependencies.\n")};
 const manifest={format:1,sourceCommit:commit,scope:"internal-evaluation",runtimeGzipBytes:zlib.gzipSync(Buffer.concat([files["core.js"],Buffer.from("\n"),files["runtime.js"]])).length,files:Object.fromEntries(Object.entries(files).map(([n,b])=>[n,{bytes:b.length,sha256:sha(b)}]))};
 fs.mkdirSync(dir,{recursive:true});for(const [n,b] of Object.entries(files))fs.writeFileSync(path.join(dir,n),b,{flag:"wx"});fs.writeFileSync(path.join(dir,"manifest.json"),JSON.stringify(manifest,null,2)+"\n",{flag:"wx"});return manifest;
}
if(require.main===module){if(process.argv.length!==3)throw Error("usage: node tools/build-consumer.cjs NEW_OUTPUT_DIR");console.log(JSON.stringify(build(process.argv[2]),null,2));}
module.exports={build};
