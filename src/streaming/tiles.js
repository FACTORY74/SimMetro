import {desiredTiles,CHUNK} from '../world/world.js';

function overlaps(a,b){
 return a.x<b.x+b.size&&b.x<a.x+a.size&&a.z<b.z+b.size&&b.z<a.z+a.size;
}

// Only mounted leaves participate in raycasts, edits and rendering. During
// refinement keep the old parent until all replacement leaves can swap in.
export function createTileStream({tiles,build,mount,release,radius=2,now=()=>performance.now(),budgetMs=5,pool}){
 const staged=new Map();
 let previous='',queue=[];
 function invalidate(){
  pool?.invalidate();
  previous='';
  for(const {g} of staged.values())release(g);
  staged.clear();
 }
 function plan(p,detail){
  const targets=desiredTiles(p.x,p.z,detail,radius);
  const wanted=new Set(targets.map(t=>t.key));
  for(const [key,{g}] of staged)if(!wanted.has(key)){
   release(g);staged.delete(key);
  }
  const missing=targets.filter(t=>!tiles.has(t.key));
  const groups=new Map();
  for(const [key,{t,g}] of tiles){
   if(wanted.has(key))continue;
   const replacements=missing.filter(next=>overlaps(t,next));
   if(!replacements.length){
    release(g);tiles.delete(key);
    continue;
   }
   // Two aligned quadtrees either split one parent or merge its descendants.
   const group=groups.get(replacements[0].key)??{old:[],next:replacements};
   group.old.push(key);
   for(const next of replacements)groups.set(next.key,group);
  }
  const distance=t=>Math.hypot(t.x+t.size/2-p.x,t.z+t.size/2-p.z);
  queue=missing.sort((a,b)=>distance(a)-distance(b)).map(t=>({
   t,group:groups.get(t.key)??{old:[],next:[t]}
  }));
 }
 function update(p,detail,force=false){
  if(force)invalidate();
  const key=[Math.floor(p.x/(CHUNK/2)),Math.floor(p.z/(CHUNK/2)),detail].join(',');
  if(key!==previous){plan(p,detail);previous=key;}
  if(!force&&queue.length)pool?.prepare(queue,staged);
  const start=now();
  let built=0;
  while(queue.length){
   const {t,group}=queue[0];
   if(tiles.has(t.key)){queue.shift();continue;}
   if(!staged.has(t.key)){
    if(!force&&built&&(built>=3||now()-start>=budgetMs))break;
    const grid=force?undefined:pool?.take(t.key);
    if(!force&&pool?.count&&!grid)break;
    staged.set(t.key,{t,g:build(t,grid)});built++;
   }
   queue.shift();
   if(!group.next.every(next=>staged.has(next.key)))continue;
   for(const id of group.old){release(tiles.get(id).g);tiles.delete(id);}
   for(const next of group.next){
    const entry=staged.get(next.key);
    staged.delete(next.key);tiles.set(next.key,entry);mount(next,entry.g);
   }
  }
 }
 return {update,invalidate,get pending(){return queue.length;}};
}
