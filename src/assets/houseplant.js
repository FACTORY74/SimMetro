import * as T from 'three';
import {plantPot,foliage} from './plant-geometry.js';

const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});

export function houseplant(width,seed,options,heightScale=1){
 const positions=[],colours=[],tint=new T.Color();
 function triangle(a,b,c,colour){
  positions.push(...a,...b,...c);
  tint.set(colour);
  for(let i=0;i<3;i++)colours.push(tint.r,tint.g,tint.b);
 }
 plantPot(triangle,options);
 foliage(triangle,seed);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
 geometry.computeVertexNormals();
 const group=new T.Group(),mesh=new T.Mesh(geometry,material);
 mesh.scale.set(width/2,width/4*heightScale,width/2);
 mesh.userData.owned=[geometry];
 group.add(mesh);
 return {group,colliders:[]};
}
