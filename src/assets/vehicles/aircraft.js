import {tinted} from '../../rendering/tinted.js';
import * as T from 'three';
import {aircraftPaint,flightNumber,skyhawk} from '../../world/aircraft.js';

// Side projections wrap the livery, glazing and lettering around the shell.
// Draw both sides so the registration reads correctly from either direction.
function skin(body,trim,registration){
 const canvas=document.createElement('canvas');
 canvas.width=2048;canvas.height=1024;
 const ctx=canvas.getContext('2d');
 const css=c=>'#'+new T.Color(c).getHexString();
 const white='#faf9f5',ink=css(body),gold=css(trim);
 for(const side of [-1,1]){
  ctx.save();
  ctx.translate(side<0?1408:640,side<0?512:1024);
  ctx.scale(-side*256,-230);
  ctx.fillStyle=white;ctx.fillRect(-5.5,0,8,2.22);
  // Pinstripes sweep up into the base of the fin.
  for(const [offset,color] of [[.118,ink],[.095,white],[.08,gold],[.018,white],[0,ink]]){
   ctx.beginPath();ctx.moveTo(-5.4,1.53+offset);
   ctx.bezierCurveTo(-3.4,1.26+offset,-.8,1.02+offset,2.46,.98+offset);
   ctx.lineTo(2.46,.1);ctx.lineTo(-5.4,.1);
   ctx.fillStyle=color;ctx.fill();
  }
  function windowPane(){
   ctx.save();ctx.clip();
   ctx.clearRect(-5.5,0,8,2.22);
   ctx.restore();
   ctx.strokeStyle='#17242b';ctx.lineWidth=.022;ctx.stroke();
  }
  ctx.lineJoin='round';
  ctx.beginPath();ctx.roundRect(-.62,.69,1.04,1.22,.08);
  ctx.lineWidth=.009;ctx.strokeStyle='#566364';ctx.stroke();
  ctx.beginPath();ctx.roundRect(-.55,1.32,.88,.525,.065);windowPane();
  ctx.beginPath();ctx.moveTo(-.79,1.32);ctx.lineTo(-1.57,1.36);
  ctx.bezierCurveTo(-1.76,1.38,-1.35,1.8,-.8,1.83);
  ctx.quadraticCurveTo(-.71,1.84,-.71,1.75);ctx.lineTo(-.71,1.4);
  ctx.quadraticCurveTo(-.71,1.32,-.79,1.32);windowPane();
  // Windscreen and wraparound rear window.
  ctx.beginPath();ctx.moveTo(.667,2.028);
  ctx.bezierCurveTo(.691,1.893,.778,1.66,.91,1.55);
  ctx.quadraticCurveTo(1.004,1.478,1.132,1.56);
  ctx.lineTo(1.132,2.14);ctx.lineTo(.667,2.14);
  ctx.closePath();windowPane();
  ctx.beginPath();ctx.moveTo(-1.99,1.52);ctx.lineTo(-1.18,1.89);
  ctx.lineTo(-1.18,1.98);ctx.lineTo(-1.99,1.98);ctx.closePath();windowPane();
  ctx.beginPath();ctx.moveTo(1.163,.55);ctx.lineTo(1.19,1.22);
  ctx.bezierCurveTo(1.205,1.35,1.312,1.405,1.19,1.59);
  ctx.moveTo(1.19,1.19);ctx.lineTo(2.24,1.105);
  if(side>0){
   ctx.roundRect(1.415,1.422,.251,.08,.025);
   ctx.moveTo(1.467,1.442);ctx.lineTo(1.612,1.442);
  }
  ctx.moveTo(-5,1.1);ctx.lineTo(-5,1.55);
  ctx.strokeStyle='#647074';ctx.lineWidth=.008;ctx.stroke();
  ctx.fillStyle='#687177';
  for(let z=1.23;z<2.23;z+=.095){
   ctx.beginPath();ctx.arc(z,1.215-.081*(z-1.19),.008,0,2*Math.PI);ctx.fill();
  }
  ctx.translate(-2.35,1.036);ctx.rotate(-.105);ctx.scale(-side/256,-1/256);
  ctx.font='italic bold 68px sans-serif';ctx.fillStyle=white;
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(registration,0,0,315);
  ctx.restore();
 }
 const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return map;
}

// One pass of corner cutting rounds the station transitions without
// overshooting the control cage at the spinner or tail.
function subdivide(points){
 const result=[points[0]];
 for(let i=1;i<points.length;i++){
  for(const t of [.25,.75])result.push(points[i-1].map((a,j)=>a+(points[i][j]-a)*t));
 }
 result.push(points.at(-1));
 return result;
}

function fuselage(group,owned,body,trim,registration){
 // Station: longitudinal position, half width, belly, shoulder, roof.
 const stations=[
  [-5.29,.006,1.33,1.38,1.43],[-5.08,.085,1.23,1.36,1.48],
  [-4.55,.13,1.16,1.34,1.49],[-3.3,.227,.924,1.29,1.5],
  [-2.4,.34,.73,1.26,1.53],[-2.05,.414,.655,1.25,1.56],
  [-1.73,.477,.58,1.245,1.71],[-1.1,.548,.506,1.235,1.98],
  [-.82,.575,.48,1.23,2.035],[-.4,.59,.474,1.23,2.045],
  [.27,.59,.486,1.23,2.09],[.49,.589,.49,1.24,2.116],
  [.58,.585,.493,1.244,2.09],[.655,.584,.496,1.245,2.028],
  [.814,.574,.5,1.25,1.846],[1.05,.563,.51,1.26,1.619],
  [1.126,.552,.52,1.264,1.58],[1.2,.55,.525,1.27,1.573],
  [1.58,.532,.54,1.264,1.543],[1.99,.505,.583,1.24,1.508],
  [2.136,.475,.633,1.223,1.472],[2.228,.442,.713,1.21,1.413],
  [2.283,.37,.79,1.19,1.332],[2.306,.18,.989,1.174,1.268],
  [2.31,.001,1.15,1.16,1.17]
 ];
 const vertices=[],uv=[],indices=[],sections=subdivide(stations);
 for(const side of [-1,1]){
  for(const [i,[z,w,b,h,t]] of sections.entries()){
   const ring=subdivide([[0,b],[.4,b+.03*(h-b)],[.72,b+.13*(h-b)],[.91,b+.34*(h-b)],
    [.98,b+.62*(h-b)],[1,h],[.975,h+.32*(t-h)],[.922,h+.68*(t-h)],
    [.858,h+.88*(t-h)],[.74,h+.965*(t-h)],[.46,t-.006],[0,t]]);
   for(const [j,[u,y]] of ring.entries()){
    const k=vertices.length/3,p=k-ring.length;
    // Curve the windscreen back around both pillars. Keep the lower
    // cowling and door sill on their original longitudinal stations.
    const wrap=T.MathUtils.smoothstep(z,.28,.67)*(1-T.MathUtils.smoothstep(z,1.13,1.62));
    const inset=.145*u*u*wrap*T.MathUtils.smoothstep(y,1.22,1.57);
    vertices.push(side*w*u,y,z-inset);
    uv.push(side<0?(z+5.5)/8:(2.5-z)/8,(side<0?.5:0)+y*230/1024);
    if(i&&j){
     if(side>0)indices.push(p-1,p,k,k,k-1,p-1);
     else indices.push(p-1,k,p,k,p-1,k-1);
    }
   }
  }
 }
 const shell=new T.BufferGeometry();
 shell.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 shell.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 shell.setIndex(indices);shell.computeVertexNormals();
 const map=skin(body,trim,registration);
 const paint=new T.MeshStandardMaterial({map,alphaTest:.5,roughness:.44,side:T.DoubleSide});
 // The paint cutouts expose a thin inset canopy. Keeping transparency off
 // the painted shell lets the seats and opposite window frames occlude it.
 const glass=new T.MeshPhongMaterial({color:0x537183,transparent:true,opacity:.38,
  shininess:95,specular:0xcedfe9,depthWrite:false});
 const canopy=new T.Mesh(shell,glass);
 canopy.scale.setScalar(.994);canopy.position.y=.0075;
 canopy.userData.noShadow=true;
 group.add(new T.Mesh(shell,paint),canopy);owned.push(shell,map,paint,glass);
}

// Cessna 172, metres from the ground, with the cabin centred at Z=0.
export function cessna(seed){
 const {body,trim,registration}=aircraftPaint(seed);
 const white=0xf5f4eb,rubber=0x21232a,metal=0xa4afb3;
 // The outer transform stays at wheel level for terrain alignment. Bank
 // the entire model about the longitudinal axis through the wing roots.
 const wingHeight=2.066;
 const root=new T.Group(),bank=new T.Group(),group=new T.Group();
 const owned=root.userData.owned=[];
 root.add(bank);
 bank.position.y=wingHeight;
 bank.add(group);
 group.position.y=-wingHeight;
 const positions=[],colors=[];
 function quad(a,b,c,d,color){
  const tint=new T.Color(color);
  for(const point of [a,b,c,a,c,d]){
   positions.push(...point);colors.push(tint.r,tint.g,tint.b);
  }
 }
 // Join successive cross sections. Each face can have its own paint.
 function loft(sections,paint){
  for(let i=1;i<sections.length;i++){
   const a=sections[i-1],b=sections[i];
   for(let j=0;j<a.length;j++){
    const k=(j+1)%a.length;
    quad(a[j],b[j],b[k],a[k],paint(i,j));
   }
  }
 }
 const materials=new Map();
 function part(geometry,color,x,y,z,parent=group){
  if(!materials.has(color)){
   const mat=new T.MeshStandardMaterial({color,roughness:.56});
   materials.set(color,mat);owned.push(mat);
  }
  const mesh=new T.Mesh(geometry,materials.get(color));
  mesh.position.set(x,y,z);parent.add(mesh);owned.push(geometry);
  return mesh;
 }
 function rod(from,to,r,color){
  const a=new T.Vector3(...from),b=new T.Vector3(...to);
  const mesh=part(new T.CylinderGeometry(r,r,a.distanceTo(b),8),color,...a.clone().lerp(b,.5).toArray());
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize());
 }
 function wheel(x,z,r){
  part(new T.TorusGeometry(r*.73,r*.27,8,24),rubber,x,r,z).rotation.y=Math.PI/2;
  part(new T.CylinderGeometry(r*.52,r*.52,r*.52,16),white,x,r,z).rotation.z=Math.PI/2;
  rod([x-.07,r,z],[x+.07,r,z],r*.22,metal);
 }
 fuselage(group,owned,body,trim,registration);
 function oval(x,y,z,w,h,d,color,parent=group){
  const mesh=part(new T.SphereGeometry(1,20,12),color,x,y,z,parent);
  mesh.scale.set(w,h,d);return mesh;
 }
 for(const side of [-1,1]){
  // Front bucket seats, headrests and rear bench backs.
  const seat=0xb29a7f;
  oval(side*.26,1.205,-.21,.226,.362,.084,seat).rotation.x=-.145;
  oval(side*.26,1.587,-.267,.148,.109,.059,seat);
  oval(side*.224,1.17,-1.06,.227,.358,.082,seat).rotation.x=-.17;
  // Camber, rounded leading edge, trailing hinge and rolled wingtips.
  function wing(stations,y){
   // Sample both surfaces closely around the rounded leading edge.
   const chord=[0,.015,.04,.08,.16,.25,.35,.5,.65,.77,.78,.9,1];
   const profile=[];
   for(const face of [1,-1]){
    for(const u of face===1?chord:chord.slice(1,-1).reverse()){
     const t=5*(.2969*Math.sqrt(u)-.126*u-.3516*u*u+.2843*u**3-.1036*u**4);
     const camber=y>2?.14*(1-(u-.4)**2/(u<.4?.16:.36)):0;
     profile.push([u,camber+face*t]);
    }
   }
   const sections=stations.map(([x,back,front,rise,thickness])=>
    profile.map(([u,v])=>[side*x,y+rise+v*thickness,front-u*(front-back)]));
   loft(sections,(i,j)=>{
    const u=profile[j][0],v=profile[(j+1)%profile.length][0];
    if(i===stations.length-1)return body;
    if(y>2&&stations[i][0]<.7)return white;
    return Math.min(u,v)===.77&&Math.max(u,v)===.78?metal:white;
   });
   const tip=sections.at(-1);
   for(let i=2;i<tip.length;i++)quad(tip[0],tip[i-1],tip[i],tip[0],body);
  }
  // Recess the header between the roots, curling the leading edge
  // down against the windscreen before it flares out into each wing.
  wing([[0,-1.03,.636,-.034,.185],[.22,-1.023,.621,-.035,.186],
    [.36,-1.006,.588,-.042,.198],[.423,-.99,.586,-.044,.21],
    [.465,-.969,.623,-.033,.22],[.49,-.95,.697,-.016,.226],
    [.528,-.933,.737,-.007,.222],[.59,-.92,.75,0,.214],
    [.68,-.92,.75,0,.205],[2.6,-.92,.72,.05,.194],
    [5.28,-.63,.54,.133,.136],[5.39,-.622,.531,.13,.129],
    [5.446,-.6,.515,.12,.112],[5.48,-.553,.484,.103,.095],
    [5.49,-.498,.421,.087,.068]],wingHeight);
  wing([[0,-5.27,-4.15,0,.115],[1.61,-5.2,-4.48,0,.08],
    [1.695,-5.193,-4.507,0,.063],[1.73,-5.16,-4.555,0,.037]],1.41);
  // Wing inspection covers and the separation between flap and aileron.
  oval(side*1.066,2.207,.117,.078,.009,.078,metal);
  quad([side*2.59,2.188,-.545],[side*2.607,2.188,-.545],
    [side*2.607,2.121,-.92],[side*2.59,2.121,-.92],metal);
  // Streamlined lift strut and sprung main gear.
  loft([[.48,.66,.36],[3.49,2.09,.27]].map(([x,y,z])=>
   [[0,-.075],[.029,.015],[0,.065],[-.029,.015]].map(([v,u])=>[side*x,y+v,z+u])),()=>body);
  oval(side*.51,.685,.36,.103,.072,.13,body);
  loft([[.39,.64,-.24],[1.26,.205,-.38]].map(([x,y,z])=>
   [[0,-.095],[.036,0],[0,.094],[-.036,0]].map(([v,u])=>[side*x,y+v,z+u])),()=>body);
  part(new T.BoxGeometry(.215,.022,.152),metal,side*.893,.408,-.318);
  part(new T.BoxGeometry(.024,.039,.139),rubber,side*.588,1.278,.365);
  part(new T.BoxGeometry(.023,.037,.122),rubber,side*.562,.886,.365);
  rod([side*.591,1.235,-.51],[side*.595,1.235,-.37],.014,metal);
  rod([side*.31,2.088,-.61],[side*.32,2.26,-.668],.022,white);
  rod([side*.32,2.26,-.668],[side*.328,2.45,-.874],.008,metal);
  rod([side*.012,2.613,-5.18],[side*.397,2.613,-5.38],.006,metal);
  oval(side*5.451,2.17,.403,.049,.044,.098,side>0?0xe62024:0x09b151);
  oval(side*3.62,2.146,.645,.122,.046,.044,0xfff6cb);
  // Cooling scoops either side of the spinner.
  oval(side*.287,1.196,2.268,.145,.104,.049,white);
  oval(side*.287,1.196,2.283,.132,.084,.046,0x151b20);
  // Curved dorsal fillet, swept rudder and contrasting tip.
  loft([[1.425,-5.19,-2.92,.084],[1.53,-5.195,-3.205,.079],
   [1.566,-5.2,-3.664,.076],[1.626,-5.21,-3.896,.073],[1.76,-5.22,-4.03,.069],
   [2.55,-5.32,-4.57,.033],[2.61,-5.33,-4.605,.032],[2.66,-5.34,-4.64,.029],
   [2.675,-5.34,-4.65,0]].map(([y,b,f,w])=>
   [[0,y,b],[side*w*.65,y,b+.235],[side*w*.67,y,b+.246],[side*w,y,f-.12],[0,y,f]]),
   (i,j)=>i===6?trim:i===7||j===0?white:j===1?0x273339:body);
 }
 // Coaming, instrument panel and rear parcel shelf.
 oval(0,1.446,.912,.504,.133,.24,0x24282b);
 part(new T.BoxGeometry(.89,.36,.125),rubber,0,1.286,.758);
 part(new T.BoxGeometry(.744,.046,.69),rubber,0,1.374,-1.512);
 oval(0,2.69,-5.21,.038,.044,.05,0xc61521);
 oval(0,.867,2.276,.105,.048,.035,rubber);
 rod([-.22,.75,1.47],[-.22,.5,1.39],.046,0x535153);
 for(const {x,z,r} of skyhawk.gear){
  wheel(x,z,r);
  // Wheel pants taper aft, exposing the lower tyre.
  const fairing=[[-2.05,.05,1.18,1.25],[-1.08,.49,.65,1.85],
   [-.35,.615,.52,2.07],[.28,.61,.52,2.08],[.88,.475,.68,1.81],[1.15,.04,1.01,1.3]];
  loft(subdivide(fairing).map(([u,w,b,t])=>Array.from({length:16},(_,i)=>{
   const angle=i*Math.PI/8;
   return [x+r*w*Math.sin(angle),r*((b+t)+(t-b)*Math.cos(angle))/2,z+u*r];
  })),(i,j)=>j<4||j>11?body:white);
 }
 rod([0,.16,1.75],[0,.84,1.61],.036,metal);
 rod([0,.49,1.686],[0,.79,1.622],.058,white);
 const details=new T.BufferGeometry();
 details.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 details.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 details.computeVertexNormals();
 const paint=tinted(new T.MeshStandardNodeMaterial({side:T.DoubleSide}));
 group.add(new T.Mesh(details,paint));owned.push(details,paint);

 // Recessed backplate between the engine and rotating spinner.
 part(new T.CylinderGeometry(.154,.16,.082,28),rubber,0,1.16,2.319).rotation.x=Math.PI/2;
 const prop=new T.Group();group.add(prop);prop.position.set(0,1.16,2.398);
 prop.rotation.z=.97;
 for(const sign of [-1,1]){
  oval(0,sign*.492,0,.067,.463,.02,rubber,prop).rotation.y=.32;
  oval(0,sign*.89,0,.037,.046,.016,white,prop).rotation.y=.32;
 }
 const spinner=new T.LatheGeometry([[.175,0],[.182,.07],[.174,.16],[.141,.277],
  [.096,.37],[.045,.44],[0,.464]].map(p=>new T.Vector2(...p)),28);
 part(spinner,metal,0,1.16,2.346).rotation.x=Math.PI/2;
 return {group:root,aircraft:{bank,profile:skyhawk,name:'Cessna 172',registration,number:flightNumber(seed),
   animate(dt,a){prop.rotation.z+=dt*a.throttle*52;}},
  driver:{seat:{x:.28,y:1.54,z:.1}},
  colliders:[{x:0,z:0,w:1.35,d:5.3},{x:0,z:-3.92,w:.55,d:2.65},{x:0,z:-4.88,w:3.45,d:.8}]};
}
