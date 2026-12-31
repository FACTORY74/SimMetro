import {gardenFinish} from '../../rendering/finishes.js';
import * as T from 'three';
import {doorMotion} from '../../world/doors.js';
import {buildShedPlan,shedDoorsOpen,shedHingeOffset,shedDoorOffset,setShedDoorCollision} from '../../world/garden-shed.js';
import {exteriorWallPanels,windowOpening} from '../../world/building-windows.js';
import {roomLights,ceilingLightItem} from '../../world/interior-lighting.js';
import {addInteriorItems} from '../indoor/interior-batch.js';
import {cube,parts,glazing,entranceSteps} from './building-parts.js';

const woodFinish=gardenFinish(),metalFinish=gardenFinish(true);
const stone=new T.MeshLambertMaterial({color:0x89877e});
const finishes={
 'light-wood':[0xe2b877,0xc99757,0xa27543],
 'mid-wood':[0xb37b45,0x9f693b,0x734326],
 'dark-wood':[0x744932,0x623c29,0x452c21],
 'grey-metal':[0x929da1,0x79868c,0x37434b]
};

export function gardenShed(seed,id,options={}){
 const plan=buildShedPlan(seed,id,options.shed);
 const {w,d,eaves,roof,material}=plan,X=w/2,Z=d/2,door=plan.connections[0].width/2;
 const [face,shade,trim]=finishes[material],metal=material==='grey-metal',iron=0x242b2d;
 const felt=metal?0x48545b:[0x39443d,0x35393b,0x45423c][(seed>>>3)%3];
 const group=new T.Group(),{add,finish}=parts(group,undefined,metal?metalFinish:woodFinish),glass=glazing(group);
 const foundation=new T.Mesh(cube,stone);
 foundation.scale.set(w,.12,d);foundation.position.y=-.12;group.add(foundation);
 const fitAccess=entranceSteps(group,stone,d);
 // End the floor at the landing instead of overlapping its top face.
 add(0,-.035,-.045,w+.18,.07,d+.09,trim);
 const jamb=.06,lintel=2;
 // Split the boards around real openings, keeping the sides solid for collision.
 for(const wall of plan.walls){
  const side=Math.abs(wall.x)===X,front=wall.z===Z;
  // The plan measures the clear opening. Give the jamb the full reveal
  // so neither the backing nor the boards share its exposed end face.
  const panelWall=front?{...wall,x:wall.x+Math.sign(wall.x)*jamb/2,w:wall.w-jamb}:wall;
  for(const p of exteriorWallPanels(plan,panelWall,0,front?lintel:eaves)){
   const length=side?p.d:p.w;
   const panel=(u,y,width,h,depth,colour)=>side?
    add(p.x,y,p.z+u,depth,h,width,colour):add(p.x+u,y,p.z,width,h,depth,colour);
   if(metal){
    panel(0,p.y,length,p.h,.13,face);
    const ribs=Math.ceil(length/.18);
    for(let i=0;i<ribs;i++)panel(length*((i+.5)/ribs-.5),p.y,.032,p.h,.17,shade);
   }else{
    panel(0,p.y,length,p.h,.115,trim);
    const rows=Math.ceil(p.h/.15),pitch=p.h/rows;
    for(let i=0;i<rows;i++)panel(0,p.y-p.h/2+(i+.5)*pitch,length,pitch-.006,.15,i%3?face:shade);
   }
  }
 }
 for(const p of plan.windows){
  const {x,y,z,width,height}=windowOpening(plan,p);
  glass.add(x,y,z,.014,height,width,0xa7c8ce);
  for(const s of [-1,1]){
   add(x,y+s*height/2,z,.21,.065,width+.12,trim);
   add(x,y,z+s*width/2,.19,height,.064,trim);
  }
  add(x,y,z,.08,height,.038,trim);
  add(x,y,z,.07,.034,width,trim);
 }
 glass.finish();
 const leaves=[];
 for(const s of [-1,1]){
  for(const z of [-Z,Z])add(s*X,eaves/2,z,.19,eaves,.19,trim);
  add(s*(door+jamb/2),lintel/2,Z,jamb,lintel,.205,trim);
  // Local origin at the hinge. The braced face shows when folded back.
  const leaf=new T.Group(),panel=new T.Group(),batch=parts(panel),x=-s*door/2;
  panel.position.z=shedDoorOffset-shedHingeOffset;leaf.add(panel);
  leaf.position.set(s*door,0,Z+shedHingeOffset);
  batch.add(x,1,0,door-.006,1.96,.055,shade);
  for(const y of [.22,1,1.78]){
   batch.add(x,y,-.04,door-.024,.075,.042,trim);
   batch.add(-s*.095,y,-.07,.2,.042,.023,iron);
   batch.add(-s*.11,y,.036,.23,.045,.019,iron);
  }
  for(const y of [.61,1.39])batch.add(x,y,-.038,Math.hypot(door-.08,.73),.046,.03,trim,-s*Math.atan2(.73,door-.08));
  for(const side of [-1,1])batch.add(-s*(door-.055),1.12,side*.043,.035,.17,.04,iron);
  const boards=Math.ceil(door/.12);
  for(let i=0;i<boards;i++)batch.add(-s*(i+.5)*door/boards,1,.029,door/boards-.008,1.95,.008,i%3?face:shade);
  for(const y of [.22,1,1.78])add(s*door,y,Z+.135,.035,.1,.075,iron);
  batch.finish();group.add(leaf);leaves.push(leaf);
 }
 const motion=doorMotion(shedDoorsOpen(options),1.1,fraction=>{
  for(const leaf of leaves)leaf.rotation.y=Math.sign(leaf.position.x)*Math.PI*fraction;
 },clear=>setShedDoorCollision(plan,clear));
 if(plan.id==='pent'){
  const h=plan.rise-eaves;
  add(-X,eaves+h/2,0,.15,h,d,shade);
  add(-X,plan.rise-.03,0,.19,.08,d+.22,trim);
 }
 // Close the gables with the same profile as the sloping roof sheets.
 const shape=new T.Shape();
 shape.moveTo(-X,eaves);
 for(const [x,y] of roof)shape.lineTo(x,y);
 shape.lineTo(X,eaves);shape.closePath();
 const gable=new T.ExtrudeGeometry(shape,{depth:.14,bevelEnabled:false});
 const cladding=new T.MeshLambertMaterial({color:shade});
 group.userData.owned.push(gable,cladding);
 for(const s of [-1,1]){
  const end=new T.Mesh(gable,cladding);
  end.position.z=s*Z-.07;group.add(end);
  // One continuous front rail also serves as the door header.
  if(s===1)add(0,(eaves+lintel)/2,Z,w+.18,eaves-lintel,.21,trim);
  else add(0,eaves-.02,-Z,w+.18,.085,.2,trim);
 }
 for(let i=1;i<roof.length;i++){
  const [a,b]=roof[i-1],[x,y]=roof[i],angle=Math.atan2(y-b,x-a);
  const length=Math.hypot(x-a,y-b)+(roof.length===2?.32:.16);
  const offset=roof.length===2?0:(i===1?-.08:.08)*Math.cos(angle);
  const cx=(a+x)/2+offset,cy=(b+y)/2+offset*Math.tan(angle);
  add(cx,cy+.034,0,length,.085,d+.39,felt,angle);
  if(metal){
   const seams=Math.ceil(d/.32);
   for(let j=0;j<=seams;j++)add(cx,cy+.085,(j/seams-.5)*(d+.26),length,.025,.024,trim,angle);
  }
  for(const s of [-1,1])add(cx,cy-.014,s*(Z+.17),length,.13,.055,trim,angle);
 }
 if(roof.length===3)add(roof[1][0],plan.rise+.075,0,.12,.06,d+.41,felt);
 finish();
 function interior(){
  const inside=new T.Group(),frame=parts(inside),room=plan.rooms[0];
  const boards=Math.ceil(d/.15);
  for(let i=0;i<boards;i++)frame.add(0,-.004,(i+.5)*d/boards-Z,w-.15,.018,d/boards-.004,i%3?0xab845b:0xa17b54);
  for(const s of [-1,1]){
   for(const z of [-Z+.13,Z-.13])frame.add(s*(X-.12),eaves/2,z,.075,eaves,.085,trim);
   frame.add(s*(X-.12),eaves-.08,0,.085,.12,d,trim);
  }
  frame.finish();
  addInteriorItems(inside,roomLights(plan,room).map(p=>ceilingLightItem(plan,room,p)),options.removedInterior);
  return inside;
 }
 return {group,plan,w,d,foundation,clearance:.14,foundationInset:.07,fitAccess,
  colliders:plan.walls,shelterHeight:plan.rise,interior,...motion,setInteriorVisible:glass.setInteriorVisible};
}
