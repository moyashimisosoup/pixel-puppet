"use strict";
const players=[],localPlayers=[];
async function load(){
 const res=await fetch("catalog.json");if(!res.ok)throw Error("catalog unavailable");const catalog=await res.json();
 for(const a of catalog.assets){
  const p=await Puppet.load(a.file),panel=document.createElement("section");players.push(p);panel.className="pp-panel";
  const heading=document.createElement("h2");heading.textContent=a.id;panel.append(heading);
  const holder=document.createElement("div");panel.append(holder);p.mount(holder,{scale:10});
  const meta=document.createElement("small");meta.textContent=a.tags.join(" / ")+" · "+a.license;panel.append(meta);
  for(const clip of a.clips.filter(k=>k!=="idle")){const b=document.createElement("button");b.className="pp-button";b.textContent=clip;b.onclick=()=>p.play(clip,{restart:true});panel.append(b);}
  const link=document.createElement("a");link.href=a.file;link.download=a.file;link.textContent="評価用JSON";panel.append(document.createElement("br"),link);document.getElementById("assets").append(panel);
 }
 document.getElementById("status").textContent=catalog.assets.length+"素材";
}
load().catch(()=>document.getElementById("status").textContent="見本の素材を読み込めませんでした。");
addEventListener("pagehide",e=>{if(!e.persisted){players.forEach(p=>p.destroy());localPlayers.forEach(p=>p.destroy());}});
const $=id=>document.getElementById(id),L=PuppetLayers,E=PixelPuppet,C=PuppetCheckpoint,S=PuppetLibraryStore,T=PuppetMessages.text;
const categories={character:"キャラクター",icon:"アイコン",ui:"UIパーツ",scene:"背景・装飾",other:"その他"};
let entries=[],pending=null,importSeq=0,readSeq=0,busy=false;
const message=s=>$("local-status").textContent=s;
const pendingMessage=s=>$("pending-info").textContent=s;
const database=S.open(),channel=typeof BroadcastChannel==="function"?new BroadcastChannel("pixel-puppet:library"):null;
database.catch(()=>{});
// An asset keeps its latest version and up to four older ones. Assets saved before versions existed are version 1.
const OLDER=4,revisionOf=a=>a.revision??1;
function newVersion(a,asset){
 if(JSON.stringify(a.asset)===JSON.stringify(asset))throw Error("最新の版と同じ内容です。変更してから保存してください。");
 return {...a,asset,revision:revisionOf(a)+1,older:[{revision:revisionOf(a),asset:a.asset},...(a.older??[])].slice(0,OLDER)};
}
const empty=()=>({version:1,entries:[]});
const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const validString=(s,n)=>typeof s==="string"&&s.length>0&&s.length<=n&&s===s.trim();
function checkRegistry(q){
 if(!obj(q)||q.version!==1||!Array.isArray(q.entries)||q.entries.length>32)throw Error("ライブラリ形式が不正です");
 const ids=new Set();
 for(const a of q.entries){
  if(!obj(a)||!validString(a.key,36)||!/^[a-f0-9-]{36}$/.test(a.key)||ids.has(a.key)||!validString(a.name,60)||!Object.hasOwn(categories,a.category)||!Array.isArray(a.tags)||a.tags.length>12||a.tags.some(t=>!validString(t,24))||!obj(a.asset)||a.asset.version!==2||!/^sha256:[a-f0-9]{64}$/.test(a.asset.originalHash))throw Error("ライブラリの素材形式が不正です");
  if(a.revision!==undefined&&(!Number.isInteger(a.revision)||a.revision<1)||a.older!==undefined&&(!Array.isArray(a.older)||a.older.length>OLDER||a.older.some(v=>!obj(v)||!Number.isInteger(v.revision)||v.revision<1||v.revision>=(a.revision??1)||!obj(v.asset)||v.asset.version!==2)))throw Error("ライブラリの版の形式が不正です");
  ids.add(a.key);
 }
 return q;
}
async function sealAll(q){for(const a of checkRegistry(q).entries)for(const asset of [a.asset,...(a.older??[]).map(v=>v.asset)])await L.seal(asset);return q;}
// Returns the checked library and its revision; save() refuses when another tab wrote in between.
async function validated(){
 const {registry,revision,imported}=await S.load(await database,()=>C.read(localStorage,"library"),sealAll);
 if(imported)packMessage("以前の保存から"+imported+"素材を引き継ぎました。元の保存は残しています。");
 return {q:registry&&!imported?await sealAll(registry):registry??empty(),revision};
}
async function save(q,revision){
 await (await database).write(q,revision);
 entries=q.entries;readSeq++;renderLocal();channel?.postMessage("changed");
}
function download(asset,name,compact=false){
 const url=URL.createObjectURL(new Blob([JSON.stringify(asset,null,compact?0:2)],{type:"application/json"})),a=document.createElement("a");
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function button(text,action){const b=document.createElement("button");b.className="pp-button";b.textContent=text;b.onclick=action;return b;}
function card(a){
 const panel=document.createElement("section");panel.className="pp-panel local-card";panel.dataset.key=a.key;
 const heading=document.createElement("h3");heading.textContent=a.name;panel.append(heading);
 const c=E.compile(L.compile(a.asset)),meta=document.createElement("small");meta.textContent="第"+revisionOf(a)+"版 / "+categories[a.category]+" / "+c.width+" × "+c.height+" px / "+Object.keys(c.clips).length+"動作"+(a.tags.length?" / "+a.tags.join("・"):"");panel.append(meta);
 const holder=document.createElement("div");panel.append(holder);
 const player=Puppet.create(L.compile(a.asset));localPlayers.push(player);player.mount(holder,{scale:Math.max(1,Math.min(10,Math.floor(112/Math.max(c.width,c.height))))});
 const select=document.createElement("select");select.setAttribute("aria-label",a.name+"の動作");for(const name of Object.keys(c.clips)){const o=document.createElement("option");o.value=name;o.textContent=name;select.append(o);}panel.append(select,button("再生",()=>player.play(select.value,{restart:true})),button("停止",()=>player.stop()));
 panel.append(button("編集用JSON",()=>download(a.asset,a.key+".v2.puppet.json")),button("組込用JSON",()=>download(L.compile(a.asset),a.key+".v1.puppet.json")),button("軽い組込用（PNG と JSON）",()=>saveSheet(a)),button("動作を編集",()=>{
  try{sessionStorage.setItem("pixel-puppet:library-source",JSON.stringify(a.key));sessionStorage.setItem("pixel-puppet:library-edit",JSON.stringify(a.asset));location.assign("../studio/motion.html#library");}catch(e){message("編集用転送失敗: "+T(e));}
 }),button("削除",()=>remove(a)));
 const details=document.createElement("details"),summary=document.createElement("summary");summary.textContent="素材情報を編集";details.append(summary);
 const name=document.createElement("input"),category=document.createElement("select"),tags=document.createElement("input");
 name.type=tags.type="text";name.maxLength=60;tags.maxLength=160;name.value=a.name;tags.value=a.tags.join(", ");
 for(const [v,t] of Object.entries(categories)){const o=document.createElement("option");o.value=v;o.textContent=t;category.append(o);}category.value=a.category;
 for(const [label,input] of [["素材名",name],["分類",category],["タグ",tags]]){const l=document.createElement("label");l.textContent=label+" ";l.append(input);details.append(l,document.createElement("br"));}
 details.append(button("素材情報を保存",()=>editMetadata(a,name.value,category.value,tags.value)));panel.append(details);
 if(a.older?.length){
  const box=document.createElement("details"),title=document.createElement("summary"),label=document.createElement("label"),pick=document.createElement("select");title.textContent="以前の版";label.textContent="戻す版 ";label.append(pick);
  pick.append(...a.older.map(v=>new Option("第"+v.revision+"版",String(v.revision))));box.append(title,label,button("この版に戻す",()=>restore(a,Number(pick.value))));panel.append(box);
 }
 return panel;
}
async function saveSheet(a){
 try{
  const {png,data}=await PuppetSheet.pack(L.compile(a.asset),{name:a.key,revision:revisionOf(a)}),url=URL.createObjectURL(new Blob([png],{type:"image/png"})),link=document.createElement("a");
  link.href=url;link.download=data.image.file;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  /* WebKit drops one of two back-to-back downloads. */setTimeout(()=>download(data,a.key+".sheet.json"),400);
  message("PNG と JSON を保存しました。2つのファイルは同じ場所に置いてください。");
 }catch(e){message("保存失敗: "+T(e));}
}
// Replaces one asset after checking that nobody changed it meanwhile.
async function change(a,make){
 const {q,revision}=await validated(),i=q.entries.findIndex(x=>x.key===a.key);
 if(i<0||JSON.stringify(q.entries[i])!==JSON.stringify(a))throw Error("素材が変更されました。再読込してください。");
 q.entries[i]=make(q.entries[i]);await save(q,revision);return q.entries[i];
}
async function restore(a,revision){
 if(busy)return;busy=true;syncPending();
 try{const made=await change(a,x=>newVersion(x,x.older.find(v=>v.revision===revision).asset));message("第"+revision+"版の内容を、第"+revisionOf(made)+"版として保存しました。");}
 catch(e){message("変更失敗: "+T(e));}finally{busy=false;syncPending();}
}
// Where the checked asset goes: a new version of a known one, or a separate asset.
function targets(){
 const select=$("local-target"),old=select.value;
 select.replaceChildren(new Option("別の素材として登録",""),...entries.map(a=>new Option("「"+a.name+"」の新しい版にする",a.key)));
 select.value=entries.some(a=>a.key===old)?old:"";$("local-add").textContent=select.value?"新しい版として保存":"新規登録";
}
function aim(key){
 $("local-target").value=entries.some(a=>a.key===key)?key:"";
 const a=entries.find(x=>x.key===$("local-target").value);if(a){$("local-name").value=a.name;$("local-category").value=a.category;$("local-tags").value=a.tags.join(", ");}
 targets();
}
$("local-target").onchange=()=>aim($("local-target").value);
function renderLocal(){
 targets();
 localPlayers.splice(0).forEach(p=>p.destroy());
 const host=$("local-assets");host.replaceChildren();
 const term=$("local-search").value.trim().toLocaleLowerCase(),category=$("local-filter").value;
 const shown=entries.filter(a=>(!category||a.category===category)&&[a.name,...a.tags,...Object.keys(a.asset.clips)].join(" ").toLocaleLowerCase().includes(term));
 for(const a of shown)host.append(card(a));
 message(shown.length+" / "+entries.length+"素材");
}
async function refresh(){
 const n=++readSeq;
 try{const {q}=await validated();if(n!==readSeq)return;entries=q.entries;renderLocal();}
 catch(e){if(n===readSeq){entries=[];localPlayers.splice(0).forEach(p=>p.destroy());$("local-assets").replaceChildren();message("読込拒否: "+T(e));}}
}
function syncPending(){
 $("local-add").disabled=!pending||busy;$("local-cancel").disabled=!pending||busy;
 $("local-file").disabled=busy;for(const id of ["backup-export","backup-file","bundle-export"])$(id).disabled=busy;
}
async function prepare(get,label,key=null){
 if(busy)return;
 const n=++importSeq;pending=null;syncPending();pendingMessage("検証中");
 try{
  const source=await get(),asset=await L.seal(source.version===2?source:L.migrate(source));
  if(n!==importSeq)return;
  await ready;if(n!==importSeq)return;
  pending=asset;$("local-name").value=label.slice(0,60)||asset.id;aim(key??label);pendingMessage("検証済み "+asset.width+" × "+asset.height+" px / "+Object.keys(asset.clips).length+"動作。登録ボタンで保存します。");syncPending();
 }catch(e){if(n===importSeq){pendingMessage("取込拒否: "+T(e));syncPending();}}
}
$("local-file").onchange=()=>{const f=$("local-file").files[0];$("local-file").value="";if(f)prepare(async()=>{if(f.size>4*1024*1024)throw Error("JSONサイズ超過");return JSON.parse(await f.text());},f.name.replace(/(?:\.v[12])?(?:\.puppet)?\.json$/i,""));};
$("local-cancel").onclick=()=>{importSeq++;pending=null;syncPending();pendingMessage("選択を取り消しました");};
$("local-add").onclick=async()=>{
 if(!pending||busy)return;
 const asset=pending,name=$("local-name").value.trim(),category=$("local-category").value,tags=[...new Set($("local-tags").value.split(/[,、]/).map(t=>t.trim()).filter(Boolean))];
 if(!validString(name,60)||!Object.hasOwn(categories,category)||tags.length>12||tags.some(t=>!validString(t,24))){pendingMessage("名前は1〜60文字、タグは各24文字・12個以内です");return;}
 busy=true;syncPending();
 try{
  const target=entries.find(a=>a.key===$("local-target").value);
  if($("local-target").value&&!target)throw Error("素材が変更されました。再読込してください。");
  if(target){const made=await change(target,x=>({...newVersion(x,asset),name,category,tags}));pending=null;aim("");pendingMessage("「"+name+"」の第"+revisionOf(made)+"版として保存しました");return;}
  const {q,revision}=await validated();if(q.entries.length>=32)throw Error("最大32素材です。");
  q.entries.push({key:crypto.randomUUID(),name,category,tags,asset});
  await save(q,revision);pending=null;pendingMessage("新規素材を登録しました");
 }catch(e){pendingMessage("登録失敗: "+T(e));}finally{busy=false;syncPending();}
};
function metadata(name,category,raw){
 name=name.trim();const tags=[...new Set(raw.split(/[,、]/).map(t=>t.trim()).filter(Boolean))];
 if(!validString(name,60)||!Object.hasOwn(categories,category)||tags.length>12||tags.some(t=>!validString(t,24)))throw Error("名前は1〜60文字、タグは各24文字・12個以内です");
 return {name,category,tags};
}
async function editMetadata(a,name,category,tags){
 if(busy)return;
 busy=true;syncPending();
 try{
  const fields=metadata(name,category,tags);await change(a,x=>({...x,...fields}));message("素材情報を保存しました");
 }catch(e){message("変更失敗: "+T(e));}finally{busy=false;syncPending();}
}
async function remove(a){
 if(busy||!confirm("「"+a.name+"」を端末の素材ライブラリから削除しますか？"))return;
 busy=true;syncPending();
 try{
  const {q,revision}=await validated(),found=q.entries.find(x=>x.key===a.key);
  if(!found||JSON.stringify(found)!==JSON.stringify(a))throw Error("素材が変更されました。再読込してください。");
  q.entries=q.entries.filter(x=>x.key!==a.key);await save(q,revision);
 }catch(e){message("削除失敗: "+T(e));}finally{busy=false;syncPending();}
}
const packMessage=s=>$("pack-status").textContent=s;
const byteLength=s=>new TextEncoder().encode(s).length;
const digest=async s=>"sha256:"+Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,"0")).join("");
async function packAction(fn){
 if(busy)return;busy=true;syncPending();packMessage("検証中");
 try{await fn();}catch(e){packMessage("処理拒否: "+T(e));}finally{busy=false;syncPending();}
}
$("backup-export").onclick=()=>packAction(async()=>{
 const {q}=await validated();download({format:"pixel-puppet-library-backup",version:1,registry:q},"puppet-library.backup.json",true);packMessage(q.entries.length+"素材のバックアップを出力しました");
});
$("backup-file").onchange=()=>{
 const f=$("backup-file").files[0];$("backup-file").value="";if(!f)return;
 packAction(async()=>{
  if(f.size>S.LIMIT+256)throw Error("バックアップサイズ超過");
  const b=JSON.parse(await f.text());if(b?.format!=="pixel-puppet-library-backup"||b.version!==1)throw Error("バックアップ形式が不正です");
  const incoming=await sealAll(b.registry),{q,revision}=await validated(),byId=new Map(q.entries.map(a=>[a.key,a])),added=[];
  for(const a of incoming.entries){const old=byId.get(a.key);if(old){if(JSON.stringify(old)!==JSON.stringify(a))throw Error("同一IDで内容が異なります: "+a.name);}else added.push(a);}
  if(q.entries.length+added.length>32)throw Error("最大32素材です");
  const merged={version:1,entries:[...q.entries,...added]};
  if(!added.length){packMessage("追加0素材 / 既存 "+incoming.entries.length+"素材をスキップ");return;}
  if(!confirm(added.length+"素材を追加します。既存 "+(incoming.entries.length-added.length)+"素材はスキップし、現在の素材を上書きしません。")){packMessage("復元を取り消しました");return;}
  await save(merged,revision);packMessage(added.length+"素材を追加復元しました");
 });
};
$("bundle-export").onclick=()=>packAction(async()=>{
 const {q}=await validated(),manifest=[],assets=[];
 for(const a of q.entries){
  const project=L.compile(a.asset),json=JSON.stringify(project),c=E.compile(project);
  manifest.push({key:a.key,name:a.name,category:a.category,tags:a.tags,width:c.width,height:c.height,clips:Object.keys(c.clips),originalHash:a.asset.originalHash,sha256:await digest(json),bytes:byteLength(json),rights:"unverified"});
  assets.push({key:a.key,project});
 }
 download({format:"pixel-puppet-runtime-pack",version:1,manifest,assets},"puppet-runtime.pack.json",true);packMessage(assets.length+"素材の組込用パックを出力しました");
});
$("local-search").oninput=renderLocal;$("local-filter").onchange=renderLocal;$("local-refresh").onclick=refresh;
if(channel)channel.onmessage=()=>refresh();
const ready=refresh();
if(location.hash==="#register"){
 try{const raw=sessionStorage.getItem("pixel-puppet:library-register");if(!raw)throw Error("転送素材がありません");sessionStorage.removeItem("pixel-puppet:library-register");history.replaceState(null,"",location.pathname+location.search);const key=JSON.parse(sessionStorage.getItem("pixel-puppet:library-target"));sessionStorage.removeItem("pixel-puppet:library-target");prepare(()=>JSON.parse(raw),"",key);}catch(e){pendingMessage("転送失敗: "+T(e));}
}
