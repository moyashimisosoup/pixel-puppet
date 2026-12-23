/* Mini Studio draft editor; source projects never mutated. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./core.js"));else root.PuppetDraft=factory(root.PixelPuppet);})(globalThis,function(E){
"use strict";
const fail=m=>{throw Error(m);};
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const color=v=>typeof v==="string"&&/^#[0-9a-f]{6}ff$/i.test(v);
const copy=s=>({width:s.width,height:s.height,palette:s.palette.slice(),pixels:s.pixels.slice()});
function blank(w=16,h=16){
 if(!int(w,1,128)||!int(h,1,128))fail("dimensions must be 1..128");
 return {width:w,height:h,palette:["#00000000","#283b36ff","#8aa698ff","#eadfc6ff","#bd6f72ff"],pixels:new Uint8Array(w*h)};
}
function encode(s){
 const rows=Array.from({length:s.height},(_,y)=>Array.from(s.pixels.subarray(y*s.width,(y+1)*s.width),v=>v.toString(16)).join(""));
 return {width:s.width,height:s.height,palette:s.palette.slice(),rows};
}
const exact=(o,keys)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
function decode(s){
 if(!exact(s,["width","height","palette","rows"]))fail("invalid drawing snapshot");
 const c=E.compile({version:1,...s,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}});
 return {width:c.width,height:c.height,palette:c.palette,pixels:c.original};
}
function create(w=16,h=16){
 let s=blank(w,h),undo=[],redo=[],pending=null,revision=0,mirror=false;
 function ready(){if(pending)fail("finish stroke first");}
 function remember(before){undo.push(before);if(undo.length>64)undo.shift();redo=[];revision++;}
 function equal(a,b){return a.width===b.width&&a.height===b.height&&a.palette.join()===b.palette.join()&&a.pixels.every((v,i)=>v===b.pixels[i]);}
 function transact(f){ready();const before=copy(s);try{f();}catch(e){s=before;throw e;}if(!equal(before,s))remember(before);}
 function coord(x,y){if(!int(x,0,s.width-1)||!int(y,0,s.height-1))fail("coordinate out of bounds");return y*s.width+x;}
 function valid(v){if(!int(v,0,s.palette.length-1))fail("unknown palette index");}
 function line(x0,y0,x1,y1,v){
  coord(x0,y0);coord(x1,y1);valid(v);
  let dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1,err=dx+dy;
  for(;;){s.pixels[y0*s.width+x0]=v;if(mirror)s.pixels[y0*s.width+s.width-1-x0]=v;if(x0===x1&&y0===y1)break;const e=2*err;if(e>=dy){err+=dy;x0+=sx;}if(e<=dx){err+=dx;y0+=sy;}}
 }
 const api={
 snapshot(){return copy(s);},
 history(){return {undo:undo.length,redo:redo.length,stroke:!!pending};},
 // Changes whenever the drawing or its history changes. Never decreases.
 revision(){return revision;},
 workspace(){ready();return {version:1,current:encode(s),undo:undo.map(encode),redo:redo.map(encode)};},
 restoreWorkspace(v){
  ready();
  if(!exact(v,["version","current","undo","redo"])||v.version!==1||!Array.isArray(v.undo)||!Array.isArray(v.redo)||v.undo.length+v.redo.length>64)fail("invalid drawing workspace");
  // Decode every snapshot before replacing any live state.
  const next=decode(v.current),u=v.undo.map(decode),r=v.redo.map(decode);
  s=next;undo=u;redo=r;revision++;
 },
 reset(w,h){transact(()=>{s=blank(w,h);});},
 // Explicit fork: only base pixels/palette; motion, parts and locks do not carry over.
 fork(project){const c=E.compile(project);transact(()=>{s={width:c.width,height:c.height,palette:c.palette.slice(),pixels:c.original.slice()};});},
 begin(){ready();pending=copy(s);},
 stroke(x0,y0,x1,y1,v){if(!pending)fail("begin stroke first");line(x0,y0,x1,y1,v);},
 end(){if(!pending)return;const before=pending;pending=null;if(!equal(before,s))remember(before);},
 cancel(){if(pending){s=pending;pending=null;}},
 paint(x,y,v){transact(()=>line(x,y,x,y,v));},
 line(x0,y0,x1,y1,v){transact(()=>line(x0,y0,x1,y1,v));},
 rect(x0,y0,x1,y1,v){transact(()=>{coord(x0,y0);coord(x1,y1);valid(v);line(x0,y0,x1,y0,v);line(x1,y0,x1,y1,v);line(x1,y1,x0,y1,v);line(x0,y1,x0,y0,v);});},
 fill(x,y,v){transact(()=>{coord(x,y);valid(v);for(const i of new Set([y*s.width+x,...(mirror?[y*s.width+s.width-1-x]:[])])){const old=s.pixels[i];if(old===v)continue;const q=[i];s.pixels[i]=v;
  for(let k=0;k<q.length;k++){const p=q[k],px=p%s.width,py=Math.floor(p/s.width);for(const j of [px>0?p-1:-1,px<s.width-1?p+1:-1,py>0?p-s.width:-1,py<s.height-1?p+s.width:-1])if(j>=0&&s.pixels[j]===old){s.pixels[j]=v;q.push(j);}}
 }});},
 // Draws, erases and fills on both halves while on. Not part of the saved work.
 setMirror(on){ready();mirror=!!on;},
 // Within begin()/end(): shows the cells moved from where they were at begin(). Transparent cells never cover others.
 shift(cells,dx,dy,keep=false){
  if(!pending)fail("begin stroke first");
  const from=[...cells];if(!Number.isInteger(dx)||!Number.isInteger(dy)||from.some(i=>!int(i,0,pending.pixels.length-1)))fail("invalid selection");
  s=copy(pending);if(!keep)for(const i of from)s.pixels[i]=0;
  for(const i of from){const v=pending.pixels[i],x=i%s.width+dx,y=Math.floor(i/s.width)+dy;if(v&&x>=0&&y>=0&&x<s.width&&y<s.height)s.pixels[y*s.width+x]=v;}
 },
 erase(cells){const from=[...cells];if(from.some(i=>!int(i,0,s.pixels.length-1)))fail("invalid selection");transact(()=>{for(const i of from)s.pixels[i]=0;});},
 pick(x,y){return s.pixels[coord(x,y)];},
 flip(axis){if(axis!=="x"&&axis!=="y")fail("invalid axis");transact(()=>{const src=s.pixels.slice();for(let y=0;y<s.height;y++)for(let x=0;x<s.width;x++)s.pixels[y*s.width+x]=src[(axis==="y"?s.height-1-y:y)*s.width+(axis==="x"?s.width-1-x:x)];});},
 addColor(v){if(!color(v))fail("invalid opaque color");v=v.toLowerCase();let i=s.palette.findIndex(c=>c.toLowerCase()===v);if(i>=0)return i;transact(()=>{if(s.palette.length>=16)fail("palette full");s.palette.push(v);});return s.palette.length-1;},
 setColor(i,v){if(!int(i,1,s.palette.length-1)||!color(v))fail("invalid palette change");transact(()=>{s.palette[i]=v.toLowerCase();});},
 undo(){ready();if(undo.length){redo.push(copy(s));s=undo.pop();revision++;}},
 redo(){ready();if(redo.length){undo.push(copy(s));s=redo.pop();revision++;}},
 asset(){ready();const rows=[];for(let y=0;y<s.height;y++)rows.push(Array.from(s.pixels.subarray(y*s.width,(y+1)*s.width),v=>v.toString(16)).join(""));
  const p={version:1,width:s.width,height:s.height,palette:s.palette.slice(),rows,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}};E.compile(p);return p;},
 };
 return api;
}
return Object.freeze({create});
});
