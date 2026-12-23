"use strict";
const $=id=>document.getElementById(id),draft=PuppetDraft.create(),board=$("board"),ctx=board.getContext("2d"),preview=$("preview"),pctx=preview.getContext("2d");
let tool="pencil",selected=1,cursor=[0,0],drag=null,seq=0,resume=null,selection=new Set(),selectionSize="",view=null;
const S=PuppetSelection,DRAW_TOOLS=["pencil","eraser","fill","pick","line","rect"],art=document.createElement("canvas"),actx=art.getContext("2d");
function status(s){$("status").textContent=s;}
function selectTool(t){tool=t;document.querySelectorAll("[data-tool]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.tool===t)));$("select-options").hidden=!["select","move"].includes(t);}
function syncPalette(s){
 selected=Math.min(selected,s.palette.length-1);
 $("palette").replaceChildren();
 s.palette.forEach((c,i)=>{const b=document.createElement("button");b.className="swatch"+(i===0?" transparent":"");if(i)b.style.background=c;b.setAttribute("aria-label",i===0?"透明":"色 "+i+" "+c);b.setAttribute("aria-pressed",String(i===selected));b.onclick=()=>{selected=i;if(i)$("color").value=c.slice(0,7);render();};$("palette").append(b);});
 $("set-color").disabled=selected===0;$("add-color").disabled=s.palette.length>=16;
}
function render(){
 const s=draft.snapshot(),w=s.width,h=s.height;cursor=[Math.min(cursor[0],w-1),Math.min(cursor[1],h-1)];
 $("size").textContent=w+" × "+h+" px";$("coord").textContent=cursor.join(", ");
 if(selectionSize!==w+","+h){selection=new Set();selectionSize=w+","+h;}
 const z=view.zoom();view.sync();
 board.width=w*z;board.height=h*z;board.style.width=w*z+"px";board.style.height=h*z+"px";
 art.width=preview.width=w;art.height=preview.height=h;preview.style.width=w*Math.max(1,Math.min(4,Math.floor(160/w)))+"px";
 const img=pctx.createImageData(w,h),back=actx.createImageData(w,h),rgba=s.palette.map(c=>[0,1,2,3].map(k=>parseInt(c.slice(1+k*2,3+k*2),16))),light=[248,250,246,255],dark=[217,225,217,255];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,v=s.pixels[i];img.data.set(rgba[v],i*4);back.data.set(v?rgba[v]:(x+y)%2?dark:light,i*4);}
 pctx.putImageData(img,0,0);actx.putImageData(back,0,0);ctx.imageSmoothingEnabled=false;ctx.drawImage(art,0,0,w*z,h*z);
 if($("grid").checked&&z>=4){ctx.strokeStyle="#52685b35";ctx.lineWidth=1;ctx.beginPath();for(let x=0;x<=w;x++){ctx.moveTo(x*z+.5,0);ctx.lineTo(x*z+.5,h*z);}for(let y=0;y<=h;y++){ctx.moveTo(0,y*z+.5);ctx.lineTo(w*z,y*z+.5);}ctx.stroke();}
 if(drag&&["line","rect"].includes(tool)){const [x,y]=drag.start,[a,b]=cursor;ctx.strokeStyle="#337eaa";ctx.lineWidth=2;ctx.beginPath();if(tool==="line"){ctx.moveTo((x+.5)*z,(y+.5)*z);ctx.lineTo((a+.5)*z,(b+.5)*z);}else ctx.rect(Math.min(x,a)*z+1,Math.min(y,b)*z+1,(Math.abs(a-x)+1)*z-2,(Math.abs(b-y)+1)*z-2);ctx.stroke();}
 if(selection.size){ctx.beginPath();for(const [a,b,c,d] of S.edges(w,h,selection)){ctx.moveTo(a*z,b*z);ctx.lineTo(c*z,d*z);}ctx.lineWidth=2;ctx.strokeStyle="#ffffff";ctx.stroke();ctx.setLineDash([4,4]);ctx.strokeStyle="#c2571a";ctx.stroke();ctx.setLineDash([]);}
 $("select-info").textContent=selection.size?selection.size+"画素を選択中":tool==="move"?"選択がないときは絵全体を動かします":"";$("select-clear").disabled=$("select-erase").disabled=!selection.size||!!drag;
 if(document.activeElement===board){ctx.strokeStyle="#1a719a";ctx.lineWidth=2;ctx.strokeRect(cursor[0]*z+1,cursor[1]*z+1,Math.max(1,z-2),Math.max(1,z-2));}
 const hist=draft.history();$("undo").disabled=!hist.undo||!!drag;$("redo").disabled=!hist.redo||!!drag;
 $("save-json").disabled=$("save-png").disabled=$("send-motion").disabled=!!drag;
 $("drawing-work-save").disabled=$("drawing-work-export").disabled=!!drag;
 $("drawing-history").textContent="戻す "+hist.undo+" / やり直す "+hist.redo+"（合計最大64）";
 syncPalette(s);resume?.notify();
}
function run(fn){try{if(drag)finish(false);seq++;fn();status("準備完了");render();}catch(e){status("操作拒否: "+PuppetMessages.text(e));render();}}
function locate(e){const r=board.getBoundingClientRect(),s=draft.snapshot();return [Math.max(0,Math.min(s.width-1,Math.floor((e.clientX-r.left)/r.width*s.width))),Math.max(0,Math.min(s.height-1,Math.floor((e.clientY-r.top)/r.height*s.height)))];}
function action(x,y){if(tool==="fill")draft.fill(x,y,selected);else if(tool==="pick"){selected=draft.pick(x,y);if(selected)$("color").value=draft.snapshot().palette[selected].slice(0,7);}else draft.paint(x,y,tool==="eraser"?0:selected);}
const allCells=()=>S.rect(board.width/view.zoom(),[0,0],[board.width/view.zoom()-1,board.height/view.zoom()-1]);
const selecting=(cells,e)=>S.combine(drag.before,cells,e?.altKey?"subtract":e?.shiftKey?"add":$("select-op").value);
function moveCells(from,dx,dy,keep){const {width,height}=draft.snapshot();draft.shift(from.size?from:allCells(),dx,dy,keep);selection=S.shift(width,height,from,dx,dy);}
function nudge(dx,dy){const from=selection;draft.begin();try{moveCells(from,dx,dy,$("move-copy").checked);draft.end();}catch(e){draft.cancel();selection=from;throw e;}}
function toggleCell(){const {width}=draft.snapshot(),i=cursor[1]*width+cursor[0];selection=S.combine(selection,[i],selection.has(i)?"subtract":"add");}
function finish(commit){
 if(!drag)return;const d=drag;drag=null;
 if(draft.history().stroke){if(commit)draft.end();else{draft.cancel();if(d.before)selection=d.before;}}
 else if(tool==="select"){if(!commit)selection=d.before;}
 else if(commit&&(tool==="fill"||tool==="pick"))action(...cursor);
 else if(commit&&tool==="line")draft.line(...d.start,...cursor,selected);
 else if(commit&&tool==="rect")draft.rect(...d.start,...cursor,selected);
 if(board.hasPointerCapture(d.id))board.releasePointerCapture(d.id);render();
}
function dragTo(e){
 if(tool==="select"){
  const s=draft.snapshot(),kind=$("select-kind").value;if(kind==="lasso")drag.points.push(cursor.slice());
  selection=selecting(kind==="rect"?S.rect(s.width,drag.start,cursor):kind==="lasso"?S.lasso(s.width,drag.points):S.flood(s.pixels,s.width,cursor),e);
 }else if(tool==="move")moveCells(drag.before,cursor[0]-drag.start[0],cursor[1]-drag.start[1],e.altKey||$("move-copy").checked);
 else if(draft.history().stroke)draft.stroke(...drag.last,...cursor,tool==="eraser"?0:selected);
 drag.last=cursor.slice();
}
board.onpointerdown=e=>{if(drag||!e.isPrimary||e.button!==0)return;e.preventDefault();seq++;board.focus({preventScroll:true});cursor=locate(e);try{drag={id:e.pointerId,start:cursor.slice(),last:cursor.slice(),before:["select","move"].includes(tool)?selection:null,points:[]};board.setPointerCapture(e.pointerId);if(["pencil","eraser","move"].includes(tool))draft.begin();dragTo(e);render();}catch(err){finish(false);status("操作拒否: "+PuppetMessages.text(err));}};
board.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;cursor=locate(e);dragTo(e);render();};
board.onpointerup=e=>{if(drag?.id===e.pointerId){board.onpointermove(e);finish(true);}};
board.onpointercancel=e=>{if(drag?.id===e.pointerId)finish(false);};board.onlostpointercapture=e=>{if(drag?.id===e.pointerId)finish(false);};
board.onkeydown=e=>{const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(moves[e.key]&&tool==="move"){e.preventDefault();run(()=>nudge(...moves[e.key]));}else if(moves[e.key]){e.preventDefault();const s=draft.snapshot(),d=moves[e.key];cursor=[Math.max(0,Math.min(s.width-1,cursor[0]+d[0])),Math.max(0,Math.min(s.height-1,cursor[1]+d[1]))];render();}};
const toolKeys={b:"pencil",e:"eraser",g:"fill",i:"pick",m:"select",v:"move"};
document.addEventListener("keydown",e=>{
 const el=document.activeElement,typing=el.tagName==="TEXTAREA"||el.tagName==="SELECT"||(el.tagName==="INPUT"&&!["checkbox","range"].includes(el.type)),key=e.key.toLowerCase();
 if(e.key==="Escape"){if(drag)finish(false);else if(selection.size&&!typing){selection=new Set();render();}return;}
 if(typing)return;
 if(e.ctrlKey||e.metaKey){if(key==="z"||key==="y"){e.preventDefault();run(()=>key==="y"||e.shiftKey?draft.redo():draft.undo());}}
 else if(!e.altKey&&Object.hasOwn(toolKeys,key)){finish(false);selectTool(toolKeys[key]);render();}
 else if((e.key==="Delete"||e.key==="Backspace")&&selection.size){e.preventDefault();run(()=>draft.erase(selection));}
});
document.querySelectorAll("[data-tool]").forEach(b=>b.onclick=()=>{finish(false);selectTool(b.dataset.tool);render();});
$("mirror").onchange=()=>{finish(false);draft.setMirror($("mirror").checked);};$("select-clear").onclick=()=>{selection=new Set();render();};$("select-erase").onclick=()=>run(()=>draft.erase(selection));
$("select-invert").onclick=()=>{finish(false);const s=draft.snapshot();selection=S.invert(s.width*s.height,selection);render();};
$("new").onclick=()=>{if(draft.snapshot().pixels.some(Boolean)&&!confirm("新しい絵を始めますか？ 今の絵は「保存した作品」に残ります。"))return;resume.flush();run(()=>{draft.reset(Number($("width").value),Number($("height").value));cursor=[0,0];selected=1;resume.detach(false);});};
$("undo").onclick=()=>run(()=>draft.undo());$("redo").onclick=()=>run(()=>draft.redo());
$("flip-x").onclick=()=>run(()=>draft.flip("x"));$("flip-y").onclick=()=>run(()=>draft.flip("y"));
$("add-color").onclick=()=>run(()=>{selected=draft.addColor($("color").value+"ff");});
$("set-color").onclick=()=>run(()=>draft.setColor(selected,$("color").value+"ff"));
$("grid").onchange=render;board.onfocus=render;board.onblur=render;window.addEventListener("resize",render);
view=PuppetViewport.mount({host:$("viewport"),canvas:board,bar:$("zoom-bar"),max:24,size:()=>{const s=draft.snapshot();return [s.width,s.height];},box:()=>[$("viewport").clientWidth-12,Math.min(512,innerHeight*.72-12)],redraw:render,onGesture:()=>finish(false),onSpace:focused=>{if(focused&&!drag&&tool!=="move")run(()=>tool==="select"?toggleCell():action(...cursor));}});
async function open(get){finish(false);const n=++seq;status("読み込み中");try{const p=await get();if(n!==seq)return;resume.flush();draft.fork(p);cursor=[0,0];selected=1;resume.detach(true);status("原画を新規下書きに複製しました。元素材は変更していません。");render();}catch(e){if(n===seq)status("読み込み拒否: "+PuppetMessages.text(e));}}
$("file").onchange=()=>{const f=$("file").files[0];$("file").value="";if(f)open(async()=>{if(/\.json$/i.test(f.name)){if(f.size>4*1024*1024)throw Error("JSONが大きすぎます");return JSON.parse(await f.text());}return PuppetPNG.importPNG(f);});};
$("cat").onclick=()=>open(async()=>{const r=await fetch("../examples/c08.json");if(!r.ok)throw Error("C08取得失敗");return r.json();});
function download(b,name){const a=document.createElement("a"),url=URL.createObjectURL(b);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
$("send-motion").onclick=async()=>{try{const asset=draft.asset();await resume.flush();sessionStorage.setItem("pixel-puppet:draft-transfer",JSON.stringify(asset));location.assign("motion.html#draft");}catch(e){status("転送失敗: "+PuppetMessages.text(e)+"。JSON保存を利用してください。");}};
$("checkpoint-save").onclick=()=>{try{if(drag)finish(false);PuppetCheckpoint.store(localStorage,"drawing",draft.asset());status("下書きを端末に保存しました");}catch(e){status("端末保存失敗: "+PuppetMessages.text(e));}};
$("checkpoint-load").onclick=()=>{try{const p=PuppetCheckpoint.read(localStorage,"drawing");if(!p)throw Error("保存された下書きがありません");if(drag)finish(false);seq++;resume.flush();draft.fork(p);cursor=[0,0];selected=1;resume.detach(true);render();status("端末の下書きを復元しました");}catch(e){status("復元失敗: "+PuppetMessages.text(e));}};
$("checkpoint-clear").onclick=()=>{try{PuppetCheckpoint.clear(localStorage,"drawing");status("端末の下書き保存を消去しました");}catch(e){status("消去失敗: "+PuppetMessages.text(e));}};
$("save-json").onclick=()=>run(()=>download(new Blob([JSON.stringify(draft.asset(),null,2)],{type:"application/json"}),"draft.puppet.json"));
$("save-png").onclick=()=>run(()=>{draft.asset();preview.toBlob(b=>{if(b)download(b,"draft.png");},"image/png");});
render();

const drawingLimit=4*1024*1024;
const exactDrawing=(o,keys)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
function drawingWorkspace(){
 if(drag)throw Error("描画を確定してください");
 return {version:1,history:draft.workspace(),selection:{tool:DRAW_TOOLS.includes(tool)?tool:"pencil",selected,cursor:cursor.slice(),grid:$("grid").checked,color:$("color").value}};
}
function checkDrawing(v){
 if(!exactDrawing(v,["version","history","selection"])||v.version!==1)throw Error("不正な制作セッション");
 const t=v.selection,s=v.history?.current;
 if(!exactDrawing(t,["tool","selected","cursor","grid","color"])||!DRAW_TOOLS.includes(t.tool)||!s||!Array.isArray(s.palette)||!Number.isInteger(t.selected)||t.selected<0||t.selected>=s.palette.length||!Array.isArray(t.cursor)||t.cursor.length!==2||!t.cursor.every((n,i)=>Number.isInteger(n)&&n>=0&&n<(i?s.height:s.width))||typeof t.grid!=="boolean"||typeof t.color!=="string"||!/^#[0-9a-f]{6}$/i.test(t.color))throw Error("不正な制作セッション選択情報");
 PuppetDraft.create().restoreWorkspace(v.history);
}
function restoreDrawing(v){
 if(drag)throw Error("描画を確定してください");
 checkDrawing(v);
 resume.flush();applyDrawing(v);resume.detach(true);status("制作セッションを復元しました");
}
function applyDrawing(v){
 const t=v.selection,s=v.history.current;draft.restoreWorkspace(v.history);seq++;selected=t.selected;cursor=t.cursor.slice();selectTool(t.tool);$("grid").checked=t.grid;$("color").value=t.color;$("width").value=s.width;$("height").value=s.height;render();
}
$("drawing-work-save").onclick=()=>{try{PuppetCheckpoint.store(localStorage,"drawing-work",drawingWorkspace());status("制作セッションを端末に保存しました");}catch(e){status("制作セッション保存失敗: "+PuppetMessages.text(e));}};
$("drawing-work-load").onclick=()=>{try{const v=PuppetCheckpoint.read(localStorage,"drawing-work");if(!v)throw Error("保存された制作セッションがありません");restoreDrawing(v);}catch(e){status("制作セッション復元失敗: "+PuppetMessages.text(e));}};
$("drawing-work-clear").onclick=()=>{try{PuppetCheckpoint.clear(localStorage,"drawing-work");status("制作セッション保存を消去しました");}catch(e){status("消去失敗: "+PuppetMessages.text(e));}};
$("drawing-work-export").onclick=()=>{try{const data=JSON.stringify({format:"pixel-puppet-drawing-workspace",version:1,workspace:drawingWorkspace()});if(new TextEncoder().encode(data).length>drawingLimit)throw Error("4MiB上限");download(new Blob([data],{type:"application/json"}),"drawing-workspace.json");status("制作セッションJSONを出力しました");}catch(e){status("出力失敗: "+PuppetMessages.text(e));}};
$("drawing-work-file").onchange=async()=>{const file=$("drawing-work-file").files[0];$("drawing-work-file").value="";if(!file)return;const token=++seq;try{if(file.size>drawingLimit)throw Error("4MiB上限");const v=JSON.parse(await file.text());if(token!==seq||drag)throw Error("操作中のため再試行してください");if(!exactDrawing(v,["format","version","workspace"])||v.format!=="pixel-puppet-drawing-workspace"||v.version!==1)throw Error("不正な制作セッション形式");if(confirm("現在の制作セッションを置き換えますか？"))restoreDrawing(v.workspace);}catch(e){if(token===seq)status("取込失敗: "+PuppetMessages.text(e));}};
resume=PuppetResume.mount({kind:"drawing",message:status,epoch:()=>seq,ready:()=>!drag,
 signature:()=>[draft.revision()],
 capture:()=>{if(drag)return null;const s=draft.snapshot();return {title:s.width+" × "+s.height+" px の絵",data:drawingWorkspace()};},
 prepare:v=>{checkDrawing(v);return ()=>applyDrawing(v);},
 legacy(){
  const out=[],read=slot=>{try{return PuppetCheckpoint.read(localStorage,slot);}catch{return null;}},work=read("drawing-work"),asset=read("drawing");
  if(asset)try{const d=PuppetDraft.create();d.fork(asset);const h=d.workspace();out.push({title:"以前の下書き保存",data:{version:1,history:{...h,undo:[],redo:[]},selection:{tool:"pencil",selected:Math.min(1,h.current.palette.length-1),cursor:[0,0],grid:true,color:"#283b36"}}});}catch{/* 読めない保存は元の場所に残す */}
  if(work)out.push({title:"以前の制作セッション",data:work});
  return out;
 }});
