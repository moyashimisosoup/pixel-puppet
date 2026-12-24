/* Cell selections on a pixel grid. Cells are indices y*width+x; every function returns a new Set. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.PuppetSelection=factory();})(globalThis,function(){
"use strict";
function rect(w,[x0,y0],[x1,y1]){
 const out=new Set();
 for(let y=Math.min(y0,y1);y<=Math.max(y0,y1);y++)for(let x=Math.min(x0,x1);x<=Math.max(x0,x1);x++)out.add(y*w+x);
 return out;
}
function segment(w,[x0,y0],[x1,y1],out){
 const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);
 for(let k=0;k<=n;k++)out.add(Math.round(y0+(y1-y0)*k/n)*w+Math.round(x0+(x1-x0)*k/n));
}
// The drawn outline and everything inside it. The end is joined to the start.
function lasso(w,points){
 const out=new Set(),n=points.length;
 points.forEach((q,i)=>segment(w,q,points[(i+1)%n],out));
 const ys=points.map(q=>q[1]);
 for(let y=Math.min(...ys);y<=Math.max(...ys);y++){
  const cross=[];
  for(let i=0;i<n;i++){const [ax,ay]=points[i],[bx,by]=points[(i+1)%n];if((ay<=y)!==(by<=y))cross.push(ax+(y-ay)*(bx-ax)/(by-ay));}
  cross.sort((a,b)=>a-b);
  for(let i=0;i+1<cross.length;i+=2)for(let x=Math.ceil(cross[i]);x<=cross[i+1];x++)out.add(y*w+x);
 }
 return out;
}
// Connected cells (up, down, left, right) with the color of the start cell.
function flood(pixels,w,[x,y]){
 const start=y*w+x,color=pixels[start],out=new Set([start]);
 for(const i of out){
  const cx=i%w;
  for(const j of [cx?i-1:-1,cx<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<pixels.length&&pixels[j]===color)out.add(j);
 }
 return out;
}
// op: replace, add or subtract.
function combine(base,cells,op){
 if(op==="replace")return new Set(cells);
 const out=new Set(base);
 for(const i of cells)if(op==="subtract")out.delete(i);else out.add(i);
 return out;
}
function invert(size,cells,allowed=()=>true){const out=new Set();for(let i=0;i<size;i++)if(!cells.has(i)&&allowed(i))out.add(i);return out;}
function shift(w,h,cells,dx,dy){const out=new Set();for(const i of cells){const x=i%w+dx,y=Math.floor(i/w)+dy;if(x>=0&&y>=0&&x<w&&y<h)out.add(y*w+x);}return out;}
// Border of the selection as [x0,y0,x1,y1] lines in cell units.
function edges(w,h,cells){
 const out=[];
 for(const i of cells){
  const x=i%w,y=Math.floor(i/w);
  if(!x||!cells.has(i-1))out.push([x,y,x,y+1]);
  if(x===w-1||!cells.has(i+1))out.push([x+1,y,x+1,y+1]);
  if(!cells.has(i-w))out.push([x,y,x+1,y]);
  if(!cells.has(i+w))out.push([x,y+1,x+1,y+1]);
 }
 return out;
}
return Object.freeze({rect,lasso,flood,combine,invert,shift,edges});
});
