import {treeTypes} from './tree-types.js';
import {trunkBase} from './trees.js';
import {rng} from './world.js';

// A model uses one vertex-coloured triangle stream for wood and foliage.
// Local Y=0 is the soil line. Root flares extend below it on sloping ground.
// The simplified form is for the middle distance. It draws the same random
// sequence, so each leaf mass keeps its place when a tree changes level.
export function treeMesh(species,variant=0,simple=false){
 const positions=[],colors=[],random=rng(7201+variant*397);
 const tau=2*Math.PI,cos=Math.cos,sin=Math.sin;
 const birch=species==='birch',willow=species==='willow',pine=species==='conifer';
 const {diameter,fork,top:height,bark,leaves:leaf}=treeTypes[species];
 function face(a,b,c,color){
  positions.push(...a,...b,...c);colors.push(color);
 }
 function join(bottom,top,color){
  for(let i=0;i<bottom.length;i++){
   const next=(i+1)%bottom.length;
   if(bottom[i]!==bottom[next])face(bottom[i],top[i],bottom[next],color);
   if(top[i]!==top[next])face(top[i],top[next],bottom[next],color);
  }
 }
 function ring(n,point){return Array.from({length:n},(_,i)=>point(tau*i/n,i));}
 function limb(a,b,r0,r1,n=5,color=bark){
  // Only the trunk is thick enough to see from a distance.
  if(simple){if(r0<diameter*.36)return;n=4;}
  // Orient the two end rings perpendicular to the limb.
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
  const turn=Math.atan2(dz,dx),tilt=Math.atan2(Math.hypot(dx,dz),dy);
  const section=(p,r)=>ring(n,t=>{
   const u=r*cos(t),v=r*sin(t);
   return [p[0]+u*cos(tilt)*cos(turn)-v*sin(turn),p[1]-u*sin(tilt),p[2]+u*cos(tilt)*sin(turn)+v*cos(turn)];
  });
  join(section(a,r0),section(b,r1),color);
 }
 const foot=[0,trunkBase.bottom,0],base=[0,trunkBase.top,0],joint=[0,fork,0],top=[0,height,0];
 limb(foot,base,diameter*trunkBase.lowerRadius,diameter*trunkBase.upperRadius,8);
 limb(base,joint,diameter*trunkBase.upperRadius,diameter*.37,8);
 limb(joint,top,diameter*.37,.07,8);
 for(let i=0;i<5;i++){
  const a=tau*i/5+.32*random();
  limb([0,.77,0],[diameter*cos(a),-.24,diameter*sin(a)],diameter*.34,.07,5);
 }
 if(birch)for(let i=0;i<11;i++){
  const y=.55+i*.32,a=i*2.4,r=.175-.01*y;
  limb([r*cos(a),y,r*sin(a)],[r*cos(a+.9),y+.06,r*sin(a+.9)],.036,.013,4,0x514635);
 }
 const trunkTriangles=colors.length;
 // Every second point (or four of seven) of a ring, when simplified.
 const thin=points=>!simple?points:points.length===7?[points[0],points[2],points[3],points[5]]:points.filter((_,i)=>i%2===0);
 // Uneven rings create broad, overlapping leaf clusters with darker undersides.
 function cluster(x,y,z,w,h,d,tone){
  const n=7,phase=random()*tau;
  const layer=(dy,r,shift)=>ring(n,a=>{
   const size=r*(.82+random()*.31);
   return [x+w*size*cos(a+phase+shift),y+h*(dy+(random()-.5)*.27),z+d*size*sin(a+phase+shift)];
  });
  const lower=layer(-.31,1,0),upper=layer(.46,.87,.34),bottom=[x,y-h*.9,z],tip=[x+.14*w,y+h,z];
  if(simple){
   const ring=thin(lower);
   join(Array(ring.length).fill(bottom),ring,leaf[0]);
   join(ring,Array(ring.length).fill(tip),leaf[tone]);
   return;
  }
  join(Array(n).fill(bottom),lower,leaf[0]);
  join(lower,upper,leaf[tone]);
  join(upper,Array(n).fill(tip),leaf[Math.min(tone+1,2)]);
 }

 // A tier of outward branches, each carrying its own irregular leaf mass.
 function boughs(count,start,y,spread,w,h,phase=0){
  for(let i=0;i<count;i++){
   const angle=phase+tau*(i+.23*random())/count,l=spread*(.85+.2*random());
   const x=l*cos(angle),z=l*sin(angle),endY=y+(random()-.5)*h*.66;
   const elbow=[x*.48,(start+endY)/2-.2,z*.48];
   limb([0,start,0],elbow,diameter*.21,diameter*.125);
   limb(elbow,[x,endY,z],diameter*.13,.036);
   cluster(x,endY,z,w,h,w,i%4===0?2:1);
  }
 }

 if(species==='cypress'){
  // Overlapping upright sprays taper to a single narrow spire.
  for(let i=0;i<4;i++){
   const y=1.05+i*2,r=1.25-i*.17;
   const skirt=thin(ring(11,a=>[r*cos(a),y+random()*.55,r*sin(a)]));
   const shoulder=thin(ring(11,a=>[r*.79*cos(a+.17),y+1.8+random()*.45,r*.79*sin(a+.17)])),m=skirt.length;
   join(Array(m).fill([0,y-.18,0]),skirt,leaf[0]);
   join(skirt,shoulder,leaf[i%2]);join(shoulder,Array(m).fill([0,y+4.1,0]),leaf[1]);
  }
 }else if(species==='poplar'){
  // Long, ascending branches follow the central leader.
  for(let i=0;i<11;i++){
   const a=i*2.4+random()*.4,y=4.25+i*.75,r=.52+.35*sin(Math.PI*i/10);
   const x=r*cos(a),z=r*sin(a);
   limb([0,y-2.12,0],[x,y,z],.1,.045);
   cluster(x,y,z,.91,2.44,.91,i%3?1:2);
  }
  cluster(0,12.45,0,.94,2.15,.94,1);
 }else if(species==='scots-pine'){
  // Leave the reddish bole exposed below a broken, flat-topped canopy.
  boughs(4,fork,7.65,2.2,1.43,.83);
  boughs(5,7.15,9.47,1.97,1.58,1.06,1.15);
  cluster(0,10.35,0,1.82,1.03,1.66,1);
 }else if(species==='cherry'){
  boughs(6,fork,3.68,1.79,1.18,1.04);
  boughs(4,2.53,4.52,1.07,1.29,1.07,.8);
  cluster(0,4.9,0,1.28,1,1.25,1);
 }else if(species==='beech'){
  boughs(7,fork,5.48,2.45,1.88,2.05);
  boughs(6,4.7,7.92,2.1,1.93,2.31,.6);
  cluster(0,9.69,0,2.53,2.24,2.59,1);
 }else if(species==='maple'){
  boughs(5,fork,4.32,1.95,1.42,1.38);
  boughs(4,3.42,5.92,1.31,1.54,1.76,.72);
  cluster(0,6.41,0,1.58,1.62,1.48,2);
 }else if(pine){
  // Overlapping skirts with a jagged fringe and a recessed dark underside.
  const tiers=7,n=16;
  for(let i=0;i<tiers;i++){
   const f=i/(tiers-1),y=2+7.9*f,r=2.32-1.52*f,phase=i*2.4+random();
   const rim=ring(n,(a,k)=>{
    const l=r*(k%2 ? .78:1)*(.93+.14*random());
    return [l*cos(a+phase),y+(k%2 ? .22:-.2)-random()*.28,l*sin(a+phase)];
   });
   const shoulder=ring(n,a=>[.58*r*cos(a+phase+.09),y+1.36+random()*.26,.58*r*sin(a+phase+.09)]);
   const edge=thin(rim),upper=thin(shoulder),m=edge.length;
   join(Array(m).fill([0,y+.18,0]),edge,leaf[0]);
   join(edge,upper,leaf[i<2?0:1]);join(upper,Array(m).fill([0,y+3.9-1.05*f,0]),leaf[i>=4?2:1]);
  }
 }else if(willow){
  cluster(0,6.2,0,2.85,1.8,2.82,1);
  const count=9;
  for(let i=0;i<count;i++){
   const a=tau*i/count,l=2.38+random()*.42,y=5.35+random()*.8;
   const elbow=[1.26*cos(a),y-.66,1.26*sin(a)],end=[l*cos(a),y,l*sin(a)];
   limb(joint,elbow,.225,.14);limb(elbow,end,.15,.069);
   cluster(...end,1.32,1.32,1.32,i%3===0?2:1);
   const strands=4;
   for(let j=0;j<strands;j++){
    const t=a+(j-(strands-1)/2)*(.165),r=l+.5+random()*.45;
    const w=.27+random()*.31,low=.78+random()*2.15;
    const bend=ring(5,b=>[r*cos(t)+w*cos(b),y-1.38,(r*sin(t))+w*sin(b)]);
    const start=Array(5).fill([(l-.15)*cos(t),y+.45,(l-.15)*sin(t)]);
    const sway=.22*random()-.11;
    const tip=Array(5).fill([(r+.18)*cos(t+sway),low,(r+.18)*sin(t+sway)]);
    const fringe=ring(5,b=>[(r+.24)*cos(t)+w*.51*cos(b),low+.56,(r+.24)*sin(t)+w*.51*sin(b)]);
    if(simple){
     const corners=[bend[0],bend[2],bend[3]];
     join(tip.slice(0,3),corners,leaf[j%2]);join(corners,start.slice(0,3),leaf[1+i%2]);
    }else{
     join(tip,fringe,leaf[1]);join(fringe,bend,leaf[j%2]);
     join(bend,start,leaf[1+i%2]);
    }
   }
  }
 }else{
  const count=birch?8:10;
  for(let i=0;i<count;i++){
   const a=i*2.4+random()*.43,f=i/count;
   const l=(birch?1.23:2.57)*(1-.38*f)*(.88+.24*random());
   const y=(birch?5.6:4.7)+(birch?3.8:2.63)*f+random()*.42;
   const end=[l*cos(a),y,l*sin(a)],elbow=[.61*end[0],y-1.26,.61*end[2]];
   const r=diameter*(.22-.09*f);
   limb([0,fork-.48+f*2.85,0],elbow,r,r*.66);
   limb(elbow,end,r*.7,.047);
   const w=(birch?1.06:1.87)*(.9+random()*.22);
   cluster(...end,w,birch?1.69:1.65,w,i%4===0?2:1);
  }
  cluster(0,birch?9.12:7.47,0,birch?1.27:2.36,birch?1.98:1.85,birch?1.38:2.21,1);
 }
 return {positions,colors,trunkTriangles};
}
