export function buildingInteriorState(distance,width,depth,previous,dt,ready=true,aboveRoof=0){
 const horizontal=Math.max(0,distance-Math.hypot(width,depth)/2);
 // A roof hides most of the room from overhead. In flight use a shorter
 // vertical range: directly above the roof, preload at 11 m and reveal at 9 m.
 const edge=aboveRoof>0?Math.hypot(horizontal,aboveRoof*4):horizontal;
 const target=ready&&(edge<36||previous>0&&edge<44)?1:0;
 const step=dt/.6,visibility=previous<target?Math.min(target,previous+step):Math.max(target,previous-step);
 return {load:edge<44,retain:edge<52||visibility>0,visibility};
}

// Resolve the entire support chain before creating any meshes. Records can
// arrive in any chunk order, and moving a pallet changes its whole stack's
// owner without rewriting the children. Outdoor stacks have no interior.
export function interiorOwners(nearby){
 const owners=new Map();
 for(const r of nearby.values()){
  if(r.supportId===undefined||owners.has(r.id))continue;
  let base=r;
  const path=[];
  while(base.supportId!==undefined&&!owners.has(base.id)){
   owners.set(base.id,undefined);
   path.push(base.id);
   if(base.floorLevel!==undefined)break;
   if(!nearby.has(base.supportId))throw Error('Missing object support: '+base.supportId);
   base=nearby.get(base.supportId);
  }
  const owner=base.floorLevel!==undefined?base.supportId:owners.get(base.id);
  for(const id of path)owners.set(id,owner);
 }
 return owners;
}
