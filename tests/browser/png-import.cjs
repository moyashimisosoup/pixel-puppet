"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
module.exports=async({puppet,puppetErrors,url})=>{
  // Create a real PNG, import via file picker, save both products, and reimport exported PNG.
  const tiny=await puppet.evaluate(()=>{
    const c=document.createElement("canvas");c.width=2;c.height=2;
    const ctx=c.getContext("2d"),img=ctx.createImageData(2,2);
    img.data.set([17,34,51,255,0,0,0,0,255,0,0,255,17,34,51,255]);ctx.putImageData(img,0,0);
    return c.toDataURL("image/png").split(",")[1];
  });
  await puppet.goto(url+"examples/import.html");
  await puppet.locator("#file").setInputFiles({name:"tiny.png",mimeType:"image/png",buffer:Buffer.from(tiny,"base64")});
  await puppet.getByText("取り込み成功：新規素材として作成").waitFor();
  const imported=JSON.parse(await puppet.locator("#json").inputValue());
  assert.deepEqual(imported.rows,["10","21"]);assert.deepEqual(imported.palette,["#00000000","#112233ff","#ff0000ff"]);
  const pngSaved=puppet.waitForEvent("download");await puppet.locator("#save-png").click();
  const pngAgain=fs.readFileSync(await (await pngSaved).path());
  const jsonSaved=puppet.waitForEvent("download");await puppet.locator("#save-json").click();
  assert.deepEqual(JSON.parse(fs.readFileSync(await (await jsonSaved).path(),"utf8")),imported);
  await puppet.locator("#file").setInputFiles({name:"again.png",mimeType:"image/png",buffer:pngAgain});
  await puppet.getByText("取り込み成功：新規素材として作成").waitFor();
  assert.deepEqual(JSON.parse(await puppet.locator("#json").inputValue()),imported);
  await puppet.locator("#file").setInputFiles({name:"bad.png",mimeType:"image/png",buffer:Buffer.from("bad")});
  await puppet.getByText(/取り込み拒否/).waitFor();assert.equal(await puppet.locator("#save-json").isDisabled(),true);
  assert.equal(await puppet.locator("#preview canvas").count(),0);
  assert.deepEqual(puppetErrors,[]);
  console.log("Strict PNG import, export, reimport and rejection PASS");
};
