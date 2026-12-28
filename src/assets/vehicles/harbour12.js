import {tinted} from '../../rendering/tinted.js';
import * as T from 'three';
import {harbourPlans} from '../../world/harbour-plans.js';
import {palette,shell,glass} from './harbour12-mesh.js';
import {interiorMaterial} from '../indoor/interior-materials.js';
import {createGlazingFade} from '../shared/glazing.js';

// Two 6 x 12 metre regions in one boat-local map. The cabin and exterior
// use separate maps so the saloon furniture never shades the weather deck.
const deckOffset=(y,width)=>width*(y>3 ? .75 : .25);
const floorLevels=[1.15,1.19,3.32];
function contactMap(contacts,mapWidth=12){
 const half=mapWidth/2;
 const size=256,bytes=new Uint8Array(size*size).fill(255),scale=size/mapWidth;
 for(const [y,x0,z0,x1,z1] of contacts){
  const offset=deckOffset(y,mapWidth),radius=.4;
  for(let j=Math.floor((z0+half-radius)*scale);j<(z1+half+radius)*scale;j++){
   for(let i=Math.floor((x0+offset-radius)*scale);i<(x1+offset+radius)*scale;i++){
    if(i<0||i>=size||j<0||j>=size)continue;
    const x=(i+.5)/scale-offset,z=(j+.5)/scale-half;
    const d=Math.hypot(Math.max(0,x0-x,x-x1),Math.max(0,z0-z,z-z1));
    const k=j*size+i;
    bytes[k]=Math.min(bytes[k],Math.round(255-62*Math.exp(-d/.095)));
   }
  }
 }
 const map=new T.DataTexture(bytes,size,size,T.RedFormat);
 map.channel=1;
 map.magFilter=map.minFilter=T.LinearFilter;
 map.needsUpdate=true;
 return map;
}

// Shared by all cruisers, like the house interior materials.
const finishes=new Map();
function materials(part){
 if(finishes.has(part))return finishes.get(part);
 const timber=interiorMaterial('timber').map,cloth=interiorMaterial('carpet').map;
 const phong=options=>tinted(new T.MeshPhongNodeMaterial({...options}));
 const result=[
  phong({shininess:48,specular:0x242629}),
  phong({map:timber,bumpMap:timber,bumpScale:.002,aoMap:contactMap(part.contacts,part.length),
   color:new T.Color(1.11,1.11,1.11),shininess:16,specular:0x101010}),
  phong({map:cloth,bumpMap:cloth,bumpScale:.001,color:new T.Color(1.14,1.14,1.14),
   shininess:7,specular:0x090909}),
  phong({shininess:85,specular:0x62686c})
 ];
 finishes.set(part,result);
 return result;
}

// Order follows the source GLB palette. Group triangles by finish to keep
// each deck in a single mesh with at most four draw calls.
const finish=[0,0,0,1,1,0,2,0,3,2,0];
export function surfaceDetails(geometry,part,ids){
 const mapWidth=part.length??12;
 const {position,normal,color}=geometry.attributes;
 const uv=[],floorUV=[],batches=[[],[],[],[]];
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
  const kind=finish[ids[i]],scale=kind===2?4:1.6;
  // Project along the dominant face normal, in local metres.
  uv.push((Math.abs(normal.getX(i))>.7?z:x)*scale,(Math.abs(normal.getY(i))>.7?z:y)*scale);
  const floor=kind===1&&normal.getY(i)>.99&&floorLevels.some(h=>Math.abs(y-h)<.001);
  if(floor)floorUV.push((x+deckOffset(y,mapWidth))/mapWidth,z/mapWidth+.5);
  else floorUV.push(0,0);
  // Gentle falloff at the base of each storey, including cabinet fronts.
  const base=y>=3.3?3.32:1.15;
  const shade=1-.095*Math.exp(-Math.abs(y-base)/.38);
  color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade);
 }
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setAttribute('uv1',new T.Float32BufferAttribute(floorUV,2));
 const indices=geometry.index.array;
 for(let i=0;i<indices.length;i+=3){
  const batch=batches[finish[ids[indices[i]]]];
  batch.push(indices[i],indices[i+1],indices[i+2]);
 }
 let start=0;
 batches.forEach((batch,index)=>{
  if(batch.length)geometry.addGroup(start,batch.length,index);
  indices.set(batch,start);
  start+=batch.length;
 });
 return materials(part);
}

// Reuse the decoded geometry and its GPU meshlets across chunk lifetimes.
// Each boat still owns its glazing opacity and cabin visibility.
const parts=new Map();
function mesh(part){
 if(!parts.has(part))parts.set(part,decode(part));
 const {geometry,material}=parts.get(part);
 const object=new T.Mesh(geometry,part===glass?material.clone():material);
 if(part===glass)object.userData.owned=[object.material];
 return object;
}

function decode(part){
 const {count,data}=part;
 const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0)),view=new DataView(bytes.buffer);
 const ids=new Uint8Array(count);
 const xyz=new Float32Array(count*3),rgb=new Float32Array(count*3);
 for(let i=0;i<count;i++){
  for(let j=0;j<3;j++)xyz[i*3+j]=view.getInt16(i*7+j*2,true)/1000;
  ids[i]=bytes[i*7+6];
  rgb.set(palette[ids[i]],i*3);
 }
 const indices=new Uint16Array((bytes.length-count*7)/2);
 for(let i=0;i<indices.length;i++)indices[i]=view.getUint16(count*7+i*2,true);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(xyz,3));
 geometry.setAttribute('color',new T.BufferAttribute(rgb,3));
 geometry.setIndex(new T.BufferAttribute(indices,1));
 geometry.computeVertexNormals();
 const material=part===glass?tinted(new T.MeshPhongNodeMaterial({shininess:72,specular:0x353c40})):
  surfaceDetails(geometry,part,ids);
 return {geometry,material};
}

export function harbour12(){
 const group=new T.Group(),windows=mesh(glass);
 windows.userData.noShadow=true;
 group.add(mesh(shell),windows);
 const setInteriorVisible=createGlazingFade(windows,.42);
 function interior(){
  const inside=new T.Group();
  let active=true;
  inside.userData.interiorReady=false;
  inside.userData.owned=[{dispose(){active=false;}}];
  import('./harbour12-cabin.js').then(({cabin})=>{
   if(!active)return;
   const furniture=mesh(cabin);
   furniture.receiveShadow=furniture.castShadow=true;
   inside.add(furniture);
   inside.userData.interiorReady=true;
  }).catch(error=>console.error('Harbour 12 cabin failed to load',error));
  return inside;
 }
 return {group,interior,setInteriorVisible,boat:harbourPlans.harbour12,w:4.1,d:12,colliders:[{x:0,z:0,w:4.1,d:12}],
  driver:{seat:new T.Vector3(-.61,4.84,1.53)}};
}
