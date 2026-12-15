/* E27a local animation generation. Explicit named motion presets, not natural-language inference. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./core.js"),require("./layers.js"),require("./rig.js"),require("./image-stamps.js"),require("./animation-request.js"));else root.PuppetAnimationStamps=factory(root.PixelPuppet,root.PuppetLayers,root.PuppetRig,root.PuppetImageStamps,root.PuppetAnimationRequest);})(globalThis,function(E,L,R,S,A){
"use strict";
const fail=m=>{throw Error(m);};
const cats=["breath","sleep","wake","turn","surprise","walk","stretch","poke"];
const iconMotions={butterfly:["flutter","hover"],moth:["flutter","hover"],fish:["swim"],leaf:["drift"],feather:["drift"],mouse:["scurry"],yarn:["bounce"],moon:["hover"],cat:["bounce"]};
function list(){return [{id:"practice-cat",label:"部位設定済み練習猫（16px・3色）",motions:cats},...S.list().map(x=>({...x,motions:iconMotions[x.id]||[]}))];}
function cat(q){
 if(q.width!==16||q.height!==16||q.maxColors<3)fail("practice cat requires 16 × 16 and at least 3 colors");
 let p=R.practice();
 for(const m of q.motions){
  if(!cats.includes(m.name))fail("unsupported cat motion: "+m.name);
  const bindings={};for(const s of L.recipeSpec(m.name)){
   const l=p.layers.find(l=>s.roles.includes(l.role)&&(!s.variant||Object.hasOwn(l.variants||{},s.variant))&&!Object.values(bindings).includes(l.id));
   if(!l)fail("missing recipe part");bindings[s.slot]=l.id;
  }
  p=R.recipe(p,m.name,bindings,m.name,true);
  p.clips[m.name].loop=m.loop;
 }
 return L.compile(p);
}
function icon(q,kind){
 if(!Object.hasOwn(iconMotions,kind)||q.width<8||q.height<8)fail("icon animation needs supported template and at least 8px");
 // Leave explicit padding for motion, never silently clip original pixels.
 const w=q.width,h=q.height,innerW=w-4,innerH=h-4,img=S.create(kind,innerW,innerH,q.maxColors);
 const rows=Array.from({length:h},(_,y)=>y<2||y>=h-2?"0".repeat(w):"00"+img.rows[y-2]+"00");
 const p={version:1,width:w,height:h,palette:img.palette,rows,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}};
 const base=E.compile(p).original,rest=ms=>({ms,ops:[]});
 function frame(ms,transform){
  const out=new Uint8Array(w*h);
  base.forEach((v,i)=>{if(!v)return;const [x,y]=transform(i%w,Math.floor(i/w));if(x<0||y<0||x>=w||y>=h)fail("motion exceeds canvas");out[y*w+x]=v;});
  return {ms,ops:[E.diff(base,out,w)]};
 }
 const move=(ms,dx,dy)=>frame(ms,(x,y)=>[x+dx,y+dy]);
 for(const m of q.motions){
  if(!iconMotions[kind].includes(m.name))fail("unsupported icon motion: "+m.name);
  let frames;
  if(m.name==="flutter"){
   // Horizontal silhouette contraction creates a stylized wingbeat.
   frames=[rest(120),frame(90,(x,y)=>[Math.round((x-(w-1)/2)*.55+(w-1)/2),y]),move(120,0,-1),rest(120)];
  }else if(m.name==="swim")frames=[rest(180),move(160,1,0),frame(160,(x,y)=>[x-1,y+(x>=w*.65?1:0)]),rest(180)];
  else if(m.name==="drift")frames=[rest(180),move(180,-1,-1),move(180,1,1),rest(180)];
  else if(m.name==="scurry")frames=[rest(100),move(100,1,-1),move(100,2,0),rest(100)];
  else frames=[rest(180),move(140,0,-1),move(140,0,m.name==="hover"?-2:1),rest(180)];
  p.clips[m.name]={loop:m.loop,returnToBase:true,frames};
 }
 E.compile(p);return p;
}
async function create(q,kind){q=A.request(JSON.stringify(q));return A.prepare(q,kind==="practice-cat"?cat(q):icon(q,kind));}
return Object.freeze({list,create});
});
