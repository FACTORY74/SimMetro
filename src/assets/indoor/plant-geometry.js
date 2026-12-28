import {rng} from '../../world/world.js';
import {defaultPotColour} from '../../world/interior-items.js';

// Cross sections in units of pot radius and height, from foot to lip.
const profiles=[
 [[.62,0],[.89,.8],[1,.8],[1,1]],
 [[.86,0],[.86,.08],[1,.12],[1,1]],
 [[.55,0],[.85,.18],[1,.55],[.82,.96],[.84,1]],
 [[.63,0],[.63,.12],[1,.72],[.94,.94],[1,1]]
];
const polar=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
const offset=([x,y,z],a,r,h)=>[x+r*Math.cos(a),y+h,z+r*Math.sin(a)];

export function plantPot(triangle,{potSeed=0,potColour=defaultPotColour}={}){
 const variant=(potSeed%12+12)%12,sides=[4,6,8][variant%3],step=2*Math.PI/sides;
 const profile=profiles[Math.floor(variant/3)],lip=profile.at(-1)[0]-.105;
 const section=[...profile,[lip,1],[lip,.91]];
 for(let i=0;i<sides;i++){
  const point=([r,y],j)=>polar((j+.5)*step,r,y*1.62);
  let a=point(section[0],i),b=point(section[0],i+1);
  triangle([0,0,0],a,b,potColour);
  for(const ring of section.slice(1)){
   const c=point(ring,i),d=point(ring,i+1);
   triangle(a,c,b,potColour);
   triangle(b,c,d,potColour);
   a=c;b=d;
  }
  triangle([0,a[1],0],b,a,0x412d23);
 }
}

export function foliage(triangle,seed){
 const random=rng(seed),species=(Math.trunc(seed)%4+4)%4;
 const palette=[
  [0x29633d,0x43874b,0x74a947], [0x265746,0x528653,0x91ac51],
  [0x397665,0x619775,0x99ba85], [0x155143,0x367941,0x68a045]
 ][species];
 const phase=random()*Math.PI*2,scale=.86+random()*.27;
 // Fold the blade along its midrib and arch it towards the tip.
 function leaf(base,angle,length,rise,width,bend){
  const colour=palette[Math.floor(random()*3)];
  let left=base,right=base,mid=base;
  for(const t of [.32,.68,1]){
   const radius=t===1?0:width*(t<.5?.84:1);
   const centre=offset(base,angle,length*t,rise*t+bend*4*t*(1-t));
   const l=offset(centre,angle+Math.PI/2,radius,-radius*.32);
   const r=offset(centre,angle-Math.PI/2,radius,-radius*.32);
   if(mid!==base){
    triangle(left,mid,l,colour);
    triangle(mid,right,r,colour);
   }
   if(radius){
    triangle(l,mid,centre,colour);
    triangle(mid,r,centre,colour);
   }
   left=l;right=r;mid=centre;
  }
 }
 const soil=1.46;
 if(species===3){
  // Branching rubber plant with alternating oval leaves.
  for(let j=0;j<3;j++){
   const angle=phase+j*2.094,height=(4.9-j*.98)*scale;
   const stem=t=>polar(angle,.2+t*.68,soil+height*t);
   for(let i=0;i<5;i++){
    const edge=(k,t)=>offset(stem(t),k*Math.PI*2/5,.056,0);
    triangle(edge(i,0),edge(i,1),edge(i+1,0),0x645334);
    triangle(edge(i+1,0),edge(i,1),edge(i+1,1),0x645334);
   }
   for(let i=0;i<7;i++)leaf(stem(.25+i/8),angle+i*2.4,1+random()*.62,.4+random()*.6,.41,.36);
  }
  return;
 }
 // Fountain, upright sword leaves and a compact succulent rosette.
 const count=[19,14,24][species];
 for(let i=0;i<count;i++){
  const t=i/count,angle=phase+i*2.4+random()*.24;
  const base=polar(angle,.47*(1-t),soil),size=scale*(.82+.32*random());
  if(species===0)leaf(base,angle,(2.3-1.8*t)*size,(.1+4*t)*size,.21,1.1-.7*t);
  if(species===1)leaf(base,angle,(1.1-.95*t)*size,(2.1+3.2*t)*size,.225,.13);
  if(species===2)leaf(base,angle,(1.42-1.2*t)*size,(.34+1.7*t)*size,.36,.09);
 }
}
