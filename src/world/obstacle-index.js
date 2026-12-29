// Uniform grid over the objects that can change ground height or block a walker, so
// each query costs the same however many objects and walkers the world holds.
const accessMargin=8;

// Farthest distance from its origin at which an object affects the ground; 0 if never.
export function obstacleReach(e){
 let reach=0;
 if(e.low&&e.bounds){
  const {min,max}=e.bounds;
  reach=Math.hypot(Math.max(-min.x,max.x),Math.max(-min.z,max.z));
 }
 if(e.w&&(e.foundation||e.plan||e.r.kind==='iso-container'))reach=Math.hypot(e.w,e.d)/2+accessMargin;
 for(const b of e.colliders??[])reach=Math.max(reach,Math.hypot(Math.abs(b.x)+b.w/2,Math.abs(b.z)+b.d/2)+.5);
 return reach;
}

// Rebuilt lazily at most every `refresh` seconds, which covers streaming and editing.
export function createObstacleIndex(entities,{size=16,refresh=.5}={}){
 const none=[];
 let cells=null,age=0;
 function build(){
  cells=new Map();
  for(const e of entities()){
   const reach=obstacleReach(e);
   if(!reach)continue;
   for(let x=Math.floor((e.r.x-reach)/size),x1=Math.floor((e.r.x+reach)/size);x<=x1;x++)
    for(let z=Math.floor((e.r.z-reach)/size),z1=Math.floor((e.r.z+reach)/size);z<=z1;z++){
     const key=`${x},${z}`,cell=cells.get(key);
     if(cell)cell.push(e);else cells.set(key,[e]);
    }
  }
 }
 return {
  update(dt){age+=dt;if(age>=refresh){cells=null;age=0;}},
  near(x,z){
   if(!cells)build();
   return cells.get(`${Math.floor(x/size)},${Math.floor(z/size)}`)??none;
  }
 };
}
