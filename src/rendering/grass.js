import {positionLocal,positionGeometry,vec3,sin} from 'three/tsl';
import {profile,quality} from './quality.js';
import {clock,wind,foliage} from './climate.js';
import * as T from 'three';
import {hash} from '../world/world.js';
import {roadSurface} from '../world/roads.js';
import {onAirfield} from '../world/airfield.js';
import {pointInFeatureArea} from '../world/features.js';
import {grassStyle} from '../world/land-use.js';

export const GRASS_RADIUS=.42;
const material=new T.MeshLambertNodeMaterial({color:foliage,side:T.DoubleSide,vertexColors:true});

if(quality!=='low'){
 // positionLocal includes the instance transform. Bend tips, anchor roots.
 const phase=positionLocal.x.mul(.49).add(positionLocal.z.mul(.88)).sub(clock.mul(2.8));
 const amount=sin(phase).mul(.5).add(.62).mul(positionGeometry.y.max(0).pow(2)).mul(.014);
 material.positionNode=positionLocal.add(vec3(wind.x,0,wind.y).mul(amount));
}
// One shared, tapered clump per style. Local y runs from root to tip.
function clump(style){
 const positions=[],colors=[];
 function triangle(a,b,c,root,tip=root){
  positions.push(...a,...b,...c);
  for(const color of [root,root,tip])colors.push(...new T.Color(color).toArray());
 }
 const tall=style==='long',flowers=style==='flowers';
 const count=tall?22:quality==='low'?8:12;
 for(let i=0;i<count;i++){
  const angle=i*2.4,x=Math.cos(angle),z=Math.sin(angle);
  const r=.1+.42*hash(i,4),h=.47+.53*hash(i,9);
  const lean=r+(tall?.5:.3)*(1.35-h);
  triangle([r*x-z*.09,-.08,r*z+x*.09],[r*x+z*.09,-.08,r*z-x*.09],
   [lean*x+(tall?.18:0),h,lean*z],tall?0x586023:0x396126,tall?0xdcc76e:0x9cbb54);
 }
 if(flowers){
  const petals=[0xfff9e3,0xffbe1f,0xe78bd9,0xa9a1ff];
  for(let i=0;i<4;i++){
   const x=.49*Math.cos(i*2.4),z=.49*Math.sin(i*2.4),y=1-i*.09;
   triangle([x-.045,0,z],[x+.045,0,z],[x,y,z],0x436320,0x89a438);
   for(let j=0;j<6;j++){
    const a=j*Math.PI/3;
    const edge=t=>[x+.21*Math.cos(t),y+.035,z+.21*Math.sin(t)];
    triangle(edge(a-.48),edge(a+.48),[x,y,z],petals[i],0xffaa18);
   }
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo.computeVertexNormals();
 return geo;
}
const shapes={grass:clump('grass'),long:clump('long'),flowers:clump('flowers')};

export function addGrass(group,t,landscape,roads,airfield,height,areas){
 const land=landscape?.landUse,meshes={},dummy=new T.Object3D(),color=new T.Color();
 // Stable jittered positions avoid reshuffling neighbouring grass when
 // painting. Cache surface tests until the terrain tile itself is rebuilt.
 const sites=new Map(),outsideVerge=new Set();
 group.userData.updateGrass=exclusions=>{
  const groups={grass:[],long:[],flowers:[]};
  const near=exclusions.filter(a=>a.maxX+GRASS_RADIUS>=t.x&&a.minX-GRASS_RADIUS<=t.x+64&&a.maxZ+GRASS_RADIUS>=t.z&&a.minZ-GRASS_RADIUS<=t.z+64);
  for(let j=0;j<64;j++)for(let i=0;i<64;i++){
   const u=t.x+i,v=t.z+j,id=j*64+i;
   const x=u+hash(u,v,11),z=v+hash(u,v,12),density=hash(u,v,13);
   const painted=land?.paintedAt(x,z);
   const verge=!painted&&density>profile.grass&&density<.62&&quality!=='low'&&landscape?.roadNetwork;
   if(!painted&&density>profile.grass&&!verge)continue;
   const code=painted?.code??(land?land.referenceAt(x,z):30);
   const style=grassStyle(code);
   if(!style||(style==='grass'&&density>profile.grass&&!verge))continue;
   if(verge){
    if(outsideVerge.has(id))continue;
    if(landscape.roadNetwork.surfaceDistance(x,z)>1.15){outsideVerge.add(id);continue;}
   }
   let site=sites.get(id);
   if(!site){
    const surface=landscape?landscape.sample(x,z):{kind:'grass',height:height(x,z)};
    const road=landscape?landscape.roadNetwork?.surfaceDistance(x,z)<.28:roadSurface(roads,x,z)||Math.abs(x)<28&&Math.abs(z)<62;
    site={x,z,surface,seed:hash(u,v,14)};
    sites.set(id,site);
    site.blocked=road||onAirfield(airfield,x,z,GRASS_RADIUS)||surface.depth>0||surface.slope>.54||surface.kind==='concrete';
   }
   if(site.blocked||(!painted&&site.surface.kind!=='grass'))continue;
   if(near.some(a=>x>=a.minX-GRASS_RADIUS&&x<=a.maxX+GRASS_RADIUS&&z>=a.minZ-GRASS_RADIUS&&z<=a.maxZ+GRASS_RADIUS&&pointInFeatureArea(x,z,a.points,GRASS_RADIUS)))continue;
   groups[style].push(site);
  }
  for(const [style,list] of Object.entries(groups)){
   let mesh=meshes[style];
   if(!mesh&&!list.length)continue;
   if(!mesh||mesh.instanceMatrix.count<list.length){
    if(mesh){group.remove(mesh);mesh.dispose();}
    mesh=meshes[style]=new T.InstancedMesh(shapes[style],material,Math.max(32,2**Math.ceil(Math.log2(list.length))));
    mesh.receiveShadow=true;mesh.name=style;group.add(mesh);
   }
   mesh.count=list.length;mesh.visible=!!list.length;
   list.forEach(({x,z,seed,surface},i)=>{
    const h=style==='long'?.47+.61*seed:style==='flowers'?.28+.32*seed:.17+.22*seed;
    const radius=style==='grass'?.26:style==='flowers'?.24:.27+.15*hash(Math.floor(x),Math.floor(z),16);
    dummy.position.set(x-t.x,surface.height,z-t.z);
    dummy.rotation.set(0,hash(Math.floor(x),Math.floor(z),15)*Math.PI*2,style==='long'?-.07-.16*seed:0);
    dummy.scale.set(radius,h,radius);dummy.updateMatrix();
    mesh.setMatrixAt(i,dummy.matrix);
    mesh.setColorAt(i,color.setScalar(.72+.42*seed));
   });
   mesh.instanceMatrix.needsUpdate=true;
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
   mesh.boundingSphere=null;
  }
 };
 group.userData.updateGrass(areas);
}
