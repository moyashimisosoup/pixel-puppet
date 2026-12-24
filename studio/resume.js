/* "続きから" panel, autosave status and safe page changes shared by the drawing and motion editors. */
(function(root){
"use strict";
const S=root.PuppetProjectStore,NO_STORE="この環境では自動保存できません。ファイルに保存してください。";
const when=t=>new Date(t).toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});
/*
 * prepare(data): validates stored data (may be async) and returns a function that applies it synchronously.
 * legacy(): older explicit saves as [{title,data}]. The originals are only read.
 */
function mount({kind,signature,capture,prepare,legacy,epoch,ready=()=>true,message,skipRestore=false,onWork=()=>{},onSaves=()=>{}}){
 const $=id=>document.getElementById(id),tabKey="pixel-puppet:work:"+kind,list=$("resume-work"),versions=$("resume-version");
 const store=S.open();store.catch(()=>{});
 const remembered=(()=>{try{return sessionStorage.getItem(tabKey);}catch{return null;}})();
 const remember=id=>{try{if(id)sessionStorage.setItem(tabKey,id);else sessionStorage.removeItem(tabKey);}catch{/* 記憶できない環境では一覧から開ける */}};
 let works=[];
 // Not <details>: Chromium sometimes keeps its content hidden after a script opens it.
 const show=open=>{$("resume-body").hidden=!open;$("resume-toggle").setAttribute("aria-expanded",String(open));};
 $("resume-toggle").onclick=()=>show($("resume-body").hidden);
 function state(name,text){const el=$("autosave-status");el.dataset.state=name;el.textContent=text;}
 function onState(name,info){
  if(name==="idle"){state(name,"変更すると自動で保存します");refresh();}
  else if(name==="clean")state("saved","保存済みの作品です");
  else if(name==="pending")state(name,"未保存の変更があります");
  else if(name==="saving")state(name,"保存しています");
  else if(name==="saved")state(name,"自動保存しました（"+when(info.updatedAt)+"）");
  else if(name==="forked"){state("saved","自動保存しました（"+when(info.updatedAt)+"）");message("この作品は別の画面でも変更されていました。上書きを避けるため、別の作品として保存しました。");}
  else if(info?.name==="QuotaExceededError")state(name,"保存する場所が足りません。ファイルに保存してから、不要な作品を削除してください。");
  else state(name,info?.userMessage||NO_STORE);
  if(name==="saved"||name==="forked")refresh();
 }
 const auto=S.autosave({store,kind,signature,capture,onState,onWork:w=>{remember(w?.id);onWork(w?.id);}});
 async function refreshVersions(){
  const id=list.value;let items=[];
  try{if(id)items=await (await store).versions(id);}catch{/* 一覧の更新だけなので、開くときに知らせる */}
  if(id!==list.value)return;
  versions.replaceChildren(...items.map((v,i)=>new Option((i?"":"最新 ")+when(v.savedAt),String(v.revision))));
  $("resume-open").disabled=$("resume-delete").disabled=!items.length;
 }
 async function refresh(){
  try{works=await (await store).list(kind);}catch{return;}
  const chosen=list.value;
  list.replaceChildren(...works.map(w=>new Option(w.title+" / "+when(w.updatedAt)+(w.id===auto.current().id?"（編集中）":""),w.id)));
  if(works.some(w=>w.id===chosen))list.value=chosen;
  $("resume-count").textContent=String(works.length);
  await refreshVersions();onSaves();
 }
 // Saved versions of the work being edited, newest first.
 async function versionsNow(){const id=auto.current().id;return id?(await (await store).versions(id)).map((v,i)=>({revision:v.revision,label:(i?"":"最新 ")+when(v.savedAt)})):[];}
 async function openWork(id,revision,guard){
  const db=await store,entry=(await db.list(kind)).find(w=>w.id===id),data=entry&&await db.load(id,revision??entry.revision);
  if(!data)throw Error("作品が見つかりません");
  const apply=await prepare(data);
  if(!guard())return false;
  // An older version is saved again as the newest one of the same project.
  apply();auto.adopt(entry,revision!==undefined&&revision!==entry.revision);
  return true;
 }
 list.onchange=refreshVersions;
 $("resume-open").onclick=async()=>{
  if(!ready())return;
  const id=list.value,revision=Number(versions.value);
  try{
   if(!await auto.flush()&&!confirm("今の変更を保存できていません。破棄して、選んだ作品を開きますか？"))return;
   const at=epoch();
   if(await openWork(id,revision,()=>at===epoch()&&ready())){show(false);message("保存した作品を開きました。");state("saved","保存済みの作品です");await refresh();}
   else message("読み込み中に編集されたため、作品は開きませんでした。");
  }catch{message("作品を開けませんでした。保存したデータは残っています。");}
 };
 $("resume-delete").onclick=async()=>{
  const id=list.value,w=works.find(x=>x.id===id);if(!w||!confirm("「"+w.title+"」と、残っている以前の版を削除しますか？ 元に戻せません。"))return;
  try{await (await store).remove(id);if(auto.current().id===id)auto.detach(false);await refresh();message("保存した作品を削除しました。");}catch{message("作品を削除できませんでした。");}
 };
 addEventListener("beforeunload",e=>{if(auto.unsaved()){e.preventDefault();e.returnValue="";}});
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")auto.flush();});
 // Finish the pending save before following a link to another page in this tab.
 document.addEventListener("click",async e=>{
  const a=e.target.closest?.("a[href]");
  if(!a||e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||a.target||a.hasAttribute("download")||a.getAttribute("href").startsWith("#")||!auto.unsaved())return;
  e.preventDefault();await auto.flush();location.assign(a.href);
 });
 const started=(async()=>{
  const at=epoch(),initial=JSON.stringify(auto.current());let db;
  try{db=await store;}catch{state("error",NO_STORE);return;}
  try{
   if(!await db.getMeta("imported:"+kind)){
    for(const item of legacy())try{await prepare(item.data);await db.save({kind,id:null,revision:0,title:item.title,data:item.data});}catch{/* 読めない古い保存は元の場所に残す */}
    await db.setMeta("imported:"+kind,true);
   }
   if(!skipRestore&&remembered&&(await db.list(kind)).some(w=>w.id===remembered)){
    if(await openWork(remembered,undefined,()=>at===epoch()&&!auto.unsaved()&&initial===JSON.stringify(auto.current()))){message("前回の続きを開きました。");state("saved","保存済みの作品です");}
   }
  }catch{message("前回の続きを開けませんでした。保存したデータは残っています。");}
  await refresh();
  if(works.length&&!auto.current().id&&!skipRestore)show(true);
 })();
 if(skipRestore)remember(null);
 return Object.freeze({notify:auto.notify,flush:auto.flush,detach:auto.detach,current:auto.current,versions:versionsNow,version:async revision=>(await store).load(auto.current().id,revision),close:()=>show(false),started});
}
root.PuppetResume=Object.freeze({mount});
})(globalThis);
