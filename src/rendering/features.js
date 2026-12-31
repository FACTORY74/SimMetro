import * as T from 'three';
import {material,sharedBox} from '../assets/assets.js';
import {featurePath,isLinearFeature} from '../world/features.js';
import {barriers} from '../world/obstacles.js';
import {hash} from '../world/world.js';

import {boundaryDesign} from '../world/boundary-design.js';
import {boundaryTexture} from './boundary-textures.js';
import {buildFlowerBed} from './flower-bed.js';
import {buildWall} from './boundary-wall.js';

const hedgeFoliage=new T.IcosahedronGeometry(1,0);
const leafyMaterial=new T.MeshLambertMaterial({map:boundaryTexture('leaves')});
// Shared so that every drive and flower bed is drawn by one batch each.
const groundMaterials={
 tarmac:new T.MeshLambertMaterial({color:0x3f4240,side:T.DoubleSide,depthWrite:false}),
 soil:new T.MeshLambertMaterial({map:boundaryTexture('soil'),color:0x765035,side:T.DoubleSide})
};

function boxInstances(group,color,boxes,mat=material(color)){
 if(!boxes.length)return;
 let mesh=new T.InstancedMesh(sharedBox,mat,boxes.length),dummy=new T.Object3D();
 boxes.forEach((box,i)=>{
  dummy.position.set(box.x,box.y,box.z);dummy.rotation.set(0,box.yaw||0,0);dummy.scale.set(box.w,box.h,box.d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
 });
 mesh.instanceMatrix.needsUpdate=true;group.add(mesh);
}
export function createFeature(feature,height){
 let group=new T.Group(),anchor=feature.points[0],base=height(anchor.x,anchor.z),owned=[],updateDetail;
 const pos=p=>({x:p.x-anchor.x,z:p.z-anchor.z,y:height(p.x,p.z)-base});
 if(feature.kind.endsWith('wall')){
  buildWall(group,owned,featurePath(feature),pos,barriers[feature.kind],feature);
 }else if(feature.kind.endsWith('hedge')){
  const {seed,finish,objectColour,accentColour}=boundaryDesign(feature);
  const clipped=finish==='clipped',flowering=finish==='flowering';
  const body=new T.Color(objectColour),accent=new T.Color(accentColour);
  const core=new T.MeshLambertMaterial({color:body,map:boundaryTexture('leaves')});
  owned.push(core);
  const path=featurePath(feature),{height:h,width}=barriers[feature.kind],boxes=[],crowns=[];
  const distant=[],bounds=new T.Box3();
  function plant(point,yaw,length){
   const p=pos(point);
   bounds.expandByPoint({x:point.x,y:p.y+base,z:point.z});
   const random=i=>hash(boxes.length,i,seed);
   const H=h*(clipped?.965+.035*random(1):.69+.13*random(1));
   boxes.push({x:p.x,y:p.y+H/2-.025,z:p.z,w:width*(clipped?.93+.05*random(2):.69),h:H+.05,d:length+.16,yaw});
   const add=(side,y,size,colour,stretch=1,along=0)=>{
    crowns.push({x:p.x+side*Math.cos(yaw)+along*Math.sin(yaw),y:p.y+y,z:p.z-side*Math.sin(yaw)+along*Math.cos(yaw),yaw:yaw+random(crowns.length)*2,
     size,stretch,colour});
   };
   if(!clipped)add(0,h*.75,width*.49,body.clone().multiplyScalar(1.15+random(3)*.45),h*.62/width,(random(56)-.5)*.13);
   for(let k=0;k<6;k++){
    const side=k%2?1:-1,t=random(6+k),top=k>=4;
    const size=(clipped?.072:.19)*(.75+t*.65)*width;
    const offset=side*width*(top?.28*random(13+k):clipped?.46:.351);
    const y=h*(top?(clipped?.952:.85)+.048*t:.15+.3*Math.floor(k/2)+.36*t);
    const tint=body.clone().lerp(accent,flowering?0:.09+.34*t).multiplyScalar(1.03+random(k+20)*.39);
    const along=(random(k+60)-.5)*.39;
    add(offset,y,size,tint,clipped?.75:1.23,along);
    if(flowering&&random(k+30)>.49){
     const bloom=accent.clone().multiplyScalar(1.3+random(k+40)*.6);
     for(let j=0;j<3;j++){
      const angle=j*2.094+random(k+90)*6.28,dy=.049*Math.sin(angle);
      add(offset+side*(top?dy:size*.87),y+(top?size*1.06:dy),.022+.024*random(100+k*3+j),bloom,1,along+.048*Math.cos(angle));
     }
    }
   }
  }
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],length=Math.hypot(b.x-a.x,b.z-a.z),count=Math.max(1,Math.ceil(length/.4)),step=length/count,yaw=Math.atan2(b.x-a.x,b.z-a.z);
   for(let j=0;j<count;j++){
    const t=j/count;plant({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},yaw,step);
    // Reuse the terrain samples for short runs of distant foliage.
    const n=j%4+1;
    if(n===4||j===count-1){
     const first=boxes[boxes.length-n],last=boxes.at(-1);
     distant.push({x:(first.x+last.x+step*Math.sin(yaw))/2,z:(first.z+last.z+step*Math.cos(yaw))/2,
      y:(first.y+last.y)/2+h*(clipped?0:.1),w:width*.92,h:h*.96,d:n*step+.24,yaw});
    }
   }
   if(i===path.length-1)plant(b,yaw,step);
  }
  boxInstances(group,objectColour,boxes,core);
  const mesh=new T.InstancedMesh(hedgeFoliage,leafyMaterial,crowns.length),pose=new T.Object3D();
  for(const [i,{x,y,z,yaw,size,stretch,colour}] of crowns.entries()){
   pose.position.set(x,y,z);pose.rotation.y=yaw;pose.scale.set(size,size*stretch,size);pose.updateMatrix();
   mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,colour);
  }
  mesh.instanceMatrix.needsUpdate=true;group.add(mesh);
  const far=new T.Group();
  boxInstances(far,objectColour,distant,core);
  for(const part of far.children)part.raycast=()=>{};
  far.visible=false;
  const near=group.children.slice();
  group.add(far);
  // Use the entire path so flying near either end keeps full foliage.
  updateDetail=(eye,range)=>{
   const coarse=bounds.distanceToPoint(eye)>range+(far.visible?0:12);
   if(coarse===far.visible)return;
   far.visible=coarse;
   for(const part of near)part.visible=!coarse;
  };
 }else if(feature.kind.endsWith('fence')){
  let path=featurePath(feature),boxes=[],tall=feature.kind==='tall-fence',{height:h,width}=barriers[feature.kind];
  for(let i=1;i<path.length;i++){
   let a=path[i-1],b=path[i],length=Math.hypot(b.x-a.x,b.z-a.z),count=Math.max(1,Math.ceil(length/(tall?.18:.26))),yaw=Math.atan2(b.x-a.x,b.z-a.z);
   for(let j=0;j<count;j++){
    let t=(j+.5)/count,p=pos({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
    boxes.push({x:p.x,y:p.y+h/2,z:p.z,w:width,h:h*.9,d:.045,yaw});
   }
   let steps=Math.max(1,Math.ceil(length/1.5));
   for(let j=0;j<steps;j++){
    let t=(j+.5)/steps,p=pos({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
    for(let y of [h*.27,h*.75])boxes.push({x:p.x,y:p.y+y,z:p.z,w:.07,h:.09,d:length/steps+.02,yaw});
   }
  }
  for(let point of feature.points){let p=pos(point);boxes.push({x:p.x,y:p.y+(h+.18)/2,z:p.z,w:.17,h:h+.18,d:.17});}
  boxInstances(group,tall?0x806447:0xe8e5d7,boxes);
 }else{
  let points=feature.points,triangles=T.ShapeUtils.triangulateShape(points.map(p=>new T.Vector2(p.x,p.z)),[]),vertices=[];
  const bed=feature.kind==='flower-bed',maxDepth=bed?6:9;
  function triangle(a,b,c,depth){
   if(depth<maxDepth&&Math.max(Math.hypot(a.x-b.x,a.z-b.z),Math.hypot(b.x-c.x,b.z-c.z),Math.hypot(c.x-a.x,c.z-a.z))>(bed?1.25:4)){
    let ab={x:(a.x+b.x)/2,z:(a.z+b.z)/2},bc={x:(b.x+c.x)/2,z:(b.z+c.z)/2},ca={x:(c.x+a.x)/2,z:(c.z+a.z)/2};
    triangle(a,ab,ca,depth+1);triangle(ab,b,bc,depth+1);triangle(ca,bc,c,depth+1);triangle(ab,bc,ca,depth+1);return;
   }
   for(let p of [a,b,c]){let q=pos(p);vertices.push(q.x,q.y+.16,q.z);}
  }
  for(let [a,b,c] of triangles)triangle(points[a],points[b],points[c],0);
  let geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();owned.push(geometry);
  const surfaceMaterial=groundMaterials[feature.kind==='tarmac-drive'?'tarmac':'soil'];
  let mesh=new T.Mesh(geometry,surfaceMaterial);
  // Roads draw next; the driveway must not leave depth that would hide them.
  if(feature.kind==='tarmac-drive')mesh.renderOrder=1;
  group.add(mesh);
  if(feature.kind==='flower-bed'){
   const uv=[];
   for(let i=0;i<vertices.length;i+=3)uv.push(vertices[i],vertices[i+2]);
   geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   updateDetail=buildFlowerBed(group,owned,feature,pos,base,triangles);
  }
 }
 group.traverse(object=>{if(object.isMesh){object.receiveShadow=true;object.castShadow=isLinearFeature(feature.kind);}});
 group.userData.owned=owned;
 return {group,x:anchor.x,y:base,z:anchor.z,updateDetail};
}

export function createFeatureHandles(height){
 let group=new T.Group(),geometry=new T.SphereGeometry(.55,10,6),normal=new T.MeshBasicMaterial({color:0x65e4d1}),control=new T.MeshBasicMaterial({color:0xffae51}),active=new T.MeshBasicMaterial({color:0xffe26b});
 return {
  group,
  update(feature,selected){
   group.clear();if(!feature)return;
   function marker(p,key,mat){let mesh=new T.Mesh(geometry,key===selected?active:mat);mesh.position.set(p.x,height(p.x,p.z)+.9,p.z);mesh.userData.featurePoint=key;group.add(mesh);}
   feature.points.forEach((p,i)=>marker(p,`p${i}`,normal));
   for(let [i,s] of (feature.segments||[]).entries())if(s.kind==='quadratic')marker(s.control,`c${i}`,control);
  },
  rebase(origin){group.position.set(-origin.x,-origin.y,-origin.z);}
 };
}
