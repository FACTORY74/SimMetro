// Seat locations are model-local, so the same descriptions can be used by
// player interactions and future NPC behaviour.
import {sofaSeatSpacing,sofaSettings} from './sofa.js';

function row(x,z,y,yaw,length){
 const count=Math.max(1,Math.floor(length/.6));
 return Array.from({length:count},(_,i)=>{
  const across=(i-(count-1)/2)*Math.min(.6,length/count);
  return {x:x+Math.cos(yaw)*across,z:z-Math.sin(yaw)*across,y,yaw};
 });
}

export function furnitureSeats(type,boxes){
 if(type!=='chair'&&type!=='sofa')return [];
 const floor=Math.min(...boxes.map(b=>b[1]-b[4]/2));
 const surfaces=boxes.filter(b=>b[1]+b[4]/2-floor>=.35&&b[1]+b[4]/2-floor<=.7&&b[3]>=.3&&b[5]>=.3);
 if(!surfaces.length)return [];
 const base=surfaces.reduce((a,b)=>a[3]*a[5]>=b[3]*b[5]?a:b);
 const height=Math.max(...surfaces.filter(b=>b[3]*b[5]>=base[3]*base[5]*.2).map(b=>b[1]+b[4]/2));
 const backs=boxes.filter(b=>b[1]+b[4]/2>height+.15&&b[4]>.3&&Math.min(b[3],b[5])<.3);
 const back=backs.reduce((a,b)=>!a||b[3]*b[5]>a[3]*a[5]?b:a,null);
 let yaw=0;
 if(back){
  if(back[3]<back[5])yaw=back[0]>base[0]?-Math.PI/2:Math.PI/2;
  else yaw=back[2]>base[2]?Math.PI:0;
 }
 const length=type==='chair'?.5:(Math.abs(Math.sin(yaw))>.5?base[5]:base[3]);
 return row(base[0],base[2],height,yaw,length);
}

export function objectSeats(record){
 switch(record.kind){
  case 'bench':return row(0,0,.56,0,1.7);
  case 'picnic-table':return [...row(0,-.65,.51,Math.PI,1.7),...row(0,.65,.51,0,1.7)];
  case 'interior-chair':return [{x:0,z:0,y:.51,yaw:Math.PI}];
  case 'interior-sofa':{
   const count=sofaSettings(record).sofaSeats;
   return Array.from({length:count},(_,i)=>({x:0,z:(i-(count-1)/2)*sofaSeatSpacing,y:.5,yaw:-Math.PI/2}));
  }
  case 'interior-custom':return furnitureSeats(record.name,record.interiorPieces);
  default:return [];
 }
}

export function worldSeats(local,position){
 const c=Math.cos(position.yaw),s=Math.sin(position.yaw);
 return local.map(seat=>({x:position.x+c*seat.x+s*seat.z,y:position.y+seat.y,
  z:position.z-s*seat.x+c*seat.z,yaw:position.yaw+seat.yaw}));
}

export function nearestSeat(seats,person,occupied,reachable,range=1.6){
 let best=null,nearest=range;
 for(const seat of seats){
  const distance=Math.hypot(person.x-seat.x,person.z-seat.z),height=seat.y-person.y;
  if(distance>=nearest||height<.25||height>.8||occupied(seat)||!reachable(seat))continue;
  best=seat;nearest=distance;
 }
 return best;
}
