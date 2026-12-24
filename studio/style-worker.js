/* Converts away from the page, so that large pictures do not freeze it. Each result is sent as soon as it is ready. */
"use strict";
importScripts("../src/core.js","../src/pixelize.js","../src/style-convert.js","../src/reduce.js");
const S=PuppetStyle,asset=(image,width,height)=>({version:1,width,height,palette:image.palette,rows:image.rows,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}});
onmessage=({data:{sources,matte,tolerance,threshold,modern}})=>{
 let inputs,refused;try{inputs=matte?sources.map(s=>S.removeMatte(s,tolerance)):sources;}catch(e){refused=e.message;}
 const send=(id,make)=>{let out;if(refused)out={id,error:refused};else try{const assets=make();out={id,assets,metrics:assets.map(S.audit)};}catch(e){out={id,error:e.message};}postMessage(out);};
 for(const {id,...options} of modern)send(id,()=>PuppetReduce.convert(inputs,{...options,threshold}).map(i=>asset(i,options.width,options.height)));
 // Only advice: the pictures are there without it.
 if(!refused)try{postMessage({advice:PuppetReduce.advise(inputs,{width:modern[0].width,height:modern[0].height,margin:modern[0].margin,threshold})});}catch{}
 for(const {id} of S.list())send(id,()=>S.candidate(inputs,id,threshold).assets);
 postMessage({done:true});
};
