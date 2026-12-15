"use strict";
// Local immutable evaluation delivery registry. Not the browser's authoring library.
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),R=require("./request.cjs");
const fail=m=>{throw Error(m);},json=o=>Buffer.from(JSON.stringify(o)),hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const header={format:"pixel-puppet-delivery-catalog",version:1,scope:"evaluation-only"};
const idOk=x=>typeof x==="string"&&/^[a-z][a-z0-9_-]{0,39}$/.test(x)&&!["constructor","prototype","__proto__","catalog"].includes(x);
const revOk=x=>typeof x==="string"&&/^[1-9][0-9]{0,5}$/.test(x);
const commitOk=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x);
function dir(p){if(!fs.lstatSync(p).isDirectory())fail("expected ordinary directory: "+p);return p;}
function read(p){const s=fs.lstatSync(p);if(!s.isFile()||s.size>65536)fail("invalid catalog metadata");return fs.readFileSync(p);}
function exists(p){try{fs.lstatSync(p);return true;}catch(e){if(e.code==="ENOENT")return false;throw e;}}
function exact(actual,expected){if(JSON.stringify(actual)!==JSON.stringify(expected))fail("catalog metadata mismatch");}
function root(p){const d=dir(path.resolve(p));exact(JSON.parse(read(path.join(d,"catalog.json"))),header);return d;}
function init(p){fs.mkdirSync(p);try{fs.writeFileSync(path.join(p,"catalog.json"),json(header),{flag:"wx"});}catch(e){try{fs.rmdirSync(p);}catch{}throw e;}return header;}
function address(base,id,revision){
 if(!idOk(id)||!revOk(revision))fail("invalid asset id or revision");
 return {parent:path.join(base,id),entry:path.join(base,id,revision)};
}
function record(id,revision,sourceCommit,v){
 if(!commitOk(sourceCommit))fail("source commit must be a full lowercase Git SHA");
 if(v.manifest.state!=="selected-for-evaluation")fail("select candidate before registration");
 return {format:"pixel-puppet-delivery-record",version:1,assetId:id,revision:Number(revision),scope:"evaluation-only",rights:"pending",sourceCommit,caller:v.q.caller,requestId:v.q.requestId,requestHash:v.r.requestHash,outputHash:v.r.outputHash,bundleManifestHash:"sha256:"+hash(json(v.manifest)),width:v.q.width,height:v.q.height,maxColors:v.q.maxColors,motions:v.q.motions??[]};
}
function writeBundle(out,v){
 fs.mkdirSync(out);
 try{for(const [name,bytes] of Object.entries({...v.files,"manifest.json":json(v.manifest)}))fs.writeFileSync(path.join(out,name),bytes,{flag:"wx"});}
 catch(e){fs.rmSync(out,{recursive:true,force:true});throw e;}
}
async function add(base,id,revision,sourceCommit,bundle){
 base=root(base);const {parent,entry}=address(base,id,revision),v=await R.verify(bundle),r=record(id,revision,sourceCommit,v);
 if(!exists(parent))fs.mkdirSync(parent);else dir(parent);
 fs.mkdirSync(entry);
 try{writeBundle(path.join(entry,"bundle"),v);fs.writeFileSync(path.join(entry,"record.json"),json(r),{flag:"wx"});}
 catch(e){fs.rmSync(entry,{recursive:true,force:true});throw e;}
 return r;
}
async function get(base,id,revision){
 const {parent,entry}=address(root(base),id,revision);dir(parent);dir(entry);
 exact(fs.readdirSync(entry).sort(),["bundle","record.json"]);
 const r=JSON.parse(read(path.join(entry,"record.json"))),v=await R.verify(path.join(entry,"bundle")),expected=record(id,revision,r.sourceCommit,v);
 exact(r,expected);return {record:expected,bundle:v};
}
async function list(base){
 base=root(base);const entries=[];
 for(const id of fs.readdirSync(base).sort()){
  if(id==="catalog.json")continue;if(!idOk(id))fail("unexpected catalog entry: "+id);
  const parent=dir(path.join(base,id)),revisions=fs.readdirSync(parent);
  if(revisions.some(x=>!revOk(x)))fail("invalid revision directory");
  for(const rev of revisions.sort((a,b)=>Number(a)-Number(b))){
   if(entries.length>=512)fail("catalog exceeds 512 entries; use separate catalog");
   entries.push((await get(base,id,rev)).record);
  }
 }
 return entries;
}
async function exportBundle(base,id,revision,out){const v=await get(base,id,revision);writeBundle(out,v.bundle);return v.record;}
async function main(args){
 const [cmd,...a]=args,show=x=>console.log(JSON.stringify(x,null,2));
 if(cmd==="init"&&a.length===1)return show(init(a[0]));
 if(cmd==="add"&&a.length===5)return show(await add(...a));
 if(cmd==="list"&&a.length===1)return show(await list(a[0]));
 if(cmd==="inspect"&&a.length===3)return show((await get(...a)).record);
 if(cmd==="export"&&a.length===4)return show(await exportBundle(...a));
 fail("usage: node tools/delivery-catalog.cjs init NEW_CATALOG | add CATALOG ASSET_ID REVISION SOURCE_COMMIT SELECTED_BUNDLE | list CATALOG | inspect CATALOG ID REVISION | export CATALOG ID REVISION NEW_DIR");
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={init,add,get,list,exportBundle,main};
