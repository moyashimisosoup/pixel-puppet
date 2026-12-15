"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),cp=require("node:child_process"),R=require("../tools/request.cjs"),C=require("../tools/delivery-catalog.cjs");
const source="a".repeat(40),spec={caller:"test-app",width:16,height:16,maxColors:4,brief:"butterfly",motions:[{name:"flutter",loop:true}]};
test("E29a immutable versioned catalog, selected-only registration, exact export and corruption detection",async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"pixel-catalog-")),f=n=>path.join(tmp,n);
 try{
  const q=R.issue("animation",{...spec,requestId:"catalog-sample-01"}),r=await R.generate(q,"butterfly");
  await R.createBundle(f("candidate"),q,r);C.init(f("catalog"));
  await assert.rejects(()=>C.add(f("catalog"),"butterfly","1",source,f("candidate")),/select/);
  await R.select(f("candidate"),r.outputHash,f("selected"));
  const rec=await C.add(f("catalog"),"butterfly","1",source,f("selected"));assert.equal(rec.rights,"pending");assert.equal(rec.outputHash,r.outputHash);
  await assert.rejects(()=>C.add(f("catalog"),"butterfly","1",source,f("selected")),/EEXIST/);
  await assert.rejects(()=>C.add(f("catalog"),"../escape","2",source,f("selected")),/invalid/);
  await assert.rejects(()=>C.add(f("catalog"),"butterfly","02",source,f("selected")),/invalid/);
  await assert.rejects(()=>C.add(f("catalog"),"butterfly","2","main",f("selected")),/source commit/);
  const q2=R.issue("animation",{...spec,requestId:"catalog-sample-02",width:24,height:24}),r2=await R.generate(q2,"butterfly");
  await R.createBundle(f("candidate2"),q2,r2);await R.select(f("candidate2"),r2.outputHash,f("selected2"));await C.add(f("catalog"),"butterfly","2",source,f("selected2"));
  assert.deepEqual((await C.list(f("catalog"))).map(x=>[x.revision,x.outputHash]),[[1,r.outputHash],[2,r2.outputHash]]);
  const cli=path.resolve(__dirname,"../tools/delivery-catalog.cjs"),run=(...a)=>JSON.parse(cp.execFileSync(process.execPath,[cli,...a],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}));
  assert.deepEqual(run("inspect",f("catalog"),"butterfly","1"),rec);
  run("export",f("catalog"),"butterfly","1",f("export"));assert.deepEqual((await R.verify(f("export"))).manifest,(await R.verify(f("selected"))).manifest);
  assert.throws(()=>run("export",f("catalog"),"butterfly","1",f("export")));
  const record=f("catalog/butterfly/1/record.json");fs.writeFileSync(record,JSON.stringify({...rec,rights:"granted"}));await assert.rejects(()=>C.get(f("catalog"),"butterfly","1"),/metadata mismatch/);
  fs.writeFileSync(record,JSON.stringify(rec));fs.appendFileSync(f("catalog/butterfly/2/bundle/clip-flutter.gif"),"x");await assert.rejects(()=>C.list(f("catalog")),/payload mismatch/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
