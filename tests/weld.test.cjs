"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),E=require("../src/core.js"),L=require("../src/layers.js"),R=require("../src/rig.js"),W=require("../src/weld.js");
const BINDINGS={breath:{body:"torso"},sleep:{eyes:"gaze"},wake:{eyes:"gaze"},turn:{head:"face"},surprise:{head:"face",tail:"tail-tip"},walk:{left:"paw-a",right:"paw-b"},stretch:{body:"torso"},poke:{head:"face"}};
const frames=(p,name)=>{const c=E.compile(L.compile(p));return c.clips[name].frames.map(f=>({ms:f.ms,pixels:f.pixels,gaps:W.gaps(c.original,f.pixels,c.width,c.height).length}));};
const kinds=fs=>new Set(fs.map(f=>f.pixels.join())).size;
// Synthetic 64 px person: head on the shoulders, one arm beside the body.
function person(){
 const w=64,h=64,rows=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>(x-32)**2/144+(y-20)**2/196<1?"1":x>=22&&x<42&&y>=33&&y<60?"2":x>=42&&x<48&&y>=35&&y<54?"3":"0").join(""));
 let p=L.migrate({version:1,width:w,height:h,palette:["#00000000","#e0b090ff","#4060a0ff","#304878ff"],rows,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}});
 const cells=c=>rows.join("").split("").flatMap((v,i)=>v===c?[i]:[]);
 p=L.cut(p,"head",cells("1"),[32,33],"head");p=L.cut(p,"arm",cells("3"),[42,36],"arm");
 p.clips.swing={loop:true,returnToBase:true,frames:[[{},{}],[{dy:-1},{dy:-1,dx:1}],[{dy:-2},{dy:-2,dx:2}],[{dy:-3},{dx:3}],[{},{}]].map(([head,arm])=>({ms:150,poses:{head,arm}}))};
 return p;
}
test("the underlay removes at least nine tenths of the gaps of a moving person",()=>{
 const p=person(),q=W.plan(p,{radius:3}).asset,sum=a=>frames(a,"swing").reduce((n,f)=>n+f.gaps,0);
 assert.ok(sum(p)>50);assert.ok(sum(q)*10<=sum(p),sum(p)+" -> "+sum(q));
});
test("the underlay keeps the original, existing underlay, parts and the source",()=>{
 const p=L.underlay(person(),32,32,3),before=JSON.stringify(p);
 for(const radius of [1,2,3,4]){
  const {asset,cells}=W.plan(p,{radius});assert.equal(JSON.stringify(p),before);
  assert.deepEqual(E.compile(L.compile(asset)).original,E.compile(L.compile(p)).original);assert.deepEqual(asset.layers,p.layers);assert.equal(asset.baseRows[32][32],"3");
  assert.ok(cells.length&&cells.every(([x,y])=>p.baseRows[y][x]==="0"&&p.rows[y][x]!=="0"));
  assert.equal(W.plan(asset,{radius}).cells.length,0);
 }
 const arm=W.plan(p,{radius:2,layerIds:["arm"]}).cells;assert.ok(arm.length&&arm.every(([x,,c])=>x>=42&&c===2));
 for(const radius of [0,5,1.5])assert.throws(()=>W.plan(p,{radius}),/weld radius/);assert.throws(()=>W.plan(p,{layerIds:["none"]}),/unknown layer/);
});
test("a detail inside a part does not lend its color and receives the part's color",()=>{
 let p=R.practice();p.baseRows=p.baseRows.map(r=>r.replace(/./g,"0"));
 const cells=W.plan(p,{radius:1}).cells,at=id=>new Set(p.layers.find(l=>l.id===id).pixels.map(([x,y])=>x+","+y)),face=at("face"),gaze=at("gaze");
 assert.ok(cells.filter(([x,y])=>face.has(x+","+y)).every(c=>c[2]!==2));assert.equal(cells.filter(([x,y])=>gaze.has(x+","+y)).length,4);
});
test("gaps count enclosed openings, not a moved outline",()=>{
 const o=[1,1,1,1,1];assert.deepEqual(W.gaps(o,[1,0,0,1,1],5,1),[1,2]);assert.deepEqual(W.gaps(o,[0,1,1,1,0],5,1),[]);assert.deepEqual(W.gaps([1,1,0,1,1],[1,0,0,1,1],5,1),[]);
});
test("practice cat has no gaps in any recipe and more pictures in tuned ones",()=>{
 const p=R.practice();assert.ok(p.layers.every(l=>l.pixels.length));
 for(const [kind,b] of Object.entries(BINDINGS))for(const linked of [false,true])for(const options of [undefined,{},{size:1,tempo:50}]){
  const q=R.recipe(p,kind,b,"made",linked,options),fs=frames(q,"made");assert.equal(Math.max(...fs.map(f=>f.gaps)),0,kind);
  if(options&&["breath","walk","surprise"].includes(kind))assert.ok(kinds(fs)>=4,kind);
  if(q.clips.made.returnToBase)assert.deepEqual(Array.from(fs.at(-1).pixels),Array.from(E.compile(L.compile(p)).original));
 }
});
test("size and tempo are recorded, bounded and leave the default recipe unchanged",()=>{
 const p=R.practice(),total=c=>c.frames.reduce((n,f)=>n+f.ms,0);
 const plain=R.recipe(p,"breath",BINDINGS.breath,"a").clips.a;assert.deepEqual(plain.generation.params,{kind:"breath",bindings:BINDINGS.breath,links:[]});assert.deepEqual(plain.frames.map(f=>f.ms),[600,180,300,600]);
 const slow=R.recipe(p,"breath",BINDINGS.breath,"a",true,{size:2,tempo:50}).clips.a,fast=R.recipe(p,"breath",BINDINGS.breath,"a",true,{size:2,tempo:200}).clips.a;
 assert.equal(total(slow),4*total(fast));assert.deepEqual([slow.generation.params.size,slow.generation.params.tempo],[2,50]);assert.equal(Math.min(...slow.frames.map(f=>f.poses.torso?.dy??0)),-2);
 for(const o of [{size:0},{size:5},{size:1.5},{tempo:49},{tempo:201}])assert.throws(()=>R.recipe(p,"breath",BINDINGS.breath,"a",false,o),/size or tempo/);
 const bad=R.recipe(p,"breath",BINDINGS.breath,"a",false,{});bad.clips.a.generation.params.size=9;assert.throws(()=>L.compile(bad),/recipe generation/);
});
