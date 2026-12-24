"use strict";
const $=id=>document.getElementById(id),draft=PuppetDraft.create(),board=$("board"),ctx=board.getContext("2d"),preview=$("preview"),pctx=preview.getContext("2d");
let tool="pencil",selected=1,cursor=[0,0],drag=null,seq=0,resume=null,selection=new Set(),selectionSize="",view=null;
let opening=null,kept=null,version=null,saves=[];
const Shell=PuppetShell;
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
 art.width=preview.width=w;art.height=preview.height=h;opening??=s;
 const img=pctx.createImageData(w,h),back=actx.createImageData(w,h),rgba=s.palette.map(c=>[0,1,2,3].map(k=>parseInt(c.slice(1+k*2,3+k*2),16))),light=[248,250,246,255],dark=[217,225,217,255];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,v=s.pixels[i];img.data.set(rgba[v],i*4);back.data.set(v?rgba[v]:(x+y)%2?dark:light,i*4);}
 for(const c of $("views").querySelectorAll("canvas")){const n=Number(c.dataset.times);c.width=w;c.height=h;c.style.width=w*n+"px";c.style.height=h*n+"px";c.getContext("2d").putImageData(img,0,0);}
 actx.putImageData(back,0,0);ctx.imageSmoothingEnabled=false;ctx.drawImage(art,0,0,w*z,h*z);
 if($("grid").checked&&z>=4){ctx.strokeStyle="#52685b35";ctx.lineWidth=1;ctx.beginPath();for(let x=0;x<=w;x++){ctx.moveTo(x*z+.5,0);ctx.lineTo(x*z+.5,h*z);}for(let y=0;y<=h;y++){ctx.moveTo(0,y*z+.5);ctx.lineTo(w*z,y*z+.5);}ctx.stroke();}
 review(s,z);Shell.scales($("png-scale"),w,h);
 if(drag&&["line","rect"].includes(tool)){const [x,y]=drag.start,[a,b]=cursor;ctx.strokeStyle="#337eaa";ctx.lineWidth=2;ctx.beginPath();if(tool==="line"){ctx.moveTo((x+.5)*z,(y+.5)*z);ctx.lineTo((a+.5)*z,(b+.5)*z);}else ctx.rect(Math.min(x,a)*z+1,Math.min(y,b)*z+1,(Math.abs(a-x)+1)*z-2,(Math.abs(b-y)+1)*z-2);ctx.stroke();}
 if(selection.size){ctx.beginPath();for(const [a,b,c,d] of S.edges(w,h,selection)){ctx.moveTo(a*z,b*z);ctx.lineTo(c*z,d*z);}ctx.lineWidth=2;ctx.strokeStyle="#ffffff";ctx.stroke();ctx.setLineDash([4,4]);ctx.strokeStyle="#c2571a";ctx.stroke();ctx.setLineDash([]);}
 $("select-info").textContent=selection.size?selection.size+"画素を選択中":tool==="move"?"選択がないときは絵全体を動かします":"";$("select-clear").disabled=$("select-erase").disabled=!selection.size||!!drag;
 if(document.activeElement===board){ctx.strokeStyle="#1a719a";ctx.lineWidth=2;ctx.strokeRect(cursor[0]*z+1,cursor[1]*z+1,Math.max(1,z-2),Math.max(1,z-2));}
 const hist=draft.history();$("undo").disabled=!hist.undo||!!drag;$("redo").disabled=!hist.redo||!!drag;
 $("save-json").disabled=$("save-png").disabled=$("send-motion").disabled=!!drag;
 $("drawing-work-save").disabled=$("drawing-work-export").disabled=!!drag;
 $("drawing-history").textContent="戻す "+hist.undo+" / やり直す "+hist.redo+"（合計最大64）";
 syncPalette(s);resume?.notify();drawFilm(s);
}
// Another version to look at beside the present one. Marks are drawn on the board only.
function baseline(){const v=$("compare-with").value;return v==="opened"?opening:v==="kept"?kept:v&&version?.key===v?version.image:null;}
function marks(cells,w,z,color,round){
 for(const [style,width] of [["#ffffff",4],[color,2]]){ctx.strokeStyle=style;ctx.lineWidth=z<8?width/2:width;ctx.beginPath();for(const i of cells){const x=i%w*z,y=Math.floor(i/w)*z;if(round){const r=z/2+3;ctx.moveTo(x+z/2+r,y+z/2);ctx.arc(x+z/2,y+z/2,r,0,7);}else ctx.rect(x+1,y+1,Math.max(1,z-2),Math.max(1,z-2));}ctx.stroke();}
}
function review(s,z){
 const base=baseline(),view=$("compare-view");view.hidden=!base;let note="";
 if(base){
  const n=Math.max(1,Math.floor(160/Math.max(base.width,base.height))),img=PuppetReview.enlarge(base,1),g=view.getContext("2d");view.width=base.width;view.height=base.height;view.style.width=base.width*n+"px";
  const out=g.createImageData(base.width,base.height);out.data.set(img.rgba);g.putImageData(out,0,0);
  const d=PuppetReview.compare(base,s);
  if(!d)note="大きさが違うため、画素ごとには比べられません（"+base.width+" × "+base.height+" と "+s.width+" × "+s.height+"）。";
  else{const all=[...d.added,...d.removed,...d.recolored];marks(all,s.width,z,"#b0269c",false);note=all.length?"違う所は"+all.length+"画素です（足した所 "+d.added.length+"、消した所 "+d.removed.length+"、色を変えた所 "+d.recolored.length+"）。":"違いはありません。";}
 }
 if($("compare-info").textContent!==note)$("compare-info").textContent=note;
 let lone="";if($("show-lone").checked){const at=PuppetReview.lone(s);marks(at,s.width,z,"#1a719a",true);lone=at.length?at.length+"個あります。目の光など、わざと置いた点も含みます。":"ありません。";}
 if($("lone-info").textContent!==lone)$("lone-info").textContent=lone;
}
function choices(){
 const select=$("compare-with"),old=select.value,list=[["","比べない"],["opened","開いたときの絵"]];if(kept)list.push(["kept","見本にした絵"]);
 for(const v of saves)list.push([v.key,"保存した版 "+v.label]);
 select.replaceChildren(...list.map(([v,t])=>new Option(t,v)));select.value=list.some(([v])=>v===old)?old:"";if(select.value!==old&&view)render();
}
async function listSaves(){
 const id=resume?.current().id;let found=[];try{if(id)found=await resume.versions();}catch{/* 一覧を読めないときは、保存した版を出さない */}
 if(id!==resume?.current().id)return;saves=found.map(v=>({...v,key:id+"/"+v.revision}));choices();
}
$("compare-with").onchange=async()=>{
 const key=$("compare-with").value,found=saves.find(v=>v.key===key);
 if(found&&version?.key!==key)try{const data=await resume.version(found.revision);if($("compare-with").value!==key)return;if(!data)throw Error("保存した版が見つかりません");version={key,image:data.history.current};}catch(e){$("compare-with").value="";status("読み込めませんでした: "+PuppetMessages.text(e));}
 render();
};
$("compare-keep").onclick=()=>{finish(false);kept=draft.snapshot();choices();$("compare-with").value="kept";status("今の絵を見本にしました。ページを閉じるまで残ります。");render();};
$("show-lone").onchange=()=>render();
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
board.onpointerdown=e=>{stopFilm();if(drag||!e.isPrimary||e.button!==0)return;e.preventDefault();seq++;board.focus({preventScroll:true});cursor=locate(e);try{drag={id:e.pointerId,start:cursor.slice(),last:cursor.slice(),before:["select","move"].includes(tool)?selection:null,points:[]};board.setPointerCapture(e.pointerId);if(["pencil","eraser","move"].includes(tool))draft.begin();dragTo(e);render();}catch(err){finish(false);status("操作拒否: "+PuppetMessages.text(err));}};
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
$("new").onclick=()=>{if(draft.snapshot().pixels.some(Boolean)&&!confirm("新しい絵を始めますか？ 今の絵は「保存した作品」に残ります。"))return;resume.flush();run(()=>{draft.reset(Number($("width").value),Number($("height").value));unlink();cursor=[0,0];selected=1;resume.detach(false);resume.close();});};
$("undo").onclick=()=>run(()=>draft.undo());$("redo").onclick=()=>run(()=>draft.redo());
$("flip-x").onclick=()=>run(()=>draft.flip("x"));$("flip-y").onclick=()=>run(()=>draft.flip("y"));
$("add-color").onclick=()=>run(()=>{selected=draft.addColor($("color").value+"ff");});
$("set-color").onclick=()=>run(()=>draft.setColor(selected,$("color").value+"ff"));
$("grid").onchange=render;board.onfocus=render;board.onblur=render;window.addEventListener("resize",render);
view=PuppetViewport.mount({host:$("viewport"),canvas:board,bar:$("zoom-bar"),size:()=>{const s=draft.snapshot();return [s.width,s.height];},box:()=>[$("viewport").clientWidth-12,$("viewport").clientHeight-12],redraw:render,onGesture:()=>finish(false),onSpace:focused=>{if(focused&&!drag&&tool!=="move")run(()=>tool==="select"?toggleCell():action(...cursor));}});
async function open(get){finish(false);const n=++seq;status("読み込み中");try{const p=await get();if(n!==seq)return;resume.flush();draft.fork(p);unlink();cursor=[0,0];selected=1;resume.detach(true);status("原画を新規下書きに複製しました。元素材は変更していません。");render();}catch(e){if(n===seq)status("読み込み拒否: "+PuppetMessages.text(e));}}
$("file").onchange=()=>{const f=$("file").files[0];$("file").value="";if(f)open(async()=>{if(/\.json$/i.test(f.name)){if(f.size>4*1024*1024)throw Error("JSONが大きすぎます");return JSON.parse(await f.text());}return PuppetPNG.importPNG(f);});};
$("cat").onclick=()=>open(async()=>{const r=await fetch("../examples/c08.json");if(!r.ok)throw Error("C08取得失敗");return r.json();});
function download(b,name){const a=document.createElement("a"),url=URL.createObjectURL(b);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
$("send-motion").onclick=()=>leave("parts");
$("checkpoint-save").onclick=()=>{try{if(drag)finish(false);PuppetCheckpoint.store(localStorage,"drawing",draft.asset());status("下書きを端末に保存しました");}catch(e){status("端末保存失敗: "+PuppetMessages.text(e));}};
$("checkpoint-load").onclick=()=>{try{const p=PuppetCheckpoint.read(localStorage,"drawing");if(!p)throw Error("保存された下書きがありません");if(drag)finish(false);seq++;resume.flush();draft.fork(p);unlink();cursor=[0,0];selected=1;resume.detach(true);render();status("端末の下書きを復元しました");}catch(e){status("復元失敗: "+PuppetMessages.text(e));}};
$("checkpoint-clear").onclick=()=>{try{PuppetCheckpoint.clear(localStorage,"drawing");status("端末の下書き保存を消去しました");}catch(e){status("消去失敗: "+PuppetMessages.text(e));}};
$("save-json").onclick=()=>run(()=>download(new Blob([JSON.stringify(draft.asset(),null,2)],{type:"application/json"}),"draft.puppet.json"));
$("save-png").onclick=()=>run(()=>{const n=Number($("png-scale").value);Shell.savePNG(draft.asset(),n,b=>{if(b)download(b,n===1?"draft.png":"draft-"+n+"x.png");});});
// The motions made for this picture, shown with what is being drawn now.
const L=PuppetLayers,opened=location.hash==="#art"?Shell.read("pixel-puppet:draw-open"):null;
let linked=null,filmAsset=null,filmCompiled=null,filmFrame=0,filmKey="",player=null,started=false;
const shown=$("pose-preview");
function unlink(){opening=null;linked=null;filmKey="";}
function playing(){const focused=document.activeElement===$("play-motion");$("pause-motion").hidden=false;if(focused)$("pause-motion").focus({preventScroll:true});$("play-motion").hidden=true;}
function stopFilm(){const focused=document.activeElement===$("pause-motion");player?.destroy();player=null;shown.hidden=true;$("viewport").hidden=false;$("play-motion").hidden=false;if(focused)$("play-motion").focus({preventScroll:true});$("pause-motion").hidden=true;}
function drawPixels(canvas,pixels,side){
 const {width:w,height:h,palette}=filmCompiled,c=canvas.getContext("2d");canvas.width=w;canvas.height=h;canvas.style.width=w*Math.max(1,Math.floor(side/Math.max(w,h)))+"px";
 const img=c.createImageData(w,h);pixels.forEach((v,i)=>{for(let k=0;k<4;k++)img.data[i*4+k]=parseInt(palette[v].slice(1+k*2,3+k*2),16);});c.putImageData(img,0,0);
}
const stageSide=()=>{const e=$("viewport").parentElement;return Math.min(e.clientWidth,e.clientHeight)-24;};
function drawFilm(s){
 if(!view||drag)return;
 const key=draft.revision()+"/"+(linked?.id??"");if(key===filmKey)return;filmKey=key;stopFilm();
 filmAsset=filmCompiled=null;let note="部位を作ると、ここで動きを確かめられます。";
 if(linked)try{filmAsset=L.repaint(linked.asset,s.palette,s.pixels);filmCompiled=PixelPuppet.compile(L.compile(filmAsset));note="";}catch{note="この絵には、今の部位と動きを使えません。「戻す」で戻せます。";}
 $("film-info").textContent=note;$("play-motion").disabled=!filmAsset;$("film-clip").hidden=!filmAsset;$("frames").replaceChildren();
 if(!filmAsset)return;
 const old=$("clip").value||linked.clip,names=Object.keys(filmAsset.clips);
 $("clip").replaceChildren(...names.map(k=>new Option(filmAsset.clips[k].label||k,k)));$("clip").value=names.includes(old)?old:names[0];showFilm();
}
function showFilm(){const frames=filmCompiled.clips[$("clip").value].frames;filmFrame=Math.min(filmFrame,frames.length-1);Shell.film($("frames"),frames,filmFrame,drawPixels,i=>{filmFrame=i;stopFilm();showFilm();drawPixels(shown,frames[i].pixels,stageSide());shown.hidden=false;$("viewport").hidden=true;playing();$("film-info").textContent="コマ "+(i+1)+" を表示しています。「停止」で描く画面に戻ります。";});}
$("clip").onchange=()=>{filmFrame=0;stopFilm();showFilm();};
$("play-motion").onclick=()=>{finish(false);stopFilm();$("viewport").hidden=true;shown.hidden=false;playing();player=Puppet.create(L.compile(filmAsset));player.mount(shown,{scale:Math.max(1,Math.floor(stageSide()/Math.max(filmAsset.width,filmAsset.height)))}).play($("clip").value);};
$("pause-motion").onclick=()=>{stopFilm();$("film-info").textContent="";render();};
// Opens another tab with this picture. Parts and motions stay when the picture still fits them.
async function leave(tab){
 finish(false);
 try{
  await linking;const a=draft.asset(),art=Shell.artKey(a),saved=await resume.flush();
  if(!saved&&!confirm("絵を自動保存できていません。このまま進みますか？"))return;
  const pair={art,drawing:resume.current().id};Shell.write(Shell.TAB,tab);
  if(linked){
   if(art===linked.art){Shell.write(Shell.PAIR,{...pair,motion:linked.id});sessionStorage.setItem("pixel-puppet:work:motion",linked.id);location.assign("motion.html");return;}
   if(filmAsset){Shell.write("pixel-puppet:draft-update",{palette:a.palette,rows:a.rows});Shell.write(Shell.PAIR,{...pair,motion:linked.id});sessionStorage.setItem("pixel-puppet:work:motion",linked.id);location.assign("motion.html#update");return;}
   if(!confirm("この絵には、今の部位と動きを引き継げません。新しい作品として進みますか？ 元の作品は「保存した作品」に残ります。"))return;
  }
  sessionStorage.setItem("pixel-puppet:draft-transfer",JSON.stringify(a));Shell.write(Shell.PAIR,{...pair,motion:null});location.assign("motion.html#draft");
 }catch(e){status("転送失敗: "+PuppetMessages.text(e)+"。JSON保存を利用してください。");}
}
Shell.mark("draw");Shell.tabs(tab=>{if(tab!=="draw")leave(tab);});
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
 unlink();resume.flush();applyDrawing(v);resume.detach(true);status("制作セッションを復元しました");
}
function applyDrawing(v){
 const t=v.selection,s=v.history.current;draft.restoreWorkspace(v.history);opening=null;seq++;selected=t.selected;cursor=t.cursor.slice();selectTool(t.tool);$("grid").checked=t.grid;$("color").value=t.color;$("width").value=s.width;$("height").value=s.height;render();
}
$("drawing-work-save").onclick=()=>{try{PuppetCheckpoint.store(localStorage,"drawing-work",drawingWorkspace());status("制作セッションを端末に保存しました");}catch(e){status("制作セッション保存失敗: "+PuppetMessages.text(e));}};
$("drawing-work-load").onclick=()=>{try{const v=PuppetCheckpoint.read(localStorage,"drawing-work");if(!v)throw Error("保存された制作セッションがありません");restoreDrawing(v);}catch(e){status("制作セッション復元失敗: "+PuppetMessages.text(e));}};
$("drawing-work-clear").onclick=()=>{try{PuppetCheckpoint.clear(localStorage,"drawing-work");status("制作セッション保存を消去しました");}catch(e){status("消去失敗: "+PuppetMessages.text(e));}};
$("drawing-work-export").onclick=()=>{try{const data=JSON.stringify({format:"pixel-puppet-drawing-workspace",version:1,workspace:drawingWorkspace()});if(new TextEncoder().encode(data).length>drawingLimit)throw Error("4MiB上限");download(new Blob([data],{type:"application/json"}),"drawing-workspace.json");status("制作セッションJSONを出力しました");}catch(e){status("出力失敗: "+PuppetMessages.text(e));}};
$("drawing-work-file").onchange=async()=>{const file=$("drawing-work-file").files[0];$("drawing-work-file").value="";if(!file)return;const token=++seq;try{if(file.size>drawingLimit)throw Error("4MiB上限");const v=JSON.parse(await file.text());if(token!==seq||drag)throw Error("操作中のため再試行してください");if(!exactDrawing(v,["format","version","workspace"])||v.format!=="pixel-puppet-drawing-workspace"||v.version!==1)throw Error("不正な制作セッション形式");if(confirm("現在の制作セッションを置き換えますか？"))restoreDrawing(v.workspace);}catch(e){if(token===seq)status("取込失敗: "+PuppetMessages.text(e));}};
resume=PuppetResume.mount({kind:"drawing",onSaves:()=>listSaves(),skipRestore:!!opened,onWork:id=>{if(linked&&id)Shell.write(Shell.PAIR,{art:linked.art,drawing:id,motion:linked.id});},message:status,epoch:()=>seq,ready:()=>!drag,
 signature:()=>[draft.revision()],
 capture:()=>{if(drag)return null;const s=draft.snapshot();return {title:s.width+" × "+s.height+" px の絵",data:drawingWorkspace()};},
 prepare:v=>{checkDrawing(v);return ()=>{if(started)unlink();applyDrawing(v);};},
 legacy(){
  const out=[],read=slot=>{try{return PuppetCheckpoint.read(localStorage,slot);}catch{return null;}},work=read("drawing-work"),asset=read("drawing");
  if(asset)try{const d=PuppetDraft.create();d.fork(asset);const h=d.workspace();out.push({title:"以前の下書き保存",data:{version:1,history:{...h,undo:[],redo:[]},selection:{tool:"pencil",selected:Math.min(1,h.current.palette.length-1),cursor:[0,0],grid:true,color:"#283b36"}}});}catch{/* 読めない保存は元の場所に残す */}
  if(work)out.push({title:"以前の制作セッション",data:work});
  return out;
 }});
const linking=(async()=>{
 const pair=Shell.read(Shell.PAIR),before=Shell.workId("drawing");
 if(opened){history.replaceState(null,"",location.pathname+location.search);Shell.write("pixel-puppet:draw-open",null);try{draft.fork(opened);opening=null;cursor=[0,0];selected=1;resume.detach(false);render();status(Shell.read(Shell.PAIR)?"動かしている作品の絵を開きました。描き直しても、部位と動きは引き継ぎます。":"変換した絵を開きました。目や口などを手直ししてください。");}catch(e){status("読み込み拒否: "+PuppetMessages.text(e));}}
 await resume.started;started=true;
 if(!pair?.motion||(!opened&&(!pair.drawing||pair.drawing!==before||resume.current().id!==before)))return;
 try{const db=await PuppetProjectStore.open(),work=(await db.list("motion")).find(w=>w.id===pair.motion),data=work&&await db.load(work.id,work.revision);if(data&&!linked){linked={id:work.id,asset:data.asset,art:Shell.artKey(data.asset),clip:data.selection.clipId};filmKey="";render();}}catch{/* 部位と動きを読めないときは、絵だけを編集する */}
})();
