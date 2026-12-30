import * as T from 'three';
import {impactTime} from '../world/golf-play.js';

// A cutaway shows contact and the first bounce without changing the user's view mode.
export function golfCamera(camera,swing,origin){
 const {start,yaw,time,entity}=swing,b=entity.renderPosition;
 const s=Math.sin(yaw),c=Math.cos(yaw);
 const t=Math.min(1,Math.max(0,(time-impactTime)/.65)),follow=t*t*(3-2*t);
 const x=start.x-origin.x,z=start.z-origin.z,y=start.y-origin.y;
 const side=2.25-1.5*follow;
 camera.position.set(x+3*s+side*c,y+1.95+follow*.55,z+3*c-side*s);
 camera.lookAt(x-.32*c+(b.x-start.x)*follow*.62,y+.71+(b.y-start.y)*follow*.5,
  z+.32*s+(b.z-start.z)*follow*.62);
}

// Project in camera space before dividing by depth so a ball behind the
// player points to the correct edge instead of flipping across the screen.
export function markerPosition(p,width,height,focal){
 const depth=Math.max(.01,-p.z);
 let dx=p.x*focal/depth,dy=-p.y*focal/depth;
 if(p.z>=0){
  dx=p.x*focal;dy=Math.max(.15,p.z)*focal;
 }
 const scale=Math.max(1,Math.abs(dx)/Math.max(1,width/2-65),Math.abs(dy)/Math.max(1,height/2-88));
 const edge=scale>1||p.z>=0;
 return {x:width/2+dx/scale,y:height/2+dy/scale,angle:edge?Math.atan2(-dx,dy):0,edge};
}

export function createGolfOverlay(canvas){
 const ctx=canvas.getContext('2d'),v=new T.Vector3();
 return function draw(camera,origin,player,ball,trail){
  if(!ball){canvas.hidden=true;return;}
  canvas.hidden=false;
  const w=innerWidth,h=innerHeight,dpr=Math.min(2,devicePixelRatio);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const focal=camera.projectionMatrix.elements[5]*h/2;
  const local=p=>v.set(p.x-origin.x,p.y-origin.y+ball.radius,p.z-origin.z).applyMatrix4(camera.matrixWorldInverse);
  ctx.lineCap='round';ctx.lineJoin='round';
  if(trail?.length>1){
   ctx.beginPath();
   let connected=false;
   for(const point of trail){
    const p=local(point);
    if(p.z>=-camera.near){connected=false;continue;}
    const x=w/2-p.x*focal/p.z,y=h/2+p.y*focal/p.z;
    if(connected)ctx.lineTo(x,y);else ctx.moveTo(x,y);
    connected=true;
   }
   ctx.lineWidth=5;ctx.strokeStyle='#072a35ac';ctx.stroke();
   ctx.lineWidth=2.5;ctx.strokeStyle='#87fff2';ctx.stroke();
  }
  const {x,y,angle,edge}=markerPosition(local(ball),w,h,focal);
  const distance=Math.hypot(ball.x-player.x,ball.z-player.z);
  const text=ball.holed?'Holed':(distance<10?distance.toFixed(1):Math.round(distance))+' m';
  if(!edge){
   ctx.beginPath();ctx.arc(x,y,4.5,0,2*Math.PI);
   ctx.fillStyle='#fff';ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle='#113031';ctx.stroke();
  }
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  ctx.translate(0,edge?20:-7);
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-11,-14);ctx.lineTo(-4,-14);
  ctx.lineTo(-4,-25);ctx.lineTo(4,-25);ctx.lineTo(4,-14);ctx.lineTo(11,-14);ctx.closePath();
  ctx.strokeStyle='#112524';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#ffdb49';ctx.fill();
  ctx.restore();
  const labelX=x+Math.sin(angle)*(edge?34:0),labelY=y-Math.cos(angle)*(edge?34:48);
  ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  const width=ctx.measureText(text).width+18;
  ctx.fillStyle='#102322ed';ctx.beginPath();ctx.roundRect(labelX-width/2,labelY-11,width,22,8);ctx.fill();
  ctx.fillStyle='#fff';ctx.fillText(text,labelX,labelY);
 };
}
