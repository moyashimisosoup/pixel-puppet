const fs=require("fs"),P="D:/dev/pixel-puppet/src/",Q=require("./quality.cjs"),E=require(P+"core.js"),L=require(P+"layers.js"),R=require(P+"rig.js"),G=require(P+"gif.js"),S=require(P+"style-convert.js"),T=require(P+"runtime.js");
const dir="motion/";fs.mkdirSync(dir,{recursive:true});
const strip=(c,name,file)=>{const fr=c.clips[name].frames,w=c.width,h=c.height,rows=Array.from({length:h},(_,y)=>fr.map(f=>Array.from(f.pixels.subarray(y*w,(y+1)*w),v=>v.toString(16)).join("")).join("0"));fs.writeFileSync(dir+file+".png",Q.png({palette:c.palette,rows}));return fr.length;};
let html='<meta charset=utf-8><style>body{font:13px "Yu Gothic UI",sans-serif;margin:12px;background:#fff}img{image-rendering:pixelated;background:#e9ece8;display:block;margin:2px 0 10px}</style>';
const add=(t,f,h)=>html+="<div>"+t+'</div><img style="height:'+h+'px" src="'+dir+f+'.png">';
// 1. 練習猫の8レシピ
let p=R.practice();const kinds=["breath","sleep","wake","turn","surprise","walk","stretch","poke"];
for(const k of kinds){const b={};for(const s of L.recipeSpec(k)){b[s.slot]=p.layers.find(l=>s.roles.includes(l.role)&&(!s.variant||Object.hasOwn(l.variants||{},s.variant))&&!Object.values(b).includes(l.id)).id;}p=R.recipe(p,k,b,k,true);}
let c=E.compile(L.compile(p));const rep=[];
for(const k of kinds){const fr=c.clips[k].frames,d=fr.map(f=>f.pixels.reduce((n,v,i)=>n+(v!==c.original[i]),0)),u=new Set(fr.map(f=>f.pixels.join())).size;rep.push({recipe:k,frames:fr.length,distinct:u,maxChanged:Math.max(...d),ms:fr.reduce((n,f)=>n+f.ms,0)});strip(c,k,"practice-"+k);add("練習猫 16px / "+k+"（異なる絵 "+u+"枚）","practice-"+k,80);}
console.table(rep);
// 2. 64px の人物を実際に部位分割して動かす
const a=S.candidate([Q.load("person")],"detail",128).assets[0];let q=L.migrate(a,"person");const W=64,o=E.compile(a).original;
const cells=(f)=>Array.from(o.keys()).filter(i=>o[i]&&f(i%W,i/W|0));
q=L.cut(q,"head",cells((x,y)=>y<38),[32,37],"head");
q=L.cut(q,"arm",cells((x,y)=>x>41&&y>=38&&y<53),[41,40]);
for(const [n,l,t] of [["head-breath","head","breath"],["head-turn","head","turn"],["arm-bob","arm","bob"]]){q=L.template(q,l,t,n);}
q.clips.swing={loop:true,returnToBase:true,frames:[{ms:200,poses:{}},{ms:200,poses:{arm:{dy:-3,dx:1}}},{ms:200,poses:{arm:{dy:-6,dx:2}}},{ms:200,poses:{head:{dy:-3}}},{ms:200,poses:{}}]};
c=E.compile(L.compile(q));for(const n of ["head-breath","swing"]){strip(c,n,"person-"+n);const holes=c.clips[n].frames.map(f=>f.pixels.reduce((s,v,i)=>s+(o[i]&&!v),0));console.log(n,"原画で不透明だった画素が透明になった数",holes.join(","));add("人物 64px / "+n+"（欠けた画素 "+holes.join(",")+"）","person-"+n,192);}
// 3. 回転: 整数最近傍 と 3せん断, スケール2倍経由 の比較 (尾)
const cat=S.candidate([S.removeMatte(Q.load("cat"),24)],"detail",128).assets[0],co=E.compile(cat).original;
const tail=Array.from(co.keys()).filter(i=>co[i]&&(i%64)>42&&(i/64|0)>28),keep=co.slice();tail.forEach(i=>keep[i]=0);
const rot=(deg,mode)=>{const out=keep.slice(),ax=43,ay=54,r=deg*Math.PI/180,src=new Map(tail.map(i=>[i,co[i]]));
 if(mode==="near")for(let y=0;y<64;y++)for(let x=0;x<64;x++){const dx=x-ax,dy=y-ay,sx=Math.round(ax+dx*Math.cos(r)+dy*Math.sin(r)),sy=Math.round(ay-dx*Math.sin(r)+dy*Math.cos(r)),v=sx>=0&&sy>=0&&sx<64&&sy<64?src.get(sy*64+sx):0;if(v)out[y*64+x]=v;}
 else for(const [i,v] of src){let x=i%64-ax,y=(i/64|0)-ay;x+=Math.round(-Math.tan(r/2)*y);y+=Math.round(Math.sin(r)*x);x+=Math.round(-Math.tan(r/2)*y);x+=ax;y+=ay;if(x>=0&&y>=0&&x<64&&y<64)out[y*64+x]=v;}
 return out;};
for(const m of ["near","shear"]){const fr=[-20,-10,0,10,20].map(d=>({ms:100,pixels:rot(d,m)}));strip({width:64,height:64,palette:cat.palette,clips:{t:{frames:fr}}},"t","tail-"+m);console.log("尾の回転",m,"画素数",fr.map(f=>f.pixels.reduce((n,v)=>n+(v>0),0)).join(","));add("試作: 尾の回転 −20〜20度 / "+(m==="near"?"最近傍":"3回せん断（画素数保存）"),"tail-"+m,192);}
fs.writeFileSync("motion.html",html);
// 4. 規模と速度
function big(n,layers,frames){const rows=Array.from({length:n},(_,y)=>Array.from({length:n},(_,x)=>((x*7+y*3)%15+1).toString(16)).join(""));let v=L.migrate({version:1,width:n,height:n,palette:["#00000000",...Array.from({length:15},(_,i)=>"#"+(i*16+10).toString(16).padStart(2,"0").repeat(3)+"ff")],rows,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}},"big");const m=n-8,bw=Math.floor(m/4),bh=Math.floor(m/(layers/4));for(let k=0;k<layers;k++){const x0=4+(k%4)*bw,y0=4+(k/4|0)*bh,cs=[];for(let y=0;y<bh;y++)for(let x=0;x<bw;x++)cs.push((y0+y)*n+x0+x);v=L.cut(v,"p"+k,cs,[x0,y0]);}
 v.clips.m={loop:true,returnToBase:false,frames:Array.from({length:frames},(_,i)=>({ms:50,poses:Object.fromEntries(v.layers.map((l,k)=>[l.id,{dx:(i+k)%3-1,dy:(i*k)%3-1}]))}))};return v;}
const perf=[];for(const [n,l,f] of [[32,8,12],[64,8,24],[64,16,60],[128,16,60],[128,16,120]]){try{const v=big(n,l,f);let t=performance.now();const v1=L.compile(v);const c1=performance.now()-t;t=performance.now();const cc=E.compile(v1);const c2=performance.now()-t;const g=G.encode(v1,"m");const v2=JSON.stringify(v).length,j=JSON.stringify(v1).length;perf.push({px:n,layers:l,frames:f,"v2compile ms":+c1.toFixed(0),"v1compile ms":+c2.toFixed(0),"v2 KB":v2>>10,"v1 KB":j>>10,"GIF KB":g.bytes.length>>10,"履歴64件の概算MB":+(v2*65/1048576).toFixed(1)});}catch(e){perf.push({px:n,layers:l,frames:f,err:e.message});}}
console.table(perf);
const person=JSON.stringify(q).length;console.log("人物64px v2",person>>10,"KB; 4MiBに入る履歴数",Math.floor(4194304/person));
// 5. アプリの孤立指標と色の孤立
for(const f of ["person","butterfly"]){const r=S.candidate([Q.load(f)],"fine",128);console.log(f,"アプリ表示の孤立",r.metrics[0].isolated,"/ 同色の隣がない画素%",Q.stats(r.assets[0]).orphanPct);}
