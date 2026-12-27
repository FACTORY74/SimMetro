// Commit mouse movement only while rendering a frame under the same lock.
// The browser can restore the cursor before notifying us of lock loss.
export function createLockedLook(canvas,doc=document){
 let active=false,dx=0,dy=0;
 function clear(){dx=dy=0;}
 doc.addEventListener('pointerlockchange',()=>{
  clear();
  active=doc.pointerLockElement===canvas;
 });
 return {
  clear,
  move(event){
   if(!active||doc.pointerLockElement!==canvas)return;
   dx+=event.movementX;
   dy+=event.movementY;
  },
  release(){
   active=false;
   clear();
   if(doc.pointerLockElement===canvas)doc.exitPointerLock();
  },
  frame(yaw,pitch){
   if(!dx&&!dy)return;
   const x=dx,y=dy;
   clear();
   if(active&&doc.pointerLockElement===canvas){
    return {yaw:yaw-x*.0024,pitch:Math.max(-1.5,Math.min(1.5,pitch-y*.0024))};
   }
  }
 };
}
