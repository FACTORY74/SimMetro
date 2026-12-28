import {drawRoadSurface} from './road-surface.js';
import {drawAirfield} from './airfield-lines.js';
import {drawTerrainPatches} from './terrain-patches.js';
import {roadStyle} from '../world/road-vectors.js';

export function terrainPatchPreview(group,value){
 const canvas=document.createElement('canvas');canvas.width=160;canvas.height=96;
 const ctx=canvas.getContext('2d'),tile={x:0,z:0,size:80};
 ctx.fillStyle='#455a42';ctx.fillRect(0,0,160,96);
 if(group==='roads'){
  const road={id:'preview',rank:3,surface:'asphalt',...roadStyle(null,value),tags:{highway:value},start:0,points:[{x:0,z:24},{x:80,z:24}]};
  drawRoadSurface(canvas,{runs:[road],junctions:[]},0,0,2);
 }else if(group==='airfield'){
  const surface={id:'preview',name:'Preview',kind:value,surface:'asphalt',width:value==='runway'?18:10,priority:0,
   points:value==='apron'?[{x:8,z:7},{x:72,z:7},{x:72,z:41},{x:8,z:41}]:
    value==='taxiway'?[{x:0,z:28},{x:30,z:28},{x:50,z:18},{x:80,z:18}]:[{x:2,z:24},{x:78,z:24}]};
  drawAirfield(ctx,{magneticVariation:0,surfaces:[surface]},0,0,2,80,48);
 }else if(value==='patch-parking'){
  const points=[{x:1,z:1},{x:18.5,z:1},{x:18.5,z:11},{x:1,z:11}];
  drawTerrainPatches(ctx,[{kind:value,points}],tile,8);
 }else if(value==='patch-loading'){
  const points=[{x:1,z:1},{x:9,z:1},{x:9,z:5},{x:1,z:5}];
  drawTerrainPatches(ctx,[{kind:value,points}],tile,16);
 }else{
  const points=[{x:8,z:7},{x:72,z:7},{x:72,z:41},{x:8,z:41}];
  drawTerrainPatches(ctx,[{kind:value,points}],tile,2);
  ctx.fillStyle='#00000020';
  for(let i=0;i<500;i++)ctx.fillRect(16+(i*47%128),14+(i*71%68),1,1);
 }
 return canvas.toDataURL();
}
