import {rng} from './world.js';
import {planGeometry,partitionFloor} from './plan-geometry.js';
import {commercialFurniture} from './commercial-furniture.js';

// The footprint and storey count belong to the user. A new seed only
// changes the architectural treatment within that envelope.
export const hallPlans=[
 {kind:'industrial-hall',id:'brick-apex',name:'Brick · apex roof'},
 {kind:'industrial-hall',id:'brick-flat',name:'Brick · flat roof'},
 {kind:'industrial-hall',id:'steel',name:'Steel · pitched roof'}
];
export const defaultHall={width:18,length:28,floors:1};
export function validHall(h){
 return !!h&&Number.isFinite(h.width)&&h.width>=8&&h.width<=64&&
  Number.isFinite(h.length)&&h.length>=8&&h.length<=96&&
  Number.isInteger(h.floors)&&h.floors>=1&&h.floors<=6;
}

export function buildHallPlan(seed,id,hall=defaultHall){
 const spec=id===undefined?hallPlans[(seed>>>0)%hallPlans.length]:hallPlans.find(p=>p.id===id);
 if(!spec||!validHall(hall))throw Error('Invalid industrial building dimensions or style.');
 const {width:w,length:d,floors:levels}=hall,X=w/2,Z=d/2;
 const random=rng(seed),pick=items=>items[Math.floor(random()*items.length)];
 const steel=spec.id==='steel',flat=spec.id==='brick-flat',rise=levels===1?5.4:4.2;
 const wall=pick(steel?[0xc2c9c7,0x657d8d,0x879895,0xced2cc,0x476583]:[0xa76249,0x914f3d,0x884d40,0x995e4b,0x805547]);
 const roof=pick(flat?[0x98968f,0x75797a,0xb4afa5]:steel?[0xc7cece,0x8c9ca4,0xabb9c0]:[0x847c6d,0x727373,0x8f8981]);
 const accent=pick([0x22547d,0x386558,0x814238,0x354956,0x485c78]);
 const pitch=flat?0:(steel?.14:.22)+random()*.12;
 const bays=Math.max(2,Math.round(d/(3.7+random()*1.7)));
 const runs=flat?1:Math.max(1,Math.ceil(w/(18+random()*8)));
 const shutterSide=random()<.5?-1:1;
 const shutterWidth=Math.min(4.2,X-2);
 const architecture={seed,steel,flat,wall,roof,accent,pitch,bays,runs,shutterSide,shutterWidth,
  shutterX:shutterSide*(1.35+X)/2,rooflightOffset:Math.floor(random()*2),ventCount:1+Math.floor(random()*3)};
 const g=planGeometry(),flights=[],furniture=[];
 // Use a separate random stream so furnishing changes never move exterior details.
 const fit=rng(seed^0x57a841);
 let previous;
 for(let level=0;level<levels;level++){
  const storage=fit()<.45;
  const rear=!level&&d>=18?-Z+4.4:-Z;
  const room=g.room(storage?'storage':'machining',level,-X,X,rear,Z,storage?'Stores':'Workshop');
  if(rear>-Z)staffRooms(g,room,X,Z,shutterSide,furniture);
  furnishHall(room,levels,fit,furniture);
  g.wall(level,'x',Z,-X,X,true,level?null:[null,room,0,2]);
  g.wall(level,'x',-Z,-X,X,true);
  for(const sign of [-1,1]){
   g.wall(level,'z',sign*X,-Z,Z,true);
   for(let i=0;i<bays;i++){
    if(steel&&!level&&i%2)continue;
    if(rear>-Z&&-Z+(i+.19)*d/bays<rear+.3)continue;
    g.windows.push({side:sign<0?'left':'right',level,centre:-Z+(i+.5)*d/bays,
     width:Math.min(2.8,d/bays*.62),height:steel?1.05:1.55,y:steel?rise-1.25:2.16});
   }
  }
  // Keep the front door and closed delivery shutter clear of glazing.
  const cols=Math.max(2,Math.round(w/4));
  for(const side of ['front','back'])for(let i=0;i<cols;i++){
   if(side==='back'&&rear>-Z)continue;
   const centre=-X+(i+.5)*w/cols,width=w/cols*.56;
   if(!level&&side==='front'&&(Math.abs(centre)<1.3+width/2||
    Math.abs(centre-architecture.shutterX)<(shutterWidth+width)/2+.25))continue;
   g.windows.push({level,side,centre,width,height:1.5,y:2.1});
  }
  if(previous){
   // Alternate sides to leave a clear landing on each intermediate floor.
   flights.push({level:level-1,x:(level%2?1:-1)*(X-1.3),w:1.3,start:2.45,end:-2.45,count:20});
   g.connections.push({kind:'stairs',level:level-1,from:previous.id,to:room.id});
  }
  previous=room;
 }
 const {rooms,walls,windows,connections}=g;
 return {...spec,rooms,walls,windows,connections,w,d,levels,rise,industrial:true,architecture,flights,furniture};
}

// The staff block sits across the rear, beyond the stair landings. Every
// room opens directly onto a clear cross aisle, even in a narrow building.
function staffRooms(g,hall,X,Z,side,items){
 const {bay,door,finish}=partitionFloor(g);
 const rooms=[],width=2*X;
 const types=width>=16?['office','wc','lockers','break']:width>=12?['office','wc','break']:['office','wc'];
 if(width>=24)types.unshift('parts');
 if(width>=30)types.push('parts');
 if(side<0)types.reverse();
 const weights={office:5,wc:3,lockers:3.5,break:5,parts:6};
 const total=types.reduce((sum,t)=>sum+weights[t],0);
 let left=-X;
 for(const type of types){
  const right=rooms.length===types.length-1?X:left+width*weights[type]/total;
  const room=bay(type,left,right,-Z,hall.z1,({wc:'WC',break:'Staff room',parts:'Parts store'})[type]);
  rooms.push(room);door(hall,room,type==='parts'?2.5:1.25);
  if(type!=='parts')g.windows.push({level:0,side:'back',centre:room.x,width:Math.min(2.4,room.w*.58),wet:type==='wc'||type==='lockers'});
  left=right;
 }
 finish();
 items.push(...commercialFurniture(rooms,null,'factory'));
}

function furnishHall(r,levels,random,items){
 const add=(type,x,z,w,d)=>items.push({type,x,z,w,d,room:r.id,level:r.level,facing:1});
 // Keep a through aisle, a clear loading apron and space for turns at both
 // ends of the stairs. Limit the grid for very large six-storey halls.
 const start=r.z1+1.55,end=r.z2-(r.level?1.45:2.5);
 const rows=Math.min(9,Math.max(1,Math.floor((end-start+1.3)/5.3)));
 const span=(end-start)/rows,depth=Math.min(4.6,span-1.25);
 const cols=Math.min(5,Math.max(1,Math.floor((r.x2-1.1)/3.5)));
 const pitch=(r.x2-1.25)/cols;
 const before=items.length;
 for(const sign of [-1,1])for(let col=0;col<cols;col++){
  const x=sign*(1.25+(col+.5)*pitch);
  for(let row=0;row<rows;row++){
   const z=start+(row+.5)*span;
   const nearStairs=levels>1&&Math.abs(z)<4+depth/2;
   const space=Math.min(pitch-1,2*(r.x2-Math.abs(x)-(nearStairs?2.4:.25)));
   if(space<1.25)continue;
   const roll=random();
   if(r.type==='storage'){
    if(roll<.72)add('rack',x,z,1.2,depth);
    else for(const offset of [-.7,.7])add('pallet',x,z+offset,1.25,1.05);
   }else if(space>=1.9&&roll<.5)add('machine',x,z,1.9,1.7);
   else if(depth>=3.4&&roll<.78)add('conveyor',x,z,1,depth);
   else add('bench',x,z,.9,Math.min(2.6,depth));
  }
 }
 // Compact workshops may only have room for a bench against the back wall.
 if(items.length===before){
  if(!r.level)add('bench',-r.x2+.7,0,.85,2.3);
  else add('bench',0,r.z1+.63,2,.82);
 }
}
