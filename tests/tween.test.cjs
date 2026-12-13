"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),E=require("../src/core.js"),L=require("../src/layers.js");
function fixture(){
 const rows=Array.from({length:9},(_,y)=>Array.from({length:9},(_,x)=>y===4&&x===4?"1":y===6&&x===2?"2":"0").join(""));
 let p=L.migrate({version:1,width:9,height:9,palette:["#00000000","#aabbccff","#ccddeeFF"],rows,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}},"tween");
 p=L.cut(p,"body",[40],[4,4]);p=L.cut(p,"tail",[56],[2,6]);
 p.clips.move={loop:true,returnToBase:true,frames:[{ms:101,poses:{body:{dx:-3},tail:{dx:2}}},{ms:80,poses:{body:{dx:3},tail:{dx:-2}}},{ms:120,poses:{}}]};
 return p;
}
test("integer tween preserves endpoints, duration, original, saved rig and other clips",async()=>{
 const p=await L.seal(L.setRigLinks(fixture(),[["tail","body"]])),before=JSON.stringify(p),src=E.compile(L.compile(p));
 const q=L.tween(p,"move",0,3,"linear","smooth"),out=E.compile(L.compile(q)),frames=q.clips.smooth.frames;
 assert.deepEqual(frames.map(f=>f.ms),[25,25,25,26,80,120]);
 assert.deepEqual(frames.slice(1,4).map(f=>f.poses.body.dx),[-2,0,2]);
 assert.deepEqual(frames.slice(1,4).map(f=>f.poses.tail.dx),[1,0,-1]);
 assert.deepEqual(out.clips.smooth.frames[0].pixels,src.clips.move.frames[0].pixels);
 assert.deepEqual(out.clips.smooth.frames[4].pixels,src.clips.move.frames[1].pixels);
 assert.deepEqual(out.clips.smooth.frames[5].pixels,src.original);
 assert.deepEqual(out.clips.move,src.clips.move);assert.equal(JSON.stringify(p),before);assert.deepEqual(q.rigLinks,p.rigLinks);
 assert.equal((await L.seal(q)).originalHash,p.originalHash);assert.equal(q.clips.smooth.loop,true);assert.equal(q.clips.smooth.returnToBase,true);
});
test("easing is deterministic and reverse-direction rounding is symmetric",()=>{
 const p=fixture();
 for(const [curve,expected] of [["linear",[-2,0,2]],["ease-in",[-3,-2,0]],["ease-out",[0,2,3]],["ease-in-out",[-2,0,2]]]){
  const q=L.tween(p,"move",0,3,curve,"smooth");assert.deepEqual(q.clips.smooth.frames.slice(1,4).map(f=>f.poses.body.dx),expected);
  assert.deepEqual(q,L.tween(p,"move",0,3,curve,"smooth"));
 }
 const a=L.tween(p,"move",0,3,"linear","smooth").clips.smooth.frames;
 [p.clips.move.frames[0].poses,p.clips.move.frames[1].poses]=[p.clips.move.frames[1].poses,p.clips.move.frames[0].poses];
 const b=L.tween(p,"move",0,3,"linear","smooth").clips.smooth.frames;
 assert.deepEqual(b.slice(1,4).map(f=>f.poses.body.dx),a.slice(1,4).map(f=>f.poses.body.dx).reverse());
});
test("discrete properties switch only at destination; no implicit hierarchy",()=>{
 const p=fixture();p.layers[0].variants={alt:[[4,3,1]]};
 p.clips.move.frames[0].poses={body:{visible:false,flipX:true,variant:"alt"}};
 p.clips.move.frames[1].poses={body:{visible:true,flipX:false,variant:"base",dx:2}};
 const q=L.tween(p,"move",0,2,"linear","smooth");
 for(const f of q.clips.smooth.frames.slice(1,3)){assert.equal(f.poses.body.visible,false);assert.equal(f.poses.body.flipX,true);assert.equal(f.poses.body.variant,"alt");}
 assert.deepEqual(q.clips.smooth.frames[3],p.clips.move.frames[1]);
});
test("reject unsupported interval and invalid generated geometry without mutating source",()=>{
 const p=fixture(),old=JSON.stringify(p);
 for(const args of [[2,1,"linear","smooth"],[0,7,"linear","smooth"],[0,0,"linear","smooth"],[0,1,"unknown","smooth"],[0,1,"linear","move"]])assert.throws(()=>L.tween(p,"move",...args));
 assert.equal(JSON.stringify(p),old);
 p.clips.move.frames[0].patch=[[0,0,1]];assert.throws(()=>L.tween(p,"move",0,1,"linear","smooth"),/pure poses/);
 delete p.clips.move.frames[0].patch;p.clips.move.frames[1].order=["body","tail"];assert.throws(()=>L.tween(p,"move",0,1,"linear","smooth"),/pure poses/);
 delete p.clips.move.frames[1].order;
 // A variant held from the start fits at x=1 but not at an intermediate positive dx.
 p.layers[0].variants={edge:[[8,4,1]]};p.clips.move.frames[0].poses={body:{dx:-3,variant:"edge"}};p.clips.move.frames[1].poses={body:{dx:3}};
 assert.throws(()=>L.tween(p,"move",0,3,"linear","smooth"),/out of bounds/);
});
