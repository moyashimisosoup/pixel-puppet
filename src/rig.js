/* E20 authoring-only integer parent/child transform baking. No third-party code. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./layers.js"));else root.PuppetRig=factory(root.PuppetLayers);})(globalThis,function(L){
"use strict";
const fail=m=>{throw Error(m);},own=(o,k)=>Object.hasOwn(o,k);
const id=s=>typeof s==="string"&&/^[a-z][a-z0-9_-]{0,39}$/.test(s)&&!["constructor","prototype","__proto__"].includes(s);
const clone=x=>JSON.parse(JSON.stringify(x));
function hierarchy(layers,links){
 if(!Array.isArray(layers)||layers.length>32||!Array.isArray(links)||!links.length||links.length>=layers.length)fail("select at least one parent/child link");
 const known=new Set(layers.map(l=>l.id)),parent=new Map();
 for(const edge of links){
  if(!Array.isArray(edge)||edge.length!==2)fail("invalid link");
  const [child,root]=edge;
  if(!known.has(child)||!known.has(root)||child===root||parent.has(child))fail("invalid or duplicate child link");
  parent.set(child,root);
 }
 for(const name of known){
  let k=name;const seen=new Set();
  while(parent.has(k)){if(seen.has(k))fail("cyclic parent links");seen.add(k);k=parent.get(k);}
 }
 return parent;
}
function bake(p,source,name,links){
 L.compile(p);
 if(!id(name)||own(p.clips,name)||!own(p.clips,source))fail("invalid or duplicate clip selection");
 const parent=hierarchy(p.layers,links),layers=new Map(p.layers.map(l=>[l.id,l])),cl=p.clips[source];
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
 const q=clone(p);q.clips[name]={loop:cl.loop,returnToBase:cl.returnToBase,frames};
 // Existing compiler remains authoritative for bounds, locks, terminal and budget.
 L.compile(q);return q;
}
return Object.freeze({bake});
});
