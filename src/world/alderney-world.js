import {nodes,ways,snapshot} from './alderney-osm.js';
import {inRoadBounds,validRoadVectors} from './road-vectors.js';
import {validWorldContents} from './world-validation.js';
import {chunkKey} from './world.js';

export const origin={lat:49.71410654134827,lon:-2.1937513000557067};
export const islandRoadLimit=4096;
export function coordinates(x,z){return {lat:origin.lat-z/111220,lon:origin.lon+x/72100};}
export function project(lat,lon){return {x:(lon-origin.lon)*72100,z:(origin.lat-lat)*111220};}

// Coordinates are authoritative. Rebuild tile keys at the file boundary so a
// move, including a drive, cannot leave a stale owner in the saved map.
export function tileWorld({plots,points,ways,records,features,...rest}){
 if(Array.isArray(plots)&&plots.length){
  const roadIds=new Set(ways.flatMap(w=>[...w.nodes,...w.segments.map(s=>s.control)]));
  points={...points};
  for(const boundary of plots)if(Array.isArray(boundary?.nodes)){
   for(const id of boundary.nodes)if(typeof id==='string'&&!roadIds.has(id))delete points[id];
  }
 }
 function attach({plotId,...item},anchor){
  return {...item,tileKey:chunkKey(anchor.x,anchor.z)};
 }
 return {...rest,points,ways,records:records.map(r=>attach(r,r)),features:(features??[]).map(f=>attach(f,f.points[0]))};
}

export function islandFile(world){
 const {points,ways,records,features,airfield,quays=[],terrainEdits=[],landUseEdits=[],removedTrees=[]}=tileWorld({records:[],...world});
 return {version:3,landscape:'alderney',osmSnapshot:snapshot,
  attribution:'© OpenStreetMap contributors – https://www.openstreetmap.org/copyright – ODbL 1.0 https://opendatacommons.org/licenses/odbl/1-0/',
  roadSimplification:1,points,ways,records,features,...(airfield?{airfield}:{}),...(quays.length?{quays}:{}),...(landUseEdits.length?{landUseEdits}:{}),...(terrainEdits.length?{terrainEdits}:{}),...(removedTrees.length?{removedTrees}:{})};
}

// Each OSM reference becomes a native shared point ID. Keep even short
// geometry segments editable, without creating junctions at overpasses.
export function initialIslandWorld(){
 const points={};
 for(const [id,lat,lon] of nodes)points[id]={id:String(id),...project(lat,lon)};
 return islandFile({points,ways:ways.map(([id,tags,refs])=>({
  id:String(id),osm:{id,tags:{...tags}},roadType:'mapped',nodes:refs.map(String),
  segments:refs.slice(1).map(()=>({kind:'line'}))
 }))});
}

export function validIslandWorld(world){
 if(world?.version!==3||world.landscape!=='alderney'||world.osmSnapshot!==snapshot||
    !world.points||typeof world.points!=='object'||Array.isArray(world.points)||
    !validWorldContents(world,islandRoadLimit)||
    !Array.isArray(world.ways)||world.roadSimplification!==1)return false;
 const entries=Object.entries(world.points);
 if(entries.length>50000||entries.some(([id,p])=>!id||p?.id!==id||!inRoadBounds({roadLimit:islandRoadLimit},p.x,p.z)))return false;
 let total=0;
 for(const w of world.ways){
  if(!w?.id||!Array.isArray(w.segments)||(total+=w.segments.length)>50000)return false;
  if(w.osm!==undefined){
   if(!Number.isSafeInteger(w.osm?.id)||typeof w.osm.tags?.highway!=='string'||
      Object.values(w.osm.tags).some(value=>typeof value!=='string'))return false;
  }
 }
 return validRoadVectors(world.points,world.ways);
}
