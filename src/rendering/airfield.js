import * as T from 'three';
import {drawAirfield} from './airfield-lines.js';
import {airfieldSurfaceHeight,compiledAirfield,boundsTouch} from '../world/airfield.js';

export function addAirfield(group,tile,airfield){
 if(!airfield?.surfaces.length)return;
 if(!compiledAirfield(airfield).some(({bounds})=>boundsTouch(bounds,{minX:tile.x,minZ:tile.z,maxX:tile.x+tile.size,maxZ:tile.z+tile.size})))return;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 if(!drawAirfield(canvas.getContext('2d'),airfield,tile.x,tile.z,canvas.width/tile.size,tile.size,tile.size))return;
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const geometry=new T.PlaneGeometry(tile.size,tile.size);geometry.rotateX(-Math.PI/2);
 const material=new T.MeshLambertMaterial({map,alphaTest:.05,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 const mesh=new T.Mesh(geometry,material);
 mesh.position.set(tile.size/2,airfield.elevation+airfieldSurfaceHeight,tile.size/2);mesh.receiveShadow=true;group.add(mesh);
 group.userData.owned.push(geometry,material,map);
}
