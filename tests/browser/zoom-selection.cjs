"use strict";
const assert=require("node:assert/strict");
module.exports=async({puppet,puppetErrors,url,browser,browserName})=>{
  const $=id=>puppet.locator("#"+id),rows=()=>puppet.evaluate(()=>draft.asset().rows),picked=()=>puppet.evaluate(()=>selection.size),undo=()=>puppet.evaluate(()=>draft.history().undo);
  await puppet.goto(url+"studio/index.html");
  const at=async(x,y)=>{const b=await $("board").boundingBox(),z=await puppet.evaluate(()=>view.zoom());return [b.x+(x+.5)*z,b.y+(y+.5)*z];};
  const drag=async(...points)=>{await puppet.mouse.move(...await at(...points[0]));await puppet.mouse.down();for(const q of points.slice(1))await puppet.mouse.move(...await at(...q),{steps:3});await puppet.mouse.up();};
  // Rectangle, add and subtract, move, copy, erase and mirror.
  await puppet.keyboard.press("b");await drag([1,1],[3,1]);await puppet.keyboard.press("m");assert.equal(await $("select-options").isVisible(),true);
  await drag([1,1],[3,2]);assert.equal(await picked(),6);await $("select-op").selectOption("add");await drag([5,5],[5,5]);assert.equal(await picked(),7);await $("select-op").selectOption("subtract");await drag([5,5],[5,5]);assert.equal(await picked(),6);await $("select-op").selectOption("replace");
  const before=await undo();await puppet.keyboard.press("v");await drag([2,1],[4,4]);assert.deepEqual([(await rows())[1],(await rows())[4]],["0".repeat(16),"0001110000000000"]);assert.equal(await undo(),before+1);assert.equal(await picked(),6);
  await puppet.keyboard.press("ArrowRight");assert.equal((await rows())[4],"0000111000000000");await puppet.keyboard.press("Control+z");await puppet.keyboard.press("Control+z");assert.equal((await rows())[1],"0111000000000000");
  await puppet.keyboard.press("Escape");assert.equal(await picked(),0);await puppet.keyboard.press("m");await $("select-kind").selectOption("flood");await drag([2,1],[2,1]);assert.equal(await picked(),3);
  await $("select-invert").click();assert.equal(await picked(),253);await $("select-invert").click();await puppet.keyboard.press("v");await $("move-copy").check();await drag([1,1],[1,3]);assert.deepEqual([(await rows())[1],(await rows())[3]],Array(2).fill("0111000000000000"));
  await puppet.keyboard.press("Delete");assert.equal((await rows())[3],"0".repeat(16));await $("mirror").check();await puppet.keyboard.press("b");await drag([0,8],[1,8]);assert.equal((await rows())[8],"1100000000000011");await $("mirror").uncheck();
  await puppet.keyboard.press("m");await $("select-kind").selectOption("lasso");await drag([0,0],[4,0],[4,2],[0,2],[0,1]);assert.equal(await picked(),15);
  // Zoom keeps whole steps; Space and drag pans without painting, a tapped Space paints.
  await puppet.keyboard.press("b");await puppet.evaluate(()=>{draft.reset(64,64);draft.paint(3,3,1);render();});const zoom=()=>puppet.evaluate(()=>view.zoom()),fitted=await zoom(),plain=await rows();
  for(let i=0;i<16&&await zoom()<32;i++)await puppet.locator("#zoom-bar [data-zoom=in]").click();assert.equal(await zoom(),32);assert.equal(await $("zoom-bar").locator("output").textContent(),"32倍");
  const scroll=()=>$("viewport").evaluate(e=>[e.scrollLeft,e.scrollTop]),[sx,sy]=await scroll();await $("board").focus();const box=await $("viewport").boundingBox();
  await puppet.mouse.move(box.x+100,box.y+100);await puppet.keyboard.down("Space");await puppet.mouse.down();await puppet.mouse.move(box.x+60,box.y+70);await puppet.mouse.up();await puppet.keyboard.up("Space");
  assert.deepEqual(await scroll(),[sx+40,sy+30]);assert.deepEqual(await rows(),plain);
  await puppet.locator("#zoom-bar [data-zoom=fit]").click();assert.equal(await zoom(),fitted);await puppet.keyboard.press("Tab");await $("board").focus();const n=await undo();await puppet.keyboard.press("Space");assert.equal(await undo(),n+1);
  // The art point under the pointer stays there while the wheel zooms.
  await puppet.evaluate(()=>{draft.reset(128,128);render();});const c=await at(40,30),point=()=>puppet.evaluate(([x,y])=>{const r=board.getBoundingClientRect(),z=view.zoom();return [(x-r.left)/z,(y-r.top)/z];},c);
  await puppet.mouse.move(...c);const first=await point();for(let i=0;i<6;i++)await puppet.mouse.wheel(0,-100);await puppet.waitForFunction(()=>view.zoom()>=8);const last=await point();assert.ok(Math.hypot(first[0]-last[0],first[1]-last[1])<1,first+" "+last);
  console.log("A5 selection, move, copy, mirror, zoom and pan PASS");

  // Phone: 128 px art enlarged with two fingers, no stray line, then one chosen pixel is painted.
  const phone=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});phone.on("pageerror",e=>puppetErrors.push(e.message));await phone.goto(url+"studio/index.html");
  await phone.evaluate(()=>{draft.reset(128,128);render();document.getElementById("viewport").scrollIntoView({block:"center"});});
  const host=await phone.locator("#viewport").boundingBox(),mid=[host.x+host.width/2,host.y+host.height/2],history=await phone.evaluate(()=>draft.history().undo);
  const fingers=(d,dx=0)=>[{x:mid[0]-d+dx,y:mid[1],id:0},{x:mid[0]+d+dx,y:mid[1],id:1}];
  if(browserName==="chromium"){
   const cdp=await phone.context().newCDPSession(phone),send=(type,touchPoints)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
   await send("touchStart",fingers(12).slice(0,1));await send("touchMove",[{...fingers(12)[0],y:mid[1]+6}]);await send("touchStart",fingers(12));for(const d of [40,80,110])await send("touchMove",fingers(d));await send("touchMove",fingers(110,-30));await send("touchEnd",[]);
  }else await phone.evaluate(steps=>{
   HTMLElement.prototype.setPointerCapture=()=>{};const fire=(type,q)=>board.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:q.id+10,isPrimary:q.id===0,pointerType:"touch",button:type==="pointermove"?-1:0,clientX:q.x,clientY:q.y}));
   fire("pointerdown",steps[0][0]);fire("pointermove",{...steps[0][0],y:steps[0][0].y+6});fire("pointerdown",steps[0][1]);for(const s of steps.slice(1))for(const q of s)fire("pointermove",q);for(const q of steps.at(-1))fire("pointerup",q);
  },[fingers(12),fingers(40),fingers(80),fingers(110),fingers(110,-30)]);
  assert.ok(await phone.evaluate(()=>view.zoom())>=16);assert.deepEqual(await phone.evaluate(()=>[draft.history().undo,draft.history().stroke,draft.snapshot().pixels.some(Boolean)]),[history,false,false]);
  const target=await phone.evaluate(([x,y])=>{const r=board.getBoundingClientRect(),z=view.zoom();return [Math.floor((x-r.left)/z),Math.floor((y-r.top)/z)];},mid);
  await phone.touchscreen.tap(...mid);assert.deepEqual(await phone.evaluate(()=>{const s=draft.snapshot(),out=[];s.pixels.forEach((v,i)=>{if(v)out.push([i%128,Math.floor(i/128)]);});return out;}),[target]);
  assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await phone.close();console.log("A5 phone pinch, no stray line and one exact pixel PASS");

  // Motion page: the head of a 64 px person in one stroke; owned and empty pixels stay out.
  await puppet.goto(url+"studio/motion.html");
  const row=y=>Array.from({length:64},(_,x)=>(x-32)**2/144+(y-20)**2/196<1?"1":x>=20&&x<44&&y>=33&&y<60?"2":"0").join(""),person={version:1,width:64,height:64,palette:["#00000000","#e0b090ff","#4060a0ff"],rows:Array.from({length:64},(_,y)=>row(y)),parts:{},locked:[],clips:{idle:{loop:true,returnToBase:true,frames:[{ms:100,ops:[]}]}}};
  const head=person.rows.join("").split("1").length-1;
  await $("asset-file").setInputFiles({name:"person.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(person))});await $("motion-status").filter({hasText:"素材を読み込みました"}).waitFor();
  const cell=async(x,y)=>{await $("mask-board").scrollIntoViewIfNeeded();const b=await $("mask-board").boundingBox();return [b.x+(x+.5)*b.width/64,b.y+(y+.5)*b.height/64];},size=()=>puppet.evaluate(()=>mask.size);
  const trace=async pts=>{await puppet.mouse.move(...await cell(...pts[0]));await puppet.mouse.down();for(const q of pts.slice(1))await puppet.mouse.move(...await cell(...q),{steps:4});await puppet.mouse.up();};
  await $("mask-kind").selectOption("flood");await trace([[32,20]]);assert.equal(await size(),head);
  await $("clear-mask").click();await $("mask-kind").selectOption("lasso");await trace([[14,3],[50,3],[50,32],[14,32],[14,4]]);assert.equal(await size(),head-person.rows.slice(33).join("").split("1").length+1);
  await $("clear-mask").click();await $("mask-kind").selectOption("rect");await trace([[10,0],[54,40]]);await $("mask-op").selectOption("subtract");await $("mask-kind").selectOption("flood");await trace([[21,39]]);assert.equal(await size(),head);
  await $("part-id").fill("head");await $("add-part").click();await puppet.evaluate(()=>closeWeld());await $("mask-invert").click();assert.equal(await size(),person.rows.join("").split("2").length-1);
  // A finished autosave must not move the board under the pointer, even with a wide font.
  const wide=await puppet.addStyleTag({content:"body,body *{font-family:monospace!important}"}),tops=await puppet.evaluate(()=>{const e=document.getElementById("autosave-status"),text=e.textContent,state=e.dataset.state,out=["保存しています","自動保存しました（12/24 16:55）"].map(t=>{e.dataset.state="saved";e.textContent=t;return document.getElementById("mask-board").getBoundingClientRect().top;});e.textContent=text;e.dataset.state=state;return out;});
  assert.equal(tops[0],tops[1]);await wide.evaluate(e=>e.remove());
  // A tapped Space over the board still plays when nothing has the focus.
  await puppet.evaluate(()=>document.activeElement.blur());await puppet.mouse.move(...await cell(5,5));await puppet.keyboard.press("Space");assert.equal(await puppet.evaluate(()=>player?.snapshot().state),"playing");
  assert.deepEqual(puppetErrors,[]);console.log("A5 part selection on the motion page PASS");
};
