// データ消失・保存・戻る操作
const {run,out}=require("./uilib.cjs"),fs=require("fs");run(async(b,u,log)=>{
const c=await b.newContext({viewport:{width:1280,height:800},acceptDownloads:true});let p=await c.newPage(),dlg=[];const hook=p=>p.on("dialog",d=>{dlg.push(d.type()+":"+d.message().slice(0,30));d.accept();});hook(p);
const cnt=()=>p.evaluate(()=>draft.snapshot().pixels.reduce((n,v)=>n+(v>0),0));
await p.goto(u+"studio/index.html");const box=await p.locator("#board").boundingBox();await p.mouse.move(box.x+30,box.y+30);await p.mouse.down();await p.mouse.move(box.x+200,box.y+200,{steps:6});await p.mouse.up();
log("描画後の画素",await cnt());await p.click("#new");log("新規ボタン: 確認ダイアログ",dlg.length);log("新規後の画素",await cnt());await p.click("#undo");log("戻すで復帰",await cnt());
await p.reload();log("再読込: 警告",dlg.length);log("再読込後の画素",await cnt());
// 描く→動かす→描く
await p.mouse.move(box.x+30,box.y+30);await p.mouse.down();await p.mouse.move(box.x+200,box.y+200,{steps:6});await p.mouse.up();await p.click("#send-motion");await p.waitForURL("**/motion.html");await p.waitForTimeout(300);
await p.click('header a');await p.waitForURL("**/studio/index.html");log("動かす→描くで戻った後の画素",await cnt());
await p.goto(u+"studio/motion.html");await p.click("#practice-cat");await p.waitForFunction(()=>p.layers.length>1);await p.click("#recipe-auto-preview");await p.click("#recipe-accept");log("動作数",await p.evaluate(()=>Object.keys(p.clips).length));dlg=[];
await p.reload();log("動作採用後の再読込: 警告",dlg.length);log("再読込後",await p.evaluate(()=>p.id+" 動作"+Object.keys(p.clips).length));
// 動作の作り込み後に別素材を開く
await p.click("#practice-cat");await p.waitForFunction(()=>p.layers.length>1);const ks=await p.evaluate(()=>{const r=[];document.addEventListener("keydown",e=>r.push(e.key));const n=undo.length;return n;});await p.selectOption("#recipe-kind","sleep");await p.click("#recipe-auto-preview");await p.click("#recipe-accept");await p.locator("h1").click();const u0=await p.evaluate(()=>undo.length);await p.keyboard.press("Control+z");log("MotionでCtrl+Z: 履歴",[u0,await p.evaluate(()=>undo.length)]);
const sp0=await p.evaluate(()=>!!player);await p.keyboard.press("Space");log("Spaceで再生",[sp0,await p.evaluate(()=>!!player)]);
// 未適用の値が黙って消えるか
await p.evaluate(()=>{});await p.fill("#dx","2");await p.locator("#frames button").nth(1).click();await p.locator("#frames button").nth(0).click();log("姿勢入力→別コマ→戻る: dx",await p.inputValue("#dx"));
// 動作・部位の削除, 名前変更
log("動作の削除/改名・部位の削除に当たるボタン",await p.evaluate(()=>[...document.querySelectorAll("button")].map(b=>b.textContent).filter(t=>/削除|改名|名前|リネーム/.test(t))));
// エラー文
await p.fill("#clip-id","歩く");await p.click("#add-clip");log("日本語の動作名",await p.textContent("#motion-status"));await p.fill("#part-id","みみ");await p.click("#add-part");log("日本語の部位名",await p.textContent("#motion-status"));
await p.selectOption("#pose-layer",{index:1});await p.fill("#dy","-15");await p.click("#apply-pose");log("画面外へ移動",await p.textContent("#motion-status"));
// 容量
log("保存容量 4MB+4MB",await p.evaluate(()=>{const s="x".repeat(4*1024*1024-300);try{PuppetCheckpoint.store(localStorage,"library",{s});}catch(e){return "1件目 "+e.name;}try{PuppetCheckpoint.store(localStorage,"motion-work",{s});return "両方保存";}catch(e){return "2件目で "+e.name;}finally{localStorage.clear();}}));
// ライブラリ往復
await p.reload();await p.click("#practice-cat");await p.waitForFunction(()=>p.layers.length>1);for(let i=0;i<2;i++){await p.click("#send-library");await p.waitForURL("**/library/**");await p.waitForFunction(()=>!document.querySelector("#local-add").disabled);await p.click("#local-add");await p.waitForTimeout(400);if(!i){await p.getByRole("button",{name:"動作を編集"}).first().click();await p.waitForURL("**/motion.html");await p.waitForTimeout(400);}}
log("ライブラリ: 編集して登録し直した後の件数",await p.evaluate(()=>entries.length+" 件 / 名前 "+entries.map(e=>e.name).join(",")));
});
