"use strict";
// Export exact approved C08 raster frames as a portable project (no runtime dependency on the cat).
const build=require("../tests/fixtures/legacy-c08.cjs");
const engine=require("../src/core.js");
function project(){
 const old=build(),base=old.frame("idle",0),width=24,height=24;
 const rows=Array.from({length:height},(_,y)=>Array.from(base.slice(y*width,(y+1)*width),v=>v.toString(16)).join(""));
 const clips={};
 for(const name of old.poses)clips[name]={loop:name==="idle",returnToBase:true,frames:Array.from({length:6},(_,i)=>({ms:name==="idle"?800:120,ops:[engine.diff(base,old.frame(name,i),width)]}))};
 // An additional genuinely parametric animation demonstrates a whole-raster integer move.
 clips.hop={loop:false,returnToBase:true,frames:[0,-1,-3,-2,-1,0].map(dy=>({ms:120,ops:dy?[{type:"move",part:"all",dx:0,dy}]:[]}))};
 return {version:1,width,height,palette:["#00000000","#141414ff","#ffffffff"],rows,parts:{},locked:[],clips};
}
module.exports=project;
if(require.main===module){
 const [out,...rest]=process.argv.slice(2);
 if(!out||out.startsWith("-")||rest.length){console.error("Usage: node tools/build-fixture.cjs <new-output.json>\nWrites the C08 project to a new file. An existing file is never overwritten.");process.exitCode=1;}
 else try{require("node:fs").writeFileSync(out,JSON.stringify(project(),null,2)+"\n",{flag:"wx"});}
 catch(e){if(e.code!=="EEXIST")throw e;console.error("output file already exists: "+out);process.exitCode=1;}
}
