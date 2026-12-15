"use strict";
// Offline developer/AI workflow. No GitHub write, network, human identity or publication.
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const E=require("../src/core.js"),L=require("../src/layers.js"),I=require("../src/image-request.js"),A=require("../src/animation-request.js"),S=require("../src/image-stamps.js"),M=require("../src/animation-stamps.js"),P=require("../src/png.js"),X=require("../src/pixelize.js"),G=require("../src/gif.js"),{encodePNG}=require("./puppet.cjs");
const fail=m=>{throw Error(m);},sha=b=>crypto.createHash("sha256").update(b).digest("hex"),json=o=>Buffer.from(JSON.stringify(o)),MiB=1024*1024;
function read(file,limit=MiB){const s=fs.lstatSync(file);if(!s.isFile()||s.size>limit)fail("invalid or oversized input file");return fs.readFileSync(file);}
function request(raw){const q=JSON.parse(raw);if(q.format==="pixel-puppet-image-request")return {q:I.request(raw),codec:I,type:"image"};if(q.format==="pixel-puppet-animation-request")return {q:A.request(raw),codec:A,type:"animation"};fail("unknown request format");}
function issue(type,spec){
 const allowed=["requestId","caller","width","height","maxColors","brief",type==="image"?"kind":"motions"];
 if(!["image","animation"].includes(type)||!spec||Array.isArray(spec)||typeof spec!=="object"||Object.keys(spec).some(k=>!allowed.includes(k)))fail("invalid request spec");
 return (type==="image"?I:A).makeRequest({...spec,requestId:spec.requestId??crypto.randomUUID()});
}
function list(){return {image:{presets:["spark","heart"],custom:S.list()},animation:M.list()};}
async function generate(q,template){
 const {type}=request(JSON.stringify(q));
 if(type==="animation")return M.create(q,template);
 if(q.kind!=="custom"){if(template!==q.kind)fail("template must match request kind");return I.prepare(q,JSON.stringify(await I.preset(q)));}
 return I.prepare(q,JSON.stringify(await I.proposal(q,S.create(template,q.width,q.height,q.maxColors))));
}
async function fromProject(q,p){
 const {type}=request(JSON.stringify(q));
 if(type==="animation")return A.prepare(q,p);
 if(p?.version===2)p=L.compile(await L.seal(p));
 const c=E.compile(p);if(c.width!==q.width||c.height!==q.height)fail("project dimensions differ from request");
 return I.prepare(q,JSON.stringify(await I.proposal(q,{palette:p.palette,rows:p.rows})));
}
async function fromPNG(q,bytes,mode,threshold){
 if(request(JSON.stringify(q)).type!=="image")fail("PNG can only fulfill an image request");
 const raster=await P.decode(bytes);
 return I.prepare(q,JSON.stringify(await I.proposal(q,X.convert(raster,q.width,q.height,q.maxColors,{mode,threshold}))));
}
async function payload(q,r){
 const {codec,type}=request(JSON.stringify(q)),p=await codec.verifyResult(q,JSON.stringify(r)),c=E.compile(p);
 const files={"request.json":json(q),"result.json":json(r),"asset.puppet.json":json(p),"original.png":encodePNG(c.original,c.width,c.height,c.palette)};
 if(type==="animation")for(const name of Object.keys(c.clips))files["clip-"+name+".gif"]=Buffer.from(G.encode(p,name).bytes);
 return files;
}
function manifest(q,r,files,selected=false){
 return {format:"pixel-puppet-evaluation-bundle",version:1,state:selected?"selected-for-evaluation":"candidate",scope:"evaluation-only",requestId:q.requestId,requestHash:r.requestHash,outputHash:r.outputHash,files:Object.fromEntries(Object.keys(files).sort().map(n=>[n,{bytes:files[n].length,sha256:sha(files[n])}]))};
}
function writeNew(dir,files,m){
 // Only a new directory, all payloads prepared and validated before writing.
 fs.mkdirSync(dir);
 try{for(const [n,b] of Object.entries({...files,"manifest.json":json(m)}))fs.writeFileSync(path.join(dir,n),b,{flag:"wx"});}
 catch(e){for(const n of [...Object.keys(files),"manifest.json"])try{fs.unlinkSync(path.join(dir,n));}catch{}try{fs.rmdirSync(dir);}catch{}throw e;}
}
async function createBundle(dir,q,r){
 const files=await payload(q,r),m=manifest(q,r,files);writeNew(dir,files,m);return m;
}
async function verify(dir){
 if(!fs.lstatSync(dir).isDirectory())fail("bundle must be a directory");
 const rd=n=>read(path.join(dir,n),4*MiB),m=JSON.parse(rd("manifest.json")),raw=rd("request.json").toString("utf8"),{q,codec}=request(raw),r=JSON.parse(rd("result.json"));
 const p=await codec.verifyResult(q,JSON.stringify(r)),c=E.compile(p);
 const files=await payload(q,r),selected=m.state==="selected-for-evaluation";
 if(selected)files["selection.json"]=json({format:"pixel-puppet-evaluation-selection",version:1,outputHash:r.outputHash,scope:"evaluation-only"});
 const expected=[...Object.keys(files),"manifest.json"].sort(),actual=fs.readdirSync(dir).sort();
 if(JSON.stringify(expected)!==JSON.stringify(actual))fail("bundle file set mismatch");
 // PNG byte encoding may differ between zlib versions; validate its decoded pixels exactly.
 for(const n of Object.keys(files)){
  const b=rd(n);
  if(n==="original.png"){
   const v=await P.decode(b);if(v.width!==c.width||v.height!==c.height)fail("PNG dimensions mismatch");
   const rgba=Buffer.alloc(c.original.length*4);c.original.forEach((v,i)=>Buffer.from(c.palette[v].slice(1),"hex").copy(rgba,i*4));
   if(!Buffer.from(v.rgba).equals(rgba))fail("PNG pixel mismatch");
  }else if(!b.equals(files[n]))fail("bundle payload mismatch: "+n);
  files[n]=b;
 }
 const checked=manifest(q,r,files,selected);
 if(JSON.stringify(m)!==JSON.stringify(checked))fail("bundle manifest mismatch");
 return {q,r,files,manifest:checked};
}
async function select(dir,outputHash,out){
 const v=await verify(dir);
 if(v.manifest.state!=="candidate"||outputHash!==v.r.outputHash)fail("candidate output hash confirmation required");
 const files={...v.files,"selection.json":json({format:"pixel-puppet-evaluation-selection",version:1,outputHash:v.r.outputHash,scope:"evaluation-only"})},m=manifest(v.q,v.r,files,true);
 writeNew(out,files,m);return m;
}
const usage="list | issue image|animation SPEC NEW_REQUEST | generate REQUEST TEMPLATE NEW_DIR | project REQUEST ASSET NEW_DIR | proposal REQUEST PROPOSAL NEW_DIR | png REQUEST PNG nearest|area ALPHA NEW_DIR | verify DIR | select DIR OUTPUT_HASH NEW_DIR";
async function main(args){
 const [cmd,...a]=args,show=o=>console.log(JSON.stringify(o,null,2)),q=()=>request(read(a[0]).toString("utf8")).q;
 if(cmd==="list"&&!a.length)return show(list());
 if(cmd==="issue"&&a.length===3){const r=issue(a[0],JSON.parse(read(a[1])));fs.writeFileSync(a[2],json(r),{flag:"wx"});return show(r);}
 if(cmd==="generate"&&a.length===3){const r=q();return show(await createBundle(a[2],r,await generate(r,a[1])));}
 if(cmd==="project"&&a.length===3){const r=q();return show(await createBundle(a[2],r,await fromProject(r,JSON.parse(read(a[1])))));}
 if(cmd==="proposal"&&a.length===3){const r=q();if(request(JSON.stringify(r)).type!=="image")fail("image proposal required");return show(await createBundle(a[2],r,await I.prepare(r,read(a[1],128*1024).toString("utf8"))));}
 if(cmd==="png"&&a.length===5){const r=q();if(!["nearest","area"].includes(a[2]))fail("invalid conversion mode");return show(await createBundle(a[4],r,await fromPNG(r,read(a[1],2*MiB),a[2],Number(a[3]))));}
 if(cmd==="verify"&&a.length===1)return show((await verify(a[0])).manifest);
 if(cmd==="select"&&a.length===3)return show(await select(a[0],a[1],a[2]));
 fail("usage: node tools/request.cjs "+usage);
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={issue,list,generate,fromProject,fromPNG,createBundle,verify,select,main};
