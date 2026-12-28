import {rng} from '../../world/world.js';

export function skipJunk({box,local},seed){
 const random=rng(seed),colours=[0x92734e,0x725132,0x89969e,0xb6b5a9,0x554b45,0x637665];
 box(0,.49,0,2.25,.6,1.4,0x554b45);
 for(let row=0;row<4;row++)for(let column=0;column<6;column++){
  const x=(column-2.5)*.43+(random()-.5)*.08,z=(row-1.5)*.35;
  const h=.25+random()*.35;
  local(x,.75+h/2,z,(random()-.5)*.4,random()*Math.PI,(random()-.5)*.4,
   ()=>box(0,0,0,.22+random()*.17,h,.2+random()*.12,colours[Math.floor(random()*colours.length)]));
 }
 for(let i=0;i<5;i++){
  local((random()-.5)*1.7,1.05+random()*.2,(random()-.5)*.8,0,(random()-.5)*.7,(random()-.5)*.18,
   ()=>box(0,0,0,1.2+random()*.5,.07,.15,0x92734e));
 }
}
