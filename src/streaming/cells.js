import {CHUNK} from '../world/world.js';

const cell=v=>Math.floor(v/CHUNK);
function visit(bounds,fn){
 for(let x=cell(bounds.minX);x<=cell(bounds.maxX);x++)
  for(let z=cell(bounds.minZ);z<=cell(bounds.maxZ);z++)fn(x+','+z);
}

export function featureBounds(feature){
 const points=[...feature.points];
 for(const segment of feature.segments??[])if(segment.kind==='quadratic')points.push(segment.control);
 const xs=points.map(p=>p.x),zs=points.map(p=>p.z);
 return {minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
}

// Keep the sparse landmark list current even when the editor has loaded
// the entire world and distant chunk prefetch is switched off.
export function createObjectCells(records){
 const cells=createCells(records),turbines=new Map();
 function track(record){
  if(record.kind==='wind-turbine')turbines.set(record.id,record);
  else turbines.delete(record.id);
 }
 records.forEach(track);
 return {...cells,turbines,
  put(record){cells.put(record);track(record);},
  remove(id){cells.remove(id);turbines.delete(id);},
  reset(next){cells.reset(next);turbines.clear();next.forEach(track);}
 };
}

// Snapshot bounds so that moving an editable record in place cannot leave
// references in its previous cells. Queries return each ID at most once.
export function createCells(items,bounds=r=>({minX:r.x,maxX:r.x,minZ:r.z,maxZ:r.z})){
 const buckets=new Map(),entries=new Map();
 function remove(id){
  const entry=entries.get(id);
  if(!entry)return;
  visit(entry.box,key=>{
   const bucket=buckets.get(key);
   bucket.delete(entry);
   if(!bucket.size)buckets.delete(key);
  });
  entries.delete(id);
 }
 function put(item){
  const box={...bounds(item)},old=entries.get(item.id);
  if(old&&old.item===item&&cell(old.box.minX)===cell(box.minX)&&cell(old.box.maxX)===cell(box.maxX)
    &&cell(old.box.minZ)===cell(box.minZ)&&cell(old.box.maxZ)===cell(box.maxZ)){
   old.box=box;return;
  }
  remove(item.id);
  const entry={item,box};
  entries.set(item.id,entry);
  visit(box,key=>{
   if(!buckets.has(key))buckets.set(key,new Set());
   buckets.get(key).add(entry);
  });
 }
 function query({x,z},range,pin){
  const result=new Map();
  visit({minX:x-range,maxX:x+range,minZ:z-range,maxZ:z+range},key=>{
   const bucket=buckets.get(key);
   if(bucket)for(const {item,box:b} of bucket){
    if(b.maxX>=x-range&&b.minX<=x+range&&b.maxZ>=z-range&&b.minZ<=z+range)result.set(item.id,item);
   }
  });
  if(entries.has(pin))result.set(pin,entries.get(pin).item);
  return result;
 }
 function reset(next){
  buckets.clear();entries.clear();
  for(const item of next)put(item);
 }
 reset(items);
 return {put,remove,reset,query,get:id=>entries.get(id)?.item};
}
