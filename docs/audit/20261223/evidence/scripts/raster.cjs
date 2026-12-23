const {chromium}=require("playwright"),fs=require("fs"),path=require("path");
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:512,height:512}});const dir=path.join(__dirname,"art");
const src={};for(const f of ["person","butterfly","plant","mug","icon"])src[f]=["image/svg+xml",path.join(dir,f+".svg")];
for(const f of ["cat","cat-rear"])src[f]=["image/webp",path.join(__dirname,"something-cat/assets",f+".webp")];
for(const [n,[t,f]] of Object.entries(src)){const u="data:"+t+";base64,"+fs.readFileSync(f).toString("base64");
const d=await p.evaluate(async u=>{const i=new Image();i.src=u;await i.decode();const c=document.createElement("canvas");c.width=i.naturalWidth;c.height=i.naturalHeight;const x=c.getContext("2d");x.drawImage(i,0,0);const a=x.getImageData(0,0,c.width,c.height).data;let s="";for(let k=0;k<a.length;k+=32768)s+=String.fromCharCode(...a.subarray(k,k+32768));return {w:c.width,h:c.height,raw:btoa(s),png:c.toDataURL()};},u);
fs.writeFileSync(path.join(dir,n+".json"),JSON.stringify({w:d.w,h:d.h,raw:d.raw}));fs.writeFileSync(path.join(dir,n+".png"),Buffer.from(d.png.split(",")[1],"base64"));const r=Buffer.from(d.raw,"base64");console.log(n,d.w,d.h,"corner alpha",r[3],"corner rgb",r[0],r[1],r[2]);}
await b.close();})();
