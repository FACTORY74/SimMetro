import {tinted} from '../../rendering/tinted.js';
import * as T from 'three';
import {aircraftPaint,flightNumber,airbusProfile} from '../../world/aircraft.js';

const white=0xf6f8fa,alloy=0xb7c1ca,slate=0x596577,dark=0x192336,tyre=0x1a1c21;
const css=c=>'#'+new T.Color(c).getHexString();

// Each half of the texture unwraps from keel to crown. The longitudinal
// coordinate is in metres and the vertical coordinate is arc length.
function livery(body,trim,registration,scale){
 const canvas=document.createElement('canvas');
 canvas.width=4096*scale;canvas.height=1536*scale;
 const c=canvas.getContext('2d'),navy=css(body),accent=css(trim);
 c.scale(scale,scale);
 c.fillStyle='#fcfdff';c.fillRect(0,0,4096,1536);
 for(const side of [-1,1]){
  c.save();
  c.translate(2048,side<0?384:1152);c.scale(-side*106,-112);
  for(const [dy,color] of [[.16,accent],[.055,'white'],[0,navy]]){
   c.beginPath();c.moveTo(-19,3.4);c.lineTo(-13,3.4);
   c.bezierCurveTo(-10,dy-1.2,-6,dy-1.35,2,dy-1.43);
   c.lineTo(16.8,dy-1.64);c.quadraticCurveTo(18.12,dy-1.73,18.82,-3.37);c.lineTo(19,-3.4);c.lineTo(-19,-3.4);
   c.fillStyle=color;c.fill();
  }
  const label=(value,z,y,size,width,color)=>{
   c.save();c.translate(z,y);c.scale(-side/106,-1/112);
   c.fillStyle=color;c.font='bold '+size+'px Arial';c.textAlign='center';
   c.fillText(value,0,0,width*106);c.restore();
  };
  label('A U R O R A',8.72,.72,118,7.58,navy);
  label('AIRBUS  A320',11.28,-.57,26,2.65,navy);
  label(registration,-9.22,.68,49,2.44,navy);
  label('320',14.38,-.74,20,.61,navy);
  function pane(x,y,w,h,r){
   c.beginPath();c.roundRect(x-w/2,y-h/2,w,h,r);
   c.fillStyle='#14273c';c.fill();c.lineWidth=.025;c.strokeStyle='#98a8b5';c.stroke();
   c.fillStyle='#536d88';c.fillRect(x-w*.38,y+.03,w*.76,.048);
  }
  for(let i=0;i<37;i++){
   const z=12.14-i*.646;
   if(Math.abs(z-.51)>.99)pane(z,.23,.255,.368,.108);
  }
  for(const z of [-12.46,.01,1.01,13.32]){
   const exit=Math.abs(z)<2;
   c.beginPath();c.roundRect(z-(exit?.34:.46),exit?-.43:-.99,exit?.68:.92,exit?1.24:2.12,.14);
   c.fillStyle='#f6f8fa';c.fill();c.strokeStyle='#617185';c.lineWidth=.023;c.stroke();
   pane(z,.25,exit?.23:.19,exit?.31:.224,.085);
   c.fillStyle='#b43a31';c.fillRect(z-.112,-.126,.224,.041);
   c.fillStyle='#344254';c.fillRect(z-.123,-.2,.247,.026);
  }
  // Three flight deck panes per side, wrapping right over the nose.
  for(const points of [
   [[16.15,3.116],[16.105,2.62],[15.94,2.046],[16.54,1.88],[16.729,2.55],[16.79,3.116]],
   [[15.899,1.961],[15.497,1.283],[16.08,1.124],[16.48,1.793]],
   [[15.414,1.254],[14.97,1.04],[15.137,.677],[15.998,1.065]]
  ]){
   c.beginPath();for(const p of points)c.lineTo(...p);c.closePath();
   c.fillStyle='#12243a';c.fill();c.strokeStyle='#65778a';c.lineWidth=.026;c.stroke();
  }
  c.strokeStyle='#a8b0bb';c.lineWidth=.012;
  for(const z of [17.37,14.23,-13.65]){
   c.beginPath();c.moveTo(z,-3.25);c.lineTo(z,3.25);c.stroke();
  }
  if(side<0)for(const z of [8.5,-7.8]){
   c.beginPath();c.roundRect(z-1.6,-2.07,3.2,1.27,.11);c.stroke();
  }
  c.restore();
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return map;
}

// Smooth longitudinal rings. The tail cone rises above the belly, while
// the nose rounds down in two stages at the windscreen and radome.
function cabin(){
 const stations=[
  [-18.785,4.52,.18,.18],[-18,4.53,.39,.39],[-16.1,4.54,.79,.72],
  [-14,4.39,1.31,1.18],[-12,4.13,1.72,1.64],[-10,3.91,1.927,1.97],
  [-8,3.84,1.975,2.07],[11.95,3.84,1.975,2.07],[13.4,3.84,1.94,2.05],
  [14.6,3.81,1.827,1.957],[15.45,3.732,1.65,1.797],
  [16.08,3.59,1.48,1.575],[16.8,3.335,1.241,1.186],
  [17.05,3.29,1.14,1.064],[17.6,3.31,.944,.89],[18.12,3.34,.717,.683],
  [18.51,3.37,.481,.466],[18.72,3.393,.263,.244],[18.785,3.4,.001,.001]
 ];
 const pos=[],uv=[],idx=[],n=40;
 for(const side of [-1,1])for(const [i,[z,y,w,h]] of stations.entries()){
  for(let j=0;j<=n;j++){
   const a=(j/n-.5)*Math.PI,k=pos.length/3,p=k-n-1;
   pos.push(side*w*Math.cos(a),y+h*Math.sin(a),z);
   uv.push(.5-side*z*106/4096,(side<0?.75:.25)+2*a*112/1536);
   if(i&&j){
    if(side>0)idx.push(p-1,p,k,k,k-1,p-1);
    else idx.push(p-1,k,p,k,p-1,k-1);
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 return g;
}

export function airbus(seed,textureScale=1){
 const {body,trim,registration}=aircraftPaint(seed);
 const group=new T.Group(),bank=new T.Group(),jet=new T.Group(),legs=[];
 const owned=group.userData.owned=[],materials=new Map(),fans=[];
 const wingY=2.54;
 group.add(bank);bank.position.y=wingY;bank.add(jet);jet.position.y=-wingY;
 function part(g,color,x=0,y=0,z=0,parent=jet){
  if(!materials.has(color)){
   const mat=new T.MeshStandardMaterial({color,roughness:.51,metalness:color===alloy?.36:.04});
   materials.set(color,mat);owned.push(mat);
  }
  const m=new T.Mesh(g,materials.get(color));
  owned.push(g);parent.add(m);m.position.set(x,y,z);return m;
 }
 const map=livery(body,trim,registration,textureScale),shell=cabin(),paint=new T.MeshStandardMaterial({map,roughness:.39});
 owned.push(map,shell,paint);jet.add(new T.Mesh(shell,paint));
 const oval=(x,y,z,w,h,d,color)=>{
  const mesh=part(new T.SphereGeometry(1,20,12),color,x,y,z);
  mesh.scale.set(w,h,d);return mesh;
 };
 const tube=(x,y,z,r,d,color,parent=jet)=>{
  const m=part(new T.CylinderGeometry(r,r,d,32),color,x,y,z,parent);
  m.rotation.x=Math.PI/2;return m;
 };
 function rod(a,b,r,color,parent=jet){
  const from=new T.Vector3(...a),to=new T.Vector3(...b);
  const m=part(new T.CylinderGeometry(r,r,from.distanceTo(to),10),color,...from.clone().lerp(to,.5).toArray(),parent);
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),to.sub(from).normalize());
 }
 const pos=[],colors=[];
 function quad(a,b,c,d,color){
  const rgb=new T.Color(color);
  for(const p of [a,b,c,a,c,d]){pos.push(...p);colors.push(rgb.r,rgb.g,rgb.b);}
 }
 function loft(rings,shade){
  for(let i=1;i<rings.length;i++){
   const a=rings[i-1],b=rings[i];
   for(let j=0;j<a.length;j++){
    const k=(j+1)%a.length;
    quad(a[j],b[j],b[k],a[k],shade(i,j));
   }
  }
 }
 // Wing stations run from the fuselage to each fence. Closely spaced
 // chord samples pick out the slat and flap hinge lines.
 function foil(side,sections){
  const profile=[[0,0],[.025,.32],[.114,.48],[.122,.48],[.34,.58],[.62,.4],
   [.727,.305],[.737,.305],[1,0],[.74,-.175],[.73,-.175],[.36,-.39],[.07,-.32]];
  const ribs=sections.map(([x,y,front,back,t])=>profile.map(([u,v])=>
   [x*side,y+t*v,front+u*(back-front)]));
  const tip=ribs.at(-1);
  for(let i=2;i<tip.length;i++)quad(tip[0],tip[i-1],tip[i],tip[0],alloy);
  loft(ribs,(i,j)=>
   j===2||j===6||j===9?slate:j<2||j===12?alloy:j===7?0xcbd2dc:0xe3e8ed);
 }
 function upright(side,sections,color){
  loft(sections.map(([x,y,front,back,w])=>[[0,0],[.19,1],[.7,.58],[.711,.57],[1,0],[.711,-.57],[.7,-.58],[.19,-1]]
   .map(([u,v])=>[side*x+w*v,y,front+u*(back-front)])),
   (i,j)=>i===sections.length-1?trim:j===2||j===5?slate:color);
 }
 upright(1,[[0,5.16,-7.18,-17.76,.28],[0,5.96,-9.31,-17.77,.25],
  [0,6.54,-10.28,-17.85,.218],[0,11.59,-15.32,-18.71,.08],[0,11.76,-15.52,-18.73,.003]],body);
 tube(0,4.52,-18.73,.181,.11,dark);
 oval(0,2.012,.12,2.41,.653,5.52,0xc7d0dc);
 oval(0,5.936,3.37,.091,.075,.121,0xda3528);
 rod([0,5.86,7.3],[0,6.29,7.19],.033,white);
 for(const side of [-1,1]){
  // Painted rising sun and sweep on the fin.
  const finX=y=>side*(.245-.027*(y-6));
  for(let j=0;j<36;j++){
   const p=a=>[finX(9.23+Math.sin(a)*.84),9.23+Math.sin(a)*.84,-14.98+Math.cos(a)*.84];
   const centre=[finX(9.23),9.23,-14.98];
   quad(centre,p(j*Math.PI/18),p((j+1)*Math.PI/18),centre,trim);
  }
  for(const d of [0,.39]){
   const stripe=(y,z)=>[finX(y+d)+side*.008,y+d,z];
   quad(stripe(7.07,-11.35-d),stripe(7.43,-11.72-d),stripe(9.07,-18.23),stripe(8.93,-18.218),d?white:trim);
  }
  foil(side,[[1.38,wingY,4.89,-3.82,.96],[2.42,2.6,4.24,-3.54,.818],
   [6.26,2.93,1.88,-3.56,.59],[11.9,3.42,-1.49,-4.53,.342],
   [17.01,4.02,-4.47,-5.93,.145]]);
  upright(side,[[17.01,3.36,-5.48,-5.92,.004],[17.01,4.02,-4.48,-5.96,.04],
   [17.01,4.88,-5.22,-6.12,.024],[17.01,4.96,-5.32,-6.14,.002]],body);
  oval(side*17.008,4.027,-4.47,.042,.069,.146,side>0?0xf1322e:0x18bf91);
  foil(side,[[.18,4.61,-11.84,-17.04,.48],[2.21,4.86,-13.3,-17.46,.369],
   [6.22,5.46,-16.42,-18.26,.054],[6.24,5.46,-16.49,-18.26,.002]]);
  for(const [x,y,z] of [[4.28,2.48,-3.1],[8.45,2.959,-3.66],[12.56,3.39,-4.49]]){
   oval(side*x,y,z,.15,.205,1.35,alloy);
  }
  // Pylon, rounded nacelle lip, intake liner, fan and exhaust plug.
  const {exhaust}=airbusProfile,x=side*exhaust.x,y=exhaust.y;
  upright(side,[[5.75,2.24,4.62,-.31,.24],[5.75,2.98,3.67,-.77,.19],
   [5.75,3.035,2.11,-.46,.04]],alloy);
  function drum(points,color){
   const g=new T.LatheGeometry(points.map(([r,z])=>new T.Vector2(r,z)),48);
   const mesh=part(g,color,x,y,0);mesh.rotation.x=Math.PI/2;
   mesh.material.side=T.DoubleSide;
  }
  drum([[.91,1.85],[1.06,2.27],[1.166,3.25],[1.185,4.6],[1.156,4.96]],body);
  drum([[1.156,4.96],[1.123,5.102],[1.064,5.171],[1,5.153],[.953,5.076],[.94,4.952]],alloy);
  drum([[.94,4.952],[.942,4.544]],slate);
  drum([[.895,1.842],[.925,2],[.968,2.046]],alloy);
  drum([[.506,1.041],[.73,1.505],[.771,2.171]],slate);
  tube(x,y,1.849,.919,.041,dark);
  tube(x,y,1.046,.512,.051,dark);
  drum([[.024,exhaust.z],[.245,.762],[.297,1.22]],alloy);
  tube(x,y,4.532,.96,.054,dark);
  const fan=new T.Group();jet.add(fan);fans.push(fan);fan.position.set(x,y,4.583);
  const blades=[];
  for(let j=0;j<28;j++){
   const point=(r,a,z)=>[r*Math.cos(a+j*Math.PI/14),r*Math.sin(a+j*Math.PI/14),z];
   const a=point(.19,0,0),b=point(.93,.19,.021),c=point(.93,.365,.098),d=point(.19,.188,.071);
   for(const p of [a,b,c,a,c,d])blades.push(...p);
  }
  const fanMesh=new T.BufferGeometry();
  fanMesh.setAttribute('position',new T.Float32BufferAttribute(blades,3));fanMesh.computeVertexNormals();
  part(fanMesh,0x475468,0,0,0,fan).material.side=T.DoubleSide;
  const cone=part(new T.ConeGeometry(.232,.279,28),0x273345,0,0,.162,fan);
  cone.rotation.x=Math.PI/2;
  rod([0,0,.311],[.128,.016,.158],.018,white,fan);
 }
 // Twin tyres on each leg. All gear coordinates are relative to the bay.
 for(const {x,z,r} of airbusProfile.gear){
  const pivot=new T.Group(),gear=new T.Group();
  jet.add(pivot);pivot.add(gear);legs.push(pivot);
  pivot.position.set(x,2.25,z);gear.position.set(-x,0,-z);
  const yy=r-pivot.position.y;
  rod([x,yy,z],[x,.25,z],.091,alloy,gear);
  rod([x,yy+.485,z],[x,.28,z],.131,slate,gear);
  rod([x,yy+.284,z],[x*.79,0,z-.81],.054,alloy,gear);
  for(const sign of [-1,1]){
   const cx=x+sign*r*.652;
   const wheel=part(new T.TorusGeometry(r*.72,r*.28,12,28),tyre,cx,yy,z,gear);
   wheel.rotation.y=Math.PI/2;
   rod([cx-r*.24,yy,z],[cx+r*.24,yy,z],r*.466,alloy,gear);
   rod([cx-r*.28,yy,z],[cx+r*.28,yy,z],r*.213,slate,gear);
  }
 }
 const surfaces=new T.BufferGeometry();
 surfaces.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 surfaces.setAttribute('color',new T.Float32BufferAttribute(colors,3));surfaces.computeVertexNormals();
 const finish=tinted(new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.49}));
 owned.push(surfaces,finish);jet.add(new T.Mesh(surfaces,finish));
 let retraction=0;
 function animate(dt,a,clearance){
  for(const fan of fans)fan.rotation.z+=dt*a.throttle*38;
  // Main legs fold inwards. The nose leg swings forward. Begin deploying
  // higher on descent so the wheels are down before contact.
  const extend=!a.airborne||clearance<(a.pitch<0?95:18);
  retraction=T.MathUtils.clamp(retraction+(extend?-1:1)*dt*.45,0,1);
  if(clearance<3)retraction=0;
  const angle=T.MathUtils.smoothstep(retraction,0,1)*Math.PI/2;
  for(const leg of legs){
   if(leg.position.x)leg.rotation.z=-Math.sign(leg.position.x)*angle;
   else leg.rotation.x=-angle;
   leg.visible=retraction<1;
  }
 }
 return {group,driver:{seat:{x:.57,y:4.49,z:13.32}},
  aircraft:{profile:airbusProfile,bank,animate,name:'Airbus A320',registration,number:flightNumber(seed,'AU')},
  colliders:[{x:0,z:0,w:3.95,d:37.57},...[-1,1].flatMap(side=>[
   {x:side*5.75,z:3.1,w:2.4,d:4.16},{x:side*3.795,z:-1.9,w:1.31,d:1.13}])]};
}
