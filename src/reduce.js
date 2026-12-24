/* Picture to pixel art, second method: trims the margin, stands figures on the ground, picks colors by how they look, and keeps marked places.
 * The first method (pixelize.js, style-convert.js) stays as it is. Same input, same output. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.PuppetReduce=factory();})(globalThis,function(){
"use strict";
const fail=m=>{throw Error(m);},int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b,MAX=2048,DARK=1.8;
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
 if(!int(o.width,1,128)||!int(o.height,1,128)||!int(o.colors,1,15)||!int(o.threshold,1,255)||!int(o.margin,0,16)||o.margin*2>=Math.min(o.width,o.height)||!["soft","line"].includes(o.edge)||typeof o.detail!=="boolean"||typeof o.blend!=="boolean")fail("invalid conversion options");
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
// Colors set aside for the steps between two colors.
const spare=o=>o.blend?Math.floor(o.colors*.27):0;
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
 while(centers.length<Math.min(o.colors-spare(o),points.length)){let best=-1,score=0;points.forEach((p,i)=>{const v=near[i]*p.n;if(v>score){score=v;best=i;}});if(best<0)break;centers.push(points[best].l);points.forEach((p,i)=>{near[i]=Math.min(near[i],apart(points[best].l,p.l));});}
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
 return {map,centers,area:t.map(v=>v[3]/total),rgb:t.map(v=>v.slice(0,3).map(x=>Math.round(x/(v[3]||1))))};
}
function shrink(s,box,to,colors,o,keep){
 const {width:W,height:H}=o,d=s.rgba,{map,centers}=colors,n=centers.length,cells=new Int8Array(W*H).fill(-1),instead=new Int8Array(W*H).fill(-1),under=new Int8Array(W*H).fill(-1),fixed=new Uint8Array(W*H),votes=new Float64Array(n);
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
 const cover=new Float64Array(W*H),thin=new Uint8Array(W*H),mixed=[];
 for(let y=0;y<to.h;y++)for(let x=0;x<to.w;x++){const [solid,area]=count(x,y);cover[(to.y+y)*W+to.x+x]=solid/area;}
 const covered=(x,y)=>x<0||y<0||x>=W||y>=H?0:cover[y*W+x];
 // A whisker or steam covers little of each cell: kept where it is a ridge that goes on.
 const ridge=(x,y)=>{
  const v=covered(x,y);if(v<.18)return false;
  const across=(dx,dy)=>Math.max(covered(x-dx,y-dy),covered(x+dx,y+dy))<Math.min(v+1e-9,.3);
  const on=(dx,dy)=>covered(x-dx,y-dy)>=.18&&covered(x+dx,y+dy)>=.18;
  return across(0,1)&&(on(1,0)||on(1,1)||on(1,-1))||across(1,0)&&(on(0,1)||on(1,1)||on(-1,1));
 };
 const share=o.edge==="line"?.2:.34,step=o.edge==="line"?.12:.18;
 for(let y=0;y<to.h;y++)for(let x=0;x<to.w;x++){
  const [solid,area]=count(x,y);if(solid<area*.45){if(!ridge(to.x+x,to.y+y))continue;thin[(to.y+y)*W+to.x+x]=1;}
  let top=0;for(let i=1;i<n;i++)if(votes[i]>votes[top])top=i;
  // Between two shades that share the cell about evenly the choice is always the same, so that their border is straight.
  for(let i=0;i<top;i++)if(votes[i]>=votes[top]*.7&&apart(centers[i],centers[top])<.09**2){top=i;break;}
  // A dark line that covers part of the cell wins over the larger lighter color.
  let pick=top;for(let i=0;i<n;i++)if(centers[i][0]<centers[top][0]-step&&votes[i]>=solid*share&&(pick===top||votes[i]>votes[pick]))pick=i;
  const c=(to.y+y)*W+to.x+x;cells[c]=pick;if(pick!==top)instead[c]=top;
  // The same for a dark pixel that is only just the larger part.
  else if(centers[top][0]<.4&&votes[top]<solid*.7){let next=-1;for(let i=0;i<n;i++)if(i!==top&&votes[i]&&(next<0||votes[i]>votes[next]))next=i;instead[c]=next;}
  if(pick===top)for(let i=0;i<n;i++)if(centers[i][0]<.4&&centers[top][0]>.6&&votes[i]>solid*.03&&(under[c]<0||votes[i]>votes[under[c]]))under[c]=i;
  if(o.blend&&votes[top]<solid*.86&&votes.some((v,i)=>v>solid*.1&&apart(centers[i],centers[top])>(colors.area[i]<.04?.06:.09)**2)&&solid>area*.9&&![-1,0,1].some(j=>[-1,0,1].some(k=>covered(to.x+x+k,to.y+y+j)<.45))){
   // The mean of the cell, with darker colors counting for more so that lines stay clear.
   let sum=0,line=0;const m=[0,0,0];for(let i=0;i<n;i++){const v=votes[i]*(centers[i][0]<centers[top][0]-.05?DARK:1);sum+=v;if(centers[i][0]<centers[top][0]-.05)line+=votes[i];for(let k=0;k<3;k++)m[k]+=v*colors.rgb[i][k];}
   const rgb=m.map(v=>v/sum),l=lab(...rgb);if(apart(l,centers[pick])>.035**2)mixed.push({c,rgb,l,pick,top,line:line>solid*.2});
  }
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
   const hits=new Map();for(const j of members){const x=j%w,c=cellAt(bx+x,by+(j-x)/w);hits.set(c,(hits.get(c)||0)+1);}
   // What it lies on is read from the pixels around it. Its soft rim, a color between the two, belongs to it.
   const beside=new Float64Array(n);for(const c of hits.keys())for(const k of [-W-1,-W,-W+1,-1,1,W-1,W,W+1]){const v=cells[c+k];if(v>=0&&!alike[v])beside[v]++;}
   let ground=0;for(let v=1;v<n;v++)if(beside[v]>beside[ground])ground=v;
   if(!beside[ground])continue;
   const span=Math.sqrt(apart(centers[color],centers[ground]));
   let same=0;for(let v=0;v<n;v++)if(apart(centers[v],centers[ground])<.12**2||Math.sqrt(apart(centers[v],centers[ground]))+Math.sqrt(apart(centers[v],centers[color]))<span*1.12)same+=around[v];
   const shades=new Float64Array(n);if(same<rim*.6)continue;for(const j of members)shades[label[j]]++;
   const shade=shades.indexOf(Math.max(...shades)),dark=centers[shade][0]<centers[ground][0],
    // A line keeps its own dark color even where its pale edge is larger, but a trace of a color never paints a whole cheek.
    tone=dark&&shades[color]>=members.length*.15?color:shade;
   if(apart(centers[color],centers[ground])<(dark?.16:.25)**2||apart(centers[shade],centers[ground])<(dark?.1:.2)**2)continue;
   if(!o.blend&&dark){const lit=c=>cells[c]>=0&&!alike[cells[c]]&&centers[cells[c]][0]>centers[ground][0]+.02;
    // A round eye that shows its light is left as it is.
    const line=curve(hits,cell)||([...hits.keys()].some(lit)?null:dot(members,hits,cell,w));if(line){for(const c of hits.keys())if(cells[c]>=0&&alike[cells[c]]&&!fixed[c])cells[c]=ground;for(const c of line){cells[c]=tone;fixed[c]=1;}continue;}}
   // Already drawn well enough: left alone.
   let drawn=0;for(const c of hits.keys())if(cells[c]>=0&&alike[cells[c]])drawn++;
   if(drawn<Math.max(1,Math.round(size/cell*.75)))shapes.push({color:tone,size,hits});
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
 // A thin mouth or closed eye keeps its bend: one pixel for each step along it, where it covers most.
 function curve(hits,cell){
  const xs=new Map(),ys=new Map();let size=0;
  for(const [c,v] of hits){const x=c%W,y=(c-x)/W;size+=v;for(const [m,k] of [[xs,x],[ys,y]]){const q=m.get(k)||{at:k,sum:0,mean:0,most:0,c};q.sum+=v;q.mean+=v*(m===xs?y:x);if(v>q.most){q.most=v;q.c=c;}m.set(k,q);}}
  const steps=[...(xs.size>=ys.size?xs:ys).values()].filter(q=>q.sum>=cell*.14);
  // A round eye is not a line.
  if(steps.length<3||size>steps.length**2*cell*.25||size>steps.length*cell*1.1||Math.min(xs.size,ys.size)>4)return null;
  // Ends that turn up or down by part of a pixel show it by a whole one: a smile stays a smile.
  steps.sort((a,b)=>a.at-b.at);const across=xs.size>=ys.size?W:1,middle=steps.slice(1,-1).reduce((v,q)=>v+q.mean/q.sum,0)/(steps.length-2);
  const row=q=>across===W?Math.floor(q.c/W):q.c%W,last=steps.at(-1);
  // The line from the nose to a short mouth must not bend it down.
  const stem=steps.length<6&&steps[0].mean/steps[0].sum>middle&&last.mean/last.sum>middle&&steps.slice(1,-1).some(q=>q.sum>1.45*Math.max(steps[0].sum,last.sum));
  if(stem&&row(steps[0])===row(last))for(const q of steps)q.c+=(row(last)-row(q))*across;
  const turn=stem?[0,0]:[steps[0],steps.at(-1)].map((q,i)=>row(q)===row(steps.at(i?-2:1))?q.mean/q.sum-middle:0);
  if(turn[0]*turn[1]>0&&turn.every(v=>Math.abs(v)>.12)){
   // Either the ends or the middle move, whichever is nearer to the next row.
   const way=Math.sign(turn[0]),ends=[steps[0],last],most=steps.slice(1,-1);
   if(way*(middle-row(ends[0]))<-.15)for(const q of most)q.c-=way*across;else for(const q of ends)q.c+=way*across;
  }
  return [...new Set([...steps.map(q=>q.c),...stem?[]:[...hits].filter(([,v])=>v>=cell*.6).map(([c])=>c)])];
 }
 // A small round eye becomes an even block where it covers most, whatever way it lies across the pixels.
 function dot(members,hits,cell,w){
  let x0=w,x1=0,y0=Infinity,y1=0;for(const j of members){const x=j%w,y=(j-x)/w;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
  const a=(x1-x0+1)/cellW,b=(y1-y0+1)/cellH,size=members.length/cell;
  if(size<2.2||size>10||a>b*1.35||b>a*1.35||size<a*b*.65)return null;
  const side=size<6.3?2:3,block=c=>Array.from({length:side*side},(_,k)=>c+k%side+Math.floor(k/side)*W);let best=null,most=0;
  for(const c of [...hits.keys()].flatMap(c=>[c,c-1,c-W,c-W-1])){if(c<0||c%W+side>W||Math.floor(c/W)+side>H)continue;const v=block(c).reduce((t,k)=>t+(hits.get(k)||0),0);if(v>most){most=v;best=c;}}
  return best===null?null:block(best);
 }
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
 // Bits of a thin line that touch nothing are dust.
 const seen=new Uint8Array(W*H);
 for(let i=0;i<W*H;i++)if(thin[i]&&!seen[i]){
  const part=[i];let only=true;seen[i]=1;
  for(const c of part){const x=c%W,y=(c-x)/W;for(let dy=-1;dy<2;dy++)for(let dx=-1;dx<2;dx++){const X=x+dx,Y=y+dy,q=Y*W+X;if(X<0||Y<0||X>=W||Y>=H||cells[q]<0)continue;if(!thin[q])only=false;else if(!seen[q]){seen[q]=1;part.push(q);}}}
  if(only&&part.length<4)for(const c of part)cells[c]=-1;
 }
 return {cells,fixed,mixed,instead,under};
}
function tidy({cells,fixed,instead,under},{width:W,height:H},centers){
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
 // One pixel standing out of a long straight edge is taken back, so that outlines run smoothly.
 const near=(a,b)=>a===b||a>=0&&b>=0&&apart(centers[a],centers[b])<.1**2,get=(x,y)=>x<0||y<0||x>=W||y>=H?-1:cells[y*W+x];
 // The light in an eye must not cut its rim open into two horns: the rim closes and a painted light moves inside.
 const dark=v=>v>=0&&centers[v][0]<.4;
 for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){
  const i=y*W+x,light=cells[i];if(light<0||centers[light][0]<.6||!fixed[i]&&under[i]<0)continue;
  for(const [a,b] of [[1,W],[1,-W],[W,1],[W,-1]]){
   const v=cells[i-a];if(!dark(v)||![i-a,i+a,i+b,i+b-a,i+b+a].every(k=>!fixed[k]&&near(cells[k],v))||near(cells[i-b],v))continue;
   const shines=fixed[i]||cells[i-b]>=0&&apart(centers[light],centers[cells[i-b]])>.05**2;
   cells[i]=v;if(shines&&near(cells[i+2*b],v)){cells[i+b]=light;fixed[i+b]=1;}fixed[i]=1;break;
  }
 }
 // First the pixels that a dark color won although it covers the smaller part.
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x,v=cells[i];if(instead[i]<0||fixed[i]||v<0)continue;
  if([[0,1],[0,-1],[1,0],[-1,0]].some(([dx,dy])=>[-1,0,1].every(k=>near(get(x+dx+k*dy,y+dy+k*dx),v)&&!near(get(x-dx+k*dy,y-dy+k*dx),v))&&!near(get(x+dy,y+dx),v)&&!near(get(x-dy,y-dx),v)))cells[i]=instead[i];
 }
 // Below 64 pixels it may be all there is of the dent in a heart.
 if(Math.max(W,H)<64)return cells;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const v=cells[y*W+x];
  for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
   const base=[-2,-1,0,1,2].every(k=>near(get(x+dx+k*dy,y+dy+k*dx),v)),side=get(x+dy,y+dx);
   if(base&&!near(side,v)&&[-2,-1,1,2].every(k=>near(get(x+k*dy,y+k*dx),side))&&near(get(x-dx,y-dy),side)){cells[y*W+x]=side;break;}
  }
 }
 return cells;
}
// Adds colors between two colors where cells hold both, so that steps look softer.
function blend(parts,colors,o){
 // A wrong tint shows more than a wrong lightness.
 const apart=(a,b)=>(a[0]-b[0])**2+2.5*((a[1]-b[1])**2+(a[2]-b[2])**2);
 const {centers,rgb}=colors,room=o.colors-centers.length,W=o.width;
 for(const p of parts){
  // A straight upright or level edge has no steps: it stays sharp.
  const by=new Map(p.mixed.map(m=>[m.c,m])),differ=(a,b)=>p.cells[a]>=0&&p.cells[b]>=0&&apart(centers[p.cells[a]],centers[p.cells[b]])>.1**2;
  const straight=m=>[[1,W],[W,1]].some(([along,across])=>differ(m.c-across,m.c+across)&&[-1,1].every(k=>{const q=by.get(m.c+k*along);return q&&apart(q.l,m.l)<.05**2;}));
  p.mixed=p.mixed.filter(m=>!p.fixed[m.c]&&p.cells[m.c]>=0&&!straight(m));
 }
 const all=parts.flatMap(p=>p.mixed);
 const nearest=(l,fits=()=>true)=>{let j=0,b=Infinity;centers.forEach((c,i)=>{const d=fits(i)?apart(c,l):Infinity;if(d<b){b=d;j=i;}});return [j,b];};
 const far=all.filter(m=>nearest(m.l)[1]>.05**2);
 if(room>0&&far.length){
  const picks=[],left=far.map(m=>nearest(m.l)[1]);
  while(picks.length<Math.min(room,far.length)){
   // The color that helps the most cells comes next.
   let best=-1,gain=0;for(let i=0;i<far.length;i++){let g=0;for(let j=0;j<far.length;j++)g+=Math.max(0,left[j]-apart(far[i].l,far[j].l));if(g>gain+1e-12){gain=g;best=i;}}
   if(best<0||gain<.004)break;picks.push(far[best]);far.forEach((m,j)=>{left[j]=Math.min(left[j],apart(far[best].l,m.l));});
  }
  for(const p of picks){rgb.push(p.rgb.map(Math.round));centers.push(p.l);}
 }
 // Without a fitting color the cell keeps its own.
 for(const p of parts)for(const m of p.mixed){let [j,d]=nearest(m.l);
  // A thin line through the cell must not vanish.
  if(m.line&&apart(centers[j],centers[m.top])<.05**2)[j,d]=nearest(m.l,i=>apart(centers[i],centers[m.top])>=.05**2&&centers[i][0]<centers[m.top][0]);
  if(d<.055**2||m.line&&d<.12**2)p.cells[m.c]=j;}
}
/*
 * sources: one or two {width,height,rgba}. options: width, height, colors, margin, threshold, edge ("soft" or "line"),
 * keep: for each source, boxes [x,y,width,height] on the source that must survive.
 */
function convert(sources,options={}){
 const o={width:32,height:32,colors:12,margin:0,threshold:128,edge:"soft",detail:true,blend:null,keep:[],...options};
 // In small pictures an eye is a few pixels: mixed colors would only blur it.
 if(o.blend===null)o.blend=o.edge==="soft"&&Math.max(o.width,o.height)>=80;
 check(sources,o);
 const boxes=sources.map(s=>bounds(s,o.threshold)),to=place(boxes,o),colors=palette(sources,boxes,o),parts=sources.map((s,i)=>shrink(s,boxes[i],to[i],colors,o,o.keep[i]||[]));
 if(o.blend)blend(parts,colors,o);
 const results=parts.map(p=>tidy(p,o,colors.centers));
 if(results.some(c=>!c.some(v=>v>=0)))fail("one pose became empty");
 // Only used colors stay, in one order for all figures.
 const used=colors.rgb.map((_,i)=>i).filter(i=>results.some(c=>c.includes(i))),hex=v=>v.toString(16).padStart(2,"0");
 const list=["#00000000",...used.map(i=>"#"+colors.rgb[i].map(hex).join("")+"ff")],index=new Map(used.map((v,i)=>[v,(i+1).toString(16)]));
 return results.map(c=>({palette:list.slice(),rows:Array.from({length:o.height},(_,y)=>Array.from(c.subarray(y*o.width,(y+1)*o.width),v=>v<0?"0":index.get(v)).join(""))}));
}
return Object.freeze({convert});
});
