import {rng} from '../../world/world.js';

export function paintInterior(canvas,kind){
 const ctx=canvas.getContext('2d'),random=rng(731);
 const noise=ctx.createImageData(128,128);
 for(let i=0;i<noise.data.length;i+=4){
  const v=Math.floor(225+random()*25);
  noise.data[i]=noise.data[i+1]=noise.data[i+2]=v;
  noise.data[i+3]=255;
 }
 ctx.putImageData(noise,0,0);
 if(kind==='timber'){
  for(let x=0;x<128;x+=26){
   ctx.fillStyle='#aaaaaa';ctx.fillRect(x,0,1,128);
   for(let i=0;i<35;i++){
    ctx.fillStyle=`rgba(60,60,60,${.025+random()*.06})`;
    ctx.fillRect(x+2+random()*23,random()*128,.5,8+random()*45);
   }
   ctx.fillStyle='#bbbbbb';ctx.fillRect(x,Math.floor(x/26)%2?40:92,26,1);
  }
 }else if(kind==='tile'){
  ctx.fillStyle='#a9a9a9';
  for(let i=0;i<128;i+=64){ctx.fillRect(i,0,2,128);ctx.fillRect(0,i,128,2);}
 }else if(kind==='carpet'){
  ctx.fillStyle='#dddddd';
  for(let i=0;i<128;i+=4){ctx.fillRect(i,0,1,128);ctx.fillRect(0,i,128,1);}
 }else if(kind==='concrete'){
  ctx.fillStyle='#cccccc';ctx.fillRect(0,0,1,128);ctx.fillRect(0,0,128,1);
 }
 return ctx;
}
