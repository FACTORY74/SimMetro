import {siteSize,stationLayout} from '../../world/service-sites.js';
import {rng} from '../../world/world.js';
import {lowObstacle} from '../../world/obstacles.js';

const chalk=0xf0eee1,steel=0x899899,ink=0x293942,black=0x18232a,glass=0x7399aa,
 concrete=0xb8b7ad,yellow=0xffc33a,red=0xc34232,blue=0x33799d,green=0x378769;
const sides=[-1,1];

// All dimensions are in metres, with the street on the positive Z side.
// Solids produce their own collision footprints. Roofs leave the lanes open.
export function sitePlan(kind,seed){
 const {w,d}=siteSize(kind,seed),X=w/2,Z=d/2,n=seed>>>0,random=rng(seed);
 const parts=[],colliders=[],roofs=[],signs=[],doors=[];
 const accent=[blue,red,green,0xe88832,0x495983][n%5];
 function box(x,y,z,w,h,d,colour,angle=0){
  parts.push({x,y,z,w,h,d,colour,angle});
 }
 function block(x,z,w,h,d,colour){
  box(x,h/2,z,w,h,d,colour);
  if(!lowObstacle(h))colliders.push({x,z,w,d});
 }
 function drum(x,y,z,r,h,colour,axis='y'){
  parts.push({x,y,z,w:r,h,d:r,colour,axis});
 }
 function sign(text,x,y,z,width){signs.push({text,x,y,z,width});}
 function roof(x,h,z,w,d,trim){
  roofs.push({x,z,w,d,h});
  box(x,h+.12,z,w,.24,d,trim);
  box(x,h+.27,z,w-.18,.07,d-.18,steel);
  box(x,h-.035,z,w-.08,.07,d-.08,chalk);
 }
 function cabin(x,z,w,d,name,paint=accent){
  const front=z+d/2;
  const entry=x-w*.29,width=1.05;
  roof(x,3.2,z,w+.36,d+.36,paint);
  for(const side of sides)block(x+side*(w/2-.07),z,.14,3.2,d,concrete);
  block(x,z-d/2+.07,w-.28,3.2,.14,concrete);
  for(const [lo,hi] of [[x-w/2+.14,entry-width/2],[entry+width/2,x+w/2-.14]]){
   block((lo+hi)/2,front-.07,hi-lo,3.2,.14,concrete);
   box((lo+hi)/2,.26,front,hi-lo,.52,.06,ink);
  }
  box(entry,2.72,front-.07,width,.96,.14,concrete);
  box(x,.009,z,w-.28,.018,d-.28,steel);
  for(const side of sides)box(entry+side*.56,1.12,front+.04,.07,2.24,.08,paint);
  box(entry,2.28,front+.04,1.19,.08,.08,paint);
  doors.push({x:entry,z:front-.06,width,height:2.22,label:name.toLowerCase()+' door',style:'swing',paint});
  for(let i=0;i<3;i++)box(x+w*(.14+.16*(i-1)),1.52,front+.05,w*.15,1.18,.08,glass);
  box(x+w*.14,.9,front+.09,w*.5,.09,.18,chalk);
  sign(name,x,2.69,front+.08,Math.min(3.4,w*.74));
  box(x+.6,3.75,z,1.4,.6,.9,ink);
  for(let i=0;i<5;i++)box(x+.6,3.55+i*.1,z+.46,1.25,.04,.04,steel);
 }
 function rail(x,z,w){
  for(const s of sides)block(x+s*w/2,z,.1,1.05,.1,yellow);
  for(const y of [.49,1])box(x,y,z,w,.065,.065,yellow);
  colliders.push({x,z,w,d:.1});
 }
 function pipe(x,z,length,y){
  drum(x,y,z,.18,length,blue,'x');
  for(const s of sides){
   const end=x+s*length/2;
   drum(end,y/2,z,.19,y+.21,blue);
   drum(end,y-.32,z,.24,.1,steel);
   drum(end-s*.49,y,z,.24,.09,steel,'x');
  }
  colliders.push({x,z,w:length+.38,d:.4});
 }
 function tank(x,z,r,h,open){
  drum(x,h/2,z,r,h,concrete);
  // Horizontal strips approximate a circular footprint without blocking the corners.
  for(let i=-3;i<=3;i++)colliders.push({x,z:z+i*2*r/7,w:2*r*Math.sqrt(1-(i*2/7)**2),d:2*r/7});
  for(const y of [.21,h-.15])drum(x,y,z,r+.04,.12,steel);
  if(!open){
   drum(x,h+.06,z,r+.06,.12,blue);
   drum(x,h+.22,z,.48,.22,ink);
   for(let i=0;i<10;i++)box(x,.23+i*.31,z+r,.56,.05,.15,steel);
   for(const s of sides)box(x+s*.29,1.7,z+r,.055,3.4,.13,ink);
   return;
  }
  drum(x,h+.02,z,r-.23,.045,n%2?0x4a7773:0x657558);
  drum(x,h+.35,z,.47,.68,ink);
  box(x,h+.38,z,2*r+.25,.15,.78,steel);
  for(const s of sides){
   box(x,h+1.31,z+s*.36,2*r,.06,.06,yellow);
   for(let i=-4;i<=4;i++)box(x+i*r/4,h+.85,z+s*.36,.05,.95,.05,yellow);
  }
  drum(x,h+.94,z,.34,.88,blue);
  for(let i=0;i<65;i++){
   const a=random()*Math.PI*2,b=(r-.6)*Math.sqrt(random());
   drum(x+b*Math.cos(a),h+.05,z+b*Math.sin(a),.035+random()*.09,.015,0x9cbab0);
  }
 }
 if(kind==='sewage-treatment'){
  for(const x of [-5.7,5.7]){
   tank(x,-3.8,4.6,1.65,true);
   pipe(x,1.65,5,1.1);
   rail(x,2.35,8.6);
  }
  cabin(-7.8,6,7,4,'WATER WORKS');
  for(const x of [3,6,9]){
   block(x,6,2,1.55,4,concrete);
   box(x,1.56,6,1.65,.06,3.6,0x446962);
   for(let i=0;i<9;i++)box(x,1.64,4.5+i*.38,1.85,.1,.08,steel);
  }
 }else if(kind==='water-pumping-station'){
  cabin(-3,-2,6.5,5,'PUMP HOUSE',accent);
  tank(3.65,-1.7,2.47,3.35,false);
  for(const x of [-3.6,3.6]){
   block(x,2.6,5.4,.24,1.85,concrete);
   pipe(x,2.6,4.5,.95);
   drum(x,.95,2.6,.51,1.7,ink,'x');
   for(let i=-4;i<=4;i++)drum(x+i*.16,.95,2.6,.57,.06,blue,'x');
   drum(x+1.5,1.24,2.6,.08,.62,steel);
   drum(x+1.5,1.58,2.6,.31,.07,red);
   colliders.push({x,z:2.6,w:5.4,d:1.85});
  }
  rail(0,4.1,11);
 }else if(kind==='waste-disposal'){
  cabin(-7.5,5,5,4,'WEIGHBRIDGE');
  block(-7.4,-3,5,3,9,ink);
  for(let i=0;i<6;i++)box(-7.4,3.14,-6.7+i*1.35,4.7,.28,1.18,steel);
  // Covered tipping bays with retaining walls and mixed rubble piles.
  roof(3,5.6,-3.7,14.8,9,accent);
  block(3,-8,14.5,5.6,.25,steel);
  for(const x of [-4.2,.6,5.4,10.2]){
   block(x,-3.8,.24,2.4,8.4,concrete);
   block(x,.25,.27,5.6,.27,ink);
   box(x,1,.4,.28,1.6,.04,yellow);
  }
  for(const x of [-1.8,3,7.8]){
   colliders.push({x,z:-5,w:4.5,d:5.6});
   for(let i=0;i<70;i++){
    const a=random()*3.3-1.65,b=random()*4.5;
    const h=.48+random()*(4.5-b)*.62;
    box(x+a,h/2,-7+b,.5+random()*.6,h,.9,
     [0x705945,0x988878,steel,ink,0xab704d][i%5],random()-.5);
   }
  }
  for(const x of [1,5])box(x,5.5,.32,.06,.25,.06,ink);
  sign('TRANSFER',3,4.8,.43,5);
  box(3,4.8,.32,5,1.25,.16,ink);
  box(2,.024,5,11,.048,3.45,steel);
  for(const s of sides)box(2,.054,5+s*1.6,11,.015,.12,yellow);
 }else if(kind==='recycling-centre'){
  const streams=[['GLASS',green],['PAPER',blue],['CANS',yellow],['PLASTIC',red],['WOOD',0xa07045]];
  for(const [i,[label,paint]] of streams.entries()){
   const x=(i-2)*3.72;
   block(x,-3.25,3.2,2.1,5.6,paint);
   box(x,2.17,-3.25,3.34,.16,5.75,ink);
   box(x,2.27,-3.25,2.94,.06,5.32,black);
   for(let j=-2;j<=2;j++)box(x+j*.57,.53,-.4,.09,1,.13,ink);
   sign(label,x,1.53,-.37,2.45);
   box(x,.014,2.8,3.18,.028,.24,paint);
   box(x-1.81,.01,3.7,.09,.02,5.8,chalk);
  }
  box(9.25,.01,3.7,.09,.02,5.8,chalk);
  roof(0,4,-3.25,19.5,6.6,accent);
  for(const x of [-9.45,-1.86,1.86,9.45])for(const z of [-6.3,-.22])block(x,z,.16,4,.16,steel);
 }else if(kind==='bus-stop'){
  const route=1+n%39;
  block(2,.64,.11,3.1,.11,ink);
  box(2,2.71,.64,.84,.84,.13,yellow);
  sign('BUS '+route,2,2.71,.72,.82);
  box(2,1.42,.64,.47,.78,.14,chalk);
  for(let i=0;i<7;i++)box(2,1.69-i*.087,.72,.36,.035,.02,i%3?steel:accent);
  if(n%3!==2){
   roof(-.48,2.44,0,3.75,1.93,accent);
   for(const x of [-2.18,-.48,1.22])block(x,-.78,.09,2.44,.09,ink);
   for(const x of [-2.18,1.22])block(x,.75,.09,2.44,.09,ink);
   block(-.48,-.8,3.4,1.22,.08,glass);
   box(-.48,1.22,-.8,3.4,.12,.1,accent);
   block(-2.18,0,.08,2.34,1.52,glass);
   box(-2.12,1.29,0,.05,1.6,1.17,chalk);
   sign('BUS '+route,-.48,2.22,.83,1.55);
   box(-.48,2.22,.8,1.57,.42,.05,ink);
  }
  for(const x of [-1.48,.52])block(x,-.36,.1,.46,.44,steel);
  for(let i=0;i<4;i++)box(-.48,.49,-.56+i*.14,2.6,.07,.12,0xaf774a);
  colliders.push({x:-.48,z:-.35,w:2.6,d:.55});
 }else if(kind==='car-workshop'){
  const bays=(w-8)/4;
  roof(0,4.65,-2.4,w-.4,9.8,accent);
  block(0,-7,w-.6,4.65,.2,steel);
  for(const x of [-X+.4,X-.4]){
   block(x,-2.4,.2,4.65,9.3,steel);
   for(let i=0;i<18;i++)box(x,2.3,-6.8+i*.51,.29,4.6,.06,concrete);
  }
  cabin(X-3.8,-2.4,6.6,9.15,'SERVICE');
  for(let i=0;i<bays;i++){
   const x=-X+2.6+4*i;
   block(x-2,2.08,.32,4.65,.32,ink);
   box(x,4.05,2.08,3.74,1.2,.25,concrete);
   for(let j=0;j<6;j++)box(x,3.52+j*.19,2.23,3.74,.05,.05,steel);
   doors.push({x,z:2.08,width:3.64,height:3.45,label:'bay '+(i+1)+' shutter',style:'roller',defaultOpen:true});
   sign('BAY 0'+(i+1),x,4.04,2.27,1.84);
   for(const side of sides){
    const u=x+side*1.68;
    block(u,-2.3,.25,3.12,.45,blue);
    box(u,.24,-2.3,.38,.48,.64,ink);
    box(x+side*1.08,.065,-2.3,1.23,.13,.18,yellow);
    box(x+side*1.74,.015,4.56,.09,.03,4.72,chalk);
   }
   block(x,-6.37,2.98,1,.82,red);
   box(x,1.06,-6.37,3.09,.12,.9,steel);
   for(let j=0;j<4;j++)box(x,.2+j*.22,-5.94,2.7,.045,.05,ink);
   for(let j=0;j<4;j++)drum(x+.9,1.23+j*.22,-6.36,.37,.2,black);
   box(x,4.48,-2.3,.24,.14,5,chalk);
  }
  block(-X+.6+4*bays,2.08,.32,4.65,.32,ink);
 }else if(kind==='petrol-station'||kind==='charging-station'){
  const ev=kind==='charging-station',paint=ev?green:accent;
  const {units,z}=stationLayout(kind,w);
  if(!ev)cabin(0,-6.4,13,4.5,'MINIMART',paint);
  if(!ev||n%3!==2){
   const h=ev?3.55:5,depth=ev?6.4:8.8,centre=ev?-.88:z;
   roof(0,h,centre,w-1,depth,paint);
   box(0,h-.31,centre+depth/2-.06,w-1,.63,.15,paint);
   sign(ev?'ELECTRIC':'PETROL',0,h-.22,centre+depth/2+.03,3.1);
   if(ev)for(const x of units)for(let j=0;j<4;j++)
    box(x,h+.32,-3.12+j*1.5,2.91,.05,1.42,0x243c59);
   for(const x of ev?[-X+1,X-1]:units)block(x,z-.65,.35,h,.35,ink);
  }
  for(const [i,x] of units.entries()){
   block(x,z,1.46,.15,ev?1.1:4.2,concrete);
   block(x,z,1.06,1.96,.68,chalk);
   box(x,.58,z,1.09,.83,.72,paint);
   box(x,1.55,z+.36,.86,.55,.06,black);
   box(x,1.62,z+.4,.65,.21,.03,0x99ddcf);
   box(x,1.98,z,1.14,.12,.78,paint);
   sign(ev?'EV '+(i+1):'PUMP '+(i+1),x,.65,z+.38,.98);
   for(const s of sides){
    const u=x+s*.64;
    for(const a of [-1,1])drum(u+s*a*.09,1.13,z,.036,1.07,black);
    drum(u,.6,z,.04,.25,black,'x');
    box(u,1.57,z,.21,.34,.17,s===1?green:ink);
    if(!ev)block(x,z+s*1.76,.18,1.05,.18,yellow);
    else if(i===0||s===1)box(x+1.5*s,.012,-.1,.075,.024,5.64,chalk);
   }
   if(ev){
    box(x,.012,-2.03,2.84,.024,.69,green);
    box(x,.025,.23,.2,.03,.9,chalk,.52);
    box(x,.025,.88,.2,.03,.9,chalk,.52);
    box(x,.025,.56,.68,.03,.2,chalk);
   }
  }
  if(!ev){
   block(-9.8,6.45,.34,4.65,.34,steel);
   box(-9.8,3.65,6.45,2.1,2.42,.34,paint);
   sign('FUEL',-9.8,4.4,6.64,2);
   sign('UNLEADED',-9.8,3.66,6.64,2);
   sign('DIESEL',-9.8,2.94,6.64,2);
  }
 }
 return {w,d,parts,colliders,roofs,signs,doors};
}
