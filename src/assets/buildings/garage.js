import * as T from 'three';
import {rollerShutter} from './roller-shutter.js';
import {doorMotion} from '../../world/doors.js';
import {buildGaragePlan,garageAccess,setGarageDoors} from '../../world/garage.js';
import {roomLights,ceilingLightItem} from '../../world/interior-lighting.js';
import {addInteriorItems} from '../indoor/interior-batch.js';
import {cube,parts} from './building-parts.js';

const concrete=new T.MeshLambertMaterial({color:0x99968d});
const trim=0xeeeae1,steel=0x485055,dark=0x262c2f;

export function garage(seed,options={}){
 const plan=buildGaragePlan(seed),{w,d,eaves:h,wallColour:wall,doorColour:paint}=plan,X=w/2,Z=d/2;
 const group=new T.Group(),{add,finish}=parts(group);
 const foundation=new T.Mesh(cube,concrete);
 foundation.scale.set(w,.15,d);foundation.position.y=-.15;group.add(foundation);
 add(0,-.04,0,w+.18,.08,d+.18,0xaaa8a0);
 add(0,h-.035,0,w,.07,d,trim);
 const jamb=.08,header=.13;
 for(const b of plan.walls){
  // Stop the masonry and plinth at the outside of each jamb. The frame
  // alone forms the exposed reveal, including both sides of the centre post.
  const side=b.d>b.w;
  const inset=s=>!side&&plan.connections.some(p=>p.z===b.z&&
   Math.abs(b.x+s*b.w/2-(p.x-s*p.width/2))<1e-6)?jamb:0;
  const left=inset(-1),right=inset(1),x=b.x+(left-right)/2,width=b.w-left-right;
  add(x,h/2,b.z,width,h,b.d,wall);
  add(x,.13,b.z,width+(side?.024:0),.26,b.d+(side?0:.024),0x827c72);
 }
 for(const s of [-1,1]){
  add(s*X,h/2,s*Z,.19,h,.19,wall);
  add(s*X,h/2,-s*Z,.19,h,.19,wall);
  add(s*(X+.14),h/2,-Z+.15,.085,h,.085,steel);
  add(s*(X+.13),h,0,.14,.13,d+.32,steel);
 }
 const leaves=[];
 let clear=0;
 for(const door of plan.connections){
  const {x,z,width,bit}=door,rear=z<0,top=rear?2.08:2.3;
  const span=width+2*jamb;
  add(x,(h+top+header)/2,z,span,h-top-header,.18,wall);
  add(x,top+header/2,z,span,header,.24,trim);
  for(const s of [-1,1])add(x+s*(width+jamb)/2,top/2,z,jamb,top,.24,trim);
  const leaf=new T.Group();
  group.add(leaf);
  let pose;
  if(rear){
   const panel=parts(leaf);
   // Outside hinge clears the casing when the door folds against the rear wall.
   leaf.position.set(-width/2,0,z-.135);
   panel.add(width/2,top/2,.055,width-.01,top-.012,.075,paint);
   for(const s of [-1,1]){
    for(const y of [.53,1.55])panel.add(width/2,y,.055+s*.041,width-.18,.78,.016,paint);
    panel.add(width-.1,1.02,.055+s*.06,.055,.19,.055,steel);
    panel.add(width-.16,1.05,.055+s*.094,.16,.032,.032,dark);
   }
   for(const y of [.23,1.82])add(-width/2,y,z-.13,.04,.17,.04,steel);
   panel.finish();
   pose=fraction=>{leaf.rotation.y=Math.PI*fraction;};
  }else{
   leaf.position.set(x,0,z);
   add(x,top+.16,z-.285,width+.08,.29,.33,steel);
   for(const s of [-1,1])add(x+s*(width/2+.018),top/2,z+.128,.032,top,.024,steel);
   pose=rollerShutter(leaf,width,top,paint);
  }
  const motion=doorMotion(options.garageDoors&bit,rear?.95:2.2,pose,open=>{
   clear=open?clear|bit:clear&~bit;
   setGarageDoors(plan,clear);
  });
  leaves.push({bit,...motion});
 }
 function setDoorsOpen(mask){
  for(const leaf of leaves)leaf.setDoorsOpen(mask&leaf.bit);
 }
 function updateDoors(dt){
  for(const leaf of leaves)leaf.updateDoors(dt);
 }
 if(plan.apex){
  const shape=new T.Shape();
  shape.moveTo(-X,h);shape.lineTo(0,plan.rise);shape.lineTo(X,h);shape.closePath();
  const gable=new T.ExtrudeGeometry(shape,{depth:.18,bevelEnabled:false});
  const material=new T.MeshLambertMaterial({color:wall});
  group.userData.owned=[gable,material];
  const angle=Math.atan(.4),length=(X+.22)/Math.cos(angle);
  for(const s of [-1,1]){
   const end=new T.Mesh(gable,material);
   end.position.z=s*Z-.09;group.add(end);
   const x=s*(X+.22)/2,y=plan.rise-Math.abs(x)*.4;
   add(x,y+.075,0,length,.16,d+.4,steel,-s*angle);
   for(const edge of [-1,1])add(x,y,edge*(Z+.21),length,.19,.055,trim,-s*angle);
  }
  add(0,plan.rise+.135,0,.18,.12,d+.46,dark);
 }else{
  add(0,h+.045,0,w+.38,.12,d+.36,trim);
  add(0,h+.12,0,w+.42,.06,d+.4,steel);
 }
 finish();
 const aprons=[new T.Mesh(cube,concrete),new T.Mesh(cube,concrete)];
 group.add(...aprons);
 for(const mesh of aprons)mesh.visible=false;
 function fitAccess(record,base,surface){
  const {ramps,ground}=garageAccess(record,w,d,base,surface);
  ramps.forEach(({side,length,width,drop},i)=>{
   const mesh=aprons[i],angle=side*Math.atan2(drop,length);
   mesh.visible=true;
   mesh.scale.set(width,.12,Math.hypot(length,drop));
   mesh.rotation.x=angle;
   mesh.position.set(0,-drop/2-.06*Math.cos(angle),side*(Z+length/2)-.06*Math.sin(angle));
  });
  return ground;
 }
 function interior(){
  const inside=new T.Group(),room=plan.rooms[0];
  addInteriorItems(inside,roomLights(plan,room).map(p=>ceilingLightItem(plan,room,p)),options.removedInterior);
  return inside;
 }
 return {group,plan,w,d,foundation,foundationInset:.08,clearance:.14,fitAccess,interior,
  shelterHeight:plan.rise,colliders:plan.walls,setDoorsOpen,updateDoors};
}
