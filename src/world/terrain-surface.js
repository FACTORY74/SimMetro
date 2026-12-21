import {airfieldHeight,airfieldSample,onAirfield,airfieldSurfaceHeight} from './airfield.js';
import {applyQuays} from './quays.js';

// The renderer, collision queries and background tile jobs must grade the same field.
export function configureSurface(landscape,getAirfield,getQuays){
 const naturalHeight=landscape.height,airfieldTerrainHeight=(x,z)=>airfieldHeight(getAirfield(),x,z,naturalHeight(x,z));
 const sample=landscape.sample,field=landscape.field,ground=landscape.groundAt??naturalHeight,walkable=landscape.walkable;
 landscape.height=airfieldTerrainHeight;
 landscape.sample=(x,z)=>airfieldSample(getAirfield(),x,z,sample(x,z));
 landscape.field=(x,z)=>airfieldSample(getAirfield(),x,z,field(x,z));
 landscape.groundAt=(x,z)=>onAirfield(getAirfield(),x,z)?airfieldTerrainHeight(x,z)+airfieldSurfaceHeight:ground(x,z)+airfieldTerrainHeight(x,z)-naturalHeight(x,z);
 landscape.walkable=(x,z)=>onAirfield(getAirfield(),x,z)||walkable(x,z);
 applyQuays(landscape,getQuays);
}
