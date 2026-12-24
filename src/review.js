/* Looks at a finished drawing: single pixels, what changed since another version, and whole-number enlargement. Never judges it. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.PuppetReview=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const SIDE=1024,MOST=16;
// image: {width,height,palette,pixels} as in a draft, or an asset with rows. Fully transparent colors are all the same.
function colors(image){
 const {width:w,height:h,palette}=image||{},pixels=image?.pixels??image?.rows?.flatMap?.(r=>Array.from(r,c=>parseInt(c,16)));
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||!Array.isArray(palette)||pixels?.length!==w*h)throw Error("invalid image");
 const list=palette.map(c=>{const v=parseInt(c.slice(1),16);return v&255?v:0;});
 return Array.from(pixels,i=>{if(!(i in list))throw Error("invalid image");return list[i];});
}
// Positions of opaque pixels with no pixel of the same color on any of the eight sides.
function lone(image){
 const v=colors(image),{width:w,height:h}=image,out=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const c=v[y*w+x];if(!c)continue;let same=false;
  for(let Y=Math.max(0,y-1);Y<=Math.min(h-1,y+1);Y++)for(let X=Math.max(0,x-1);X<=Math.min(w-1,x+1);X++)if((X!==x||Y!==y)&&v[Y*w+X]===c)same=true;
  if(!same)out.push(y*w+x);
 }
 return out;
}
// What is different in b, by color and not by palette number. null: the sizes differ.
function compare(a,b){
 const p=colors(a),q=colors(b);if(a.width!==b.width||a.height!==b.height)return null;
 const added=[],removed=[],recolored=[];q.forEach((c,i)=>{if(c!==p[i])(p[i]?c?recolored:removed:added).push(i);});
 return {added,removed,recolored};
}
// Whole-number sizes whose longer side stays within 1024. The original size is always possible.
const fits=(w,h,n)=>Number.isInteger(n)&&n>=1&&n<=MOST&&(n===1||Math.max(w,h)*n<=SIDE);
const scales=(w,h)=>Array.from({length:MOST},(_,i)=>i+1).filter(n=>fits(w,h,n));
function enlarge(image,n){
 const v=colors(image),{width:w,height:h}=image;if(!fits(w,h,n))throw Error("invalid scale");
 const W=w*n,H=h*n,rgba=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c=v[Math.floor(y/n)*w+Math.floor(x/n)],i=(y*W+x)*4;rgba[i]=c>>>24;rgba[i+1]=c>>>16&255;rgba[i+2]=c>>>8&255;rgba[i+3]=c&255;}
 return {width:W,height:H,rgba};
}
return Object.freeze({lone,compare,fits,scales,enlarge});
});
