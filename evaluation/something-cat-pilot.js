/* E28a isolation adapter for APP-041 fixed-version evaluation only. Never installed on live app. */
(function(root){"use strict";
function create(host){
 if(!host||!root.Puppet||!root.PixelPuppet)throw Error("pilot dependencies missing");
 const assets=new Map(),media=root.matchMedia("(prefers-reduced-motion: reduce)");
 let active=null,closed=false;
 function cleanup(){
  if(!active)return;const a=active;active=null;
  a.player.destroy();a.canvas.remove();a.fallback.style.display=a.display;
 }
 function syncMotion(){
  if(!active)return;
  if(media.matches||active.node.classList.contains("departing"))active.player.stop();
  else if(active.player.snapshot().clip===null)active.player.play(active.clip,{restart:true});
 }
 function reconcile(){
  if(closed)return;
  const node=host.querySelector("button.environment-object"),entry=node&&assets.get(node.dataset.kind);
  if(active&&(!node||node!==active.node||entry!==active.entry||!host.contains(active.node)))cleanup();
  if(active){syncMotion();return;}
  if(!node||!entry||node.classList.contains("departing"))return;
  const fallback=node.querySelector("svg");if(!fallback)return;
  const canvas=document.createElement("canvas");canvas.setAttribute("aria-hidden","true");canvas.dataset.pixelPilot="1";
  let player=null;
  try{
   player=root.Puppet.create(entry.project);node.append(canvas);player.mount(canvas,{scale:1});
   canvas.style.display="block";canvas.style.width="100%";canvas.style.height="auto";canvas.style.pointerEvents="none";
   if(node.dataset.side==="right")canvas.style.transform="scaleX(-1)";
   active={node,entry,player,canvas,fallback,display:fallback.style.display,clip:entry.clip};
   fallback.style.display="none";syncMotion();
  }catch(e){player?.destroy();canvas.remove();if(active)cleanup();}
 }
 const observer=new MutationObserver(reconcile);
 observer.observe(host,{childList:true,subtree:true,attributes:true,attributeFilter:["class"]});
 media.addEventListener("change",syncMotion);
 function install(kind,project,clip){
  if(closed||typeof kind!=="string"||!kind||!Object.hasOwn(root.PixelPuppet.compile(project).clips,clip))throw Error("invalid pilot asset");
  assets.set(kind,{project:JSON.parse(JSON.stringify(project)),clip});reconcile();
 }
 function destroy(){closed=true;observer.disconnect();media.removeEventListener("change",syncMotion);cleanup();assets.clear();}
 return Object.freeze({install,destroy,snapshot:()=>active?{kind:active.node.dataset.kind,clip:active.clip,state:active.player.snapshot(),canvasConnected:active.canvas.isConnected}:null});
}
root.PixelSomethingCatPilot=Object.freeze({create});
})(globalThis);
