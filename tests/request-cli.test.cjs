"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),cp=require("node:child_process");
const E=require("../src/core.js"),A=require("../src/animation-request.js"),I=require("../src/image-request.js"),R=require("../tools/request.cjs"),L=require("../src/layers.js"),Rig=require("../src/rig.js");
const spec={requestId:"cli-example-123",caller:"test-app",width:16,height:16,maxColors:4,brief:"synthetic"};
test("E28b actual CLI request, candidate, explicit selection, verification and no overwrite",()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"pixel-request-")),f=n=>path.join(tmp,n),cli=path.resolve(__dirname,"../tools/request.cjs"),run=(...a)=>JSON.parse(cp.execFileSync(process.execPath,[cli,...a],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}));
 try{
  fs.writeFileSync(f("spec.json"),JSON.stringify({...spec,motions:[{name:"flutter",loop:true},{name:"hover",loop:true}]}));
  assert.ok(run("list").animation.some(x=>x.id==="butterfly"));
  const q=run("issue","animation",f("spec.json"),f("request.json"));assert.equal(q.format,"pixel-puppet-animation-request");
  const m=run("generate",f("request.json"),"butterfly",f("candidate"));
  assert.equal(m.state,"candidate");assert.deepEqual(run("verify",f("candidate")),m);
  assert.ok(fs.existsSync(f("candidate/clip-flutter.gif")));assert.ok(fs.existsSync(f("candidate/clip-hover.gif")));
  assert.throws(()=>run("select",f("candidate"),"wrong",f("bad")));assert.equal(fs.existsSync(f("bad")),false);
  const selected=run("select",f("candidate"),m.outputHash,f("delivery"));assert.equal(selected.state,"selected-for-evaluation");assert.deepEqual(run("verify",f("delivery")),selected);
  assert.throws(()=>run("generate",f("request.json"),"butterfly",f("candidate")));
  assert.deepEqual(run("verify",f("candidate")),m);
  assert.throws(()=>run("select",f("delivery"),m.outputHash,f("again")));
  fs.appendFileSync(f("delivery/clip-flutter.gif"),"x");assert.throws(()=>run("verify",f("delivery")));
  fs.writeFileSync(f("candidate/extra.txt"),"x");assert.throws(()=>run("verify",f("candidate")));
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
test("E28b static PNG roundtrip, v2 animation input and strict requests",async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"pixel-request-")),f=n=>path.join(tmp,n);
 try{
  const q=R.issue("image",{...spec,kind:"custom"}),r=await R.generate(q,"butterfly");await R.createBundle(f("image"),q,r);
  const v=await R.verify(f("image"));assert.equal(v.r.outputHash,r.outputHash);
  const p=await I.verifyResult(q,JSON.stringify(r)),r2=await R.fromPNG(q,fs.readFileSync(f("image/original.png")),"nearest",128);
  const p2=await I.verifyResult(q,JSON.stringify(r2));const rgba=c=>Array.from(c.original,i=>c.palette[i]);assert.deepEqual(rgba(E.compile(p)),rgba(E.compile(p2)));
  const source=Rig.recipe(Rig.practice(),"walk",{left:"paw-a",right:"paw-b"},"walk",true),aq=R.issue("animation",{...spec,motions:[{name:"walk",loop:true}]});
  const ar=await R.fromProject(aq,await L.seal(source)),ap=await A.verifyResult(aq,JSON.stringify(ar));assert.deepEqual(E.compile(ap).clips.walk,E.compile(L.compile(source)).clips.walk);
  await assert.rejects(()=>R.fromPNG(aq,Buffer.alloc(1),"nearest",128),/image request/);
  assert.throws(()=>R.issue("image",{...spec,kind:"custom",extra:"x"}),/invalid/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
test("E28b symlinked bundle files are refused",async t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"pixel-request-")),f=n=>path.join(tmp,n);
 try{
  const q=R.issue("image",{...spec,kind:"custom"});await R.createBundle(f("image"),q,await R.generate(q,"butterfly"));await R.verify(f("image"));
  fs.unlinkSync(f("image/original.png"));
  try{fs.symlinkSync(f("image/request.json"),f("image/original.png"));}
  catch(e){
   // Windows without Developer Mode cannot create symlinks. CI must always run this check.
   if(e.code==="EPERM"&&!process.env.CI){t.skip("symlink を作る権限がない環境のため省略（CI では必ず実行）");return;}
   throw e;
  }
  await assert.rejects(()=>R.verify(f("image")),/input file/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
