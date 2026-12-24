"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=name=>fs.readFileSync(path.resolve(__dirname,"..",name),"utf8");
test("copied runtime files name the license and the license stays limited to code",()=>{
 for(const name of ["src/core.js","src/runtime.js"])assert.match(read(name).split("\n")[0],/MIT License/,name);
 const license=read("LICENSE");assert.match(license,/^MIT License\n/);assert.match(license,/program code only/);
 for(const name of ["LICENSE","ASSETS.md"])assert.ok(require("../tools/stage-web.cjs").files.includes(name),name);
});
test("every artwork file listed as excluded exists",()=>{
 const rows=read("ASSETS.md").split("\n").filter(l=>l.startsWith("| ")&&l.includes("`"));
 assert.equal(rows.length,5);
 for(const name of rows.join().match(/`[a-z]+\/[^`]+`/g))assert.ok(fs.existsSync(path.resolve(__dirname,"..",name.slice(1,-1))),name);
});
