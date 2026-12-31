import * as T from 'three';
import {boundaryTexture} from './boundary-textures.js';
import {boundaryDesign} from '../world/boundary-design.js';
import {hash} from '../world/world.js';

export function buildWall(group,owned,path,pos,{height:h,width},feature){
 const {seed,finish,objectColour,accentColour}=boundaryDesign(feature);
 const nodes=[];
 let run=0;
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
  if(length<1e-6)continue;
  const normal=new T.Vector2(dz/length,-dx/length),steps=Math.ceil(length/.65);
  if(nodes.length){
   // Mitre bends, limiting projections at tight hairpins.
   const join=nodes.at(-1).normal.clone().add(normal);
   nodes.at(-1).normal=join.lengthSq()<1e-6?normal:join.normalize().multiplyScalar(1/Math.max(.55,join.dot(normal)));
  }
  for(let j=nodes.length?1:0;j<=steps;j++){
   const t=j/steps;
   nodes.push({...pos({x:a.x+dx*t,z:a.z+dz*t}),normal,run:run+length*t});
  }
  run+=length;
 }
 if(!nodes.length)return;
 const phase=hash(seed,7);
 function sweep(profile,colour,texture){
  const xyz=[],uv=[],scale=texture==='brick'?1.44:1.6;
  function vertex(node,index,end=false){
   const [w,y]=profile[index];
   xyz.push(node.x+w*node.normal.x,node.y+y,node.z+w*node.normal.y);
   uv.push(phase+(end?w:node.run)/scale,(y+Math.abs(w)*Number(texture==='coping'))/scale);
  }
  for(let i=1;i<nodes.length;i++){
   const a=nodes[i-1],b=nodes[i];
   for(let j=1;j<profile.length;j++){
    vertex(a,j-1);vertex(b,j-1);vertex(b,j);
    vertex(a,j-1);vertex(b,j);vertex(a,j);
   }
  }
  for(const node of [nodes[0],nodes.at(-1)])for(let j=2;j<profile.length-1;j++){
   vertex(node,0,true);vertex(node,j-1,true);vertex(node,j,true);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({map:boundaryTexture(texture),color:colour,side:T.DoubleSide,roughness:.91});
  group.add(new T.Mesh(geo,mat));owned.push(geo,mat);
 }
 const w=width/2,r=w-.036,top=h-.105;
 sweep([[-r,-.16],[r,-.16],[r,top],[-r,top],[-r,-.16]],objectColour,finish);
 sweep([[-w,top],[w,top],[w,h-.028],[w-.028,h],[.028-w,h],[-w,h-.028],[-w,top]],accentColour,'coping');
}
