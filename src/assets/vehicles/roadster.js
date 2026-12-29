import * as T from 'three';
import {tinted} from '../../rendering/tinted.js';
import {batch} from './vehicle-mesh.js';
import {wheelMotion} from './wheel-motion.js';

const coat=tinted(new T.MeshPhongNodeMaterial({side:T.DoubleSide,shininess:48,specular:0x454a50}));
const glass=new T.MeshPhongMaterial({color:0xb8d7e3,transparent:true,opacity:.2,depthWrite:false,side:T.DoubleSide,specular:0x839fa9,shininess:45});
const black=0x14191c,trim=0x30363a,metal=0xa9b2b5,white=0xeaf5fa,red=0xc51c28;
const sides=[-1,1],axles=[-1.16,1.15],radius=.31,archRadius=.347;
const mix=(a,b,t)=>a+(b-a)*t;
const span=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
// Longitudinal sections: half beam, fender crown and bonnet/boot centre.
const stations=[
 [-1.96,.793,.695,.71],[-1.82,.834,.755,.766],[-1.53,.866,.81,.789],
 [-1.16,.88,.844,.793],[-.92,.865,.822,.78],[-.63,.834,.764,.74],
 [-.25,.814,.722,.718],[.12,.812,.715,.714],[.55,.835,.755,.731],
 [.84,.862,.798,.726],[1.14,.878,.819,.7],[1.4,.861,.787,.672],
 [1.6,.84,.724,.635],[1.78,.825,.655,.601],[1.91,.812,.58,.563],
 [1.99,.805,.499,.506]
];
function section(z){
 const i=stations.findIndex(row=>row[0]>=z);
 if(i<=0)return i===0?stations[0]:stations.at(-1);
 const a=stations[i-1],b=stations[i],t=(z-a[0])/(b[0]-a[0]);
 return a.map((v,j)=>mix(v,b[j],t));
}
// Sweep the bumper corners back around the wings. Keep the wheel centres fixed.
function sweep(z,u){
 if(z>1.55)return z-(z-1.55)*(.16*u*u+.42*u**6);
 if(z< -1.55)return z+(-1.55-z)*.39*u**5;
 return z;
}
function deck(side,u,z,lift=0){
 const [,w,h,centre]=section(z);
 const crown=Math.exp(-(((u-.825)/.22)**2));
 const roll=.071*Math.max(0,(u-.83)/.17)**2;
 return [side*w*u,centre+(h-centre)*crown-roll+lift,sweep(z,u)];
}
const archDistance=z=>Math.min(...axles.map(axle=>Math.abs(z-axle)));
function flank(side,z,y){
 const [,w]=section(z),top=deck(side,1,z)[1];
 const t=Math.max(0,Math.min(1,(top-y)/(top-.115)));
 const d=Math.hypot(archDistance(z),Math.max(0,y-radius));
 const flare=Math.max(0,1-Math.abs(d-archRadius)/.11);
 const waist=Math.max(0,1-Math.abs(z+.05)/.84);
 const crease=.016*waist*Math.exp(-(((y-.31+.115*z)/.058)**2));
 const inset=.054*t*t+.044*waist*Math.sin(t*Math.PI)+crease;
 return [side*(w+.009*Math.sin(t*Math.PI)-inset+.016*flare*Math.min(1,t*6)),y,sweep(z,1)];
}
function shell(body,paint){
 const samples=new Set(stations.map(row=>row[0]));
 for(let i=1;i<55;i++)samples.add(-1.96+3.95*i/55);
 for(const axle of axles)for(let i=0;i<=28;i++)samples.add(axle+archRadius*Math.cos(Math.PI*i/28));
 const rows=[...samples].sort((a,b)=>a-b).flatMap(z=>{
  const d=archDistance(z);
  if(Math.abs(d-archRadius)<1e-6){
   const edge=[{z,bottom:.115},{z,bottom:radius}];
   return axles.some(a=>Math.abs(z-a-archRadius)<1e-6)?edge.reverse():edge;
  }
  return [{z,bottom:d<archRadius?radius+Math.sqrt(archRadius**2-d*d):.115}];
 });
 const inner=[0,.18,.36,.51,.62,.71,.79],outer=[.79,.83,.87,.91,.945,.97,.988,1];
 for(const side of sides){
  const panel=({z,bottom})=>{
   const top=deck(side,1,z)[1];
   return [...outer.map(u=>deck(side,u,z)),...span(12,t=>flank(side,z,mix(top,bottom,t))).slice(1)];
  };
  body.strip(rows.map(panel),paint);
  for(const end of [rows.filter(r=>r.z<=-.92),rows.filter(r=>r.z>=.55)])
   body.strip(end.map(({z})=>inner.map(u=>deck(side,u,z))),paint);
  body.strip(rows.map(({z,bottom})=>[
   flank(side,z,bottom),[side*.59,bottom,sweep(z,1)]
  ]),black);
  for(const axle of axles){
   body.strip(span(28,t=>{
    const z=axle-archRadius*Math.cos(Math.PI*t),top=radius+archRadius*Math.sin(Math.PI*t);
    return [[side*.59,.115,z],[side*.59,top,z]];
   }),black);
  }
  // Close the ends with the same perimeter as the wings and a rolled lower lip.
  for(const z of [-1.96,1.99]){
   const front=z>0,top=deck(side,1,z)[1];
   body.strip([...inner.slice(0,-1),...outer].map(u=>{
    const edge=deck(side,u,z);
    return [edge,...span(12,t=>{
     const [x]=flank(side,z,mix(top,.115,t));
     const pocket=Math.max(0,1-Math.abs(u-.86)/.15)*Math.max(0,1-Math.abs(t-.55-(u-.86)*1.3)/.22);
     const bulge=front?.035*Math.sin(Math.PI*t)-.025*t:-.017*Math.sin(Math.PI*t);
     return [x*u,mix(edge[1],.115,t),sweep(z,u)+bulge*(1-u**4)-(front?.082*pocket:0)];
    }).slice(1)];
   }),paint);
  }
  // Thin bonnet shut line runs in from the scuttle to the inner lamp tip.
  body.strip(span(34,t=>{
   const z=mix(.585,1.955,t),u=.739-.412*t**2;
   return [deck(side,u-.004,z,.0045),deck(side,u+.004,z,.0045)];
  }),trim);
  body.strip(span(14,t=>{
   const u=.326*t,z=1.938+.017*t*t;
   return [deck(side,u,z,.004),deck(side,u,z+.009,.004)];
  }),trim);
  // Shut lines and rising sill crease follow the recessed door skin.
  function line(points,width,colour){
   const path=points.map(([z,y])=>{
    const p=flank(side,z,y);p[0]+=side*.003;return p;
   });
   for(let i=1;i<path.length;i++)body.beam(path[i-1],path[i],width,colour);
  }
  line([[-.72,.702],[-.703,.56],[-.674,.4],[-.62,.29],[-.55,.222],
   ...span(12,t=>[mix(-.48,.53,t),.209-.009*Math.sin(t*Math.PI)]),
   [.564,.26],[.58,.39],[.588,.54],[.57,.698]],.006,trim);
  line(span(18,t=>[mix(-.79,.78,t),.153+.008*t]),.025,trim);
  body.part(mirror,flank(side,-.525,.61),[.022,.017,.082],paint);
  body.beam([side*.774,.687,.39],[side*.893,.78,.32],.032,black);
  body.part(mirror,[side*.916,.794,.31],[.105,.05,.072],black);
  body.part(mirror,[side*.916,.794,.267],[.082,.035,.035],metal);
 }
 body.box(0,.12,0,1.18,.07,3.72,black);
}
const mirror=new T.SphereGeometry(1,12,8),seatForm=new T.SphereGeometry(1,14,10);
const badge=new T.TorusGeometry(.033,.005,5,20);
const lensRim=new T.RingGeometry(.029,.039,24),lensGlass=new T.CircleGeometry(.029,24);

function cockpit(body,panes,paint){
 body.box(0,.34,-.16,1.44,.12,1.45,black);
 body.box(0,.6,.41,1.31,.213,.33,trim);
 body.box(0,.69,.27,1.3,.025,.018,black);
 body.box(0,.48,-.17,.16,.22,1.05,trim);
 for(const side of sides){
  body.strip(span(18,t=>{
   const z=mix(-.92,.55,t),edge=deck(side,.79,z);
   return [edge,[side*.615,edge[1]-.018,z],[side*.65,.34,z]];
  }),trim);
  body.part(seatForm,[side*.39,.405,-.23],[.25,.075,.36],black);
  body.part(seatForm,[side*.39,.68,-.54],[.25,.34,.095],black,[-.14,0,0]);
  body.part(seatForm,[side*.39,1.001,-.59],[.133,.119,.09],black,[-.14,0,0]);
  for(const offset of [-.2,.2]){
   body.beam([side*.39+offset,.47,-.52],[side*.39+offset,.88,-.59],.055,trim);
  }
  const hoop=span(12,t=>{
   const a=Math.PI*t;
   return [side*.39+.2*Math.cos(a),.971+.127*Math.sin(a),-.825];
  });
  body.beam([hoop[0][0],.746,-.825],hoop[0],.059,black);
  body.beam([hoop.at(-1)[0],.746,-.825],hoop.at(-1),.059,black);
  for(let i=1;i<hoop.length;i++)body.beam(hoop[i-1],hoop[i],.059,black);
 }
 // Bow the screen across the scuttle and tuck the corners into the pillars.
 const screen=span(20,t=>{
  const u=2*t-1;
  return [[.69*u,.739+.023*u*u,.626-.088*u*u],[.571*u,1.239-.043*u**4,.107-.061*u*u]];
 });
 panes.strip(screen,white);
 for(const edge of [screen[0],screen.at(-1)])body.beam(...edge,.054,black);
 body.strip(screen.map(([,p])=>{
  const [x,y,z]=p;
  return [[x,y-.026,z+.02],[x,y+.014,z+.023],[x,y+.027,z-.028],[x,y-.023,z-.036]];
 }),black);
 body.strip(screen.map(([p])=>{
  const [x,y,z]=p;
  return [[x,y-.034,z+.024],[x,y+.018,z+.006],[x,y+.016,z-.04],[x,.701,.51]];
 }),black);
 body.beam([-.48,.763,.55],[.2,.772,.604],.012,black);
 body.box(0,1.18,.115,.18,.07,.05,black);
 body.box(0,.586,-.856,1.39,.401,.166,trim);
 body.part(seatForm,[0,.782,-.876],[.702,.051,.165],black);
}

function lighting(body,heads,tails,paint){
 for(const side of sides){
  // Sweep a thin projector housing up the wing, following the bonnet curvature.
  const shape=[[.328,1.955,1.96],[.46,1.911,1.969],[.56,1.857,1.966],
   [.645,1.81,1.955],[.729,1.786,1.9],[.814,1.791,1.802]];
  const lamp=(u,z,lift)=>{
   const p=deck(side,u,z);
   p[1]+=lift*.76;p[2]+=lift*.75;
   return p;
  };
  const rails=(a,b,lift)=>shape.map(([u,back,front])=>
   span(4,t=>lamp(u,mix(back,front,mix(a,b,t)),lift)));
  body.strip(rails(0,1,.008),black);
  body.strip(rails(.12,.83,.013),0x35444e);
  heads.strip(rails(.77,.85,.017),white);
  const lens=lamp(.612,1.91,.019);
  const rotation=[-.69,side*.19,0];
  body.part(lensRim,lens,[1,1,1],metal,rotation);
  heads.part(lensGlass,lens,[1,1,1],0x9db9c6,rotation);
  // The outer edge of the air pocket curls into the front splitter.
  body.strip([[0,.138,2.006],[.24,.138,1.993],[.38,.138,1.971],[.53,.134,1.935],[.63,.134,1.895],[.696,.134,1.847],[.75,.134,1.766]].map(([x,y,z])=>
   [[side*x,y-.025,z-.084],[side*x,y-.024,z+.018],[side*x,y-.006,z+.018],[side*x,y+.009,z-.034]]),trim);
  body.disc(side*.477,.561,-1.976,.096,.03,black);
  tails.disc(side*.477,.561,-1.996,.079,.016,red);
  body.disc(side*.477,.561,-2.009,.044,.012,trim);
  tails.disc(side*.477,.561,-2.017,.03,.008,white);
  tails.strip([[.5,.49,.638],[.62,.538,.642],[.72,.601,.639],[.764,.63,.634]].map(([x,a,b])=>
   [[side*x,a,sweep(-1.96,x/.793)-.033],[side*x,b,sweep(-1.96,x/.793)-.033]]),red);
 }
 // Curved grille surround, recessed slats and a projecting lower splitter.
 const mouth=[[-.55,.363,.38],[-.53,.305,.412],[-.457,.215,.431],[-.38,.185,.439],
  [-.24,.168,.444],[0,.162,.447],[.24,.168,.444],[.38,.185,.439],[.457,.215,.431],[.53,.305,.412],[.55,.363,.38]];
 const grille=(x,y,offset=0)=>[x,y,2.032-.208*x*x+offset];
 body.strip(mouth.map(([x,a,b])=>[grille(x,a),grille(x,b)]),black);
 body.strip(mouth.map(([x,a])=>[grille(x,a-.019,-.053),grille(x,a-.01,.009),grille(x,a)]),trim);
 for(const [y,width] of [[.218,.426],[.262,.47],[.306,.5],[.35,.518],[.394,.497]]){
  body.strip(span(12,t=>{
   const x=width*(2*t-1);
   return [grille(x,y,.007),grille(x,y+.009,.008)];
  }),0x2b3135);
 }
 body.box(0,.33,2.052,.384,.104,.022,trim);
 body.box(0,.33,2.065,.35,.078,.008,0x34393e);
 body.part(badge,[0,.498,2.008],[1.27,1,1],metal,[-.54,0,0]);
 body.box(0,.35,-1.982,.4,.09,.02,0xf2c62d);
 body.strip(span(24,t=>{
  const u=2*t-1,x=.682*u,z=sweep(-1.96,Math.abs(x)/.793);
  return [[x,.113,z-.02],[x,.184+.055*(1-u*u),z-.023],[x,.257-.04*u*u,z+.024]];
 }),trim);
 body.strip(span(24,t=>{
  const u=2*t-1,x=.77*u,z=sweep(-1.96,Math.abs(x)/.793);
  return [[x,.682+.023*(1-u*u),z-.009],[x,.721+.014*(1-u*u),z-.014],[x,.739,z+.10]];
 }),paint);
 tails.box(0,.763,-1.818,.375,.018,.055,red);
 for(const x of [.419,.504]){
  body.disc(x,.176,-1.968,.041,.085,metal);
  body.disc(x,.176,-2.014,.032,.01,black);
 }
}
function wheel(){
 const mesh=batch(),polar=(x,r,t)=>[x,r*Math.cos(t),r*Math.sin(t)];
 const lathe=(profile,colour)=>mesh.strip(span(24,t=>profile.map(([x,r])=>polar(x,r,t*Math.PI*2))),colour);
 lathe([[-.1,0],[-.1,.275],[-.08,radius],[.075,radius],[.105,.285],[.108,.21]],0x181a1c);
 // Recessed rotor, dark rim and eight swept alloy spokes with machined edges.
 lathe([[.108,.21],[.114,.207],[.114,.194],[.095,.188],[.062,.188],[.062,0]],0x272a2e);
 lathe([[.115,.208],[.116,.205]],0x848b90);
 lathe([[.074,.156],[.079,.152],[.079,.071],[.089,.068]],0x74777a);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4;
  const spoke=(x,r,t,w)=>[polar(x-.009,r,t-w),polar(x,r,t-w*.62),polar(x,r,t+w*.75),polar(x-.011,r,t+w)];
  mesh.strip([spoke(.108,.036,a,.37),spoke(.122,.087,a+.08,.169),
   spoke(.115,.156,a+.116,.087),spoke(.111,.199,a+.17,.094)],0x42494c);
  if(i%2===0){
   const [,y,z]=polar(0,.037,a);
   mesh.disc(.124,y,z,.006,.008,metal,'x');
  }
 }
 lathe([[.123,0],[.123,.046],[.11,.053]],trim);
 lathe([[.126,0],[.126,.019],[.124,.022]],metal);
 return mesh.mesh(coat);
}
const ring=new T.TorusGeometry(.155,.015,8,24);
let sharedWheel,sharedSteering;
const shells=new Map();
function template(paint){
 if(shells.has(paint))return shells.get(paint);
 const body=batch(),panes=batch(),heads=batch(),tails=batch();
 shell(body,paint);cockpit(body,panes,paint);lighting(body,heads,tails,paint);
 const windscreen=panes.mesh(glass);windscreen.userData.noShadow=true;
 const result=[body.mesh(coat),windscreen,heads.mesh(coat),tails.mesh(coat)];
 shells.set(paint,result);
 return result;
}
export function roadster(paint){
 const group=new T.Group();
 const [body,windscreen,head,tail]=template(paint).map(mesh=>mesh.clone());
 group.add(body,windscreen,head,tail);
 group.userData.lamps={heads:[head],tails:[tail],x:.5,y:.585,z:1.9};
 const tyre=sharedWheel??=wheel(),wheels=[];
 for(const side of sides)for(const z of axles){
  const part=tyre.clone();part.scale.x=side;part.position.set(side*.76,radius,z);
  group.add(part);wheels.push(part);
 }
 if(!sharedSteering){
  const wheel=batch();
  wheel.part(ring,[0,0,0],[1,1,1],black);
  wheel.box(0,0,0,.28,.025,.03,trim);
  wheel.box(0,-.055,0,.025,.12,.03,trim);
  wheel.box(0,0,0,.12,.07,.04,black);
  sharedSteering=wheel.mesh(coat);
 }
 const steering=sharedSteering.clone();
 steering.position.set(.39,.76,.19);group.add(steering);
 group.userData.driver={
  ...wheelMotion(wheels,radius,axles[1]),
  steering,rimRadius:.155,seat:new T.Vector3(.39,1.1,-.28),wheelbase:axles[1]-axles[0],
  setOccupied(){},
  setSteering(angle){steering.rotation.z=-angle*3;this.steerWheels(angle);}
 };
 return group;
}
