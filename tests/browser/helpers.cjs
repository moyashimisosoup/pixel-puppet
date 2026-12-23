"use strict";
// Page readers shared by the Studio checks.
// A person opens the tab and the folded section first. The checks written before the tabs name a control directly,
// so this opens whatever hides it. The `tabs` check uses the real tabs and sections instead.
const ACTIONS=["click","fill","selectOption","check","uncheck","setChecked","press","focus","setInputFiles","boundingBox","scrollIntoViewIfNeeded","dispatchEvent"];
function reveal(page){
 const type=Object.getPrototypeOf(page.locator("body"));if(type.opensHidden)return;type.opensHidden=true;
 for(const name of ACTIONS){const act=type[name];type[name]=async function(...args){
  if(/\/studio\/(index|motion)\.html/.test(this.page().url()))await this.evaluateAll(els=>{
   const e=els[0];if(!e||!document.body.classList.contains("app")||e.closest(".topbar .tabs"))return;
   const panel=e.closest("[data-panel]"),works=e.closest("#resume-body"),use=e.closest("[data-use]"),board=e.closest("#mask-viewport"),pose=e.closest("#pose-stage");
   if(panel&&panel.hidden)document.querySelector('[data-tab="'+panel.dataset.panel+'"]').click();
   if(board&&document.body.dataset.tab!=="parts")document.querySelector('[data-tab="parts"]').click();
   if(pose&&document.body.dataset.tab==="parts")document.querySelector('[data-tab="motion"]').click();
   if(e.closest("#part-form")?.hidden){partStarted=true;drawBoard();}
   if(works&&works.hidden)document.getElementById("resume-toggle").click();
   if(!works&&!e.closest("#resume-toggle")&&!document.getElementById("resume-body").hidden)document.getElementById("resume-toggle").click();
   if(use&&use.hidden)document.querySelector('input[name=use][value="'+use.dataset.use+'"]').click();
   for(let d=e.parentElement?.closest("details");d;d=d.parentElement?.closest("details"))if(!(d.contains(e)&&e.closest("summary")?.parentElement===d))d.open=true;
  });
  return act.apply(this,args);
 };}
}
module.exports=page=>{
 const read=(locator,x,y)=>locator.evaluate((c,p)=>Array.from(c.getContext("2d").getImageData(p[0],p[1],1,1).data),[x,y]);
 return {
  // Adds a one-part motion through the recipe preview.
  async partMotion(kind,name){await page.locator("#clip-id").fill(name);await page.locator("#recipe-kind").selectOption("part:"+kind);await page.locator("#recipe-preview-button").click();if(await page.locator("#recipe-preview").isVisible())await page.locator("#recipe-accept").click();},
  // Waits until every change is in the local project store, as a user would before closing the tab.
  saved:()=>page.waitForFunction(()=>["saved","idle"].includes(document.getElementById("autosave-status").dataset.state)),
  readPixel:(x,y)=>read(page.locator("#preview"),x,y),
  posePixel:(x,y)=>read(page.locator("#pose-preview"),x,y),
  thumbnail:(i,x,y)=>read(page.locator("#frames canvas").nth(i),x,y)
 };
};
module.exports.reveal=reveal;
