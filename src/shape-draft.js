/* Independent shape draft helpers. No mutation of approved source. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.PuppetShape=factory();})(globalThis,function(){
"use strict";
const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
function parse(text,w,h,colors){
 const p=JSON.parse(text||"[]");
 if(!int(w,1,128)||!int(h,1,128)||!int(colors,2,16)||!Array.isArray(p)||p.length>w*h)throw Error("invalid shape dimensions or pixels");
 const seen=new Set();
 for(const q of p){if(!Array.isArray(q)||q.length!==3||!int(q[0],0,w-1)||!int(q[1],0,h-1)||!int(q[2],1,colors-1))throw Error("invalid shape pixel");const k=q[1]*w+q[0];if(seen.has(k))throw Error("duplicate shape pixel");seen.add(k);}
 return p;
}
function stroke(p,w,h,colors,a,b,v){
 const pixels=parse(JSON.stringify(p),w,h,colors);
 if(![a,b].every(q=>Array.isArray(q)&&q.length===2&&int(q[0],0,w-1)&&int(q[1],0,h-1))||!int(v,0,colors-1))throw Error("invalid shape stroke");
 const map=new Map(pixels.map(q=>[q[1]*w+q[0],q]));
 let [x,y]=a,[x1,y1]=b,dx=Math.abs(x1-x),dy=-Math.abs(y1-y),sx=x<x1?1:-1,sy=y<y1?1:-1,err=dx+dy;
 for(;;){const k=y*w+x;if(v)map.set(k,[x,y,v]);else map.delete(k);if(x===x1&&y===y1)break;const e=2*err;if(e>=dy){err+=dy;x+=sx;}if(e<=dx){err+=dx;y+=sy;}}
 return [...map].sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
}
return Object.freeze({parse,stroke});
});
