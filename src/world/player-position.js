export function createPlayerPosition(scope,revision,getStorage=()=>localStorage,onError=()=>{}){
 const key='simmetro-player-position:'+scope;
 let last=null,invalid=false,initialPosition=null;

 function coordinates(p){
  return p&&[p.x,p.y,p.z].every(Number.isFinite)&&
   Math.abs(p.x)<1e12&&Math.abs(p.y)<1e12&&Math.abs(p.z)<1e12;
 }
 function valid(p){
  return coordinates(p)&&typeof p.revision==='string'&&[p.yaw,p.pitch].every(Number.isFinite)&&
   Math.abs(p.pitch)<=1.5&&
   (p.viewMode===undefined||p.viewMode==='fly'&&coordinates(p.player));
 }

 function clear(){
  try{getStorage().removeItem(key);last=null;invalid=false;initialPosition=null;onError(null);}
  catch(error){onError(`Could not clear the saved position: ${error.message}`);}
 }

 function load(){
  let raw;
  try{
   raw=getStorage().getItem(key);
   if(raw===null){invalid=false;initialPosition=null;return null;}
   const p=JSON.parse(raw);
   if(valid(p)){
    last=raw;invalid=false;initialPosition=null;
    onError(null);
    return p;
   }
   throw Error('Saved position is invalid.');
  }catch(error){
   if(raw!==undefined&&raw!==null){invalid=true;initialPosition=null;}
   onError(`Could not restore the saved position: ${error.message}`);
  }
  return null;
 }

 function save({x,y,z},yaw,pitch,view){
  const position={revision,x,y,z,yaw,pitch,...(view?{viewMode:view.viewMode,player:view.player}:{})};
  if(!valid(position)){onError('Could not save an invalid position.');return;}
  if(invalid){
   const current=JSON.stringify({...position,revision:''});
   if(initialPosition===null){initialPosition=current;return;}
   if(current===initialPosition)return;
  }
  const raw=JSON.stringify(position);
  if(raw===last)return;
  try{
   getStorage().setItem(key,raw);
   last=raw;invalid=false;initialPosition=null;onError(null);
  }catch(error){onError(`Could not save the position: ${error.message}`);}
 }

 function changeRevision(next){
  if(next===revision)return;
  revision=next;
 }

 return {load,save,clear,changeRevision};
}
