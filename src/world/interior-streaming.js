export function buildingInteriorState(distance,width,depth,previous,dt,ready=true){
 const edge=distance-Math.hypot(width,depth)/2;
 const target=ready&&(edge<36||previous>0&&edge<44)?1:0;
 const step=dt/.6,visibility=previous<target?Math.min(target,previous+step):Math.max(target,previous-step);
 return {load:edge<44,retain:edge<52||visibility>0,visibility};
}
