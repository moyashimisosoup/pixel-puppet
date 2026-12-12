"use strict";
const $=id=>document.getElementById(id),draft=PuppetDraft.create(),board=$("board"),ctx=board.getContext("2d"),preview=$("preview"),pctx=preview.getContext("2d");
let tool="pencil",selected=1,cursor=[0,0],drag=null,seq=0;
function status(s){$("status").textContent=s;}
function selectTool(t){tool=t;document.querySelectorAll("[data-tool]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.tool===t)));}
function syncPalette(s){
 selected=Math.min(selected,s.palette.length-1);
 $("palette").replaceChildren();
 s.palette.forEach((c,i)=>{const b=document.createElement("button");b.className="swatch"+(i===0?" transparent":"");if(i)b.style.background=c;b.setAttribute("aria-label",i===0?"透明":"色 "+i+" "+c);b.setAttribute("aria-pressed",String(i===selected));b.onclick=()=>{selected=i;if(i)$("color").value=c.slice(0,7);render();};$("palette").append(b);});
 $("set-color").disabled=selected===0;$("add-color").disabled=s.palette.length>=16;
}
function render(){
 const s=draft.snapshot(),w=s.width,h=s.height;cursor=[Math.min(cursor[0],w-1),Math.min(cursor[1],h-1)];
 $("size").textContent=w+" × "+h+" px";$("coord").textContent=cursor.join(", ");
 const z=Math.max(1,Math.min(24,Math.floor(($("viewport").clientWidth-12)/w),Math.floor(512/h)));
 board.width=w*z;board.height=h*z;board.style.width=w*z+"px";board.style.height=h*z+"px";
 preview.width=w;preview.height=h;preview.style.width=w*Math.max(1,Math.min(4,Math.floor(160/w)))+"px";
 const img=pctx.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,c=s.palette[s.pixels[i]];ctx.fillStyle=s.pixels[i]?c:((x+y)%2?"#d9e1d9":"#f8faf6");ctx.fillRect(x*z,y*z,z,z);for(let k=0;k<4;k++)img.data[i*4+k]=parseInt(c.slice(1+k*2,3+k*2),16);}
 pctx.putImageData(img,0,0);
 if($("grid").checked&&z>=4){ctx.strokeStyle="#52685b35";ctx.lineWidth=1;ctx.beginPath();for(let x=0;x<=w;x++){ctx.moveTo(x*z+.5,0);ctx.lineTo(x*z+.5,h*z);}for(let y=0;y<=h;y++){ctx.moveTo(0,y*z+.5);ctx.lineTo(w*z,y*z+.5);}ctx.stroke();}
 if(drag&&["line","rect"].includes(tool)){const [x,y]=drag.start,[a,b]=cursor;ctx.strokeStyle="#337eaa";ctx.lineWidth=2;ctx.beginPath();if(tool==="line"){ctx.moveTo((x+.5)*z,(y+.5)*z);ctx.lineTo((a+.5)*z,(b+.5)*z);}else ctx.rect(Math.min(x,a)*z+1,Math.min(y,b)*z+1,(Math.abs(a-x)+1)*z-2,(Math.abs(b-y)+1)*z-2);ctx.stroke();}
 if(document.activeElement===board){ctx.strokeStyle="#1a719a";ctx.lineWidth=2;ctx.strokeRect(cursor[0]*z+1,cursor[1]*z+1,Math.max(1,z-2),Math.max(1,z-2));}
 const hist=draft.history();$("undo").disabled=!hist.undo||!!drag;$("redo").disabled=!hist.redo||!!drag;
 $("save-json").disabled=$("save-png").disabled=$("send-motion").disabled=!!drag;
 syncPalette(s);
}
function run(fn){try{if(drag)finish(false);seq++;fn();status("準備完了");render();}catch(e){status("操作拒否: "+e.message);render();}}
function locate(e){const r=board.getBoundingClientRect(),s=draft.snapshot();return [Math.max(0,Math.min(s.width-1,Math.floor((e.clientX-r.left)/r.width*s.width))),Math.max(0,Math.min(s.height-1,Math.floor((e.clientY-r.top)/r.height*s.height)))];}
function action(x,y){if(tool==="fill")draft.fill(x,y,selected);else if(tool==="pick"){selected=draft.pick(x,y);if(selected)$("color").value=draft.snapshot().palette[selected].slice(0,7);}else draft.paint(x,y,tool==="eraser"?0:selected);}
function finish(commit){
 if(!drag)return;const d=drag;drag=null;
 if(draft.history().stroke){if(commit)draft.end();else draft.cancel();}
 else if(commit&&tool==="line")draft.line(...d.start,...cursor,selected);
 else if(commit&&tool==="rect")draft.rect(...d.start,...cursor,selected);
 if(board.hasPointerCapture(d.id))board.releasePointerCapture(d.id);render();
}
board.onpointerdown=e=>{if(drag||!e.isPrimary||e.button!==0)return;e.preventDefault();seq++;board.focus();cursor=locate(e);try{if(tool==="fill"||tool==="pick"){action(...cursor);render();return;}drag={id:e.pointerId,start:cursor.slice(),last:cursor.slice()};board.setPointerCapture(e.pointerId);if(tool==="pencil"||tool==="eraser"){draft.begin();draft.stroke(...cursor,...cursor,tool==="eraser"?0:selected);}render();}catch(err){finish(false);status(err.message);}};
board.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;cursor=locate(e);if(draft.history().stroke){draft.stroke(...drag.last,...cursor,tool==="eraser"?0:selected);drag.last=cursor.slice();}render();};
board.onpointerup=e=>{if(drag?.id===e.pointerId){board.onpointermove(e);finish(true);}};
board.onpointercancel=e=>{if(drag?.id===e.pointerId)finish(false);};board.onlostpointercapture=e=>{if(drag?.id===e.pointerId)finish(false);};
board.onkeydown=e=>{const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(moves[e.key]){e.preventDefault();const s=draft.snapshot(),d=moves[e.key];cursor=[Math.max(0,Math.min(s.width-1,cursor[0]+d[0])),Math.max(0,Math.min(s.height-1,cursor[1]+d[1]))];render();}else if(e.key===" "){e.preventDefault();run(()=>action(...cursor));}};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&drag)finish(false);if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"&&!["INPUT","TEXTAREA"].includes(document.activeElement.tagName)){e.preventDefault();run(()=>e.shiftKey?draft.redo():draft.undo());}});
document.querySelectorAll("[data-tool]").forEach(b=>b.onclick=()=>{finish(false);selectTool(b.dataset.tool);});
$("new").onclick=()=>run(()=>{draft.reset(Number($("width").value),Number($("height").value));cursor=[0,0];selected=1;});
$("undo").onclick=()=>run(()=>draft.undo());$("redo").onclick=()=>run(()=>draft.redo());
$("flip-x").onclick=()=>run(()=>draft.flip("x"));$("flip-y").onclick=()=>run(()=>draft.flip("y"));
$("add-color").onclick=()=>run(()=>{selected=draft.addColor($("color").value+"ff");});
$("set-color").onclick=()=>run(()=>draft.setColor(selected,$("color").value+"ff"));
$("grid").onchange=render;board.onfocus=render;board.onblur=render;window.addEventListener("resize",render);
async function open(get){finish(false);const n=++seq;status("読み込み中");try{const p=await get();if(n!==seq)return;draft.fork(p);cursor=[0,0];selected=1;status("原画を新規下書きに複製しました。元素材は変更していません。");render();}catch(e){if(n===seq)status("読み込み拒否: "+e.message);}}
$("file").onchange=()=>{const f=$("file").files[0];$("file").value="";if(f)open(async()=>{if(/\.json$/i.test(f.name)){if(f.size>4*1024*1024)throw Error("JSONが大きすぎます");return JSON.parse(await f.text());}return PuppetPNG.importPNG(f);});};
$("cat").onclick=()=>open(async()=>{const r=await fetch("../examples/c08.json");if(!r.ok)throw Error("C08取得失敗");return r.json();});
function download(b,name){const a=document.createElement("a"),url=URL.createObjectURL(b);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
$("send-motion").onclick=()=>{try{const asset=draft.asset();sessionStorage.setItem("pixel-puppet:draft-transfer",JSON.stringify(asset));location.assign("motion.html#draft");}catch(e){status("転送失敗: "+e.message+"。JSON保存を利用してください。");}};
$("checkpoint-save").onclick=()=>{try{if(drag)finish(false);PuppetCheckpoint.store(localStorage,"drawing",draft.asset());status("下書きを端末に保存しました");}catch(e){status("端末保存失敗: "+e.message);}};
$("checkpoint-load").onclick=()=>{try{const p=PuppetCheckpoint.read(localStorage,"drawing");if(!p)throw Error("保存された下書きがありません");if(drag)finish(false);seq++;draft.fork(p);cursor=[0,0];selected=1;render();status("端末の下書きを復元しました");}catch(e){status("復元失敗: "+e.message);}};
$("checkpoint-clear").onclick=()=>{try{PuppetCheckpoint.clear(localStorage,"drawing");status("端末の下書き保存を消去しました");}catch(e){status("消去失敗: "+e.message);}};
$("save-json").onclick=()=>run(()=>download(new Blob([JSON.stringify(draft.asset(),null,2)],{type:"application/json"}),"draft.puppet.json"));
$("save-png").onclick=()=>run(()=>{draft.asset();preview.toBlob(b=>{if(b)download(b,"draft.png");},"image/png");});
render();
