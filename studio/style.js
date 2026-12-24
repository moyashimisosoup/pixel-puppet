"use strict";
const $=id=>document.getElementById(id),S=PuppetStyle,E=PixelPuppet,T=PuppetMessages.text,Shell=PuppetShell,POSES=["1枚目","別の向き"];
let sources=[null,null],keep=[[],[]],seq=0,loads=[0,0],candidates=[],selected=null,worker=null,drag=null;
const status=s=>$("status").textContent=s;
const profile=id=>modern().find(p=>p.id===id)||S.list().find(p=>p.id===id);
function modern(){
 const custom=$("size").value==="custom",width=Number(custom?$("width").value:$("size").value),height=Number(custom?$("height").value:$("size").value),side=Math.max(width,height),colors=side<24?8:side<48?12:15,margin=Number($("margin").value);
 const own=sources.map((s,i)=>s&&keep[i]).filter(Boolean),base={width,height,colors,margin,edge:"soft",keep:own};
 return [{...base,id:"natural",label:"標準"},{...base,id:"line",label:"線をはっきり残す",edge:"line"},{...base,id:"few",label:"色を少なくする",colors:Math.ceil(colors/2)}];
}
function reset(){seq++;worker?.terminate();worker=null;candidates=[];selected=null;$("candidates").replaceChildren();$("classic-candidates").replaceChildren();$("chosen").hidden=true;$("advice").textContent="";$("compare").disabled=!sources[0];}
function changed(){const had=candidates.length||worker;reset();if(had)status("設定を変えました。もう一度変換してください。");}
function raster(c,s){c.width=s.width;c.height=s.height;const ctx=c.getContext("2d"),img=ctx.createImageData(s.width,s.height);img.data.set(s.rgba);ctx.putImageData(img,0,0);c.hidden=false;}
const SOURCE=["source-front","source-rear"];
function showSource(i,extra){
 const s=sources[i],c=$(SOURCE[i]);c.hidden=!s;if(!s)return;raster(c,s);
 const g=c.getContext("2d"),unit=s.width/Math.max(1,c.clientWidth||320);
 for(const [x,y,w,h] of [...keep[i],...(extra?[extra]:[])]){g.lineWidth=5*unit;g.strokeStyle="#ffffffdd";g.strokeRect(x,y,w,h);g.lineWidth=2.5*unit;g.strokeStyle="#d9791a";g.strokeRect(x,y,w,h);}
}
function showKeep(){
 const n=keep.flat().length;$("keep-tools").hidden=!sources.some(Boolean);$("unmark").disabled=!n;
 $("keep-info").textContent=$("mark").getAttribute("aria-pressed")==="true"?"画像の上で、目や口を1つずつ囲んでください。":n?n+"か所を優先して残します。":"目や口などを囲むと、小さくしても残りやすくなります。";
}
function marking(on){$("mark").setAttribute("aria-pressed",String(on));$("sources").classList.toggle("marking",on);showKeep();}
$("mark").onclick=()=>marking($("mark").getAttribute("aria-pressed")!=="true");
$("unmark").onclick=()=>{const i=keep[1].length?1:0;keep[i].pop();showSource(i);changed();showKeep();};
SOURCE.forEach((id,i)=>{
 const c=$(id),at=e=>{const b=c.getBoundingClientRect(),s=sources[i],fit=(v,m)=>Math.max(0,Math.min(m,Math.round(v)));return [fit((e.clientX-b.left)*s.width/b.width,s.width),fit((e.clientY-b.top)*s.height/b.height,s.height)];};
 const box=([a,b],[x,y])=>[Math.min(a,x),Math.min(b,y),Math.abs(a-x),Math.abs(b-y)];
 c.onpointerdown=e=>{if(!$("sources").classList.contains("marking")||drag||!e.isPrimary||e.button!==0)return;e.preventDefault();if(keep[i].length>=16){status("囲めるのは、1枚につき16か所までです。");return;}drag={i,id:e.pointerId,from:at(e)};c.setPointerCapture(e.pointerId);};
 c.onpointermove=e=>{if(drag?.i===i&&drag.id===e.pointerId)showSource(i,box(drag.from,at(e)));};
 c.onpointerup=e=>{if(drag?.i!==i||drag.id!==e.pointerId)return;const b=box(drag.from,at(e));drag=null;if(b[2]>1&&b[3]>1){keep[i].push(b);changed();}showSource(i);showKeep();};
 c.onpointercancel=c.onlostpointercapture=()=>{if(drag?.i===i){drag=null;showSource(i);}};
});
function draw(c,p){const v=E.compile(p),rgba=new Uint8ClampedArray(p.width*p.height*4);v.original.forEach((i,k)=>{for(let b=0;b<4;b++)rgba[k*4+b]=parseInt(v.palette[i].slice(1+b*2,3+b*2),16);});raster(c,{width:p.width,height:p.height,rgba});c.style.width=($("native").checked?p.width:p.width*Math.max(1,Math.floor(192/Math.max(p.width,p.height))))+"px";}
for(const [i,id] of ["front","rear"].entries())$(id).onchange=async()=>{
 const f=$(id).files[0];$(id).value="";if(!f)return;const n=++loads[i];sources[i]=null;keep[i]=[];drag=null;reset();showSource(i);showKeep();$("info-"+id).textContent="読み込み中です";
 try{const s=await S.decode(f);if(n!==loads[i])return;sources[i]=s;$("info-"+id).textContent=s.width+"×"+s.height+" px";reset();showSource(i);showKeep();status("画像を読み込みました。");}
 catch(e){if(n===loads[i]){$("info-"+id).textContent="";status("読み込めませんでした: "+T(e));}}
};
$("clear").onclick=()=>{loads=loads.map(n=>n+1);sources=[null,null];keep=[[],[]];drag=null;SOURCE.forEach((_,i)=>showSource(i));for(const id of ["front","rear"])$("info-"+id).textContent="";reset();marking(false);status("画像を外しました。");};
function sized(){const p=modern()[0];$("custom").hidden=$("size").value!=="custom";$("small-note").hidden=Math.min(p.width,p.height)>32;changed();}
for(const id of ["size","width","height","margin"])$(id).onchange=sized;
$("alpha").onchange=$("tolerance").onchange=changed;
$("matte").onchange=()=>{$("tolerance").disabled=!$("matte").checked;changed();};
$("compare").onclick=()=>{
 if(!sources[0])return;
 if($("size").value==="custom"&&!["width","height"].every(id=>$(id).checkValidity()&&$(id).value!=="")){status("縦と横は、8〜128の整数で入力してください。");return;}
 marking(false);reset();status("変換しています。");
 const run=worker=new Worker("style-worker.js"),stop=()=>{run.terminate();if(worker===run)worker=null;};
 run.onmessage=({data})=>{if(worker!==run)return;if(data.done){stop();status(candidates.some(c=>c.assets)?"変換しました。使いたい絵を選んでください。":"変換できませんでした: "+T(candidates[0].error));return;}if("advice" in data){advise(data.advice);return;}candidates.push(data);addCard(data);};
 run.onerror=e=>{if(worker!==run)return;stop();status("変換できませんでした: "+T(e.message));};
 run.postMessage({sources:sources.filter(Boolean),matte:$("matte").checked,tolerance:Number($("tolerance").value),threshold:Number($("alpha").value),modern:modern()});
};
// Below two pixels an eye can no longer show how it looks.
function advise(a){if(a&&a.pixels<2)$("advice").textContent="この大きさでは、目のような小さな形が2画素より小さくなります。"+(a.size?"表情を残すには、"+a.size+" × "+a.size+"以上をおすすめします。":"顔のまわりを大きく切り抜いた画像を使うと、表情が残りやすくなります。");}
function choose(c){selected=c;$("chosen").hidden=false;const p=profile(c.id),a=c.assets[0];$("chosen-info").textContent=p.label+(p.size?"":" / "+a.width+" × "+a.height+" px");$("pose").replaceChildren();c.assets.forEach((_,i)=>$("pose").append(new Option(POSES[i],String(i))));$("pose").parentElement.hidden=c.assets.length<2;Shell.scales($("png-scale"),a.width,a.height);document.querySelectorAll(".card").forEach(el=>el.dataset.selected=String(el.dataset.id===c.id));status("絵を選びました。");}
function addCard(c){
 const p=profile(c.id),card=document.createElement("article"),h=document.createElement("h3");card.className="card";card.dataset.id=c.id;card.dataset.selected=String(selected===c);h.textContent=p.label;card.append(h);
 if(c.error){const t=document.createElement("p");t.textContent=T(c.error);card.append(t);}
 else{
  const row=document.createElement("div"),btn=document.createElement("button");row.className="poses";
  c.assets.forEach((a,i)=>{const figure=document.createElement("figure"),cv=document.createElement("canvas"),cap=document.createElement("figcaption");cv.setAttribute("role","img");cv.setAttribute("aria-label",p.label+" "+POSES[i]);draw(cv,a);cap.className="metrics";cap.textContent=(c.assets.length>1?POSES[i]+" / ":"")+c.metrics[i].usedColors+"色 / 1画素だけの点 "+PuppetReview.lone(a).length+"個";figure.append(cv,cap);row.append(figure);});
  btn.textContent="この絵を選ぶ";btn.setAttribute("aria-label",p.label+"の絵を選ぶ");btn.onclick=()=>choose(c);card.append(row,btn);
 }
 $(p.size?"classic-candidates":"candidates").append(card);
}
$("native").onchange=$("dark").onchange=()=>{for(const id of ["candidates","classic-candidates"]){$(id).replaceChildren();$(id).dataset.dark=String($("dark").checked);}candidates.forEach(addCard);};
const current=()=>selected?.assets[Number($("pose").value)],name=()=>selected.id+"-"+($("pose").value==="1"?"alternate":"original");
function download(blob,n){const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);}
$("save-json").onclick=()=>{const p=current();if(p)download(new Blob([JSON.stringify(p)],{type:"application/json"}),name()+".puppet.json");};
$("save-png").onclick=()=>{const p=current();if(!p)return;const k=Number($("png-scale").value),n=name()+(k===1?"":"-"+k+"x")+".png";Shell.savePNG(p,k,b=>{if(b)download(b,n);});};
// The work open on the other pages is saved there; this starts a new one.
function pass(key,page){const p=current();if(!p)return;try{Shell.write(Shell.PAIR,null);Shell.write(key,p);location.assign(page);}catch(e){status("移動できませんでした: "+T(e));}}
$("edit").onclick=()=>pass("pixel-puppet:draw-open","index.html#art");
$("motion").onclick=()=>pass("pixel-puppet:draft-transfer","motion.html#draft");
sized();showKeep();
