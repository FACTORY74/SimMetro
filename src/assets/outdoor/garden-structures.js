import {gardenFinish} from '../../rendering/finishes.js';
import * as T from 'three';
import {cube} from '../buildings/building-parts.js';
import {gardenPlan,postLevels,underGazebo} from '../../world/garden-structures.js';
import {rng} from '../../world/world.js';

const timberFinish=gardenFinish(),plain=new T.MeshLambertMaterial(),leaf=new T.IcosahedronGeometry(1,0);
const along=new T.Vector3(1,0,0),iron=0x353c3d;
function batch(group,geometry,items){
 const mesh=new T.InstancedMesh(geometry,geometry===cube?timberFinish:plain,items.length),colour=new T.Color();
 items.forEach(({pose,paint},i)=>{
  pose.userData.index=i;pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,colour.setHex(paint));
 });
 group.add(mesh);
 return mesh;
}

export function gardenStructure(kind,seed){
 const plan=gardenPlan(kind,seed),{w,d,sides,timber,posts}=plan;
 const group=new T.Group(),wood=[],leaves=[],random=rng(seed);
 function piece(x,y,z,a,b,c,paint,items=wood){
  const pose=new T.Object3D();
  pose.position.set(x,y,z);pose.scale.set(a,b,c);items.push({pose,paint});
  return pose;
 }
 function beam(start,end,h,depth,paint=timber){
  const delta=end.clone().sub(start),centre=start.clone().lerp(end,.5);
  const pose=piece(centre.x,centre.y,centre.z,delta.length(),h,depth,paint);
  pose.quaternion.setFromUnitVectors(along,delta.normalize());
 }
 // Each post has a dark shoe, a wider collar and a capital under the beam.
 const legs=posts.map(({x,z})=>{
  const shaft=piece(x,1.2,z,.15,2.4,.15,timber);
  const shoe=piece(x,.09,z,.19,.18,.19,iron);
  const collar=piece(x,.19,z,.215,.04,.215,timber);
  piece(x,2.22,z,.21,.085,.21,timber);
  piece(x,2.29,z,.265,.07,.265,timber);
  return {shaft,shoe,collar};
 });
 function brace(p,q){
  const a=new T.Vector3(p.x,1.91,p.z),b=new T.Vector3(q.x,1.91,q.z);
  const tip=b.sub(a).setLength(.44).add(a);
  tip.y=2.35;beam(a,tip,.095,.095);
 }
 if(sides){
  const radius=(w/2+.3)/Math.cos(Math.PI/sides),peak=2.55+w*.25;
  const roofMaterial=new T.MeshLambertMaterial({color:plan.roof,flatShading:true});
  group.userData.owned=[roofMaterial];
  function cap(bottom,top,y,h){
   const geometry=new T.CylinderGeometry(top,bottom,h,sides,1,false,Math.PI/sides);
   const mesh=new T.Mesh(geometry,roofMaterial);
   mesh.position.y=y+h/2;group.add(mesh);group.userData.owned.push(geometry);
  }
  cap(radius,radius*.143,2.52,peak-2.52);
  cap(radius*.21,.025,peak+.18,.24);
  piece(0,peak+.46,0,.075,.17,.075,iron);
  for(const [i,p] of posts.entries()){
   const q=posts[(i+1)%sides];
   brace(p,q);brace(q,p);
   const at=(post,y,r)=>new T.Vector3(post.x,0,post.z).setLength(r).setY(y);
   beam(new T.Vector3(p.x,2.4,p.z),new T.Vector3(q.x,2.4,q.z),.19,.145);
   beam(at(p,2.48,radius),at(q,2.48,radius),.105,.075);
   beam(at(p,2.53,radius),at(p,peak+.01,radius*.143),.052,.052,iron);
   beam(at(p,peak,radius*.125),at(p,peak+.19,radius*.125),.05,.05);
  }
 }else{
  for(const p of posts){
   brace(p,{x:0,z:p.z});
   for(const sign of [-1,1])if(Math.abs(p.z+sign)<d/2)brace(p,{x:p.x,z:p.z+sign});
  }
  for(const sign of [-1,1])piece(sign*w/2,2.39,0,.16,.19,d+.62,timber);
  for(const z of new Set(posts.map(p=>p.z)))piece(0,2.39,z,w+.48,.17,.14,timber);
  const rafters=Math.ceil(d/.45);
  for(let i=0;i<=rafters;i++){
   const z=d*(i/rafters-.5);
   piece(0,2.55,z,w+.8,.155,.082,timber);
   for(const sign of [-1,1])piece(sign*(w/2+.32),2.48,z,.15,.055,.082,timber).rotation.z=sign*.33;
  }
  for(let x=-w/2;x<=w/2;x+=.49)piece(x,2.66,0,.06,.075,d+.48,timber);
  if(plan.vines){
   const blossom=seed%3===0?0xe9c3da:0xa482ce;
   for(const {x,z} of posts){
    for(let i=0;i<17;i++){
     const angle=i*.55;
     piece(x+.108*Math.cos(angle),.32+i*.14,z+.108*Math.sin(angle),
      .086,.135,.085,i%3?0x426c37:0x739549,leaves);
    }
   }
   for(const sign of [-1,1])for(let i=0;i<d*5;i++){
    const z=-d/2+i*.2,x=sign*(w/2+.16*Math.sin(i));
    piece(x,2.66,z,.29+random()*.31,.13+random()*.11,.29,random()<.5?0x426c37:0x739549,leaves);
    if(random()<.45)piece(x+sign*.17,2.46,z,.078,.17+random()*.15,.08,blossom,leaves);
   }
  }
 }
 const frame=batch(group,cube,wood);
 if(leaves.length)batch(group,leaf,leaves);
 function fitPosts(record,height){
  const {top,offsets}=postLevels(plan,record,height);
  legs.forEach(({shaft,shoe,collar},i)=>{
   const y=offsets[i];
   shaft.scale.y=2.4-y;shaft.position.y=1.2+y/2;
   shoe.position.y=y+.09;collar.position.y=y+.19;
   for(const pose of [shaft,shoe,collar]){
    pose.updateMatrix();frame.setMatrixAt(pose.userData.index,pose.matrix);
   }
  });
  frame.instanceMatrix.needsUpdate=true;
  frame.computeBoundingBox();frame.computeBoundingSphere();
  return top;
 }
 return {group,w,d,fitPosts,colliders:posts.map(p=>({...p,w:.19,d:.19})),
  sheltered:sides?(record,eye,base)=>underGazebo(plan,record,eye,base):undefined};
}
