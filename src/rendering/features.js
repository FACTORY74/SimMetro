import * as T from 'three';
import {material,sharedBox} from '../assets/assets.js';
import {featurePath,pointInFeatureArea,isLinearFeature} from '../world/features.js';
import {barriers} from '../world/obstacles.js';
import {hash} from '../world/world.js';

const hedgeFoliage=new T.IcosahedronGeometry(1,1);
// Shared so that every drive and flower bed is drawn by one batch each.
const groundMaterials={
 tarmac:new T.MeshLambertMaterial({color:0x3f4240,side:T.DoubleSide,depthWrite:false}),
 soil:new T.MeshLambertMaterial({color:0x493423,side:T.DoubleSide})
};

function boxInstances(group,color,boxes){
 if(!boxes.length)return;
 let mesh=new T.InstancedMesh(sharedBox,material(color),boxes.length),dummy=new T.Object3D();
 boxes.forEach((box,i)=>{
  dummy.position.set(box.x,box.y,box.z);dummy.rotation.set(0,box.yaw||0,0);dummy.scale.set(box.w,box.h,box.d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
 });
 mesh.instanceMatrix.needsUpdate=true;group.add(mesh);
}
export function createFeature(feature,height){
 let group=new T.Group(),anchor=feature.points[0],base=height(anchor.x,anchor.z),owned=[],updateDetail;
 const pos=p=>({x:p.x-anchor.x,z:p.z-anchor.z,y:height(p.x,p.z)-base});
 if(feature.kind.endsWith('hedge')){
  const path=featurePath(feature),{height:h,width}=barriers[feature.kind],boxes=[],crowns=[];
  const distant=[],bounds=new T.Box3();
  function plant(point,yaw,length){
   const p=pos(point);
   bounds.expandByPoint({x:point.x,y:p.y+base,z:point.z});
   boxes.push({x:p.x,y:p.y+h*.35,z:p.z,w:width*.7,h:h*.7,d:length+.25,yaw});
   crowns.push({p,yaw,tint:.9+.2*hash(Math.round(point.x*10),Math.round(point.z*10),71)});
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
      y:(first.y+last.y)/2+h*.13,w:width*.92,h:h*.96,d:n*step+.24,yaw});
    }
   }
   if(i===path.length-1)plant(b,yaw,step);
  }
  boxInstances(group,0x36592d,boxes);
  const mesh=new T.InstancedMesh(hedgeFoliage,material(0xffffff),crowns.length),pose=new T.Object3D(),colour=new T.Color();
  for(const [i,{p,yaw,tint}] of crowns.entries()){
   pose.position.set(p.x,p.y+h*.55,p.z);pose.rotation.y=yaw;pose.scale.set(width/2,h*.45,.4);pose.updateMatrix();
   mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,colour.setHex(0x527b3d).multiplyScalar(tint));
  }
  mesh.instanceMatrix.needsUpdate=true;group.add(mesh);
  const far=new T.Group();
  boxInstances(far,0x4b7138,distant);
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
  function triangle(a,b,c,depth){
   if(depth<9&&Math.max(Math.hypot(a.x-b.x,a.z-b.z),Math.hypot(b.x-c.x,b.z-c.z),Math.hypot(c.x-a.x,c.z-a.z))>4){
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
   let xs=points.map(p=>p.x),zs=points.map(p=>p.z),flowers=[[],[],[]],colors=[0xe8b6a7,0xf2d779,0xc4a2d8];
   let spacing=Math.max(1,Math.sqrt((Math.max(...xs)-Math.min(...xs))*(Math.max(...zs)-Math.min(...zs))/600));
   for(let x=Math.min(...xs)+spacing/2;x<Math.max(...xs);x+=spacing)for(let z=Math.min(...zs)+spacing/2;z<Math.max(...zs);z+=spacing)if(pointInFeatureArea(x,z,points)){
    let p=pos({x,z}),color=Math.abs(Math.floor(x*17+z*31))%colors.length;
    flowers[color].push({x:p.x,y:p.y+.31,z:p.z,w:.18,h:.18,d:.18});
   }
   flowers.forEach((boxes,i)=>boxInstances(group,colors[i],boxes));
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
