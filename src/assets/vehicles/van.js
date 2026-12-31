import {coachwork} from '../../rendering/finishes.js';
import * as T from 'three';
import {texture,uniform,vec3,dot,max,min,mix,smoothstep} from 'three/tsl';
import {bakedVehicleGeometry} from './baked-mesh.js';
import {vanMesh} from './van-mesh.js';
import {wheelMotion} from './wheel-motion.js';
import {vanFootprint} from '../../world/traffic-rules.js';

const textures=vanMesh.images.map(()=>{
 const texture=new T.Texture();
 texture.flipY=false;
 texture.colorSpace=T.SRGBColorSpace;
 texture.magFilter=T.NearestFilter;
 texture.minFilter=T.NearestMipmapNearestFilter;
 return texture;
});
let texturePreparation;
export function prepareVanTextures(){
 if(!texturePreparation)texturePreparation=Promise.all(vanMesh.images.map((data,i)=>new Promise((resolve,reject)=>{
  const image=new Image();
  image.onload=()=>{textures[i].image=image;textures[i].needsUpdate=true;resolve();};
  image.onerror=()=>reject(new Error(`Unable to load van texture ${i+1}.`));
  image.src='data:image/png;base64,'+data;
 })));
 return texturePreparation;
}

const material=(map,options={})=>new T.MeshPhongMaterial({map,side:T.DoubleSide,...options});
const parts=material(textures[1]),interior=material(textures[2]);
const windows=new T.MeshPhongMaterial({color:0x344653,side:T.DoubleSide,shininess:35});
const clear=material(textures[1],{transparent:true,opacity:.22,depthWrite:false});
const headMaterial=new T.MeshLambertMaterial({color:0xe9f0e9});
const headGeometry=new T.BoxGeometry(.24,.13,.01);
const geometry=Object.fromEntries(['body','parts','interior','glass','steering','tails','wheel0','wheel1','wheel2','wheel3']
 .map(key=>[key,bakedVehicleGeometry(vanMesh[key])]));

export function van(paint){
 const group=new T.Group();
 const bodyMaterial=coachwork({map:textures[0],color:paint});
 const original=texture(textures[0]).rgb,highest=max(original.r,max(original.g,original.b));
 const lowest=min(original.r,min(original.g,original.b));
 const saturation=highest.sub(lowest).div(max(highest,.001));
 // The warm, low-saturation paint is recoloured without tinting the striped livery.
 const paintMask=smoothstep(.42,.65,saturation).oneMinus();
 const shade=dot(original,vec3(.2126,.7152,.0722)).div(.60);
 bodyMaterial.colorNode=mix(original,uniform(bodyMaterial.color).mul(shade),paintMask);
 const body=new T.Mesh(geometry.body,bodyMaterial);
 const glass=new T.Mesh(geometry.glass,windows);
 glass.name='van-windows';glass.userData.noShadow=true;
 const tails=new T.Mesh(geometry.tails,parts);
 group.add(body,new T.Mesh(geometry.parts,parts),new T.Mesh(geometry.interior,interior),glass,tails);
 group.userData.owned=[bodyMaterial];
 const wheels=vanMesh.wheelPositions.map((position,i)=>{
  const wheel=new T.Group();
  wheel.position.set(...position);
  wheel.add(new T.Mesh(geometry[`wheel${i}`],parts));
  group.add(wheel);
  return wheel;
 });
 const steering=new T.Group();
 steering.position.set(...vanMesh.steeringPosition);
 steering.rotation.x=vanMesh.steeringAngle;
 steering.add(new T.Mesh(geometry.steering,parts));group.add(steering);
 const heads=[];
 for(const side of [-1,1]){
  const head=new T.Mesh(headGeometry,headMaterial);
  head.position.set(side*.72,.87,2.17);
  group.add(head);heads.push(head);
 }
 group.userData.lamps={heads,tails:[tails],x:.72,y:.87,z:2.18};
 return {
  group,
  driver:{
   ...wheelMotion(wheels,.38,1.393),
   steering,rimRadius:.19,seat:new T.Vector3(.52,1.68,.48),wheelbase:2.786,
   setOccupied(active){glass.material=active?clear:windows;},
   setSteering(angle){steering.rotation.z=-angle*3;this.steerWheels(angle);}
  },
  colliders:[{x:0,z:0,...vanFootprint}]
 };
}
