/* Picture to pixel art, second method: trims the margin, stands figures on the ground, picks colors by how they look, and keeps marked places.
 * The first method (pixelize.js, style-convert.js) stays as it is. Same input, same output. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.PuppetReduce=factory();})(globalThis,function(){
"use strict";
const fail=m=>{throw Error(m);},int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b,MAX=2048;
const linear=Float64Array.from({length:256},(_,v)=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
const at=v=>{const i=Math.floor(v);return i>=255?linear[255]:linear[i]+(linear[i+1]-linear[i])*(v-i);};
// OKLab: equal distances look about equally different.
function lab(r,g,b){
 r=at(r);g=at(g);b=at(b);
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459939*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s];
}
const apart=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
function check(sources,o){
 if(!Array.isArray(sources)||sources.length<1||sources.length>2)fail("one or two source rasters required");
 for(const s of sources){const {width:w,height:h,rgba}=s||{};if(!int(w,1,MAX)||!int(h,1,MAX)||!(rgba instanceof Uint8Array||rgba instanceof Uint8ClampedArray)||rgba.length!==w*h*4)fail("invalid source raster");}
 if(!int(o.width,1,128)||!int(o.height,1,128)||!int(o.colors,1,15)||!int(o.threshold,1,255)||!int(o.margin,0,16)||o.margin*2>=Math.min(o.width,o.height)||!["soft","line"].includes(o.edge)||typeof o.detail!=="boolean")fail("invalid conversion options");
 if(!Array.isArray(o.keep)||o.keep.length>sources.length||o.keep.some((list,i)=>!Array.isArray(list)||list.length>16||list.some(b=>!Array.isArray(b)||b.length!==4||!b.every(Number.isInteger)||b[0]<0||b[1]<0||b[2]<1||b[3]<1||b[0]+b[2]>sources[i].width||b[1]+b[3]>sources[i].height)))fail("invalid kept area");
}
function bounds(s,threshold){
 let x0=s.width,y0=s.height,x1=-1,y1=-1;
 for(let y=0,i=3;y<s.height;y++)for(let x=0;x<s.width;x++,i+=4)if(s.rgba[i]>=threshold){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;y1=y;}
 if(x1<0)fail("conversion produced an empty image; lower alpha threshold or choose another source");
 return [x0,y0,x1-x0+1,y1-y0+1];
}
// Places every figure at one scale, centered and standing on the same line.
function place(boxes,o){
 const w=o.width-2*o.margin,h=o.height-2*o.margin,scale=Math.min(w/Math.max(...boxes.map(b=>b[2])),h/Math.max(...boxes.map(b=>b[3])));
 return boxes.map(b=>{const dw=Math.max(1,Math.min(w,Math.round(b[2]*scale))),dh=Math.max(1,Math.min(h,Math.round(b[3]*scale)));return {x:o.margin+Math.floor((w-dw)/2),y:o.margin+h-dh,w:dw,h:dh};});
}
const key=(d,i)=>(d[i]>>2)<<12|(d[i+1]>>2)<<6|d[i+2]>>2;
// Shared palette for all figures. Colors inside kept areas count for more, so a small eye gets its own color.
function palette(sources,boxes,o){
 const N=1<<18,count=new Float64Array(N),sum=[new Float64Array(N),new Float64Array(N),new Float64Array(N)],kept=new Float64Array(N);let total=0,keptTotal=0;
 sources.forEach((s,k)=>{
  const d=s.rgba,[bx,by,bw,bh]=boxes[k];
  for(let y=by;y<by+bh;y++)for(let x=bx,i=(y*s.width+bx)*4;x<bx+bw;x++,i+=4)if(d[i+3]>=o.threshold){const q=key(d,i);count[q]++;sum[0][q]+=d[i];sum[1][q]+=d[i+1];sum[2][q]+=d[i+2];total++;}
  for(const [x0,y0,w,h] of o.keep[k]||[])for(let y=y0;y<y0+h;y++)for(let x=x0,i=(y*s.width+x0)*4;x<x0+w;x++,i+=4)if(d[i+3]>=o.threshold){kept[key(d,i)]++;keptTotal++;}
 });
 const boost=keptTotal?Math.min(400,total/keptTotal):0,points=[];
 for(let q=0;q<N;q++)if(count[q]){const c=sum.map(a=>a[q]/count[q]);points.push({q,size:count[q],n:Math.sqrt(count[q]+kept[q]*boost),c,l:lab(...c)});}
 // Farthest colors first, then k-means.
 const centers=[points.reduce((a,b)=>b.n>a.n?b:a).l],near=points.map(p=>apart(centers[0],p.l));
 while(centers.length<Math.min(o.colors,points.length)){let best=-1,score=0;points.forEach((p,i)=>{const v=near[i]*p.n;if(v>score){score=v;best=i;}});if(best<0)break;centers.push(points[best].l);points.forEach((p,i)=>{near[i]=Math.min(near[i],apart(points[best].l,p.l));});}
 let own;
 const assign=()=>{own=points.map(p=>{let j=0,b=Infinity;centers.forEach((c,i)=>{const d=apart(c,p.l);if(d<b){b=d;j=i;}});return j;});};
 const mean=()=>{const t=centers.map(()=>[0,0,0,0]);points.forEach((p,i)=>{const v=t[own[i]];v[3]+=p.n;for(let k=0;k<3;k++)v[k]+=p.l[k]*p.n;});t.forEach((v,i)=>{if(v[3])centers[i]=[v[0]/v[3],v[1]/v[3],v[2]/v[3]];});return t.map(v=>v[3]);};
 for(let i=0;i<12;i++){assign();mean();}
 // Colors too close to tell apart become one.
 for(;;){
  assign();const weight=mean();let a=-1,b=-1,d=.04**2;
  for(let i=0;i<centers.length;i++)for(let j=0;j<i;j++){const v=apart(centers[i],centers[j]);if(v<d){d=v;a=j;b=i;}}
  if(a<0)break;centers[a]=centers[a].map((v,k)=>(v*weight[a]+centers[b][k]*weight[b])/(weight[a]+weight[b]||1));centers.splice(b,1);
 }
 const t=centers.map(()=>[0,0,0,0]);points.forEach((p,i)=>{const v=t[own[i]];v[3]+=p.size;for(let k=0;k<3;k++)v[k]+=p.c[k]*p.size;});
 const map=new Uint8Array(N);points.forEach((p,i)=>{map[p.q]=own[i];});
 return {map,centers,rgb:t.map(v=>v.slice(0,3).map(x=>Math.round(x/(v[3]||1))))};
}
function shrink(s,box,to,colors,o,keep){
 const {width:W,height:H}=o,d=s.rgba,{map,centers}=colors,n=centers.length,cells=new Int8Array(W*H).fill(-1),fixed=new Uint8Array(W*H),votes=new Float64Array(n);
 const edge=(i,size,span,from,end)=>Math.max(0,Math.min(end,Math.floor(from+i*span/size))),cellW=box[2]/to.w,cellH=box[3]/to.h;let ox=box[0],oy=box[1];
 function count(cx,cy,skip=1){
  const x0=edge(cx,to.w,box[2],ox,s.width-1),x1=Math.max(x0+1,edge(cx+1,to.w,box[2],ox,s.width)),y0=edge(cy,to.h,box[3],oy,s.height-1),y1=Math.max(y0+1,edge(cy+1,to.h,box[3],oy,s.height));let solid=0;votes.fill(0);
  for(let y=y0;y<y1;y+=skip)for(let x=x0,i=(y*s.width+x0)*4;x<x1;x+=skip,i+=4*skip)if(d[i+3]>=o.threshold){solid++;votes[map[key(d,i)]]++;}
  return [solid,Math.ceil((x1-x0)/skip)*Math.ceil((y1-y0)/skip)];
 }
 // Moves the grid by up to a quarter of a cell to where cells hold one color each, so that squares stay square.
 const skip=Math.max(1,Math.floor(Math.min(cellW,cellH)/6)),clean=()=>{let sum=0;for(let y=0;y<to.h;y++)for(let x=0;x<to.w;x++){const [solid,area]=count(x,y,skip);sum+=Math.max(area-solid,...votes)/area;}return sum;};
 if(cellW>=3&&cellH>=3)for(const axis of [0,1]){
  const from=axis?oy:ox,step=(axis?cellH:cellW)/8;let best=clean()+.002*to.w*to.h,keepAt=from;
  for(const k of [-1,1,-2,2]){if(axis)oy=from+k*step;else ox=from+k*step;const v=clean();if(v>best){best=v;keepAt=from+k*step;}}
  if(axis)oy=keepAt;else ox=keepAt;
 }
 const share=o.edge==="line"?.2:.34,step=o.edge==="line"?.12:.18;
 for(let y=0;y<to.h;y++)for(let x=0;x<to.w;x++){
  const [solid,area]=count(x,y);if(solid<area*.45)continue;
  let top=0;for(let i=1;i<n;i++)if(votes[i]>votes[top])top=i;
  // A dark line that covers part of the cell wins over the larger lighter color.
  let pick=top;for(let i=0;i<n;i++)if(centers[i][0]<centers[top][0]-step&&votes[i]>=solid*share&&(pick===top||votes[i]>votes[pick]))pick=i;
  cells[(to.y+y)*W+to.x+x]=pick;
 }
 // Small shapes that lie on one color, such as the light in an eye or a mouth, stay without being marked.
 if(o.detail){
  const [bx,by,w,h]=box,label=new Int8Array(w*h),seen=new Uint8Array(w*h),shapes=[],cell=cellW*cellH;
  for(let y=0;y<h;y++)for(let x=0,i=((by+y)*s.width+bx)*4;x<w;x++,i+=4)label[y*w+x]=d[i+3]>=o.threshold?map[key(d,i)]:-1;
  const stack=new Int32Array(w*h),around=new Float64Array(n+1);
  // Starts from the colors that stand out most, so that a line takes its paler edge along.
  const area=new Float64Array(n);for(const v of label)if(v>=0)area[v]++;
  let main=0;for(let v=1;v<n;v++)if(area[v]>area[main])main=v;
  const order=centers.map((c,v)=>v).sort((a,b)=>apart(centers[b],centers[main])-apart(centers[a],centers[main])||a-b);
  for(const color of order){const alike=centers.map(c=>apart(c,centers[color])<.13**2);for(let i=0;i<w*h;i++){
   if(label[i]!==color||seen[i])continue;
   let top=0,size=0,rim=0;stack[top++]=i;seen[i]=1;around.fill(0);const members=[];
   while(top){
    const j=stack[--top],x=j%w,y=(j-x)/w;size++;if(size<=cell*10)members.push(j);
    for(let side=0;side<4;side++){const k=side===0?(x?j-1:-1):side===1?(x<w-1?j+1:-1):side===2?(y?j-w:-1):(y<h-1?j+w:-1);if(k<0){rim++;around[n]++;continue;}if(label[k]>=0&&alike[label[k]]){if(!seen[k]){seen[k]=1;stack[top++]=k;}}else{rim++;around[label[k]<0?n:label[k]]++;}}
   }
   if(size<cell*.3||size>cell*10)continue;
   // Neighbors that look alike count as one color.
   let ground=0;for(let v=1;v<n;v++)if(around[v]>around[ground])ground=v;
   let same=0;for(let v=0;v<n;v++)if(apart(centers[v],centers[ground])<.12**2)same+=around[v];
   const shades=new Float64Array(n);if(same<rim*.6)continue;for(const j of members)shades[label[j]]++;
   const shade=shades.indexOf(Math.max(...shades)),dark=centers[shade][0]<centers[ground][0];
   if(apart(centers[color],centers[ground])<(dark?.16:.25)**2||apart(centers[shade],centers[ground])<(dark?.1:.2)**2)continue;
   const hits=new Map();for(const j of members){const x=j%w,c=cellAt(bx+x,by+(j-x)/w);hits.set(c,(hits.get(c)||0)+1);}
   // Already drawn well enough: left alone.
   let drawn=0;for(const c of hits.keys())if(cells[c]>=0&&alike[cells[c]])drawn++;
   if(drawn<Math.max(1,Math.round(size/cell*.75)))shapes.push({color:dark?color:shade,size,hits});
  }}
  paint(shapes);
 }
 // Kept areas: every distinct shape inside (an eye, a mouth) leaves at least one pixel.
 for(const area of keep){
  const [ax,ay,aw,ah]=area,x0=Math.max(ax,box[0]),y0=Math.max(ay,box[1]),x1=Math.min(ax+aw,box[0]+box[2]),y1=Math.min(ay+ah,box[1]+box[3]),w=x1-x0,h=y1-y0;if(w<1||h<1)continue;
  const label=new Int8Array(w*h),rim=new Float64Array(n);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=((y0+y)*s.width+x0+x)*4;label[y*w+x]=d[i+3]>=o.threshold?map[key(d,i)]:-1;if((x===0||y===0||x===w-1||y===h-1)&&label[y*w+x]>=0)rim[label[y*w+x]]++;}
  let ground=0;for(let i=1;i<n;i++)if(rim[i]>rim[ground])ground=i;
  const seen=new Uint8Array(w*h),shapes=[];
  const stands=v=>v>=0&&v!==ground&&apart(centers[v],centers[ground])>.08**2;
  for(let i=0;i<w*h;i++){
   if(seen[i]||!stands(label[i]))continue;
   const stack=[i],shades=new Float64Array(n),hits=new Map();let size=0;seen[i]=1;
   while(stack.length){
    const j=stack.pop(),x=j%w,y=(j-x)/w;size++;shades[label[j]]++;
    const c=cellAt(x0+x,y0+y);hits.set(c,(hits.get(c)||0)+1);
    for(const k of [x?j-1:-1,x<w-1?j+1:-1,y?j-w:-1,y<h-1?j+w:-1])if(k>=0&&!seen[k]&&stands(label[k])&&apart(centers[label[k]],centers[label[i]])<.13**2){seen[k]=1;stack.push(k);}
   }
   if(size>=cellW*cellH*.06)shapes.push({color:shades.indexOf(Math.max(...shades)),size,hits});
  }
  paint(shapes);
 }
 function cellAt(x,y){return (to.y+Math.max(0,Math.min(to.h-1,Math.floor((y-oy)/cellH))))*W+to.x+Math.max(0,Math.min(to.w-1,Math.floor((x-ox)/cellW)));}
 // Larger shapes first, so that a pupil is drawn over its eye.
 function paint(shapes){
  shapes.sort((a,b)=>b.size-a.size||a.color-b.color);
  for(const q of shapes){
   const most=[...q.hits].sort((a,b)=>b[1]-a[1]||a[0]-b[0]);
   // As many pixels as the shape is worth, where it covers most. A thin line stays a line.
   const worth=Math.max(1,Math.round(q.size/(cellW*cellH*.4))),free=most.filter(([c,v])=>!fixed[c]||v>=cellW*cellH*.4);
   for(const [c] of (free.length?free:most).slice(0,worth)){cells[c]=q.color;fixed[c]=1;}
  }
 }
 // Single stray pixels of a similar color join their surroundings.
 for(let pass=0;pass<2;pass++){
  const before=cells.slice();
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const i=y*W+x,v=before[i];if(v<0||fixed[i])continue;
   const around=new Map();let same=false;
   for(let dy=-1;dy<2;dy++)for(let dx=-1;dx<2;dx++){if(!dx&&!dy)continue;const X=x+dx,Y=y+dy,c=X<0||Y<0||X>=W||Y>=H?-1:before[Y*W+X];if(c===v)same=true;around.set(c,(around.get(c)||0)+1);}
   if(same)continue;
   const [most,times]=[...around].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0];
   if(times>=5&&(most<0||apart(centers[most],centers[v])<.25**2))cells[i]=most;
  }
 }
 return cells;
}
/*
 * sources: one or two {width,height,rgba}. options: width, height, colors, margin, threshold, edge ("soft" or "line"),
 * keep: for each source, boxes [x,y,width,height] on the source that must survive.
 */
function convert(sources,options={}){
 const o={width:32,height:32,colors:12,margin:0,threshold:128,edge:"soft",detail:true,keep:[],...options};check(sources,o);
 const boxes=sources.map(s=>bounds(s,o.threshold)),to=place(boxes,o),colors=palette(sources,boxes,o),results=sources.map((s,i)=>shrink(s,boxes[i],to[i],colors,o,o.keep[i]||[]));
 if(results.some(c=>!c.some(v=>v>=0)))fail("one pose became empty");
 // Only used colors stay, in one order for all figures.
 const used=colors.rgb.map((_,i)=>i).filter(i=>results.some(c=>c.includes(i))),hex=v=>v.toString(16).padStart(2,"0");
 const list=["#00000000",...used.map(i=>"#"+colors.rgb[i].map(hex).join("")+"ff")],index=new Map(used.map((v,i)=>[v,(i+1).toString(16)]));
 return results.map(c=>({palette:list.slice(),rows:Array.from({length:o.height},(_,y)=>Array.from(c.subarray(y*o.width,(y+1)*o.width),v=>v<0?"0":index.get(v)).join(""))}));
}
return Object.freeze({convert});
});
