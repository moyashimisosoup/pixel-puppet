/* Joint underlay: hides gaps that open where parts meet. Authoring only; the v2 format is unchanged. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./core.js"),require("./layers.js"));else root.PuppetWeld=factory(root.PixelPuppet,root.PuppetLayers);})(globalThis,function(E,L){
"use strict";
const fail=m=>{throw Error(m);},int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const REACH=4;
/*
 * Under each part pixel within `radius` of a different part (or of the plain base), paints the color of the nearest
 * such pixel into the base image. Existing underlay is never replaced. The rest image stays the original because the
 * part itself covers every painted pixel. Details that lie inside a part, such as eyes on a face, do not lend their
 * color to it; the part's own color is used next to them. layerIds limits the parts that receive an underlay.
 */
function plan(p,{radius=1,layerIds}={}){
 if(!int(radius,1,4))fail("invalid weld radius");
 const original=E.compile(L.compile(p)).original,w=p.width,h=p.height,owner=new Array(w*h).fill(null);
 if(layerIds!==undefined&&(!Array.isArray(layerIds)||layerIds.some(k=>!p.layers.some(l=>l.id===k))))fail("unknown layer");
 for(const l of p.layers)for(const [x,y] of l.pixels)owner[y*w+x]=l.id;
 const around=new Map(p.layers.map(l=>[l.id,new Set(l.pixels.flatMap(([x,y])=>[[x-1,y],[x+1,y],[x,y-1],[x,y+1]].map(([X,Y])=>X<0||Y<0||X>=w||Y>=h||!original[Y*w+X]?"":owner[Y*w+X]===null?"base":owner[Y*w+X])).filter(k=>k!==l.id))]));
 const inside=(detail,part)=>detail!==null&&around.get(detail).size===1&&around.get(detail).has(part);
 const cells=[];
 for(let i=0;i<w*h;i++){
  if(owner[i]===null||(layerIds&&!layerIds.includes(owner[i])))continue;
  const x=i%w,y=(i-x)/w;if(p.baseRows[y][x]!=="0")continue;
  let color=0,best=Infinity;
  for(let Y=Math.max(0,y-radius);Y<=Math.min(h-1,y+radius);Y++)for(let X=Math.max(0,x-radius);X<=Math.min(w-1,x+radius);X++){
   const j=Y*w+X,d=(X-x)**2+(Y-y)**2;
   if(original[j]&&owner[j]!==owner[i]&&d<best){best=d;color=original[inside(owner[j],owner[i])?i:j];}
  }
  if(color)cells.push([x,y,color]);
 }
 const asset=JSON.parse(JSON.stringify(p));
 if(cells.length){
  const base=asset.baseRows.map(r=>r.split(""));for(const [x,y,c] of cells)base[y][x]=c.toString(16);
  asset.baseRows=base.map(r=>r.join(""));L.compile(asset);
 }
 return {asset,cells};
}
/*
 * Gaps in one frame: pixels that are drawn in the original, are transparent now, and lie between drawn pixels on
 * opposite sides (left/right or above/below) within a few pixels, without leaving the original silhouette.
 * A moved outline alone is not a gap.
 */
function gaps(original,pixels,w,h){
 const out=[];
 const hit=(x,y,dx,dy)=>{for(let k=1;k<=REACH;k++){const X=x+dx*k,Y=y+dy*k;if(X<0||Y<0||X>=w||Y>=h)return false;if(pixels[Y*w+X])return true;if(!original[Y*w+X])return false;}return false;};
 for(let i=0;i<original.length;i++){
  if(!original[i]||pixels[i])continue;
  const x=i%w,y=(i-x)/w;
  if((hit(x,y,-1,0)&&hit(x,y,1,0))||(hit(x,y,0,-1)&&hit(x,y,0,1)))out.push(i);
 }
 return out;
}
return Object.freeze({plan,gaps});
});
