// Bake the supplied Jeep into independently controlled vehicle parts.
// Usage: node scripts/prepare-jeep.js <path-to-jeep.glb>
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const source=process.argv[2];
if(!source)throw Error('Provide the path to the Jeep GLB.');
const data=fs.readFileSync(source);
assert.equal(data.toString('ascii',0,4),'glTF');
assert.equal(data.readUInt32LE(4),2);
assert.equal(data.readUInt32LE(8),data.length);
const end=20+data.readUInt32LE(12);
const gltf=JSON.parse(data.toString('utf8',20,end)),binary=data.subarray(end+8);
assert.equal(gltf.nodes[0].name,'Generic');
assert.equal(gltf.nodes[0].mesh,0);
assert.equal(gltf.meshes[0].primitives.length,8);
assert.ok(gltf.nodes[0].scale.every(value=>Math.abs(value-.0254)<1e-8));

const scale=.0254*.46,ground=.029,centre=.1076;
const convert=([x,y,z])=>[-z,y-ground,x+centre];
const parts=new Map(),wheels=[[],[],[],[]],tyres=[];
function accessor(index,type,componentType){
 const a=gltf.accessors[index],view=gltf.bufferViews[a.bufferView];
 assert.equal(a.type,type);assert.equal(a.componentType,componentType);
 assert.equal(view.byteStride,undefined);
 const length=type==='VEC3'?3:1,size=componentType===5126?4:2;
 return Array.from({length:a.count},(_,i)=>Array.from({length},(_,j)=>{
  const offset=(view.byteOffset??0)+(a.byteOffset??0)+(i*length+j)*size;
  return componentType===5126?binary.readFloatLE(offset):binary.readUInt16LE(offset);
 }));
}
function append(key,vertices,triangles){
 if(!parts.has(key))parts.set(key,{vertices:[],indices:[]});
 const part=parts.get(key),selected=new Map();
 for(const triangle of triangles)for(const index of triangle){
  if(!selected.has(index)){selected.set(index,part.vertices.length);part.vertices.push(vertices[index]);}
  part.indices.push(selected.get(index));
 }
}
for(const primitive of gltf.meshes[0].primitives){
 const positions=accessor(primitive.attributes.POSITION,'VEC3',5126).map(p=>p.map(value=>value*scale));
 const normals=accessor(primitive.attributes.NORMAL,'VEC3',5126);
 assert.equal(positions.length,normals.length);
 const vertices=positions.map((position,i)=>({position:convert(position),normal:[-normals[i][2],normals[i][1],normals[i][0]]}));
 const indices=accessor(primitive.indices,'SCALAR',5123).map(([index])=>index);
 const parents=positions.map((_,i)=>i),find=i=>parents[i]===i?i:parents[i]=find(parents[i]);
 const join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parents[b]=a;};
 const welded=new Map();
 for(const [i,position] of positions.entries()){
  const key=position.map(value=>value.toFixed(3)).join(',');
  if(welded.has(key))join(i,welded.get(key));else welded.set(key,i);
 }
 for(let i=0;i<indices.length;i+=3){join(indices[i],indices[i+1]);join(indices[i],indices[i+2]);}
 const components=new Map();
 for(let i=0;i<indices.length;i+=3){
  const triangle=indices.slice(i,i+3),id=find(triangle[0]);
  if(!components.has(id))components.set(id,{triangles:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
  const component=components.get(id);component.triangles.push(triangle);
  for(const index of triangle)for(let axis=0;axis<3;axis++){
   component.min[axis]=Math.min(component.min[axis],positions[index][axis]);
   component.max[axis]=Math.max(component.max[axis],positions[index][axis]);
  }
 }
 for(const component of components.values()){
  const {min,max,triangles}=component;
  if(primitive.material===3&&min[1]>=0&&max[1]<.96&&
   (min[0]>.7&&max[0]<1.8||min[0]>-1.8&&max[0]<-.7)&&
   (min[2]>.69||max[2]<-.69)){
   const wheel=(min[0]>0?0:2)+(min[2]>0?0:1);
   wheels[wheel].push({vertices,triangles});
   if(triangles.length===1152)tyres[wheel]={min,max};
  }else if(primitive.material===0&&(triangles.length===750||triangles.length===170)&&
   min[0]>0&&max[0]<.24&&min[2]<-.2&&max[2]<0){
   append('steering',vertices,triangles);
  }else if(primitive.material===0&&(triangles.length===184||triangles.length===140)&&
   min[0]>-.9&&max[0]<0&&min[1]>.9){
   append('seats',vertices,triangles);
  }else append(['body','metal','trim','dark','tails','heads','indicators','glass'][primitive.material],vertices,triangles);
 }
}
assert.equal(gltf.nodes[7].name,'VehiclesVehicleJeepFliss');
const detail=gltf.meshes[gltf.nodes[7].mesh].primitives[0];
const detailPositions=accessor(detail.attributes.POSITION,'VEC3',5126).map(p=>convert(p.map(value=>value*scale)));
const detailNormals=accessor(detail.attributes.NORMAL,'VEC3',5126);
const detailIndices=accessor(detail.indices,'SCALAR',5123).map(([index])=>index);
const detailVertices=detailPositions.map((position,i)=>({position,normal:[-detailNormals[i][2],detailNormals[i][1],detailNormals[i][0]]}));
const detailTriangles=[];
for(let i=0;i<detailIndices.length;i+=3)detailTriangles.push(detailIndices.slice(i,i+3));
append('body',detailVertices,detailTriangles);
assert.equal(tyres.filter(Boolean).length,4,'The Jeep must have four separable tyres.');
assert.ok(parts.has('steering')&&parts.has('seats'),'The Jeep must have a steering wheel and seats.');
const wheelPositions=tyres.map(({min,max})=>convert(min.map((value,i)=>(value+max[i])/2)));
for(const axle of [0,2]){
 const z=(wheelPositions[axle][2]+wheelPositions[axle+1][2])/2;
 wheelPositions[axle][2]=wheelPositions[axle+1][2]=z;
}
for(const [i,components] of wheels.entries())for(const component of components)
 append(`wheel${i}`,component.vertices,component.triangles);
const steeringPosition=[.4845,1.392,.205],steeringAngle=.45;
function bake(part,pivot=[0,0,0],angle=0){
 assert.ok(part.vertices.length<65536);
 const bytes=Buffer.alloc(part.vertices.length*9+part.indices.length*2);
 const rotate=([x,y,z])=>[x,y*Math.cos(angle)+z*Math.sin(angle),-y*Math.sin(angle)+z*Math.cos(angle)];
 part.vertices.forEach((v,i)=>{
  const position=rotate(v.position.map((value,axis)=>value-pivot[axis])),normal=rotate(v.normal);
  for(let j=0;j<3;j++)bytes.writeInt16LE(Math.round(position[j]*1000),i*9+j*2);
  for(let j=0;j<3;j++)bytes.writeInt8(Math.round(Math.max(-1,Math.min(1,normal[j]))*127),i*9+6+j);
 });
 part.indices.forEach((index,i)=>bytes.writeUInt16LE(index,part.vertices.length*9+i*2));
 return {count:part.vertices.length,data:bytes.toString('base64')};
}
const output={};
for(const [key,part] of parts){
 const wheel=/^wheel(\d)$/.exec(key);
 output[key]=bake(part,wheel?wheelPositions[Number(wheel[1])]:key==='steering'?steeringPosition:[0,0,0],key==='steering'?steeringAngle:0);
}
output.wheelPositions=wheelPositions;
output.radius=(tyres[0].max[1]-tyres[0].min[1])/2;
output.steeringPosition=steeringPosition;
output.steeringAngle=steeringAngle;
fs.writeFileSync(path.join('src','assets','vehicles','jeep-mesh.js'),
 '// Generated by scripts/prepare-jeep.js from the supplied Jeep GLB.\nexport const jeepMesh='+JSON.stringify(output)+';\n');
