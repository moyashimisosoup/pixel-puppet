"use strict";
// C08 original: manual pixel transcription from the approved comparison image.
const build = function build(){
 const W=24, F=6, poses=["idle","blink","happy","confused","walk","jump"];
 const outline=["........##......#...",".......#..#....#.#..",".......#...####..#..",".......#.........#..","......#...........#.","..##..#...........#.",".#.#..#...#....#..#.","#..#.###..#....#..##","#.#...#...........#.","#.#...#......#....##",".#.#.####........#..","..#.#.........###...","..##..........#.....","...#..........#.....","...#.......#..#.....","...#..###..#..#.....","....##...##.##......"];
 const base=new Uint8Array(W*W);
 for(let y=0;y<outline.length;y++)for(let x=0;x<outline[y].length;x++)if(outline[y][x]==="#")base[(y+3)*W+x+2]=1;
 const seen=new Set([0]),queue=[0];for(let i=0;i<queue.length;i++){let p=queue[i],x=p%W,y=Math.floor(p/W);for(let [xx,yy] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){if(xx<0||yy<0||xx>=W||yy>=W)continue;let q=yy*W+xx;if(!base[q]&&!seen.has(q)){seen.add(q);queue.push(q);}}}
 for(let i=0;i<base.length;i++)if(!base[i]&&!seen.has(i))base[i]=2;
 function frame(pose,i){
  let src=base.slice();
  const blink=(pose==="idle"&&i===4)||(pose==="blink"&&i>=2&&i<=3)||(pose==="confused"&&i===3);
  if(blink){for(const x of [12,17]){src[9*W+x]=2;src[10*W+x]=1;}}
  if(pose==="happy"&&i>=1&&i<=4){src[12*W+14]=1;src[12*W+16]=1;}
  if(pose==="confused"&&i>=1&&i<=4){src[9*W+12]=2;src[10*W+12]=1;}
  let dy=pose==="happy"?[0,-1,-3,-2,-1,0][i]:pose==="jump"?[0,-2,-3,-3,-1,0][i]:0;
  let dx=pose==="walk"?[-1,0,1,0,-1,0][i]:0;
  const out=new Uint8Array(W*W);
  for(let y=0;y<W;y++)for(let x=0;x<W;x++){let v=src[y*W+x];if(!v)continue;let xx=x+dx,yy=y+dy;
   if(pose==="confused"&&i>0&&i<5&&y<13)xx+=i<=2?-1:1;
   if(pose==="walk"&&y>=17&&x>=5&&x<=17&&i>0&&i<5){if((x<10)===(i%2===1))yy-=1;}
   if(xx>=0&&xx<W&&yy>=0&&yy<W)out[yy*W+xx]=v;
  }return out;
 }
 const atlas=new Uint8Array(W*F*W*poses.length);
 for(let j=0;j<poses.length;j++)for(let f=0;f<F;f++){let p=frame(poses[j],f);for(let y=0;y<W;y++)atlas.set(p.slice(y*W,y*W+W),(j*W+y)*W*F+f*W);}
 const be=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
 function crc(a){let c=0xffffffff;for(const v of a){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
 function chunk(t,b){let a=[...t].map(x=>x.charCodeAt(0));return [...be(b.length),...a,...b,...be(crc([...a,...b]))];}
 function png(p,w,h){let data=[];for(let y=0;y<h;y++){data.push(0);for(let x=0;x<w;x++)data.push(p[y*w+x]);}let z=[0x78,0x01];for(let n=0;n<data.length;){let len=Math.min(65535,data.length-n);z.push(n+len===data.length?1:0,len&255,len>>8,(~len)&255,((~len)>>8)&255);for(let i=n;i<n+len;i++)z.push(data[i]);n+=len;}let a=1,b=0;for(let v of data){a=(a+v)%65521;b=(b+a)%65521;}z.push(...be((b<<16)|a));return [137,80,78,71,13,10,26,10,...chunk("IHDR",[...be(w),...be(h),8,3,0,0,0]),...chunk("PLTE",[0,0,0,20,20,20,255,255,255]),...chunk("tRNS",[0,255,255]),...chunk("IDAT",z),...chunk("IEND",[])];}
 const assets=[{path:"assets/cat-c08.png",bytes:png(base,W,W)},{path:"assets/cat-c08-atlas.png",bytes:png(atlas,W*F,W*poses.length)}];
 return {assets,outline,poses,frame};
};
module.exports=build;
