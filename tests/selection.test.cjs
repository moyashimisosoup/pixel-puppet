"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),S=require("../src/selection.js"),V=require("../src/viewport.js"),D=require("../src/draft.js");
const show=(w,h,c)=>Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>c.has(y*w+x)?"#":".").join("")).join("/");
test("rectangle, lasso and same-color selection",()=>{
 assert.equal(show(4,3,S.rect(4,[2,2],[1,0])),".##./.##./.##.");
 assert.equal(show(6,5,S.lasso(6,[[1,0],[5,0],[5,4],[1,4]])),Array(5).fill(".#####").join("/"));
 assert.equal(show(5,5,S.lasso(5,[[2,0],[4,2],[2,4],[0,2]])),"..#../.###./#####/.###./..#..");
 // A concave outline does not select the notch.
 const u=S.lasso(7,[[0,0],[1,0],[1,4],[5,4],[5,0],[6,0],[6,6],[0,6]]);assert.equal(u.has(1*7+3),false);assert.equal(u.has(5*7+3),true);assert.equal(show(3,3,S.lasso(3,[[1,1]])),".../.#./...");
 assert.equal(show(4,3,S.flood([1,1,0,1, 0,1,0,1, 1,0,0,1],4,[0,0])),"##../.#../....");
});
test("combine, invert, shift and border",()=>{
 const a=new Set([0,1]),b=new Set([1,2]);assert.deepEqual([[...S.combine(a,b,"replace")],[...S.combine(a,b,"add")],[...S.combine(a,b,"subtract")]],[[1,2],[0,1,2],[0]]);assert.deepEqual([...a],[0,1]);
 assert.deepEqual([...S.invert(4,a)],[2,3]);assert.deepEqual([...S.invert(4,a,i=>i!==2)],[3]);
 assert.deepEqual([...S.shift(3,2,new Set([0,2]),1,1)],[4]);
 assert.equal(S.edges(3,3,new Set([4])).length,4);assert.equal(S.edges(3,3,new Set([3,4])).length,6);assert.equal(S.edges(3,1,new Set([0,1,2])).length,8);
});
test("zoom fits the box and steps stay whole and bounded",()=>{
 assert.equal(V.fit(16,16,400,512,24),24);assert.equal(V.fit(128,128,330,500),2);assert.equal(V.fit(128,128,50,50),1);
 const up=[1];while(up.at(-1)<32)up.push(V.step(up.at(-1),1));assert.deepEqual(up,[1,2,3,4,5,6,7,8,10,12,14,16,20,24,28,32]);
 const down=[32];while(down.at(-1)>1)down.push(V.step(down.at(-1),-1));assert.equal(V.step(32,1),32);assert.equal(V.step(1,-1),1);assert.deepEqual(down.slice().reverse(),up);
});
test("moving and copying cells is one history entry and keeps what lies under transparent cells",()=>{
 const d=D.create(4,2);d.paint(0,0,1);d.paint(2,0,2);const start=d.asset().rows,undo=d.history().undo;
 d.begin();d.shift([0,1],1,0);d.shift([0,1],2,0);d.shift([0,1],1,0);d.end();assert.deepEqual(d.asset().rows,["0120","0000"]);assert.equal(d.history().undo,undo+1);
 d.undo();assert.deepEqual(d.asset().rows,start);d.begin();d.shift([0],1,1,true);d.end();assert.deepEqual(d.asset().rows,["1020","0100"]);d.undo();
 d.begin();d.shift([0,2],3,0);d.end();assert.deepEqual(d.asset().rows,["0001","0000"]);d.undo();
 d.begin();d.shift([0],1,0);d.cancel();assert.deepEqual(d.asset().rows,start);assert.throws(()=>d.shift([0],1,0),/begin stroke/);
 d.begin();assert.throws(()=>d.shift([99],1,0),/invalid selection/);d.cancel();assert.throws(()=>d.erase([-1]),/invalid selection/);d.erase([0,1]);assert.deepEqual(d.asset().rows,["0020","0000"]);
});
test("mirror draws, erases and fills on both halves in one history entry",()=>{
 const d=D.create(5,3);d.setMirror(true);d.line(0,0,1,0,1);assert.equal(d.asset().rows[0],"11011");assert.equal(d.history().undo,1);d.paint(2,1,1);assert.equal(d.asset().rows[1],"00100");
 d.paint(0,0,0);assert.equal(d.asset().rows[0],"01010");d.setMirror(false);d.rect(2,0,2,2,1);d.setMirror(true);d.fill(0,2,3);assert.equal(d.asset().rows[2],"33133");d.setMirror(false);d.paint(0,1,0);assert.equal(d.asset().rows[1],"03133");
});
