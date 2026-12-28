export function createGrassRefreshQueue(tiles,update){
 const pending=new Map();
 return {
  request(t,g){pending.set(t.key,{t,g});},
  cancel(key){pending.delete(key);},
  // Updates at most one tile, for the frame scheduler.
  step(){
   const entry=pending.entries().next().value;
   if(!entry)return false;
   const [key,{t,g}]=entry;
   pending.delete(key);
   if(tiles.get(key)?.g===g)update(t,g);
   return true;
  }
 };
}
