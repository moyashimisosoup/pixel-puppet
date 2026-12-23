/* E20 authoring-only integer parent/child transform baking. No third-party code. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./layers.js"),require("./weld.js"));else root.PuppetRig=factory(root.PuppetLayers,root.PuppetWeld);})(globalThis,function(L,W){
"use strict";
const fail=m=>{throw Error(m);},own=(o,k)=>Object.hasOwn(o,k);
const id=s=>typeof s==="string"&&/^[a-z][a-z0-9_-]{0,39}$/.test(s)&&!["constructor","prototype","__proto__"].includes(s);
const clone=x=>JSON.parse(JSON.stringify(x));
function bake(p,source,name,links,allowUnknown=false){
 L.compile(p);
 if(!id(name)||own(p.clips,name)||!own(p.clips,source))fail("invalid or duplicate clip selection");
 const space=L.poseSpace(p.clips[source]);
 if(space==="baked")fail("already linked motion: use the original local source");
 if(space==="unknown"&&allowUnknown!==true)fail("unknown pose space: explicitly confirm unlinked source");
 const parent=L.validateRigLinks(p.layers,links===undefined?(p.rigLinks??[]):links);if(!parent.size)fail("select at least one parent/child link");
 const layers=new Map(p.layers.map(l=>[l.id,l])),cl=p.clips[source];
 const frames=cl.frames.map(f=>{
  if(f.patch?.length||f.order!==undefined)fail("linked motion requires pure poses (no raster patch or custom order)");
  const local=f.poses||{},world=new Map();
  function solve(k){
   if(world.has(k))return world.get(k);
   const l=layers.get(k),t=own(local,k)?local[k]:{},[ax,ay]=l.anchor;
   // Absolute-canvas affine representation of local pose; no rounding or rotation.
   const sx=t.flipX?-1:1,sy=t.flipY?-1:1,bx=(1-sx)*ax+(t.dx??0),by=(1-sy)*ay+(t.dy??0);
   const a=parent.has(k)?solve(parent.get(k)):{sx:1,sy:1,bx:0,by:0,visible:true};
   const w={sx:a.sx*sx,sy:a.sy*sy,bx:a.sx*bx+a.bx,by:a.sy*by+a.by,visible:a.visible&&(t.visible??true),variant:t.variant??"base"};
   world.set(k,w);return w;
  }
  const poses=Object.create(null);
  for(const l of p.layers){
   const w=solve(l.id),[ax,ay]=l.anchor;
   const t={dx:w.bx-(1-w.sx)*ax,dy:w.by-(1-w.sy)*ay,flipX:w.sx===-1,flipY:w.sy===-1,visible:w.visible,variant:w.variant};
   if(t.dx||t.dy||t.flipX||t.flipY||!t.visible||t.variant!=="base")poses[l.id]=t;
  }
  return {ms:f.ms,poses};
 });
 const q=clone(p);q.clips[name]={loop:cl.loop,returnToBase:cl.returnToBase,frames,generation:{method:"rig",space:"baked",sources:[source],params:{links:[...parent],confirmedUnknown:space==="unknown"}}};
 // Existing compiler remains authoritative for bounds, locks, terminal and budget.
 L.compile(q);return q;
}
// Frames for a chosen size. Shapes marked optional add in-between pictures when the part has them.
function tunedFrames(kind,size,shape){
 const steps=Array.from({length:size-1},(_,i)=>i+1),rest=ms=>({ms,poses:{}}),pose=(ms,poses)=>({ms,poses});
 if(kind==="breath"){
  const at=(ms,dy,name)=>pose(ms,{body:{...(dy?{dy:-dy}:{}),...shape("body",name)}});
  return [rest(500),at(140,0,"inhale"),...steps.map(k=>at(100,k,"inhale")),at(420,size,"full"),at(140,size,"inhale"),...steps.slice().reverse().map(k=>at(100,k,"inhale")),at(140,0,"inhale"),rest(400)];
 }
 if(kind==="surprise"){
  const at=(ms,dy,dx)=>pose(ms,{head:{dy:-dy},...(dx?{tail:{dx}}:{})});
  return [rest(160),...steps.map(k=>at(40,k,0)),at(80,size,0),at(80,size,-1),at(80,size,1),at(80,size,-1),at(240,size,0),...steps.slice().reverse().map(k=>at(60,k,0)),rest(300)];
 }
 const foot=(slot,ms,name)=>pose(ms,{[slot]:{...(name==="step"&&size>1?{dy:1-size}:{}),...shape(slot,name)}});
 const step=slot=>[foot(slot,80,"lift"),foot(slot,120,"step"),foot(slot,80,"lift")];
 return [rest(100),...step("left"),rest(100),...step("right"),rest(100)];
}
// Joins neighbors that show the same poses, such as in-betweens of a part without the optional shape.
function join(frames){
 const out=[];
 for(const f of frames){
  const poses=Object.fromEntries(Object.entries(f.poses).filter(([,t])=>Object.keys(t).length)),last=out.at(-1);
  if(last&&JSON.stringify(last.poses)===JSON.stringify(poses))last.ms+=f.ms;else out.push({ms:f.ms,poses});
 }
 return out;
}
/*
 * Build a separate candidate; scratch clips never enter the saved asset.
 * options {size:1..4,tempo:50..200} selects the smoother frames; without options the result is the original recipe.
 */
function recipe(p,kind,bindings,name,linked=false,options){
 L.compile(p);
 if(!id(name)||own(p.clips,name)||typeof linked!=="boolean")fail("invalid or duplicate recipe name");
 const spec=L.recipeSpec(kind);
 if(!bindings||typeof bindings!=="object"||Array.isArray(bindings)||Object.keys(bindings).length!==spec.length||!spec.every(s=>own(bindings,s.slot))||new Set(Object.values(bindings)).size!==spec.length)fail("select distinct required recipe parts");
 for(const s of spec){
  const l=p.layers.find(l=>l.id===bindings[s.slot]);
  if(!l||!s.roles.includes(l.role))fail("missing role "+s.slot+" ("+s.roles.join("/")+")");
  if(s.variant&&!own(l.variants||{},s.variant))fail("missing variant "+l.id+" / "+s.variant);
 }
 const links=linked?clone(p.rigLinks??[]):[];
 if(linked&&!links.length)fail("configure parent links first");
 const scratch=clone(p);scratch.clips={idle:{loop:true,returnToBase:true,frames:[{ms:100,poses:{}}]}};
 let q=scratch,cl;
 const rest=ms=>({ms,poses:{}}),pose=(ms,slot,t)=>({ms,poses:{[bindings[slot]]:t}});
 const one=(frames,returnToBase=true,loop=false)=>({frames,returnToBase,loop});
 if(kind==="breath"||kind==="turn"){
  q=L.template(q,bindings[kind==="breath"?"body":"head"],kind,"recipe-local");cl=q.clips["recipe-local"];
 }else if(kind==="surprise"){
  q=L.template(q,bindings.head,"bob","recipe-a");q=L.template(q,bindings.tail,"twitch","recipe-b");
  q=L.combine(q,"recipe-a","recipe-b","parallel","recipe-local");cl={...q.clips["recipe-local"],loop:false};
 }else if(kind==="sleep")cl=one([rest(200),pose(1000,"eyes",{variant:"closed"})],false);
 else if(kind==="wake")cl=one([pose(300,"eyes",{variant:"closed"}),rest(600)]);
 else if(kind==="walk")cl=one([rest(120),pose(140,"left",{variant:"step"}),rest(120),pose(140,"right",{variant:"step"}),rest(120)],true,true);
 else if(kind==="stretch")cl=one([rest(200),pose(800,"body",{variant:"stretch"}),rest(300)]);
 else if(kind==="poke")cl=one([rest(250),pose(180,"head",{variant:"poke"}),rest(350)]);
 let tuning={};
 if(options!==undefined){
  const {size=1,tempo=100}=options;
  if(![1,2,3,4].includes(size)||!Number.isInteger(tempo)||tempo<50||tempo>200)fail("invalid recipe size or tempo");
  if(["breath","surprise","walk"].includes(kind)){
   const shape=(slot,name)=>own(p.layers.find(l=>l.id===bindings[slot]).variants||{},name)?{variant:name}:{};
   cl={...cl,frames:join(tunedFrames(kind,size,shape)).map(f=>({ms:f.ms,poses:Object.fromEntries(Object.entries(f.poses).map(([slot,t])=>[bindings[slot],t]))}))};
  }
  cl={...cl,frames:cl.frames.map(f=>({...f,ms:Math.max(16,Math.min(10000,Math.round(f.ms*100/tempo)))}))};
  tuning={size,tempo};
 }
 const generation={method:"recipe",space:"local",sources:[],params:{kind,bindings:clone(bindings),links:[],...tuning}};
 q.clips["recipe-local"]={...cl,generation};L.compile(q);
 if(linked){q=bake(q,"recipe-local","recipe-baked",links);cl=q.clips["recipe-baked"];}
 const result=clone(p);
 result.clips[name]={...clone(cl),generation:{...generation,space:linked?"baked":"local",params:{kind,bindings:clone(bindings),links,...tuning}}};
 L.compile(result);return result;
}
// Original synthetic teaching sprite. No external artwork or consumer assets.
function practice(){
 const w=16,h=16,rows=Array.from({length:h},()=>Array(w).fill("0")),parts=[];
 const part=(id,role,anchor,pixels,variants={})=>{for(const [x,y,c] of pixels){if(rows[y][x]!=="0")fail("practice parts overlap");rows[y][x]=String(c);}parts.push({id,role,anchor,pixels,variants});};
 const rect=(x,y,width,height,c)=>Array.from({length:width*height},(_,i)=>[x+i%width,y+Math.floor(i/width),c]);
 const body=[...rect(5,8,6,3,1),...rect(6,11,4,1,1)];
 part("torso","body",[8,10],body,{stretch:[...rect(4,9,8,2,1),...rect(5,11,6,1,1)],inhale:[...body,[4,9,1]],full:[...body,[4,9,1],[4,10,1],[11,9,1]]});
 const eyes=[[5,5,2],[6,5,2],[9,5,2],[10,5,2]];
 const eyeKeys=new Set(eyes.map(([x,y])=>x+","+y));
 const head=[...rect(4,4,8,4,1).filter(([x,y])=>!eyeKeys.has(x+","+y)),[4,2,1],[4,3,1],[5,3,1],[10,3,1],[11,3,1],[11,2,1],[12,4,1],[7,6,3]];
 // Last nose pixel replaces a head pixel, not an additional layer.
 const headMap=new Map(head.map(a=>[a[0]+","+a[1],a])),headPixels=[...headMap.values()];
 part("face","head",[8,6],headPixels,{poke:headPixels.map(([x,y,c])=>[x+(x>=10?1:0),y,c])});
 part("gaze","eyes",[8,5],eyes,{closed:[[5,5,3],[6,5,3],[9,5,3],[10,5,3]]});
 part("tail-tip","tail",[11,10],[[11,10,1],[12,10,1],[13,9,1],[13,8,1]]);
 part("paw-a","foot",[6,12],[[5,12,1],[6,12,1]],{step:[[5,11,1],[6,11,1],[5,12,1]],lift:[[5,11,1],[5,12,1],[6,12,1]]});
 part("paw-b","foot",[10,12],[[9,12,1],[10,12,1]],{step:[[9,11,1],[10,11,1],[10,12,1]],lift:[[10,11,1],[9,12,1],[10,12,1]]});
 let p=L.migrate({version:1,width:w,height:h,palette:["#00000000","#34493fff","#dce9d2ff","#b88360ff"],rows:rows.map(r=>r.join("")),parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:500,ops:[]}]}}},"practice-cat");
 for(const l of parts){p=L.cut(p,l.id,l.pixels.map(([x,y])=>y*w+x),l.anchor,l.role);for(const [name,pixels] of Object.entries(l.variants))p=L.setVariant(p,l.id,name,pixels);}
 for(const [id,text] of [["torso","からだ"],["face","かお"],["gaze","目"],["tail-tip","しっぽ"],["paw-a","左足"],["paw-b","右足"]])p=L.renameLayer(p,id,text);
 // Paws end in the air, so an underlay there would hide the lifted step.
 p=W.plan(p,{radius:1,layerIds:["torso","face","gaze","tail-tip"]}).asset;
 return L.setRigLinks(p,[["face","torso"],["gaze","face"],["tail-tip","torso"]]);
}
return Object.freeze({bake,recipe,practice});
});
