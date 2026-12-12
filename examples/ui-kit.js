"use strict";
const $=id=>document.getElementById(id);
const source=Uint8Array.from("0111012221122211222101110",v=>Number(v)),palette=["#00000000","#34493fff","#e5e8d5ff"];
function frame(){const w=Number($("frame-width").value);PuppetUI.paint($("frame"),PuppetUI.nineSlice(source,5,5,w,12,[2,2,2,2]),w,12,palette,4);$("frame-info").textContent=w+" × 12 px";}
$("frame-width").oninput=frame;frame();
let points=30;
const sprite=Puppet.create({version:1,width:5,height:5,palette:["#00000000","#b59045ff"],rows:["00000","00100","01110","00100","00000"],clips:{flash:{loop:false,returnToBase:true,frames:[{ms:80,ops:[]},{ms:100,ops:[{type:"patch",pixels:[[2,0,1],[0,2,1],[4,2,1],[2,4,1]]}]},{ms:100,ops:[]}]}}});
sprite.mount("#spark",{scale:5});
$("add").onclick=()=>{points=Math.min(100,points+10);$("meter").value=points;$("value").value=points;$("reaction").textContent=points===100?"達成！":"小さな一歩！";if($("sound").checked)sprite.play("flash",{restart:true});};$("sound").onchange=()=>{if(!$("sound").checked)sprite.stop();};
addEventListener("pagehide",e=>{if(!e.persisted)sprite.destroy();});
