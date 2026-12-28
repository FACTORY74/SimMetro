import * as T from 'three';
import {interiorLightSources,selectInteriorLights} from '../world/interior-lighting.js';
import {solarLighting} from '../environment/solar.js';

export function createInteriorLighting(scene){
 const createPool=count=>Array.from({length:count},()=>{
  const light=new T.PointLight(0xffffff,0,8,2);
  scene.add(light);
  return {light,source:null,weight:0};
 });
 const lamps=createPool(6),windows=createPool(2),cache=new WeakMap(),offset=new T.Vector3();
 const lampSource=(p,warm)=>({local:p,world:new T.Vector3(),colour:warm?0xffddb5:0xfff0da,
  intensity:Math.min(60,(warm?5:7)*(p.ceiling/2.75)**2),range:Math.max(6,p.ceiling*1.75)});
 function updatePool(pool,sources,dt,daylight){
  const active=new Set(pool.map(slot=>slot.source));
  const selected=selectInteriorLights(sources,active,pool.length),wanted=new Set(selected);
  const waiting=selected.filter(source=>!active.has(source));
  for(const slot of pool){
   if(!wanted.has(slot.source)&&slot.weight===0)slot.source=waiting.shift()??null;
   const source=slot.source;
   const target=wanted.has(source)?source.visibility*Math.min(1,(60-source.distance)/18):0,step=dt/.3;
   slot.weight+=Math.max(-step,Math.min(step,target-slot.weight));
   slot.light.intensity=0;
   if(!source)continue;
   slot.light.position.copy(source.world).sub(offset);
   slot.light.color.setHex(source.colour);slot.light.distance=source.range;
   slot.light.intensity=source.intensity*slot.weight*(source.daylight?daylight:1-.75*daylight);
  }
 }
 return {
  update(entities,eye,origin,weather,dt){
   const candidates={lamps:[],windows:[]};
   offset.set(origin.x,origin.y,origin.z);
   for(const entity of entities){
    const fixture=entity.r.kind==='interior-ceiling-light';
    if(entity.r.interiorLight||fixture){
     let sources=cache.get(entity);
     if(!sources){
      const {ceiling,warm,offsetY}=entity.r.interiorLight??{
       ceiling:Math.max(1,(entity.r.interiorElevation??2.65)+.08),warm:true,offsetY:-.08
      };
      sources={fixture:lampSource({x:0,y:offsetY,z:0,ceiling},warm)};
      cache.set(entity,sources);
     }
     entity.group.updateWorldMatrix(true,false);
     const source=sources.fixture,p=source.local;
     source.world.set(p.x,p.y,p.z).applyMatrix4(entity.group.matrixWorld).add(offset);
     source.distance=Math.hypot(source.world.x-eye.x,source.world.y-eye.y,source.world.z-eye.z);
     source.visibility=entity.group.visible?(entity.propOpacity??1):0;
     candidates.lamps.push(source);
     continue;
    }
    if(!entity.plan||!entity.inside)continue;
    let sources=cache.get(entity);
    if(!sources){
     const layout=interiorLightSources(entity.plan),warm=!entity.plan.kind||entity.plan.kind==='cafe';
     sources={
      lamps:layout.lamps.map(p=>lampSource(p,warm)),
      windows:layout.windows.map(p=>({local:p,world:new T.Vector3(),colour:0xdcecff,intensity:.65,range:4,daylight:true}))
     };
     cache.set(entity,sources);
    }
    entity.group.updateWorldMatrix(true,false);
    const removed=entity.r.removedInterior;
    for(const kind of ['lamps','windows'])for(const source of sources[kind]){
     const p=source.local;
     if(kind==='lamps'&&removed?.includes(p.itemKey))continue;
     source.world.set(p.x,p.y,p.z).applyMatrix4(entity.group.matrixWorld).add(offset);
     source.distance=Math.hypot(source.world.x-eye.x,source.world.y-eye.y,source.world.z-eye.z);
     source.visibility=entity.interiorOpacity??0;
     candidates[kind].push(source);
    }
   }
   const daylight=solarLighting(weather.time,weather.weather,weather.cloud).daylight;
   updatePool(lamps,candidates.lamps,dt,daylight);updatePool(windows,candidates.windows,dt,daylight);
  }
 };
}
