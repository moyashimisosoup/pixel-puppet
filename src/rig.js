/* E20 authoring-only integer parent/child transform baking. No third-party code. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./layers.js"));else root.PuppetRig=factory(root.PuppetLayers);})(globalThis,function(L){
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
// Build a separate candidate; scratch clips never enter the saved asset.
function recipe(p,kind,bindings,name,linked=false){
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
 const generation={method:"recipe",space:"local",sources:[],params:{kind,bindings:clone(bindings),links:[]}};
 q.clips["recipe-local"]={...cl,generation};L.compile(q);
 if(linked){q=bake(q,"recipe-local","recipe-baked",links);cl=q.clips["recipe-baked"];}
 const result=clone(p);
 result.clips[name]={...clone(cl),generation:{...generation,space:linked?"baked":"local",params:{kind,bindings:clone(bindings),links}}};
 L.compile(result);return result;
}
return Object.freeze({bake,recipe});
});
