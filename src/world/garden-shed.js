import {planGeometry} from './plan-geometry.js';

export const shedPlans=['Apex','Pent','Offset apex'].map(name=>({
 kind:'garden-shed',id:name.toLowerCase().replace(' ','-'),name
}));
export const shedMaterials={'light-wood':'Light wood','mid-wood':'Mid wood','dark-wood':'Dark wood','grey-metal':'Grey metal'};
export const shedFinishes={
 'light-wood':[0xe2b877,0xc99757,0xa27543],
 'mid-wood':[0xb37b45,0x9f693b,0x734326],
 'dark-wood':[0x744932,0x623c29,0x452c21],
 'grey-metal':[0x929da1,0x79868c,0x37434b]
};
export const defaultShed={width:2.44,length:1.83,material:'mid-wood'};
// Sheds saved before the doors were operable had an open entrance.
export const shedDoorsOpen=record=>record.doorsOpen??true;
export const shedHingeOffset=.14,shedDoorOffset=.1;

export function setShedDoorCollision(plan,open){
 const index=plan.walls.findIndex(wall=>wall.shedDoor);
 if(open&&index!==-1)plan.walls.splice(index,1);
 if(!open&&index===-1)plan.walls.push({shedDoor:true,level:0,x:0,z:plan.d/2+shedDoorOffset,
  w:plan.connections[0].width,d:.055});
}
export function validShed(s){
 return !!s&&Number.isFinite(s.width)&&s.width>=1.5&&s.width<=6&&
  Number.isFinite(s.length)&&s.length>=1.2&&s.length<=10&&
  typeof s.material==='string'&&Object.hasOwn(shedMaterials,s.material);
}

export function buildShedPlan(seed,id,settings=defaultShed){
 const n=seed>>>0,spec=id===undefined?shedPlans[n%shedPlans.length]:shedPlans.find(p=>p.id===id);
 if(!spec||!validShed(settings))throw Error('Invalid garden shed settings.');
 const {width:w,length:d,material}=settings,X=w/2,Z=d/2;
 const g=planGeometry(),room=g.room('store',0,-X,X,-Z,Z,'Shed');
 const entry=Math.min(1.55,w/2,Math.max(.9,w*.43));
 g.wall(0,'x',Z,-X,X,true,[null,room,0,entry]);
 g.wall(0,'x',-Z,-X,X,true);
 for(const side of [-1,1])g.wall(0,'z',side*X,-Z,Z,true);
 const eaves=2.12,rise=eaves+Math.min(.85,w*(spec.id==='pent' ? .13 : .21));
 const ridge=spec.id==='apex'?0:(n&1?1:-1)*X*.38;
 const roof=spec.id==='pent'?[[-X,rise],[X,eaves]]:[[-X,eaves],[ridge,rise],[X,eaves]];
 const count=Math.max(1,Math.floor(d/1.7));
 for(let i=0;i<count;i++){
  g.windows.push({level:0,side:n&4?'left':'right',centre:(i+.5)*d/count-Z,
   width:Math.min(1.22,d/count-.48),height:.72,y:1.42});
 }
 return {...spec,w,d,material,rise,eaves,roof,levels:1,flights:[],furniture:[],
  rooms:g.rooms,walls:g.walls,connections:g.connections,windows:g.windows};
}
