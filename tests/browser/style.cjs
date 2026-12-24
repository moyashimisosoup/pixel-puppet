"use strict";
// From a picture to a drawing that can be corrected or moved.
const assert=require("node:assert/strict"),fs=require("node:fs");
module.exports=async({puppet,puppetErrors,url})=>{
  const $=s=>puppet.locator(s),say=t=>$("#status").getByText(t).waitFor(),done="変換しました。使いたい絵を選んでください。";
  const picture=background=>puppet.evaluate(async bg=>{const c=document.createElement("canvas");c.width=c.height=440;const x=c.getContext("2d");if(bg){x.fillStyle=bg;x.fillRect(0,0,440,440);}x.fillStyle="#62604f";x.fillRect(100,60,240,300);x.fillStyle="#2d2822";x.fillRect(150,170,34,5);x.fillRect(260,170,34,5);x.fillRect(212,215,16,6);return [...new Uint8Array(await (await new Promise(r=>c.toBlob(r,"image/png"))).arrayBuffer())];},background);
  const load=async bytes=>{await $("#front").setInputFiles({name:"figure.png",mimeType:"image/png",buffer:Buffer.from(bytes)});await say("画像を読み込みました。");};
  const json=async()=>{const d=puppet.waitForEvent("download");await $("#save-json").click();return JSON.parse(fs.readFileSync(await (await d).path(),"utf8"));};
  const dark=p=>{const n=c=>parseInt(c.slice(1,3),16);return p.rows.join("").split("").filter(v=>v!=="0"&&n(p.palette[parseInt(v,16)])<0x50).length;};
  await puppet.goto(url+"studio/style.html");assert.equal(await $("#compare").isDisabled(),true);
  await $("#front").setInputFiles({name:"broken.png",mimeType:"image/png",buffer:Buffer.from("not a picture")});await say(/PNGかWebPの画像を選んでください/);
  await load(await picture(null));
  // Marked places survive at 16px.
  await $("#size").selectOption("16");await $("#compare").click();await say(done);assert.equal(await $("#candidates .card canvas").count(),3);await $('[data-id="natural"] button').click();const plain=await json();
  assert.ok(dark(plain)>=2);await $("#mark").click();const box=await $("#source-front").boundingBox(),k=box.width/440;
  for(const [x,y,X,Y] of [[140,155,195,190],[250,155,305,190],[200,205,240,233]]){await puppet.mouse.move(box.x+x*k,box.y+y*k);await puppet.mouse.down();await puppet.mouse.move(box.x+X*k,box.y+Y*k,{steps:3});await puppet.mouse.up();}
  assert.equal(await $(".card").count(),0);await $("#mark").click();await $("#keep-info").getByText("3か所を優先して残します。").waitFor();
  await $("#compare").click();await say(done);await $('[data-id="natural"] button').click();const kept=await json();assert.ok(dark(kept)>=3&&dark(kept)>=dark(plain),dark(plain)+" -> "+dark(kept));
  await $("#unmark").click();await $("#keep-info").getByText("2か所").waitFor();assert.equal(await $("#chosen").isVisible(),false);
  // A face too small for the chosen size: a larger one is advised, and the advice goes with the next change.
  assert.equal(await $("#advice").textContent(),"");
  await load(await puppet.evaluate(async()=>{const c=document.createElement("canvas");c.width=c.height=440;const x=c.getContext("2d"),dot=(a,b,r,f)=>{x.fillStyle=f;x.beginPath();x.arc(a,b,r,0,7);x.fill();};dot(220,120,70,"#fadec8");x.fillStyle="#78af8c";x.fillRect(150,185,140,235);dot(195,115,9,"#322d2d");dot(245,115,9,"#322d2d");return [...new Uint8Array(await (await new Promise(r=>c.toBlob(r,"image/png"))).arrayBuffer())];}));
  await $("#size").selectOption("32");await $("#compare").click();await say(done);await $("#advice").getByText("48 × 48以上をおすすめします。").waitFor();
  await $("#size").selectOption("48");assert.equal(await $("#advice").textContent(),"");await $("#compare").click();await say(done);assert.equal(await $("#advice").textContent(),"");
  await load(await picture(null));
  // Own size, and the earlier methods.
  await $("#size").selectOption("custom");await $("#width").fill("200");await $("#compare").click();await say(/8〜128/);
  await $("#width").fill("40");await $("#height").fill("56");assert.equal(await $("#small-note").isVisible(),false);await $("#compare").click();await say(done);
  assert.equal(await $("#classic-candidates .card canvas").count(),8);await $("#classic summary").click();await $('[data-id="classic"] button').click();assert.equal((await json()).width,32);
  // An uneven background explains itself; a plain one becomes transparent.
  await $("#matte").check();await load(await picture("#f6f2e8"));await $("#compare").click();await say(done);await $('[data-id="line"] button').click();const cut=await json();assert.deepEqual([cut.width,cut.height,cut.rows[0]],[40,56,"0".repeat(40)]);
  // On to the drawing page, then parts, as a new work.
  await $("#edit").click();await puppet.waitForURL(/index\.html/);await say(/変換した絵を開きました/);assert.deepEqual(await puppet.evaluate(()=>draft.asset().rows),cut.rows);
  await puppet.goto(url+"studio/style.html");await load(await picture(null));await puppet.setViewportSize({width:320,height:700});await $("#compare").click();await say(done);assert.equal(await puppet.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await $('[data-id="natural"] button').click();await $("#motion").click();await puppet.waitForURL(/motion\.html/);await puppet.getByText("描画した原画を転送しました。").waitFor();assert.equal(await puppet.evaluate(()=>p.width),96);
  assert.deepEqual(puppetErrors,[]);console.log("A7 marked places, sizes, earlier methods, background, drawing and motion hand-over, 320px layout PASS");
  // Large picture: all candidates in time, and the page keeps responding.
  await puppet.setViewportSize({width:900,height:800});await puppet.goto(url+"studio/style.html");
  await load(await puppet.evaluate(async()=>{const c=document.createElement("canvas");c.width=c.height=2048;const x=c.getContext("2d"),g=x.createLinearGradient(0,0,2048,2048);g.addColorStop(0,"#e33");g.addColorStop(.5,"#3b6");g.addColorStop(1,"#23c");x.fillStyle=g;x.beginPath();x.arc(1024,1024,1000,0,7);x.fill();return [...new Uint8Array(await (await new Promise(r=>c.toBlob(r,"image/png"))).arrayBuffer())];}));
  await puppet.evaluate(()=>{window.gap=0;let last=performance.now();const look=()=>{const now=performance.now();window.gap=Math.max(window.gap,now-last);last=now;window.timer=setTimeout(look,10);};look();window.began=performance.now();});
  await $("#compare").click();await say(done);const [took,gap]=await puppet.evaluate(()=>[performance.now()-began,gap]);
  console.log("A7 2048px: 11 candidates in "+Math.round(took)+"ms, longest pause "+Math.round(gap)+"ms");assert.ok(took<10000);assert.ok(gap<1000);
};
