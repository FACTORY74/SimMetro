// Bake the supplied single-mesh pickup into separately rendered vehicle parts.
// Usage: node scripts/prepare-truck.js <path-to-truck.glb>
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const source=process.argv[2];
if(!source)throw Error('Provide the path to the truck GLB.');
const data=fs.readFileSync(source);
assert.equal(data.toString('ascii',0,4),'glTF');
assert.equal(data.readUInt32LE(4),2);
assert.equal(data.readUInt32LE(8),data.length);
const end=20+data.readUInt32LE(12);
const gltf=JSON.parse(data.toString('utf8',20,end)),binary=data.subarray(end+8);
assert.deepEqual(gltf.scenes[gltf.scene??0].nodes,[1]);
assert.deepEqual(gltf.nodes[1].children,[0]);
assert.equal(gltf.nodes[0].name,'car');
assert.equal(gltf.nodes[0].mesh,0);
// The source's node transforms only scale and position the asset; recenter it
// in the project instead of retaining the scene's arbitrary translation.
assert.ok(Math.abs(gltf.nodes[0].matrix[0]-.0254)<1e-8);
assert.ok(Math.abs(gltf.nodes[1].matrix[0]-.3937007784843445)<1e-8);
assert.equal(gltf.meshes.length,1);
assert.equal(gltf.meshes[0].primitives.length,1);
const primitive=gltf.meshes[0].primitives[0];
const positions=gltf.accessors[primitive.attributes.POSITION],normals=gltf.accessors[primitive.attributes.NORMAL];
const faces=gltf.accessors[primitive.indices],vertexView=gltf.bufferViews[positions.bufferView],indexView=gltf.bufferViews[faces.bufferView];
assert.equal(positions.componentType,5126);
assert.equal(normals.componentType,5126);
assert.equal(faces.componentType,5125);
assert.equal(positions.count,normals.count);
assert.equal(vertexView.byteStride,32);
assert.equal(normals.bufferView,positions.bufferView);
const vertices=Array.from({length:positions.count},(_,i)=>{
 const start=(vertexView.byteOffset??0)+i*vertexView.byteStride;
 return {
  position:[0,1,2].map(j=>binary.readFloatLE(start+(positions.byteOffset??0)+j*4)),
  normal:[0,1,2].map(j=>binary.readFloatLE(start+(normals.byteOffset??0)+j*4))
 };
});
const indices=Array.from({length:faces.count},(_,i)=>binary.readUInt32LE((indexView.byteOffset??0)+(faces.byteOffset??0)+i*4));

// Weld coincident vertices for connected-component detection; retain their
// original normals when exporting the parts.
const parents=vertices.map((_,i)=>i);
function find(i){return parents[i]===i?i:parents[i]=find(parents[i]);}
function join(a,b){a=find(a);b=find(b);if(a!==b)parents[b]=a;}
const points=new Map();
for(const [i,vertex] of vertices.entries()){
 const key=vertex.position.map(value=>value.toFixed(3)).join(',');
 if(points.has(key))join(i,points.get(key));else points.set(key,i);
}
for(let i=0;i<indices.length;i+=3){join(indices[i],indices[i+1]);join(indices[i],indices[i+2]);}
const components=new Map();
for(let i=0;i<indices.length;i+=3){
 const id=find(indices[i]);
 if(!components.has(id))components.set(id,{triangles:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
 const part=components.get(id),triangle=indices.slice(i,i+3);
 part.triangles.push(triangle);
 for(const index of triangle)for(let axis=0;axis<3;axis++){
  const value=vertices[index].position[axis];
  part.min[axis]=Math.min(part.min[axis],value);part.max[axis]=Math.max(part.max[axis],value);
 }
}
const wheels=[...components.values()].filter(part=>part.triangles.length>300&&
 part.max[0]-part.min[0]<11&&part.min[1]<2.1&&part.max[1]<29&&part.max[2]-part.min[2]>20);
assert.equal(wheels.length,4,'The supplied truck must have four separable wheels.');
const scale=.0355,ground=positions.min[1],centre=(positions.max[2]+positions.min[2])/2;
const convert=([x,y,z])=>[x*scale,(y-ground)*scale,(z-centre)*scale];

function surface(triangle){
 const p=triangle.map(index=>vertices[index].position);
 const a=p[1].map((value,i)=>value-p[0][i]),b=p[2].map((value,i)=>value-p[0][i]);
 const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const length=Math.hypot(...n);
 return {p,n:length?n.map(value=>value/length):n};
}
function isGlass(triangle){
 const {p,n}=surface(triangle);
 const front=p.every(([x,y,z])=>y>=45.4&&y<=60.2&&z>=43.4&&z<=58)&&n[2]>.45&&n[1]>.3;
 const side=p.every(([x,y,z])=>Math.abs(x)>=26&&Math.abs(x)<=29.4&&y>=45.7&&y<=58.6&&z>=22.4&&z<=44)&&Math.abs(n[0])>.9;
 const rear=p.every(([x,y,z])=>Math.abs(x)<=20.4&&y>=49.2&&y<=59.8&&z>=12.6&&z<=14.1)&&n[2]<-.9;
 return front||side||rear;
}
function bake(triangles,pivot=[0,0,0]){
 const selected=new Map(),output=[],faces=[];
 for(const triangle of triangles)for(const index of triangle){
  if(!selected.has(index)){
   const vertex=vertices[index],position=convert(vertex.position).map((value,axis)=>value-pivot[axis]);
   selected.set(index,output.length);output.push([...position,...vertex.normal]);
  }
  faces.push(selected.get(index));
 }
 assert.ok(output.length<65536);
 const bytes=Buffer.alloc(output.length*9+faces.length*2);
 output.forEach((v,i)=>{
  for(let j=0;j<3;j++)bytes.writeInt16LE(Math.round(v[j]*1000),i*9+j*2);
  for(let j=0;j<3;j++)bytes.writeInt8(Math.round(Math.max(-1,Math.min(1,v[j+3]))*127),i*9+6+j);
 });
 faces.forEach((index,i)=>bytes.writeUInt16LE(index,output.length*9+i*2));
 return {count:output.length,data:bytes.toString('base64')};
}
const body=[],glass=[],trim=[],grille=[];
for(const part of components.values()){
 if(wheels.includes(part))continue;
 if(part.triangles.length===92){trim.push(...part.triangles);continue;}
 for(const triangle of part.triangles){
  const front=triangle.every(index=>{
   const [x,y,z]=vertices[index].position;
   return Math.abs(x)<=23.5&&y>=26.8&&y<=39.8&&z>=97;
  });
  (isGlass(triangle)?glass:front?grille:body).push(triangle);
 }
}
assert.ok(glass.length>20,'The supplied truck must have recognisable cab windows.');
const output={
 body:bake(body),glass:bake(glass),trim:bake(trim),grille:bake(grille),
 radius:(wheels[0].max[1]-wheels[0].min[1])*scale/2,
 wheels:wheels.map(part=>{
  const centrePoint=part.min.map((value,i)=>(value+part.max[i])/2),pivot=convert(centrePoint);
  const tyre=[],rim=[];
  for(const triangle of part.triangles){
   const radial=triangle.map(index=>{
    const p=vertices[index].position;
    return Math.hypot(p[1]-centrePoint[1],p[2]-centrePoint[2]);
   });
   (Math.max(...radial)<10?rim:tyre).push(triangle);
  }
  return {position:pivot,tyre:bake(tyre,pivot),rim:bake(rim,pivot)};
 })
};
fs.writeFileSync(path.join('src','assets','vehicles','truck-mesh.js'),
 '// Generated by scripts/prepare-truck.js from the supplied truck GLB.\nexport const truckMesh='+JSON.stringify(output)+';\n');
