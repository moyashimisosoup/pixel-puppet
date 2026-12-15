"use strict";
const $=id=>document.getElementById(id),A=PuppetAnimationRequest,S=PuppetAnimationStamps,E=PixelPuppet;
let q=null,pending=null,accepted=null,project=null,compiled=null,player=null,link=null,seq=0,fi=0,editor=null;
const status=s=>$("status").textContent=s;
const controls=["clip","play","stop","prev","next","accept","cancel","return-direct","save-result","save-asset","save-gif"];
function stop(){player?.destroy();player=null;}
function invalidate(){seq++;editor?.dispose();editor=null;$("editor-status").textContent="";stop();pending=accepted=project=compiled=null;fi=0;$("preview").hidden=true;$("clip").replaceChildren();$("summary").textContent=$("frame-info").textContent="";for(const id of controls)$(id).disabled=true;}
function reset(){invalidate();q=null;$("request-info").textContent=$("template-info").textContent="";$("template").replaceChildren();for(const id of ["template","generate","asset-file","editor-open"])$(id).disabled=true;}
function read(){reset();try{q=A.request($("request-raw").value);$("request-info").textContent=q.caller+" / "+q.requestId+" / "+q.width+"×"+q.height+" px / 最大 "+q.maxColors+" 色\n"+q.brief+"\n"+q.motions.map(m=>m.name+" ("+(m.loop?"ループ":"1回")+")").join("、");
 for(const s of S.list().filter(s=>q.motions.every(m=>s.motions.includes(m.name))&&(s.id!=="practice-cat"||q.width===16&&q.height===16&&q.maxColors>=3))){const o=document.createElement("option");o.value=s.id;o.textContent=s.label;$("template").append(o);}
 $("template").disabled=$("generate").disabled=!$("template").options.length;$("asset-file").disabled=$("editor-open").disabled=false;
 $("template-info").textContent=$("generate").disabled?"対応する内蔵素材がありません。Motion Studioから素材を読み込んでください。":"条件に合うひな形を選べます。";status("依頼を確認しました");}catch(e){status("依頼拒否: "+e.message);}}
$("request-raw").oninput=()=>{reset();status("依頼を再確認してください");};$("read-request").onclick=read;
$("request-file").onchange=async()=>{const f=$("request-file").files[0];$("request-file").value="";if(!f)return;reset();const n=seq;try{if(f.size>A.limit)throw Error("サイズ超過");const raw=await f.text();if(n!==seq)return;$("request-raw").value=raw;read();}catch(e){if(n===seq)status(e.message);}};
function frame(){stop();const cl=compiled?.clips[$("clip").value];if(!cl)return;fi=Math.min(fi,cl.frames.length-1);const f=cl.frames[fi],c=$("preview"),ctx=c.getContext("2d");c.width=project.width;c.height=project.height;c.style.width=Math.min(320,project.width*Math.max(1,Math.floor(240/Math.max(project.width,project.height))))+"px";const img=ctx.createImageData(c.width,c.height);f.pixels.forEach((v,i)=>{for(let b=0;b<4;b++)img.data[i*4+b]=parseInt(compiled.palette[v].slice(1+b*2,3+b*2),16);});ctx.putImageData(img,0,0);c.hidden=false;$("frame-info").textContent=(fi+1)+"/"+cl.frames.length+" コマ / "+f.ms+" ms";$("prev").disabled=fi===0;$("next").disabled=fi===cl.frames.length-1;}
async function candidate(get){invalidate();if(!q)return;const n=seq,request=q;try{const r=await get(request),p=await A.verifyResult(request,JSON.stringify(r));if(n!==seq)return;pending=r;project=p;compiled=E.compile(p);
 for(const m of request.motions){const o=document.createElement("option");o.value=m.name;o.textContent=m.name;$("clip").append(o);}
 $("summary").textContent=Object.entries(compiled.clips).map(([name,c])=>name+" / "+c.frames.length+" コマ / "+c.frames.reduce((s,f)=>s+f.ms,0)+" ms / "+(c.loop?"ループ":"1回")).join("\n");
 for(const id of ["clip","play","stop","accept","cancel"])$(id).disabled=false;frame();status("試写できます。まだ返却されていません。");}catch(e){if(n===seq)status("制作拒否: "+e.message);}}
$("template").onchange=()=>{invalidate();status("素材が変わりました。再試写してください。");};
$("generate").onclick=()=>candidate(request=>S.create(request,$("template").value));
$("asset-file").onchange=()=>{const f=$("asset-file").files[0];$("asset-file").value="";if(!f||!q)return;candidate(async request=>{if(f.size>A.limit)throw Error("素材サイズ超過");return A.prepare(request,JSON.parse(await f.text()));});};
$("clip").onchange=()=>{fi=0;frame();};$("prev").onclick=()=>{fi--;frame();};$("next").onclick=()=>{fi++;frame();};
$("play").onclick=()=>{if(!project)return;stop();player=Puppet.create(project);player.mount($("preview"),{scale:Math.max(1,Math.min(12,Math.floor(240/Math.max(project.width,project.height))))}).play($("clip").value);$("frame-info").textContent="再生中（動き軽減設定に対応）";};
$("stop").onclick=()=>frame();
$("accept").onclick=()=>{if(!pending)return;accepted=pending;pending=null;$("accept").disabled=true;for(const id of ["save-result","save-asset","save-gif"])$(id).disabled=false;$("return-direct").disabled=!link?.matches(q);status("動作セットを承認しました。返却できます。");};
$("cancel").onclick=()=>{invalidate();status("取り消しました。");};
function download(blob,name){const a=document.createElement("a"),u=URL.createObjectURL(blob);a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);}
const json=(p,name)=>download(new Blob([JSON.stringify(p)],{type:"application/json"}),name);
$("save-result").onclick=()=>{if(accepted)json(accepted,q.requestId+".animation.json");};$("save-asset").onclick=()=>{if(accepted)json(project,q.requestId+".puppet.json");};
$("save-gif").onclick=()=>{if(accepted){try{const name=$("clip").value,g=PuppetGIF.encode(project,name);download(new Blob([g.bytes],{type:"image/gif"}),q.requestId+"-"+name+".gif");}catch(e){status(e.message);}}};
try{link=PuppetImageLink.listen({onRequest(raw,origin){$("request-raw").value=raw;read();$("link-info").textContent="直接接続元: "+origin;},onStatus(s){if(s==="verified")$("link-info").textContent="依頼元で結果の照合が完了しました。";else if(s==="result-sent")$("link-info").textContent="結果を送信しました。";}},A);}catch(e){$("link-info").textContent=e.message;}
$("return-direct").onclick=async()=>{if(!accepted||!link?.matches(q))return;const n=seq,r=accepted;$("return-direct").disabled=true;try{await link.send(r,()=>seq===n&&accepted===r&&link.matches(q));}catch(e){if(seq===n){status(e.message);$("return-direct").disabled=false;}}};
window.addEventListener("pagehide",()=>{stop();link?.dispose();});

$("editor-open").onclick=()=>{
 if(!q)return;invalidate();const n=seq,request=q;
 try{
  editor=PuppetImageLink.connect(request,new URL("motion.html",location.href).href,{
   onResult(_p,r){if(seq===n&&q===request)candidate(()=>r);},
   onStatus(s){if(seq!==n)return;$("editor-status").textContent=s==="opened"?"Motion Studioを開きました。":s==="request-sent"?"依頼を渡しました。編集結果を戻してください。":s==="verified"?"編集結果を照合しました。":s;}
  },A);
 }catch(e){$("editor-status").textContent=e.message;}
};
window.addEventListener("pagehide",()=>editor?.dispose());
