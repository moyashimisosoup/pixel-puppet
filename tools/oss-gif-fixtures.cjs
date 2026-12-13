"use strict";
const fs=require('node:fs'),path=require('node:path'),E=require('../src/core.js'),G=require('../src/gif.js');
// Synthetic-only, new output directory. No source asset, external request or installation.
function generate(out){
 fs.mkdirSync(out);const cases=[];
 for(const [name,w,h,loop] of [['small-loop',8,8,true],['large-once',128,128,false],['black-loop',16,16,true]]){
  const palette=['#00000000','#000000ff','#34493fff','#e5b86aff','#ffffffff'];
  const rows=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>x>=2&&x<w-2&&y>=2&&y<h-2?String(1+((x+y)%4)):'0').join(''));
  const p={version:1,width:w,height:h,palette,rows,parts:{},locked:[],clips:{motion:{loop,returnToBase:true,frames:[{ms:17,ops:[{type:'patch',pixels:[[0,0,1],[2,2,0]]}]},{ms:34,ops:[{type:'patch',pixels:[[0,1,3],[3,3,0]]}]},{ms:103,ops:[]}]}}};
  const c=E.compile(p),g=G.encode(p,'motion');fs.writeFileSync(path.join(out,name+'.gif'),g.bytes,{flag:'wx'});
  cases.push({name,width:w,height:h,loop,palette,delays:g.delays,pixels:c.clips.motion.frames.map(f=>[...f.pixels]),bytes:g.bytes.length});
 }
 fs.writeFileSync(path.join(out,'expected.json'),JSON.stringify(cases),{flag:'wx'});return cases;
}
if(require.main===module){if(process.argv.length!==3)throw Error('usage: node tools/oss-gif-fixtures.cjs NEW_DIRECTORY');generate(process.argv[2]);}
module.exports={generate};
