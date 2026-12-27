export const defaultLightTruckColour='#e7e8e5';
const bodies=['box','van','flatbed'];

export function lightTruckBody(seed){
 const index=Math.trunc(seed)%bodies.length;
 return bodies[(index+bodies.length)%bodies.length];
}

export function validLightTruckOptions(record){
 return record.lightTruckColour===undefined||
  record.kind==='light-truck'&&typeof record.lightTruckColour==='string'&&
   record.lightTruckColour.length===7&&/^#[0-9a-f]{6}$/i.test(record.lightTruckColour);
}
