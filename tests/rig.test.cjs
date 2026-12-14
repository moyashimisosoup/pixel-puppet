"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),E=require("../src/core.js"),L=require("../src/layers.js"),R=require("../src/rig.js");
const bake=(p,source,name,links)=>R.bake(p,source,name,links,true); // legacy fixtures explicitly confirmed local
function fixture(){
 const rows=Array.from({length:9},(_,y)=>Array.from({length:9},(_,x)=>y===4&&[2,4,6].includes(x)?String((x/2)):"0").join(""));
 let p=L.migrate({version:1,width:9,height:9,palette:["#00000000","#aabbccff","#bbccddff","#ccddeeFF"],rows,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}},"rig");
 for(const [name,x] of [["body",4],["head",2],["ear",6]])p=L.cut(p,name,[36+x],[x,4]);
 return p;
}
function frame(p,name,i){return E.compile(L.compile(p)).clips[name].frames[i].pixels;}
test("nested parent translation and child-local motion bake exact pixels and preserve source",async()=>{
 let p=fixture();p.clips.walk={loop:true,returnToBase:true,frames:[{ms:70,poses:{body:{dy:-1},head:{dx:1},ear:{dx:-1}}},{ms:90,poses:{}}]};
 p=await L.seal(p);const before=JSON.stringify(p),q=bake(p,"walk","linked",[["head","body"],["ear","head"]]),v=frame(q,"linked",0);
 assert.equal(v[3*9+4],2);assert.equal(v[3*9+3],1);assert.equal(v[3*9+6],3);
 assert.equal(v[4*9+2],0);assert.equal(v[4*9+6],0);
 assert.deepEqual(frame(q,"linked",1),E.compile(L.compile(p)).original);assert.equal(JSON.stringify(p),before);assert.deepEqual(q.clips.walk,p.clips.walk);assert.equal((await L.seal(q)).originalHash,p.originalHash);
 assert.deepEqual(q.clips.linked.frames.map(f=>f.ms),[70,90]);
});
test("nested reflections about integer anchors and inherited visibility, variants and layer order",()=>{
 const p=fixture();p.layers.find(l=>l.id==="head").variants={blink:[[2,3,1]]};
 p.clips.move={loop:false,returnToBase:false,frames:[{ms:100,poses:{body:{flipX:true},head:{flipX:true,variant:"blink"},ear:{dx:-2,dy:1}}},{ms:120,poses:{body:{visible:false}}}]};
 const q=bake(p,"move","linked",[["head","body"],["ear","head"]]);const poses=q.clips.linked.frames[0].poses;
 assert.equal(poses.head.dx,4);assert.equal(poses.head.flipX,false);assert.equal(poses.head.variant,"blink");
 assert.equal(poses.ear.dx,2);assert.equal(poses.ear.dy,1);assert.equal(poses.ear.flipX,false);
 assert.equal(frame(q,"linked",0)[3*9+6],1);assert.equal(frame(q,"linked",0)[5*9+8],3);
 assert.ok(frame(q,"linked",1).every(v=>v===0));assert.equal(q.clips.linked.loop,false);assert.equal(q.clips.linked.returnToBase,false);
});
test("reject cycles, unknown/duplicate parents, patches, custom order, out-of-bounds and locks atomically",()=>{
 const p=fixture();p.clips.move={loop:false,returnToBase:false,frames:[{ms:100,poses:{body:{dx:3}}}]};
 const old=JSON.stringify(p);
 for(const links of [[],[["head","missing"]],[["head","head"]],[["head","body"],["head","ear"]],[["head","body"],["body","head"]],[["head","body"],["ear","head"],["body","ear"]]]){
  assert.throws(()=>bake(p,"move","linked",links));assert.equal(JSON.stringify(p),old);
 }
 assert.throws(()=>bake(p,"move","linked",[["ear","body"]]),/out of bounds/);
 assert.throws(()=>bake(p,"move","idle",[["head","body"]]),/duplicate/);
 const q=fixture();q.locked=[38];q.clips.move={loop:false,returnToBase:false,frames:[{ms:100,poses:{body:{dy:-1}}}]};
 assert.throws(()=>bake(q,"move","linked",[["head","body"]]),/protected/);
 q.locked=[];q.clips.move.frames[0].patch=[[0,0,1]];assert.throws(()=>bake(q,"move","linked",[["head","body"]]),/pure poses/);
 q.clips.move.frames[0].patch=[];q.clips.move.frames[0].order=["body","head","ear"];assert.throws(()=>bake(q,"move","linked",[["head","body"]]),/pure poses/);
});
test("identity links preserve every original frame; result remains ordinary v2",()=>{
 const p=fixture(),q=bake(p,"idle","linked",[["ear","head"],["head","body"]]);
 assert.deepEqual(frame(q,"linked",0),frame(p,"idle",0));assert.equal(q.version,2);assert.equal(Object.hasOwn(q,"rig"),false);
});

test("persistent links are validated authoring metadata, never implicitly applied",async()=>{
 const p=fixture();p.clips.motion={loop:true,returnToBase:true,frames:[{ms:80,poses:{body:{dy:-1}}},{ms:100,poses:{}}]};
 const before=await L.seal(p),q=L.setRigLinks(before,[["ear","head"],["head","body"]]);
 assert.deepEqual(q.rigLinks,[["head","body"],["ear","head"]]);
 assert.deepEqual(L.compile(q),L.compile(before));assert.equal((await L.seal(q)).originalHash,before.originalHash);
 assert.equal(Object.hasOwn(L.compile(q),"rigLinks"),false);assert.equal(Object.hasOwn(before,"rigLinks"),false);
 const restored=await L.seal(JSON.parse(JSON.stringify(q))),baked=bake(restored,"motion","linked");
 assert.deepEqual(baked.rigLinks,q.rigLinks);assert.equal(frame(baked,"linked",0)[3*9+6],3);
 const cleared=L.setRigLinks(baked,[]);assert.equal(Object.hasOwn(cleared,"rigLinks"),false);assert.deepEqual(L.compile(cleared),L.compile(baked));
});
test("malformed persisted links and missing or renamed parts refuse compilation",async()=>{
 const p=fixture();for(const links of [null,{},[["head","missing"]],[["head","head"]],[["head","body"],["body","head"]],[["head","body"],["head","ear"]]]){
  const q={...p,rigLinks:links};assert.throws(()=>L.compile(q));await assert.rejects(L.seal(q));
 }
 const q=L.setRigLinks(p,[["head","body"]]);q.layers.find(l=>l.id==="body").id="other";
 assert.throws(()=>L.compile(q),/link/);
 assert.throws(()=>bake(p,"idle","linked"),/select at least one/);
});

test("E23a generated provenance prevents direct and derived rebaking",async()=>{
 const p=fixture();p.clips.move={loop:true,returnToBase:true,frames:[{ms:100,poses:{body:{dy:-1}}},{ms:100,poses:{}}]};
 const linked=L.setRigLinks(p,[["head","body"]]);
 assert.throws(()=>R.bake(linked,"move","no"),/unknown pose space/);
 const q=R.bake(linked,"move","baked",undefined,true);
 assert.deepEqual(q.clips.baked.generation,{method:"rig",space:"baked",sources:["move"],params:{links:[["head","body"]],confirmedUnknown:true}});
 const restored=await L.seal(JSON.parse(JSON.stringify(q)));
 assert.throws(()=>R.bake(restored,"baked","again",undefined,true),/already linked/);
 const smooth=L.tween(restored,"baked",0,2,"linear","smooth");
 assert.equal(L.poseSpace(smooth.clips.smooth),"baked");
 const combined=L.combine(smooth,"smooth","idle","sequence","mix");
 assert.equal(L.poseSpace(combined.clips.mix),"baked");
 assert.throws(()=>R.bake(combined,"mix","again",undefined,true),/already linked/);
 assert.equal(Object.hasOwn(L.compile(combined).clips.baked,"generation"),false);
 const edited=JSON.parse(JSON.stringify(combined));edited.clips.move.frames[0].poses.body.dy=-2;
 assert.deepEqual(edited.clips.baked,combined.clips.baked);
 assert.deepEqual(L.compile(edited).clips.baked,L.compile(combined).clips.baked);
 edited.clips.baked.generation.space="local";assert.throws(()=>L.compile(edited),/invalid rig generation/);
});
test("E23a local templates are reusable; unknown composition remains unknown",()=>{
 const p=L.setRigLinks(fixture(),[["head","body"]]),q=L.template(p,"body","breath","breath");
 assert.equal(L.poseSpace(q.clips.breath),"local");
 const r=R.bake(q,"breath","linked");assert.equal(r.clips.linked.generation.params.confirmedUnknown,false);
 const s=L.combine(r,"breath","idle","sequence","unknown");
 assert.equal(L.poseSpace(s.clips.unknown),"unknown");
 assert.throws(()=>R.bake(s,"unknown","again"),/unknown pose space/);
 const t=L.tween(q,"breath",0,2,"linear","local");assert.equal(L.poseSpace(t.clips.local),"local");
});

test("E23b recipes bind semantic roles, preserve source and optionally bake saved links",()=>{
 const p=fixture();p.layers.find(l=>l.id==="body").role="body";p.layers.find(l=>l.id==="head").role="head";p.layers.find(l=>l.id==="ear").role="tail";
 const source=L.setRigLinks(p,[["head","body"]]),before=JSON.stringify(source);
 const q=R.recipe(source,"breath",{body:"body"},"breathing",true);
 assert.equal(JSON.stringify(source),before);assert.deepEqual(Object.keys(q.clips),["idle","breathing"]);
 assert.equal(L.poseSpace(q.clips.breathing),"baked");assert.equal(frame(q,"breathing",1)[3*9+2],1);
 assert.throws(()=>R.bake(q,"breathing","again",undefined,true),/already linked/);
 const r=R.recipe(source,"surprise",{head:"head",tail:"ear"},"surprise");
 assert.equal(r.clips.surprise.loop,false);assert.equal(L.poseSpace(r.clips.surprise),"local");
 assert.deepEqual(frame(r,"surprise",r.clips.surprise.frames.length-1),E.compile(L.compile(r)).original);
 assert.throws(()=>R.recipe(source,"turn",{head:"ear"},"wrong"),/missing role/);
 assert.throws(()=>R.recipe(source,"sleep",{eyes:"head"},"wrong"),/missing role/);
});
test("E23b required variants and distinct feet are enforced, sleep/wake endpoints exact",()=>{
 const p=fixture();p.layers[0].role="body";p.layers[1].role="eyes";p.layers[2].role="foot";
 assert.throws(()=>R.recipe(p,"sleep",{eyes:p.layers[1].id},"sleep"),/missing variant/);
 p.layers[1].variants={closed:[]};const q=R.recipe(p,"sleep",{eyes:p.layers[1].id},"sleep");
 assert.equal(q.clips.sleep.returnToBase,false);assert.equal(q.clips.sleep.frames[1].poses[p.layers[1].id].variant,"closed");
 const r=R.recipe(q,"wake",{eyes:p.layers[1].id},"wake");
 assert.deepEqual(frame(r,"wake",1),E.compile(L.compile(r)).original);
 assert.throws(()=>R.recipe(p,"walk",{left:"ear",right:"ear"},"walk"),/distinct/);
 p.layers[0].role="foot";for(const l of [p.layers[0],p.layers[2]])l.variants={step:l.pixels.map(([x,y,c])=>[x,y+1,c])};
 const w=R.recipe(p,"walk",{left:p.layers[0].id,right:p.layers[2].id},"walk");
 assert.deepEqual(Object.keys(w.clips.walk.frames[1].poses),[p.layers[0].id]);
 assert.deepEqual(Object.keys(w.clips.walk.frames[3].poses),[p.layers[2].id]);
 assert.deepEqual(frame(w,"walk",4),E.compile(L.compile(w)).original);
});

test("E24 role edit is metadata only, validated and roundtrippable",async()=>{
 const p=R.practice(),before=JSON.stringify(p),q=L.setRole(p,"torso","custom-body");
 assert.equal(JSON.stringify(p),before);assert.deepEqual(L.compile(q),L.compile(p));assert.equal((await L.seal(q)).originalHash,(await L.seal(p)).originalHash);
 assert.equal(L.poseSpace(q.clips.idle),"unknown");assert.throws(()=>L.setRole(q,"torso","Bad role"));assert.throws(()=>L.setRole(q,"missing","head"));
 assert.equal(Object.hasOwn(L.setRole(q,"torso","").layers[0],"role"),false);
});
test("E24 practice cat supports all eight recipes with changed pixels and preserved source",()=>{
 const p=R.practice(),before=JSON.stringify(p),bindings={breath:{body:"torso"},sleep:{eyes:"gaze"},wake:{eyes:"gaze"},turn:{head:"face"},surprise:{head:"face",tail:"tail-tip"},walk:{left:"paw-a",right:"paw-b"},stretch:{body:"torso"},poke:{head:"face"}};
 for(const [kind,b] of Object.entries(bindings))for(const linked of [false,true]){
  const q=R.recipe(p,kind,b,"made",linked),c=E.compile(L.compile(q)),frames=c.clips.made.frames;
  assert.ok(frames.some(f=>f.pixels.some((v,i)=>v!==c.original[i])),kind+" must visibly change");
  if(q.clips.made.returnToBase)assert.deepEqual(frames.at(-1).pixels,c.original);
  assert.equal(L.poseSpace(q.clips.made),linked?"baked":"local");assert.equal(JSON.stringify(p),before);
 }
});
