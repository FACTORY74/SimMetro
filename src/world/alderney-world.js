import {nodes,ways,snapshot} from './alderney-osm.js';
import {inRoadBounds,validRoadVectors} from './road-vectors.js';
import {validWorldContents} from './world-validation.js';
import {chunkKey} from './world.js';
import {objectChunkFilename,validObjectChunkKey} from './object-chunks.js';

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

// Only round the copies written to object chunks. The editor, road network
// and local furniture geometry keep their original precision. Recalculate
// ownership afterwards: a point at 63.9999 m now belongs to the next tile.
export function worldForChunkSave(world){
 const round=n=>Number(n.toFixed(3))+0; // Normalise negative zero.
 function point(p){
  const saved={...p,x:round(p.x),z:round(p.z)};
  if(Number.isFinite(p.y))saved.y=round(p.y);
  return saved;
 }
 const records=world.records.map(r=>({...point(r),yaw:round(r.yaw)}));
 const features=(world.features??[]).map(f=>{
  const saved={...f,points:f.points.map(point)};
  if(Array.isArray(f.segments))saved.segments=f.segments.map(s=>s.kind==='quadratic'?{...s,control:point(s.control)}:s);
  return saved;
 });
 return tileWorld({...world,records,features});
}

export function islandFile(world){
 const {points,ways,records,features,airfield,quays=[],terrainEdits=[],landUseEdits=[],removedTrees=[]}=tileWorld({records:[],...world});
 return {version:3,landscape:'alderney',osmSnapshot:snapshot,
  attribution:'© OpenStreetMap contributors – https://www.openstreetmap.org/copyright – ODbL 1.0 https://opendatacommons.org/licenses/odbl/1-0/',
  roadSimplification:1,points,ways,records,features,...(Array.isArray(world.objectChunks)?{objectChunks:world.objectChunks}:{}),...(world.objectChunkFiles?{objectChunkFiles:world.objectChunkFiles}:{}),...(world.objectChunkBounds?{objectChunkBounds:world.objectChunkBounds}:{}),...(airfield?{airfield}:{}),...(quays.length?{quays}:{}),...(landUseEdits.length?{landUseEdits}:{}),...(terrainEdits.length?{terrainEdits}:{}),...(removedTrees.length?{removedTrees}:{})};
}

function validObjectChunkList(keys){
 return Array.isArray(keys)&&keys.length<=100000&&new Set(keys).size===keys.length&&
  keys.every(key=>validObjectChunkKey(key)&&key.split(',').map(Number).every(value=>Math.abs(value)<=64));
}

function validObjectChunkBounds(bounds,keys){
 if(bounds===undefined)return true;
 if(!bounds||typeof bounds!=='object'||Array.isArray(bounds))return false;
 const available=new Set(keys);
 return Object.entries(bounds).every(([key,box])=>available.has(key)&&
  [box?.minX,box?.maxX,box?.minZ,box?.maxZ].every(Number.isFinite)&&
  box.minX<=box.maxX&&box.minZ<=box.maxZ&&
  Math.abs(box.minX)<=4096&&Math.abs(box.maxX)<=4096&&Math.abs(box.minZ)<=4096&&Math.abs(box.maxZ)<=4096);
}

function validObjectChunkFiles(files,keys){
 if(files===undefined)return true;
 if(!files||typeof files!=='object'||Array.isArray(files))return false;
 const available=new Set(keys),entries=Object.entries(files);
 return entries.length===keys.length&&entries.every(([key,file])=>{
  if(!available.has(key)||typeof file!=='string')return false;
  if(file===objectChunkFilename(key))return true;
  const prefix=objectChunkFilename(key).slice(0,-5);
  return new RegExp('^'+prefix+'\\.[a-f0-9]{64}\\.json$').test(file);
 });
}

export function validIslandManifest(manifest){
 return validObjectChunkList(manifest?.objectChunks)&&validObjectChunkBounds(manifest.objectChunkBounds,manifest.objectChunks)&&
  validObjectChunkFiles(manifest.objectChunkFiles,manifest.objectChunks)&&
  validIslandWorld({...manifest,records:[],features:[]});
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
    world.objectChunks!==undefined&&!validObjectChunkList(world.objectChunks)||
    !validObjectChunkFiles(world.objectChunkFiles,world.objectChunks??[])||
    !validObjectChunkBounds(world.objectChunkBounds,world.objectChunks??[])||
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
