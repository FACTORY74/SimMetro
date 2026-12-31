import {treeTypes} from '../../world/tree-types.js';
import {profile} from '../../rendering/quality.js';
import {foliage} from '../../rendering/climate.js';
import {tinted} from '../../rendering/tinted.js';
import * as T from 'three';
import {treeMesh} from '../../world/tree-mesh.js';
import {treeForm,treeTrunk} from '../../world/trees.js';
import {treeSwayAngle} from '../../world/object-effects.js';

const geometries=new Map(),tints=new Map();
export const leavesAndBark=tinted(new T.MeshLambertNodeMaterial());
// Trees share a few shades so that the renderer can batch them.
function shade(tint){
 const step=Math.round(tint*25);
 if(!tints.has(step)){
  const paint=leavesAndBark.clone();
  paint.color.setScalar(step/25);
  tints.set(step,paint);
 }
 return tints.get(step);
}
export function treeGeometry(form,simple=false){
 const key=form.species+':'+form.variant+(simple?':simple':'');
 if(!geometries.has(key)){
  const data=treeMesh(form.species,form.variant,simple);
  const geo=new T.BufferGeometry(),colors=[],c=new T.Color();
  const leaves=treeTypes[form.species].leaves;
  // Add uneven sprays only on near crowns. Keep the same instanced draw.
  if(!simple&&profile.ao){
   const count=data.colors.length;
   for(let i=0;i<count;i+=3){
    if(!leaves.includes(data.colors[i]))continue;
    const j=i*9,p=data.positions;
    const x=p[j],y=p[j+1],z=p[j+2],s=.13+.08*Math.sin(i);
    const dx=s*Math.sin(i*1.38),dz=s*Math.cos(i*1.38);
    p.push(x-dx,y,z-dz,x+dz,y+s*1.7,z-dx,x+dx,y+.05,z+dz);
    data.colors.push(leaves[1+(i%2)]);
   }
  }
  for(const hex of data.colors){
   c.setHex(hex);
   if(leaves.includes(hex))c.multiply(foliage);
   for(let i=0;i<3;i++)colors.push(c.r,c.g,c.b);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  geometries.set(key,geo);
 }
 return geometries.get(key);
}

export function tree(seed,species,style){
 const natural=style==='landscape',form=treeForm(seed,species,!natural),group=new T.Group();
 group.userData.trunk=treeTrunk(form);
 const paint=natural?shade(form.tint):leavesAndBark;
 const mesh=new T.Mesh(treeGeometry(form),paint);
 mesh.scale.set(form.width,form.height,form.width);
 mesh.rotation.y=natural?0:form.yaw;
 const rest=mesh.quaternion.clone(),tilt=new T.Quaternion(),axis=new T.Vector3();
 let active=false;
 group.userData.updateTreeWind=(wind,seconds,weight,yaw)=>{
  const speed=Math.hypot(wind.windX,wind.windZ);
  if(!weight||!speed){
   if(active){mesh.quaternion.copy(rest);active=false;}
   return;
  }
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const x=(c*wind.windX-s*wind.windZ)/speed,z=(s*wind.windX+c*wind.windZ)/speed;
  tilt.setFromAxisAngle(axis.set(z,0,-x),treeSwayAngle(speed,seconds,seed)*weight);
  mesh.quaternion.copy(tilt).multiply(rest);active=true;
 };
 group.add(mesh);
 return group;
}
