import {featurePath,isLinearFeature} from './features.js';
import {rectanglesOverlap,vehicleDistance} from './driving.js';

export const stepHeight=.5;
// Mesh bounds can come from float32 vertex buffers.
export const lowObstacle=height=>height<=stepHeight+1e-6;

// Preserve authored colliders (especially doors and posts). Plain props can
// instead use their measured, model-local footprint, including any offset.
export function propColliders(bounds,colliders){
 const {min,max}=bounds;
 if(lowObstacle(max.y-min.y))return [];
 if(colliders?.length)return colliders;
 return [{x:(min.x+max.x)/2,z:(min.z+max.z)/2,w:max.x-min.x,d:max.z-min.z}];
}

export function furnitureCollider(boxes){
 let left=Infinity,right=-Infinity,near=Infinity,far=-Infinity,bottom=Infinity,top=-Infinity;
 for(const [x,y,z,w,h,d] of boxes){
  left=Math.min(left,x-w/2);right=Math.max(right,x+w/2);
  near=Math.min(near,z-d/2);far=Math.max(far,z+d/2);
  bottom=Math.min(bottom,y-h/2);top=Math.max(top,y+h/2);
 }
 if(lowObstacle(top-bottom))return null;
 return {x:(left+right)/2,z:(near+far)/2,w:right-left,d:far-near,bottom,top};
}

export const barriers={
 'low-wall':{width:.36,height:.9,cap:.18},
 'high-wall':{width:.42,height:2,cap:.21},
 'short-hedge':{width:.8,height:.9,cap:.4},
 'tall-hedge':{width:1.05,height:1.8,cap:.4},
 'picket-fence':{width:.09,height:1.05,cap:.085},
 'tall-fence':{width:.16,height:1.8,cap:.085}
};

function segments(feature){
 const {width:w,height,cap}=barriers[feature.kind],path=featurePath(feature);
 return path.slice(1).map((b,i)=>{
  const a=path[i],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
  return {x:a.x+dx/2,z:a.z+dz/2,yaw:Math.atan2(dx,dz),w,d:length+2*cap,height,
   a,dx,dz,length2:length*length};
 });
}

// Query the world records, independent of render distance and foliage LOD.
// Editing mutates features in place, so invalidate the sampled path on put.
export function withBarriers(cells){
 let cache=new WeakMap();
 function contact(p,feet,ground,support){
   let floor=-Infinity;
   const range=p.w?Math.hypot(p.w,p.d)/2:.29;
   for(const f of cells.query(p,range+.7).values()){
    if(!isLinearFeature(f.kind))continue;
    if(!cache.has(f))cache.set(f,segments(f));
    for(const b of cache.get(f)){
     const hit=p.w?rectanglesOverlap(p,b):vehicleDistance(p,b,b)<range;
     if(!hit)continue;
     // Sample the slope at the contact, not at the first post.
     const t=Math.max(0,Math.min(1,((p.x-b.a.x)*b.dx+(p.z-b.a.z)*b.dz)/(b.length2||1)));
     const base=ground(b.a.x+b.dx*t,b.a.z+b.dz*t);
     const top=base+b.height;
     if(support){
      if(feet>=top)floor=Math.max(floor,top);
     }else if(feet<top&&feet+1.65>base)return true;
    }
   }
   return support?floor:false;
 }
 return {...cells,
  reset(features){cache=new WeakMap();cells.reset(features);},
  put(feature){cache.delete(feature);cells.put(feature);},
  blocked:(p,feet,ground)=>contact(p,feet,ground,false),
  support:(p,feet,ground)=>contact(p,feet,ground,true)
 };
}

export function trunkBlocked(p,feet,tree,base,trunk){
 if(feet>=base+trunk.height||feet+1.65<=base+trunk.bottom)return false;
 if(p.w)return vehicleDistance(tree,p,p)<trunk.radius;
 return (tree.x-p.x)**2+(tree.z-p.z)**2<(trunk.radius+.29)**2;
}
