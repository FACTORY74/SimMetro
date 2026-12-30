import {golfBallRadius,rough} from './golf.js';

export const ballRadius=.11;
export const footballSurfaces={
 'patch-fairway':{resistance:.78,restitution:.56,retention:.85},
 'patch-green':{resistance:.38,restitution:.65,retention:.94},
 'patch-tee-box':{resistance:.68,restitution:.6,retention:.89},
 'patch-bunker':{resistance:3.6,restitution:.16,retention:.32}
};

// Coordinates track the bottom of the ball, like the player's feet.
export function footballState({x,y,z},radius=ballRadius){
 return {x,y,z,radius,flight:false,vx:0,vy:0,vz:0,cooldown:0,asleep:false};
}

export function kickBall(b,player,dx,dz,dt){
 const distance=Math.hypot(dx,dz),x=b.x-player.x,z=b.z-player.z;
 if(b.cooldown>0||!distance||Math.hypot(x,z)>.55||b.y-player.y>.42||
    b.y-player.y<-.21||x*dx+z*dz<0)return false;
 const running=distance>3*dt,speed=running?15:2.8;
 Object.assign(b,{vx:dx/distance*speed,vz:dz/distance*speed,vy:running?5:1.05,cooldown:.32,asleep:false});
 return true;
}

export function throwBall(b,yaw,pitch){
 const angle=Math.max(-1.35,Math.min(1.45,pitch+.24)),speed=11*Math.cos(angle);
 Object.assign(b,{vx:-Math.sin(yaw)*speed,vz:-Math.cos(yaw)*speed,vy:11*Math.sin(angle),cooldown:.4,asleep:false});
}

const defaultSurface={resistance:.62,restitution:.69,retention:.92};
export function stepBall(b,dt,ground,blocked,surfaceAt,onGround,wind){
 if(dt<=0)return;
 b.cooldown=Math.max(0,b.cooldown-dt);
 if(b.asleep)return;
 // Use finer steps for cup contact after landing.
 const r=b.radius??ballRadius;
 const n=Math.ceil(dt*Math.max(120,Math.hypot(b.vx,b.vy,b.vz)/(b.flight ? .09 : .8*r))),h=dt/n;
 for(let i=0;i<n;i++){
  // Apply a fraction of the indicated wind to relative airspeed during
  // golf carry. The first ground contact ends the wind response.
  const influence=b.flight&&r===golfBallRadius ? .16 : 0;
  const wx=influence*(wind?.windX??0),wz=influence*(wind?.windZ??0);
  const drag=1/(1+(b.flight ? .006 : .015)*Math.hypot(b.vx-wx,b.vy,b.vz-wz)*h);
  b.vx=wx+(b.vx-wx)*drag;b.vz=wz+(b.vz-wz)*drag;b.vy=b.vy*drag-9.81*h;
  const x=b.x+b.vx*h,z=b.z+b.vz*h;
  if(b.vx&&blocked(x,b.z,b.y))b.vx*=-.71;
  else b.x=x;
  if(b.vz&&blocked(b.x,z,b.y))b.vz*=-.71;
  else b.z=z;
  const floor=ground(b.x,b.z,b.y);
  b.y+=b.vy*h;
  if(b.y>floor)continue;
  b.y=floor;
  const landing=b.flight;
  b.flight=false;
  if(onGround?.(b))return;
  // Estimate the contact normal over a diameter. Ignore abrupt ledges.
  const slope=delta=>Math.abs(delta)>2*r?0:delta/(2*r);
  const sx=slope(ground(b.x+r,b.z,b.y)-ground(b.x-r,b.z,b.y));
  const sz=slope(ground(b.x,b.z+r,b.y)-ground(b.x,b.z-r,b.y));
  const length=Math.hypot(sx,1,sz),normal=(b.vy-sx*b.vx-sz*b.vz)/length;
  if(normal>0&&!landing)continue;
  const golf=r===golfBallRadius;
  const {resistance,restitution,retention}=surfaceAt?.(b.x,b.z)??(golf?rough:defaultSurface);
  // Fast, steep shots lose more energy to the turf on first impact.
  const loss=landing&&normal< -7?7/-normal:1;
  const bounce=normal<-.65;
  if(golf&&(landing||bounce)){
   // Dampen along the slope, including glancing shots that land without
   // bouncing. Scaling only X/Z can leave excess speed on steep banks.
   const tangent=retention*loss;
   const rebound=bounce?-normal*restitution*loss:0;
   const impulse=(rebound-normal*tangent)/length;
   b.vx=b.vx*tangent-sx*impulse;
   b.vz=b.vz*tangent-sz*impulse;
   b.vy=b.vy*tangent+impulse;
  }else{
   const impulse=-(bounce?1+restitution:1)*normal/length;
   b.vx-=sx*impulse;b.vz-=sz*impulse;b.vy+=impulse;
   if(bounce){b.vx*=retention;b.vz*=retention;}
  }
  if(bounce)continue;
  const speed=Math.hypot(b.vx,b.vy,b.vz);
  // Rolling resistance holds a resting ball on gentle grades.
  if(speed<=resistance*h){
   b.vx=b.vy=b.vz=0;b.asleep=true;
   return;
  }
  const roll=1-resistance*h/speed;
  b.vx*=roll;b.vz*=roll;b.vy*=roll;
 }
}
