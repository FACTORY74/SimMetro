import {rng} from '../../world/world.js';
const steel=0x354952,alloy=0x9bafaf,orange=0xd98a38,timber=0xad8058,card=0xc7a475;

// The two roller shutters are closed. The central personnel door is open.
export function industrialExterior(add,plan,accent){
 const {w,d,rise}=plan,front=d/2,warehouse=plan.kind==='warehouse';
 add(0,2.84,front+.62,3.6,.18,1.48,accent);
 const band=rise-.6,ribHeight=rise-2.84;
 add(0,band,front+.1,w,.2,.12,accent);
 for(const r of plan.rooms)if(r.type==='receiving'||r.type==='dispatch'){
  const x=r.x,side=r.z<0?-1:1;
  function shutter(u,y,v,a,b,c,colour){
   add(x+u,y,side*(front+v),a,b,c,colour);
  }
  shutter(0,2.1,0,4.35,4.2,.22,steel);
  for(let i=0;i<14;i++)shutter(0,.15+i*.3,0,4.12,.26,.26,alloy);
  shutter(0,4.36,.11,4.65,.32,.48,accent);
  for(const sign of [-1,1]){
   const u=sign*2.26;
   shutter(u,2.1,0,.17,4.2,.36,steel);
   shutter(u,.6,.42,.24,1.2,.24,orange);
   for(const y of [.4,.88])shutter(u,y,.42,.25,.19,.25,steel);
  }
 }
 for(const sign of [-1,1]){
  for(let z=-front+.2;z<front;z+=.7){
   for(const p of exteriorWallPanels(plan,{level:0,x:sign*w/2,z,w:.07,d:.055},0,ribHeight))
    add(p.x+sign*.12,p.y,p.z,p.w,p.h,p.d,accent);
  }
  add(sign*(w/2+.12),band,0,.12,.2,d,accent);
  add(sign*4.95,rise/2,front+.09,.18,rise,.18,accent);
 }
 if(warehouse){
  for(const x of [-8,-4,0,4,8]){
   add(x,rise+.24,0,1.9,.19,d-3,steel);
   add(x,rise+.36,0,1.68,.1,d-3.2,0x88a7af);
   for(let z=-6;z<=6;z+=3)add(x,rise+.42,z,1.78,.06,.075,alloy);
  }
  return;
 }
 // Roof stack and raised vent housings retain the factory silhouette.
 add(-6.6,rise+1.7,-5,1.25,3.4,1.25,0x6d6159);
 add(-6.6,rise+3.45,-5,1.5,.18,1.5,steel);
 for(const x of [-2.5,3.5]){
  add(x,rise+.52,-1,3.6,.8,6,alloy);
  add(x,rise+.98,-1,3.85,.14,6.24,steel);
  for(let i=0;i<4;i++)add(x,rise+.31+i*.15,-1,3.68,.055,6.08,accent);
 }
}

export function industrialEquipment(type,put,along,w,d,accent,random=rng(0)){
 const length=Math.max(w,d),depth=Math.min(w,d);
 switch(type){
  case 'rack':
   for(const u of [-1,1])for(const v of [-1,1])
    put(u*(w/2-.05),1.65,v*(d/2-.05),.1,3.3,.1,steel);
   for(let i=0;i<3;i++){
    const y=.17+i*1.1,n=Math.floor(d);
    put(0,y,0,w-.2,.13,d-.2,orange);
    for(let j=0;j<n;j++){
     if(random()<.18)continue;
     const z=d*((j+.5)/n-.5)+(random()-.5)*.1,h=.6+random()*.14;
     put(0,y+.065+h/2,z,w-.25,h,d/n-.14,random()<.5?card:timber);
     put(0,y+.065+h*.6,z,w-.22,.19,.3,0xf3e9d2);
    }
   }
   break;
  case 'pallet':
   put(0,.1,0,w,.2,d,timber);
   for(const sign of [-1,1]){
    put(sign*.31,.58,0,.58,.76,d-.12,card);
    put(sign*.31,.58,0,.09,.77,d-.1,accent);
   }
   break;
  case 'conveyor':{
   along(0,.78,0,length,.2,depth,steel);
   for(const s of [-1,1]){
    along(0,.97,s*(depth/2-.05),length,.18,.1,orange);
    for(const t of [-.42,0,.42])along(t*length,.36,s*(depth/2-.1),.1,.72,.13,steel);
   }
   const n=Math.floor(length/.31);
   for(let i=0;i<n;i++)along(length*((i+.5)/n-.5),.94,0,.24,.12,depth-.2,alloy);
   for(const u of [-.32,.12,.37])along(u*length,1.23,0,.62,.46,.58,card);
   break;
  }
  case 'machine':
   put(0,.21,0,w,.42,d,steel);
   put(0,1.37,-d*.16,w-.1,1.92,d*.62,accent);
   put(0,1.43,d*.16,w-.47,1.22,.09,steel);
   put(0,1.59,d*.19,w-.65,.67,.06,0x78a7af);
   put(0,.87,d*.31,w-.24,.15,d*.36,alloy);
   put(w*.32,1.36,d*.32,.42,.68,.22,steel);
   put(w*.32,1.48,d*.38,.32,.27,.045,0x9ccbc4);
   put(0,2.4,-d*.16,w,.14,d*.68,orange);
   break;
  case 'bench':
   for(const s of [-1,1])along(s*(length/2-.18),.44,0,.15,.88,depth-.17,steel);
   along(0,.93,0,length,.12,depth,timber);
   along(0,1.31,-depth*.43,length,.64,.1,accent);
   for(let i=0;i<3;i++)along(length*(i-1)*.25,1.11,0,.32,.24,.42,i===1?orange:alloy);
   break;
  case 'locker':
   for(let i=-2;i<=2;i++){
    put(0,1,i*.5,w,2,.47,accent);
    put(-w/2,1,i*.5,.045,.17,.055,alloy);
    for(let k=0;k<3;k++)put(-w/2,1.68+k*.06,i*.5,.03,.025,.28,steel);
   }
   break;
 }
}
import {exteriorWallPanels} from '../../world/building-windows.js';

