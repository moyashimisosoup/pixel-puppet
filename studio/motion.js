"use strict";
const $=id=>document.getElementById(id),E=PixelPuppet,L=PuppetLayers;
const example={version:1,width:8,height:8,palette:["#00000000","#34493fff","#b0c6acff","#c97868ff"],rows:["00000000","01000100","01111100","01212100","01111100","00111000","00111000","00000000"],parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}};
const copy=p=>JSON.parse(JSON.stringify(p));
let p=L.migrate(example,"practice"),compiled=E.compile(L.compile(p)),undo=[],redo=[],mask=new Set(),anchor=[1,1],cursor=[0,0],mode="mask",layerId="",clipId="idle",fi=0,player=null,drag=null,seq=0;
const board=$("mask-board"),ctx=board.getContext("2d"),pv=$("pose-preview");
function msg(s){$("motion-status").textContent=s;}
function stop(){player?.destroy();player=null;}
function resetSelection(){putVariant([]);mask.clear();anchor=[0,0];cursor=[0,0];layerId="";clipId=Object.keys(p.clips)[0];fi=0;}
function validate(q){return E.compile(L.compile(q));}
function install(q,c){stop();p=q;compiled=c;}
function commit(fn){try{seq++;const before=p,q=fn(copy(p)),c=validate(q);undo.push(before);if(undo.length>64)undo.shift();redo=[];install(q,c);msg("検証成功：原画一致");render();return true;}catch(e){msg("操作拒否: "+e.message);return false;}}
function undoRedo(from,to){if(!from.length)return;seq++;const q=from.pop();to.push(p);install(q,validate(q));mask.clear();putVariant([]);render();msg("履歴を復元");}
function replace(q){const c=validate(q);undo.push(p);if(undo.length>64)undo.shift();redo=[];install(q,c);resetSelection();render();msg("素材を読み込みました");}
function setOptions(el,items,value){el.replaceChildren();for(const [v,t] of items){const o=document.createElement("option");o.value=v;o.textContent=t;el.append(o);}el.value=value;}
function drawPixels(canvas,pixels,zoom){const c=canvas.getContext("2d"),w=p.width,h=p.height;canvas.width=w;canvas.height=h;canvas.style.width=w*zoom+"px";const img=c.createImageData(w,h);
 pixels.forEach((v,i)=>{for(let k=0;k<4;k++)img.data[i*4+k]=parseInt(p.palette[v].slice(1+k*2,3+k*2),16);});c.putImageData(img,0,0);}
function drawBoard(){
 const w=p.width,h=p.height,z=Math.max(1,Math.min(32,Math.floor((board.parentElement.clientWidth-12)/w),Math.floor(420/h)));
 board.width=w*z;board.height=h*z;board.style.width=w*z+"px";
 const owned=new Set(p.layers.flatMap(l=>l.pixels.map(([x,y])=>y*w+x))),sel=new Set(p.layers.find(l=>l.id===layerId)?.pixels.map(([x,y])=>y*w+x)||[]);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,v=compiled.original[i];ctx.fillStyle=v?p.palette[v]:((x+y)%2?"#d9e1d9":"#f8faf6");ctx.fillRect(x*z,y*z,z,z);if(owned.has(i)){ctx.fillStyle=sel.has(i)?"#e3ad4766":"#397f9866";ctx.fillRect(x*z,y*z,z,z);}if(mask.has(i)){ctx.fillStyle="#44c8a999";ctx.fillRect(x*z,y*z,z,z);}if(z>=5){ctx.strokeStyle="#52685b33";ctx.lineWidth=1;ctx.strokeRect(x*z+.5,y*z+.5,z,z);}}
 for(const [point,col] of [[anchor,"#d04b40"],[cursor,"#235f89"]]){ctx.strokeStyle=col;ctx.lineWidth=2;ctx.strokeRect(point[0]*z+1,point[1]*z+1,Math.max(1,z-2),Math.max(1,z-2));}
 $("mask-info").textContent=mask.size+"画素選択 / 接合点 "+anchor.join(",")+" / 座標 "+cursor.join(",")+"（緑: 選択、黄: 現在の部位）";
}
function current(){return p.clips[clipId].frames[fi];}
function preview(){stop();drawPixels(pv,compiled.clips[clipId].frames[fi].pixels,Math.max(1,Math.min(12,Math.floor(240/Math.max(p.width,p.height)))));$("motion-info").textContent=clipId+" / "+(fi+1)+"コマ / "+current().ms+"ms";drawOnion();}
function drawOnion(){
 const canvas=$("onion-preview"),show=$("onion").checked;canvas.hidden=!show;if(!show){$("onion-info").textContent="";return;}
 const frames=compiled.clips[clipId].frames,w=p.width,h=p.height,cur=frames[fi].pixels,prev=frames[fi-1]?.pixels,next=frames[fi+1]?.pixels,z=Math.max(1,Math.min(12,Math.floor(240/Math.max(w,h))));
 canvas.width=w;canvas.height=h;canvas.style.width=w*z+"px";const ctx=canvas.getContext("2d"),img=ctx.createImageData(w,h);
 let a=0,b=0;
 for(let i=0;i<cur.length;i++){const x=!!prev&&prev[i]!==cur[i],y=!!next&&next[i]!==cur[i];if(x)a++;if(y)b++;let rgba=x&&y?[161,93,190,255]:x?[66,160,219,255]:y?[226,137,52,255]:cur[i]?[...Array.from({length:3},(_,j)=>parseInt(p.palette[cur[i]].slice(1+j*2,3+j*2),16)),100]:[0,0,0,0];img.data.set(rgba,i*4);}
 ctx.putImageData(img,0,0);$("onion-info").textContent="青: 前との差 "+a+" / 橙: 次との差 "+b+" / 紫: 両方";
}
function render(){
 cursor=[Math.min(cursor[0],p.width-1),Math.min(cursor[1],p.height-1)];anchor=[Math.min(anchor[0],p.width-1),Math.min(anchor[1],p.height-1)];
 mask=new Set([...mask].filter(i=>i<p.width*p.height&&compiled.original[i]));
 if(!p.layers.some(l=>l.id===layerId))layerId=p.layers[0]?.id||"";
 if(!Object.hasOwn(p.clips,clipId))clipId=Object.keys(p.clips)[0];fi=Math.min(fi,p.clips[clipId].frames.length-1);
 setOptions($("layer"),p.layers.length?p.layers.map(l=>[l.id,l.id]):[["","部位なし"]],layerId);
 const l=p.layers.find(l=>l.id===layerId);$("layer-info").textContent=l?l.pixels.length+"画素 / 接合点 "+l.anchor.join(","):"部位を選択してください";
 setOptions($("under-color"),p.palette.map((c,i)=>[String(i),i?i+": "+c:"透明"]),"0");
 setOptions($("clip"),Object.keys(p.clips).map(k=>[k,k]),clipId);
 $("loop").checked=p.clips[clipId].loop;$("return").checked=p.clips[clipId].returnToBase;
 $("frames").replaceChildren();p.clips[clipId].frames.forEach((f,i)=>{const b=document.createElement("button");b.textContent=(i+1)+" / "+f.ms+"ms";b.setAttribute("aria-pressed",String(i===fi));b.onclick=()=>{fi=i;render();};$("frames").append(b);});
 const f=current(),t=f.poses?.[layerId]||{};$("ms").value=f.ms;$("dx").value=t.dx??0;$("dy").value=t.dy??0;$("visible").checked=t.visible??true;$("fx").checked=t.flipX??false;$("fy").checked=t.flipY??false;setOptions($("variant"),[["base","基本形"],...Object.keys(l?.variants||{}).map(k=>[k,k])],t.variant??"base");
 for(const k of ["layer-back","layer-front","set-anchor","apply-pose"])$(k).disabled=!l;
 $("motion-undo").disabled=!undo.length;$("motion-redo").disabled=!redo.length;
 $("delete-frame").disabled=p.clips[clipId].frames.length===1;$("frame-left").disabled=fi===0;$("frame-right").disabled=fi===p.clips[clipId].frames.length-1;for(const k of ["copy-variant","load-variant","save-variant","variant-pixel","variant-erase","add-template"])$(k).disabled=!l;$("clear-patch").disabled=!f.patch?.length;
 drawBoard();preview();renderShape();
}
function at(e){const r=board.getBoundingClientRect();return [Math.max(0,Math.min(p.width-1,Math.floor((e.clientX-r.left)*p.width/r.width))),Math.max(0,Math.min(p.height-1,Math.floor((e.clientY-r.top)*p.height/r.height)))];}
function visit(pt,add){cursor=pt;if(mode==="anchor"){anchor=pt.slice();return;}const i=pt[1]*p.width+pt[0];if(!compiled.original[i]||p.layers.some(l=>l.pixels.some(([x,y])=>x===pt[0]&&y===pt[1])))return;if(add)mask.add(i);else mask.delete(i);}
board.onpointerdown=e=>{if(drag||e.button!==0||!e.isPrimary)return;e.preventDefault();board.focus();const pt=at(e);drag={id:e.pointerId,add:!mask.has(pt[1]*p.width+pt[0]),before:new Set(mask),anchor:anchor.slice(),last:pt};board.setPointerCapture(e.pointerId);visit(pt,drag.add);drawBoard();};
board.onpointermove=e=>{if(drag?.id!==e.pointerId)return;const pt=at(e),last=drag.last,steps=Math.max(Math.abs(pt[0]-last[0]),Math.abs(pt[1]-last[1]),1);for(let k=1;k<=steps;k++)visit([Math.round(last[0]+(pt[0]-last[0])*k/steps),Math.round(last[1]+(pt[1]-last[1])*k/steps)],drag.add);drag.last=pt;drawBoard();};
board.onpointerup=e=>{if(drag?.id===e.pointerId){board.onpointermove(e);drag=null;}};
board.onpointercancel=board.onlostpointercapture=e=>{if(drag?.id===e.pointerId){mask=drag.before;anchor=drag.anchor;drag=null;drawBoard();}};
board.onkeydown=e=>{const ds={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(ds[e.key]){e.preventDefault();cursor=[Math.max(0,Math.min(p.width-1,cursor[0]+ds[e.key][0])),Math.max(0,Math.min(p.height-1,cursor[1]+ds[e.key][1]))];drawBoard();}else if(e.key===" "){e.preventDefault();visit(cursor,!mask.has(cursor[1]*p.width+cursor[0]));drawBoard();}};
function setMode(m){mode=m;$("mask-mode").setAttribute("aria-pressed",String(m==="mask"));$("anchor-mode").setAttribute("aria-pressed",String(m==="anchor"));}
$("mask-mode").onclick=()=>setMode("mask");$("anchor-mode").onclick=()=>setMode("anchor");$("clear-mask").onclick=()=>{mask.clear();drawBoard();};
$("add-part").onclick=()=>{const name=$("part-id").value.trim(),role=$("part-role").value.trim();if(commit(q=>L.cut(q,name,[...mask].sort((a,b)=>a-b),anchor,role))){mask.clear();putVariant([]);layerId=name;render();}};
$("layer").onchange=e=>{putVariant([]);layerId=e.target.value;const l=p.layers.find(l=>l.id===layerId);if(l)anchor=l.anchor.slice();render();};
$("set-anchor").onclick=()=>commit(q=>{q.layers.find(l=>l.id===layerId).anchor=anchor.slice();return q;});
function reorder(d){commit(q=>{const i=q.layers.findIndex(l=>l.id===layerId),j=i+d;if(j<0||j>=q.layers.length)return q;[q.layers[i],q.layers[j]]=[q.layers[j],q.layers[i]];return q;});}
$("layer-back").onclick=()=>reorder(-1);$("layer-front").onclick=()=>reorder(1);
$("set-under").onclick=()=>commit(q=>L.underlay(q,...cursor,Number($("under-color").value)));
$("motion-undo").onclick=()=>undoRedo(undo,redo);$("motion-redo").onclick=()=>undoRedo(redo,undo);
$("clip").onchange=e=>{clipId=e.target.value;fi=0;render();};
$("add-clip").onclick=()=>{const name=$("clip-id").value.trim();if(commit(q=>{if(!/^[a-z][a-z0-9_-]{0,39}$/.test(name)||["constructor","prototype","__proto__"].includes(name)||Object.hasOwn(q.clips,name))throw Error("動作名が不正または重複");q.clips[name]={loop:false,returnToBase:false,frames:[{ms:100,poses:{}}]};return q;})){clipId=name;fi=0;render();}};
$("clip-options").onclick=()=>commit(q=>{q.clips[clipId].loop=$("loop").checked;q.clips[clipId].returnToBase=$("return").checked;return q;});
$("add-frame").onclick=()=>{if(commit(q=>{q.clips[clipId].frames.splice(fi+1,0,copy(current()));return q;})){fi++;render();}};
$("delete-frame").onclick=()=>commit(q=>{q.clips[clipId].frames.splice(fi,1);return q;});
$("base-frame").onclick=()=>commit(q=>{q.clips[clipId].frames[fi]={ms:current().ms,poses:{}};return q;});
$("apply-duration").onclick=()=>commit(q=>{q.clips[clipId].frames[fi].ms=Number($("ms").value);return q;});
$("apply-pose").onclick=()=>commit(q=>{const f=q.clips[clipId].frames[fi];f.poses??={};f.poses[layerId]={dx:Number($("dx").value),dy:Number($("dy").value),visible:$("visible").checked,flipX:$("fx").checked,flipY:$("fy").checked,variant:$("variant").value};return q;});
function moveFrame(d){const j=fi+d;if(j<0||j>=p.clips[clipId].frames.length)return;if(commit(q=>{const fs=q.clips[clipId].frames;[fs[fi],fs[j]]=[fs[j],fs[fi]];return q;})){fi=j;render();}}
$("frame-left").onclick=()=>moveFrame(-1);$("frame-right").onclick=()=>moveFrame(1);
$("onion").onchange=drawOnion;
function selectedLayer(){return p.layers.find(l=>l.id===layerId);}
function putVariant(pixels){$("variant-data").value=JSON.stringify(pixels);}
const shapeBoard=$("shape-board");let shapeCursor=[0,0],shapeErase=false,shapeDrag=null;
function shapePixels(){return PuppetShape.parse($("variant-data").value,p.width,p.height,p.palette.length);}
function renderShape(){
 const l=selectedLayer(),w=p.width,h=p.height,z=Math.max(1,Math.min(20,Math.floor((shapeBoard.parentElement.clientWidth-12)/w),Math.floor(260/h)));
 shapeCursor=[Math.min(w-1,shapeCursor[0]),Math.min(h-1,shapeCursor[1])];shapeBoard.width=w*z;shapeBoard.height=h*z;shapeBoard.style.width=w*z+"px";
 const ctx=shapeBoard.getContext("2d"),color=$("shape-color").value;
 setOptions($("shape-color"),p.palette.slice(1).map((v,i)=>[String(i+1),i+1+": "+v]),color||"1");if(!$("shape-color").value)$("shape-color").value="1";
 $("shape-color").disabled=$("shape-erase").disabled=!l;
 let pixels;try{pixels=shapePixels();}catch(e){$("shape-info").textContent="形状下書き: "+e.message;return;}
 const map=new Map(pixels.map(q=>[q[1]*w+q[0],q[2]]));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,v=map.get(i);ctx.fillStyle=v?p.palette[v]:((x+y)%2?"#d9e1d9":"#f8faf6");ctx.fillRect(x*z,y*z,z,z);
  if(!v&&compiled.original[i]){ctx.fillStyle="#34493f26";ctx.fillRect(x*z,y*z,z,z);}
  if(z>=5){ctx.strokeStyle="#52685b33";ctx.lineWidth=1;ctx.strokeRect(x*z+.5,y*z+.5,z,z);}
 }
 ctx.strokeStyle="#235f89";ctx.lineWidth=2;ctx.strokeRect(shapeCursor[0]*z+1,shapeCursor[1]*z+1,Math.max(1,z-2),Math.max(1,z-2));
 $("shape-info").textContent=l?pixels.length+"画素 / "+shapeCursor.join(",")+" / 下書き（形状を保存で確定）":"部位を先に選択してください";
}
function shapeAt(e){const r=shapeBoard.getBoundingClientRect();return [Math.max(0,Math.min(p.width-1,Math.floor((e.clientX-r.left)*p.width/r.width))),Math.max(0,Math.min(p.height-1,Math.floor((e.clientY-r.top)*p.height/r.height)))];}
function shapeStroke(a,b){if(!selectedLayer())return;try{const v=shapeErase?0:Number($("shape-color").value);putVariant(PuppetShape.stroke(shapePixels(),p.width,p.height,p.palette.length,a,b,v));shapeCursor=b;renderShape();}catch(e){msg("形状下書き: "+e.message);}}
shapeBoard.onpointerdown=e=>{if(!selectedLayer()||shapeDrag||!e.isPrimary||e.button!==0)return;e.preventDefault();const pt=shapeAt(e);shapeDrag={id:e.pointerId,last:pt,before:$("variant-data").value};shapeBoard.setPointerCapture(e.pointerId);shapeStroke(pt,pt);};
shapeBoard.onpointermove=e=>{if(shapeDrag?.id!==e.pointerId)return;const pt=shapeAt(e);shapeStroke(shapeDrag.last,pt);shapeDrag.last=pt;};
shapeBoard.onpointerup=e=>{if(shapeDrag?.id===e.pointerId){shapeBoard.onpointermove(e);shapeDrag=null;}};
shapeBoard.onpointercancel=shapeBoard.onlostpointercapture=e=>{if(shapeDrag?.id===e.pointerId){$("variant-data").value=shapeDrag.before;shapeDrag=null;renderShape();}};
shapeBoard.onkeydown=e=>{const ds={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(ds[e.key]){e.preventDefault();shapeCursor=[Math.max(0,Math.min(p.width-1,shapeCursor[0]+ds[e.key][0])),Math.max(0,Math.min(p.height-1,shapeCursor[1]+ds[e.key][1]))];renderShape();}else if(e.key===" "){e.preventDefault();shapeStroke(shapeCursor,shapeCursor);}};
$("shape-erase").onclick=()=>{shapeErase=!shapeErase;$("shape-erase").setAttribute("aria-pressed",String(shapeErase));};
$("variant-data").oninput=renderShape;
window.addEventListener("resize",renderShape);
$("copy-variant").onclick=()=>{putVariant(selectedLayer().pixels);renderShape();};
$("load-variant").onclick=()=>{const l=selectedLayer(),v=$("variant").value;putVariant(v==="base"?l.pixels:l.variants[v]);if(v!=="base")$("variant-id").value=v;renderShape();};
function editVariant(erase){try{const pixels=JSON.parse($("variant-data").value||"[]");if(!Array.isArray(pixels))throw Error("画素配列が必要");const [x,y]=cursor,v=Number($("under-color").value),next=pixels.filter(q=>!(Array.isArray(q)&&q[0]===x&&q[1]===y));if(!erase&&v)next.push([x,y,v]);putVariant(next);renderShape();msg("形状の下書きを更新しました。保存で検証します。");}catch(e){msg("操作拒否: "+e.message);}}
$("variant-pixel").onclick=()=>editVariant(false);$("variant-erase").onclick=()=>editVariant(true);
$("save-variant").onclick=()=>{const name=$("variant-id").value.trim();if(commit(q=>L.setVariant(q,layerId,name,JSON.parse($("variant-data").value))))$("variant").value=name;};
$("add-template").onclick=()=>{const name=$("clip-id").value.trim();if(commit(q=>L.template(q,layerId,$("template").value,name))){clipId=name;fi=0;render();}};
$("clear-patch").onclick=()=>commit(q=>{delete q.clips[clipId].frames[fi].patch;return q;});
$("play-motion").onclick=()=>{stop();player=Puppet.create(L.compile(p));player.mount(pv,{scale:Math.max(1,Math.min(12,Math.floor(240/Math.max(p.width,p.height))))}).play(clipId);};
$("pause-motion").onclick=preview;window.addEventListener("resize",drawBoard);
async function open(get){const n=++seq;try{const q=await get();const v=q.version===2?await L.seal(q):L.migrate(q);if(n===seq)replace(v);}catch(e){if(n===seq)msg("読み込み拒否: "+e.message);}}
$("sample").onclick=()=>open(()=>example);$("c08").onclick=()=>open(async()=>{const r=await fetch("../examples/c08.json");if(!r.ok)throw Error("C08取得失敗");return r.json();});
$("asset-file").onchange=()=>{const f=$("asset-file").files[0];$("asset-file").value="";if(f)open(async()=>{if(/\.json$/i.test(f.name)){if(f.size>4*1024*1024)throw Error("JSONサイズ超過");return JSON.parse(await f.text());}return PuppetPNG.importPNG(f);});};
function download(blob,name){const a=document.createElement("a"),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function saveJSON(q,name){const s=JSON.stringify(q);if(s.length>4*1024*1024)throw Error("JSONサイズ超過");download(new Blob([s],{type:"application/json"}),name);}
$("checkpoint-save").onclick=async()=>{try{const q=await L.seal(p);PuppetCheckpoint.store(localStorage,"motion",q);msg("動作素材を端末に保存しました");}catch(e){msg("端末保存失敗: "+e.message);}};
$("checkpoint-load").onclick=async()=>{const n=++seq;try{const q=PuppetCheckpoint.read(localStorage,"motion");if(!q)throw Error("保存された動作素材がありません");const v=await L.seal(q);if(n!==seq)return;replace(v);msg("端末の動作素材を復元しました");}catch(e){if(n===seq)msg("復元失敗: "+e.message);}};
$("checkpoint-clear").onclick=()=>{try{PuppetCheckpoint.clear(localStorage,"motion");msg("端末の動作素材保存を消去しました");}catch(e){msg("消去失敗: "+e.message);}};
$("save-v2").onclick=async()=>{try{const q=await L.seal(p);saveJSON(q,q.id+".v2.puppet.json");msg("編集用素材を保存しました");}catch(e){msg(e.message);}};
$("save-v1").onclick=()=>{try{saveJSON(L.compile(p),p.id+".v1.puppet.json");msg("組込用素材を保存しました");}catch(e){msg(e.message);}};
$("save-atlas").onclick=()=>{try{const a=E.atlas(compiled),c=document.createElement("canvas");c.width=a.width;c.height=a.height;const x=c.getContext("2d"),img=x.createImageData(a.width,a.height);a.pixels.forEach((v,i)=>{for(let k=0;k<4;k++)img.data[i*4+k]=parseInt(p.palette[v].slice(1+k*2,3+k*2),16);});x.putImageData(img,0,0);c.toBlob(b=>{if(!b){msg("PNG出力失敗");return;}download(b,"sprites.png");saveJSON(a.metadata,"sprites.json");},"image/png");}catch(e){msg(e.message);}};
render();
if(location.hash==="#draft"){
 try{const raw=sessionStorage.getItem("pixel-puppet:draft-transfer");if(!raw)throw Error("転送素材がありません");const q=L.migrate(JSON.parse(raw),"draft");replace(q);sessionStorage.removeItem("pixel-puppet:draft-transfer");history.replaceState(null,"",location.pathname+location.search);msg("描画した原画を転送しました。");}catch(e){msg("転送失敗: "+e.message);}
}
