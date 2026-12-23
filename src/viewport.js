/* Integer zoom and panning for an editing canvas inside a scrolling host. The page draws; this module decides the scale. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.PuppetViewport=factory();})(globalThis,function(){
"use strict";
const MIN=1,MAX=32;
const clamp=z=>Math.max(MIN,Math.min(MAX,Math.round(z)));
function fit(w,h,boxW,boxH,max=MAX){return Math.max(MIN,Math.min(max,Math.floor(boxW/w),Math.floor(boxH/h)));}
// Next size for one step: single steps while small, then larger ones so that a step stays visible.
function step(z,dir){const d=z+(dir<0?-1:0)>=16?4:z+(dir<0?-1:0)>=8?2:1;return clamp(z+dir*d);}
/*
 * size() returns [width,height] of the art, box() the space available for fitting, redraw() draws at zoom().
 * onGesture() runs when two fingers or a pan take over, so that the page can drop an unfinished stroke.
 * onSpace(focused) runs when Space was tapped without panning; focused tells whether the canvas had the focus.
 */
function mount({host,canvas,bar,size,box,max=MAX,redraw,onGesture=()=>{},onSpace=()=>{}}){
 let manual=null,key="",held=null,pan=null,pinch=null,aim=null,hover=false;const touches=new Map();
 const auto=()=>fit(...size(),...box(),max);
 function zoom(){const k=size().join();if(k!==key){key=k;manual=null;}return manual??auto();}
 // Keeps the art point under (x,y) of the window in place.
 function setZoom(z,x,y,art){
  const old=zoom(),before=canvas.getBoundingClientRect(),area=host.getBoundingClientRect();
  x??=area.left+host.clientWidth/2;y??=area.top+host.clientHeight/2;
  art??=[(x-before.left)/old,(y-before.top)/old];
  manual=z===null?null:clamp(z);redraw();sync();
  const now=canvas.getBoundingClientRect(),scale=zoom();
  host.scrollLeft+=now.left+art[0]*scale-x;host.scrollTop+=now.top+art[1]*scale-y;
 }
 const buttons={};let label=null;
 function sync(){if(!bar)return;const z=zoom();label.textContent=z+"倍";buttons.out.disabled=z===MIN;buttons.in.disabled=z===MAX;buttons.fit.setAttribute("aria-pressed",String(manual===null));}
 if(bar){
  label=document.createElement("output");
  for(const [id,text,name,run] of [["out","−","縮小",()=>setZoom(step(zoom(),-1))],["in","＋","拡大",()=>setZoom(step(zoom(),1))],["fit","画面に合わせる","",()=>setZoom(null)]]){
   const b=buttons[id]=document.createElement("button");b.type="button";b.textContent=text;b.dataset.zoom=id;if(name)b.setAttribute("aria-label",name);b.onclick=run;bar.append(b);if(id==="out")bar.append(label);
  }
 }
 host.addEventListener("wheel",e=>{
  if(!e.ctrlKey&&!e.metaKey&&document.activeElement!==canvas)return;
  e.preventDefault();if(!e.deltaY)return;
  // Small art stays centered, so keep aiming at the first art point until the pointer moves.
  const x=e.clientX,y=e.clientY,z=zoom();
  if(!aim||aim.x!==x||aim.y!==y||aim.z!==z){const r=canvas.getBoundingClientRect();aim={x,y,art:[(x-r.left)/z,(y-r.top)/z]};}
  setZoom(step(z,e.deltaY<0?1:-1),x,y,aim.art);aim.z=zoom();
 },{passive:false});
 host.addEventListener("pointerenter",()=>{hover=true;});host.addEventListener("pointerleave",()=>{hover=false;});
 host.addEventListener("pointerdown",e=>{
  if(e.pointerType==="touch"){
   if(e.isPrimary)touches.clear();
   touches.set(e.pointerId,[e.clientX,e.clientY]);
   if(touches.size===2){
    onGesture();const [a,b]=touches.values(),r=canvas.getBoundingClientRect(),z=zoom(),x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
    pinch={z,distance:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1])),art:[(x-r.left)/z,(y-r.top)/z]};
   }
   if(pinch){e.preventDefault();e.stopPropagation();}
   return;
  }
  if(!pan&&((held&&e.button===0)||e.button===1)){
   e.preventDefault();e.stopPropagation();onGesture();if(held)held.used=true;
   pan={id:e.pointerId,x:e.clientX,y:e.clientY,left:host.scrollLeft,top:host.scrollTop};host.dataset.pan="active";
  }
 },true);
 addEventListener("pointermove",e=>{
  if(touches.has(e.pointerId)){
   touches.set(e.pointerId,[e.clientX,e.clientY]);
   if(pinch&&touches.size===2){const [a,b]=touches.values();setZoom(pinch.z*Math.hypot(a[0]-b[0],a[1]-b[1])/pinch.distance,(a[0]+b[0])/2,(a[1]+b[1])/2,pinch.art);}
  }else if(pan?.id===e.pointerId){host.scrollLeft=pan.left+pan.x-e.clientX;host.scrollTop=pan.top+pan.y-e.clientY;}
 });
 const end=e=>{
  if(touches.delete(e.pointerId)&&touches.size<2)pinch=null;
  if(pan?.id===e.pointerId){pan=null;if(held)host.dataset.pan="ready";else delete host.dataset.pan;}
 };
 addEventListener("pointerup",end);addEventListener("pointercancel",end);
 addEventListener("keydown",e=>{
  if(e.key!==" "||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  const focused=document.activeElement===canvas;if(!focused&&!(hover&&document.activeElement===document.body))return;
  e.preventDefault();e.stopPropagation();if(!held){held={focused,used:false};host.dataset.pan="ready";}
 },true);
 addEventListener("keyup",e=>{if(e.key!==" "||!held)return;const h=held;held=null;if(!pan)delete host.dataset.pan;if(!h.used)onSpace(h.focused);},true);
 addEventListener("blur",()=>{held=null;if(!pan)delete host.dataset.pan;});
 return Object.freeze({zoom,setZoom,sync});
}
return Object.freeze({fit,step,clamp,mount,MIN,MAX});
});
