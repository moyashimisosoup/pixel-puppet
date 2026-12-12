"use strict";
const players=[];
async function load(){
 const res=await fetch("catalog.json");if(!res.ok)throw Error("catalog unavailable");const catalog=await res.json();
 for(const a of catalog.assets){
  const p=await Puppet.load(a.file),panel=document.createElement("section");players.push(p);panel.className="pp-panel";
  const heading=document.createElement("h2");heading.textContent=a.id;panel.append(heading);
  const holder=document.createElement("div");panel.append(holder);p.mount(holder,{scale:10});
  const meta=document.createElement("small");meta.textContent=a.tags.join(" / ")+" · "+a.license;panel.append(meta);
  for(const clip of a.clips.filter(k=>k!=="idle")){const b=document.createElement("button");b.className="pp-button";b.textContent=clip;b.onclick=()=>p.play(clip,{restart:true});panel.append(b);}
  const link=document.createElement("a");link.href=a.file;link.download=a.file;link.textContent="評価用JSON";panel.append(document.createElement("br"),link);document.getElementById("assets").append(panel);
 }
 document.getElementById("status").textContent=catalog.assets.length+"素材";
}
load().catch(e=>document.getElementById("status").textContent=e.message);
addEventListener("pagehide",e=>{if(!e.persisted)players.forEach(p=>p.destroy());});
