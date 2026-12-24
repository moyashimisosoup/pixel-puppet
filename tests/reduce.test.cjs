"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto"),R=require("../src/reduce.js"),S=require("../src/style-convert.js"),E=require("../src/core.js");
// A dark round figure with small eyes and a mouth, on a transparent sheet.
function figure({size=440,lift=0}={}){
 const rgba=new Uint8ClampedArray(size*size*4),put=(x,y,w,h,c)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)rgba.set([...c,255],(j*size+i)*4);};
 put(100,60-lift,240,300,[98,96,79]);put(150,170-lift,34,5,[45,40,34]);put(260,170-lift,34,5,[45,40,34]);put(212,215-lift,16,6,[60,44,40]);
 return {width:size,height:size,rgba};
}
const FACE=[[140,155,55,35],[250,155,55,35],[200,205,40,28]],indices=p=>p.rows.flatMap(r=>Array.from(r,v=>parseInt(v,16)));
const lum=c=>[1,3,5].reduce((n,i)=>n+parseInt(c.slice(i,i+2),16),0);
test("a kept eye and mouth survive at 16, 24 and 32 pixels",()=>{
 for(const size of [16,24,32]){
  const o={width:size,height:size,colors:8},plain=R.convert([figure()],o)[0],kept=R.convert([figure()],{...o,keep:[FACE]})[0],dark=p=>{const main=lum(p.palette[indices(p)[Math.floor(size/2)*size+Math.floor(size*.35)]]);return indices(p).filter(v=>v&&lum(p.palette[v])<main-60).length;};
  assert.ok(dark(kept)>=3,size+": "+dark(kept));assert.ok(dark(kept)>=dark(plain));
  // Each eye by itself: moving the boxes a little must not lose one.
  for(const d of [-6,-3,0,3,6]){const q=R.convert([figure()],{...o,keep:[FACE.map(([x,y,w,h])=>[x+d,y+d,w,h])]})[0],main=lum(q.palette[indices(q)[Math.floor(size/2)*size+Math.floor(size*.35)]]),at=q.rows.flatMap(r=>[...r].flatMap((v,x)=>v!=="0"&&lum(q.palette[parseInt(v,16)])<main-60?[x/size]:[]));assert.ok(at.some(x=>x<.45)&&at.some(x=>x>=.55),size+" shift "+d);}
  // The outline is the same with and without kept areas.
  assert.deepEqual(kept.rows.map(r=>r.replace(/[^0]/g,"1")),plain.rows.map(r=>r.replace(/[^0]/g,"1")));
 }
});
test("eyes and a mouth stay without being marked, and the setting can be turned off",()=>{
 const dark=p=>{const main=lum(p.palette[indices(p)[16*32+11]]);return indices(p).flatMap((v,i)=>v&&lum(p.palette[v])<main-60?[i%32]:[]);};
 const o={width:32,height:32,colors:8},on=dark(R.convert([figure()],o)[0]),off=dark(R.convert([figure()],{...o,detail:false})[0]);
 assert.ok(on.some(x=>x<14)&&on.some(x=>x>=18),String(on));assert.ok(on.length>=off.length);assert.throws(()=>R.convert([figure()],{...o,detail:1}),/invalid conversion options/);
});
test("the margin is trimmed, figures stand on one line and share scale and palette",()=>{
 const a=figure(),b=figure({lift:50}),before=a.rgba.slice(),[p,q]=R.convert([a,b],{width:48,height:64,colors:8,margin:2});
 assert.deepEqual(p,q);assert.deepEqual([p.rows.length,p.rows[0].length],[64,48]);
 for(const i of [0,1,62,63])assert.match(p.rows[i],/^0+$/);assert.match(p.rows[61],/[^0]/);assert.ok(p.rows.every(r=>r.startsWith("00")&&r.endsWith("00")));
 assert.deepEqual(a.rgba,before);assert.deepEqual(R.convert([a,b],{width:48,height:64,colors:8,margin:2}),[p,q]);
 E.compile({version:1,width:48,height:64,palette:p.palette,rows:p.rows,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}});
 const half=figure();for(let y=0;y<200;y++)half.rgba.fill(0,y*440*4,(y+1)*440*4);
 const [full,low]=R.convert([a,half],{width:32,height:32,colors:8}),rows=x=>x.rows.filter(r=>/[^0]/.test(r)).length;assert.equal(rows(full),32);assert.ok(Math.abs(rows(low)-32*160/300)<=1);assert.match(low.rows[31],/[^0]/);assert.deepEqual(full.palette,low.palette);
});
test("the palette has no near duplicates, no unused color and respects its limit",()=>{
 const w=64,rgba=new Uint8ClampedArray(w*w*4);for(let i=0;i<w*w;i++)rgba.set(i%w<32?[200,40,40+i%3,255]:[40,60,200+i%3,255],i*4);
 const [p]=R.convert([{width:w,height:w,rgba}],{width:16,height:16,colors:15});assert.equal(p.palette.length,3);
 const [one]=R.convert([figure()],{width:16,height:16,colors:1});assert.equal(one.palette.length,2);
 const used=new Set(indices(p));assert.ok(p.palette.every((_,i)=>i===0||used.has(i)));
});
test("unusable input and options are refused",()=>{
 const f=figure(),o={width:32,height:32,colors:8};
 for(const bad of [{width:0},{height:129},{colors:16},{margin:16},{threshold:0},{edge:"x"}])assert.throws(()=>R.convert([f],{...o,...bad}),/invalid conversion options/);
 for(const keep of [[[[0,0,0,5]]],[[[430,0,20,5]]],[[],[]],[Array(17).fill([0,0,5,5])]])assert.throws(()=>R.convert([f],{...o,keep}),/invalid kept area/);
 assert.throws(()=>R.convert([],o),/one or two/);assert.throws(()=>R.convert([{...f,width:10}],o),/invalid source/);assert.throws(()=>R.convert([{width:4,height:4,rgba:new Uint8ClampedArray(64)}],o),/empty image/);
 R.convert([f],{...o,keep:[[[0,0,20,20]]]});
});
test("the eight earlier candidates give the same pixels as before",()=>{
 const a=figure();for(let i=0;i<a.rgba.length;i+=4)if(a.rgba[i+3])a.rgba[i]=(a.rgba[i]+(i>>9))%256;
 assert.equal(crypto.createHash("sha256").update(JSON.stringify(S.compare([a]).map(c=>[c.id,c.assets?.[0].palette,c.assets?.[0].rows]))).digest("hex"),"eee1c19365ed7dda326b200461ab804e7f483021be057875b09663e8fb5e40bc");
});
// Small drawings made of plain shapes, 480 x 480, drawn with a soft rim like a real picture.
function drawing(paint){
 const w=480,rgba=new Uint8ClampedArray(w*w*4);
 for(let y=0;y<w;y++)for(let x=0;x<w;x++){const sum=[0,0,0,0];for(const dx of [.25,.75])for(const dy of [.25,.75]){const c=paint(x+dx,y+dy);if(c){for(let k=0;k<3;k++)sum[k]+=c[k];sum[3]++;}}if(sum[3])rgba.set([sum[0]/sum[3],sum[1]/sum[3],sum[2]/sum[3],sum[3]*63.75],(y*w+x)*4);}
 return {width:w,height:w,rgba};
}
const SKIN=[250,222,200],INK=[50,35,45],disc=(x,y,cx,cy,r)=>(x-cx)**2+(y-cy)**2<r*r,darkAt=q=>{const v=indices(q),w=q.rows[0].length;return v.flatMap((i,k)=>i&&lum(q.palette[i])<200?[[k%w,Math.floor(k/w)]]:[]);};
test("small round eyes are even blocks wherever they fall on the pixels",()=>{
 for(const shift of [0,2,4,6])for(const size of [48,56,64]){
  const q=R.convert([drawing((x,y)=>disc(x,y,170+shift,200+shift,9)||disc(x,y,310+shift,200+shift,9)?INK:disc(x,y,240,240,238)?SKIN:null)],{width:size,height:size,colors:8})[0];
  for(const eye of [darkAt(q).filter(([x])=>x<size/2),darkAt(q).filter(([x])=>x>=size/2)]){const xs=eye.map(p=>p[0]),ys=eye.map(p=>p[1]),w=Math.max(...xs)-Math.min(...xs)+1,h=Math.max(...ys)-Math.min(...ys)+1;assert.ok(eye.length&&w===h&&eye.length===w*h,`${size} shift ${shift}: ${eye.length} of ${w}x${h}`);}
 }
});
test("a smile never turns into a frown",()=>{
 const mouth=(x,y)=>Math.abs(Math.hypot(x-240,y-250)-34)<3.5&&y>262;let bent=0;
 for(const size of [40,48,56,64,72]){
  const at=darkAt(R.convert([drawing((x,y)=>mouth(x,y)?INK:disc(x,y,240,240,238)?SKIN:null)],{width:size,height:size,colors:8})[0]);assert.ok(at.length>=2,String(size));
  const xs=at.map(p=>p[0]),a=Math.min(...xs),b=Math.max(...xs),low=(f)=>Math.max(...at.filter(f).map(p=>p[1])),ends=Math.max(low(p=>p[0]===a),low(p=>p[0]===b)),middle=low(()=>true);
  assert.ok(ends<=middle);if(ends<middle)bent++;
 }
 assert.ok(bent>=4,String(bent));
});
test("mixed colors soften curves in large pictures only, within the color limit, and leave straight edges sharp",()=>{
 const round=drawing((x,y)=>disc(x,y,240,240,120)?[200,60,60]:x>3&&x<477&&y>3&&y<477?SKIN:null),count=(o,s=round)=>new Set(R.convert([s],{colors:12,...o})[0].rows.join("").replaceAll("0","")).size;
 assert.ok(count({width:96,height:96})>2);assert.equal(count({width:64,height:64}),2);assert.equal(count({width:96,height:96,edge:"line"}),2);assert.equal(count({width:96,height:96,blend:false}),2);
 assert.equal(count({width:96,height:96},drawing((x,y)=>x>3&&x<477&&y>3&&y<477?(x<243?[200,60,60]:SKIN):null)),2);
 for(const colors of [1,2,3,6,15])assert.ok(R.convert([round],{width:96,height:96,colors})[0].palette.length<=colors+1);
 assert.throws(()=>R.convert([round],{blend:1}),/invalid conversion options/);
});
test("a whisker thinner than a pixel stays in one piece",()=>{
 const q=R.convert([drawing((x,y)=>disc(x,y,300,240,150)?[90,85,75]:x>20&&x<180&&Math.abs(y-(200+x*.08))<1.7?[130,120,110]:null)],{width:96,height:96,colors:8})[0],left=q.rows[0].length;
 const columns=new Set(indices(q).flatMap((v,i)=>v&&i%left<30?[i%left]:[]));assert.ok(columns.size>=26,String(columns.size));
});
