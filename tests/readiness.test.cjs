"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),os=require("node:os"),crypto=require("node:crypto"),cp=require("node:child_process");
const S=require("../src/shape-draft.js"),C=require("../src/checkpoint.js"),stage=require("../tools/stage-web.cjs");
test("shape draft draws integer strokes without mutating input, erases and rejects invalid pixels",()=>{
 const p=[[1,1,1]],q=S.stroke(p,8,8,3,[2,2],[5,2],2);
 assert.deepEqual(p,[[1,1,1]]);assert.deepEqual(q,[[1,1,1],[2,2,2],[3,2,2],[4,2,2],[5,2,2]]);
 assert.deepEqual(S.stroke(q,8,8,3,[2,2],[5,2],0),p);
 assert.throws(()=>S.parse("[[0,0,0]]",8,8,3),/invalid/);assert.throws(()=>S.parse("[[0,0,1],[0,0,2]]",8,8,3),/duplicate/);
 assert.throws(()=>S.stroke(p,8,8,3,[0,0],[8,0],1),/stroke/);
});
test("checkpoint slots isolated, explicit and bounded",()=>{
 const m=new Map(),storage={setItem:(k,v)=>m.set(k,v),getItem:k=>m.get(k)??null,removeItem:k=>m.delete(k)};
 assert.equal(C.read(storage,"drawing"),null);C.store(storage,"drawing",{version:1});C.store(storage,"motion",{version:2});assert.equal(C.read(storage,"drawing").version,1);
 C.clear(storage,"drawing");assert.equal(C.read(storage,"drawing"),null);assert.equal(C.read(storage,"motion").version,2);
 assert.throws(()=>C.store(storage,"motion",{x:"x".repeat(4*1024*1024)}),/4 MiB/);assert.equal(C.read(storage,"motion").version,2);
 assert.throws(()=>C.read(storage,"other"),/slot/);m.set("pixel-puppet:checkpoint:v1:motion","{}");assert.throws(()=>C.read(storage,"motion"),/invalid/);
});
test("stage is exact allowlist, pinned and excludes repository metadata",()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"puppet-stage-")),out=path.join(tmp,"web");
 try{const m=stage.build(out);assert.equal(m.scope,"internal-release-rehearsal");assert.match(m.sourceCommit,/^[a-f0-9]{40}$/);assert.deepEqual(Object.keys(m.files),stage.files);
 const walk=(d)=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.relative(out,path.join(d,e.name)).replaceAll(path.sep,"/")]);
 assert.deepEqual(walk(out).sort(),[...stage.files,"stage-manifest.json"].sort());
 for(const [name,v] of Object.entries(m.files)){const b=fs.readFileSync(path.join(out,name));assert.equal(b.length,v.bytes);assert.equal(crypto.createHash("sha256").update(b).digest("hex"),v.sha256);}
 // Published bytes must equal the committed bytes on every OS. A mismatch usually means a stale CRLF checkout.
 for(const name of stage.files)assert.ok(fs.readFileSync(path.join(out,name)).equals(cp.execFileSync("git",["cat-file","blob","HEAD:"+name],{cwd:path.resolve(__dirname,"..")})),name+" differs from the committed bytes");
 assert.throws(()=>stage.build(out),/exists/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
test("fixture builder needs an explicit new output and reproduces the committed C08 file",()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"puppet-fixture-")),out=path.join(tmp,"c08.json"),tool=path.resolve(__dirname,"../tools/build-fixture.cjs"),source=path.resolve(__dirname,"../examples/c08.json"),before=fs.readFileSync(source);
 const run=(...a)=>cp.spawnSync(process.execPath,[tool,...a],{encoding:"utf8"});
 try{
  for(const a of [[],["--help"],[out,"extra"]]){const r=run(...a);assert.equal(r.status,1);assert.match(r.stderr,/Usage/);}
  assert.equal(fs.existsSync(out),false);assert.equal(run(out).status,0);assert.ok(fs.readFileSync(out).equals(before));
  const again=run(out);assert.equal(again.status,1);assert.match(again.stderr,/already exists/);assert.ok(fs.readFileSync(source).equals(before));
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
