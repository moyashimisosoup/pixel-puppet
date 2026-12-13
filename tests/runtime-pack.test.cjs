"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),crypto=require("node:crypto");
const E=require("../src/core.js"),L=require("../src/layers.js"),P=require("../tools/runtime-pack.cjs");
const key="12345678-1234-4234-8234-123456789abc",copy=x=>JSON.parse(JSON.stringify(x));
async function fixture(){
 const source=require("../library/heart.puppet.json"),v=await L.seal(L.migrate(source)),project=L.compile(v),c=E.compile(project),json=JSON.stringify(project);
 return {format:"pixel-puppet-runtime-pack",version:1,manifest:[{key,name:"heart",category:"icon",tags:["reward"],width:c.width,height:c.height,clips:Object.keys(c.clips),originalHash:v.originalHash,sha256:"sha256:"+crypto.createHash("sha256").update(json).digest("hex"),bytes:Buffer.byteLength(json),rights:"unverified"}],assets:[{key,project}]};
}
test("runtime pack verifies and extracts exact bytes to new directory only",async()=>{
 const p=await fixture(),r=await P.verify(p);assert.equal(r.length,1);
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"pp-pack-")),out=path.join(temp,"new");
 try{const m=await P.extract(p,out),file=path.join(out,m.assets[0].file);assert.deepEqual(E.compile(JSON.parse(fs.readFileSync(file))),E.compile(p.assets[0].project));assert.equal("sha256:"+crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex"),m.assets[0].sha256);await assert.rejects(P.extract(p,out));}finally{fs.rmSync(temp,{recursive:true,force:true});}
});
test("pack rejects mismatched metadata, hashes, duplicate keys, traversal, rights claims before writing",async()=>{
 const p=await fixture(),temp=fs.mkdtempSync(path.join(os.tmpdir(),"pp-reject-")),out=path.join(temp,"new");
 try{for(const mutate of [q=>q.manifest[0].width++,q=>q.manifest[0].bytes++,q=>q.manifest[0].sha256="bad",q=>q.manifest[0].originalHash="bad",q=>q.manifest[0].clips=[],q=>q.manifest[0].rights="approved",q=>{q.manifest.push(copy(q.manifest[0]));q.assets.push(copy(q.assets[0]));},q=>{q.manifest[0].key=q.assets[0].key="../escape";},q=>q.assets[0].project.rows=[],q=>q.manifest[0].extra=true]){
  const q=copy(p);mutate(q);await assert.rejects(P.extract(q,out));assert.equal(fs.existsSync(out),false);
 }}finally{fs.rmSync(temp,{recursive:true,force:true});}
});
function sample(){return L.cut(L.migrate({version:1,width:5,height:5,palette:["#00000000","#34493fff"],rows:["00000","00000","00100","00000","00000"],parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}}),"part",[12],[2,2]);}
test("new templates are integer poses, preserve original and return to base",()=>{
 for(const kind of ["breath","nod","twitch","turn"]){const p=sample(),before=copy(p),q=L.template(p,"part",kind,"motion"),c=E.compile(L.compile(q));assert.deepEqual(p,before);assert.deepEqual(c.clips.motion.frames[0].pixels,c.original);assert.deepEqual(c.clips.motion.frames.at(-1).pixels,c.original);assert.equal(q.clips.motion.returnToBase,true);}
});
test("template rejects missing required variant or out-of-bounds movement",()=>{
 const p=sample();assert.throws(()=>L.template(p,"part","walk","motion"),/variant/);
 const edge=L.cut(L.migrate({version:1,width:2,height:2,palette:["#00000000","#34493fff"],rows:["10","00"],parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}}),"part",[0],[0,0]);assert.throws(()=>L.template(edge,"part","breath","motion"),/bounds/);
 const q=L.setVariant(p,"part","step",[[3,2,1]]),r=L.template(q,"part","walk","motion"),c=E.compile(L.compile(r));assert.ok(c.clips.motion.frames.some(f=>f.pixels[13]===1));assert.deepEqual(c.clips.motion.frames.at(-1).pixels,c.original);
});
