import * as T from 'three';
import {buildGreenhousePlan,greenhouseItems} from '../../world/greenhouse.js';
import {interiorItemKey,interiorItems} from '../../world/interior-items.js';
import {cube,parts,entranceSteps} from './building-parts.js';
import {hallMaterial} from './industrial-hall.js';
import {addInteriorItems} from '../indoor/interior-batch.js';
import {createGlazingFade} from '../shared/glazing.js';
import {houseplant} from '../indoor/houseplant.js';

const stone=new T.MeshLambertMaterial({color:0x96958a});

export function greenhouse(seed,id,options={}){
 const plan=buildGreenhousePlan(seed,id,options.greenhouse);
 const {w,d,rise,eaves,roof}=plan,X=w/2,Z=d/2,door=plan.connections[0].width/2;
 const group=new T.Group(),{add,surface,finish}=parts(group,hallMaterial);
 const foundation=new T.Mesh(cube,stone);
 foundation.scale.set(w,1,d);foundation.position.y=-.56;group.add(foundation);
 const fitAccess=entranceSteps(group,stone,d);
 add(0,-.03,0,w,.06,d,0x998e78);
 const tunnel=plan.id==='tunnel',base=plan.id==='brick'?.67:.085;
 const frame=tunnel?0xaaaead:[0x365b50,0xd3d7cc,0x495960][(seed>>>0)%3];
 const bars=Math.ceil(d/(tunnel?1.65:1.18)),positions=[];
 function quad(a,b,c,e){
  positions.push(...a,...b,...c,...a,...c,...e);
 }
 function footing(x,z,width,depth){
  if(plan.id==='brick')surface('brick',x,base/2,z,width,base,depth,0xae6450);
  else add(x,base/2,z,width,base,depth,frame);
  add(x,base,z,width+.025,.045,depth+.025,frame);
 }
 for(const sign of [-1,1]){
  const x=sign*X,z=sign*Z;
  footing(x,0,.12,d);
  quad([x,base,-Z],[x,base,Z],[x,eaves,Z],[x,eaves,-Z]);
  add(x,eaves,0,.08,.08,d+.07,frame);
  if(!tunnel)add(x,(base+eaves)/2,0,.04,.038,d,frame);
  for(let k=0;k<=bars;k++)add(x,eaves/2,-Z+d*k/bars,.055,eaves,.055,frame);

  // Each end follows the same roof section as the rafters. Split the
  // front panes either side of the entrance, leaving a real opening.
  const ends=sign===1?[[-X,-door],[door,X]]:[[-X,X]];
  for(const [lo,hi] of ends){
   const mid=(lo+hi)/2,width=hi-lo;
   footing(mid,z,width,.12);
   quad([lo,base,z],[hi,base,z],[hi,eaves,z],[lo,eaves,z]);
   const cols=Math.ceil(width/1.05);
   for(let i=1;i<cols;i++)add(lo+width*i/cols,(base+eaves)/2,z,.045,eaves-base,.05,frame);
   if(!tunnel)add(mid,(base+eaves)/2,z,width,.04,.045,frame);
  }
  add(0,eaves,z,w,.08,.075,frame);
  add(sign*door,eaves/2,Z,.075,eaves,.09,frame);
  for(let i=1;i<roof.length;i++){
   const [a,h]=roof[i-1],[b,y]=roof[i];
   if(h>eaves)positions.push(a,eaves,z,a,h,z,b,eaves,z);
   if(y>eaves)positions.push(a,h,z,b,y,z,b,eaves,z);
   if(!tunnel&&h>eaves)add(a,(eaves+h)/2,z,.05,h-eaves,.05,frame);
  }
 }
 if(eaves>2.25){
  add(0,2.2,Z,door*2,.075,.09,frame);
  quad([-door,2.2,Z],[door,2.2,Z],[door,eaves,Z],[-door,eaves,Z]);
 }
 for(let i=1;i<roof.length;i++){
  const [x,y]=roof[i-1],[u,v]=roof[i],length=Math.hypot(u-x,v-y);
  quad([x,y,-Z],[u,v,-Z],[u,v,Z],[x,y,Z]);
  for(let k=0;k<=bars;k++)
   add((x+u)/2,(y+v)/2,-Z+d*k/bars,length+.015,.048,.048,frame,Math.atan2(v-y,u-x));
  if(i<roof.length-1&&(!tunnel||i%4===0))add(u,v,0,.065,.066,d+.08,frame);
  const divisions=Math.ceil(length/1.55);
  for(let j=1;j<divisions;j++)add(x+(u-x)*j/divisions,y+(v-y)*j/divisions,0,.04,.04,d,frame);
 }
 finish();
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.computeVertexNormals();
 const material=new T.MeshPhongMaterial({color:0xb4d6da,side:T.DoubleSide,shininess:tunnel?12:85,specular:0x859a9d});
 const skin=new T.Mesh(geometry,material);
 skin.userData.noShadow=true;skin.userData.owned=[geometry,material];group.add(skin);
 const fade=createGlazingFade(skin,tunnel?.36:.13);
 // Retain a tint on the distant shell and in the asset picker.
 const setInteriorVisible=value=>{fade(value);material.color.setHex(tunnel?0xdce6d8:0x9abcc2);};
 setInteriorVisible(.65);
 const interior=()=>{
  const items=greenhouseItems(plan,seed,options.removedInterior);
  plan.activeBenches=items.benches.map(({boxes})=>{
   const [x,,z,w,,d]=boxes[0];return {x,z,w,d,level:0};
  });
  return growingRoom(items);
 };
 return {group,plan,w,d,foundation,foundationInset:.06,fitAccess,colliders:plan.walls,
  shelterHeight:rise,interior,setInteriorVisible};
}

// Reuse a dozen plant meshes across the entire crop. Instance IDs still
// resolve to individual editable pots in the object picker.
function growingRoom({benches,plants}){
 const group=new T.Group(),batches=new Map();
 addInteriorItems(group,benches);
 for(const item of plants){
  const key=item.plant.seed;
  if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push(item);
 }
 for(const [seed,items] of batches){
  const options=items[0].plant,width=interiorItems[options.kind][1];
  const source=houseplant(width,seed,options).group.children[0];
  const mesh=new T.InstancedMesh(source.geometry,source.material,items.length);
  mesh.userData.owned=[source.geometry];
  mesh.userData.interiorDescriptors=new Map();
  mesh.userData.interiorItems=items.map((item,i)=>{
   const id=interiorItemKey(item);
   source.position.set(...item.keyPosition);source.updateMatrix();
   mesh.setMatrixAt(i,source.matrix);
   mesh.userData.interiorDescriptors.set(id,item);
   return id;
  });
  group.add(mesh);
 }
 return group;
}
