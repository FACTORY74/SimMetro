export const defaultLightTruckColour='#e7e8e5';
export const lightTruckFootprint=Object.freeze({w:2.56,d:6.32});

export function validLightTruckOptions(record){
 return record.lightTruckColour===undefined||
  record.kind==='light-truck'&&typeof record.lightTruckColour==='string'&&
   record.lightTruckColour.length===7&&/^#[0-9a-f]{6}$/i.test(record.lightTruckColour);
}
