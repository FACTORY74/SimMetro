import {windowGlass} from '../../rendering/finishes.js';
import * as T from 'three';
import {buildingAccess,maxTreads,stairHeight} from '../../world/plan-geometry.js';
import {interiorMaterial} from '../indoor/interior-materials.js';
import {exteriorWallPanels} from '../../world/building-windows.js';
import {createGlazingFade} from '../shared/glazing.js';

export const cube=new T.BoxGeometry();
const white=new T.MeshLambertMaterial();

// One batch for permanent details and one for the streamed interior.
export function parts(group,materialFor=interiorMaterial,trimFinish=white){
 const items=[],surfaces=new Map();
 function add(x,y,z,w,h,d,colour,rz=0,rx=0){
  items.push({x,y,z,w,h,d,colour,rz,rx});
 }
 function finish(){
  const mesh=new T.InstancedMesh(cube,trimFinish,items.length),pose=new T.Object3D(),colour=new T.Color();
  items.forEach((b,i)=>{
   pose.position.set(b.x,b.y,b.z);
   pose.rotation.set(b.rx,0,b.rz);
   pose.scale.set(b.w,b.h,b.d);
   pose.updateMatrix();
   mesh.setMatrixAt(i,pose.matrix);
   mesh.setColorAt(i,colour.setHex(b.colour));
  });
  mesh.userData.buildingParts=true;
  group.add(mesh);
  for(const [kind,boxes] of surfaces){
   const positions=[],normals=[],uv=[],colours=[],position=cube.getAttribute('position'),normal=cube.getAttribute('normal'),colour=new T.Color();
   for(const b of boxes){
    colour.setHex(b.colour);
    const c=Math.cos(b.rz),s=Math.sin(b.rz);
    for(let i=0;i<cube.index.count;i++){
     const k=cube.index.getX(i),u=position.getX(k)*b.w,v=position.getY(k)*b.h,z=position.getZ(k)*b.d+b.z;
     const nx=normal.getX(k),ny=normal.getY(k),nz=normal.getZ(k);
     positions.push(b.x+c*u-s*v,b.y+s*u+c*v,z);
     normals.push(c*nx-s*ny,s*nx+c*ny,nz);colours.push(colour.r,colour.g,colour.b);
     // Keep texture scale in metres on sloping sheets, with ribs running
     // down the pitch. Wall UVs stay aligned across window cutouts.
     if(b.rz)uv.push(z,u);
     else uv.push(nx?z:u+b.x,ny?z:v+b.y);
    }
   }
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
   geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
   (group.userData.owned??=[]).push(geometry);
   group.add(new T.Mesh(geometry,materialFor(kind)));
  }
 }
 function surface(kind,x,y,z,w,h,d,colour,rz=0){
  if(!surfaces.has(kind))surfaces.set(kind,[]);
  surfaces.get(kind).push({x,y,z,w,h,d,colour,rz});
 }
 return {add,surface,finish};
}

export function outerWall(add,plan,wall,bottom,top,colour){
 for(const p of exteriorWallPanels(plan,wall,bottom,top))add(p.x,p.y,p.z,p.w,p.h,p.d,colour);
}

export function interiorWallFinish(surface,plan,wall,bottom,top,colour){
 const alongX=wall.axis?wall.axis==='x':Math.abs(Math.abs(wall.z)-plan.d/2)<1e-6&&wall.d<=.181;
 const sign=wall.side?(['left','back'].includes(wall.side)?-1:1):Math.sign(alongX?wall.z:wall.x);
 for(const p of exteriorWallPanels(plan,wall,bottom,top)){
  if(alongX)surface('plaster',p.x,p.y,p.z-sign*(p.d/2+.004),p.w,p.h,.008,colour);
  else surface('plaster',p.x-sign*(p.w/2+.004),p.y,p.z,.008,p.h,p.d,colour);
 }
}

// All closed panes have identical shading. Only rooms that are fading
// or visible need their own material; keep the rest in a single GPU batch.
const closedGlass=windowGlass();
export function glazing(group){
 const panes=[],material=new T.MeshPhongMaterial({color:0xc9e2e8,shininess:90,specular:0xffffff});
 (group.userData.owned??=[]).push(material);
 let mesh,fade;
 return {
  add(x,y,z,w,h,d,colour){panes.push({x,y,z,w,h,d,colour});},
  finish(){
   mesh=new T.InstancedMesh(cube,material,panes.length);
   const pose=new T.Object3D(),colour=new T.Color();
   for(const [i,p] of panes.entries()){
    pose.position.set(p.x,p.y,p.z);pose.scale.set(p.w,p.h,p.d);pose.updateMatrix();
    mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,colour.setHex(p.colour));
   }
   mesh.userData.noShadow=true;group.add(mesh);fade=createGlazingFade(mesh,.09);
   mesh.material=closedGlass;
  },
  setInteriorVisible(visibility){
   mesh.material=visibility>0?material:closedGlass;
   if(visibility>0)fade(visibility);
  }
 };
}

export function entranceSteps(group,stone,d){
 const front=d/2;
 const accessMesh=new T.InstancedMesh(cube,stone,maxTreads+1);
 accessMesh.count=0;
 group.add(accessMesh);
 function fitAccess(record,base,surface){
  const access=buildingAccess(record,d,base,surface);
  const {porchBottom,steps,depth}=access;
  const matrix=new T.Matrix4();
  accessMesh.count=steps.length+1;
  accessMesh.setMatrixAt(0,matrix.makeScale(access.porchWidth,-porchBottom,access.porchDepth).setPosition(0,porchBottom/2,front+access.porchDepth/2));
  for(const [i,step] of steps.entries()){
   accessMesh.setMatrixAt(i+1,matrix.makeScale(access.stepWidth,step.height,depth).setPosition(0,step.y,access.front+depth*(i+.5)));
  }
  accessMesh.instanceMatrix.needsUpdate=true;
  accessMesh.computeBoundingSphere();
  accessMesh.computeBoundingBox();
  return access;
 }
 return fitAccess;
}

export function stairFlight(add,s,storey,plaster,oak){
 const run=s.start-s.end,tread=run/s.count,rail=s.x-Math.sign(s.x)*s.w/2;
 for(let i=0;i<s.count;i++){
  const z=s.start-(i+.5)*tread,y=stairHeight(s,z,storey);
  // Stop the tread at the landing edge.
  const cap=.04,body=y-cap;
  add(s.x,body/2,z,s.w,body,tread,plaster);
  add(s.x,y-cap/2,z,s.w,cap,tread,oak);
 }
 add(rail,(storey+1)/2,0,.08,storey+1,run,plaster);
 add(rail,storey+1,0,.12,.07,run,oak);
 add(s.x,storey+.5,s.start,s.w,1,.1,plaster);
 add(s.x,storey+1,s.start,s.w,.07,.13,oak);
 add(rail+Math.sign(s.x)*.1,storey/2+.87,0,.075,.07,Math.hypot(run,storey),oak,0,Math.atan2(storey,run));
}
