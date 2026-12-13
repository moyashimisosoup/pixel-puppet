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
return Object.freeze({bake});
});
