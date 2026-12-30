import {stepBall} from './football.js';
import {strikeGolfBall,shotPower} from './golf.js';

export const impactTime=.64,swingDuration=1.65;

// Cache a metre grid relative to the ball so the forecast samples terrain
// under the wind-curved path and starts exactly at the current lie.
export function golfForecast(start,yaw,ground,surfaceAt){
 const heights=new Map([[0,new Map([[0,start.y]])]]);
 function row(x,z,t){
  if(!heights.has(x))heights.set(x,new Map());
  const samples=heights.get(x);
  for(let j=z;j<=z+1;j++)if(!samples.has(j))samples.set(j,ground(start.x+x,start.z+j,start.y));
  return samples.get(z)*(1-t)+samples.get(z+1)*t;
 }
 function floor(x,z){
  const dx=x-start.x,dz=z-start.z,i=Math.floor(dx),j=Math.floor(dz),t=dx-i;
  return row(i,j,dz-j)*(1-t)+row(i+1,j,dz-j)*t;
 }
 return (chip,power,wind)=>{
  const b={...start};
  strikeGolfBall(b,yaw,chip,power);
  if(!chip){
   // Follow each surface boundary along a level putt using live resistance.
   const level=()=>start.y,clear=()=>false;
   for(let i=0;i<160&&!b.asleep;i++)stepBall(b,.05,level,clear,surfaceAt);
   return Math.hypot(b.x-start.x,b.z-start.z);
  }
  for(let i=0;i<300&&b.flight;i++)stepBall(b,.05,floor,()=>false,null,()=>true,wind);
  return b.flight?null:Math.hypot(b.x-start.x,b.z-start.z);
 };
}

// The playing position is independent of the editor record and floating origin.
export function createGolfPlay(){
 let swing=null,last=null,charge=null;
 function clear(){swing=null;last=null;charge=null;}
 function sample(){
  if(!last||last.finished)return;
  const {trail,entity}=last,b=entity.renderPosition,p=trail.at(-1);
  last.finished=b.asleep;
  if(b.holed||Math.hypot(b.x-p.x,b.y-p.y,b.z-p.z)>=last.spacing){
   trail.push({x:b.x,y:b.y,z:b.z,holed:b.holed});
   if(trail.length>=1200){
    last.trail=trail.filter((_,i)=>i%2===0);
    last.spacing*=2;
   }
  }else if(b.asleep&&p!==trail[0])Object.assign(p,{x:b.x,y:b.y,z:b.z});
 }
 return {
  get charge(){return charge;},
  startCharge(entity,chip,input,now){
   const b=entity?.renderPosition;
   if(charge||swing||entity?.r.kind!=='golf-ball'||!b?.asleep||b.holed)return false;
   charge={entity,chip,input,now};
   return true;
  },
  release(input,now,yaw){
   if(!charge||charge.input!==input)return false;
   const shot=charge;charge=null;
   return this.begin(shot.entity,yaw,shot.chip,shotPower(now-shot.now));
  },
  cancel(){charge=null;},
  contact(b){
   if(last?.chip&&!last.finished&&last.entity.renderPosition===b&&last.carry===undefined){
    last.carry=Math.hypot(b.x-last.start.x,b.z-last.start.z);
    last.trail.push({x:b.x,y:b.y,z:b.z});
   }
  },
  get swing(){return swing;},
  get last(){return last;},
  clear,
  remove(e){
   if(charge?.entity===e)charge=null;
   if(swing?.entity===e)swing=null;
   if(last?.entity===e)last=null;
  },
  begin(e,yaw,chip,power){
   const b=e?.renderPosition;
   if(swing||e?.r.kind!=='golf-ball'||!b?.asleep||b.holed)return false;
   swing={entity:e,start:{...b},yaw,chip,power,time:0,hit:false};
   return true;
  },
  advance(dt,playing){
   if(!playing){swing=null;charge=null;}
   if(swing){
    swing.time+=dt;
    if(!swing.hit&&swing.time>=impactTime){
     const {entity,yaw,chip,start,power}=swing;
     // Present the contact frame even if a long frame crossed impact.
     swing.time=impactTime;
     if(!strikeGolfBall(entity.renderPosition,yaw,chip,power)){swing=null;return;}
     swing.hit=true;
     last={entity,start,yaw,chip,power,trail:[start],spacing:.055,rotation:entity.ball.quaternion.clone()};
    }
    if(swing.time>=swingDuration)swing=null;
   }
   sample();
  },
  reset(){
   swing=null;charge=null;
   if(!last)return;
   const {entity,start,rotation}=last;
   Object.assign(entity.renderPosition,start,{vx:0,vy:0,vz:0,asleep:true,holed:false});
   entity.y=start.y;
   entity.ball.quaternion.copy(rotation);
   last=null;
   return entity;
  }
 };
}
