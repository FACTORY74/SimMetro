import {pointInFeatureArea} from '../world/features.js';

function distanceToPatch(building,points){
 if(pointInFeatureArea(building.x,building.z,points))return 0;
 let nearest=Infinity;
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],dx=b.x-a.x,dz=b.z-a.z;
  const length=dx*dx+dz*dz;
  const t=length?Math.max(0,Math.min(1,((building.x-a.x)*dx+(building.z-a.z)*dz)/length)):0;
  nearest=Math.min(nearest,(building.x-a.x-t*dx)**2+(building.z-a.z-t*dz)**2);
 }
 return nearest;
}

export function parkingBuildingChoices(buildings,feature){
 const nearby=buildings.map(building=>({building,distance:distanceToPatch(building,feature.points)}))
  .sort((a,b)=>a.distance-b.distance||(a.building.id<b.building.id?-1:a.building.id>b.building.id?1:0))
  .slice(0,20).map(item=>item.building);
 const outside=feature.buildingId&&!nearby.some(building=>building.id===feature.buildingId)
  ?buildings.find(building=>building.id===feature.buildingId)??null:undefined;
 return {nearby,outside};
}

export function parkingBuildingLabel(building){
 return `${building.name?building.name+' / ':''}${building.kind} / ${building.id} / ${Math.round(building.x)}, ${Math.round(building.z)}`;
}

export function updateParkingBuildingSelector(input,status,buildings,feature){
 const {nearby,outside}=parkingBuildingChoices(buildings,feature);
 input.replaceChildren(new Option('Unassigned (not used by resident journeys)',''));
 if(outside!==undefined){
  const placeholder=new Option('Choose a different building','');
  placeholder.disabled=true;input.add(placeholder,0);input.selectedIndex=0;
 }
 for(const building of nearby)input.add(new Option(parkingBuildingLabel(building),building.id));
 if(outside===undefined)input.value=feature.buildingId??'';
 status.textContent=outside===undefined?'':outside?
  `Current link (outside nearest 20): ${parkingBuildingLabel(outside)}`:`Current link missing: ${feature.buildingId}`;
}
