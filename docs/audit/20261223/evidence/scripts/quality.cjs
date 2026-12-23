// 監査用の比較実験。製品コードは変更しない。
const fs=require("fs"),path=require("path"),zlib=require("zlib"),P="D:/dev/pixel-puppet/src/";
const S=require(P+"style-convert.js"),X=require(P+"pixelize.js"),E=require(P+"core.js");
const load=n=>{const j=JSON.parse(fs.readFileSync(path.join(__dirname,"art",n+".json")));return {width:j.w,height:j.h,rgba:new Uint8ClampedArray(Buffer.from(j.raw,"base64"))};};
const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
function lab(r,g,b){r=lin(r);g=lin(g);b=lin(b);const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459939*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s];}
const d2=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
function box(s){let x0=s.width,y0=s.height,x1=-1,y1=-1;for(let y=0;y<s.height;y++)for(let x=0;x<s.width;x++)if(s.rgba[(y*s.width+x)*4+3]>=128){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}return [x0,y0,x1+1,y1+1];}
function crop(s,b,side){const out=new Uint8ClampedArray(side*side*4),w=b[2]-b[0],h=b[3]-b[1],ox=Math.floor((side-w)/2),oy=side-h;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=((b[1]+y)*s.width+b[0]+x)*4;out.set(s.rgba.subarray(i,i+4),((oy+y)*side+ox+x)*4);}return {width:side,height:side,rgba:out};}
function trim(sources){const bs=sources.map(box),side=Math.max(...bs.flatMap(b=>[b[2]-b[0],b[3]-b[1]]));return sources.map((s,i)=>crop(s,bs[i],side));}
// 試作方式: 余白除去 → OKLab k-means(共通パレット) → セル内多数決(暗い少数色を優遇) → 孤立画素の整理
function proto(sources,size,colors){
 const src=trim(sources),pts=new Map();
 for(const s of src)for(let i=0;i<s.rgba.length;i+=4)if(s.rgba[i+3]>=200){const k=(s.rgba[i]>>2)<<12|(s.rgba[i+1]>>2)<<6|s.rgba[i+2]>>2;const q=pts.get(k)||[0,0,0,0];q[0]++;q[1]+=s.rgba[i];q[2]+=s.rgba[i+1];q[3]+=s.rgba[i+2];pts.set(k,q);}
 const keys=[...pts.keys()].sort((a,b)=>a-b),A=keys.map(k=>{const q=pts.get(k),c=[q[1]/q[0],q[2]/q[0],q[3]/q[0]];return {n:Math.sqrt(q[0]),c,l:lab(...c)};});
 const C=[A.reduce((a,b)=>b.n>a.n?b:a).l];while(C.length<Math.min(colors,A.length)){let best=null,bs=-1;for(const p of A){const m=Math.min(...C.map(c=>d2(c,p.l)))*p.n;if(m>bs){bs=m;best=p;}}C.push(best.l);}
 let own=[];for(let it=0;it<12;it++){own=A.map(p=>{let j=0,b=1e9;C.forEach((c,i)=>{const d=d2(c,p.l);if(d<b){b=d;j=i;}});return j;});C.forEach((c,i)=>{let n=0,t=[0,0,0];A.forEach((p,k)=>{if(own[k]===i){n+=p.n;for(let z=0;z<3;z++)t[z]+=p.l[z]*p.n;}});if(n)C[i]=t.map(v=>v/n);});}
 const rgb=C.map((_,i)=>{let n=0,t=[0,0,0];A.forEach((p,k)=>{if(own[k]===i){n+=p.n;for(let z=0;z<3;z++)t[z]+=p.c[z]*p.n;}});return n?t.map(v=>Math.round(v/n)):[0,0,0];});
 const map=new Map(keys.map((k,i)=>[k,own[i]])),L=C.map(c=>c[0]);
 return src.map(s=>{const g=new Int8Array(size*size).fill(-1);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const v=new Float64Array(C.length);let a=0,n=0;const x0=Math.floor(x*s.width/size),x1=Math.max(x0+1,Math.floor((x+1)*s.width/size)),y0=Math.floor(y*s.height/size),y1=Math.max(y0+1,Math.floor((y+1)*s.height/size));
   for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){n++;const i=(yy*s.width+xx)*4;if(s.rgba[i+3]<128)continue;a++;const k=(s.rgba[i]>>2)<<12|(s.rgba[i+1]>>2)<<6|s.rgba[i+2]>>2;const j=map.get(k);if(j!==undefined)v[j]++;}
   if(a<n*.45)continue;let top=0;v.forEach((q,i)=>{if(q>v[top])top=i;});let pick=top;v.forEach((q,i)=>{if(L[i]<L[top]-.18&&q>=a*.3&&(pick===top||L[i]<L[pick]))pick=i;});g[y*size+x]=pick;}
  for(let pass=0;pass<2;pass++){const o=g.slice();for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=y*size+x;if(o[i]<0)continue;const nb=[];for(let dy=-1;dy<2;dy++)for(let dx=-1;dx<2;dx++)if((dx||dy)&&x+dx>=0&&y+dy>=0&&x+dx<size&&y+dy<size)nb.push(o[(y+dy)*size+x+dx]);if(nb.includes(o[i]))continue;const cnt={};nb.forEach(q=>cnt[q]=(cnt[q]||0)+1);const [k,c]=Object.entries(cnt).sort((p,q)=>q[1]-p[1])[0];if(c>=5&&Math.abs((k<0?1:L[k])-L[o[i]])<.25)g[i]=+k;}}
  return {palette:["#00000000",...rgb.map(c=>"#"+c.map(v=>v.toString(16).padStart(2,"0")).join("")+"ff")],rows:Array.from({length:size},(_,y)=>Array.from(g.subarray(y*size,(y+1)*size),v=>(v+1).toString(16)).join("")),size};});
}
function stats(img){const w=img.rows[0].length,h=img.rows.length,a=img.rows.flatMap(r=>[...r].map(c=>parseInt(c,16)));let op=0,orphan=0;for(let i=0;i<a.length;i++){if(!a[i])continue;op++;const x=i%w,y=i/w|0;let same=0;for(let dy=-1;dy<2;dy++)for(let dx=-1;dx<2;dx++)if((dx||dy)&&x+dx>=0&&y+dy>=0&&x+dx<w&&y+dy<h&&a[(y+dy)*w+x+dx]===a[i])same++;if(!same)orphan++;}
 const used=[...new Set(a.filter(Boolean))].map(i=>img.palette[i]),ls=used.map(c=>lab(parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)));let near=0;for(let i=0;i<ls.length;i++)for(let j=0;j<i;j++)if(Math.sqrt(d2(ls[i],ls[j]))<.04)near++;
 return {fill:+(op/a.length*100).toFixed(1),orphanPct:+(orphan/op*100).toFixed(1),colors:used.length,nearDup:near};}
function png(img){const w=img.rows[0].length,h=img.rows.length,raw=Buffer.alloc(h*(w*4+1));img.rows.forEach((r,y)=>[...r].forEach((c,x)=>{const p=img.palette[parseInt(c,16)];for(let k=0;k<4;k++)raw[y*(w*4+1)+1+x*4+k]=parseInt(p.slice(1+k*2,3+k*2),16);}));
 const T=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;}),crc=b=>{let c=~0;for(const v of b)c=T[(c^v)&255]^(c>>>8);return (~c)>>>0;},ch=(t,d)=>{const b=Buffer.concat([Buffer.from(t),d]),o=Buffer.alloc(8+d.length+4);o.writeUInt32BE(d.length);b.copy(o,4);o.writeUInt32BE(crc(b),8+d.length);return o;};
 const H=Buffer.alloc(13);H.writeUInt32BE(w);H.writeUInt32BE(h,4);H[8]=8;H[9]=6;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch("IHDR",H),ch("IDAT",zlib.deflateSync(raw)),ch("IEND",Buffer.alloc(0))]);}
module.exports={load,proto,stats,png,trim,box,S,X,E};
if(require.main===module){
 const subjects={cat:["cat","cat-rear"],person:["person"],butterfly:["butterfly"],plant:["plant"],mug:["mug"],icon:["icon"]},out=[];
 let html='<meta charset=utf-8><style>body{font:13px "Yu Gothic UI",sans-serif;margin:12px;width:1500px;background:#fff;color:#222}table{border-collapse:collapse}td,th{padding:5px;text-align:center;border-bottom:1px solid #ddd;font-weight:400}img{image-rendering:pixelated;width:144px;height:144px;background:#e9ece8}img.s{image-rendering:auto}small{color:#555}th{font-weight:600}</style><table><tr><th>素材<th>原画';
 const cols=["fine","detail","classic","detail-small","sharp","tiny"];html+=cols.map(c=>"<th>現行 "+c).join("")+"<th>試作 64px<th>試作 32px";
 for(const [n,list] of Object.entries(subjects)){let src=list.map(load);if(n==="cat")src=src.map(s=>S.removeMatte(s,24));
  const cand=Object.fromEntries(cols.map(c=>[c,S.candidate(src,c,128).assets]));cand.p64=proto(src,64,15);cand.p32=proto(src,32,12);
  list.forEach((f,i)=>{html+="<tr><td>"+f+'<td><img class=s src="art/'+f+'.png">';for(const c of [...cols,"p64","p32"]){const a=cand[c][i],s=stats(a);out.push({f,c,...s});fs.mkdirSync("cand",{recursive:true});fs.writeFileSync("cand/"+f+"-"+c+".png",png(a));fs.writeFileSync("cand/"+f+"-"+c+".json",JSON.stringify({palette:a.palette,rows:a.rows}));html+='<td><img src="cand/'+f+"-"+c+'.png"><br><small>占有'+s.fill+"% 孤立"+s.orphanPct+"%</small>";}});}
 fs.writeFileSync("sheet.html",html+"</table>");fs.writeFileSync("stats.json",JSON.stringify(out));console.table(out.map(o=>[o.f,o.c,o.fill,o.orphanPct,o.colors,o.nearDup]));}
