import * as T from 'three';
import {isIndustrial} from '../../world/industrial.js';
import {isInteriorItem,isHouseplant} from '../../world/interior-items.js';
import {rng} from '../../world/world.js';

// Models with a bespoke design keep their existing palettes. Give previously
// fixed props a repeatable stain or powder coat without changing support sizes.
function fixedPalette(kind){
 return isIndustrial(kind)&&!['barrel','skip','iso-container'].includes(kind)||
  isInteriorItem(kind)&&!isHouseplant(kind)&&!['interior-rug','interior-sofa'].includes(kind)||
  ['football','forklift','harbour12','golf-flag','golf-bag','golf-rake','golf-pin','golf-hole','golf-ball','golf-washer'].includes(kind);
}

// Imported meshes, baked vertex colours and instanced furniture all store
// finishes differently. Rank by covered area for boxes and by vertex use for
// baked parts. Only copy resources that actually receive an override.
export function applyObjectPalette(group,kind,seed,options,paint){
 const auto=fixedPalette(kind);
 if(!auto&&!options.objectColour&&!options.accentColour)return;
 const colours=new Map(),parts=[],owned=new Set(),tmp=new T.Color(),m=new T.Matrix4();
 function add(key,weight){colours.set(key,(colours.get(key)??0)+weight);}
 group.traverse(o=>{
  for(const asset of o.userData.owned??[])owned.add(asset);
  if(!o.isMesh||o.userData.noShadow&&o.material.transparent)return;
  const attr=o.instanceColor??o.geometry.attributes.color;
  if(attr){
   const ids=new Uint32Array(attr.count);
   for(let i=0;i<attr.count;i++){
    const id=tmp.fromBufferAttribute(attr,i).getHex();
    ids[i]=id;
    let weight=1;
    if(o.instanceColor){
     o.getMatrixAt(i,m);
     const e=m.elements,x=Math.hypot(e[0],e[1],e[2]),y=Math.hypot(e[4],e[5],e[6]),z=Math.hypot(e[8],e[9],e[10]);
     weight=2*(x*y+y*z+x*z);
    }
    add(id,weight);
   }
   parts.push({o,ids});
  }else if(o.material.color&&!o.material.transparent){
   const id=o.material.color.getHex(),{x,y,z}=o.scale;
   add(id,Math.abs(x*y)+Math.abs(x*z)+Math.abs(y*z));
   parts.push({o,id});
  }
 });
 const ranked=[...colours.keys()].sort((a,b)=>colours.get(b)-colours.get(a));
 if(colours.has(paint)){
  ranked.splice(ranked.indexOf(paint),1);
  ranked.unshift(paint);
 }
 const overrides=new Map(),rand=rng(seed^0x132735);
 for(const [i,key] of ['objectColour','accentColour'].entries()){
  const original=ranked[i];
  if(original===undefined)continue;
  const variation=.8+rand()*.37;
  if(options[key])overrides.set(original,new T.Color(options[key]));
  else if(auto)overrides.set(original,new T.Color(original).multiplyScalar(variation));
 }
 const materials=new Map();
 for(const {o,ids,id} of parts){
  if(ids){
   if(!ids.some(k=>overrides.has(k)))continue;
   if(!o.instanceColor&&!owned.has(o.geometry)){
    o.geometry=o.geometry.clone();
    (o.userData.owned??=[]).push(o.geometry);
   }
   const attr=o.instanceColor??o.geometry.attributes.color;
   ids.forEach((k,i)=>{
    const c=overrides.get(k);
    if(c)attr.setXYZ(i,c.r,c.g,c.b);
   });
   attr.needsUpdate=true;
  }else if(overrides.has(id)){
   if(!owned.has(o.material)){
    if(!materials.has(o.material)){
     const copy=o.material.clone();
     materials.set(o.material,copy);
     (group.userData.owned??=[]).push(copy);
    }
    o.material=materials.get(o.material);
   }
   o.material.color.copy(overrides.get(id));
  }
 }
}
