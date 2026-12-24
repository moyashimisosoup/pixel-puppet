"use strict";
const $=id=>document.getElementById(id),E=PixelPuppet,L=PuppetLayers,T=PuppetMessages.text;
const example={version:1,width:8,height:8,palette:["#00000000","#34493fff","#b0c6acff","#c97868ff"],rows:["00000000","01000100","01111100","01212100","01111100","00111000","00111000","00000000"],parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}};
const copy=p=>JSON.parse(JSON.stringify(p));
let p=L.migrate(example,"practice"),compiled=E.compile(L.compile(p)),undo=[],redo=[],mask=new Set(),anchor=[1,1],cursor=[0,0],mode="mask",layerId="",clipId="idle",fi=0,player=null,drag=null,seq=0,resume=null;
const board=$("mask-board"),ctx=board.getContext("2d"),pv=$("pose-preview");
const S=PuppetSelection,Shell=PuppetShell;let view=null,tab="motion",partStarted=false,grab=null,cardCache=null,exportScale=16;
let weldView=null,recipeSizeChosen=false;
let recipeView=null,recipePlayer=null,recipeIndex=0;
let requestGuide=null,requestLink=null,requestReturning=false,requestReturned=false;
const proposals=PuppetProposal.create();let proposalSerial=0,proposalView=null,proposalIndex=0,proposalPlayer=null;
function msg(s){$("motion-status").textContent=s;}
function stop(){player?.destroy();player=null;}
function resetSelection(){clearShape();mask.clear();anchor=[0,0];cursor=[0,0];layerId="";clipId=Object.keys(p.clips)[0];fi=0;}
function validate(q){return E.compile(L.compile(q));}
function install(q,c){stop();closeWeld();invalidateProposal();invalidateRecipe();p=q;compiled=c;}
// Changes with the same group within a second are one history entry, such as typing a number.
let lastEdit=null;
function commit(fn,group,regenerated){try{seq++;const before=p,q=fn(copy(p));for(const [name,cl] of Object.entries(q.clips)){const old=before.clips[name];if(!regenerated&&old?.generation&&cl.generation&&JSON.stringify(old.frames)!==JSON.stringify(cl.frames))cl.generation.edited=true;}const c=validate(q);if(!(group&&lastEdit?.group===group&&lastEdit.asset===before&&Date.now()-lastEdit.at<1000)){undo.push(before);if(undo.length>64)undo.shift();}redo=[];install(q,c);lastEdit={group,asset:q,at:Date.now()};msg("検証成功：原画一致");render();return true;}catch(e){msg("操作拒否: "+T(e));return false;}}
function undoRedo(from,to){if(!from.length||!allowShapeExit())return;seq++;const q=from.pop();to.push(p);install(q,validate(q));mask.clear();clearShape();render();msg("履歴を復元");}
// keep=false: built-in samples are saved only after the first edit.
function replace(q,keep=true){if(!allowShapeExit())return false;const c=validate(q);resume?.flush();undo.push(p);if(undo.length>64)undo.shift();redo=[];install(q,c);recipeSizeChosen=false;resetSelection();render();resume?.detach(keep);resume?.close();msg("素材を読み込みました");return true;}
function setOptions(el,items,value){el.replaceChildren();for(const [v,t] of items){const o=document.createElement("option");o.value=v;o.textContent=t;el.append(o);}el.value=value;}
function drawPixels(canvas,pixels,zoom){const c=canvas.getContext("2d"),w=p.width,h=p.height;canvas.width=w;canvas.height=h;canvas.style.width=w*zoom+"px";const img=c.createImageData(w,h);
 pixels.forEach((v,i)=>{for(let k=0;k<4;k++)img.data[i*4+k]=parseInt(p.palette[v].slice(1+k*2,3+k*2),16);});c.putImageData(img,0,0);}
function drawBoard(){
 const w=p.width,h=p.height,z=view.zoom();view.sync();
 board.width=w*z;board.height=h*z;board.style.width=w*z+"px";
 const owned=new Set(p.layers.flatMap(l=>l.pixels.map(([x,y])=>y*w+x))),sel=new Set(p.layers.find(l=>l.id===layerId)?.pixels.map(([x,y])=>y*w+x)||[]);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,v=compiled.original[i];ctx.fillStyle=v?p.palette[v]:((x+y)%2?"#d9e1d9":"#f8faf6");ctx.fillRect(x*z,y*z,z,z);if(owned.has(i)){ctx.fillStyle=sel.has(i)?"#e3ad4766":"#397f9866";ctx.fillRect(x*z,y*z,z,z);}if(mask.has(i)){ctx.fillStyle="#44c8a999";ctx.fillRect(x*z,y*z,z,z);}if(z>=5){ctx.strokeStyle="#52685b33";ctx.lineWidth=1;ctx.strokeRect(x*z+.5,y*z+.5,z,z);}}
 for(const [point,col] of [[anchor,"#d04b40"],[cursor,"#235f89"]]){ctx.strokeStyle=col;ctx.lineWidth=2;ctx.strokeRect(point[0]*z+1,point[1]*z+1,Math.max(1,z-2),Math.max(1,z-2));}
 $("part-form").hidden=!partStarted&&!mask.size;$("start-part").hidden=!$("part-form").hidden;
 $("mask-info").textContent=mask.size+"画素選択 / 接合点 "+anchor.join(",")+" / 座標 "+cursor.join(",")+"（緑: 選択、黄: 現在の部位）";
}
const layerName=id=>p.layers.find(l=>l.id===id)?.label||id,clipName=id=>Object.hasOwn(p.clips,id)?p.clips[id].label||id:id+"（削除済み）";
function current(){return p.clips[clipId].frames[fi];}
function drawGaps(canvas,pixels,show=true){
 const w=p.width,h=p.height,found=PuppetWeld.gaps(compiled.original,pixels,w,h);canvas.width=w;canvas.height=h;
 if(show){const c=canvas.getContext("2d");c.fillStyle="#e0218aff";for(const i of found)c.fillRect(i%w,Math.floor(i/w),1,1);}
 return found.length;
}
const poseZoom=()=>{const e=$("pose-stage").parentElement;return Math.max(1,Math.min(32,Math.floor((e.clientWidth-24)/p.width),Math.floor((e.clientHeight-24)/p.height)));};
// The parts tab shows the board to select on. The other tabs, and playing, show the motion.
function showStage(){const playing=player?.snapshot().state==="playing",board=tab==="parts"&&!playing;$("mask-viewport").hidden=$("mask-tools").hidden=!board;$("pose-stage").hidden=board;const from=$(playing?"play-motion":"pause-motion"),to=$(playing?"pause-motion":"play-motion"),focused=document.activeElement===from;to.hidden=false;if(focused)to.focus({preventScroll:true});from.hidden=true;}
function posed(l,t={}){return (t.variant&&t.variant!=="base"?l.variants[t.variant]:l.pixels).map(([x,y])=>[(t.flipX?2*l.anchor[0]-x:x)+(t.dx??0),(t.flipY?2*l.anchor[1]-y:y)+(t.dy??0)]);}
function outlinePart(t=current().poses?.[layerId]){
 const c=$("part-overlay"),l=p.layers.find(l=>l.id===layerId),z=poseZoom();c.width=p.width*z;c.height=p.height*z;
 if(!l||tab!=="motion"||t?.visible===false)return;
 const g=c.getContext("2d");g.beginPath();for(const [x,y,X,Y] of S.edges(p.width,p.height,new Set(posed(l,t).map(([x,y])=>y*p.width+x)))){g.moveTo(x*z,y*z);g.lineTo(X*z,Y*z);}
 g.lineWidth=4;g.strokeStyle="#ffffffcc";g.stroke();g.lineWidth=2;g.setLineDash([6,4]);g.strokeStyle="#d9791a";g.stroke();
}
function preview(){stop();showStage();drawPixels(pv,compiled.clips[clipId].frames[fi].pixels,poseZoom());outlinePart();$("motion-info").textContent=clipName(clipId)+" / "+(fi+1)+"コマ / "+current().ms+"ms";drawOnion();
 const n=drawGaps($("gap-overlay"),compiled.clips[clipId].frames[fi].pixels,$("show-gaps").checked);
 $("gap-info").textContent=n?"このコマのすき間: "+n+"画素"+($("show-gaps").checked?"（ピンクの印）":""):p.layers.length?"このコマにすき間はありません。":"";
}
function drawOnion(){
 const canvas=$("onion-preview"),show=$("onion").checked;canvas.hidden=!show;if(!show){$("onion-info").textContent="";return;}
 const frames=compiled.clips[clipId].frames,w=p.width,h=p.height,cur=frames[fi].pixels,prev=frames[fi-1]?.pixels,next=frames[fi+1]?.pixels,z=Math.max(1,Math.min(12,Math.floor(240/Math.max(w,h))));
 canvas.width=w;canvas.height=h;canvas.style.width=w*z+"px";const ctx=canvas.getContext("2d"),img=ctx.createImageData(w,h);
 let a=0,b=0;
 for(let i=0;i<cur.length;i++){const x=!!prev&&prev[i]!==cur[i],y=!!next&&next[i]!==cur[i];if(x)a++;if(y)b++;let rgba=x&&y?[161,93,190,255]:x?[66,160,219,255]:y?[226,137,52,255]:cur[i]?[...Array.from({length:3},(_,j)=>parseInt(p.palette[cur[i]].slice(1+j*2,3+j*2),16)),100]:[0,0,0,0];img.data.set(rgba,i*4);}
 ctx.putImageData(img,0,0);$("onion-info").textContent="青: 前との差 "+a+" / 橙: 次との差 "+b+" / 紫: 両方";
}
const fitThumb=(canvas,pixels,side)=>{const m=Math.max(p.width,p.height);drawPixels(canvas,pixels,m>side?side/m:Math.floor(side/m));};
function renderTimeline(){
 const frames=compiled.clips[clipId].frames,start=frames.slice(0,fi).reduce((sum,f)=>sum+f.ms,0),total=frames.reduce((sum,f)=>sum+f.ms,0);
 $("timeline-summary").textContent=frames.length+"コマ / 合計 "+total+"ms / 選択 "+(fi+1)+"コマ目 ("+start+"–"+(start+frames[fi].ms)+"ms)";
 Shell.film($("frames"),frames,fi,fitThumb,i=>{fi=i;render();});
}
// Names and roles a beginner can choose from. The role lets the ready-made motions find the part.
const PARTS=[["からだ","body"],["かお","head"],["目","eyes"],["耳","ear"],["しっぽ","tail"],["足","foot"],["そのほか",""]];
$("part-kind").append(new Option("選んでください",""),...PARTS.map(([name],i)=>new Option(name,String(i))));
$("part-kind").onchange=()=>{const v=PARTS[$("part-kind").value];if(!v)return;$("part-id").value=v[1]?v[0]:"";$("part-role").value=v[1];if(!v[1])$("part-id").focus();};
$("start-part").onclick=()=>{if(!allowShapeExit())return;closeWeld();partStarted=true;setMode("mask");$("mask-kind").value="lasso";$("mask-op").value="add";drawBoard();msg("絵の上で、動かしたい所を囲んでください。");};
function renderParts(){
 $("part-list").replaceChildren(...p.layers.slice().reverse().map(l=>{const b=document.createElement("button"),note=document.createElement("small");b.type="button";b.dataset.chip=l.id;b.textContent=layerName(l.id);note.textContent=PARTS.find(v=>v[1]&&v[1]===l.role)?.[0]??l.role??"";if(note.textContent&&note.textContent!==b.textContent)b.append(note);b.setAttribute("aria-pressed",String(l.id===layerId));b.onclick=()=>selectLayer(l.id);return b;}));
 $("part-title").textContent=$("grab-title").textContent="選んだ部位"+(layerId?"："+layerName(layerId):"");
 $("grab-info").textContent=p.layers.length?"絵の上でつかんで動かせます。動くのは、選んだコマだけです。":"部位がまだありません。「部位」で、動かしたい所を囲んでください。";
}
// Ready-made motions. The last two need drawn shapes, so simple moves of the selected part replace them without shapes.
const RECIPES={breath:"呼吸",surprise:"驚く",walk:"歩く",poke:"つつく"},ROLE_NAMES={body:"からだ",head:"かお",tail:"しっぽ",foot:"足",feet:"足"};
function autoBindings(kind){
 const used=new Set(),out={},missing=[];let shape=false;
 for(const slot of L.recipeSpec(kind)){
  const same=p.layers.filter(l=>slot.roles.includes(l.role)&&!used.has(l.id)),l=same.find(l=>!slot.variant||Object.hasOwn(l.variants||{},slot.variant));
  if(l){out[slot.slot]=l.id;used.add(l.id);}else{if(slot.variant)shape=true;missing.push(ROLE_NAMES[slot.roles[0]]??slot.roles[0]);}
 }
 return {bindings:out,missing:[...new Set(missing)],shape};
}
function autoSize(id){const ys=p.layers.find(l=>l.id===id)?.pixels.map(q=>q[1])??[0];return Math.max(1,Math.min(4,Math.round((Math.max(...ys)-Math.min(...ys)+1)*.03)));}
function makeCard(kind){
 if(kind.startsWith("part:"))return {kind,name:kind==="part:bob"?"上下に動く":"左右に動く",missing:layerId?[]:["部位"],make:(q,name)=>L.template(q,layerId,kind.slice(5),name)};
 const {bindings,missing,shape}=autoBindings(kind);
 if(shape)return makeCard(kind==="walk"?"part:bob":"part:sway");
 return {kind,name:RECIPES[kind],missing,make:(q,name)=>PuppetRig.recipe(q,kind,bindings,name,false,{size:autoSize(Object.values(bindings)[0]),tempo:100})};
}
function madeBy(g,kind){return !!g&&(kind.startsWith("part:")?g.method==="template"&&g.params.kind===kind.slice(5)&&g.params.layer===layerId:g.method==="recipe"&&g.params.kind===kind);}
function renderCards(){
 const key=JSON.stringify([layerId,p.palette,p.baseRows,p.layers]);
 if(cardCache?.key!==key){
  const small={...p,clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,poses:{}}]}}};
  cardCache={key,cards:Object.keys(RECIPES).map(makeCard).map(c=>{
   let pixels=compiled.original;
   if(!c.missing.length)try{const frames=E.compile(L.compile(c.make(small,"card"))).clips.card.frames,far=f=>f.pixels.reduce((n,v,i)=>n+(v!==compiled.original[i]),0);pixels=frames.reduce((a,b)=>far(b)>far(a)?b:a).pixels;}catch{c.blocked=true;}
   return {...c,pixels};
  })};
 }
 const host=$("motion-cards"),focused=document.activeElement?.dataset?.card,g=p.clips[clipId].generation;
 host.replaceChildren(...cardCache.cards.map(c=>{
  const b=document.createElement("button"),canvas=document.createElement("canvas"),text=document.createElement("span");b.type="button";b.dataset.card=c.kind;fitThumb(canvas,c.pixels,56);text.textContent=c.name;b.append(canvas,text);
  if(c.missing.length||c.blocked){const note=document.createElement("small");note.textContent=c.blocked?"絵の端に当たります":c.missing.join("と")+"が必要です";b.dataset.missing="true";b.append(note);}
  b.setAttribute("aria-pressed",String(madeBy(g,c.kind)));b.onclick=()=>chooseCard(c);return b;
 }));
 if(focused)host.querySelector('[data-card="'+focused+'"]')?.focus({preventScroll:true});
}
function chooseCard(c){
 if(!allowShapeExit()||!workspaceIdle())return;
 if(c.missing.length){setTab("parts");msg("「"+c.name+"」には、"+c.missing.join("と")+"の部位が必要です。囲んで追加し、「どの部位ですか」で選んでください。");return;}
 if(c.blocked){msg("「"+c.name+"」は、動くと絵の外に出ます。絵のまわりに余白を足してください。");return;}
 const old=Object.keys(p.clips).find(k=>madeBy(p.clips[k].generation,c.kind));
 if(old){clipId=old;fi=0;render();}
 else{
  const base=c.kind.replace("part:","");let name=base;for(let i=2;Object.hasOwn(p.clips,name);i++)name=base+"-"+i;
  if(!commit(q=>L.renameClip(c.make(q,name),name,c.name)))return;
  clipId=name;fi=0;render();
 }
 $("play-motion").click();msg("「"+c.name+"」を"+(old?"再生しています。":"追加しました。"));
}
function renderTune(){
 const g=p.clips[clipId].generation,recipe=g?.method==="recipe"&&!g.edited,sized=recipe&&["breath","surprise","walk"].includes(g.params.kind);
 $("tune-title").textContent=clipName(clipId)+"の調整";$("tune").hidden=!recipe;$("tune-size").disabled=!sized;
 if(recipe){const size=g.params.size??1,tempo=g.params.tempo??100;$("tune-size").value=String(size);$("tune-tempo").value=String(tempo);$("tune-size-value").textContent=size+"px";$("tune-tempo-value").textContent=tempo+"%";}
 $("tune-info").textContent=recipe?"":g?.method==="recipe"?"手で直した動作です。直した内容を残すため、大きさとテンポは変えられません。":"「動きを選ぶ」の呼吸や驚くを使うと、大きさとテンポを変えられます。";
}
function tune(){
 if(!allowShapeExit()||!workspaceIdle())return;
 const playing=player?.snapshot().state==="playing",size=Number($("tune-size").value),tempo=Number($("tune-tempo").value);
 commit(q=>{
  const old=q.clips[clipId],g=old.generation,scratch={...q,clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,poses:{}}]}}};
  const made=PuppetRig.recipe(scratch,g.params.kind,g.params.bindings,"tuned",g.space==="baked",{size,tempo}).clips.tuned;
  q.clips[clipId]={...made,loop:old.loop,returnToBase:old.returnToBase,...(old.label?{label:old.label}:{})};return q;
 },"tune/"+clipId,true);
 render();if(playing)$("play-motion").click();
}
$("tune-size").oninput=$("tune-tempo").oninput=tune;
function render(){
 cursor=[Math.min(cursor[0],p.width-1),Math.min(cursor[1],p.height-1)];anchor=[Math.min(anchor[0],p.width-1),Math.min(anchor[1],p.height-1)];
 mask=new Set([...mask].filter(i=>i<p.width*p.height&&compiled.original[i]));
 if(!p.layers.some(l=>l.id===layerId))layerId=p.layers[0]?.id||"";
 if(!Object.hasOwn(p.clips,clipId))clipId=Object.keys(p.clips)[0];fi=Math.min(fi,p.clips[clipId].frames.length-1);
 setOptions($("layer"),p.layers.length?p.layers.map(l=>[l.id,layerName(l.id)]):[["","部位なし"]],layerId);
 const l=p.layers.find(l=>l.id===layerId);
 $("layer-info").textContent=l?l.pixels.length+"画素 / 接合点 "+l.anchor.join(",")+" / 役割 "+(l.role||"未設定")+(l.label?" / ID "+l.id:""):"部位を選択してください";
 setOptions($("pose-layer"),p.layers.length?p.layers.map(l=>[l.id,layerName(l.id)+(l.role?" ("+l.role+")":"")]):[["","部位なし"]],layerId);
 $("edit-role").value=l?.role||"";$("edit-role").disabled=!l;$("apply-role").disabled=!l;
 for(const k of ["layer-label","rename-layer","remove-layer","weld-open"])$(k).disabled=!l;$("layer-label").value=l?layerName(l.id):"";$("clip-label").value=clipName(clipId);$("remove-clip").disabled=Object.keys(p.clips).length===1;
 $("motion-overview").textContent=p.id+" / "+p.width+"×"+p.height+" px / 部位 "+p.layers.length+" / 動作 "+Object.keys(p.clips).length;
 const g=p.clips[clipId].generation,space=L.poseSpace(p.clips[clipId]);
 $("motion-clip-origin").textContent=(space==="baked"?"連動済み":space==="local"?"連動前":"生成経緯不明")+(g?" / "+g.method+(g.sources.length?" / 元: "+g.sources.map(clipName).join(", "):""):"")+(p.clips[clipId].label?" / 組込用のID "+clipId:"");
 setOptions($("under-color"),p.palette.map((c,i)=>[String(i),i?i+": "+c:"透明"]),"0");
 setOptions($("clip"),Object.keys(p.clips).map(k=>[k,clipName(k)]),clipId);
 const clipChoices=Object.keys(p.clips).map(k=>[k,clipName(k)]);
 for(const id of ["combine-a","combine-b"]){const el=$(id),old=el.value;setOptions(el,clipChoices,Object.hasOwn(p.clips,old)?old:clipId);}
 $("loop").checked=p.clips[clipId].loop;$("return").checked=p.clips[clipId].returnToBase;
 renderTimeline();
 const f=current(),t=f.poses?.[layerId]||{};showNumber("ms",f.ms);showNumber("dx",t.dx??0);showNumber("dy",t.dy??0);$("visible").checked=t.visible??true;$("fx").checked=t.flipX??false;$("fy").checked=t.flipY??false;const shapes=[["base","基本形"],...Object.keys(l?.variants||{}).map(k=>[k,k])],source=$("shape-source").value;setOptions($("variant"),shapes,t.variant??"base");setOptions($("shape-source"),shapes,shapes.some(x=>x[0]===source)?source:"base");
 for(const k of ["layer-back","layer-front","set-anchor","dx","dy","visible","fx","fy","variant"])$(k).disabled=!l;
 $("motion-undo").disabled=!undo.length;$("motion-redo").disabled=!redo.length;
 $("delete-frame").disabled=p.clips[clipId].frames.length===1;$("frame-left").disabled=fi===0;$("frame-right").disabled=fi===p.clips[clipId].frames.length-1;for(const k of ["copy-variant","load-variant","save-variant","variant-pixel","variant-erase"])$(k).disabled=!l;$("clear-patch").disabled=!f.patch?.length;
 renderParts();renderCards();renderTune();renderExport();renderRig();renderTween();renderRecipe();drawBoard();preview();renderShape();renderRequestGuide();
 resume?.notify();
}
function at(e){const r=board.getBoundingClientRect();return [Math.max(0,Math.min(p.width-1,Math.floor((e.clientX-r.left)*p.width/r.width))),Math.max(0,Math.min(p.height-1,Math.floor((e.clientY-r.top)*p.height/r.height)))];}
// Only drawn pixels that no part owns can be selected.
function selectable(){const owned=new Set(p.layers.flatMap(l=>l.pixels.map(([x,y])=>y*p.width+x)));return i=>!!compiled.original[i]&&!owned.has(i);}
function visit(pt,add){cursor=pt;if(mode==="anchor"){anchor=pt.slice();return;}const i=pt[1]*p.width+pt[0];if(!add)mask.delete(i);else if((drag?.allowed??selectable())(i))mask.add(i);}
function maskTo(pt){
 if(mode==="anchor"||drag.kind==="brush"){const last=drag.last,steps=Math.max(Math.abs(pt[0]-last[0]),Math.abs(pt[1]-last[1]),1);for(let k=0;k<=steps;k++)visit([Math.round(last[0]+(pt[0]-last[0])*k/steps),Math.round(last[1]+(pt[1]-last[1])*k/steps)],drag.add);}
 else{cursor=pt;drag.points.push(pt);const w=p.width,cells=drag.kind==="rect"?S.rect(w,drag.start,pt):drag.kind==="lasso"?S.lasso(w,drag.points):S.flood(compiled.original,w,pt);mask=S.combine(drag.before,[...cells].filter(drag.allowed),drag.add?"add":"subtract");}
 drag.last=pt;drawBoard();
}
function cancelMask(){if(!drag)return;mask=drag.before;anchor=drag.anchor;drag=null;drawBoard();}
board.onpointerdown=e=>{
 if(drag||e.button!==0||!e.isPrimary)return;e.preventDefault();const pt=at(e),kind=$("mask-kind").value,adding=($("mask-op").value==="add")!==e.altKey;board.focus({preventScroll:true});
 // Tracing from a selected pixel removes, so one tool can add and correct.
 drag={id:e.pointerId,kind,add:adding&&!(kind==="brush"&&mask.has(pt[1]*p.width+pt[0])),before:new Set(mask),anchor:anchor.slice(),start:pt,last:pt,points:[],allowed:selectable()};
 board.setPointerCapture(e.pointerId);maskTo(pt);
};
board.onpointermove=e=>{if(drag?.id===e.pointerId)maskTo(at(e));};
board.onpointerup=e=>{if(drag?.id===e.pointerId){board.onpointermove(e);drag=null;}};
board.onpointercancel=board.onlostpointercapture=e=>{if(drag?.id===e.pointerId)cancelMask();};
board.onkeydown=e=>{const ds={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(ds[e.key]){e.preventDefault();cursor=[Math.max(0,Math.min(p.width-1,cursor[0]+ds[e.key][0])),Math.max(0,Math.min(p.height-1,cursor[1]+ds[e.key][1]))];drawBoard();}};
function togglePlay(){if(player?.snapshot().state==="playing")preview();else $("play-motion").click();}
view=PuppetViewport.mount({host:$("mask-viewport"),canvas:board,bar:$("mask-zoom"),size:()=>[p.width,p.height],box:()=>[$("mask-viewport").clientWidth-12,$("mask-viewport").clientHeight-12],redraw:drawBoard,onGesture:cancelMask,onSpace:focused=>{if(!focused)togglePlay();else if(!drag){visit(cursor,!mask.has(cursor[1]*p.width+cursor[0]));drawBoard();}}});
function setMode(m){mode=m;$("mask-mode").setAttribute("aria-pressed",String(m==="mask"));$("anchor-mode").setAttribute("aria-pressed",String(m==="anchor"));}
$("mask-mode").onclick=()=>setMode("mask");$("anchor-mode").onclick=()=>setMode("anchor");$("clear-mask").onclick=()=>{mask.clear();partStarted=false;drawBoard();};$("mask-invert").onclick=()=>{if(drag)return;mask=S.invert(p.width*p.height,mask,selectable());drawBoard();};
// Without a chosen point, a part turns around the middle of its selection.
function maskMiddle(){const xs=[...mask].map(i=>i%p.width),ys=[...mask].map(i=>Math.floor(i/p.width)),mid=a=>a.length?Math.floor((Math.min(...a)+Math.max(...a))/2):0;return [mid(xs),mid(ys)];}
$("add-part").onclick=()=>{if(!allowShapeExit())return;let made;const role=$("part-role").value.trim();if(commit(q=>{made=L.newName(q,"layer",$("part-id").value);return L.renameLayer(L.cut(q,made.id,[...mask].sort((a,b)=>a-b),anchor[0]||anchor[1]?anchor:maskMiddle(),role),made.id,made.label);})){mask.clear();partStarted=false;$("part-kind").value="";$("part-id").value="";$("part-role").value="";clearShape();layerId=made.id;render();openWeld(false);}};
// Shows the selected part moved away from its neighbors, without and with the underlay. Nothing changes until accepted.
function closeWeld(){weldView=null;$("weld-panel").hidden=true;}
function openWeld(asked){
 if(!layerId)return;
 $("weld-radius").value=String(Math.max(1,Math.min(4,Math.round(Math.min(p.width,p.height)/24))));
 weldView={layer:layerId};
 if(!renderWeld()){closeWeld();if(asked)msg("この部位に追加できる下地はありません。");}
}
function renderWeld(){
 const {layer}=weldView,radius=Number($("weld-radius").value),{asset,cells}=PuppetWeld.plan(p,{radius,layerIds:[layer]});if(!cells.length)return false;
 const moved=(a,dx,dy)=>{try{return E.compile(L.compile({...a,clips:{moved:{loop:false,returnToBase:false,frames:[{ms:100,poses:{[layer]:{dx,dy}}}]}}})).clips.moved.frames[0].pixels;}catch{return null;}};
 const count=pixels=>PuppetWeld.gaps(compiled.original,pixels,p.width,p.height).length;
 // The direction that opens the widest gap shows the difference best.
 const tries=[[0,-radius],[radius,0],[-radius,0],[0,radius]].map(d=>({d,pixels:moved(p,...d)})).filter(t=>t.pixels).sort((a,b)=>count(b.pixels)-count(a.pixels));
 const before=tries[0]?.pixels??compiled.original,after=(tries[0]&&moved(asset,...tries[0].d))??compiled.original,zoom=Math.max(1,Math.min(10,Math.floor(180/Math.max(p.width,p.height))));
 drawPixels($("weld-before"),before,zoom);drawPixels($("weld-after"),after,zoom);
 $("weld-before-info").textContent="下地なし: すき間 "+count(before)+"画素";$("weld-after-info").textContent="下地あり: すき間 "+count(after)+"画素";
 for(const id of ["weld-before","weld-after"])$(id).setAttribute("aria-label",layerName(layer)+"を動かした見本。"+$(id+"-info").textContent);
 weldView.asset=asset;weldView.count=cells.length;$("weld-panel").hidden=false;$("weld-accept").disabled=false;return true;
}
$("weld-radius").onchange=()=>{if(weldView&&!renderWeld())$("weld-accept").disabled=true;};
$("weld-open").onclick=()=>{if(allowShapeExit()&&workspaceIdle())openWeld(true);};
$("weld-skip").onclick=()=>{closeWeld();msg("下地は付けていません。");};
$("weld-accept").onclick=()=>{if(!weldView||!allowShapeExit())return;const {asset,count}=weldView;if(commit(()=>asset))msg("下地を"+count+"画素付けました。静止した姿は変わりません。");};
function selectLayer(name){if(!allowShapeExit()||!workspaceIdle())return false;clearShape();closeWeld();layerId=name;const l=p.layers.find(l=>l.id===layerId);if(l)anchor=l.anchor.slice();render();return true;}
$("layer").onchange=$("pose-layer").onchange=e=>{if(!selectLayer(e.target.value))e.target.value=layerId;};
$("apply-role").onclick=()=>{if(!allowShapeExit()||!workspaceIdle())return;const role=$("edit-role").value.trim();if(commit(q=>L.setRole(q,layerId,role)))msg("役割を更新しました（原画・動作は変更なし）。");};
$("rename-layer").onclick=()=>{if(commit(q=>L.renameLayer(q,layerId,$("layer-label").value)))msg("部位の名前を変更しました。");};
$("remove-layer").onclick=()=>{
 if(!layerId||!allowShapeExit()||!workspaceIdle())return;
 const name=layerName(layerId),use=L.layerUse(p,layerId);
 if((use.clips.length||use.links)&&!confirm("「"+name+"」を削除しますか？ 画素は原画の下地に戻ります。"+(use.clips.length?"\n動きがなくなる動作: "+use.clips.map(c=>clipName(c.name)+"（"+c.frames+"コマ）").join("、"):"")+(use.links?"\n解除する親子設定: "+use.links+"件":"")+"\n「戻す」で元に戻せます。"))return;
 if(commit(q=>L.removeLayer(q,layerId))){clearShape();render();msg("「"+name+"」を削除しました。「戻す」で元に戻せます。");}
};
$("rename-clip").onclick=()=>{if(commit(q=>L.renameClip(q,clipId,$("clip-label").value)))msg("動作の名前を変更しました。");};
$("remove-clip").onclick=()=>{const name=clipName(clipId);if(commit(q=>L.removeClip(q,clipId))){fi=0;render();msg("動作「"+name+"」を削除しました。「戻す」で元に戻せます。");}};
$("set-anchor").onclick=()=>commit(q=>{q.layers.find(l=>l.id===layerId).anchor=anchor.slice();return q;});
function reorder(d){commit(q=>{const i=q.layers.findIndex(l=>l.id===layerId),j=i+d;if(j<0||j>=q.layers.length)return q;[q.layers[i],q.layers[j]]=[q.layers[j],q.layers[i]];return q;});}
$("layer-back").onclick=()=>reorder(-1);$("layer-front").onclick=()=>reorder(1);
$("set-under").onclick=()=>commit(q=>L.underlay(q,...cursor,Number($("under-color").value)));
$("motion-undo").onclick=()=>undoRedo(undo,redo);$("motion-redo").onclick=()=>undoRedo(redo,undo);
$("clip").onchange=e=>{clipId=e.target.value;fi=0;render();};
// Creates a motion under the name in the "new motion" field and selects it.
function createClip(make,frame=0){let made;if(!commit(q=>{made=L.newName(q,"clip",$("clip-id").value);return L.renameClip(make(q,made.id),made.id,made.label);}))return false;clipId=made.id;fi=frame;render();return true;}
$("add-clip").onclick=()=>createClip((q,name)=>{q.clips[name]={loop:false,returnToBase:false,frames:[{ms:100,poses:{}}]};return q;});
for(const [id,key] of [["loop","loop"],["return","returnToBase"]])$(id).onchange=e=>{if(!commit(q=>{q.clips[clipId][key]=e.target.checked;return q;}))render();};
$("add-frame").onclick=()=>{if(commit(q=>{q.clips[clipId].frames.splice(fi+1,0,copy(current()));return q;})){fi++;render();}};
$("delete-frame").onclick=()=>commit(q=>{q.clips[clipId].frames.splice(fi,1);return q;});
$("base-frame").onclick=()=>commit(q=>{q.clips[clipId].frames[fi]={ms:current().ms,poses:{}};return q;});
// Keeps what is being typed (such as "05") while the value is the same.
function showNumber(id,v){const el=$(id);if(document.activeElement===el&&el.value!==""&&Number(el.value)===v)return;el.value=v;}
// Applies valid input immediately. Leaving the field shows the value actually in use.
function liveNumber(id,range,name,read,write){
 const el=$(id),shown=()=>el.value===""?NaN:Number(el.value);
 el.oninput=()=>{
  const v=shown(),[min,max]=range();
  if(!Number.isInteger(v)||v<min||v>max){msg(name+"は"+min+"〜"+max+"の整数で入力してください。まだ反映していません。");return;}
  if(v!==read())write(v||0);
 };
 el.onchange=()=>{if(shown()!==read())render();};
}
function setPose(key,value){return commit(q=>{const f=q.clips[clipId].frames[fi];f.poses??={};f.poses[layerId]={dx:0,dy:0,visible:true,flipX:false,flipY:false,variant:"base",...f.poses[layerId],[key]:value};return q;},typeof value==="number"?["pose",clipId,fi,layerId,key].join("/"):undefined);}
liveNumber("ms",()=>[16,10000],"時間（ms）",()=>current().ms,v=>commit(q=>{q.clips[clipId].frames[fi].ms=v;return q;},["ms",clipId,fi].join("/")));
liveNumber("dx",()=>[-p.width,p.width],"横の移動量",()=>current().poses?.[layerId]?.dx??0,v=>setPose("dx",v));
liveNumber("dy",()=>[-p.height,p.height],"縦の移動量",()=>current().poses?.[layerId]?.dy??0,v=>setPose("dy",v));
for(const [id,key] of [["visible","visible"],["fx","flipX"],["fy","flipY"]])$(id).onchange=e=>{if(!setPose(key,e.target.checked))render();};
$("variant").onchange=e=>{if(!setPose("variant",e.target.value))render();};
function moveFrame(d){const j=fi+d;if(j<0||j>=p.clips[clipId].frames.length)return;if(commit(q=>{const fs=q.clips[clipId].frames;[fs[fi],fs[j]]=[fs[j],fs[fi]];return q;})){fi=j;render();}}
$("frame-left").onclick=()=>moveFrame(-1);$("frame-right").onclick=()=>moveFrame(1);
$("onion").onchange=drawOnion;$("show-gaps").onchange=preview;
function selectedLayer(){return p.layers.find(l=>l.id===layerId);}
function putVariant(pixels){$("variant-data").value=JSON.stringify(pixels);}
let shapeBaseline=null,shapeActive=false,leaveWarning=false;
function shapeKey(){return JSON.stringify([$("variant-id").value.trim(),$("variant-data").value]);}
function shapeDirty(){return shapeActive&&shapeKey()!==shapeBaseline;}
function beforeShapeUnload(e){if(shapeDirty()){e.preventDefault();e.returnValue="";}}
function updateShapeStatus(){
 const dirty=shapeDirty(),el=$("shape-dirty");el.dataset.dirty=String(dirty);
 el.textContent=dirty?"未確定の形状があります。保存するか下書きを破棄してください。":shapeActive?"形状は確定済み（編集用素材のファイル保存・端末保存は別です）。":"基本形または保存済み形状を読み込んで編集を始めてください。";
 $("discard-variant").disabled=!shapeActive;resume?.notify();
 if(dirty!==leaveWarning){leaveWarning=dirty;if(dirty)window.addEventListener("beforeunload",beforeShapeUnload);else window.removeEventListener("beforeunload",beforeShapeUnload);}
}
function allowShapeExit(){if(!shapeDirty())return true;msg("未確定の形状を保存するか、下書きを破棄してください。");return false;}
function clearShape(){shapeActive=false;shapeBaseline=null;putVariant([]);updateShapeStatus();}
function beginShape(pixels,existing){putVariant(pixels);shapeActive=true;shapeBaseline=existing?shapeKey():null;renderShape();}
const shapeBoard=$("shape-board");let shapeCursor=[0,0],shapeErase=false,shapeDrag=null;
function shapePixels(){return PuppetShape.parse($("variant-data").value,p.width,p.height,p.palette.length);}
function renderShape(){
 updateShapeStatus();
 const l=selectedLayer(),w=p.width,h=p.height,z=Math.max(1,Math.min(20,Math.floor((shapeBoard.parentElement.clientWidth-12)/w),Math.floor(260/h)));
 shapeCursor=[Math.min(w-1,shapeCursor[0]),Math.min(h-1,shapeCursor[1])];shapeBoard.width=w*z;shapeBoard.height=h*z;shapeBoard.style.width=w*z+"px";
 const ctx=shapeBoard.getContext("2d"),color=$("shape-color").value;
 setOptions($("shape-color"),p.palette.slice(1).map((v,i)=>[String(i+1),i+1+": "+v]),color||"1");if(!$("shape-color").value)$("shape-color").value="1";
 $("shape-color").disabled=$("shape-erase").disabled=$("variant-data").disabled=$("variant-id").disabled=!l;
 let pixels;try{pixels=shapePixels();}catch(e){$("shape-info").textContent="形状下書き: "+T(e);return;}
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
function shapeStroke(a,b){if(!selectedLayer())return;try{shapeActive=true;const v=shapeErase?0:Number($("shape-color").value);putVariant(PuppetShape.stroke(shapePixels(),p.width,p.height,p.palette.length,a,b,v));shapeCursor=b;renderShape();}catch(e){msg("形状下書き: "+T(e));}}
shapeBoard.onpointerdown=e=>{if(!selectedLayer()||shapeDrag||!e.isPrimary||e.button!==0)return;e.preventDefault();const pt=shapeAt(e);shapeDrag={id:e.pointerId,last:pt,before:$("variant-data").value,beforeActive:shapeActive};shapeBoard.setPointerCapture(e.pointerId);shapeStroke(pt,pt);};
shapeBoard.onpointermove=e=>{if(shapeDrag?.id!==e.pointerId)return;const pt=shapeAt(e);shapeStroke(shapeDrag.last,pt);shapeDrag.last=pt;};
shapeBoard.onpointerup=e=>{if(shapeDrag?.id===e.pointerId){shapeBoard.onpointermove(e);shapeDrag=null;}};
shapeBoard.onpointercancel=shapeBoard.onlostpointercapture=e=>{if(shapeDrag?.id===e.pointerId){$("variant-data").value=shapeDrag.before;shapeActive=shapeDrag.beforeActive;shapeDrag=null;renderShape();}};
shapeBoard.onkeydown=e=>{const ds={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(ds[e.key]){e.preventDefault();shapeCursor=[Math.max(0,Math.min(p.width-1,shapeCursor[0]+ds[e.key][0])),Math.max(0,Math.min(p.height-1,shapeCursor[1]+ds[e.key][1]))];renderShape();}else if(e.key===" "){e.preventDefault();shapeStroke(shapeCursor,shapeCursor);}};
$("shape-erase").onclick=()=>{shapeErase=!shapeErase;$("shape-erase").setAttribute("aria-pressed",String(shapeErase));};
$("variant-data").oninput=()=>{shapeActive=true;renderShape();};
$("variant-id").oninput=updateShapeStatus;
window.addEventListener("resize",renderShape);
$("copy-variant").onclick=()=>{if(allowShapeExit())beginShape(selectedLayer().pixels,false);};
$("load-variant").onclick=()=>{if(!allowShapeExit())return;const l=selectedLayer(),v=$("shape-source").value;if(v!=="base")$("variant-id").value=v;beginShape(v==="base"?l.pixels:l.variants[v],v!=="base");};
$("discard-variant").onclick=()=>{clearShape();renderShape();msg("形状の下書きを破棄しました");};
function editVariant(erase){try{const pixels=JSON.parse($("variant-data").value||"[]");if(!Array.isArray(pixels))throw Error("画素配列が必要");const [x,y]=cursor,v=Number($("under-color").value),next=pixels.filter(q=>!(Array.isArray(q)&&q[0]===x&&q[1]===y));if(!erase&&v)next.push([x,y,v]);shapeActive=true;putVariant(next);renderShape();msg("形状の下書きを更新しました。保存で検証します。");}catch(e){msg("操作拒否: "+T(e));}}
$("variant-pixel").onclick=()=>editVariant(false);$("variant-erase").onclick=()=>editVariant(true);
$("save-variant").onclick=()=>{const name=$("variant-id").value.trim();if(!shapeActive){msg("基本形を読み込むか、形状を描画してください。");return;}if(commit(q=>L.setVariant(q,layerId,name,JSON.parse($("variant-data").value)))){$("shape-source").value=name;shapeBaseline=shapeKey();updateShapeStatus();}};
$("clear-patch").onclick=()=>commit(q=>{delete q.clips[clipId].frames[fi].patch;return q;});
$("play-motion").onclick=()=>{stop();$("gap-overlay").width=1;$("gap-info").textContent="再生中";$("part-overlay").width=1;player=Puppet.create(L.compile(p));player.mount(pv,{scale:poseZoom()}).play(clipId);showStage();watchEnd(player);};
// A motion that does not loop ends by itself; the play button comes back then.
function watchEnd(shown){const look=()=>{if(player!==shown)return;if(shown.snapshot().state==="playing")requestAnimationFrame(look);else preview();};requestAnimationFrame(look);}
$("pause-motion").onclick=preview;
// Text fields keep their own undo. Buttons, links and the two drawing boards keep their own Space key.
document.addEventListener("keydown",e=>{
 if(e.defaultPrevented||e.isComposing||e.altKey)return;
 const el=e.target,typing=el.isContentEditable||el.matches?.("textarea,input:not([type=checkbox]):not([type=file]):not([type=range])"),key=e.key.toLowerCase();
 if((e.ctrlKey||e.metaKey)&&!typing&&(key==="z"||key==="y")){e.preventDefault();if(!workspaceIdle())return;if(key==="y"||e.shiftKey)undoRedo(redo,undo);else undoRedo(undo,redo);}
 else if(e.key===" "&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!typing&&!el.closest?.("button,a,summary,select,input,canvas[tabindex]:not(#pose-preview)")){e.preventDefault();if(!e.repeat)togglePlay();}
});window.addEventListener("resize",()=>{drawBoard();if(player?.snapshot().state!=="playing")preview();});
// Grab a part on the picture and move it in the selected frame.
const stage=$("pose-stage"),poseAt=e=>{const b=pv.getBoundingClientRect();return [Math.floor((e.clientX-b.left)*p.width/b.width),Math.floor((e.clientY-b.top)*p.height/b.height)];};
const poseOf=id=>({dx:0,dy:0,visible:true,flipX:false,flipY:false,variant:"base",...current().poses?.[id]});
// Keeps the whole part inside the picture.
function within(l,t,dx,dy){const c=posed(l,t),fit=(d,v,size)=>Math.max(-Math.min(...v),Math.min(size-1-Math.max(...v),d));return c.length?[fit(dx,c.map(q=>q[0]),p.width),fit(dy,c.map(q=>q[1]),p.height)]:[0,0];}
function movePart(id,t,d,group){return commit(q=>{const f=q.clips[clipId].frames[fi];f.poses??={};f.poses[id]={...t,dx:t.dx+d[0],dy:t.dy+d[1]};return q;},group);}
stage.onpointerdown=e=>{
 if(tab!=="motion"||grab||!e.isPrimary||e.button!==0||!allowShapeExit())return;e.preventDefault();pv.focus({preventScroll:true});if(player)preview();
 const at=poseAt(e),order=current().order??p.layers.map(l=>l.id),id=order.slice().reverse().find(id=>{const t=poseOf(id);return t.visible&&posed(p.layers.find(l=>l.id===id),t).some(([x,y])=>x===at[0]&&y===at[1]);});
 if(!id){msg(p.layers.length?"この場所に部位はありません。色の付いた部位をつかんでください。":"部位がまだありません。「部位」で追加してください。");return;}
 if(id!==layerId&&!selectLayer(id))return;
 grab={id:e.pointerId,layer:p.layers.find(l=>l.id===id),at,pose:poseOf(id),d:[0,0]};stage.dataset.grab="true";stage.setPointerCapture(e.pointerId);
};
stage.onpointermove=e=>{
 if(grab?.id!==e.pointerId)return;const at=poseAt(e),d=within(grab.layer,grab.pose,at[0]-grab.at[0],at[1]-grab.at[1]);if(d[0]===grab.d[0]&&d[1]===grab.d[1])return;grab.d=d;
 const t={...grab.pose,dx:grab.pose.dx+d[0],dy:grab.pose.dy+d[1]},f=current(),clips={moved:{loop:false,returnToBase:false,frames:[{...f,poses:{...f.poses,[grab.layer.id]:t}}]}};
 const pixels=E.compile(L.compile({...p,clips})).clips.moved.frames[0].pixels;drawPixels(pv,pixels,poseZoom());drawGaps($("gap-overlay"),pixels,$("show-gaps").checked);outlinePart(t);
};
function endGrab(e,keep){if(grab?.id!==e.pointerId)return;const g=grab;grab=null;delete stage.dataset.grab;if(keep&&(g.d[0]||g.d[1])&&movePart(g.layer.id,g.pose,g.d))msg("「"+layerName(g.layer.id)+"」を動かしました。");else preview();}
stage.onpointerup=e=>endGrab(e,true);stage.onpointercancel=stage.onlostpointercapture=e=>endGrab(e,false);
pv.onkeydown=e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key],l=selectedLayer();if(!d||!l||tab!=="motion"||!allowShapeExit())return;e.preventDefault();const t=poseOf(l.id),m=within(l,t,...d);if(m[0]||m[1])movePart(l.id,t,m,["nudge",clipId,fi,l.id].join("/"));};
// Tabs. Drawing is its own page; this work goes along and comes back with its parts.
function setTab(name){
 tab=name;for(const el of document.querySelectorAll("[data-panel]"))el.hidden=el.dataset.panel!==name;Shell.mark(name);try{Shell.write(Shell.TAB,name);}catch{/* 覚えられなくても操作できる */}
 if(drag)cancelMask();if(name!=="parts")closeWeld();showStage();drawBoard();if(player?.snapshot().state!=="playing")preview();renderShape();
}
async function toDraw(){
 if(requestLink){msg("依頼された動作の制作中です。描く画面は、依頼を終えてから開いてください。");return;}
 if(!allowShapeExit()||!workspaceIdle())return;
 try{
  if(!resume.current().id)resume.detach(true);
  const saved=await resume.flush();if(!saved&&!confirm("作品を自動保存できていません。進むと、部位と動きが失われます。進みますか？"))return;
  const {palette,rows,width,height}=p,art=Shell.artKey(p),pair=Shell.read(Shell.PAIR),drawing=Shell.workId("drawing"),motion=saved?resume.current().id:null;
  Shell.write(Shell.TAB,"parts");
  if(drawing&&pair?.drawing===drawing&&pair.art===art){Shell.write(Shell.PAIR,{art,drawing,motion});location.assign("index.html");return;}
  Shell.write("pixel-puppet:draw-open",{version:1,width,height,palette,rows,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}});Shell.write(Shell.PAIR,{art,drawing:null,motion});location.assign("index.html#art");
 }catch(e){msg("転送失敗: "+T(e));}
}
Shell.tabs(name=>{if(name==="draw")toDraw();else setTab(name);});
for(const id of ["shape-panel","part-more"])$(id).addEventListener("toggle",()=>renderShape());
async function open(get,keep=true){if(!allowShapeExit())return;const n=++seq;try{const q=await get();const v=q.version===2?await L.seal(q):L.migrate(q);if(n===seq)replace(v,keep);}catch(e){if(n===seq)msg("読み込み拒否: "+T(e));}}
$("practice-cat").onclick=()=>open(()=>PuppetRig.practice(),false);$("sample").onclick=()=>open(()=>example,false);$("c08").onclick=()=>open(async()=>{const r=await fetch("../examples/c08.json");if(!r.ok)throw Error("C08取得失敗");return r.json();},false);
$("asset-file").onchange=()=>{const f=$("asset-file").files[0];$("asset-file").value="";if(f)open(async()=>{if(/\.json$/i.test(f.name)){if(f.size>4*1024*1024)throw Error("JSONサイズ超過");return JSON.parse(await f.text());}return PuppetPNG.importPNG(f);});};
function download(blob,name){const a=document.createElement("a"),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function saveJSON(q,name){const s=JSON.stringify(q);if(s.length>4*1024*1024)throw Error("JSONサイズ超過");download(new Blob([s],{type:"application/json"}),name);}
$("checkpoint-save").onclick=async()=>{if(!allowShapeExit())return;try{const source=p,q=await L.seal(source);if(p!==source||!allowShapeExit())throw Error("保存中に素材が変更されました。再度保存してください。");PuppetCheckpoint.store(localStorage,"motion",q);msg("動作素材を端末に保存しました");}catch(e){msg("端末保存失敗: "+T(e));}};
$("checkpoint-load").onclick=async()=>{if(!allowShapeExit())return;const n=++seq;try{const q=PuppetCheckpoint.read(localStorage,"motion");if(!q)throw Error("保存された動作素材がありません");const v=await L.seal(q);if(n!==seq)return;if(replace(v))msg("端末の動作素材を復元しました");}catch(e){if(n===seq)msg("復元失敗: "+T(e));}};
$("checkpoint-clear").onclick=()=>{try{PuppetCheckpoint.clear(localStorage,"motion");msg("端末の動作素材保存を消去しました");}catch(e){msg("消去失敗: "+T(e));}};
function workspaceSnapshot(){
 return {version:1,asset:p,undo:undo.slice(),redo:redo.slice(),selection:{layerId,clipId,fi,anchor:anchor.slice(),cursor:cursor.slice(),mask:[...mask],mode,shapeCursor:shapeCursor.slice(),shapeErase,onion:$("onion").checked},shape:{active:shapeActive,dirty:shapeDirty(),name:$("variant-id").value,raw:$("variant-data").value}};
}
const workspaceKey=()=>JSON.stringify(workspaceSnapshot());
function workspaceSize(q,limit=4*1024*1024-128){if(new TextEncoder().encode(JSON.stringify(q)).length>limit)throw Error("制作セッションの容量上限（4 MiB）。確定済み素材をJSON保存してください。");}
async function checkedWorkspace(q,requireHash,limit){
 const fail=()=>{throw Error("制作セッション形式が不正です");},obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
 if(!obj(q)||q.version!==1||!Array.isArray(q.undo)||!Array.isArray(q.redo)||q.undo.length+q.redo.length>64||!obj(q.selection)||!obj(q.shape))fail();
 workspaceSize(q,limit);
 const seal=async a=>{if(!obj(a)||(requireHash&&!/^sha256:[0-9a-f]{64}$/.test(a.originalHash)))fail();return L.seal(a);};
 const asset=await seal(q.asset),u=[],r=[];
 for(const a of q.undo)u.push(await seal(a));
 for(const a of q.redo)r.push(await seal(a));
 const s=q.selection,d=q.shape,c=validate(asset),l=asset.layers.find(x=>x.id===s.layerId);
 const point=a=>Array.isArray(a)&&a.length===2&&Number.isInteger(a[0])&&Number.isInteger(a[1])&&a[0]>=0&&a[0]<asset.width&&a[1]>=0&&a[1]<asset.height;
 if((!l&&!(s.layerId===""&&asset.layers.length===0))||typeof s.clipId!=="string"||!Object.hasOwn(asset.clips,s.clipId)||!Number.isInteger(s.fi)||s.fi<0||s.fi>=asset.clips[s.clipId].frames.length||!point(s.anchor)||!point(s.cursor)||!point(s.shapeCursor)||!["mask","anchor"].includes(s.mode)||typeof s.shapeErase!=="boolean"||typeof s.onion!=="boolean")fail();
 if(!Array.isArray(s.mask)||s.mask.length>asset.width*asset.height||new Set(s.mask).size!==s.mask.length||s.mask.some(i=>!Number.isInteger(i)||i<0||i>=c.original.length||!c.original[i]))fail();
 if(typeof d.active!=="boolean"||typeof d.dirty!=="boolean"||typeof d.name!=="string"||d.name.length>40||typeof d.raw!=="string"||d.raw.length>512*1024||(!d.active&&d.dirty)||(d.active&&!l))fail();
 if(d.active&&!d.dirty){
  const saved=l.variants?.[d.name.trim()];
  if(!Object.hasOwn(l.variants||{},d.name.trim())||JSON.stringify(PuppetShape.parse(d.raw,asset.width,asset.height,asset.palette.length))!==JSON.stringify(saved))fail();
 }
 // Dirty raw JSON is intentionally allowed to be incomplete; never compile it until Save Shape.
 return {data:{version:1,asset,undo:u,redo:r,selection:s,shape:d},compiled:c};
}
function workspaceIdle(){if(drag||shapeDrag||grab){msg("描画操作を終えてから制作セッションを操作してください。");return false;}return true;}
$("workspace-save").onclick=async()=>{
 if(!workspaceIdle())return;
 const n=++seq,snapshot=workspaceSnapshot(),key=JSON.stringify(snapshot);
 try{
  const v=await checkedWorkspace(snapshot,false);
  if(n!==seq||key!==workspaceKey()||!workspaceIdle())throw Error("保存中に制作状態が変更されました。再度保存してください。");
  PuppetCheckpoint.store(localStorage,"motion-work",v.data);
  msg("制作セッションを保存しました（戻す "+undo.length+" / やり直す "+redo.length+"）");
 }catch(e){if(n===seq)msg("制作セッション保存失敗: "+T(e));}
};
function applyWorkspace(v,c){
 install(v.asset,c);undo=v.undo;redo=v.redo;
 const s=v.selection,d=v.shape;layerId=s.layerId;clipId=s.clipId;fi=s.fi;anchor=s.anchor;cursor=s.cursor;mask=new Set(s.mask);setMode(s.mode);shapeCursor=s.shapeCursor;shapeErase=s.shapeErase;
 $("shape-erase").setAttribute("aria-pressed",String(shapeErase));$("onion").checked=s.onion;
 $("variant-id").value=d.name;$("variant-data").value=d.raw;shapeActive=d.active;shapeBaseline=d.active&&!d.dirty?shapeKey():null;
 render();
}
async function restoreWorkspace(get,fromFile=false){
 if(!workspaceIdle()||!allowShapeExit())return;
 const n=++seq,key=workspaceKey();
 try{
  const q=await get();if(!q)throw Error("保存された制作セッションがありません");
  const {data:v,compiled:c}=await checkedWorkspace(q,true);
  if(n!==seq||key!==workspaceKey()||!workspaceIdle())throw Error("復元中に制作状態が変更されました。再度復元してください。");
  if(fromFile&&!confirm("検証済み制作セッション（"+v.asset.id+"）を開き、現在の編集状態を置き換えますか？ 端末保存枠は変更しません。")){msg("制作セッション取込を取り消しました");return;}
  // All snapshots and selection are checked before touching the current editor.
  resume.flush();applyWorkspace(v,c);resume.detach(true);
  msg("制作セッションを復元しました（戻す "+undo.length+" / やり直す "+redo.length+"）");
 }catch(e){if(n===seq)msg("制作セッション復元失敗: "+T(e));}
}
$("workspace-load").onclick=()=>restoreWorkspace(()=>PuppetCheckpoint.read(localStorage,"motion-work"));
$("workspace-file").onchange=()=>{const f=$("workspace-file").files[0];$("workspace-file").value="";if(f)restoreWorkspace(async()=>{if(f.size>4*1024*1024+256)throw Error("制作セッションサイズ超過");const q=JSON.parse(await f.text());if(q?.format!=="pixel-puppet-motion-workspace"||q.version!==1)throw Error("制作セッションファイル形式が不正です");return q.workspace;},true);};
$("workspace-export").onclick=async()=>{if(!workspaceIdle())return;const n=++seq,snapshot=workspaceSnapshot(),key=JSON.stringify(snapshot);try{const {data}=await checkedWorkspace(snapshot,false);workspaceSize(data);if(n!==seq||key!==workspaceKey()||!workspaceIdle())throw Error("出力中に制作状態が変更されました");saveJSON({format:"pixel-puppet-motion-workspace",version:1,workspace:data},data.asset.id+".workspace.puppet.json");msg("制作セッションJSONを出力しました");}catch(e){if(n===seq)msg("制作セッション出力失敗: "+T(e));}};
$("workspace-clear").onclick=()=>{try{seq++;PuppetCheckpoint.clear(localStorage,"motion-work");msg("制作セッション保存を消去しました");}catch(e){msg("消去失敗: "+T(e));}};
$("send-library").onclick=async()=>{if(!allowShapeExit()||!workspaceIdle())return;try{const source=p,key=workspaceKey(),q=await L.seal(source);if(key!==workspaceKey()||!workspaceIdle())throw Error("制作状態が変更されました");if(!confirm("確定済み素材をライブラリの登録画面に転送します。制作履歴は移動しません。必要なら先に制作セッションを保存してください。"))return;await resume.flush();sessionStorage.setItem("pixel-puppet:library-register",JSON.stringify(q));Shell.write("pixel-puppet:library-target",libraryKey);location.assign("../library/index.html#register");}catch(e){msg("転送失敗: "+T(e));}};
$("save-v2").onclick=async()=>{if(!allowShapeExit())return;try{const source=p,q=await L.seal(source);if(p!==source||!allowShapeExit())throw Error("出力中に素材が変更されました。再度保存してください。");saveJSON(q,q.id+".v2.puppet.json");msg("編集用素材を保存しました");}catch(e){msg(T(e));}};
$("save-v1").onclick=()=>{if(!allowShapeExit())return;try{saveJSON(L.compile(p),p.id+".v1.puppet.json");msg("組込用素材を保存しました");}catch(e){msg(T(e));}};
$("save-sheet").onclick=async()=>{if(!allowShapeExit())return;try{const id=p.id,{png,data}=await PuppetSheet.pack(L.compile(p),{name:id});download(new Blob([png],{type:"image/png"}),data.image.file);/* WebKit drops one of two back-to-back downloads. */setTimeout(()=>saveJSON(data,id+".sheet.json"),400);msg("軽い組込用を保存しました（"+data.image.cells+"枚分、PNG は"+Math.ceil(png.length/1024)+" KB）。");}catch(e){msg(T(e));}};
$("save-atlas").onclick=()=>{if(!allowShapeExit())return;try{const a=E.atlas(compiled),c=document.createElement("canvas");c.width=a.width;c.height=a.height;const x=c.getContext("2d"),img=x.createImageData(a.width,a.height);a.pixels.forEach((v,i)=>{for(let k=0;k<4;k++)img.data[i*4+k]=parseInt(p.palette[v].slice(1+k*2,3+k*2),16);});x.putImageData(img,0,0);c.toBlob(b=>{if(!b){msg("PNG出力失敗");return;}download(b,"sprites.png");/* WebKit drops one of two back-to-back downloads. */setTimeout(()=>saveJSON(a.metadata,"sprites.json"),400);},"image/png");}catch(e){msg(T(e));}};
// Assets are never changed in place, so each one is sealed once and identity is enough to notice an edit.
const AUTOSAVE_LIMIT=32*1024*1024,sealed=new WeakMap();
async function autosaveAsset(a){let v=sealed.get(a);if(!v){const asset=await L.seal(a);v={asset,size:JSON.stringify(asset).length};sealed.set(a,v);}return v;}
async function captureWork(){
 if(drag||shapeDrag||grab)return null;
 const q=workspaceSnapshot(),main=await autosaveAsset(q.asset);let left=AUTOSAVE_LIMIT-main.size-q.shape.raw.length;
 if(left<0)throw Object.assign(Error("project too large"),{userMessage:"作品が大きすぎて自動保存できません。ファイルに保存してください。"});
 // Keep the newest history that fits. Both lists end with the step that is applied next.
 const fit=async items=>{const out=[];for(const a of items.slice().reverse()){const v=await autosaveAsset(a);if(v.size>left)break;left-=v.size;out.unshift(v.asset);}return out;};
 return {title:q.asset.id+" / "+q.asset.width+" × "+q.asset.height+" px",data:{...q,asset:main.asset,undo:await fit(q.undo),redo:await fit(q.redo)}};
}
// Which library asset this work came from, so that sending it back offers a new version of the same asset.
const LINKS="pixel-puppet:library-links";
let libraryKey=null,libraryWork=null;
function linkWork(id){
 if(!id){libraryKey=libraryWork=null;return;}
 let links;try{links=JSON.parse(localStorage.getItem(LINKS));}catch{/* 記憶できない環境では、登録先を手で選ぶ */}
 if(!Array.isArray(links))links=[];
 const known=links.find(v=>v?.[0]===id);
 if(known)libraryKey=known[1];
 else if(libraryWork===null&&libraryKey)try{localStorage.setItem(LINKS,JSON.stringify([...links,[id,libraryKey]].slice(-100)));}catch{/* 同上 */}
 else libraryKey=null;
 libraryWork=id;
}
resume=PuppetResume.mount({kind:"motion",message:msg,onWork:linkWork,epoch:()=>seq,ready:workspaceIdle,capture:captureWork,
 skipRestore:location.hash==="#draft"||location.hash==="#library"||new URLSearchParams(location.hash.slice(1)).has("pixelLink"),
 signature:()=>[p,undo.length,undo.at(-1),redo.length,shapeActive,$("variant-id").value,$("variant-data").value],
 prepare:async q=>{const {data,compiled:c}=await checkedWorkspace(q,true,AUTOSAVE_LIMIT*2);return ()=>applyWorkspace(data,c);},
 legacy(){
  const out=[],read=slot=>{try{return PuppetCheckpoint.read(localStorage,slot);}catch{return null;}},work=read("motion-work"),a=read("motion");
  if(a?.clips&&a.layers)out.push({title:"以前の動作素材",data:{version:1,asset:a,undo:[],redo:[],selection:{layerId:a.layers[0]?.id||"",clipId:Object.keys(a.clips)[0],fi:0,anchor:[0,0],cursor:[0,0],mask:[],mode:"mask",shapeCursor:[0,0],shapeErase:false,onion:false},shape:{active:false,dirty:false,name:"",raw:"[]"}}});
  if(work)out.push({title:"以前の制作セッション",data:work});
  return out;
 }});
if(location.hash==="#draft"){
 try{const raw=sessionStorage.getItem("pixel-puppet:draft-transfer");if(!raw)throw Error("転送素材がありません");const q=L.migrate(JSON.parse(raw),"draft");replace(q);sessionStorage.removeItem("pixel-puppet:draft-transfer");history.replaceState(null,"",location.pathname+location.search);msg("描画した原画を転送しました。");}catch(e){msg("転送失敗: "+T(e));}
}

if(location.hash==="#library"){
 const n=++seq;
 (async()=>{try{
  const raw=sessionStorage.getItem("pixel-puppet:library-edit");if(!raw)throw Error("転送素材がありません");
  const q=await L.seal(JSON.parse(raw));
  if(n!==seq||!replace(q))return;
  libraryKey=Shell.read("pixel-puppet:library-source");Shell.write("pixel-puppet:library-source",null);sessionStorage.removeItem("pixel-puppet:library-edit");history.replaceState(null,"",location.pathname+location.search);msg("ライブラリの素材を編集用に複製しました。元の登録素材は変更しません。");
 }catch(e){if(n===seq)msg("転送失敗: "+T(e));}})();
}


function scaleFits(n){return PuppetReview.fits(p.width,p.height,n);}
function renderExport(){
 if(!scaleFits(exportScale))exportScale=scaleFits(4)?4:1;
 Shell.scales($("export-scale"),p.width,p.height);$("export-scale").value=String(exportScale);
 for(const b of $("export-sizes").children){const n=Number(b.dataset.scale);b.disabled=!scaleFits(n);b.setAttribute("aria-pressed",String(n===exportScale));}
 $("export-size").textContent=clipName(clipId)+" / "+p.width*exportScale+" × "+p.height*exportScale+" 画素";
 const use=document.querySelector("input[name=use]:checked").value;for(const el of document.querySelectorAll("[data-use]"))el.hidden=el.dataset.use!==use;
}
$("export-sizes").onclick=e=>{const n=Number(e.target.dataset?.scale);if(n){exportScale=n;renderExport();}};
$("export-scale").onchange=()=>{exportScale=Number($("export-scale").value);renderExport();};
for(const el of document.querySelectorAll("input[name=use]"))el.onchange=renderExport;
$("save-gif").onclick=()=>{if(!allowShapeExit())return;try{const g=PuppetGIF.encode(L.compile(p),clipId,exportScale);download(new Blob([g.bytes],{type:"image/gif"}),p.id+"-"+clipId+".gif");msg("GIF を保存しました（"+g.width+"×"+g.height+"、"+g.sourceMs+"ms → "+g.encodedMs+"ms、10ms単位・最短20ms）。");}catch(e){msg("GIF出力拒否: "+T(e));}};
$("save-frame").onclick=()=>{if(!allowShapeExit())return;const c=document.createElement("canvas"),small=document.createElement("canvas");drawPixels(small,compiled.clips[clipId].frames[fi].pixels,1);c.width=p.width*exportScale;c.height=p.height*exportScale;const g=c.getContext("2d");g.imageSmoothingEnabled=false;g.drawImage(small,0,0,c.width,c.height);c.toBlob(b=>{if(!b){msg("PNG出力失敗");return;}download(b,p.id+"-"+clipId+"-"+(fi+1)+".png");msg("選んだコマの画像を保存しました。");},"image/png");};

$("combine-clips").onclick=()=>{if(!allowShapeExit())return;const a=$("combine-a").value,b=$("combine-b").value,mode=$("combine-mode").value;createClip((q,name)=>L.combine(q,a,b,mode,name));};

function proposalStatus(s){$("proposal-status").textContent=s;}
function stopProposal(){proposalPlayer?.destroy();proposalPlayer=null;}
function invalidateProposal(){
 proposalSerial++;proposals.cancel();stopProposal();proposalView=null;$("proposal-preview").hidden=true;$("proposal-accept").disabled=true;
}
function proposalReady(){return !shapeDirty()&&!drag&&!shapeDrag&&!grab;}
function proposalFrame(){
 stopProposal();if(!proposalView)return;
 const v=proposalView,frame=v.frames[proposalIndex],z=Math.max(1,Math.min(12,Math.floor(200/Math.max(p.width,p.height))));
 drawPixels($("proposal-original"),compiled.original,z);drawPixels($("proposal-frame"),frame.pixels,z);
 $("proposal-count").textContent=(proposalIndex+1)+"/"+v.frames.length+"コマ・"+frame.ms+"ms・原画との差 "+frame.changed+"画素";
 $("proposal-prev").disabled=proposalIndex===0;$("proposal-next").disabled=proposalIndex===v.frames.length-1;
}
async function proposalContext(example){
 const asset=p,n=++proposalSerial;try{
  if(!proposalReady())throw Error("形状や描画操作を確定してください");
  const v=await PuppetProposal.context(asset);
  if(n!==proposalSerial||asset!==p||!proposalReady())throw Error("制作状態が変わりました");
  if(example){invalidateProposal();$("proposal-input").value=JSON.stringify(v.example,null,2);proposalStatus("空のひな形です。requestId・動作名・姿勢を編集してください。");}
  else{saveJSON(v,"motion-context.json");proposalStatus("制作情報JSONを出力しました。外部送信はしていません。");}
 }catch(e){if(n===proposalSerial)proposalStatus("出力拒否: "+T(e));}
}
$("proposal-context").onclick=()=>proposalContext(false);$("proposal-example").onclick=()=>proposalContext(true);
$("proposal-input").oninput=()=>{invalidateProposal();proposalStatus("入力が変更されました。再検証してください。");};
$("proposal-cancel").onclick=()=>{invalidateProposal();proposalStatus("提案を取り消しました。作品は変更していません。");};
$("proposal-prepare").onclick=async()=>{
 invalidateProposal();const n=proposalSerial,asset=p,raw=$("proposal-input").value,stamp=seq;
 try{
  if(!proposalReady())throw Error("形状や描画操作を確定してください");
  const v=await proposals.prepare(asset,raw);
  if(n!==proposalSerial||stamp!==seq||p!==asset||raw!==$("proposal-input").value||!proposalReady())throw Error("制作状態が変わりました");
  proposalView=v;proposalIndex=0;
  $("proposal-summary").textContent=v.name+" / "+v.frames.length+"コマ / "+v.totalMs+"ms / "+(v.loop?"ループ":"1回")+" / "+(v.returnToBase?"原画復帰":"原画復帰なし")+" / 元素材 "+v.source.originalHash+" / 出力 "+v.outputHash;
  $("proposal-preview").hidden=false;$("proposal-accept").disabled=false;proposalFrame();proposalStatus("検証済み。まだ作品には追加していません。");
 }catch(e){if(n===proposalSerial){invalidateProposal();proposalStatus("提案拒否: "+T(e));}}
};
$("proposal-prev").onclick=()=>{if(proposalView&&proposalIndex>0){proposalIndex--;proposalFrame();}};
$("proposal-next").onclick=()=>{if(proposalView&&proposalIndex+1<proposalView.frames.length){proposalIndex++;proposalFrame();}};
$("proposal-play").onclick=()=>{try{if(!proposalReady())throw Error("形状や描画操作を確定してください");stopProposal();const q=proposals.preview(p,$("proposal-input").value);proposalPlayer=Puppet.create(q);proposalPlayer.mount($("proposal-frame"),{scale:Math.max(1,Math.min(12,Math.floor(200/Math.max(p.width,p.height))))}).play(proposalView.name);}catch(e){invalidateProposal();proposalStatus("試写拒否: "+T(e));}};
$("proposal-stop").onclick=proposalFrame;
$("proposal-accept").onclick=()=>{
 if(!proposalReady()){proposalStatus("形状や描画操作を確定してください。");return;}
 try{
  const receipt=proposals.accept(p,$("proposal-input").value,q=>commit(()=>q));
  clipId=receipt.clip;fi=0;render();invalidateProposal();proposalStatus("採用しました（編集状態のみ・未保存）: "+receipt.requestId+" / "+receipt.outputHash);
 }catch(e){invalidateProposal();proposalStatus("採用拒否: "+T(e));}
};
window.addEventListener("pagehide",stopProposal);

function renderRig(){
 const host=$("rig-links"),active=document.activeElement?.dataset?.child,links=new Map(p.rigLinks||[]);host.replaceChildren();
 for(const l of p.layers){
  const label=document.createElement("label"),select=document.createElement("select"),row=document.createElement("div");
  row.className="controls";label.textContent=layerName(l.id)+" の親：";select.setAttribute("aria-label",layerName(l.id)+" の親");
  select.dataset.child=l.id;
  setOptions(select,[["","連動なし"],...p.layers.filter(x=>x.id!==l.id).map(x=>[x.id,layerName(x.id)])],links.get(l.id)||"");
  select.onchange=()=>{
   if(!allowShapeExit()||!workspaceIdle()){renderRig();return;}
   const next=new Map(p.rigLinks||[]);if(select.value)next.set(l.id,select.value);else next.delete(l.id);
   if(commit(q=>L.setRigLinks(q,[...next])))msg("親子設定を変更しました（編集状態のみ・未保存）。既存の動作は変更していません。");
   else renderRig();
  };
  label.append(select);row.append(label);host.append(row);if(active===l.id)select.focus({preventScroll:true});
 }
 renderRigTree();rigStatus();
}
function renderRigTree(){
 const host=$("rig-tree"),parent=new Map(p.rigLinks||[]),children=new Map(p.layers.map(l=>[l.id,[]]));
 for(const [child,root] of parent)children.get(root).push(child);
 host.replaceChildren();
 if(!p.layers.length){host.textContent="部位を設定するとここに表示されます。";return;}
 const layers=new Map(p.layers.map(l=>[l.id,l]));
 function tree(ids,depth){
  const ul=document.createElement("ul");
  for(const id of ids){
   const l=layers.get(id),li=document.createElement("li"),row=document.createElement("div"),b=document.createElement("button"),small=document.createElement("small");
   row.className="tree-row";b.type="button";b.dataset.part=id;b.textContent=layerName(id);b.setAttribute("aria-pressed",String(layerId===id));small.textContent=(l.role||"役割未設定")+" / 接合点 "+l.anchor.join(",");b.append(small);b.onclick=()=>selectLayer(id);row.append(b);li.append(row);
   // Flatten deeply nested levels to prevent horizontal overflow; parent name stays explicit.
   if(depth>=5&&children.get(id).length){const note=document.createElement("small");note.textContent="子: "+children.get(id).map(layerName).join(", ");li.append(note);}
   else if(children.get(id).length)li.append(tree(children.get(id),depth+1));ul.append(li);
  }return ul;
 }
 // Keep deep descendants individually selectable in a separate flat continuation.
 const roots=p.layers.filter(l=>!parent.has(l.id)).map(l=>l.id);host.append(tree(roots,0));
 const deep=p.layers.filter(l=>{let k=l.id,n=0;while(parent.has(k)){k=parent.get(k);n++;}return n>5;});
 for(const l of deep){const b=document.createElement("button");b.type="button";b.dataset.part=l.id;b.textContent=layerName(l.id)+"（親: "+layerName(parent.get(l.id))+"）";b.setAttribute("aria-pressed",String(layerId===l.id));b.onclick=()=>selectLayer(l.id);host.append(b);}
}
function rigStatus(){
 const count=(p.rigLinks||[]).length;
 const cl=p.clips[clipId],space=L.poseSpace(cl),g=cl.generation;
 const detail=space==="baked"?"連動済み（再連動不可）":space==="local"?"連動前の姿勢":"生成経緯不明（連動前か確認が必要）";
 $("rig-info").textContent=(p.layers.length<2?"部位を2つ以上作ってください。":count+"件の連動 / "+clipName(clipId))+" / "+detail+(g?" / "+g.method+(g.sources.length?" / 元動作: "+g.sources.map(clipName).join(", "):"")+(g.edited?" / 生成後編集あり":""):"");
 $("rig-bake").disabled=!count||p.layers.length<2||space==="baked";
 $("rig-clear").disabled=!count;
}
$("rig-bake").onclick=()=>{
 if(!allowShapeExit()||!workspaceIdle())return;
 const source=clipId;
 const unknown=L.poseSpace(p.clips[source])==="unknown";
 if(unknown&&!window.confirm("この動作の生成経緯は不明です。親子連動をまだ適用していない姿勢であることを確認しましたか？"))return;
 if(createClip((q,name)=>PuppetRig.bake(q,source,name,undefined,unknown))){msg("連動動作を追加しました。元の動作は保持されています。");}
};

$("rig-clear").onclick=()=>{if(!allowShapeExit()||!workspaceIdle())return;if(commit(q=>L.setRigLinks(q,[])))msg("親子設定を解除しました。生成済みの動作は変わりません。");};

function renderTween(){
 const a=current(),b=p.clips[clipId].frames[fi+1],count=Number($("tween-count").value);
 const pure=f=>f&&!f.patch?.length&&f.order===undefined;
 const max=b&&pure(a)&&pure(b)?Math.max(0,Math.min(32,Math.floor(a.ms/16)-1,256-p.clips[clipId].frames.length)):0;
 const valid=Number.isInteger(count)&&count>=1&&count<=max;
 $("tween-create").disabled=!valid;
 $("tween-info").textContent=!b?"最後のコマには次のコマがありません。":!pure(a)||!pure(b)?"画素差分・個別重なり順を含む区間は対象外です。":"コマ "+(fi+1)+" → "+(fi+2)+" / 分割する時間 "+a.ms+"ms / 追加可能 "+max+"コマ"+(valid?" / 各 "+Math.floor(a.ms/(count+1))+"〜"+Math.ceil(a.ms/(count+1))+"ms":"");
}
$("tween-count").oninput=renderTween;
$("tween-create").onclick=()=>{
 if(!allowShapeExit()||!workspaceIdle())return;
 const source=clipId,index=fi,count=Number($("tween-count").value),curve=$("tween-curve").value;
 if(createClip((q,name)=>L.tween(q,source,index,count,curve,name),index)){msg("中間コマを追加しました。元の動作と総時間は保持されています。");}
};

function stopRecipe(){recipePlayer?.destroy();recipePlayer=null;}
function invalidateRecipe(){stopRecipe();recipeView=null;$("recipe-preview").hidden=true;}
function recipeBindings(){return Object.fromEntries([...$("recipe-slots").querySelectorAll("select")].map(e=>[e.dataset.slot,e.value]));}
// "part:" kinds move one chosen part with a simple template; the others need parts with matching roles.
function partKind(){const v=$("recipe-kind").value;return v.startsWith("part:")?v.slice(5):null;}
function renderRecipe(){
 const part=partKind(),kind=$("recipe-kind").value,spec=part?[{slot:"part"}]:L.recipeSpec(kind),old=recipeBindings(),host=$("recipe-slots");host.replaceChildren();
 const missing=[];
 $("recipe-size").disabled=!["breath","surprise","walk"].includes(kind);$("recipe-tempo").disabled=$("recipe-linked").disabled=!!part;
 for(const slot of spec){
  const label=document.createElement("label"),el=document.createElement("select"),row=document.createElement("div");
  row.className="controls";label.textContent=part?"動かす部位：":slot.slot+"（"+slot.roles.join("/")+(slot.variant?" / "+slot.variant:"")+"）：";
  el.dataset.slot=slot.slot;el.setAttribute("aria-label","レシピ部位 "+slot.slot);
  const matching=part?p.layers:p.layers.filter(l=>slot.roles.includes(l.role)&&(!slot.variant||Object.hasOwn(l.variants||{},slot.variant)));
  const value=part?layerId:matching.some(l=>l.id===old[slot.slot])?old[slot.slot]:matching.length===1?matching[0].id:"";
  setOptions(el,[["","選択してください"],...matching.map(l=>[l.id,layerName(l.id)])],value);
  if(!matching.length)missing.push(part?"部位":slot.roles.join("/")+(slot.variant?" + "+slot.variant:""));
  el.onchange=()=>{if(part){if(!selectLayer(el.value))el.value=layerId;return;}invalidateRecipe();recipeStatus();};label.append(el);row.append(label);host.append(row);
 }
 if(!recipeSizeChosen){const l=p.layers.find(l=>l.id===Object.values(recipeBindings())[0]),ys=l?.pixels.map(q=>q[1])??[0];$("recipe-size").value=String(Math.max(1,Math.min(4,Math.round((Math.max(...ys)-Math.min(...ys)+1)*.03))));}
 host.dataset.missing=missing.join("、");recipeStatus();
}
function recipeStatus(){
 const values=Object.values(recipeBindings()),missing=$("recipe-slots").dataset.missing,linked=$("recipe-linked").checked&&!partKind();
 const ready=!missing&&values.every(Boolean)&&new Set(values).size===values.length&&(!linked||p.rigLinks?.length);
 $("recipe-preview-button").disabled=$("recipe-auto-preview").disabled=!ready;
 $("recipe-info").textContent=missing?"不足: "+missing:linked&&!p.rigLinks?.length?"先に親子関係を設定してください。":!ready?"必要な異なる部位を選択してください。":recipeView?"試写中（作品は未変更）":"部位を確認しました。試写できます。";
}
function recipeFrame(){
 stopRecipe();if(!recipeView)return;
 const frame=recipeView.compiled.clips[recipeView.name].frames[recipeIndex],count=recipeView.compiled.clips[recipeView.name].frames.length;
 drawPixels($("recipe-canvas"),frame.pixels,Math.max(1,Math.min(12,Math.floor(200/Math.max(p.width,p.height)))));
 const n=drawGaps(document.createElement("canvas"),frame.pixels,false);
 $("recipe-count").textContent=(recipeView.asset.clips[recipeView.name].label||recipeView.name)+" / "+(recipeIndex+1)+"/"+count+"コマ / "+frame.ms+"ms / すき間 "+n+"画素";
 $("recipe-prev").disabled=recipeIndex===0;$("recipe-next").disabled=recipeIndex===count-1;
}
$("recipe-kind").onchange=()=>{invalidateRecipe();renderRecipe();};
$("recipe-size").onchange=()=>{recipeSizeChosen=true;invalidateRecipe();recipeStatus();};
$("recipe-tempo").oninput=()=>{$("recipe-tempo-value").textContent=$("recipe-tempo").value+"%";invalidateRecipe();recipeStatus();};
$("recipe-linked").onchange=()=>{invalidateRecipe();recipeStatus();};
$("clip-id").addEventListener("input",()=>{invalidateRecipe();recipeStatus();});
function prepareRecipe(autoName){
 invalidateRecipe();if(!allowShapeExit()||!workspaceIdle())return;
 try{
  const part=partKind(),kind=part??$("recipe-kind").value,bindings=recipeBindings();
  let name,label;
  if(!autoName)({id:name,label}=L.newName(p,"clip",$("clip-id").value));
  else{name=kind;for(let i=2;Object.hasOwn(p.clips,name);i++)name=kind+"-"+i;}
  const q=L.renameClip(part?L.template(p,bindings.part,part,name):PuppetRig.recipe(p,kind,bindings,name,$("recipe-linked").checked,{size:Number($("recipe-size").value),tempo:Number($("recipe-tempo").value)}),name,label);
  const portable=L.compile(q);recipeView={source:p,asset:q,portable,compiled:E.compile(portable),name};recipeIndex=0;
  $("recipe-preview").hidden=false;recipeFrame();recipeStatus();
 }catch(e){$("recipe-info").textContent="試写拒否: "+T(e);}
}
$("recipe-preview-button").onclick=()=>prepareRecipe(false);
$("recipe-auto-preview").onclick=()=>prepareRecipe(true);
$("recipe-prev").onclick=()=>{if(recipeView&&recipeIndex>0){recipeIndex--;recipeFrame();}};
$("recipe-next").onclick=()=>{if(recipeView&&recipeIndex+1<recipeView.compiled.clips[recipeView.name].frames.length){recipeIndex++;recipeFrame();}};
$("recipe-play").onclick=()=>{if(!recipeView||!proposalReady())return;stopRecipe();recipePlayer=Puppet.create(recipeView.portable);recipePlayer.mount($("recipe-canvas"),{scale:Math.max(1,Math.min(12,Math.floor(200/Math.max(p.width,p.height))))}).play(recipeView.name);};
$("recipe-stop").onclick=recipeFrame;
$("recipe-cancel").onclick=()=>{invalidateRecipe();recipeStatus();};
$("recipe-accept").onclick=()=>{
 if(!recipeView||recipeView.source!==p||!proposalReady()){invalidateRecipe();$("recipe-info").textContent="制作状態が変わりました。再試写してください。";return;}
 const {asset,name}=recipeView;
 if(commit(()=>asset)){clipId=name;fi=0;render();msg("レシピを追加しました（編集状態のみ・未保存）。");}
};
window.addEventListener("pagehide",stopRecipe);

// E27b: trusted same-origin production window; request context never saved in asset/workspace.
function renderRequestGuide(){
 if(!requestGuide)return;
 const q=requestGuide,okSize=p.width===q.width&&p.height===q.height&&p.palette.length<=q.maxColors+1&&compiled.original.some(Boolean);
 $("request-guide-size").textContent=(okSize?"素材条件一致":"素材条件不一致")+" / 依頼 "+q.width+"×"+q.height+" px・最大 "+q.maxColors+" 色 / 現在 "+p.width+"×"+p.height+" px・"+(p.palette.length-1)+" 色";
 const host=$("request-guide-motions");host.replaceChildren();let all=okSize;
 for(const m of q.motions){
  const cl=compiled.clips[m.name],valid=cl&&cl.loop===m.loop&&cl.frames.every(f=>f.pixels.some(Boolean))&&cl.frames.some(f=>f.pixels.some((v,i)=>v!==cl.frames[0].pixels[i]));
  all=all&&!!valid;
  const row=document.createElement("div");row.className="controls";
  const label=document.createElement("span");label.textContent=m.name+" / "+(m.loop?"ループ":"1回")+" / "+(valid?"準備済み":!cl?"未制作":cl.loop!==m.loop?"ループ条件不一致":"動作画素を確認");
  const use=document.createElement("button");use.textContent=cl?"この動作を確認":"動作名を入力";use.dataset.motion=m.name;
  use.onclick=()=>{
   if(!allowShapeExit()||!workspaceIdle())return;
   if(cl){clipId=m.name;fi=0;render();}
   else{
    $("clip-id").value=m.name;$("clip-id").dispatchEvent(new Event("input"));
    if([...$("recipe-kind").options].some(o=>o.value===m.name)){$("recipe-kind").value=m.name;$("recipe-kind").dispatchEvent(new Event("change"));}
   }
   setTab("motion");$("motion-more").open=!cl;(cl?$("clip"):$("clip-id")).focus();
  };
  row.append(label,use);host.append(row);
 }
 $("request-guide-return").disabled=!all||requestReturning||requestReturned;
}
try{
 const args=new URLSearchParams(location.hash.slice(1));
 if(args.has("pixelLink")){
  if(args.get("callerOrigin")!==location.origin)throw Error("Motion Studioの直接制作は同一オリジンの制作依頼画面からのみ利用できます。");
  requestLink=PuppetImageLink.listen({onRequest(raw){
   requestGuide=PuppetAnimationRequest.request(raw);requestReturned=false;
   $("request-guide").hidden=false;$("request-guide-brief").textContent=requestGuide.caller+" / "+requestGuide.requestId+"\n"+requestGuide.brief;
   $("request-guide-status").textContent="必要な動作を作成してください。";renderRequestGuide();
  },onStatus(s){if(s==="verified")$("request-guide-status").textContent="制作依頼画面で照合完了。まだ依頼元へは返却していません。";else if(s==="result-sent")$("request-guide-status").textContent="制作依頼画面へ送信しました。";}},PuppetAnimationRequest);
 }
}catch(e){msg(T(e));}
$("request-guide-return").onclick=async()=>{
 if(!requestGuide||!requestLink||requestReturning||requestReturned||!allowShapeExit()||!workspaceIdle())return;
 const source=p,n=seq,q=requestGuide;requestReturning=true;renderRequestGuide();
 const current=()=>p===source&&seq===n&&requestGuide===q&&!shapeDirty()&&!drag&&!shapeDrag;
 try{
  const result=await PuppetAnimationRequest.prepare(q,await L.seal(source));
  if(!current())throw Error("制作状態が変わりました。再確認してください。");
  await requestLink.send(result,current);requestReturned=true;
 }catch(e){$("request-guide-status").textContent="返却拒否: "+T(e);}
 finally{requestReturning=false;renderRequestGuide();}
};
window.addEventListener("pagehide",()=>requestLink?.dispose());
// Opening: the tab named in the address, then the one used last. A picture without parts starts with its parts.
(()=>{
 const named=location.hash.slice(1),last=Shell.read(Shell.TAB),names=["parts","motion","export"];
 render();setTab(names.includes(named)?named:requestLink?"motion":names.includes(last)?last:"motion");
})();
// A picture redrawn on the drawing page comes back into this work, as one step that can be undone.
if(location.hash==="#update"){
 history.replaceState(null,"",location.pathname+location.search);
 (async()=>{
  const u=Shell.read("pixel-puppet:draft-update");Shell.write("pixel-puppet:draft-update",null);await resume.started;if(!u)return;
  if(commit(q=>L.repaint(q,u.palette,u.rows.flatMap(r=>Array.from(r,v=>parseInt(v,16))))))msg("描き直した絵を反映しました。部位と動きはそのまま使えます。");
 })();
}
