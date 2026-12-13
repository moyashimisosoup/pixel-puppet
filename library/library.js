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
load().catch(e=>document.getElementById("status").textContent=e.message);
addEventListener("pagehide",e=>{if(!e.persisted){players.forEach(p=>p.destroy());localPlayers.forEach(p=>p.destroy());}});
const $=id=>document.getElementById(id),L=PuppetLayers,E=PixelPuppet,C=PuppetCheckpoint;
const categories={character:"キャラクター",icon:"アイコン",ui:"UIパーツ",scene:"背景・装飾",other:"その他"};
let entries=[],pending=null,importSeq=0,readSeq=0,busy=false;
const message=s=>$("local-status").textContent=s;
const pendingMessage=s=>$("pending-info").textContent=s;
const storeKey="library";
const empty=()=>({version:1,entries:[]});
const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const validString=(s,n)=>typeof s==="string"&&s.length>0&&s.length<=n&&s===s.trim();
function checkRegistry(q){
 if(!obj(q)||q.version!==1||!Array.isArray(q.entries)||q.entries.length>32)throw Error("ライブラリ形式が不正です");
 const ids=new Set();
 for(const a of q.entries){
  if(!obj(a)||!validString(a.key,36)||!/^[a-f0-9-]{36}$/.test(a.key)||ids.has(a.key)||!validString(a.name,60)||!Object.hasOwn(categories,a.category)||!Array.isArray(a.tags)||a.tags.length>12||a.tags.some(t=>!validString(t,24))||!obj(a.asset)||a.asset.version!==2||!/^sha256:[a-f0-9]{64}$/.test(a.asset.originalHash))throw Error("ライブラリの素材形式が不正です");
  ids.add(a.key);
 }
 return q;
}
function readRaw(){return checkRegistry(C.read(localStorage,storeKey)??empty());}
async function validated(raw){
 const q=readRaw(),key=JSON.stringify(q);
 if(raw!==undefined&&key!==raw)throw Error("ライブラリが変更されました。再読込してください。");
 for(const a of q.entries)await L.seal(a.asset);
 if(JSON.stringify(readRaw())!==key)throw Error("ライブラリが変更されました。再読込してください。");
 return q;
}
function download(asset,name,compact=false){
 const url=URL.createObjectURL(new Blob([JSON.stringify(asset,null,compact?0:2)],{type:"application/json"})),a=document.createElement("a");
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function button(text,action){const b=document.createElement("button");b.className="pp-button";b.textContent=text;b.onclick=action;return b;}
function card(a){
 const panel=document.createElement("section");panel.className="pp-panel local-card";panel.dataset.key=a.key;
 const heading=document.createElement("h3");heading.textContent=a.name;panel.append(heading);
 const c=E.compile(L.compile(a.asset)),meta=document.createElement("small");meta.textContent=categories[a.category]+" / "+c.width+" × "+c.height+" px / "+Object.keys(c.clips).length+"動作"+(a.tags.length?" / "+a.tags.join("・"):"");panel.append(meta);
 const holder=document.createElement("div");panel.append(holder);
 const player=Puppet.create(L.compile(a.asset));localPlayers.push(player);player.mount(holder,{scale:Math.max(1,Math.min(10,Math.floor(112/Math.max(c.width,c.height))))});
 const select=document.createElement("select");select.setAttribute("aria-label",a.name+"の動作");for(const name of Object.keys(c.clips)){const o=document.createElement("option");o.value=name;o.textContent=name;select.append(o);}panel.append(select,button("再生",()=>player.play(select.value,{restart:true})),button("停止",()=>player.stop()));
 panel.append(button("編集用JSON",()=>download(a.asset,a.key+".v2.puppet.json")),button("組込用JSON",()=>download(L.compile(a.asset),a.key+".v1.puppet.json")),button("動作を編集",()=>{
  try{sessionStorage.setItem("pixel-puppet:library-edit",JSON.stringify(a.asset));location.assign("../studio/motion.html#library");}catch(e){message("編集用転送失敗: "+e.message);}
 }),button("削除",()=>remove(a)));
 const details=document.createElement("details"),summary=document.createElement("summary");summary.textContent="素材情報を編集";details.append(summary);
 const name=document.createElement("input"),category=document.createElement("select"),tags=document.createElement("input");
 name.type=tags.type="text";name.maxLength=60;tags.maxLength=160;name.value=a.name;tags.value=a.tags.join(", ");
 for(const [v,t] of Object.entries(categories)){const o=document.createElement("option");o.value=v;o.textContent=t;category.append(o);}category.value=a.category;
 for(const [label,input] of [["素材名",name],["分類",category],["タグ",tags]]){const l=document.createElement("label");l.textContent=label+" ";l.append(input);details.append(l,document.createElement("br"));}
 details.append(button("素材情報を保存",()=>editMetadata(a,name.value,category.value,tags.value)));panel.append(details);
 return panel;
}
function renderLocal(){
 localPlayers.splice(0).forEach(p=>p.destroy());
 const host=$("local-assets");host.replaceChildren();
 const term=$("local-search").value.trim().toLocaleLowerCase(),category=$("local-filter").value;
 const shown=entries.filter(a=>(!category||a.category===category)&&[a.name,...a.tags,...Object.keys(a.asset.clips)].join(" ").toLocaleLowerCase().includes(term));
 for(const a of shown)host.append(card(a));
 message(shown.length+" / "+entries.length+"素材");
}
async function refresh(){
 const n=++readSeq;
 try{const q=await validated();if(n!==readSeq)return;entries=q.entries;renderLocal();}
 catch(e){if(n===readSeq){entries=[];localPlayers.splice(0).forEach(p=>p.destroy());$("local-assets").replaceChildren();message("読込拒否: "+e.message);}}
}
function syncPending(){
 $("local-add").disabled=!pending||busy;$("local-cancel").disabled=!pending||busy;
 $("local-file").disabled=busy;for(const id of ["backup-export","backup-file","bundle-export"])$(id).disabled=busy;
}
async function prepare(get,label){
 if(busy)return;
 const n=++importSeq;pending=null;syncPending();pendingMessage("検証中");
 try{
  const source=await get(),asset=await L.seal(source.version===2?source:L.migrate(source));
  if(n!==importSeq)return;
  pending=asset;$("local-name").value=label.slice(0,60)||asset.id;pendingMessage("検証済み "+asset.width+" × "+asset.height+" px / "+Object.keys(asset.clips).length+"動作。登録ボタンで保存します。");syncPending();
 }catch(e){if(n===importSeq){pendingMessage("取込拒否: "+e.message);syncPending();}}
}
$("local-file").onchange=()=>{const f=$("local-file").files[0];$("local-file").value="";if(f)prepare(async()=>{if(f.size>4*1024*1024)throw Error("JSONサイズ超過");return JSON.parse(await f.text());},f.name.replace(/(?:\.v[12])?(?:\.puppet)?\.json$/i,""));};
$("local-cancel").onclick=()=>{importSeq++;pending=null;syncPending();pendingMessage("選択を取り消しました");};
$("local-add").onclick=async()=>{
 if(!pending||busy)return;
 const asset=pending,name=$("local-name").value.trim(),category=$("local-category").value,tags=[...new Set($("local-tags").value.split(/[,、]/).map(t=>t.trim()).filter(Boolean))];
 if(!validString(name,60)||!Object.hasOwn(categories,category)||tags.length>12||tags.some(t=>!validString(t,24))){pendingMessage("名前は1〜60文字、タグは各24文字・12個以内です");return;}
 busy=true;syncPending();
 try{
  const q=await validated();if(q.entries.length>=32)throw Error("最大32素材です。");
  q.entries.push({key:crypto.randomUUID(),name,category,tags,asset});
  C.store(localStorage,storeKey,q);pending=null;entries=q.entries;readSeq++;renderLocal();pendingMessage("新規素材を登録しました");
 }catch(e){pendingMessage("登録失敗: "+e.message);}finally{busy=false;syncPending();}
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
  const fields=metadata(name,category,tags),q=await validated(),i=q.entries.findIndex(x=>x.key===a.key);
  if(i<0||JSON.stringify(q.entries[i])!==JSON.stringify(a))throw Error("素材が変更されました。再読込してください。");
  q.entries[i]={...q.entries[i],...fields};C.store(localStorage,storeKey,q);entries=q.entries;readSeq++;renderLocal();message("素材情報を保存しました");
 }catch(e){message("変更失敗: "+e.message);}finally{busy=false;syncPending();}
}
async function remove(a){
 if(busy||!confirm("「"+a.name+"」を端末の素材ライブラリから削除しますか？"))return;
 busy=true;syncPending();
 try{
  const q=await validated(),found=q.entries.find(x=>x.key===a.key);
  if(!found||JSON.stringify(found)!==JSON.stringify(a))throw Error("素材が変更されました。再読込してください。");
  q.entries=q.entries.filter(x=>x.key!==a.key);C.store(localStorage,storeKey,q);entries=q.entries;readSeq++;renderLocal();
 }catch(e){message("削除失敗: "+e.message);}finally{busy=false;syncPending();}
}
const packMessage=s=>$("pack-status").textContent=s;
const byteLength=s=>new TextEncoder().encode(s).length;
const digest=async s=>"sha256:"+Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,"0")).join("");
async function packAction(fn){
 if(busy)return;busy=true;syncPending();packMessage("検証中");
 try{await fn();}catch(e){packMessage("処理拒否: "+e.message);}finally{busy=false;syncPending();}
}
$("backup-export").onclick=()=>packAction(async()=>{
 const q=await validated();download({format:"pixel-puppet-library-backup",version:1,registry:q},"puppet-library.backup.json",true);packMessage(q.entries.length+"素材のバックアップを出力しました");
});
$("backup-file").onchange=()=>{
 const f=$("backup-file").files[0];$("backup-file").value="";if(!f)return;
 packAction(async()=>{
  if(f.size>4*1024*1024+256)throw Error("バックアップサイズ超過");
  const b=JSON.parse(await f.text());if(b?.format!=="pixel-puppet-library-backup"||b.version!==1)throw Error("バックアップ形式が不正です");
  const incoming=checkRegistry(b.registry);for(const a of incoming.entries)await L.seal(a.asset);
  const q=await validated(),byId=new Map(q.entries.map(a=>[a.key,a])),added=[];
  for(const a of incoming.entries){const old=byId.get(a.key);if(old){if(JSON.stringify(old)!==JSON.stringify(a))throw Error("同一IDで内容が異なります: "+a.name);}else added.push(a);}
  if(q.entries.length+added.length>32)throw Error("最大32素材です");
  const merged={version:1,entries:[...q.entries,...added]};
  if(byteLength(JSON.stringify({format:1,slot:storeKey,asset:merged}))>4*1024*1024)throw Error("保存容量上限（4 MiB）");
  if(!added.length){packMessage("追加0素材 / 既存 "+incoming.entries.length+"素材をスキップ");return;}
  if(!confirm(added.length+"素材を追加します。既存 "+(incoming.entries.length-added.length)+"素材はスキップし、現在の素材を上書きしません。")){packMessage("復元を取り消しました");return;}
  // No await between the current registry check and the synchronous storage write.
  if(JSON.stringify(readRaw())!==JSON.stringify(q))throw Error("ライブラリが変更されました。再読込してください。");
  C.store(localStorage,storeKey,merged);entries=merged.entries;readSeq++;renderLocal();packMessage(added.length+"素材を追加復元しました");
 });
};
$("bundle-export").onclick=()=>packAction(async()=>{
 const q=await validated(),manifest=[],assets=[];
 for(const a of q.entries){
  const project=L.compile(a.asset),json=JSON.stringify(project),c=E.compile(project);
  manifest.push({key:a.key,name:a.name,category:a.category,tags:a.tags,width:c.width,height:c.height,clips:Object.keys(c.clips),originalHash:a.asset.originalHash,sha256:await digest(json),bytes:byteLength(json),rights:"unverified"});
  assets.push({key:a.key,project});
 }
 download({format:"pixel-puppet-runtime-pack",version:1,manifest,assets},"puppet-runtime.pack.json",true);packMessage(assets.length+"素材の組込用パックを出力しました");
});
$("local-search").oninput=renderLocal;$("local-filter").onchange=renderLocal;$("local-refresh").onclick=refresh;
addEventListener("storage",e=>{if(e.key==="pixel-puppet:checkpoint:v1:library")refresh();});
refresh();
if(location.hash==="#register"){
 try{const raw=sessionStorage.getItem("pixel-puppet:library-register");if(!raw)throw Error("転送素材がありません");sessionStorage.removeItem("pixel-puppet:library-register");history.replaceState(null,"",location.pathname+location.search);prepare(()=>JSON.parse(raw),"");}catch(e){pendingMessage("転送失敗: "+e.message);}
}
