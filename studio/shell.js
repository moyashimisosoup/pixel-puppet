/* Tabs shared by the drawing and motion pages, and the hand-over of one work between them. */
(function(root){
"use strict";
const PAIR="pixel-puppet:pair",TAB="pixel-puppet:tab",$=id=>document.getElementById(id);
const read=key=>{try{return JSON.parse(sessionStorage.getItem(key));}catch{return null;}};
const write=(key,value)=>{if(value===null)sessionStorage.removeItem(key);else sessionStorage.setItem(key,JSON.stringify(value));};
const workId=kind=>{try{return sessionStorage.getItem("pixel-puppet:work:"+kind);}catch{return null;}};
// Same colors and pixels: nothing was redrawn since the last hand-over.
const artKey=a=>JSON.stringify([a.palette,a.rows]);
const buttons=()=>[...document.querySelectorAll(".tabs button")];
function mark(name){for(const b of buttons())if(b.dataset.tab===name)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");document.body.dataset.tab=name;}
function tabs(choose){for(const b of buttons())b.onclick=()=>choose(b.dataset.tab);}
// Fills a strip of frame buttons. frames: [{pixels,ms}]
function film(host,frames,selected,draw,pick){
 const focused=host.contains(document.activeElement),scroll=host.scrollLeft,out=document.createDocumentFragment();
 frames.forEach((f,i)=>{
  const b=document.createElement("button"),thumb=document.createElement("span"),canvas=document.createElement("canvas"),time=document.createElement("small");
  b.type="button";thumb.className="thumb";thumb.setAttribute("aria-hidden","true");thumb.append(canvas);draw(canvas,f.pixels,44);
  time.textContent=f.ms+"ms";b.append(thumb,time);b.setAttribute("aria-label",(i+1)+"コマ目 "+f.ms+"ms");b.setAttribute("aria-pressed",String(i===selected));
  b.onclick=()=>pick(i);
  b.onkeydown=e=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;e.preventDefault();pick(e.key==="Home"?0:e.key==="End"?frames.length-1:Math.max(0,Math.min(frames.length-1,i+(e.key==="ArrowLeft"?-1:1))));};
  out.append(b);
 });
 host.replaceChildren(out);host.scrollLeft=scroll;
 const item=host.children[selected];if(!item)return;if(focused)item.focus({preventScroll:true});
 const area=host.getBoundingClientRect(),r=item.getBoundingClientRect();
 if(r.left<area.left)host.scrollLeft+=r.left-area.left-4;else if(r.right>area.right)host.scrollLeft+=r.right-area.right+4;
}
// Sizes a picture can be saved at. Keeps the chosen one while it still fits.
function scales(select,w,h){
 const list=root.PuppetReview.scales(w,h),key=w+","+h;if(select.dataset.size===key)return;const old=Number(select.value)||1;select.dataset.size=key;
 select.replaceChildren(...list.map(n=>new Option((n===1?"原寸":n+"倍")+"（"+w*n+" × "+h*n+"）",String(n))));select.value=String(list.includes(old)?old:list.at(-1));
}
function savePNG(image,scale,done){
 const big=root.PuppetReview.enlarge(image,scale),c=document.createElement("canvas"),g=c.getContext("2d");c.width=big.width;c.height=big.height;
 const img=g.createImageData(big.width,big.height);img.data.set(big.rgba);g.putImageData(img,0,0);c.toBlob(done,"image/png");
}
// Closes the list of works when the user turns to something else.
document.addEventListener("pointerdown",e=>{if($("resume-body")&&!$("resume-body").hidden&&!e.target.closest?.("#resume-body,#resume-toggle"))$("resume-toggle").click();});
root.PuppetShell=Object.freeze({PAIR,TAB,read,write,workId,artKey,mark,tabs,film,scales,savePNG});
})(globalThis);
