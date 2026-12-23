"use strict";
(async()=>{
 const E=window.PixelPuppet,$=id=>document.getElementById(id);
 let original,compiled,request=0,started=0;
 function draw(canvas,pixels,w,h,palette){
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext("2d"),image=ctx.createImageData(w,h);
  for(let i=0;i<pixels.length;i++){const c=palette[pixels[i]];for(let k=0;k<4;k++)image.data[i*4+k]=parseInt(c.slice(1+2*k,3+2*k),16);}
  ctx.putImageData(image,0,0);
 }
 function stop(){cancelAnimationFrame(request);request=0;}
 function display(i){const clip=compiled.clips[$("clip").value];$("frame").value=i;$("position").value=(i+1)+"/"+clip.frames.length;draw($("motion"),clip.frames[i].pixels,compiled.width,compiled.height,compiled.palette);}
 function choose(){stop();const c=compiled.clips[$("clip").value];$("frame").max=c.frames.length-1;display(0);}
 function apply(p){if(original&&JSON.stringify([p.width,p.height,p.palette,p.rows])!==JSON.stringify([original.width,original.height,original.palette,original.rows]))throw Error("原画変更は別プロジェクトとして扱います");const next=E.compile(p);stop();compiled=next;$("clip").replaceChildren(...Object.keys(next.clips).map(name=>{const option=document.createElement("option");option.value=name;option.textContent=name;return option;}));draw($("base"),next.original,next.width,next.height,next.palette);$("base").style.height="auto";$("motion").style.height="auto";choose();$("status").textContent="検証成功: "+Object.keys(next.clips).length+"動作";}
 function download(blob,name){const a=document.createElement("a"),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
 try{const response=await fetch(new URL("../examples/c08.json",document.currentScript.src));if(!response.ok)throw Error("fixture unavailable");original=await response.json();$("project").value=JSON.stringify(original,null,2);apply(original);}catch(e){$("status").textContent="読み込み失敗: "+e.message;return;}
 $("clip").onchange=choose;$("frame").oninput=()=>{stop();display(Number($("frame").value));};$("stop").onclick=()=>{stop();display(0);};
 $("play").onclick=()=>{stop();if(matchMedia("(prefers-reduced-motion: reduce)").matches){display(0);return;}started=performance.now();const c=compiled.clips[$("clip").value],total=c.frames.reduce((n,f)=>n+f.ms,0);function tick(now){display(E.sample(c,now-started));if(c.loop||now-started<total)request=requestAnimationFrame(tick);else request=0;}request=requestAnimationFrame(tick);};
 $("apply").onclick=()=>{try{apply(JSON.parse($("project").value));}catch(e){$("status").textContent="検証失敗: "+e.message;}};
 $("reset").onclick=()=>{$("project").value=JSON.stringify(original,null,2);apply(original);};
 $("save").onclick=()=>{try{const p=JSON.parse($("project").value);E.compile(p);download(new Blob([JSON.stringify(p,null,2)],{type:"application/json"}),"project.json");}catch(e){$("status").textContent="検証失敗: "+e.message;}};
 $("export").onclick=()=>{const a=E.atlas(compiled),c=document.createElement("canvas");draw(c,a.pixels,a.width,a.height,compiled.palette);c.toBlob(b=>{if(b)download(b,"sprites.png");/* WebKit drops one of two back-to-back downloads. */setTimeout(()=>download(new Blob([JSON.stringify(a.metadata,null,2)],{type:"application/json"}),"sprites.json"),400);},"image/png");};
})();
