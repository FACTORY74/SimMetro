import * as T from 'three';
import {batch} from '../assets/vehicles/vehicle-mesh.js';
import {boundaryDesign} from '../world/boundary-design.js';
import {pointInFeatureArea} from '../world/features.js';
import {wearPixels} from './surface-wear.js';
import {rng} from '../world/world.js';

const surface=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const edges=new Map();
function edgeMaterial(timber){
 if(edges.has(timber))return edges.get(timber);
 const bytes=wearPixels();
 for(let i=0;i<bytes.length;i+=4){
  const value=timber?132+bytes[i+3]*.78:142+bytes[i]*.57+bytes[i+2]*.16;
  bytes[i]=bytes[i+1]=bytes[i+2]=Math.min(255,value);bytes[i+3]=255;
 }
 const map=new T.DataTexture(bytes,256,256);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
 const material=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide});
 edges.set(timber,material);return material;
}
const bud=new T.OctahedronGeometry(1);
const shade=(colour,k)=>new T.Color(colour).multiplyScalar(k);
const tau=2*Math.PI;

// Each instanced clump has a basal rosette and several flowering stems.
function clump(style,leaves,petals,far){
 const b=batch(),lavender=style==='lavender',tulip=style==='tulips';
 const height=lavender?.55:tulip?.43:.34;
 if(far){
  b.part(bud,[0,height*.26,0],[.22,height*.46,.22],leaves);
  b.part(bud,[0,height*.78,0],[.138,.068,.138],petals);
  return b.mesh(surface).geometry;
 }
 for(let j=0;j<16;j++){
  const a=j*2.4,c=Math.cos(a),s=Math.sin(a),r=.19-j*.005,h=height*(.25+.032*j);
  const leaf=(u,v,y)=>[r*c*u-s*v,h*y,r*s*u+c*v];
  const w=lavender?.022:tulip?.046:.038;
  for(const side of [-1,1])b.quad(leaf(0,0,0),leaf(.58,w*side,.65),leaf(1,0,1),leaf(.58,0,.81),shade(leaves,(side===1?.76:.54)+j*.054));
 }
 const count=lavender?8:tulip?3:5;
 for(let i=0;i<count;i++){
  const a=i*2.4,r=.155*Math.sqrt(i/count),x=r*Math.cos(a),z=r*Math.sin(a),h=height*(1-.3*i/count);
  const colour=shade(petals,1.15-.35*i/count);
  b.beam([x*.25,0,z*.25],[x,h,z],.009,leaves);
  if(lavender){
   for(let k=0;k<4;k++)b.part(bud,[x,h-.075+.03*k,z],[.028-k*.003,.033,.028-k*.003],shade(colour,.72+k*.22));
   continue;
  }
  for(let k=0;k<7;k++){
   const angle=tau*k/7+a,c=Math.cos(angle),s=Math.sin(angle);
   const petal=(u,v,y)=>[x+c*u-s*v,h+y,z+s*u+c*v];
   if(tulip){
    b.quad(petal(.01,0,-.015),petal(.046,-.023,.046),petal(.04,0,.095),petal(.046,.023,.046),shade(colour,.82+.07*k));
   }else{
    b.quad(petal(0,0,0),petal(.044,-.021,.008),petal(.072,0,.018),petal(.044,.021,.008),colour);
   }
  }
  if(!tulip)b.part(bud,[x,h+.009,z],[.023,.017,.023],0xffad17);
 }
 return b.mesh(surface).geometry;
}

function edge(points,pos,edging,seed){
 const b=batch(),rand=rng(seed^746),timber=edging==='timber',brick=edging==='brick';
 const pitch=timber?1.1:brick?.24:.35,colour=timber?0x935c33:brick?0xac573b:0xb6a992;
 for(let i=0;i<points.length;i++){
  const a=points[i],end=points[(i+1)%points.length],dx=end.x-a.x,dz=end.z-a.z;
  const steps=Math.ceil(Math.hypot(dx,dz)/pitch),yaw=Math.atan2(dx,dz);
  let p=pos(a);
  for(let j=1;j<=steps;j++){
   const q=pos({x:a.x+dx*j/steps,z:a.z+dz*j/steps});
   const left=y=>[p.x,p.y+y,p.z],right=y=>[q.x,q.y+y,q.z];
   b.quad(left(-.13),right(-.13),right(.16),left(.16),0x493423);
   if(edging!=='none'){
    const length=Math.hypot(q.x-p.x,q.z-p.z),slope=-Math.atan2(q.y-p.y,length);
    b.box((p.x+q.x)/2,(p.y+q.y)/2+.072,(p.z+q.z)/2,timber?.067:.116,.272,
     Math.hypot(length,q.y-p.y)*.978,shade(colour,.76+rand()*.46),new T.Quaternion().setFromEuler(new T.Euler(slope,yaw,0,'YXZ')));
   }
   p=q;
  }
 }
 const mesh=b.mesh(edgeMaterial(timber)),uv=[];
 const xyz=mesh.geometry.attributes.position;
 for(let i=0;i<xyz.count;i++)uv.push(xyz.getX(i)+xyz.getZ(i),xyz.getY(i)+xyz.getZ(i)*.12);
 mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 return mesh;
}

export function buildFlowerBed(group,owned,feature,pos,base,triangles){
 const {finish,objectColour,accentColour,seed}=boundaryDesign(feature);
 const {points,edging='stone'}=feature,rand=rng(seed);
 const border=edge(points,pos,edging,seed);
 group.add(border);owned.push(border.geometry);
 const bounds=new T.Box3();
 for(const point of points)bounds.expandByPoint({x:point.x,z:point.z,y:pos(point).y+base});
 const {min,max}=bounds,w=max.x-min.x,d=max.z-min.z;
 // Limit work for large polygons and use the same positions at both detail levels.
 const spacing=Math.max(.31,Math.sqrt(w*d/720),Math.max(w,d)/720);
 const nx=Math.ceil(w/spacing),nz=Math.ceil(d/spacing),sets=new Map();
 const styles=finish==='mixed'?['daisies','tulips','lavender']:[finish];
 const pose=new T.Object3D();
 function plant(x,z){
  const p=pos({x,z}),style=styles[Math.floor(rand()*styles.length)];
  if(!sets.has(style))sets.set(style,[]);
  pose.position.set(p.x,p.y+.143,p.z);
  pose.rotation.y=rand()*tau;
  pose.scale.setScalar(.77+.49*rand());pose.updateMatrix();
  sets.get(style).push(pose.matrix.clone());
 }
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  const x=min.x+(i+.27+rand()*.46)*w/nx,z=min.z+(j+.27+rand()*.46)*d/nz;
  if(pointInFeatureArea(x,z,points))plant(x,z);
 }
 // Long, narrow diagonal strips can fall completely between grid samples.
 if(!sets.size)for(const indices of triangles){
  const [a,b,c]=indices.map(i=>points[i]);
  const count=Math.min(6,Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.35));
  for(let i=0;i<count;i++){
   const u=(i+.5)/count,v=(1-u)*.5;
   plant(a.x*u+(b.x+c.x)*v,a.z*u+(b.z+c.z)*v);
  }
 }
 const near=new T.Group(),far=new T.Group();
 for(const [style,matrices] of sets){
  const petals=new T.Color(accentColour);
  if(finish==='mixed'&&style!=='tulips')petals.lerp(new T.Color(style==='daisies'?0xfff3bd:0x9a67ed),.84);
  for(const layer of [near,far]){
   const geometry=clump(style,objectColour,petals,layer===far);
   const mesh=new T.InstancedMesh(geometry,surface,matrices.length);
   matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
   if(layer===far)mesh.raycast=()=>{};
   owned.push(geometry);layer.add(mesh);
  }
 }
 group.add(near,far);far.visible=false;
 return (eye,range)=>{
  far.visible=bounds.distanceToPoint(eye)>range*.55+(far.visible?0:7);
  near.visible=!far.visible;
 };
}
