import * as T from 'three';
import {assembly} from '../shared/assembly.js';
import {golfBallRadius as radius,cupRadius} from '../../world/golf.js';

const white=0xf8f6e9,red=0xd9212f,navy=0x173550,dark=0x22292c,silver=0xc4cdd1,green=0x16533f;
const sphere=new T.SphereGeometry(1,24,16);

function flag({part,cylinder}){
 for(let i=0;i<8;i++)cylinder(0,.15+i*.3,0,.012,.3,i%2?white:dark);
 cylinder(0,2.41,0,.023,.03,dark);
 // A folded, double-sided chequered pennant with a free trailing edge.
 const positions=[[],[]];
 function point(i,j){
  const u=i/16;
  return [.012+u*.53,2.37-j*.085-.045*u*u,.065*Math.sin(8*u)*u];
 }
 for(let i=0;i<16;i++)for(let j=0;j<4;j++){
  const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);
  positions[(Math.floor(i/4)+j)%2].push(...a,...b,...c,...a,...c,...d);
 }
 positions.forEach((vertices,i)=>{
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  part(geo,0,0,0,1,1,1,i?white:red);
 });
}

function cup({cylinder}){
 cylinder(0,.004,0,cupRadius+.006,.008,white);
 cylinder(0,.008,0,cupRadius,.003,0x493d2c);
 cylinder(0,.01,0,cupRadius-.005,.003,0x13191a);
}

function marker({part,cylinder},seed){
 cylinder(0,.018,0,.105,.036,dark);
 cylinder(0,.043,0,.098,.014,white);
 part(sphere,0,.05,0,.096,.095,.096,[white,red,0x2267c5,0xf5be27][Math.abs(Math.trunc(seed))%4]);
}

function rake({box,beam}){
 box(0,.071,-.7,.58,.035,.078,green);
 for(let i=-11;i<=11;i++)box(i*.025,.03,-.7,.011,.06,.017,green);
 beam([0,.085,-.7],[0,.026,.8],.028,0xd9ad63);
 beam([0,.035,.56],[0,.026,.8],.038,dark);
 for(const side of [-1,1])beam([side*.21,.078,-.7],[0,.078,-.41],.015,silver);
}

function washer({box,cylinder}){
 cylinder(0,.035,0,.17,.07,dark);
 cylinder(0,.42,0,.048,.76,green);
 cylinder(0,.8,0,.1,.09,silver,.16);
 box(0,.98,0,.32,.31,.23,green);
 box(0,1.15,0,.35,.04,.25,dark);
 box(0,1.174,0,.15,.01,.08,0x101815);
 box(0,1.22,0,.08,.15,.032,silver);
 box(0,1.3,0,.19,.045,.05,dark);
 box(0,.99,.117,.225,.09,.012,white);
 for(let i=-1;i<=1;i++)cylinder(i*.054,1.002,.132,.018,.04,green);
 box(.19,1.04,0,.08,.022,.21,silver);
 box(.226,.884,0,.022,.33,.18,white);
 box(.227,.759,0,.024,.025,.182,navy);
}

function bag({cylinder,box,beam,part}){
 cylinder(0,.44,0,.14,.84,navy,.16);
 for(const y of [.045,.84])cylinder(0,y,0,.165,.09,dark);
 for(const y of [.14,.72])cylinder(0,y,0,.164,.04,red);
 cylinder(0,.886,0,.145,.006,0x101518);
 box(0,.366,.142,.19,.405,.11,navy);
 box(0,.54,.198,.19,.018,.012,white);
 box(0,.65,.15,.17,.12,.06,red);
 beam([-.14,.7,0],[-.24,.52,0],.034,dark);
 beam([-.24,.52,0],[-.14,.22,0],.034,dark);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,x=Math.cos(a)*.178,z=Math.sin(a)*.178,y=1.09+i*.041;
  beam([x*.56,.87,z*.56],[x,y,z],.014,silver);
  if(i>5)part(sphere,x,y,z,.068,.042,.056,dark);
  else beam([x,y,z],[x+Math.sign(x||1)*.082,y+.034,z],.033,silver,.022);
 }
}

let ballGeometry;
const leather=new T.MeshStandardMaterial({vertexColors:true,roughness:.58});
function dimpledBall(){
 const geo=new T.SphereGeometry(radius,112,64),p=geo.attributes.position,colours=[];
 for(let i=0;i<p.count;i++){
  const u=p.getX(i)/radius,v=p.getY(i)/radius,w=p.getZ(i)/radius;
  const lat=Math.acos(Math.max(-1,Math.min(1,v)))*16/Math.PI,row=Math.round(lat);
  const count=Math.max(1,Math.round(32*Math.sin(row*Math.PI/16)));
  const lon=Math.atan2(w,u)*count/(2*Math.PI)+.5*(row%2);
  const depth=Math.max(0,1-5*((lat-row)**2+(lon-Math.round(lon))**2));
  const r=radius*(1-.012*depth);
  p.setXYZ(i,r*u,r*v,r*w);
  const paint=new T.Color(Math.abs(v)<.04&&u>.5?navy:white).multiplyScalar(1-.16*depth);
  colours.push(paint.r,paint.g,paint.b);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
 geo.computeVertexNormals();
 return geo;
}
const builders={'golf-tee-marker':marker,'golf-pin':a=>{cup(a);flag(a);},'golf-flag':flag,
 'golf-hole':cup,'golf-rake':rake,'golf-bag':bag,'golf-washer':washer};

export function golfItem(kind,seed){
 const group=new T.Group(),colliders=[];
 if(kind==='golf-ball'){
  const ball=new T.Mesh(ballGeometry??=dimpledBall(),leather);
  ball.position.y=radius;group.add(ball);
  return {group,ball,colliders};
 }
 const body=assembly();
 builders[kind](body,seed);
 group.add(body.mesh());
 if(kind==='golf-bag'||kind==='golf-washer')colliders.push({x:0,z:0,w:.34,d:.34});
 return {group,colliders,cup:kind==='golf-pin'||kind==='golf-hole'};
}
