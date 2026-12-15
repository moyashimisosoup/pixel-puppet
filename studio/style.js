"use strict";
const $=id=>document.getElementById(id),S=PuppetStyle,E=PixelPuppet;
let sources=[null,null],seq=0,loads=[0,0],candidates=[],selected=null;
const status=s=>$("status").textContent=s;
function reset(){seq++;candidates=[];selected=null;$("candidates").replaceChildren();$("chosen").hidden=true;$("compare").disabled=!sources[0];}
function raster(c,s){c.width=s.width;c.height=s.height;const ctx=c.getContext("2d"),img=ctx.createImageData(s.width,s.height);img.data.set(s.rgba);ctx.putImageData(img,0,0);c.hidden=false;}
function draw(c,p){const v=E.compile(p),rgba=new Uint8ClampedArray(p.width*p.height*4);v.original.forEach((i,k)=>{for(let b=0;b<4;b++)rgba[k*4+b]=parseInt(v.palette[i].slice(1+b*2,3+b*2),16);});raster(c,{width:p.width,height:p.height,rgba});c.style.width=($("native").checked?p.width:128)+"px";}
for(const [i,id] of ["front","rear"].entries())$(id).onchange=async()=>{
 const f=$(id).files[0];$(id).value="";if(!f)return;const n=++loads[i];sources[i]=null;reset();$("source-"+id).hidden=true;$("info-"+id).textContent="読込中";
 try{const s=await S.decode(f);if(n!==loads[i])return;sources[i]=s;raster($("source-"+id),s);$("info-"+id).textContent=s.width+"×"+s.height+" px";reset();status("原画を読み込みました。");}
 catch(e){if(n===loads[i]){$("info-"+id).textContent="";status("読込拒否: "+e.message);}}
};
$("clear").onclick=()=>{loads=loads.map(n=>n+1);sources=[null,null];for(const id of ["front","rear"]){$("source-"+id).hidden=true;$("info-"+id).textContent="";}reset();status("原画を解除しました。");};
$("alpha").onchange=$("tolerance").onchange=()=>{reset();status("透過条件を変更しました。再生成してください。");};
$("matte").onchange=()=>{$("tolerance").disabled=!$("matte").checked;reset();status("背景処理を変更しました。再生成してください。");};
$("compare").onclick=()=>{if(!sources[0])return;reset();candidates=S.compare(sources.filter(Boolean),Number($("alpha").value),{matte:$("matte").checked,tolerance:Number($("tolerance").value)});render();status("比較候補を生成しました。");};
function choose(c){selected=c;$("chosen").hidden=false;$("chosen-info").textContent=S.list().find(p=>p.id===c.id).label;$("pose").replaceChildren();c.assets.forEach((p,i)=>{const o=document.createElement("option");o.value=i;o.textContent=i?"別の姿":"原画の姿";$("pose").append(o);});document.querySelectorAll(".card").forEach(el=>el.dataset.selected=String(el.dataset.id===c.id));status("候補を選択しました。未納品です。");}
function render(){
 const host=$("candidates");host.replaceChildren();host.dataset.dark=String($("dark").checked);
 for(const c of candidates){
  const p=S.list().find(p=>p.id===c.id),card=document.createElement("article");card.className="card";card.dataset.id=c.id;card.dataset.selected=String(selected===c);
  const h=document.createElement("h3");h.textContent=p.label;card.append(h);
  if(c.error){const t=document.createElement("p");t.textContent=c.error;card.append(t);}
  else{const row=document.createElement("div");row.className="poses";c.assets.forEach((a,i)=>{const figure=document.createElement("figure"),cv=document.createElement("canvas"),cap=document.createElement("figcaption");cv.setAttribute("aria-label",p.label+" "+(i?"別の姿":"原画の姿"));draw(cv,a);const m=c.metrics[i];cap.className="metrics";cap.textContent=(i?"別の姿":"原画の姿")+" / "+m.usedColors+"色 / 孤立 "+m.isolated+" / 領域 "+m.components;figure.append(cv,cap);row.append(figure);});card.append(row);const btn=document.createElement("button");btn.textContent="この候補を選ぶ";btn.onclick=()=>choose(c);card.append(btn);}
  host.append(card);
 }
}
$("native").onchange=$("dark").onchange=render;
const current=()=>selected?.assets[Number($("pose").value)],name=()=>selected.id+"-"+($("pose").value==="1"?"alternate":"original");
function download(blob,n){const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);}
$("save-json").onclick=()=>{const p=current();if(p)download(new Blob([JSON.stringify(p)],{type:"application/json"}),name()+".puppet.json");};
$("save-png").onclick=()=>{const p=current();if(!p)return;const c=document.createElement("canvas"),n=name()+".png";draw(c,p);c.toBlob(b=>{if(b)download(b,n);},"image/png");};
$("motion").onclick=()=>{const p=current();if(!p||!confirm("選択した新規原画をMotion Studioへ渡します。元画像や別候補は引き継がれません。必要なら先に保存してください。"))return;try{sessionStorage.setItem("pixel-puppet:draft-transfer",JSON.stringify(p));location.assign("motion.html#draft");}catch(e){status("転送失敗: "+e.message);}};
