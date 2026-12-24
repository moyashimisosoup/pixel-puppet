"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),zlib=require("node:zlib"),fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const E=require("../src/core.js"),P=require("../src/runtime.js"),S=require("../src/sheet.js"),C08=require("../examples/c08.json");
const src=n=>path.join(__dirname,"../src",n);
// Every frame of every clip, through the player, as v1 plays it.
function same(project,sheet){
 const a=P.create(project),b=sheet,c=E.compile(project);assert.deepEqual(b.snapshot(),a.snapshot());let frames=0;
 for(const [n,clip] of Object.entries(c.clips)){a.play(n,{restart:true});b.play(n,{restart:true});let at=0;for(const f of clip.frames){a.seek(at);b.seek(at);assert.deepEqual(b.snapshot(),a.snapshot());at+=f.ms;frames++;}a.seek(0).advance(at);b.seek(0).advance(at);assert.deepEqual(b.snapshot(),a.snapshot());}
 return frames;
}
// 128 px, 16 parts that all move in all 60 frames, as in the audit, filled with noise so that it compresses badly.
function heavy(){
 let seed=1;const noise=()=>(seed=(seed*48271)%2147483647);
 const rows=Array.from({length:128},(_,y)=>Array.from({length:128},(_,x)=>x%32>3&&x%32<28&&y%32>3&&y%32<28?(noise()%15+1).toString(16):"0").join("")),base=rows.map(r=>[...r].map(v=>parseInt(v,16)));
 const palette=["#00000000",...Array.from({length:15},(_,i)=>"#"+(i*16+8).toString(16).padStart(2,"0")+"4060ff")],frames=[];
 for(let f=0;f<60;f++){const out=base.map(()=>Array(128).fill(0));base.forEach((r,y)=>r.forEach((v,x)=>{if(!v)return;const k=(x>>5)+(y>>5)*4,dx=f===59?0:(f*(k+1)+k)%7-3,dy=f===59?0:(f*(k+3)*5+(f>>3)+k)%7-3;out[y+dy][x+dx]=v;}));const pixels=[];out.forEach((r,y)=>r.forEach((v,x)=>{if(v!==base[y][x])pixels.push([x,y,v]);}));frames.push({ms:50,ops:[{type:"patch",pixels}]});}
 return {version:1,width:128,height:128,palette,rows,parts:{},locked:[],clips:{all:{loop:true,returnToBase:true,frames}}};
}
test("a sheet plays every frame of C08 and of an odd-sized asset like v1",async()=>{
 const odd={version:1,width:3,height:5,palette:["#00000000","#ABCDEFff","#102030ff"],rows:["010","121","010","000","200"],parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]},hop:{loop:false,returnToBase:false,frames:[{ms:40,ops:[{type:"patch",pixels:[[0,0,2]]}]},{ms:60,ops:[]},{ms:30,ops:[{type:"patch",pixels:[[2,4,1]]}]}]}}};
 for(const [project,count] of [[C08,42],[odd,4]]){const {png,data}=await S.pack(project,{name:"x",revision:3});assert.equal(same(project,await P.loadSheet(data,png)),count);assert.equal(data.revision,3);assert.equal(data.rights,"unverified");}
 // Equal frames share a cell.
 assert.equal((await S.pack(odd)).data.image.cells,3);
});
test("128 px, 16 parts and 60 frames fit in 1 MiB and match v1",async()=>{
 const p=heavy(),v1=JSON.stringify(p).length,{png,data}=await S.pack(p),size=png.length+Buffer.byteLength(JSON.stringify(data));
 assert.ok(v1>4*1024*1024,"v1 "+v1);assert.ok(size<1024*1024,"sheet "+size);assert.equal(same(p,await P.loadSheet(data,png)),60);console.log("heavy asset: v1 "+v1+" bytes, sheet "+size+" bytes");
});
test("core and runtime stay within 20 KiB compressed",()=>{const n=zlib.gzipSync(Buffer.concat([fs.readFileSync(src("core.js")),fs.readFileSync(src("runtime.js"))])).length;console.log("gzip "+n);assert.ok(n<=20*1024);});
test("damaged, swapped and malformed sheets are refused",async()=>{
 const {png,data}=await S.pack(C08),other=await S.pack({...C08,palette:C08.palette.map((c,i)=>i===1?"#123456ff":c)}),edit=f=>{const d=structuredClone(data);f(d);return d;};
 const bad=(d,b=png)=>assert.rejects(P.loadSheet(d,b),/invalid sheet/);
 const hurt=png.slice();hurt[png.length>>1]^=1;await bad(data,hurt);await bad(data,other.png);await bad(data,png.subarray(0,png.length-20));
 // Even with a matching hash the content is checked.
 await bad(edit(d=>{d.image.sha256=other.data.image.sha256;}),other.png);
 const first=Object.keys(data.clips)[0];
 for(const f of [d=>{d.version=2;},d=>{d.width=0;},d=>{d.width++;},d=>{d.palette[0]="#ffffffff";},d=>{d.palette.pop();},d=>{d.image.file="../x.png";},d=>{d.image.file="https://example.com/x.png";},d=>{d.image.cells=514;},d=>{d.image.columns=0;},d=>{d.clips={};},d=>{d.clips[first].frames[0].cell=d.image.cells;},d=>{d.clips[first].frames[0].ms=0;},d=>{d.clips[first].loop=1;}])await bad(edit(f));
 await assert.rejects(P.loadSheet(data),/sheet image required/);
});
test("the image is read from beside the JSON",async()=>{
 const {png,data}=await S.pack(C08,{name:"cat"}),asked=[],server=http.createServer((q,r)=>{asked.push(q.url);r.end(q.url==="/a/cat.sheet.json"?JSON.stringify(data):q.url==="/a/cat.sheet.png"?Buffer.from(png):"");});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 try{same(C08,await P.loadSheet("http://127.0.0.1:"+server.address().port+"/a/cat.sheet.json"));assert.deepEqual(asked,["/a/cat.sheet.json","/a/cat.sheet.png"]);}finally{server.closeAllConnections();server.close();}
});
