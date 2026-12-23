"use strict";
// Pixel readers shared by the Studio checks.
module.exports=page=>{
 const read=(locator,x,y)=>locator.evaluate((c,p)=>Array.from(c.getContext("2d").getImageData(p[0],p[1],1,1).data),[x,y]);
 return {
  readPixel:(x,y)=>read(page.locator("#preview"),x,y),
  posePixel:(x,y)=>read(page.locator("#pose-preview"),x,y),
  thumbnail:(i,x,y)=>read(page.locator("#frames canvas").nth(i),x,y)
 };
};
