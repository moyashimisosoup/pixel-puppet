"use strict";
// Local verification/extraction only. Never installs into a consumer or grants rights.
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const E=require("../src/core.js"),L=require("../src/layers.js");
const LIMIT=32*1024*1024;
const digest=b=>"sha256:"+crypto.createHash("sha256").update(b).digest("hex");
const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const exact=(x,keys)=>obj(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const str=(x,n)=>typeof x==="string"&&x.length>0&&x.length<=n&&x.trim()===x;
const uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const fail=m=>{throw Error(m);};
async function verify(pack){
 if(!exact(pack,["format","version","manifest","assets"])||pack.format!=="pixel-puppet-runtime-pack"||pack.version!==1||!Array.isArray(pack.assets)||!Array.isArray(pack.manifest)||pack.assets.length>32||pack.assets.length!==pack.manifest.length)fail("invalid pack envelope");
 if(Buffer.byteLength(JSON.stringify(pack))>LIMIT)fail("pack too large");
 const map=new Map(),records=[];
 for(const m of pack.manifest){
  if(!exact(m,["key","name","category","tags","width","height","clips","originalHash","sha256","bytes","rights"])||!uuid(m.key)||map.has(m.key)||!str(m.name,60)||!["character","icon","ui","scene","other"].includes(m.category)||!Array.isArray(m.tags)||m.tags.length>12||m.tags.some(t=>!str(t,24))||!Array.isArray(m.clips)||m.rights!=="unverified")fail("invalid manifest");
  map.set(m.key,m);
 }
 const seen=new Set();
 for(const a of pack.assets){
  if(!exact(a,["key","project"])||!uuid(a.key)||seen.has(a.key)||!map.has(a.key)||!obj(a.project)||a.project.version!==1)fail("invalid asset/key");
  seen.add(a.key);
  const m=map.get(a.key),json=JSON.stringify(a.project),c=E.compile(a.project);
  if(m.sha256!==digest(json)||m.bytes!==Buffer.byteLength(json))fail("project digest/size mismatch: "+a.key);
  if(m.width!==c.width||m.height!==c.height||JSON.stringify(m.clips)!==JSON.stringify(Object.keys(c.clips)))fail("manifest geometry/clip mismatch: "+a.key);
  const originalHash=await L.hash(L.migrate(a.project));
  if(m.originalHash!==originalHash)fail("original hash mismatch: "+a.key);
  records.push({key:a.key,file:a.key+".v1.puppet.json",json,manifest:m});
 }
 return records;
}
function read(file){
 const st=fs.statSync(file);if(!st.isFile()||st.size>LIMIT)fail("not a regular pack file or size exceeds 32 MiB");
 return JSON.parse(fs.readFileSync(file,"utf8"));
}
async function extract(pack,dir){
 const records=await verify(pack);
 // A new directory only: no consumer overwrite, no path from untrusted metadata.
 const out=path.resolve(dir);fs.mkdirSync(out,{recursive:false});
 try{
  for(const r of records)fs.writeFileSync(path.join(out,r.file),r.json,{flag:"wx"});
  const manifest={format:"pixel-puppet-extracted-runtime",version:1,rights:"unverified",assets:records.map(r=>({...r.manifest,file:r.file}))};
  fs.writeFileSync(path.join(out,"manifest.json"),JSON.stringify(manifest,null,2)+"\n",{flag:"wx"});
  return manifest;
 }catch(e){ // Do not delete files or directories: report incomplete output.
  throw Error("incomplete extraction; inspect new directory: "+e.message);
 }
}
async function main(args){
 if(args.length===2&&args[0]==="verify"){const records=await verify(read(args[1]));console.log(JSON.stringify({status:"verified",assets:records.map(r=>r.manifest),rights:"unverified"},null,2));}
 else if(args.length===3&&args[0]==="extract"){const m=await extract(read(args[1]),args[2]);console.log(JSON.stringify(m,null,2));}
 else fail("usage: node tools/runtime-pack.cjs verify PACK | extract PACK NEW_DIRECTORY");
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={verify,extract};
