import {CHUNK,chunkKey} from './world.js';
import {validObjectRecords} from './objects.js';
import {validFeatures} from './features.js';

const keyPattern=/^(-?\d+),(-?\d+)$/;

export function validObjectChunkKey(key){
 return typeof key==='string'&&keyPattern.test(key)&&key.split(',').every(value=>Number.isSafeInteger(Number(value))&&String(Number(value))===value);
}

export function objectChunkKey(item){
 const point=item.points?.[0]??item;
 return chunkKey(point.x,point.z);
}

export function objectChunkFilename(key,revision){
 if(!validObjectChunkKey(key))throw Error('Invalid object chunk key.');
 if(revision!==undefined&&!/^[a-f0-9]{64}$/.test(revision))throw Error('Invalid object chunk revision.');
 return key.replace(',','_')+(revision?'.'+revision:'')+'.json';
}

export function validObjectChunk(key,chunk){
 return validObjectChunkKey(key)&&chunk&&validObjectRecords(chunk.records,10000)&&validFeatures(chunk.features,4096)&&
  chunk.records.every(record=>objectChunkKey(record)===key)&&chunk.features.every(feature=>objectChunkKey(feature)===key);
}

export function splitObjectChunks(world){
 const chunks=new Map(),featureBounds={};
 function put(name,item){
  const key=objectChunkKey(item),chunk=chunks.get(key)??{records:[],features:[]};
  chunk[name].push(item);chunks.set(key,chunk);
 }
 for(const record of world.records??[])put('records',record);
 // A hall and its contents can straddle a chunk boundary. Stream the
 // support's chunk whenever any descendant enters the visible area.
 const supported=(world.records??[]).filter(r=>r.supportId!==undefined);
 if(supported.length){
  const byId=new Map(world.records.map(r=>[r.id,r]));
  for(const item of supported){
   const seen=new Set([item.id]),home=objectChunkKey(item);
   let parent=byId.get(item.supportId);
   while(parent&&!seen.has(parent.id)){
    seen.add(parent.id);
    const key=objectChunkKey(parent);
    if(key!==home){
     const b=featureBounds[key]??={minX:item.x,maxX:item.x,minZ:item.z,maxZ:item.z};
     b.minX=Math.min(b.minX,item.x);b.maxX=Math.max(b.maxX,item.x);
     b.minZ=Math.min(b.minZ,item.z);b.maxZ=Math.max(b.maxZ,item.z);
    }
    parent=byId.get(parent.supportId);
   }
  }
 }
 for(const feature of world.features??[]){
  put('features',feature);
  const key=objectChunkKey(feature),points=[...feature.points,...(feature.segments??[]).filter(segment=>segment.kind==='quadratic').map(segment=>segment.control)];
  const bounds={minX:Math.min(...points.map(point=>point.x)),maxX:Math.max(...points.map(point=>point.x)),minZ:Math.min(...points.map(point=>point.z)),maxZ:Math.max(...points.map(point=>point.z))};
  const previous=featureBounds[key];
  featureBounds[key]=previous?{
   minX:Math.min(previous.minX,bounds.minX),maxX:Math.max(previous.maxX,bounds.maxX),
   minZ:Math.min(previous.minZ,bounds.minZ),maxZ:Math.max(previous.maxZ,bounds.maxZ)
  }:bounds;
 }
 const objectChunks=[...chunks.keys()].sort();
 const manifest={...world,objectChunks,objectChunkFiles:Object.fromEntries(objectChunks.map(key=>[key,objectChunkFilename(key)])),objectChunkBounds:featureBounds};
 delete manifest.records;
 delete manifest.features;
 return {manifest,chunks};
}

export function mergeObjectChunks(manifest,chunks){
 const records=[],features=[];
 for(const key of manifest.objectChunks??[]){
  const chunk=chunks.get(key);
  if(!chunk)throw Error(`Missing object chunk ${key}.`);
  records.push(...chunk.records);
  features.push(...chunk.features);
 }
 const {objectChunks,objectChunkBounds,objectChunkFiles,...world}=manifest;
 return {...world,records,features};
}

export function objectChunksNear(manifest,point,radius){
 const minX=Math.floor((point.x-radius)/CHUNK),maxX=Math.floor((point.x+radius)/CHUNK);
 const minZ=Math.floor((point.z-radius)/CHUNK),maxZ=Math.floor((point.z+radius)/CHUNK);
 return (manifest.objectChunks??[]).filter(key=>{
  const [x,z]=key.split(',').map(Number);
  const bounds=manifest.objectChunkBounds?.[key];
  return x>=minX&&x<=maxX&&z>=minZ&&z<=maxZ||
   bounds&&bounds.maxX>=point.x-radius&&bounds.minX<=point.x+radius&&bounds.maxZ>=point.z-radius&&bounds.minZ<=point.z+radius;
 });
}

// A chunk can arrive before the building or stack supporting its contents.
// Publish only chains reachable from a loaded root. Keep the raw chunks
// intact so missing descendants appear automatically on the next refresh.
function supportedRecords(active){
 const records=[],ready=new Set(),children=new Map();
 for(const chunk of active.values())for(const record of chunk.records){
  records.push(record);
  if(record.supportId===undefined)ready.add(record.id);
  else{
   if(!children.has(record.supportId))children.set(record.supportId,[]);
   children.get(record.supportId).push(record.id);
  }
 }
 // Set iteration includes newly added IDs, even for deeply nested stacks.
 for(const id of ready){
  const items=children.get(id);
  if(items)for(const child of items)ready.add(child);
 }
 return records.filter(record=>ready.has(record.id));
}

export function createObjectChunkStream(manifest,loadChunks,{onLoad=()=>{},onUnload=()=>{},onChange=()=>{}}={}){
 const available=new Set(manifest.objectChunks??[]),active=new Map();
 const order=new Map([...available].map((key,index)=>[key,index]));
 const extended=[...available].filter(key=>manifest.objectChunkBounds?.[key]);
 let wanted=new Set(),pending=null;
 function nearby(point,radius){
  const minX=Math.floor((point.x-radius)/CHUNK),maxX=Math.floor((point.x+radius)/CHUNK);
  const minZ=Math.floor((point.z-radius)/CHUNK),maxZ=Math.floor((point.z+radius)/CHUNK);
  if((maxX-minX+1)*(maxZ-minZ+1)>available.size*2)return objectChunksNear(manifest,point,radius);
  const found=new Set();
  for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){
   const key=x+','+z;
   if(available.has(key))found.add(key);
  }
  for(const key of extended){
   const b=manifest.objectChunkBounds[key];
   if(b.maxX>=point.x-radius&&b.minX<=point.x+radius&&b.maxZ>=point.z-radius&&b.minZ<=point.z+radius)found.add(key);
  }
  return [...found].sort((a,b)=>order.get(a)-order.get(b));
 }
 function update(point,radius,pinned=[]){
  const next=new Set(nearby(point,radius));
  for(const key of pinned)if(available.has(key))next.add(key);
  if(next.size===wanted.size&&[...next].every(key=>wanted.has(key))){
   if(pending)return pending;
   if([...next].every(key=>active.has(key)))return Promise.resolve();
  }
  wanted=next;
  let unloaded=false;
  for(const [key,chunk] of active)if(!wanted.has(key)){
   active.delete(key);onUnload(key,chunk);
   unloaded=true;
  }
  if(unloaded)onChange();
  const missing=[...wanted].filter(key=>!active.has(key));
  if(!missing.length){pending=null;return Promise.resolve();}
  const request=Promise.resolve().then(()=>loadChunks(missing)).then(chunks=>{
   const loaded=[];
   for(const key of missing){
    if(!wanted.has(key))continue;
    const chunk=chunks.get(key);
    if(!chunk)throw Error(`Missing requested object chunk ${key}.`);
    loaded.push([key,chunk]);
   }
   for(const [key,chunk] of loaded){active.set(key,chunk);onLoad(key,chunk);}
   if(loaded.length)onChange();
  }).finally(()=>{if(pending===request)pending=null;});
  pending=request;
  return request;
 }
 return {
  update,
  active,
  get pending(){return wanted.size-active.size;},
  get records(){return supportedRecords(active);},
  get features(){return [...active.values()].flatMap(chunk=>chunk.features);}
 };
}
