import * as T from 'three';
import {buildingDoors,doorBox,doorMotion} from '../../world/doors.js';
import {parts,cube} from './building-parts.js';
import {rollerShutter} from './roller-shutter.js';

const steel=0x334749,brass=0xd8af6a;
const glass=new T.MeshPhongMaterial({color:0x9fcbd3,transparent:true,opacity:.34,depthWrite:false,shininess:80});

function sliding(root,{width,height,paint=steel,offset}){
 const leaves=[],w=width/2;
 const track=parts(root);
 track.add(0,height+.04,offset,width*2,.08,.09,paint);
 track.finish();
 for(const side of [-1,1]){
  const leaf=new T.Group(),{add,finish}=parts(leaf);
  const pane=new T.Mesh(cube,glass);
  pane.userData.noShadow=true;
  pane.scale.set(w-.088,height-.11,.018);
  pane.position.y=height/2;
  leaf.add(pane);
  for(const s of [-1,1]){
   add(s*(w/2-.024),height/2,0,.045,height,.055,paint);
   add(0,height/2+s*(height/2-.03),0,w-.094,.06,.055,paint);
   add(-side*(w/2-.08),1,s*.052,.026,.38,.05,paint);
  }
  add(0,1,0,w-.094,.045,.045,paint);
  finish();root.add(leaf);leaves.push({leaf,side});
 }
 return t=>{
  for(const {leaf,side} of leaves)leaf.position.set(side*w*(.5+t),.012,offset);
 };
}

function hinged(root,{width,height,paint,direction,inside}){
 const leaves=[],double=width>1.52,w=width/(double?2:1)-.025;
 const face=paint??(inside?0xb78b63:0x355750);
 for(const side of double?[-1,1]:[-1]){
  const leaf=new T.Group(),{add,finish}=parts(leaf);
  leaf.position.x=side*(width/2-.024);
  const x=-side*w/2;
  add(x,height/2,0,w-.012,height-.026,.057,face);
  for(const s of [-1,1]){
   for(const y of [.26,.74])add(x,y*height,s*.033,w-.18,height*.37,.015,face);
   const handle=-side*(w-.088);
   add(handle,1,s*.049,.048,.15,.05,steel);
   add(handle+side*.058,1.03,s*.081,.15,.028,.025,brass);
  }
  finish();root.add(leaf);leaves.push({leaf,side});
 }
 return t=>{
  for(const {leaf,side} of leaves)leaf.rotation.y=(direction??-1)*side*t*Math.PI/2;
 };
}

function mount(group,door){
 const root=new T.Group();
 root.position.set(door.x,door.y??0,door.z);
 if(door.axis==='z')root.rotation.y=-Math.PI/2;
 group.add(root);
 if(door.style==='roller')return rollerShutter(root,door.width,door.height,door.paint??0x89999d);
 if(door.style==='glass')return sliding(root,door);
 return hinged(root,door);
}

// The record stores only the indices of open doors, in stable plan order.
// Interior leaves are built and released with the rooms they belong to.
export function fitDoors(model,record){
 const {plan,boat,group}=model;
 const doors=boat?[{x:0,y:1.19,z:boat.aft??-2.95,width:boat.sections?1.16:1,
  height:1.93,style:'glass',offset:-.115,label:'saloon door'}]:
  plan?buildingDoors(plan):model.doors;
 if(!doors?.length)return model;
 const blockers=plan?plan.doorWalls=[]:model.colliders;
 const moving=new Set();
 for(const [index,door] of doors.entries()){
  door.index=index;
  if(plan?.industrial&&!door.inside)door.paint=plan.architecture?.accent??0x55717b;
  door.offset??=plan?.kind==='greenhouse'?.125:.24;
  door.open=record.openDoors?.includes(index)??!!door.defaultOpen;
  const box=doorBox(door);
  if(!door.inside)door.pose=mount(group,door);
  door.motion=doorMotion(door.open,door.style==='roller'?2.4:door.style==='glass'?1:.85,t=>{
   door.fraction=t;
   door.pose?.(t);
   if(t===0||t===1)moving.delete(door);
  },clear=>{
   door.clear=clear;
   if(boat)return;
   const i=blockers.indexOf(box);
   if(clear&&i>=0)blockers.splice(i,1);
   if(!clear&&i<0)blockers.push(box);
  });
 }
 if(doors.some(p=>p.inside)){
  const build=model.interior;
  model.interior=()=>{
   const room=build();
   for(const door of doors)if(door.inside){
    const pose=mount(room,door);
    door.pose=pose;pose(door.fraction);
    (room.userData.owned??=[]).push({dispose(){if(door.pose===pose)delete door.pose;}});
   }
   return room;
  };
 }
 model.doors=doors;
 model.setDoorsOpen=(index,open)=>{
  const door=doors[index];
  door.open=open;
  door.motion.setDoorsOpen(open);
  if(door.fraction!==Number(open))moving.add(door);else moving.delete(door);
 };
 model.updateDoors=dt=>{for(const door of moving)door.motion.updateDoors(dt);};
 return model;
}
