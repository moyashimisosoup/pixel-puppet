"use strict";
// Offline release rehearsal only. No deployment or artwork rights grant.
const fs=require("node:fs"),path=require("node:path"),cp=require("node:child_process"),crypto=require("node:crypto");
const root=path.resolve(__dirname,"..");
const files=Object.freeze([
 "LICENSE","ASSETS.md","index.html","src/core.js","src/runtime.js","src/demo.js","src/png.js","src/draft.js","src/layers.js","src/checkpoint.js","src/project-store.js","src/library-store.js","src/messages.js","src/weld.js","src/viewport.js","src/selection.js","src/shape-draft.js","src/gif.js","src/proposal.js","src/rig.js","src/image-request.js","src/image-link.js","src/pixelize.js","src/style-convert.js","src/reduce.js","src/review.js","src/sheet.js","src/image-stamps.js","src/animation-request.js","src/animation-stamps.js","src/pixel-ui.js","src/pixel-ui.css",
 "studio/index.html","studio/studio.css","studio/studio.js","studio/resume.js","studio/shell.js","studio/shell.css","studio/motion.html","studio/motion.js","studio/image-request.html","studio/image-request.js","studio/style.html","studio/style.js","studio/style-worker.js","examples/image-request.html","studio/animation-request.html","studio/animation-request.js","examples/animation-request.html",
 "examples/c08.json","examples/runtime.html","examples/developer.html","examples/import.html","examples/ui-kit.html","examples/ui-kit.js",
 "library/index.html","library/library.js","library/catalog.json","library/spark.puppet.json","library/heart.puppet.json","library/chest.puppet.json"
]);
const git=(...args)=>cp.execFileSync("git",args,{cwd:root,encoding:"utf8"}).trim();
function build(dest){
 const dir=path.resolve(dest);if(fs.existsSync(dir))throw Error("output directory already exists");
 const head=git("rev-parse","HEAD");
 if(git("status","--porcelain","--",...files,"tools/stage-web.cjs"))throw Error("stage inputs must be committed");
 // Read only tracked, regular, exact allowlisted files. Reject symlinks, including parent traversal.
 const payload=files.map(name=>{const file=path.join(root,name);if(fs.realpathSync(file)!==file||!fs.statSync(file).isFile())throw Error("invalid stage input "+name);git("ls-files","--error-unmatch",name);return [name,fs.readFileSync(file)];});
 fs.mkdirSync(dir,{recursive:true});
 const manifest={format:1,scope:"internal-release-rehearsal",sourceCommit:head,files:{}};
 for(const [name,b] of payload){const out=path.join(dir,name);fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,b,{flag:"wx"});manifest.files[name]={bytes:b.length,sha256:crypto.createHash("sha256").update(b).digest("hex")};}
 fs.writeFileSync(path.join(dir,"stage-manifest.json"),JSON.stringify(manifest,null,2)+"\n",{flag:"wx"});
 return manifest;
}
if(require.main===module){if(process.argv.length!==3)throw Error("usage: node tools/stage-web.cjs NEW_OUTPUT_DIR");console.log(JSON.stringify(build(process.argv[2]),null,2));}
module.exports={build,files};
