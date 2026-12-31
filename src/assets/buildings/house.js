import {hallMaterial} from './industrial-hall.js';
import * as T from 'three';
import {rng} from '../../world/world.js';
import {buildHousePlan,houseColours,storey} from '../../world/house-plans.js';
import {cube,parts,entranceSteps,stairFlight,outerWall,interiorWallFinish,glazing} from './building-parts.js';
import {houseFloorFinish} from '../indoor/interior-materials.js';
import {windowOpening} from '../../world/building-windows.js';
import {roomLights,ceilingLightItem} from '../../world/interior-lighting.js';
import {addInteriorItems} from '../indoor/interior-batch.js';
const cream=0xf4ebd8, zinc=0x42494b, oak=0x966641, plaster=0xe8decd;
const groundSlab=.06,upperSlab=.15,ceiling=.13;
const stone=new T.MeshLambertMaterial({color:0x9a927c});

const floorColour=type=>type==='bedroom'?0xc6b7a4:['bathroom','utility'].includes(type)?0xabc0bc:0xc09970;

function roof(group,add,plan,y,colour,wall,masonry){
 const cross=plan.roof==='cross',hip=plan.roof==='hip';
 const half=(cross?plan.d:plan.w)/2+.29, end=(cross?plan.w:plan.d)/2+.29;
 const ridge=hip?end-half*.78:end, rise=hip?1.65:1.95;
 const positions=[],colours=[],uv=[],groups=[];
 function triangle(a,b,c,tint,reverse=false){
  const rgb=new T.Color(tint);
  const gable=a[2]===b[2]&&b[2]===c[2];
  groups.push({start:positions.length/3,material:gable?1:0});
  // Exchanging X and Z for cross roofs also reverses the winding.
  const endFace=gable||(hip&&a[2]===b[2]);
  const run=endFace&&hip?end-ridge:half;
  const scale=Math.hypot(rise,run)/rise;
  for(const [x,h,z] of reverse!==cross?[a,c,b]:[a,b,c]){
   positions.push(cross?z:x,y+h,cross?x:z);
   uv.push(endFace?x:z,gable?y+h:h*scale);
   colours.push(rgb.r,rgb.g,rgb.b);
  }
 }
 function trim(x,h,z,w,b,d,c,angle=0){
  if(cross)add(z,y+h,x,d,b,w,c,0,-angle);
  else add(x,y+h,z,w,b,d,c,angle);
 }
 for(const sign of [-1,1]){
  const a=[sign*half,0,-end],b=[sign*half,0,end],u=[0,rise,-ridge],v=[0,rise,ridge];
  triangle(a,b,u,colour,sign>0);triangle(b,v,u,colour,sign>0);
  if(hip){
   triangle([-half,0,sign*end],[half,0,sign*end],[0,rise,sign*ridge],colour,sign<0);
   trim(0,-.06,sign*end,half*2,.16,.12,zinc);
  }else{
   const z=sign*(end-.2);
   triangle([-half,0,z],[half,0,z],[0,rise,z],wall,sign<0);
   for(const side of [-1,1])trim(side*half/2,rise/2,sign*end,Math.hypot(half,rise)+.06,.16,.13,cream,-side*Math.atan2(rise,half));
  }
  trim(sign*half,-.06,0,.13,.16,end*2,zinc);
  trim(sign*(half-.18),-.105,0,.32,.1,end*2,cream);
  trim(sign*(half-.13),-y/2,sign*(end-.45),.11,y,.11,zinc);
  trim(sign*(half-.09),-.18,sign*(end-.45),.25,.13,.12,zinc);
 }
 trim(0,rise,0,.19,.13,2*ridge+.08,colour);
 trim(half*.52,1,-.42, .65,1.9,.62,0x99664d);
 trim(half*.52,1.98,-.42,.76,.13,.73,0x694d40);
 trim(half*.52,2.15,-.42,.28,.28,.32,0xb3694b);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.computeVertexNormals();
 // Keep gable masonry aligned with the walls. Group adjacent roof faces.
 const order=[];
 for(const index of [0,1]){
  const start=order.length;
  for(const g of groups)if(g.material===index)order.push(g.start,g.start+1,g.start+2);
  if(order.length>start)geo.addGroup(start,order.length-start,index);
 }
 geo.setIndex(order);
 group.add(new T.Mesh(geo,[hallMaterial('slate'),hallMaterial(masonry)]));
 (group.userData.owned??=[]).push(geo);
}

// Position glazing and trim along the outward normal of each elevation.
function windowUnit(add,panes,plan,p,shutter){
 const side=p.side==='left'||p.side==='right',sign=['left','back'].includes(p.side)?-1:1;
 const base=(side?plan.w:plan.d)/2,{y,height:h}=windowOpening(plan,p),w=p.width;
 function piece(u,v,n,a,b,d,c){
  const k=sign*(base+n);
  if(side)add(k,y+v,p.centre+u,d,b,a,c);
  else add(p.centre+u,y+v,k,a,b,d,c);
 }
 const colour=p.wet?0xa3bfbd:0x496470;
 if(side)panes.add(sign*base,y,p.centre,.035,h,w,colour);
 else panes.add(p.centre,y,sign*base,w,h,.035,colour);
 for(const face of [-1,1]){
  for(const s of [-1,1]){
   piece(s*w/2,0,face*.126,.085,h,.075,cream);
   piece(0,s*h/2,face*.126,w+.085,.085,.075,cream);
  }
  piece(0,0,face*.123,.05,h,.06,cream);
  piece(0,h*.15,face*.124,w,.05,.06,cream);
  piece(0,-h/2-.08,face*.145,w+.23,.095,.21,cream);
 }
 if(shutter&&p.side==='front'&&w>1.2)for(const s of [-1,1]){
  piece(s*(w/2+.225),0,.132,.28,h+.1,.07,shutter);
  for(const t of [-1,1])piece(s*(w/2+.225),t*h*.34,.18,.29,.065,.035,zinc);
 }
}

export function house(seed,id,options={}){
 const plan=buildHousePlan(seed,id),{w,d,floors}=plan,group=new T.Group();
 const {add,surface,finish}=parts(group,hallMaterial),panes=glazing(group);
 const masonry=['render','stone','render','brick'][(seed>>>0)%4];
 const colours=houseColours(seed);
 const wall=options.objectColour?parseInt(options.objectColour.slice(1),16):masonry==='brick'?0xb67859:colours.wall;
 const tile=options.accentColour?parseInt(options.accentColour.slice(1),16):colours.tile;
 const shutter=colours.shutter?tile:null;
 const top=floors.length*storey,front=d/2;
 const foundation=new T.Mesh(cube,stone);
 foundation.scale.set(w,1,d);foundation.position.y=-.5-groundSlab;group.add(foundation);
 // The ground floor also closes the foundation when the interior streams out.
 for(const r of plan.rooms)if(!r.level)add(r.x,-groundSlab/2,r.z,r.w,groundSlab,r.d,floorColour(r.type));
 const groundHeight=floors.length===2?storey-upperSlab:storey;
 for(const b of plan.walls)if(b.outer){
  const bottom=b.level?groundHeight:0,end=b.level?top:groundHeight;
  outerWall((...args)=>surface(masonry,...args),plan,b,bottom,end,wall);
 }
 for(const p of plan.windows)windowUnit(add,panes,plan,p,shutter);
 roof(group,add,plan,top,tile,wall,masonry);
 // Keep porch details in the existing instance batch and out of the door opening.
 const side=seed%2?1:-1;
 add(side*.84,1.53,front+.16,.24,.32,.13,0x343635);
 add(side*.84,1.53,front+.234,.17,.21,.025,0xf2d39b);
 add(-side*.84,1.33,front+.139,.31,.14,.065,0x395363);
 // Seeded house numbers use seven small bars per digit in the trim batch.
 const digits=String((seed>>>0)%99+1);
 for(let i=0;i<digits.length;i++){
  const x=-side*.84+(i-(digits.length-1)/2)*.09;
  const mask=[63,6,91,79,102,109,125,7,127,111][Number(digits[i])];
  [[0,2],[1,1],[1,-1],[0,-2],[-1,-1],[-1,1],[0,0]].forEach(([u,v],j)=>{
   if(mask&(1<<j))add(x+u*.024,1.33+v*.022,front+.176,u?.01:.047,u?.04:.01,.008,cream);
  });
 }
 for(const x of [-1,1]){
  add(x*.99,2.47,front+1.16,.24,.105,.24,cream);
  add(x*.99,.5,front+1.16,.19,.08,.19,cream);
 }
 if(seed%3===0){
  add(side*(w/2-.56),top-.48,-front-.26,.82,.49,.36,0xb7b8b0);
  for(let i=0;i<6;i++)add(side*(w/2-.56),top-.32-i*.06,-front-.45,.69,.026,.035,zinc);
 }
 for(const sign of [-1,1]){
  for(const y of floors.length===1?[.18]:[.18,storey]){
   if(sign===1&&y===.18){
    const length=w/2+.13-.7;
    for(const x of [-1,1])add(x*(.7+length/2),y,front+.095,length,.14,.075,cream);
   }else add(0,y,sign*(front+.095),w+.26,.14,.075,cream);
   add(sign*(w/2+.095),y,0,.075,.14,d+.26,cream);
  }
  add(sign*.66,1.12,front+.1,.09,2.24,.16,cream);
  add(sign*.99,1.2,front+1.16,.14,2.4,.14,cream);
  add(sign*.99,.23,front+1.16,.24,.46,.24,0x9d8873);
 }
 add(0,(groundHeight+2.22)/2,front,1.24,groundHeight-2.22,.18,wall);
 add(0,2.25,front+.1,1.41,.12,.16,cream);
 add(0,2.51,front+.69,2.56,.16,1.55,tile,0,.15);
 add(0,2.32,front+1.39,2.51,.12,.12,cream);
 const fitAccess=entranceSteps(group,stone,d);
 finish();panes.finish();
 return {group,plan,w,d,foundation,foundationInset:groundSlab,fitAccess,shelterHeight:top,colliders:plan.walls,interior:()=>interior(plan,options.removedInterior,seed),setInteriorVisible:panes.setInteriorVisible};
}

function interior(plan,removed,seed){
 const group=new T.Group(),{add,surface,finish}=parts(group);
 const items=[];
 const {w,d,stairs:s}=plan;
 surface('plaster',0,plan.floors.length*storey-ceiling/2,0,w,ceiling,d,cream);
 const wallHeight=level=>storey-(!level&&s?upperSlab:ceiling);
 for(const r of plan.rooms){
  const y=r.level*storey,slabY=y-upperSlab/2, flooring=floorColour(r.type),finish=houseFloorFinish(r.type);
  if(r.type==='landing'){
   const lo=s.x-s.w/2,hi=s.x+s.w/2;
   for(const [a,b] of [[r.x1,lo],[hi,r.x2]])if(b-a>.001)surface(finish,(a+b)/2,slabY,0,b-a,upperSlab,d,flooring);
   for(const sign of [-1,1])surface(finish,s.x,slabY,sign*(d/2+s.start)/2,s.w,upperSlab,d/2-s.start,flooring);
  }else if(r.level){
   surface(finish,r.x,slabY,r.z,r.w,upperSlab,r.d,flooring);
  }else{
   surface(finish,r.x,.002,r.z,r.w,.004,r.d,flooring);
  }
  for(const p of roomLights(plan,r))items.push(ceilingLightItem(plan,r,p));
  if(r.type!=='hall'&&r.type!=='landing'){
   let item;
   furnish((...box)=>item.boxes.push(box),r,type=>{
    item={level:r.level,type,boxes:[]};
    if(type==='rug')item.seed=seed;
    items.push(item);
   },seed);
  }
 }
 for(const b of plan.walls)if(!b.outer){
  const y=b.level*storey,h=wallHeight(b.level);
  surface('plaster',b.x,y+h/2,b.z,b.w,h,b.d,plaster);
  add(b.x,y+.065,b.z,b.w+.035,.13,b.d+.035,cream);
 }
 for(const b of plan.walls)if(b.outer){
  const bottom=b.level&&s?storey-upperSlab:b.level*storey;
  interiorWallFinish(surface,plan,b,bottom,b.level?plan.floors.length*storey:wallHeight(0),plaster);
 }
 for(const p of plan.connections)if(p.kind==='door'){
  function frame(u,y,w,h,d,colour){
   const base=storey*p.level+y;
   if(p.axis==='x')add(p.x+u,base,p.z,w,h,d,colour);
   else add(p.x,base,p.z+u,d,h,w,colour);
  }
  const h=wallHeight(p.level);
  frame(0,(h+2.17)/2,p.width,h-2.17,.12,plaster);
  for(const sign of [-1,1])frame(sign*(p.width/2+.02),1.09,.075,2.18,.18,cream);
  frame(0,2.17,p.width+.12,.09,.18,cream);
 }
 if(s)stairFlight(add,s,storey,plaster,oak);
 finish();
 addInteriorItems(group,items,removed);
 return group;
}

// All furniture uses distance from the outside wall, keeping the hall side
// clear for doors. Beds and desks face into the room in either wing.
function furnish(add,r,begin,seed=0){
 const side=Math.sign(r.x),outer=side<0?r.x1:r.x2,half=r.d/2;
 const put=(u,y,v,w,h,d,c)=>add(outer-side*u,r.level*storey+y,r.z+v,w,h,d,c);
 const wood=0x78543a,linen=0xf6efdd,blue=0x547884,sage=0x678478;
 function table(u,v,w,d){
  begin('table');
  put(u,.75,v,w,.09,d,oak);
  for(const x of [-1,1])for(const z of [-1,1])put(u+x*(w/2-.07),.36,v+z*(d/2-.07),.075,.72,.075,wood);
 }
 function seat(u,v,sign){
  begin('chair');
  put(u,.23,v,.41,.46,.42,wood);
  put(u,.48,v,.44,.07,.44,sage);
  put(u,.79,v+sign*.2,.44,.55,.06,wood);
 }
 switch(r.type){
  case 'bedroom':{
   const width=r.d>=4?1.48:1.05;
   begin('bed');
   put(1.15,.23,0,2,.4,width,wood);
   put(.19,.54,0,.12,1,width+.08,wood);
   put(1.15,.52,0,2,.18,width,linen);
   put(1.43,.655,0,1.46,.09,width+.04,r.z>0?blue:sage);
   put(.45,.675,0,.36,.13,width-.16,cream);
   begin('bedside table');
   put(.44,.29,width/2+.29,.54,.58,.49,oak);
   begin('lamp');
   put(.44,.74,width/2+.29,.22,.3,.22,linen);
   if(r.z<0){
    begin('drawers');
    put(1.17,.37,-half+.39,1.32,.74,.48,oak);
    for(const y of [.21,.45,.65])put(1.17,y,-half+.65,.27,.035,.04,wood);
   }else{
    begin('wardrobe');
    put(.66,1.04,-half+.4,1.02,2.08,.56,oak);
    for(const u of [.59,.73])put(u,1,-half+.7,.03,.19,.04,zinc);
   }
   break;
  }
  case 'living':
   begin('rug');
   put(1.35,.025,0,1.9,.035,2.65,0xffffff);
   begin('sofa');
   put(.62,.28,0,.93,.45,2.42,blue);
   put(.26,.67,0,.22,.61,2.43,blue);
   for(const v of [-1,1]){
    put(.64,.715,v*1.13,.89,.42,.18,blue);
    put(.72,.54,v*.51,.71,.15,.99,0x7a999d);
   }
   begin('coffee table');
   put(1.81,.2,0,.51,.38,1.03,wood);
   put(1.81,.42,0,.67,.08,1.17,oak);
   if(r.d>6){
    begin('television stand');
    put(.39,.41,2.85,.5,.82,1.5,oak);
    put(.39,1.15,2.85,.11,.79,1.34,zinc);
    table(1.35,-2.65,.86,1.14);
    for(const i of [-1,1])seat(1.35,-2.65+i*.77,i);
   }
   break;
  case 'kitchen':
  case 'utility':
   begin('kitchen unit');
   put(.43,.43,0,.61,.86,r.d-.32,sage);
   put(.44,.895,0,.67,.07,r.d-.29,linen);
   put(.44,.95,0,.43,.035,.6,0x899897);
   for(let v=-half+.44;v<half-.25;v+=.57)put(.75,.78,v,.045,.045,.22,zinc);
   begin('fridge');
   put(.47,1,-half+.51,.7,2,.71,0xdedcd4);
   if(r.type==='kitchen'){
    begin('cooker');
    put(.45,.98,.79,.55,.035,.65,zinc);
    for(const u of [.31,.59])for(const v of [.65,.93])put(u,1,v,.19,.02,.19,0x6c7374);
    put(.41,2,.79,.58,.18,.69,0x838581);
    if(r.w>3){
     table(1.73,0,.75,1.05);
     for(const i of [-1,1])seat(1.73,i*.78,i);
    }
   }
   break;
  case 'dining':
   table(r.w/2,0,.88,1.56);
   for(const i of [-1,1])for(const x of [-.25,.25])seat(r.w/2+x,i*.99,i);
   break;
  case 'study':
   table(.51,.1,.72,1.44);
   begin('monitor');
   put(.4,1.1,.1,.08,.54,.91,zinc);
   seat(1.17,0,1);
   begin('bookshelf');
   put(.95,1,-half+.32,1.55,2,.04,wood);
   for(const s of [-1,1])put(.95+s*.735,1,-half+.46,.08,2,.24,wood);
   for(let k=0;k<4;k++)put(.95,.36+k*.41,-half+.46,1.39,.045,.24,oak);
   const positionSeed=(seed|0)^Math.imul(Math.round(r.x*100)|0,73856093)^
    Math.imul(Math.round(r.z*100)|0,19349663)^Math.imul(r.level+1,83492791);
   const random=rng(positionSeed);
   const bookColours=[0x8f4f3d,0x4f6f78,0x77719a,0xb29a55,0x9b5f67,0x66794f,cream,oak];
   for(let k=0;k<4;k++){
    let cursor=.255;
    const shelfY=.3825+k*.41;
    while(cursor<1.645){
     if(random()<.12){cursor+=.08+random()*.12;continue;}
     const bw=.07+random()*.1,bh=.16+random()*.15;
     if(cursor+bw>1.645)break;
     const v=-half+.46+(random()*2-1)*.025;
     put(cursor+bw/2,shelfY+bh/2,v,bw,bh,.09,bookColours[Math.floor(random()*bookColours.length)]);
     cursor+=bw+.015+random()*.025;
    }
   }
   break;
  case 'bathroom':
   begin('bath');
   put(.53,.29,0,.8,.58,1.77,linen);
   put(.53,.59,0,.62,.025,1.56,0x96b7b9);
   begin('toilet');
   put(1.38,.24,-half+.5,.47,.48,.68,linen);
   put(1.38,.75,-half+.25,.47,.54,.21,cream);
   begin('sink');
   put(1.48,.44,half-.4,.71,.88,.52,sage);
   put(1.48,.91,half-.4,.76,.11,.6,linen);
   begin('mirror');
   put(1.48,1.57,half-.1,.66,.81,.04,0x92b2b8);
   break;
  case 'dressing':
   for(const i of [-1,1]){
    begin('wardrobe');
    put(.68,1.09,i*(half-.39),1.08,2.18,.54,oak);
    for(const u of [.59,.77])put(u,1.1,i*(half-.1),.045,.22,.06,wood);
   }
   break;
 }
}
