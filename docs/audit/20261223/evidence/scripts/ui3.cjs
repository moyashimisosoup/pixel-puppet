// 大きな画像・タッチ・拡大, 変身工房の経路, 部位選択の手数
const {run,out,mobile}=require("./uilib.cjs"),path=require("path");run(async(b,u,log)=>{
let c=await b.newContext(mobile),p=await c.newPage();await p.goto(u+"studio/index.html");for(const n of [16,32,64,128]){await p.fill("#width",""+n);await p.fill("#height",""+n);await p.click("#new");log("スマホ描画 "+n+"px: 1画素のCSS px",await p.evaluate(()=>board.getBoundingClientRect().width/draft.snapshot().width));}
log("拡大・手のひら移動の操作",await p.evaluate(()=>[...document.querySelectorAll("button,input,select")].filter(e=>/拡大|縮小|ズーム|zoom/i.test(e.textContent+e.id)).length));
await c.close();
c=await b.newContext({viewport:{width:1280,height:800}});p=await c.newPage();p.on("dialog",d=>d.accept());await p.goto(u+"studio/style.html");await p.setInputFiles("#front",path.join(__dirname,"art/person.png"));await p.waitForFunction(()=>!document.querySelector("#compare").disabled);let t=Date.now();await p.click("#compare");await p.waitForSelector(".card");log("8候補生成 ms",Date.now()-t);await p.screenshot({path:out+"flow-style.png",fullPage:true});
await p.click('[data-id="detail"] button');await p.click("#motion");await p.waitForURL("**/motion.html");await p.waitForTimeout(300);log("Motionへ移動直後",await p.evaluate(()=>({id:p.id,layers:p.layers.length,clips:Object.keys(p.clips),recipe:document.querySelector("#recipe-info").textContent,cell:board.getBoundingClientRect().width/p.width})));await p.screenshot({path:out+"flow-motion-after-style.png"});
log("頭を選ぶのに塗る必要がある画素",await p.evaluate(()=>compiled.original.reduce((n,v,i)=>n+(v&&(i/64|0)<38?1:0),0)));log("範囲選択・自動選択・投げ縄の有無",await p.evaluate(()=>/矩形選択|範囲選択|自動選択|投げ縄/.test(document.body.innerText)));
log("64pxで1回の選択ドラッグ中の描画 ms",await p.evaluate(()=>{const t=performance.now();for(let i=0;i<20;i++)drawBoard();return +((performance.now()-t)/20).toFixed(1);}));
await p.goto(u+"studio/motion.html");await p.click("#practice-cat");await p.waitForFunction(()=>p.layers.length>1);log("動作タブの位置(画面何枚目): 部位/動作/レシピ/プレビュー/保存",await p.evaluate(()=>["stage-parts","stage-motion","recipe-panel","pose-preview","stage-output"].map(i=>+((document.getElementById(i).getBoundingClientRect().top+scrollY)/innerHeight).toFixed(1))));
await c.close();
c=await b.newContext(mobile);p=await c.newPage();await p.goto(u+"studio/motion.html");await p.click("#practice-cat");await p.waitForFunction(()=>p.layers.length>1);log("スマホ 同上",await p.evaluate(()=>["stage-parts","stage-motion","recipe-panel","pose-preview","stage-output"].map(i=>+((document.getElementById(i).getBoundingClientRect().top+scrollY)/innerHeight).toFixed(1))));
});
