"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),E=require("../src/core.js"),L=require("../src/layers.js"),R=require("../src/rig.js"),G=require("../src/gif.js");
const cells=p=>p.rows.flatMap(r=>Array.from(r,v=>parseInt(v,16)));
function sample(){
 const rows=["000000","011000","011220","000220","000000"],q=L.migrate({version:1,width:6,height:5,palette:["#00000000","#111111ff","#222222ff","#333333ff"],rows,parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}});
 const a=L.cut(q,"left",[7,8,13,14],[1,1],"head");const b=L.cut(a,"right",[15,16,21,22],[3,2],"body");
 return L.template(b,"left","bob","move");
}
test("a redrawn picture keeps parts and motions",()=>{
 const p=sample(),next=cells(p);assert.deepEqual(L.repaint(p,p.palette,next),p);
 next[7]=3;      // recolor inside the left part
 next[22]=0;     // erase from the right part
 next[6]=1;      // touches only the left part
 next[9]=2;      // touches both parts: stays in the background
 next[29]=1;     // touches nothing
 const q=L.repaint(p,p.palette,next),part=id=>q.layers.find(l=>l.id===id).pixels.map(([x,y,v])=>[y*6+x,v]).sort((a,b)=>a[0]-b[0]);
 assert.deepEqual(cells(q),next);assert.deepEqual(part("left"),[[6,1],[7,3],[8,1],[13,1],[14,1]]);assert.deepEqual(part("right"),[[15,2],[16,2],[21,2]]);
 assert.equal(q.baseRows[1][3],"2");assert.equal(q.baseRows[4][5],"1");assert.deepEqual(q.clips,p.clips);
 assert.deepEqual(Array.from(E.compile(L.compile(q)).original),next);
});
test("an erased part goes away, colors follow the drawing, and unusable drawings are refused",()=>{
 const p=sample(),next=cells(p).map((v,i)=>[7,8,13,14].includes(i)?0:v),q=L.repaint(p,p.palette,next);
 assert.deepEqual(q.layers.map(l=>l.id),["right"]);assert.ok(q.clips.move.frames.every(f=>!f.poses?.left));
 const recolored=[...p.palette];recolored[1]="#ff0000ff";assert.equal(L.repaint(p,recolored,cells(p)).palette[1],"#ff0000ff");
 assert.throws(()=>L.repaint(p,p.palette.slice(0,2),cells(p)),/does not match/);assert.throws(()=>L.repaint(p,p.palette,[1]),/does not match/);
 // The practice cat with all its parts accepts a change too.
 const cat=R.practice(),i=cells(cat).findIndex(Boolean),art=cells(cat);art[i]=2;assert.deepEqual(cells(L.repaint(cat,cat.palette,art)),art);
});
test("GIF enlargement repeats pixels and has a limit",()=>{
 const p=L.compile(sample()),one=G.encode(p,"move"),four=G.encode(p,"move",4);
 assert.deepEqual([four.width,four.height,four.delays],[24,20,one.delays]);assert.deepEqual(Array.from(G.encode(p,"move",1).bytes),Array.from(one.bytes));
 // The enlarged file equals encoding art that was enlarged beforehand.
 const c=E.compile(p),big=rows=>rows.flatMap(r=>Array(4).fill([...r].map(v=>v.repeat(4)).join("")));
 const frame=pixels=>big(Array.from({length:5},(_,y)=>Array.from(pixels.slice(y*6,y*6+6),v=>v.toString(16)).join("")));
 const still={version:1,width:24,height:20,palette:p.palette,rows:frame(c.clips.move.frames[1].pixels),parts:{},locked:[],clips:{move:{loop:false,returnToBase:true,frames:[{ms:100,ops:[]}]}}};
 const source={...still,width:6,height:5,rows:Array.from({length:5},(_,y)=>Array.from(c.clips.move.frames[1].pixels.slice(y*6,y*6+6),v=>v.toString(16)).join(""))};
 assert.deepEqual(Array.from(G.encode(source,"move",4).bytes),Array.from(G.encode(still,"move").bytes));
 assert.throws(()=>G.encode(p,"move",171),/too large/);assert.throws(()=>G.encode(p,"move",1.5),/too large/);
});
