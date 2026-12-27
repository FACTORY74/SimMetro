import * as T from 'three';

export function createJourneyOverlay(height){
 const group=new T.Group(),width=.65;
 const red=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({color:0xff3434,side:T.DoubleSide,depthWrite:false}));
 const green=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({color:0x26ff55,side:T.DoubleSide,depthWrite:false}));
 for(const mesh of [red,green]){mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=10;group.add(mesh);}
 const tracks=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x40bfff,depthWrite:false}));
 const occupied=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffa126,depthWrite:false}));
 for(const lines of [tracks,occupied]){lines.frustumCulled=false;lines.visible=false;lines.renderOrder=11;group.add(lines);}
 let redPoints=[],greenPoints=[];
 function writePoint(attribute,index,point,neighbour){
  const dx=neighbour.x-point.x,dz=neighbour.z-point.z,length=Math.hypot(dx,dz)||1;
  const x=-dz/length*width,z=dx/length*width,y=height(point.x,point.z)+.35;
  attribute.setXYZ(index*2,point.x+x,y,point.z+z);
  attribute.setXYZ(index*2+1,point.x-x,y,point.z-z);
 }
 function build(mesh,points){
  mesh.geometry.dispose();mesh.geometry=new T.BufferGeometry();mesh.visible=points.length>=2;
  if(!mesh.visible)return;
  const attribute=new T.BufferAttribute(new Float32Array(points.length*6),3),indices=[];
  for(let i=0;i<points.length;i++){
   const before=points[Math.max(0,i-1)],after=points[Math.min(points.length-1,i+1)];
   const direction={x:points[i].x+after.x-before.x,z:points[i].z+after.z-before.z};
   writePoint(attribute,i,points[i],direction);
   if(i){const a=(i-1)*2,b=i*2;indices.push(a,a+1,b,a+1,b+1,b);}
  }
  mesh.geometry.setAttribute('position',attribute);mesh.geometry.setIndex(indices);
 }
 function endpoint(mesh,points,index,point){
  if(!mesh.visible)return;
  const neighbour=points[index===0?1:index-1],attribute=mesh.geometry.getAttribute('position');
  // Keep the vertex order consistent with the direction used for the strip.
  const direction=index===0?neighbour:{x:2*point.x-neighbour.x,z:2*point.z-neighbour.z};
  writePoint(attribute,index,point,direction);attribute.needsUpdate=true;
 }
 function buildLines(lines,segments){
  const coordinates=new Float32Array(segments.length*6);
  for(const [i,[x1,z1,x2,z2]] of segments.entries()){
   coordinates.set([x1,height(x1,z1)+.5,z1,x2,height(x2,z2)+.5,z2],i*6);
  }
  lines.geometry.dispose();lines.geometry=new T.BufferGeometry();
  lines.geometry.setAttribute('position',new T.BufferAttribute(coordinates,3));lines.visible=segments.length>0;
 }
 return {
  group,
  set(route,vehicle){
   redPoints=route.red;greenPoints=route.green;
   build(red,redPoints);build(green,greenPoints);
   this.move(vehicle);
  },
  move(vehicle){
   if(redPoints.length>=2)endpoint(red,redPoints,redPoints.length-1,vehicle);
   if(greenPoints.length>=2)endpoint(green,greenPoints,0,vehicle);
  },
  debug(data){buildLines(tracks,data.tracks);buildLines(occupied,data.occupied);},
  clearRoute(){red.visible=green.visible=false;redPoints=[];greenPoints=[];},
  clear(){red.visible=green.visible=tracks.visible=occupied.visible=false;redPoints=[];greenPoints=[];},
  rebase(origin){group.position.set(-origin.x,-origin.y,-origin.z);}
 };
}
