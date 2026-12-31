import {treesForTile} from '../world/trees.js';

export const VEGETATION_CELL=64,VEGETATION_RANGE=900;
const size=VEGETATION_CELL,batchSize=8,settleMs=300;

// The scattered trees of one fixed cell, standing on the ground. Nothing here
// depends on how finely the terrain happens to be drawn.
export function treeCell(key,landscape,roads,height){
 const [i,j]=key.split(',').map(Number);
 const trees=treesForTile({x:i*size,z:j*size,size},roads,landscape);
 for(const tree of trees)tree.y=height(tree.x,tree.z);
 return trees;
}

export function cellsWithin({x,z},range){
 const found=[];
 for(let i=Math.floor((x-range)/size);i<=Math.floor((x+range)/size);i++)
  for(let j=Math.floor((z-range)/size);j<=Math.floor((z+range)/size);j++){
   const distance=Math.hypot((i+.5)*size-x,(j+.5)*size-z);
   if(distance<range)found.push({key:`${i},${j}`,distance});
  }
 return found.sort((a,b)=>a.distance-b.distance).map(cell=>cell.key);
}

// Keeps the cells around the viewer generated, nearest first. A worker does the
// generation; without one, step() does a cell at a time within the frame budget.
export function createVegetationStream({state,local,spawn,onCell,onRemove,range=VEGETATION_RANGE,now=()=>performance.now()}){
 const loaded=new Map(),ready=new Map();
 let wanted=[],wantedSet=new Set(),centre=null,version=0,worker=null,busy=false,cursor=0,seen=null,changedAt=null,sent=null;
 const missing=()=>{
  // Cells before the cursor are all current.
  while(cursor<wanted.length&&loaded.get(wanted[cursor])===version)cursor++;
  return cursor<wanted.length;
 };
 function accept(key,trees){
  loaded.set(key,version);onCell(key,trees);
 }
 function disable(){
  worker?.terminate();worker=null;busy=false;
 }
 function dispatch(){
  if(!worker||busy||ready.size||!missing())return;
  const keys=[];
  for(let i=cursor;i<wanted.length&&keys.length<batchSize;i++)if(loaded.get(wanted[i])!==version)keys.push(wanted[i]);
  const {roads,edits,airfield,quays}=state(),message={keys,version};
  if(sent?.roads!==roads)message.roads=roads;
  if(sent?.revision!==edits?.revision)message.edits=edits.serialize();
  if(sent?.airfield!==airfield||sent?.quays!==quays)message.structures={airfield,quays};
  try{worker.postMessage(message);}catch{disable();return;}
  sent={roads,airfield,quays,revision:edits?.revision};busy=true;
 }
 try{
  worker=spawn?.()??null;
  if(worker){
   worker.onerror=worker.onmessageerror=disable;
   worker.onmessage=({data})=>{
    busy=false;
    if(data.version===version){
     for(const [key,trees] of data.cells)if(wantedSet.has(key)&&loaded.get(key)!==version)ready.set(key,trees);
    }
    dispatch();
   };
  }
 }catch{disable();}
 return {
  // A teleport or landing can reach a cell before the worker replies.
  ensureCell(key){
   if(!loaded.has(key))accept(key,local(key));
  },
  update(position){
   const {roads,edits,airfield,quays}=state(),signature=[roads,edits?.revision,airfield,quays];
   if(!seen)seen=signature;
   else if(signature.some((value,i)=>value!==seen[i])){seen=signature;changedAt=now();}
   // Regenerate once an edit settles; the old trees stay until replaced.
   if(changedAt!==null&&now()-changedAt>=settleMs){changedAt=null;version++;cursor=0;ready.clear();}
   if(!centre||Math.hypot(position.x-centre.x,position.z-centre.z)>size/2){
    centre={x:position.x,z:position.z};cursor=0;
    wanted=cellsWithin(centre,range);
    wantedSet=new Set(wanted);
    for(const key of ready.keys())if(!wantedSet.has(key))ready.delete(key);
    const keep=new Set(cellsWithin(centre,range+size*1.5));
    for(const key of loaded.keys())if(!keep.has(key)){loaded.delete(key);onRemove(key);}
   }
   dispatch();
  },
  step(){
   while(ready.size){
    const [key,trees]=ready.entries().next().value;
    ready.delete(key);
    if(wantedSet.has(key)&&loaded.get(key)!==version){
     accept(key,trees);
     if(!ready.size)dispatch();
     return true;
    }
   }
   dispatch();
   if(worker||!missing())return false;
   accept(wanted[cursor],local(wanted[cursor]));
   return true;
  },
  get pending(){return missing()?wanted.length-cursor:0;},
  dispose(){disable();}
 };
}
