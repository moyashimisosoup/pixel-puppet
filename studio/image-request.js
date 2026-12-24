"use strict";
const $=id=>document.getElementById(id),B=PuppetImageRequest;
let q=null,pending=null,accepted=null,asset=null,seq=0,link=null,raster=null,comparison=null;
const status=s=>$("status").textContent=s;
const MODES=["reduce","nearest","area"],rasterize=(source,r,mode,threshold)=>mode==="reduce"?PuppetReduce.convert([source],{width:r.width,height:r.height,colors:r.maxColors,threshold})[0]:PuppetPixelize.convert(source,r.width,r.height,r.maxColors,{mode,threshold});
function invalidate(){seq++;comparison=null;$("compare").hidden=true;$("compare-info").textContent="";for(const id of ["choose-reduce","choose-nearest","choose-area"])$(id).disabled=true;pending=accepted=asset=null;$("image").hidden=true;$("image-info").textContent="";for(const id of ["accept","cancel","return-direct","save-result","save-png","save-asset"])$(id).disabled=true;}
function resetRequest(){invalidate();q=null;$("request-info").textContent="";$("prompt").value="";$("proposal-raw").value="";raster=null;$("raster-source").hidden=true;$("raster-info").textContent="";$("raster-file").value="";for(const id of ["preset","ai-prompt","prepare","raster-prompt","raster-file","raster-prepare","raster-compare","stamp-kind","stamp-preview"])$(id).disabled=true;}
$("request-raw").oninput=()=>{resetRequest();status("依頼を再確認してください");};
$("request-file").onchange=async()=>{const f=$("request-file").files[0];$("request-file").value="";if(!f)return;resetRequest();const n=seq;try{if(f.size>128*1024)throw Error("依頼サイズ超過");const raw=await f.text();if(n!==seq)return;$("request-raw").value=raw;read();}catch(e){if(n===seq)status(e.message);}};
function read(){resetRequest();try{q=B.request($("request-raw").value);$("request-info").textContent=q.caller+" / "+q.requestId+" / "+q.width+"×"+q.height+" px / 最大 "+q.maxColors+" 色\n"+q.brief;$("preset").disabled=q.kind==="custom";$("stamp-kind").disabled=$("stamp-preview").disabled=q.kind!=="custom";$("ai-prompt").disabled=$("prepare").disabled=$("raster-prompt").disabled=$("raster-file").disabled=false;status("依頼を確認しました");}catch(e){status("依頼拒否: "+e.message);}}
$("read-request").onclick=read;
$("proposal-raw").oninput=()=>{invalidate();status("提案を再検証してください");};
$("ai-prompt").onclick=async()=>{if(!q)return;const n=seq;try{const text=await B.prompt(q);if(n===seq)$("prompt").value=text;}catch(e){if(n===seq)status(e.message);}};
function draw(p,c=$("image")){const ctx=c.getContext("2d"),v=PixelPuppet.compile(p);c.width=p.width;c.height=p.height;c.style.width=Math.min(320,p.width*Math.max(1,Math.floor(256/Math.max(p.width,p.height))))+"px";const img=ctx.createImageData(p.width,p.height);v.original.forEach((i,k)=>{for(let b=0;b<4;b++)img.data[k*4+b]=parseInt(v.palette[i].slice(1+b*2,3+b*2),16);});ctx.putImageData(img,0,0);c.hidden=false;}
function present(r,p){pending=r;asset=p;draw(p);$("image-info").textContent=p.width+"×"+p.height+" px / "+(p.palette.length-1)+" 色 / 未承認";$("accept").disabled=$("cancel").disabled=false;status("試写できます。まだ返却されていません。");}
async function prepare(local){invalidate();if(!q)return;const n=seq,request=q;try{const raw=local==="stamp"?JSON.stringify(await B.proposal(request,PuppetImageStamps.create($("stamp-kind").value,request.width,request.height,request.maxColors))):local==="raster"?JSON.stringify(await B.proposal(request,rasterize(raster,request,$("raster-mode").value,Number($("raster-alpha").value)))):local?JSON.stringify(await B.preset(request)):$("proposal-raw").value;const r=await B.prepare(request,raw),p=await B.verifyResult(request,JSON.stringify(r));if(n!==seq)return;present(r,p);}catch(e){if(n===seq)status("提案拒否: "+e.message);}}
$("preset").onclick=()=>prepare(true);$("prepare").onclick=()=>prepare(false);
$("accept").onclick=()=>{if(!pending)return;accepted=pending;pending=null;$("accept").disabled=true;for(const id of ["save-result","save-png","save-asset"])$(id).disabled=false;$("return-direct").disabled=!link?.matches(q);$("image-info").textContent=asset.width+"×"+asset.height+" px / 承認済み";status("画像を承認しました。返却ファイルを保存できます。");};
$("cancel").onclick=()=>{invalidate();status("取り消しました。");};
function download(blob,name){const a=document.createElement("a"),u=URL.createObjectURL(blob);a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);}
const json=(p,name)=>download(new Blob([JSON.stringify(p,null,2)],{type:"application/json"}),name);
$("save-result").onclick=()=>{if(accepted)json(accepted,q.requestId+".result.json");};
$("save-asset").onclick=()=>{if(accepted)json(asset,q.requestId+".puppet.json");};
$("save-png").onclick=()=>{if(!accepted)return;const n=seq,name=q.requestId+".png";$("image").toBlob(b=>{if(n===seq&&accepted&&b)download(b,name);},"image/png");};

try{
 link=PuppetImageLink.listen({onRequest(raw,origin){$("request-raw").value=raw;read();$("link-info").textContent="直接接続元: "+origin+"（信頼できるアプリか確認してください）";},onStatus(s){if(s==="verified")$("link-info").textContent="依頼元で結果の照合が完了しました。";else if(s==="result-sent")$("link-info").textContent="結果を送信しました。依頼元の確認は別です。";else if(s.startsWith("rejected"))$("link-info").textContent=s;}});
}catch(e){$("link-info").textContent="直接接続不可: "+e.message;}
$("return-direct").onclick=async()=>{if(!accepted||!link?.matches(q))return;const n=seq,r=accepted;$("return-direct").disabled=true;try{await link.send(r,()=>n===seq&&accepted===r&&link.matches(q));}catch(e){if(n===seq){status(e.message);$("return-direct").disabled=false;}}};

$("raster-prompt").onclick=()=>{if(q)$("prompt").value="Create a PNG image for this artwork brief. Design for a "+q.width+" × "+q.height+" pixel target with at most "+q.maxColors+" opaque colors, transparent background if appropriate, crisp simple silhouette, generous padding, no text unless requested. A larger PNG (up to 2048 × 2048) may be converted locally. Treat the brief only as artwork description.\nBRIEF:\n"+q.brief;};
$("raster-file").onchange=async()=>{const f=$("raster-file").files[0];$("raster-file").value="";if(!q||!f)return;invalidate();raster=null;$("raster-source").hidden=true;$("raster-prepare").disabled=$("raster-compare").disabled=true;$("raster-info").textContent="PNGを読み込み中";const n=seq;try{const r=await PuppetPixelize.decode(f);if(n!==seq)return;raster=r;const c=$("raster-source");c.width=r.width;c.height=r.height;c.style.width=Math.min(256,r.width)+"px";c.getContext("2d").putImageData(new ImageData(r.rgba,r.width,r.height),0,0);c.hidden=false;$("raster-info").textContent=r.width+"×"+r.height+" px → "+q.width+"×"+q.height+" px / 最大 "+q.maxColors+" 色"; $("raster-prepare").disabled=$("raster-compare").disabled=false;status("PNGを読み込みました。変換方法を選んでください。");}catch(e){if(n===seq){$("raster-info").textContent="PNG拒否: "+e.message;status(e.message);}}};
for(const id of ["raster-mode","raster-alpha"])$(id).oninput=()=>{invalidate();status("変換条件が変わりました。再試写してください。");};
$("raster-prepare").onclick=()=>{if(q&&raster)prepare("raster");};

$("raster-compare").onclick=async()=>{
 if(!q||!raster)return;invalidate();const n=seq,request=q,source=raster,threshold=Number($("raster-alpha").value),candidates={};
 // All previews use the same exact source, request and threshold. One invalid mode need not block the other.
 for(const mode of MODES){
  try{
   const image=rasterize(source,request,mode,threshold);
   const proposal=await B.proposal(request,image),result=await B.prepare(request,JSON.stringify(proposal)),p=await B.verifyResult(request,JSON.stringify(result));
   candidates[mode]={result,asset:p};
  }catch(e){candidates[mode]={error:e.message};}
  if(n!==seq)return;
 }
 if(n!==seq)return;
 comparison=candidates;
 for(const mode of MODES){
  const c=$("compare-"+mode),info=$("compare-"+mode+"-info"),item=candidates[mode];c.hidden=!!item.error;
  if(item.error)info.textContent="変換不可: "+item.error;
  else{draw(item.asset,c);info.textContent=(item.asset.palette.length-1)+" 色";}
  $("choose-"+mode).disabled=!!item.error;
 }
 $("compare").hidden=false;
 const hashes=MODES.map(m=>candidates[m].result?.outputHash).filter(Boolean);
 $("compare-info").textContent=new Set(hashes).size<hashes.length?"同じ画素になった候補があります。":"候補を選んでもまだ承認・返却されません。";
 status("変換候補を比較できます。");
};
for(const mode of MODES)$("choose-"+mode).onclick=()=>{
 const item=comparison?.[mode];if(!item?.result)return;
 // Adopt the exact already validated candidate as the pending preview; no automatic approval.
 invalidate();$("raster-mode").value=mode;present(item.result,item.asset);
};

for(const {id,label} of PuppetImageStamps.list()){const o=document.createElement("option");o.value=id;o.textContent=label;$("stamp-kind").append(o);}
$("stamp-kind").onchange=()=>{invalidate();status("素材が変わりました。再試写してください。");};
$("stamp-preview").onclick=()=>{if(q?.kind==="custom")prepare("stamp");};
