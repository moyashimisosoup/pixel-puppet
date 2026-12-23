"use strict";
// Read-only loopback server for browser checks. Reads the file before answering, so a missing file is always a clean 404.
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".gif":"image/gif",".webp":"image/webp",".webmanifest":"application/manifest+json"};
module.exports=root=>http.createServer((req,res)=>{
 let data,file;
 try{
  file=path.resolve(root,"."+decodeURIComponent(new URL(req.url,"http://localhost").pathname));
  if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(fs.statSync(file).isDirectory())file=path.join(file,"index.html");
  data=fs.readFileSync(file);
 }catch{res.writeHead(404).end();return;}
 res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"});res.end(data);
});
