/* Pixel Puppet evaluation GIF export; authoring only, no Runtime dependency. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./core.js"));else root.PuppetGIF=factory(root.PixelPuppet);})(globalThis,function(E){
"use strict";
// GIF89a at native size or a whole multiple. Fixed 16-entry palette; bounded 12-bit dictionary LZW.
// No quantization, dithering, resampling or external dependencies.
// scale repeats every pixel, up to 1024 pixels per side.
function encode(project,clipName,scale=1){
 const c=E.compile(project);
 if(!Object.hasOwn(c.clips,clipName))throw Error("unknown GIF clip");
 const clip=c.clips[clipName],w=c.width*scale,h=c.height*scale,bytes=[];
 if(!Number.isInteger(scale)||scale<1||(scale>1&&Math.max(w,h)>1024))throw Error("GIF is too large");
 const enlarge=pixels=>{if(scale===1)return pixels;const out=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)out[y*w+x]=pixels[Math.floor(y/scale)*c.width+Math.floor(x/scale)];return out;};
 const put=(...v)=>bytes.push(...v),word=v=>put(v&255,v>>8&255),ascii=s=>{for(const ch of s)put(ch.charCodeAt(0));};
 ascii("GIF89a");word(w);word(h);put(0xf3,0,0);
 for(let i=0;i<16;i++){const color=c.palette[i]||"#00000000";put(...[1,3,5].map(j=>parseInt(color.slice(j,j+2),16)));}
 // NETSCAPE repeat count 0 = indefinite; no extension for non-looping clips.
 if(clip.loop){put(0x21,0xff,11);ascii("NETSCAPE2.0");put(3,1,0,0,0);}
 let sourceMs=0,encodedMs=0;
 const delays=[];
 for(const f of clip.frames){
  sourceMs+=f.ms;
  // Round the cumulative target; 2cs minimum avoids common decoder 1cs clamping.
  const cs=Math.max(2,Math.round((sourceMs-encodedMs)/10));encodedMs+=cs*10;delays.push(cs*10);
  // Full-canvas frames, disposal=restore background, transparent palette index 0.
  put(0x21,0xf9,4,0x09);word(cs);put(0,0);
  put(0x2c);word(0);word(0);word(w);word(h);put(0,4);
  let bits=0,n=0,block=[],width=5,next=18;
  // Prefix code + 4-bit suffix gives a collision-free integer key.
  // Dictionary is per frame; at 4096 entries clear rather than grow.
  const dictionary=new Map();
  function emit(v){bits|=v<<n;n+=width;while(n>=8){block.push(bits&255);bits>>>=8;n-=8;if(block.length===255){put(255,...block);block=[];}}}
  function reset(){dictionary.clear();width=5;next=18;}
  // GIF decoder creates a dictionary entry one data code behind the encoder.
  // Emit the boundary code at the old width, then widen before the next code.
  function dataCode(v){emit(v);if(width<12&&next===(1<<width))width++;}
  const pixels=enlarge(f.pixels);emit(16);let prefix=pixels[0];
  for(let i=1;i<pixels.length;i++){
   const suffix=pixels[i],key=prefix*16+suffix,found=dictionary.get(key);
   if(found!==undefined){prefix=found;continue;}
   dataCode(prefix);
   if(next<4096)dictionary.set(key,next++);
   else{emit(16);reset();}
   prefix=suffix;
  }
  dataCode(prefix);emit(17);if(n)block.push(bits&255);
  if(block.length)put(block.length,...block);put(0);
 }
 put(0x3b);
 return {bytes:Uint8Array.from(bytes),width:w,height:h,loop:clip.loop,sourceMs,encodedMs,delays};
}
return Object.freeze({encode});
});
