"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),cp=require("node:child_process");
const U=require("../src/pixel-ui.js"),E=require("../src/core.js"),P=require("../src/png.js"),R=require("../src/runtime.js"),A=require("../tools/puppet.cjs");
test("nine-slice preserves corners and tiles center and edges at integer scale",()=>{
 const src=Uint8Array.from([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,0]);
 const out=U.nineSlice(src,4,4,7,6,[1,1,1,1]);
 assert.deepEqual([...out.slice(0,7)],[1,2,3,2,3,2,4]);assert.deepEqual([...out.slice(-7)],[13,14,15,14,15,14,0]);
 assert.deepEqual([...out.slice(7,14)],[5,6,7,6,7,6,8]);
 assert.deepEqual([...U.nineSlice(src,4,4,2,2,[1,1,1,1])],[1,4,13,0]);
 assert.throws(()=>U.nineSlice(src,4,4,1,2,[1,1,1,1]),/edges/);assert.throws(()=>U.nineSlice(src,4,4,2049,2,[1,1,1,1]),/dimensions/);
});
test("structured creation rejects unknown commands and exact PNG roundtrip",async()=>{
 const p=A.create({width:4,height:4,palette:["#00000000","#ffcc00ff"],ops:[{type:"line",args:[0,0,3,3,1]},{type:"paint",args:[1,2,1]}]});
 assert.deepEqual(p.rows,["1000","0100","0110","0001"]);
 const c=E.compile(p),b=A.encodePNG(c.original,c.width,c.height,c.palette);
 assert.deepEqual((await P.importPNG(b)).rows,p.rows);
 assert.throws(()=>A.create({width:2,height:2,ops:[{type:"constructor",args:[]}]}),/unknown/);
});
test("catalog references unique compatible samples, each action returns to original",()=>{
 const cat=require("../library/catalog.json");const ids=new Set();
 for(const item of cat.assets){assert.ok(!ids.has(item.id));ids.add(item.id);assert.equal(item.license,"pending");assert.match(item.file,/^[a-z]+\.puppet\.json$/);const p=require("../library/"+item.file),c=E.compile(p);
 assert.deepEqual(Object.keys(c.clips),item.clips);const player=R.create(p);for(const k of item.clips.filter(x=>x!=="idle")){const frames=c.clips[k].frames;assert.notDeepEqual(frames[1].pixels,c.original);player.play(k,{loop:false});player.advance(frames.reduce((n,f)=>n+f.ms,0));assert.deepEqual(player.snapshot().pixels,c.original);}player.destroy();}
 assert.equal(ids.size,3);
});
test("CLI process creates, inspects, renders, imports and refuses overwrite",()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"puppet-cli-")),cli=path.resolve(__dirname,"../tools/puppet.cjs"),run=(...a)=>cp.execFileSync(process.execPath,[cli,...a],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}),f=n=>path.join(tmp,n);
 try{fs.writeFileSync(f("spec.json"),JSON.stringify({width:4,height:4,ops:[{type:"paint",args:[1,1,1]}]}));run("create",f("spec.json"),f("asset.json"));const before=fs.readFileSync(f("asset.json"));
 assert.equal(JSON.parse(run("inspect",f("asset.json"))).opaque,1);run("render",f("asset.json"),f("asset.png"));run("import",f("asset.png"),f("again.json"));
 assert.deepEqual(JSON.parse(fs.readFileSync(f("again.json"))).rows,JSON.parse(before).rows);
 run("migrate",f("asset.json"),"demo",f("v2.json"));run("compile",f("v2.json"),f("v1.json"));assert.equal(JSON.parse(run("validate",f("v1.json"))).valid,true);
 assert.throws(()=>run("create",f("spec.json"),f("asset.json")));assert.deepEqual(fs.readFileSync(f("asset.json")),before);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
