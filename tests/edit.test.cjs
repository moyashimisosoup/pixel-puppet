"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),E=require("../src/core.js"),L=require("../src/layers.js"),R=require("../src/rig.js"),M=require("../src/messages.js");
const original=p=>Array.from(E.compile(L.compile(p)).original);
test("removing any part keeps the original, clears its references and never edits the source",()=>{
 const p=R.recipe(R.recipe(R.practice(),"surprise",{head:"face",tail:"tail-tip"},"surprise"),"walk",{left:"paw-a",right:"paw-b"},"walk");
 p.clips.walk.frames[0].order=p.layers.map(l=>l.id).reverse();L.compile(p);
 const before=JSON.stringify(p),rest=original(p);
 for(const l of p.layers){
  const q=L.removeLayer(p,l.id),c=E.compile(L.compile(q));
  assert.deepEqual(Array.from(c.original),rest);assert.deepEqual(Array.from(c.clips.idle.frames[0].pixels),rest);
  assert.equal(q.layers.length,p.layers.length-1);
  const {generation,...frames}=q.clips.walk;assert.ok(!JSON.stringify([frames,q.clips.surprise.frames,q.rigLinks||[]]).includes('"'+l.id+'"'));
  assert.equal(!!generation.edited,l.id.startsWith("paw-"));
 }
 assert.equal(JSON.stringify(p),before);
 let q=p;for(const l of p.layers)q=L.removeLayer(q,l.id);
 assert.deepEqual([q.baseRows,q.layers,q.rigLinks],[p.rows,[],undefined]);
 assert.deepEqual(L.layerUse(p,"face"),{clips:[{name:"surprise",frames:1}],links:2});assert.deepEqual(L.layerUse(p,"paw-a").clips,[{name:"walk",frames:1}]);
 assert.throws(()=>L.removeLayer(p,"none"),/unknown layer/);
});
test("removing a part replaces its underlay with the original pixels",()=>{
 let p=L.migrate({version:1,width:2,height:1,palette:["#00000000","#112233ff","#445566ff"],rows:["12"],parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}});
 p=L.underlay(L.cut(p,"ear",[0],[0,0]),0,0,2);assert.deepEqual(p.baseRows,["22"]);assert.deepEqual(L.removeLayer(p,"ear").baseRows,["12"]);
});
test("labels are optional, unique, limited and never reach v1",()=>{
 const p=R.practice(),v1=JSON.stringify(L.compile(p)),q=L.renameClip(L.renameLayer(p,"face","かお 1"),"idle","待機");
 assert.equal(JSON.stringify(L.compile(q)),v1);assert.equal(q.layers.find(l=>l.id==="face").label,"かお 1");
 assert.deepEqual(L.renameClip(L.renameLayer(q,"face","かお"),"idle","idle"),p);assert.equal(Object.hasOwn(L.renameLayer(q,"face","").layers.find(l=>l.id==="face"),"label"),false);
 assert.equal(L.renameLayer(q,"face","  かお 1 ").layers.find(l=>l.id==="face").label,"かお 1");
 for(const name of ["かお 1","gaze"])assert.throws(()=>L.renameLayer(q,"torso",name),/already used/);
 for(const name of ["a".repeat(41),"一\n二"])assert.throws(()=>L.renameLayer(q,"torso",name),/invalid label/);
 assert.equal([...L.renameLayer(q,"torso","😺".repeat(40)).layers[0].label].length,40);
 for(const bad of [1,""," x"]){const r=structuredClone(q);r.layers[0].label=bad;assert.throws(()=>L.compile(r),/invalid label/);const s=structuredClone(q);s.clips.idle.label=bad;assert.throws(()=>L.compile(s),/invalid label/);}
});
test("typed names become IDs when valid and labels with a fresh ID otherwise",()=>{
 const p=R.practice();
 assert.deepEqual(L.newName(p,"layer"," ear "),{id:"ear"});assert.deepEqual(L.newName(p,"layer","みみ"),{id:"part-1",label:"みみ"});
 assert.throws(()=>L.newName(p,"layer","face"),/already used/);assert.throws(()=>L.newName(p,"clip"," "),/invalid label/);
 assert.equal(L.newName(p,"clip","constructor").id,"motion-1");
 // A removed source stays in the provenance, so its ID is not given to another motion.
 let q=structuredClone(p);q.clips["motion-1"]={loop:false,returnToBase:true,frames:[{ms:100,poses:{}},{ms:100,poses:{}}],label:"ひとつめ"};
 q=L.tween(q,"motion-1",0,1,"linear","motion-2");assert.equal(q.clips["motion-2"].label,undefined);
 q=L.removeClip(q,"motion-1");assert.equal(L.newName(q,"clip","みっつめ").id,"motion-3");
});
test("a motion can be removed unless it is the last one",()=>{
 const p=R.recipe(R.practice(),"breath",{body:"torso"},"breath"),q=L.removeClip(p,"idle");
 assert.deepEqual(Object.keys(q.clips),["breath"]);assert.throws(()=>L.removeClip(q,"breath"),/last clip/);assert.throws(()=>L.removeClip(p,"none"),/unknown clip/);
});
test("every expected error of the editors has a Japanese message",()=>{
 const missing=[];let count=0;
 for(const f of ["core","layers","rig","weld","proposal","png","draft","shape-draft","checkpoint","library-store","gif","animation-request","image-link","pixelize","style-convert","reduce"]){
  const source=fs.readFileSync(path.join(__dirname,"../src",f+".js"),"utf8");
  // Literal messages, including both branches of a conditional argument.
  for(const [,args] of source.matchAll(/(?:fail|Error)\(([^;]*?)\)[;}]/g))for(const [,text] of args.matchAll(/"([^"]{6,})"/g)){if(text.startsWith("+"))continue;count++;if(!["","x","1,2","x (y)","x / y"].some(tail=>M.known(text+tail)))missing.push(f+": "+text);}
 }
 assert.ok(count>100);assert.deepEqual(missing,[]);
 const ja=/^[^a-z]*[\u3040-\u30ff\u4e00-\u9fff]/;
 for(const run of [()=>R.recipe(R.practice(),"walk",{left:"face",right:"paw-a"},"x"),()=>{const p=R.practice();delete p.layers.find(l=>l.id==="paw-a").variants.step;R.recipe(p,"walk",{left:"paw-a",right:"paw-b"},"x");},()=>JSON.parse("{")])assert.throws(run,e=>ja.test(M.text(e))&&!M.text(e).includes("想定外"));
 assert.equal(M.text(Error("素材を選んでください。")),"素材を選んでください。");assert.match(M.text(Error("boom")),/^想定外の問題.*boom/);
});
