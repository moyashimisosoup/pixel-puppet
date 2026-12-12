/* Optional pixel UI raster tools. Runtime-independent, integer tile sampling. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.PuppetUI=factory();})(globalThis,function(){
"use strict";
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
function nineSlice(src,sw,sh,dw,dh,edges){
 if(!int(sw,1,128)||!int(sh,1,128)||!int(dw,1,2048)||!int(dh,1,2048)||!(src instanceof Uint8Array)||src.length!==sw*sh||!Array.isArray(edges)||edges.length!==4)throw Error("invalid nine-slice dimensions");
 const [l,t,r,b]=edges;if(!int(l,0,sw-1)||!int(r,0,sw-1)||!int(t,0,sh-1)||!int(b,0,sh-1)||l+r>=sw||t+b>=sh||l+r>dw||t+b>dh)throw Error("invalid slice edges");
 const map=(x,d,s,a,z)=>x<a?x:x>=d-z?s-(d-x):a+(x-a)%(s-a-z);
 const pixels=new Uint8Array(dw*dh);
 for(let y=0;y<dh;y++)for(let x=0;x<dw;x++)pixels[y*dw+x]=src[map(y,dh,sh,t,b)*sw+map(x,dw,sw,l,r)];
 return pixels;
}
function paint(canvas,pixels,w,h,palette,scale=1){
 if(!int(w,1,2048)||!int(h,1,2048)||pixels.length!==w*h||!int(scale,1,32)||!Array.isArray(palette)||palette[0]!=="#00000000"||palette.length>16||!palette.slice(1).every(v=>/^#[0-9a-f]{6}ff$/i.test(v))||pixels.some(v=>!int(v,0,palette.length-1)))throw Error("invalid raster");
 const ctx=canvas.getContext("2d");canvas.width=w;canvas.height=h;canvas.style.width=w*scale+"px";canvas.style.height=h*scale+"px";canvas.style.imageRendering="pixelated";
 const img=ctx.createImageData(w,h),colors=palette.map(c=>Array.from({length:4},(_,i)=>parseInt(c.slice(1+i*2,3+i*2),16)));pixels.forEach((v,i)=>img.data.set(colors[v],4*i));ctx.putImageData(img,0,0);
}
return Object.freeze({nineSlice,paint});
});
