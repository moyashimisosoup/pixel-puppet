/* v2 authoring format. Compile to exact v1 patches for the existing lightweight runtime. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./core.js"));else root.PuppetLayers=factory(root.PixelPuppet);})(globalThis,function(E){
"use strict";
const fail=m=>{throw Error(m);},int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const id=s=>typeof s==="string"&&/^[a-z][a-z0-9_-]{0,39}$/.test(s)&&!["constructor","prototype","__proto__"].includes(s);
// Optional display name for people. IDs stay the stable keys used by v1, Runtime and AI proposals.
const label=s=>typeof s==="string"&&s===s.trim()&&[...s].length>=1&&[...s].length<=40&&!/[\p{Cc}\u2028\u2029]/u.test(s);
const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const clone=x=>JSON.parse(JSON.stringify(x));
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const rows=(a,w,h)=>Array.from({length:h},(_,y)=>Array.from(a.subarray(y*w,(y+1)*w),v=>v.toString(16)).join(""));
const baseClip={loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]};
function plain(p){return {version:1,width:p.width,height:p.height,palette:p.palette,rows:p.rows,locked:p.locked||[],parts:{},clips:{idle:baseClip}};}
function validateRigLinks(layers,links){
 if(!Array.isArray(layers)||layers.length>32||!Array.isArray(links)||links.length>layers.length)fail("invalid parent links");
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
function setRigLinks(p,links){
 compile(p);const parent=validateRigLinks(p.layers,links),q=clone(p);
 const ordered=p.layers.filter(l=>parent.has(l.id)).map(l=>[l.id,parent.get(l.id)]);
 if(ordered.length)q.rigLinks=ordered;else delete q.rigLinks;
 compile(q);return q;
}
function model(p){
 if(!obj(p)||p.version!==2||!id(p.id)||!int(p.revision,1,1000000))fail("invalid v2 asset identity");
 if(p.originalHash!==undefined&&!/^sha256:[0-9a-f]{64}$/.test(p.originalHash))fail("invalid original hash");
 const c=E.compile(plain(p)),w=c.width,h=c.height,n=w*h;
 const b=E.compile({...plain(p),rows:p.baseRows,locked:[]}).original;
 if(!Array.isArray(p.layers)||p.layers.length>32)fail("invalid layers");
 const layers=new Map();let count=0;
 function index(x,y){if(!int(x,0,w-1)||!int(y,0,h-1))fail("layer coordinate out of bounds");return y*w+x;}
 for(const l of p.layers){
  if(!obj(l)||!id(l.id)||layers.has(l.id)||!Array.isArray(l.anchor)||l.anchor.length!==2||!Array.isArray(l.pixels)||!l.pixels.length||l.pixels.length>n)fail("invalid layer");
  index(...l.anchor);
  if(l.role!==undefined&&!id(l.role))fail("invalid role");
  if(l.label!==undefined&&!label(l.label))fail("invalid label");
  function checkPixels(pixels,allowEmpty=false){
   if(!Array.isArray(pixels)||(!allowEmpty&&!pixels.length)||pixels.length>n)fail("invalid variant pixels");
   const seen=new Set();for(const q of pixels){if(!Array.isArray(q)||q.length!==3||!int(q[2],1,c.palette.length-1))fail("invalid layer pixel");const i=index(q[0],q[1]);if(seen.has(i))fail("duplicate layer pixel");seen.add(i);}
   count+=pixels.length;if(count>n*4)fail("too many layer pixels");
  }
  checkPixels(l.pixels);
  if(l.variants!==undefined){if(!obj(l.variants)||Object.keys(l.variants).length>16)fail("invalid variants");for(const [name,pixels] of Object.entries(l.variants)){if(!id(name)||name==="base")fail("invalid variant name");checkPixels(pixels,true);}}
  layers.set(l.id,l);
 }
 function compose(poses={},order=p.layers.map(l=>l.id)){
  if(!obj(poses)||Object.keys(poses).some(k=>!layers.has(k)))fail("unknown pose layer");
  if(!Array.isArray(order)||order.length!==layers.size||new Set(order).size!==layers.size||order.some(k=>!layers.has(k)))fail("invalid layer order");
  const out=b.slice();
  for(const k of order){
   const l=layers.get(k),t=own(poses,k)?poses[k]:{};
   if(!obj(t)||Object.keys(t).some(k=>!["dx","dy","visible","flipX","flipY","variant"].includes(k)))fail("invalid pose");
   const {dx=0,dy=0,visible=true,flipX=false,flipY=false}=t;
   if(!int(dx,-w,w)||!int(dy,-h,h)||[visible,flipX,flipY].some(v=>typeof v!=="boolean"))fail("invalid pose values");
   const variant=t.variant??"base";
   if(typeof variant!=="string"||(variant!=="base"&&!own(l.variants||{},variant)))fail("unknown variant");
   if(!visible)continue;
   for(const [x,y,v] of (variant==="base"?l.pixels:l.variants[variant]))out[index((flipX?2*l.anchor[0]-x:x)+dx,(flipY?2*l.anchor[1]-y:y)+dy)]=v;
  }
  return out;
 }
 if(Object.hasOwn(p,"rigLinks"))validateRigLinks(p.layers,p.rigLinks);
 if(!same(compose(),c.original))fail("rest composition differs from original");
 return {c,w,h,n,compose,index};
}
// Authoring-only provenance. Historical names are labels, not live dependencies.
// Recipe slots are semantic roles, never guesses from layer IDs.
function recipeSpec(kind){
 const specs={
  breath:[{slot:"body",roles:["body"]}],
  sleep:[{slot:"eyes",roles:["eyes"],variant:"closed"}],
  wake:[{slot:"eyes",roles:["eyes"],variant:"closed"}],
  turn:[{slot:"head",roles:["head"]}],
  surprise:[{slot:"head",roles:["head"]},{slot:"tail",roles:["tail"]}],
  walk:[{slot:"left",roles:["foot","feet"],variant:"step"},{slot:"right",roles:["foot","feet"],variant:"step"}],
  stretch:[{slot:"body",roles:["body"],variant:"stretch"}],
  poke:[{slot:"head",roles:["head"],variant:"poke"}]
 };
 if(!own(specs,kind))fail("unknown recipe");
 return specs[kind];
}
function poseSpace(cl){return cl.generation?.space??"unknown";}
function validateGeneration(g){
 if(!obj(g)||!["template","rig","combine","tween","recipe"].includes(g.method)||!["local","baked","unknown"].includes(g.space)||!Array.isArray(g.sources)||g.sources.some(s=>!id(s))||!obj(g.params))fail("invalid motion generation");
 const keys=(o,ks)=>Object.keys(o).length===ks.length&&ks.every(k=>own(o,k));
 if(Object.keys(g).some(k=>!["method","space","sources","params","edited"].includes(k))||(own(g,"edited")&&typeof g.edited!=="boolean"))fail("invalid generation fields");
 const a=g.params;
 if(g.method==="template"){
  if(g.space!=="local"||g.sources.length||!keys(a,["layer","kind"])||!id(a.layer)||!["blink","bob","sway","breath","nod","twitch","turn","walk"].includes(a.kind))fail("invalid template generation");
 }else if(g.method==="rig"){
  if(g.space!=="baked"||g.sources.length!==1||!keys(a,["links","confirmedUnknown"])||typeof a.confirmedUnknown!=="boolean"||!Array.isArray(a.links)||!a.links.length||a.links.length>32||a.links.some(e=>!Array.isArray(e)||e.length!==2||!e.every(id)))fail("invalid rig generation");
  const historical=[...new Set(a.links.flat())].map(id=>({id}));validateRigLinks(historical,a.links);
 }else if(g.method==="recipe"){
  const tuned=own(a,"size")||own(a,"tempo");
  if(g.sources.length||!keys(a,["kind","bindings","links",...(tuned?["size","tempo"]:[])])||(tuned&&(!int(a.size,1,4)||!int(a.tempo,50,200)))||!obj(a.bindings)||!Array.isArray(a.links)||a.links.length>31||g.space!==(a.links.length?"baked":"local"))fail("invalid recipe generation");
  const slots=recipeSpec(a.kind).map(s=>s.slot);
  if(!keys(a.bindings,slots)||!Object.values(a.bindings).every(id)||new Set(Object.values(a.bindings)).size!==slots.length||a.links.some(e=>!Array.isArray(e)||e.length!==2||!e.every(id)))fail("invalid recipe bindings");
  if(a.links.length)validateRigLinks([...new Set(a.links.flat())].map(id=>({id})),a.links);
 }else if(g.method==="combine"){
  if(g.sources.length!==2||!keys(a,["mode"])||!["parallel","sequence"].includes(a.mode))fail("invalid composition generation");
 }else if(g.sources.length!==1||!keys(a,["index","count","curve"])||!int(a.index,0,254)||!int(a.count,1,32)||!["linear","ease-in","ease-out","ease-in-out"].includes(a.curve))fail("invalid tween generation");
}
function compile(p){
 const m=model(p),{c,w,n,compose,index}=m;
 if(!obj(p.clips))fail("invalid clips");
 const names=Object.keys(p.clips);if(!names.length||names.length>32||names.some(k=>!id(k)))fail("invalid clips");
 const clips=Object.create(null);let total=0;
 for(const name of names){
  const cl=p.clips[name];
  if(!obj(cl)||typeof cl.loop!=="boolean"||typeof cl.returnToBase!=="boolean"||!Array.isArray(cl.frames)||!cl.frames.length||cl.frames.length>256)fail("invalid clip");
  if(cl.label!==undefined&&!label(cl.label))fail("invalid label");
  if(own(cl,"generation"))validateGeneration(cl.generation);
  total+=cl.frames.length;if(total>512||total*n>8388608)fail("project too large");
  const frames=cl.frames.map(f=>{
   if(!obj(f)||!int(f.ms,16,10000))fail("invalid frame duration");
   const out=compose(f.poses===undefined?{}:f.poses,f.order===undefined?p.layers.map(l=>l.id):f.order);
   if(f.patch!==undefined){
    if(!Array.isArray(f.patch)||f.patch.length>n)fail("invalid frame patch");
    const seen=new Set();
    for(const q of f.patch){if(!Array.isArray(q)||q.length!==3||!int(q[2],0,c.palette.length-1))fail("invalid frame patch");const i=index(q[0],q[1]);if(seen.has(i))fail("duplicate frame patch");seen.add(i);out[i]=q[2];}
   }
   return {ms:f.ms,ops:[E.diff(c.original,out,w)]};
  });
  clips[name]={loop:cl.loop,returnToBase:cl.returnToBase,frames};
 }
 const portable={...plain(p),clips};
 E.compile(portable);return portable;
}
function migrate(source,assetId="sprite"){
 const c=E.compile(source),clips=Object.create(null);
 if(!id(assetId))fail("invalid asset id");
 for(const [name,cl] of Object.entries(c.clips)){
  clips[name]={loop:cl.loop,returnToBase:source.clips[name].returnToBase,frames:cl.frames.map(f=>({ms:f.ms,poses:{},patch:E.diff(c.original,f.pixels,c.width).pixels}))};
 }
 const p={version:2,id:assetId,revision:1,width:c.width,height:c.height,palette:c.palette.slice(),rows:rows(c.original,c.width,c.height),baseRows:rows(c.original,c.width,c.height),locked:(source.locked||[]).slice(),layers:[],clips};
 compile(p);return p;
}
function cut(p,name,cells,anchor,role){
 const m=model(p);
 if(!id(name)||p.layers.some(l=>l.id===name)||!Array.isArray(cells)||!cells.length||new Set(cells).size!==cells.length)fail("invalid mask or layer name");
 const q=clone(p),base=Uint8Array.from(q.baseRows.join(""),v=>parseInt(v,16)),used=new Set(p.layers.flatMap(l=>l.pixels.map(([x,y])=>y*m.w+x)));
 const pixels=cells.map(i=>{if(!int(i,0,m.n-1)||!m.c.original[i]||used.has(i))fail("mask must select unassigned opaque pixels");base[i]=0;return [i%m.w,Math.floor(i/m.w),m.c.original[i]];});
 q.baseRows=rows(base,m.w,m.h);q.layers.push({id:name,anchor:anchor.slice(),pixels,...(role?{role}:{})});
 for(const cl of Object.values(q.clips))for(const f of cl.frames)if(f.order!==undefined)f.order.push(name);
 compile(q);return q;
}
function underlay(p,x,y,color){
 const m=model(p),i=m.index(x,y);
 if(!int(color,0,m.c.palette.length-1))fail("invalid underlay color");
 const q=clone(p),base=Uint8Array.from(q.baseRows.join(""),v=>parseInt(v,16));base[i]=color;q.baseRows=rows(base,m.w,m.h);
 compile(q);return q;
}
async function hash(p){
 const c=E.compile(plain(p)),bytes=new Uint8Array(4+c.original.length*4);
 new DataView(bytes.buffer).setUint16(0,c.width);new DataView(bytes.buffer).setUint16(2,c.height);
 c.original.forEach((v,i)=>{for(let j=0;j<4;j++)bytes[4+4*i+j]=parseInt(c.palette[v].slice(1+2*j,3+2*j),16);});
 if(!globalThis.crypto?.subtle)fail("SHA-256 unavailable; use HTTPS or localhost");
 const digest=new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256",bytes));
 return "sha256:"+Array.from(digest,x=>x.toString(16).padStart(2,"0")).join("");
}
/*
 * Puts a redrawn picture of the same size under existing parts and motions. palette must extend or recolor the old one.
 * Changed pixels stay with their part, erased pixels leave it, and new pixels that touch only one part join it.
 */
function repaint(p,palette,next){
 const m=model(p),{w,n}=m,old=m.c.original,pixels=Array.from(next);
 if(!Array.isArray(palette)||palette.length<p.palette.length||pixels.length!==n||pixels.some(v=>!int(v,0,palette.length-1)))fail("drawing does not match the asset");
 let q=clone(p);
 for(const l of p.layers)if(l.pixels.every(([x,y])=>!pixels[y*w+x]))q=removeLayer(q,l.id);
 const base=q.baseRows.flatMap(r=>Array.from(r,v=>parseInt(v,16))),owner=new Map();
 for(const l of q.layers)for(const [x,y] of l.pixels)owner.set(y*w+x,l);
 const added=new Set();
 pixels.forEach((v,i)=>{
  if(v===old[i])return;
  if(!owner.has(i)){base[i]=v;if(v&&!old[i])added.add(i);}
  else if(v)owner.get(i).pixels.find(([x,y])=>y*w+x===i)[2]=v;
  else{for(const l of q.layers)l.pixels=l.pixels.filter(([x,y])=>y*w+x!==i);owner.delete(i);base[i]=0;}
 });
 const near=i=>[i%w?i-1:-1,i%w<w-1?i+1:-1,i-w,i+w].filter(j=>j>=0&&j<n&&pixels[j]);
 for(let moved=true;moved;){
  moved=false;
  for(const i of added){
   const around=near(i).filter(j=>!added.has(j)),l=owner.get(around[0]);
   if(!l||around.some(j=>owner.get(j)!==l))continue;
   l.pixels.push([i%w,Math.floor(i/w),pixels[i]]);owner.set(i,l);base[i]=0;added.delete(i);moved=true;
  }
 }
 q.palette=palette.slice();q.rows=rows(Uint8Array.from(pixels),w,m.h);q.baseRows=rows(Uint8Array.from(base),w,m.h);delete q.originalHash;
 compile(q);return q;
}
async function seal(p){compile(p);const value=await hash(p);if(p.originalHash!==undefined&&p.originalHash!==value)fail("original hash mismatch");return {...clone(p),originalHash:value};}
function setRole(p,layer,role){
 compile(p);
 if(typeof role!=="string"||(role!==""&&!id(role)))fail("invalid role");
 const q=clone(p),l=q.layers.find(l=>l.id===layer);if(!l)fail("unknown layer");
 if(role)l.role=role;else delete l.role;
 compile(q);return q;
}
// A name typed by a person: a valid ID is used as is, anything else becomes a label with a generated ID.
function newName(p,kind,text){
 const items=kind==="layer"?p.layers.map(l=>[l.id,l.label]):Object.entries(p.clips).map(([k,c])=>[k,c.label]),name=String(text).trim();
 if(!id(name)&&!label(name))fail("invalid label");
 if(items.some(e=>e.includes(name)))fail("name already used");
 if(id(name))return {id:name};
 // Provenance keeps historical names, so a generated ID never reuses one of them.
 const used=new Set([...items.map(e=>e[0]),...Object.values(p.clips).flatMap(c=>[...(c.generation?.sources||[]),...Object.values(c.generation?.params?.bindings||{}),...(c.generation?.params?.links||[]).flat(),c.generation?.params?.layer])]);
 let n=1;while(used.has((kind==="layer"?"part-":"motion-")+n))n++;
 return {id:(kind==="layer"?"part-":"motion-")+n,label:name};
}
function rename(p,items,target,text){
 const name=String(text??"").trim(),item=items.find(e=>e[0]===target)[1];
 if(!name||name===target)delete item.label;
 else{
  if(!label(name))fail("invalid label");
  if(items.some(([k,v])=>k!==target&&(k===name||v.label===name)))fail("name already used");
  item.label=name;
 }
 compile(p);return p;
}
// Renaming changes only the label. An empty name shows the ID again.
function renameLayer(p,layer,text){
 compile(p);const q=clone(p);if(!q.layers.some(l=>l.id===layer))fail("unknown layer");
 return rename(q,q.layers.map(l=>[l.id,l]),layer,text);
}
function renameClip(p,clip,text){
 compile(p);const q=clone(p);if(!own(q.clips,clip))fail("unknown clip");
 return rename(q,Object.entries(q.clips),clip,text);
}
// What removing a layer changes: poses that move, hide or reshape it, and parent links.
function layerUse(p,layer){
 const moves=t=>!!t&&!!(t.dx||t.dy||t.visible===false||t.flipX||t.flipY||(t.variant??"base")!=="base");
 return {clips:Object.entries(p.clips).map(([name,c])=>({name,frames:c.frames.filter(f=>own(f.poses||{},layer)&&moves(f.poses[layer])).length})).filter(c=>c.frames),links:(p.rigLinks||[]).filter(e=>e.includes(layer)).length};
}
// Pixels return to the base image, so the rest composition stays equal to the original.
function removeLayer(p,layer){
 compile(p);const q=clone(p),l=q.layers.find(l=>l.id===layer);if(!l)fail("unknown layer");
 const base=q.baseRows.map(r=>r.split(""));for(const [x,y] of l.pixels)base[y][x]=q.rows[y][x];
 q.baseRows=base.map(r=>r.join(""));q.layers=q.layers.filter(l=>l.id!==layer);
 for(const c of Object.values(q.clips)){
  let changed=false;
  for(const f of c.frames){
   if(own(f.poses||{},layer)){delete f.poses[layer];changed=true;}
   if(f.order!==undefined)f.order=f.order.filter(k=>k!==layer);
  }
  // Provenance keeps the removed name as history and records that the frames no longer match it.
  if(changed&&c.generation)c.generation.edited=true;
 }
 if(q.rigLinks){q.rigLinks=q.rigLinks.filter(e=>!e.includes(layer));if(!q.rigLinks.length)delete q.rigLinks;}
 compile(q);return q;
}
function removeClip(p,clip){
 compile(p);const q=clone(p);if(!own(q.clips,clip))fail("unknown clip");
 if(Object.keys(q.clips).length===1)fail("cannot remove last clip");
 delete q.clips[clip];compile(q);return q;
}
function setVariant(p,layer,name,pixels){
 if(!id(name)||name==="base")fail("invalid variant name");
 const q=clone(p),l=q.layers.find(l=>l.id===layer);if(!l)fail("unknown layer");
 l.variants??={};l.variants[name]=clone(pixels);compile(q);return q;
}
function template(p,layer,kind,name){
 if(!id(name)||own(p.clips,name))fail("invalid or duplicate clip name");
 const l=p.layers.find(l=>l.id===layer);if(!l)fail("select a layer");
 const pose=(ms,t)=>({ms,poses:{[layer]:t}});
 const rest=ms=>({ms,poses:{}});
 let frames;
 if(kind==="blink"){
  if(l.role!=="eyes"||!own(l.variants||{},"closed"))fail("blink requires role eyes and closed variant");
  frames=[rest(900),pose(100,{variant:"closed"}),rest(100)];
 }else if(kind==="bob")frames=[rest(250),pose(100,{dy:-1}),rest(250)];
 else if(kind==="sway")frames=[rest(250),pose(150,{dx:-1}),pose(150,{dx:1}),rest(250)];
 else if(kind==="breath")frames=[rest(600),pose(180,{dy:-1}),pose(300,{dy:-1}),rest(600)];
 else if(kind==="nod")frames=[rest(300),pose(120,{dy:1}),pose(180,{dy:1}),rest(300)];
 else if(kind==="twitch")frames=[rest(650),pose(80,{dx:-1}),pose(80,{dx:1}),rest(400)];
 else if(kind==="turn")frames=[rest(350),pose(180,{flipX:true}),pose(500,{flipX:true}),rest(350)];
 else if(kind==="walk"){
  if(!own(l.variants||{},"step"))fail("walk requires step variant");
  frames=[rest(120),pose(120,{variant:"step"}),rest(120),pose(120,{variant:"step"}),rest(120)];
 }
 else fail("unknown template");
 const q=clone(p);q.clips[name]={loop:true,returnToBase:true,frames,generation:{method:"template",space:"local",sources:[],params:{layer,kind}}};compile(q);return q;
}
// Compose existing pure-pose clips without inventing pixels or implicit interpolation.
function combine(p,first,second,mode,name){
 compile(p);
 if(!id(name)||own(p.clips,name)||!own(p.clips,first)||!own(p.clips,second)||!["parallel","sequence"].includes(mode))fail("invalid composition selection");
 const a=p.clips[first],b=p.clips[second];
 const track=cl=>{
  const used=new Set();let total=0;
  const frames=cl.frames.map(f=>{
   if(f.patch?.length||f.order!==undefined)fail("composition requires pure poses (no raster patch or custom order)");
   for(const k of Object.keys(f.poses||{}))used.add(k);
   total+=f.ms;return {end:total,ms:f.ms,poses:clone(f.poses||{})};
  });
  return {used,total,frames};
 };
 const x=track(a),y=track(b);
 let frames;
 if(mode==="sequence")frames=[...x.frames,...y.frames].map(({ms,poses})=>({ms,poses}));
 else{
  if([...x.used].some(k=>y.used.has(k)))fail("parallel tracks use the same layer");
  const ends=[...new Set([...x.frames,...y.frames].map(f=>f.end))].sort((a,b)=>a-b);
  let start=0;
  const at=(t,ms)=>t.frames.find(f=>ms<f.end)||t.frames.at(-1);
  frames=ends.map(end=>{
   const ms=end-start;
   if(ms<16)fail("composition timing boundary below 16 ms");
   const poses={...at(x,start).poses,...at(y,start).poses};start=end;return {ms,poses};
  });
 }
 const q=clone(p);
 const spaces=[poseSpace(a),poseSpace(b)];
 q.clips[name]={loop:a.loop&&b.loop,returnToBase:mode==="parallel"?a.returnToBase&&b.returnToBase:b.returnToBase,frames,generation:{method:"combine",space:spaces.includes("baked")?"baked":spaces.includes("unknown")?"unknown":"local",sources:[first,second],params:{mode}}};
 compile(q);return q;
}
// E22: subdivide the selected adjacent frame's dwell into integer samples.
// Destination frame and its dwell are untouched; total clip duration is unchanged.
function tween(p,source,index,count,curve,name){
 compile(p);
 if(!id(name)||own(p.clips,name)||!own(p.clips,source))fail("invalid or duplicate clip name");
 const cl=p.clips[source];
 if(!int(index,0,cl.frames.length-2)||!int(count,1,32)||!["linear","ease-in","ease-out","ease-in-out"].includes(curve))fail("invalid tween selection");
 const a=cl.frames[index],b=cl.frames[index+1];
 if([a,b].some(f=>f.patch?.length||f.order!==undefined))fail("tween requires pure poses (no raster patch or custom order)");
 const n=count+1;
 if(a.ms<n*16)fail("source frame too short for 16 ms minimum");
 if(cl.frames.length+count>256)fail("too many tween frames");
 const pose=t=>({dx:t?.dx??0,dy:t?.dy??0,visible:t?.visible??true,flipX:t?.flipX??false,flipY:t?.flipY??false,variant:t?.variant??"base"});
 const keys=[...new Set([...Object.keys(a.poses||{}),...Object.keys(b.poses||{})])];
 // Nearest integer, half away from zero, independent of traversal direction.
 const round=x=>(Math.sign(x)*Math.floor(Math.abs(x)+0.5))||0;
 const ease=t=>curve==="ease-in"?t*t:curve==="ease-out"?1-(1-t)*(1-t):curve==="ease-in-out"?t*t*(3-2*t):t;
 const out=[];
 for(let i=0;i<n;i++){
  const start=Math.floor(i*a.ms/n),end=Math.floor((i+1)*a.ms/n);
  if(i===0){out.push({...clone(a),ms:end-start});continue;}
  const t=ease(i/n),poses=Object.create(null);
  for(const k of keys){
   const x=pose(a.poses?.[k]),y=pose(b.poses?.[k]);
   // Keep discrete properties at the start state until the actual destination.
   poses[k]={...x,dx:round(x.dx+(y.dx-x.dx)*t),dy:round(x.dy+(y.dy-x.dy)*t)};
  }
  out.push({ms:end-start,poses});
 }
 const q=clone(p);q.clips[name]={...clone(cl),frames:[...clone(cl.frames.slice(0,index)),...out,...clone(cl.frames.slice(index+1))],generation:{method:"tween",space:poseSpace(cl),sources:[source],params:{index,count,curve}}};
 delete q.clips[name].label;
 compile(q);return q;
}
return Object.freeze({compile,repaint,migrate,cut,underlay,seal,hash,setVariant,template,combine,validateRigLinks,setRigLinks,tween,poseSpace,recipeSpec,setRole,newName,renameLayer,renameClip,layerUse,removeLayer,removeClip});
});
