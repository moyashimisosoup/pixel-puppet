"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const E=require("../src/core.js"),G=require("../src/gif.js");
// Independent restricted GIF reader: parses blocks, palette, GCE, loop and LZW.
// Verifies the exported stream, not the encoder's reported metadata.
function readGIF(input){
 const b=Buffer.from(input);let i=0;const byte=()=>{assert.ok(i<b.length,"truncated GIF");return b[i++];},word=()=>byte()|byte()<<8;
 assert.equal(b.subarray(0,6).toString(),"GIF89a");i=6;
 const width=word(),height=word(),flags=byte(),bg=byte();byte();assert.equal(bg,0);assert.ok(flags&128);
 const palette=Array.from({length:2**((flags&7)+1)},()=>[byte(),byte(),byte()]);
 const blocks=()=>{const out=[];for(let n=byte();n;n=byte())for(let j=0;j<n;j++)out.push(byte());return out;};
 const frames=[];let loop=false,gce=null;
 while(true){const tag=byte();if(tag===0x3b)break;
  if(tag===0x21){const label=byte();if(label===0xf9){assert.equal(byte(),4);gce={flags:byte(),ms:word()*10,transparent:byte()};assert.equal(byte(),0);}
   else {assert.equal(label,0xff);const data=blocks();assert.equal(Buffer.from(data.slice(0,11)).toString(),"NETSCAPE2.0");assert.deepEqual(data.slice(11),[1,0,0]);loop=true;}continue;}
  assert.equal(tag,0x2c);assert.equal(word(),0);assert.equal(word(),0);assert.equal(word(),width);assert.equal(word(),height);assert.equal(byte(),0);
  assert.ok(gce);assert.equal(gce.flags,9);assert.equal(gce.transparent,0);
  const min=byte(),data=blocks(),clear=1<<min,end=clear+1;let pos=0,size=min+1,dict=[],prev=null,pixels=[];
  const reset=()=>{dict=Array.from({length:clear},(_,j)=>[j]);dict.push(null,null);size=min+1;prev=null;};reset();
  while(true){assert.ok(pos+size<=data.length*8);let code=0;for(let k=0;k<size;k++,pos++)code|=((data[pos>>3]>>(pos&7))&1)<<k;
   if(code===clear){reset();continue;}if(code===end)break;
   const entry=dict[code]||(code===dict.length&&prev?[...prev,prev[0]]:null);assert.ok(entry);pixels.push(...entry);
   if(prev){dict.push([...prev,entry[0]]);if(dict.length===(1<<size)&&size<12)size++;}prev=entry;
  }
  assert.equal(pixels.length,width*height);frames.push({ms:gce.ms,pixels});gce=null;
 }
 assert.equal(i,b.length);return {width,height,palette,frames,loop};
}
const source={version:1,width:3,height:2,palette:["#00000000","#123456ff","#123456ff","#fedcbaff"],rows:["120","003"],parts:{},locked:[],clips:{move:{loop:true,returnToBase:true,frames:[{ms:17,ops:[{type:"patch",pixels:[[0,0,0],[2,0,1]]}]},{ms:34,ops:[]}]}}};
test("GIF exact native indices, transparency, loop and quantized timing",()=>{
 const before=JSON.stringify(source),g=G.encode(source,"move"),d=readGIF(g.bytes),c=E.compile(source);
 assert.equal(JSON.stringify(source),before);assert.equal(d.width,3);assert.equal(d.height,2);assert.equal(d.loop,true);assert.deepEqual(d.palette.slice(0,4),[[0,0,0],[18,52,86],[18,52,86],[254,220,186]]);
 assert.deepEqual(d.frames.map(f=>f.pixels),c.clips.move.frames.map(f=>[...f.pixels]));assert.deepEqual(d.frames.map(f=>f.ms),[20,30]);assert.equal(g.encodedMs,50);assert.equal(g.sourceMs,51);
});
test("all C08 clips preserve every frame and loop flag",()=>{
 const p=require("../examples/c08.json"),c=E.compile(p);
 for(const [name,clip] of Object.entries(c.clips)){const g=G.encode(p,name),d=readGIF(g.bytes);assert.equal(d.loop,clip.loop);assert.deepEqual(d.frames.map(f=>f.pixels),clip.frames.map(f=>[...f.pixels]));assert.deepEqual(d.frames.map(f=>f.ms),g.delays);}
});
test("non-loop, long frames, block boundaries and invalid clip",()=>{
 const p=JSON.parse(JSON.stringify(source));p.width=128;p.height=128;p.rows=Array(128).fill("1230".repeat(32));p.clips={once:{loop:false,returnToBase:true,frames:[{ms:10000,ops:[]}]}};
 const g=G.encode(p,"once"),d=readGIF(g.bytes);assert.equal(d.loop,false);assert.equal(d.frames[0].ms,10000);assert.deepEqual(d.frames[0].pixels,[...E.compile(p).original]);assert.throws(()=>G.encode(p,"constructor"),/clip/);p.palette[0]="#ffffff00";assert.throws(()=>G.encode(p,"once"),/palette/);
});
module.exports={readGIF};
