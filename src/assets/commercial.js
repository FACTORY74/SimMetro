import * as T from 'three';
import {shopFixture} from './shop.js';
import {industrialExterior,industrialEquipment} from './factory.js';
import {buildCommercialPlan} from '../world/commercial-plans.js';
import {cube,parts,entranceSteps,stairFlight,outerWall,interiorWallFinish,glazing} from './building-parts.js';
import {commercialFloorFinish} from './interior-materials.js';
import {windowOpening} from '../world/building-windows.js';
import {roomCeiling,roomLights} from '../world/interior-lighting.js';
import {officeExterior} from './office.js';
import {hallExterior,hallMaterial} from './industrial-hall.js';

const cream=0xf3ecdc,metal=0x30444b,oak=0xb68253,walnut=0x795139,glass=0x537582;
const tile=0xaec4c1,carpet=0x86999c,plaster=0xe6dfd2;

export function plannedCommercial(kind,seed,id,dimensions){
 const plan=buildCommercialPlan(kind,seed,id,dimensions),{w,d,levels,rise,variant}=plan;
 const hall=kind==='industrial-hall';
 const office=kind==='office',front=d/2,top=rise*levels;
 const palette=hall?plan.architecture:office?plan.architecture.colours:null;
 const [facade,accent]=palette?[palette.wall,palette.accent]:{
  cafe:[[0xddc4a4,0xd7b9aa,0xc6ccac],[0xa8503d,0x356c62,0x98542f]],
  factory:[[0xa78f7c,0x998e81,0xa99c85],[0x3e6868,0x42596c,0x8e5038]],
  warehouse:[[0x9aaba7,0xa9aaa0,0x899f9e],[0x37596f,0x2b6264,0x934e32]],
  retail:[[0xd9cdb5,0xc8d1c5,0xd3c2b1],[0x36666c,0x884858,0x415971]]
 }[kind].map(colours=>colours[variant]);
 const group=new T.Group(),{add,surface,finish}=parts(group,hall?hallMaterial:undefined);
 const wall=hall?surface.bind(null,plan.architecture.steel?'metal':'brick'):add;
 const stone=new T.MeshLambertMaterial({color:0x99938a});
 group.userData.owned=[stone];
 const panes=glazing(group);
 const foundation=new T.Mesh(cube,stone);
 foundation.scale.set(w,1,d);foundation.position.y=-.56;group.add(foundation);
 const fitAccess=entranceSteps(group,stone,d);
 for(const b of plan.walls)if(b.outer)
  outerWall(wall,plan,b,b.level*rise,(b.level+1)*rise,facade);
 for(const r of plan.rooms)if(!r.level)add(r.x,-.03,r.z,r.w,.06,r.d,floorColour(r));
 const entry=plan.connections.find(c=>c.kind==='entrance').width;
 const lintel=plan.industrial?2.6:2.4;
 wall(0,(rise+lintel)/2,front,entry,rise-lintel,.18,facade);
 for(const s of [-1,1])add(s*(entry/2+.05),lintel/2,front+.1,.1,lintel,.18,metal);
 add(0,lintel+.01,front+.1,entry+.2,.13,.18,metal);
 for(const p of plan.windows){
  const {x,z,y,height:h,side}=windowOpening(plan,p);
  function pane(u,v,a,b,t,c){
   if(side)add(x,y+v,z+u,t,b,a,c);
   else add(x+u,y+v,z,a,b,t,c);
  }
  if(side)panes.add(x,y,z,.035,h,p.width,p.wet?0xa9c9c7:glass);
  else panes.add(x,y,z,p.width,h,.035,p.wet?0xa9c9c7:glass);
  for(const s of [-1,1]){
   pane(s*p.width/2,0,.07,h,.27,metal);
   pane(0,s*h/2,p.width+.08,.08,.28,metal);
  }
  if(!p.wet)pane(0,0,.055,h,.24,metal);
  if(hall){
   pane(0,.17,p.width,.05,.22,metal);
   pane(0,-h/2-.055,p.width+.24,.1,.38,cream);
  }
  if(p.width>5)for(const s of [-1,1])pane(s*p.width/4,0,.055,h,.24,metal);
 }
 if(!office)for(let i=1;i<=levels;i++)for(const sign of [-1,1]){
  add(0,i*rise-.05,sign*(front+.09),w+.3,.15,.12,accent);
  add(sign*(w/2+.09),i*rise-.05,0,.12,.15,d,accent);
 }
 if(hall)hallExterior(group,add,surface,plan);
 else if(office)officeExterior(add,plan);
 else add(0,top+.09,0,w+.16,.13,d+.16,metal);
 if(plan.industrial&&!hall)industrialExterior(add,plan,accent);
 else if(kind==='retail'){
  add(0,2.77,front+.51,w-.3,.16,1.22,accent);
  add(0,2.65,front+1.1,w-.3,.2,.09,accent);
  add(0,2.58,front+1.15,w-.3,.05,.04,cream);
  for(const s of [-1,1])add(s*(w/2-.2),1.28,front+.1,.22,2.56,.25,accent);
 }
 else if(!office&&!hall){
  for(let i=-5;i<=5;i++){
   const colour=i%2?accent:cream;
   add(i*.75,2.62,front+.57,.75,.1,1.18,colour,0,.18);
   add(i*.75,2.42,front+1.14,.75,.21,.08,colour);
  }
 }
 finish();panes.finish();
 return {group,plan,lodColours:{paint:facade,roof:hall?palette.roof:metal},foundation,foundationInset:.06,fitAccess,w,d,shelterHeight:top,
  colliders:plan.walls,interior:()=>interior(plan,accent),setInteriorVisible:panes.setInteriorVisible};
}

function floorColour(r){
 if(['wc','kitchen','store','break','lockers'].includes(r.type))return tile;
 if(['assembly','machining','packing','sorting','tooling','inspection','parts','storage','returns','staging','picking'].includes(r.type))return 0xa2aba7;
 if(['receiving','dispatch'].includes(r.type))return 0x868d89;
 return ['sales','gallery','seating','reception','lobby','landing'].includes(r.type)?0xc9a87b:carpet;
}

function interior(plan,accent){
 const group=new T.Group(),{add,surface,finish}=parts(group),{w,d,rise,levels}=plan;
 const slab=.16,h=rise-slab;
 if(plan.roofs)for(const r of plan.roofs)surface('plaster',r.x,(r.level+1)*rise-slab/2,r.z,r.w,slab,r.d,cream);
 else surface('plaster',0,levels*rise-slab/2,0,w,slab,d,cream);
 for(const r of plan.rooms){
  const y=rise*r.level;
  function floor(x1,x2,z1,z2){
   if(x2-x1>.001&&z2-z1>.001)surface(commercialFloorFinish(r.type),(x1+x2)/2,y-slab/2,(z1+z2)/2,x2-x1,slab,z2-z1,floorColour(r));
  }
  // Upper hall floors include their landing in the main work area.
  if(r.type==='landing'||(plan.kind==='industrial-hall'&&r.level)){
   const s=plan.flights[r.level-1],lo=s.x-s.w/2,hi=s.x+s.w/2;
   floor(r.x1,lo,r.z1,r.z2);floor(hi,r.x2,r.z1,r.z2);
   floor(lo,hi,r.z1,s.end);floor(lo,hi,s.start,r.z2);
  }else if(r.level)floor(r.x1,r.x2,r.z1,r.z2);
  else surface(commercialFloorFinish(r.type),r.x,.002,r.z,r.w,.004,r.d,floorColour(r));
  const ceiling=roomCeiling(plan,r),staff=ceiling===3&&plan.industrial;
  if(staff)surface('plaster',r.x,y+ceiling+.06,r.z,r.w,.12,r.d,cream);
  for(const p of roomLights(plan,r))
   surface('lamp',p.x,p.y+.12,p.z,Math.min(plan.industrial?1.5:1.25,r.w*.4),.075,.32,0xffefc3);
  if(r.type==='receiving'||r.type==='dispatch'){
   for(const s of [-1,1])add(r.x+s*1.28,.008,r.z,.09,.015,r.d-.16,0xf4c35b);
  }
 }
 for(const b of plan.walls)if(!b.outer){
  surface('plaster',b.x,b.level*rise+h/2,b.z,b.w,h,b.d,plaster);
  add(b.x,b.level*rise+.06,b.z,b.w+.02,.12,b.d+.02,accent);
 }
 for(const b of plan.walls)if(b.outer)interiorWallFinish(surface,plan,b,b.level*rise,(b.level+1)*rise,plaster);
 for(const p of plan.connections)if(p.kind==='door'){
  function frame(u,y,w,h,d,c){
   const base=p.level*rise+y;
   if(p.axis==='x')add(p.x+u,base,p.z,w,h,d,c);
   else add(p.x,base,p.z+u,d,h,w,c);
  }
  const height=plan.industrial&&p.width>2?3.8:2.23;
  frame(0,(h+height)/2,p.width,h-height,.12,plaster);
  for(const s of [-1,1])frame(s*(p.width/2+.02),height/2,.08,height,.18,accent);
  frame(0,height,p.width+.14,.08,.18,accent);
 }
 for(const s of plan.flights){
  stairFlight((x,y,...rest)=>add(x,y+s.level*rise,...rest),s,rise,plaster,accent);
 }
 if(plan.kind==='industrial-hall')hallInterior(add,plan);
 for(const item of plan.furniture)furnish(add,item,rise,accent);
 finish();
 return group;
}

function hallInterior(add,plan){
 const {shutterX:x,shutterWidth:w,accent}=plan.architecture,front=plan.d/2;
 // Match the outside shutter, including its guides and roller housing.
 add(x,1.75,front-.12,w,3.5,.09,0xa5aeb0);
 for(let i=1;i<23;i++)add(x,i*.15,front-.17,w,.018,.025,0x667681);
 for(const s of [-1,1])add(x+s*(w/2+.04),1.77,front-.16,.12,3.54,.2,metal);
 add(x,3.58,front-.24,w+.32,.32,.48,accent);
 for(const r of plan.rooms){
  if(r.type!=='storage'&&r.type!=='machining')continue;
  const y=r.level*plan.rise,top=y+plan.rise-.16;
  // Floor paint and ceiling beams share the interior batch with the equipment.
  for(const s of [-1,1])add(s*1.08,y+.009,r.z,.08,.008,r.d-.32,0xeeb841);
  const rows=Math.ceil(r.d/4);
  for(let i=1;i<rows;i++){
   const z=r.z1+i*r.d/rows;
   if(r.level<plan.levels-1&&Math.abs(z)<3)continue;
   add(0,top-.12,z,r.w,.24,.09,metal);
   add(0,top-.24,z,r.w,.04,.22,accent);
  }
 }
}

function furnish(add,item,rise,accent){
 const {type,x,z,w,d,facing}=item;
 const put=(u,y,v,a,b,c,colour)=>add(x+u,item.level*rise+y,z+v,a,b,c,colour);
 const along=(u,y,v,a,b,c,colour)=>w>=d?put(u,y,v,a,b,c,colour):put(v,y,u,c,b,a,colour);
 const length=Math.max(w,d),depth=Math.min(w,d);
 function monitor(y){
  put(0,y+.13,0,.09,.26,.09,metal);
  put(0,y+.38,0,.69,.43,.07,metal);
  put(0,y+.38,.04,.62,.36,.02,0x83abbd);
  put(0,y+.025,.23,.42,.04,.14,metal);
 }
 switch(type){
  case 'supply':
  case 'gondola':
  case 'chiller':
  case 'checkout':
  case 'display':
  case 'rail':
  case 'mirror':
  case 'lampStand':
   shopFixture(type,put,along,w,d,accent);
   break;
  case 'rack':
  case 'pallet':
  case 'conveyor':
  case 'machine':
  case 'bench':
  case 'locker':
   industrialEquipment(type,put,along,w,d,accent);
   break;
  case 'desk':
  case 'table':
   put(0,.75,0,w,.08,d,type==='desk'?cream:oak);
   for(const a of [-1,1])for(const b of [-1,1])put(a*(w/2-.08),.36,b*(d/2-.08),.07,.72,.07,metal);
   if(type==='desk')monitor(.79);
   break;
  case 'chair':
   put(0,.23,0,.1,.45,.1,metal);
   put(0,.055,0,.39,.08,.38,metal);
   put(0,.46,0,w,.1,d,accent);
   if(Math.abs(facing)===2)put(facing*.1,.7,0,.07,.45,d,accent);
   else put(0,.7,facing*.2,w,.45,.07,accent);
   break;
  case 'sofa':
   put(0,.25,0,w,.5,d,accent);
   put(facing*.3,.68,0,.19,.58,d,accent);
   for(const sign of [-1,1])put(0,.57,sign*(d/2-.1),w,.27,.2,accent);
   break;
  case 'screen':
   put(0,1.5,0,w,.92,d,metal);
   break;
  case 'shelf':
   for(const s of [-1,1])put(0,1,s*(d/2-.04),w,2,.08,walnut);
   for(let i=0;i<5;i++){
    put(0,.22+.43*i,0,w,.07,d,oak);
    along(-.18,.41+.43*i,0,.5,.31,.38,i%2?cream:accent);
   }
   break;
  case 'toilet':
   put(0,.24,0,w,.48,d,cream);
   if(w>d)put(facing*.26,.64,0,.2,.48,d,cream);
   else put(0,.64,-.26,w,.48,.2,cream);
   break;
  case 'sink':
  case 'prep':
   put(0,.45,0,w,.9,d,accent);
   put(0,.93,0,w+.04,.07,d+.04,cream);
   along(0,.98,0,.44,.04,.32,glass);
   if(type==='prep'){
    along(length/2-.5,1,0,.68,.07,.56,metal);
    along(.45-length/2,1.18,0,.59,.46,.52,0xb8bfbd);
   }
   break;
  case 'reception':
  case 'counter':
   put(0,.49,0,w,.98,d,walnut);
   put(0,1.01,0,w+.08,.09,d+.08,oak);
   if(type==='reception')put(0,1.32,0,.09,.5,.72,metal);
   else{
    // Espresso machine, cups and a pastry case at the pickup end.
    along(-1,1.32,0,.78,.52,.5,metal);
    along(-1,1.56,0,.84,.08,.57,0xc6cfcd);
    for(const u of [-.39,-.2,0])along(u,1.15,0,.13,.2,.13,cream);
    along(1,1.08,0,1.14,.08,depth-.08,metal);
    along(1,1.54,0,1.14,.06,depth-.08,glass);
    for(const s of [-1,1])along(1+.54*s,1.3,0,.045,.44,depth-.08,glass);
    for(const u of [.68,1,1.32])along(u,1.19,0,.25,.13,.33,0xe7ad5d);
   }
   break;
 }
}
