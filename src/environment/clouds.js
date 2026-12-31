import {profile} from '../rendering/quality.js';
import * as T from 'three';
import {rng} from '../world/world.js';
import {cloudCoverage,cloudPosition,createCloudField,moveCloudField,cloudExtent,cloudDetail} from './cloud-field.js';

export function createClouds(scene){
 const field=createCloudField(),geometry=new T.IcosahedronGeometry(1,profile.ao?1:0);
 const positions=geometry.attributes.position,colours=[],a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
 for(let i=0;i<positions.count;i+=3){
  a.fromBufferAttribute(positions,i);b.fromBufferAttribute(positions,i+1);c.fromBufferAttribute(positions,i+2);
  const normal=b.sub(a).cross(c.sub(a)).normalize();
  const shade=.74+.32*Math.max(0,normal.y)-.13*Math.max(0,-normal.y)+.08*Math.max(0,normal.x);
  for(let j=0;j<3;j++)colours.push(shade*.96,shade*.98,shade);
 }
 geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
 const dummy=new T.Object3D(),frustum=new T.Frustum(),view=new T.Matrix4(),bounds=new T.Sphere();
 const layers=field.map((layer,index)=>{
  const count=index===0?9:5;
  for(const cloud of layer.clouds){
   const random=rng(cloud.seed);
   cloud.lobes=[];
   for(let i=0;i<count;i++){
    const middle=i===0;
    cloud.lobes.push({x:middle?0:(random()-.5)*(index===0?90:125),
     y:middle?0:(random()-.5)*(index===0?18:4),
     z:middle?0:(random()-.5)*55,
     sx:(index===0?31:48)*(middle?1.2:.7+random()*.5)*cloud.size,
     sy:(index===0?17:4)*(middle?1.2:.7+random()*.5)*cloud.size,
     sz:(index===0?27:30)*(middle?1.2:.7+random()*.5)*cloud.size,
     yaw:random()*Math.PI*2});
   }
  }
  const material=new T.MeshBasicMaterial({color:0xffffff,vertexColors:true,fog:false});
  const mesh=new T.InstancedMesh(geometry,material,layer.count*count);
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
  return {layer,material,mesh,index};
 });
 return (dt,eye,origin,state,daylight,glow,warmColour,camera)=>{
  moveCloudField(field,state,dt);
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(const {layer,material,mesh,index} of layers){
   const shade=(index===0?1-state.cloud*.45:1-state.cloud*.12)*(.12+daylight*.88);
   material.color.setRGB(shade,shade,shade+(1-shade)*.04).lerp(warmColour,glow*(index===0?.35:.2));
   const buildup=index===0?1+state.cloud*.7:1;
   let used=0;
   for(const cloud of layer.clouds){
    const coverage=index===0?cloudCoverage(cloud,state.cloud):1;
    if(!coverage)continue;
    const p=cloudPosition(layer,cloud,eye,origin);
    bounds.center.set(p.x,p.y,p.z);
    bounds.radius=(index===0?105:145)*buildup;
    if(!frustum.intersectsSphere(bounds))continue;
    const distance=Math.hypot(p.x-camera.position.x,p.z-camera.position.z);
    const extent=cloudExtent(layer,distance);
    if(!extent)continue;
    const detail=cloudDetail(layer,Math.hypot(distance,p.y-camera.position.y));
    // Fold the smaller lobes into a wider core, then stop submitting them.
    for(let i=0;i<cloud.lobes.length;i++){
     // Stagger the transition so only part of a cluster remains at mid-range.
     const t=i?Math.min(1,detail*2-(i-1)/(cloud.lobes.length-2)):1;
     if(t<=0)break;
     const lobe=cloud.lobes[i],offset=t*t*(3-2*t)*extent;
     const scale=coverage*offset;
     const width=scale*buildup*(i?1:1+.6*(1-detail));
     dummy.position.set(p.x+lobe.x*buildup*offset,p.y+lobe.y*offset,p.z+lobe.z*buildup*offset);
     dummy.rotation.set(0,lobe.yaw,0);
     dummy.scale.set(lobe.sx*width,lobe.sy*scale,lobe.sz*width);
     dummy.updateMatrix();mesh.setMatrixAt(used++,dummy.matrix);
    }
   }
   mesh.count=used;
   mesh.instanceMatrix.clearUpdateRanges();
   if(used){
    mesh.instanceMatrix.addUpdateRange(0,used*16);
    mesh.instanceMatrix.needsUpdate=true;
   }
  }
  return field[0];
 };
}
