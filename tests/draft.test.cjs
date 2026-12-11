"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const D=require("../src/draft.js"),E=require("../src/core.js");
test("stroke interpolation and atomic undo/redo; cancellation leaves history intact",()=>{
 const d=D.create(8,8);d.begin();d.stroke(0,0,3,0,1);d.stroke(3,0,6,0,1);d.end();
 assert.equal(d.asset().rows[0],"11111110");assert.equal(d.history().undo,1);d.undo();assert.equal(d.asset().rows[0],"00000000");d.redo();assert.equal(d.asset().rows[0],"11111110");
 d.begin();d.stroke(0,1,2,1,2);d.cancel();assert.equal(d.asset().rows[1],"00000000");assert.equal(d.history().undo,1);
 d.undo();d.paint(0,0,3);assert.equal(d.history().redo,0);
});
test("fill respects four-connected boundary; rectangle and flip",()=>{
 const d=D.create(5,5);d.rect(1,1,3,3,1);d.fill(2,2,2);assert.equal(d.asset().rows[2],"01210");assert.equal(d.pick(0,0),0);d.paint(0,0,3);d.flip("x");assert.equal(d.pick(4,0),3);d.flip("y");assert.equal(d.pick(4,4),3);
});
test("fork keeps C08 original and clips untouched and creates independent static asset",()=>{
 const source=require("../examples/c08.json"),before=JSON.stringify(source),d=D.create();d.fork(source);
 assert.deepEqual(d.asset().rows,source.rows);assert.deepEqual(Object.keys(d.asset().clips),["idle"]);d.paint(0,0,1);assert.equal(JSON.stringify(source),before);E.compile(d.asset());
 d.undo();assert.deepEqual(d.asset().rows,source.rows);d.undo();assert.equal(d.snapshot().width,16);
});
test("palette, dimensions, history cap and error rollback",()=>{
 const d=D.create(2,2);assert.throws(()=>d.reset(129,2),/dimensions/);assert.equal(d.snapshot().width,2);
 assert.throws(()=>d.setColor(0,"#ffffffff"),/palette/);assert.throws(()=>d.paint(2,0,1),/bounds/);
 const i=d.addColor("#123456ff");assert.equal(d.addColor("#123456FF"),i);d.paint(0,0,i);d.setColor(i,"#abcdefFF");assert.equal(d.asset().palette[i],"#abcdefff");d.undo();assert.equal(d.asset().palette[i],"#123456ff");
 for(let n=0;n<100;n++)d.paint(1,1,n%2+1);assert.equal(d.history().undo,64);
 const s=d.snapshot();s.pixels[0]=0;assert.equal(d.pick(0,0),i);
});
