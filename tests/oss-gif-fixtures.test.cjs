"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),{generate}=require("../tools/oss-gif-fixtures.cjs");
test("OSS comparison fixture is synthetic, deterministic, bounded and never overwrites",()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"pp-oss-"));
 try{
  const a=path.join(temp,"a"),b=path.join(temp,"b"),cases=generate(a);generate(b);
  assert.equal(cases.length,3);assert.equal(cases.reduce((n,c)=>n+c.width*c.height*c.pixels.length,0),50112);
  assert.deepEqual(cases.map(c=>c.loop),[true,false,true]);
  for(const c of cases){assert.deepEqual(c.delays,[20,30,100]);assert.deepEqual(fs.readFileSync(path.join(a,c.name+".gif")),fs.readFileSync(path.join(b,c.name+".gif")));assert.equal(c.bytes,fs.statSync(path.join(a,c.name+".gif")).size);}
  assert.deepEqual(fs.readFileSync(path.join(a,"expected.json")),fs.readFileSync(path.join(b,"expected.json")));assert.throws(()=>generate(a),/EEXIST/);
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
