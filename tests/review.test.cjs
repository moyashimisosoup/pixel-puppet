"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),V=require("../src/review.js"),C08=require("../examples/c08.json");
const palette=["#00000000","#102030ff","#405060ff","#102030ff"],image=rows=>({width:rows[0].length,height:rows.length,palette,rows});
test("a pixel is single only without its color on any of the eight sides",()=>{
 assert.deepEqual(V.lone(image(["1000","0100","0002","0000"])),[11]);
 assert.deepEqual(V.lone(image(["111","121","111"])),[4]);
 // The same color under two numbers belongs together; transparent pixels never count.
 assert.deepEqual(V.lone(image(["130","000"])),[]);assert.deepEqual(V.lone(image(["00","00"])),[]);
});
test("a comparison goes by color, not by palette number, and tells what kind of change it is",()=>{
 const a=image(["1120","0000"]);assert.deepEqual(V.compare(a,image(["3320","0000"])),{added:[],removed:[],recolored:[]});
 assert.deepEqual(V.compare(a,image(["2101","0000"])),{added:[3],removed:[2],recolored:[0]});assert.equal(V.compare(a,image(["11","00"])),null);
});
test("an enlarged picture shrinks back to every original pixel at every allowed size",()=>{
 const {width:w,height:h}=C08,native=V.enlarge(C08,1),list=V.scales(w,h);assert.ok(list.length>1);
 for(const n of list){const big=V.enlarge(C08,n);assert.deepEqual([big.width,big.height],[w*n,h*n]);
  for(let y=0;y<h*n;y++)for(let x=0;x<w*n;x++){const i=(y*w*n+x)*4,j=(Math.floor(y/n)*w+Math.floor(x/n))*4;if(big.rgba[i]!==native.rgba[j]||big.rgba[i+1]!==native.rgba[j+1]||big.rgba[i+2]!==native.rgba[j+2]||big.rgba[i+3]!==native.rgba[j+3])assert.fail(`${n}: ${x},${y}`);}
 }
});
test("sizes stop at 16 times and at 1024 pixels",()=>{
 assert.equal(V.scales(16,16).at(-1),16);assert.equal(V.scales(64,64).at(-1),16);assert.equal(V.scales(128,20).at(-1),8);assert.deepEqual(V.scales(2000,10),[1]);
 for(const n of [0,17,1.5])assert.throws(()=>V.enlarge(C08,n),/invalid scale/);assert.throws(()=>V.lone({width:2,height:1,palette,rows:["1"]}),/invalid image/);
});
