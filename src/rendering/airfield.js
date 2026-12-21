import * as T from 'three';
import {drawAirfield} from './airfield-lines.js';
import {textureRoad} from './road-surface.js';
import {compiledAirfield,boundsTouch} from '../world/airfield.js';
import {terrainOverlayGeometry} from './terrain-patches.js';

export function addAirfield(group,tile,airfield,positions,indices){
 if(!airfield?.surfaces.length)return;
 if(!compiledAirfield(airfield).some(({bounds})=>boundsTouch(bounds,{minX:tile.x,minZ:tile.z,maxX:tile.x+tile.size,maxZ:tile.z+tile.size})))return;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 if(!drawAirfield(canvas.getContext('2d'),airfield,tile.x,tile.z,canvas.width/tile.size,tile.size,tile.size))return;
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const geometry=terrainOverlayGeometry(tile,positions,indices);
 const material=new T.MeshLambertMaterial({map,alphaTest:.05,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 textureRoad(material,tile);
 const mesh=new T.Mesh(geometry,material);
 mesh.renderOrder=3;mesh.receiveShadow=true;group.add(mesh);
 group.userData.owned.push(geometry,material,map);
}
