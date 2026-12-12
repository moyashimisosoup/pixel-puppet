"use strict";
// Read-only acceptance against the pinned consumer checkout, never deploy it.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),cp=require("node:child_process");
const E=require("../src/core.js"),R=require("../src/runtime.js"),L=require("../src/layers.js");
const PIN="c70a2f34e69f8fc24cee2a72d78031256bd313d3";
const cat=path.resolve(process.argv[2]||"");
assert.equal(cp.execFileSync("git",["-C",cat,"rev-parse","HEAD"],{encoding:"utf8"}).trim(),PIN);
const generated=require(path.join(cat,"tools/build-c08-assets.cjs"))();
for(const a of generated.assets)assert.deepEqual(fs.readFileSync(path.join(cat,a.path)),Buffer.from(a.bytes),"consumer actual PNG must match generator");
const original=require("../examples/c08.json"),converted=L.compile(L.migrate(original,"c08")),c=E.compile(converted),p=R.create(converted);
let count=0;
for(const name of generated.poses){
 let t=0;const clip=c.clips[name];assert.equal(clip.frames.length,6);
 p.play(name,{loop:false,restart:true});
 for(let i=0;i<6;i++){p.seek(t);assert.deepEqual(p.snapshot().pixels,generated.frame(name,i),name+" "+i);t+=clip.frames[i].ms;count++;}
}
p.stop();assert.deepEqual(p.snapshot().pixels,c.original);p.destroy();
console.log("Pinned Shortcut Cat "+PIN+": published-source PNG bytes + "+count+" frame pixels PASS; no consumer changes");
