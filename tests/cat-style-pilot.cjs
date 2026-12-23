"use strict";
// Actual public cat source files read only from the already pinned CI checkout.
const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),os=require("node:os"),crypto=require("node:crypto");
const consumer=path.resolve(process.argv[2]||".something-cat-check"),temp=fs.mkdtempSync(path.join(os.tmpdir(),"pixel-style-")),stage=path.join(temp,"web");
require("../tools/stage-web.cjs").build(stage);
const front=path.join(consumer,"assets/cat.webp"),rear=path.join(consumer,"assets/cat-rear.webp"),hash=p=>crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex"),before=[hash(front),hash(rear)];
const server=require("./static-server.cjs")(stage);
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const url="http://127.0.0.1:"+server.address().port+"/";
 browser=await chromium.launch({headless:true});const page=await browser.newPage({acceptDownloads:true,viewport:{width:1000,height:1000}}),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(url+"studio/style.html");await page.locator("#front").setInputFiles(front);await page.locator("#info-front").getByText("440×440 px").waitFor();await page.locator("#rear").setInputFiles(rear);await page.locator("#info-rear").getByText("440×440 px").waitFor();
 await page.locator("#compare").click();await page.getByText("比較候補を生成しました。",{exact:true}).waitFor();assert.equal(await page.locator(".card canvas").count(),16);
 const evidence=process.env.PIXEL_STYLE_EVIDENCE;if(evidence){fs.mkdirSync(evidence,{recursive:true});await page.screenshot({path:path.join(evidence,"cat-style-comparison.png"),fullPage:true});}
 await page.locator('[data-id="classic"] button').click();const dl=page.waitForEvent("download");await page.locator("#save-json").click();const p=JSON.parse(fs.readFileSync(await (await dl).path(),"utf8"));
 await page.locator("#pose").selectOption("1");const dl2=page.waitForEvent("download");await page.locator("#save-json").click();const q=JSON.parse(fs.readFileSync(await (await dl2).path(),"utf8"));assert.deepEqual(p.palette,q.palette);assert.notDeepEqual(p.rows,q.rows);assert.equal(p.width,32);
 if(evidence){fs.writeFileSync(path.join(evidence,"cat-front-32.puppet.json"),JSON.stringify(p));fs.writeFileSync(path.join(evidence,"cat-rear-32.puppet.json"),JSON.stringify(q));}
 await page.locator("#native").check();assert.equal(await page.locator('[data-id="classic"] canvas').first().evaluate(c=>c.style.width),"32px");await page.setViewportSize({width:320,height:800});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.locator("#alpha").selectOption("96");assert.equal(await page.locator("#chosen").isVisible(),false);await page.locator("#compare").click();await page.getByText("比較候補を生成しました。",{exact:true}).waitFor();
 await page.setViewportSize({width:1000,height:1000});await page.locator("#native").uncheck();await page.locator("#alpha").selectOption("128");await page.locator("#matte").check();assert.equal(await page.locator("#chosen").isVisible(),false);await page.locator("#compare").click();await page.getByText("比較候補を生成しました。",{exact:true}).waitFor();assert.equal(await page.locator(".card canvas").count(),16);
 if(evidence)await page.screenshot({path:path.join(evidence,"cat-style-matte-comparison.png"),fullPage:true});
 await page.locator('[data-id="detail"] button').click();const detailDl=page.waitForEvent("download");await page.locator("#save-json").click();const detail=JSON.parse(fs.readFileSync(await (await detailDl).path(),"utf8"));assert.equal(detail.width,64);assert.equal(detail.rows[0],"0".repeat(64));assert.ok(detail.rows.some(r=>/[^0]/.test(r)));
 await page.locator("#pose").selectOption("1");const rearDl=page.waitForEvent("download");await page.locator("#save-json").click();const detailRear=JSON.parse(fs.readFileSync(await (await rearDl).path(),"utf8"));assert.deepEqual(detail.palette,detailRear.palette);
 if(evidence){fs.writeFileSync(path.join(evidence,"cat-front-detail-64.puppet.json"),JSON.stringify(detail));fs.writeFileSync(path.join(evidence,"cat-rear-detail-64.puppet.json"),JSON.stringify(detailRear));}
 await page.locator("#pose").selectOption("0");page.on("dialog",d=>d.accept());await page.locator("#motion").click();await page.waitForURL("**/studio/motion.html");await page.getByText("描画した原画を転送しました。",{exact:true}).waitFor();const motionDl=page.waitForEvent("download");await page.locator("#save-v1").click();const moved=JSON.parse(fs.readFileSync(await (await motionDl).path(),"utf8"));assert.deepEqual(moved.rows,detail.rows);assert.deepEqual(moved.palette,detail.palette);
 assert.deepEqual([hash(front),hash(rear)],before);assert.deepEqual(errors,[]);
 console.log("E30a actual APP-041 front/rear WebP, eight paired styles, common palette, native preview, opt-in matte, exact Motion Studio handoff, 320px layout, original bytes unchanged PASS");
 }finally{await browser?.close();await new Promise(r=>server.close(r));fs.rmSync(temp,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});
