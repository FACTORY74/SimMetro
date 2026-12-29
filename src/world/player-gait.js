// Gait for a character moved by input: the feet follow wherever the body actually goes.
// Route walkers plan each step ahead (person.js); a player cannot, so this is driven by distance.
import {bodyPose,footContact,offset,personDimensions} from './person.js';

const sides=[['left',-1,0],['right',1,.5]];
const clamp=(v,low,high)=>Math.max(low,Math.min(high,v));
const smooth=t=>t*t*(3-2*t);
const ease=(rate,dt)=>1-Math.exp(-rate*dt);
const settleTime=.18,teleport=2;

export function createGait(options){
 return {dimensions:personDimensions({...options,pose:'walk'}),last:null,speed:0,dir:{x:0,z:1},
  phase:0,moving:false,pelvis:null,feet:{},air:false,landing:0,reach:0,sit:0};
}
export function reachForward(state){state.reach=.58;}
function aim(hand,target,t){
 for(const axis of ['x','y','z'])hand[axis]+=(target[axis]-hand[axis])*t;
}
// Duty is the share of a cycle each foot is grounded; under half gives a running flight phase.
export function gaitShape(speed,height){
 const run=clamp((speed-2)/2.5,0,1);
 // Short steps keep the legs within reach, so heel strikes do not pull the hips down.
 return {run,cycle:(1.15+1.55*run)*height/1.75,duty:.52-.26*run};
}
// `root` is {x,y,z,yaw}; `ground(x,z)` returns the support height beneath a foot.
export function stepGait(state,root,dt,ground,airborne=false,vy=0,driver=null,climb=null){
 const d=state.dimensions,h=d.height;
 let dx=state.last?root.x-state.last.x:0,dz=state.last?root.z-state.last.z:0,distance=Math.hypot(dx,dz);
 if(!state.last||distance>teleport){
  distance=0;state.speed=0;state.moving=false;state.pelvis=null;
  for(const [side,sign] of sides)state.feet[side]={point:offset(root,sign*d.hips/2,0),planted:true};
 }
 state.last={x:root.x,z:root.z};
 if(dt>0)state.speed+=(distance/dt-state.speed)*ease(15,dt);
 if(distance>1e-4)state.dir={x:dx/distance,z:dz/distance};
 const seated=!!driver;
 state.sit=clamp(state.sit+(seated?1:-1)*dt/.48,0,1);
 const sit=smooth(state.sit),bend=Math.sin(Math.PI*state.sit);
 if(state.air&&!airborne)state.landing=.32;
 if(airborne||seated)state.landing=0;
 const impact=Math.sin(Math.PI*(state.landing/.32)**2);
 state.landing=Math.max(0,state.landing-dt);
 if(airborne&&!state.air)state.lead=state.phase<.5?-1:1;
 state.air=airborne;
 const tuck=airborne?smooth(clamp((vy+4)/3,0,1))*smooth(clamp((4.8-vy)/3,0,1)):0;
 state.reach=seated?0:Math.max(0,state.reach-dt);
 const reach=smooth(clamp(Math.min(.58-state.reach,state.reach)/.24,0,1));
 const {run,cycle,duty}=gaitShape(state.speed,h),moving=!airborne&&!seated&&state.speed>.2;
 // Set off with the left foot already leaving the ground.
 if(moving&&!state.moving)state.phase=duty;
 state.moving=moving;
 if(moving)state.phase=(state.phase+distance/cycle)%1;

 const feet={};
 for(const [side,sign,shift] of sides){
  const foot=state.feet[side],rest=offset(root,sign*d.hips/2,0);
  const lateral={x:rest.x-root.x,z:rest.z-root.z};
  let lift=0;
  if(seated){
   foot.point=rest;foot.planted=true;foot.settle=null;
  }else if(airborne){
   const lead=sign===state.lead;
   foot.point=offset(root,sign*d.hips/2,h*tuck*(lead?.16:-.14));
   foot.from={x:foot.point.x-root.x,z:foot.point.z-root.z};
   foot.planted=false;foot.settle=null;lift=h*(.012+tuck*(lead?.165:.105));
  }else if(moving){
   const p=(state.phase+shift)%1,half=duty*cycle/2;
   const settling=!!foot.settle;
   foot.settle=null;
   if(p<duty){
    if(!foot.planted){
     const ahead=half-p*cycle;
     foot.point={x:root.x+lateral.x+state.dir.x*ahead,z:root.z+lateral.z+state.dir.z*ahead};
     foot.planted=true;
    }
    // Sharp turns drag a planted foot along instead of stretching the leg.
    const ox=foot.point.x-rest.x,oz=foot.point.z-rest.z,away=Math.hypot(ox,oz),limit=h*.24;
    if(away>limit)foot.point={x:rest.x+ox*limit/away,z:rest.z+oz*limit/away};
   }else{
    if(foot.planted||settling||!foot.from){foot.from={x:foot.point.x-root.x,z:foot.point.z-root.z};foot.planted=false;}
    const s=(p-duty)/(1-duty),u=smooth(s);
    const to={x:lateral.x+state.dir.x*half,z:lateral.z+state.dir.z*half};
    foot.point={x:root.x+foot.from.x+(to.x-foot.from.x)*u,z:root.z+foot.from.z+(to.z-foot.from.z)*u};
    // Heel folds up behind the runner before the knee drives through.
    const swing=Math.sin(Math.PI*s),kick=run*swing*(1-s)**2*3;
    foot.point.x-=state.dir.x*h*.15*kick;
    foot.point.z-=state.dir.z*h*.15*kick;
    lift=h*((.05+.06*run)*swing+.14*kick);
   }
  }else{
   // Standing: tidy the feet under the body, one small step at a time.
   const other=state.feet[side==='left'?'right':'left'];
   const stray=Math.hypot(foot.point.x-rest.x,foot.point.z-rest.z);
   if(!foot.settle&&(!foot.planted||stray>.09&&!other.settle))foot.settle={from:{...foot.point},t:0};
   if(foot.settle){
    const step=foot.settle;step.t=Math.min(1,step.t+dt/settleTime);
    const u=smooth(step.t);
    foot.point={x:step.from.x+(rest.x-step.from.x)*u,z:step.from.z+(rest.z-step.from.z)*u};
    lift=h*.035*Math.sin(Math.PI*step.t);
    foot.planted=step.t===1;
    if(foot.planted)foot.settle=null;
   }
  }
  const point={...foot.point,yaw:root.yaw};
  if(sit){
   const pedal=offset(root,sign*d.hips*.65,h*.31+(driver?.pedalLift??0)*.43);
   point.x+=(pedal.x-point.x)*sit;point.z+=(pedal.z-point.z)*sit;
  }
  // While ducking into the cabin the head is anchored, so bring the feet
  // up with the floor instead of letting the unfolding legs cross it.
  const floorLift=seated&&!driver.floorSeat?driver.pedalLift+h*.24*(1-sit)+.09*bend:0;
  feet[side]=placeFoot(point,root,d,ground,airborne,lift*(1-sit)+floorLift);
 }
 // Hips stay nearly level: a slight rise over the planted leg walking, a slight dip running.
 const running=moving?run:0;
 const target=h*(moving?.488+.003*(1-7*run)*Math.cos(4*Math.PI*(state.phase-duty/2)):.5);
 state.pelvis=state.pelvis===null?target:state.pelvis+(target-state.pelvis)*ease(20,dt);
 const pelvis=state.pelvis*(1-sit)+(driver?.seatHeight??h*.26)*sit-h*(.082*impact+.035*tuck);
 const lean=.17*running+.12*reach+.16*impact+.13*tuck+.34*bend;
 return bodyPose(d,root,feet,pelvis,{lean,arms(side,sign,shoulder,hand,pole){
  const pump=sign*Math.cos(2*Math.PI*(state.phase-duty/2+.22));
  if(running)aim(hand,{x:sign*h*.115,y:shoulder.y-h*(.155-.093*pump),
   z:shoulder.z+h*(.095+.178*pump)},running);
  if(airborne||impact){
   const forward=sign!==state.lead;
   aim(hand,{x:sign*h*.19,y:shoulder.y-h*(forward?.035:.19),
    z:shoulder.z+h*(forward?.28:-.19)},airborne?.4+.6*tuck:impact*.52);
  }
  if(climb){
   const release=smooth(clamp((1-climb.progress)/.2,0,1));
   aim(hand,{x:sign*h*.15,y:shoulder.y+h*.25,z:h*.27},release);
  }
  if(side==='right'&&reach)aim(hand,{x:h*.078,y:shoulder.y-h*.09,z:shoulder.z+h*.32},reach);
  if(sit)aim(hand,driver?.grips?.[side]??{x:sign*h*.1,y:pelvis+h*.07,z:h*.22},sit);
  // Keep elbows below the wrists as the forearms turn forward.
  pole.y=-Math.max(0,(hand.z-shoulder.z)/h)*4;
 }});
}
function placeFoot(point,root,d,ground,airborne,lift){
 // Feet stay near body height so ledges and stair edges cannot pull the legs apart.
 const height=(x,z)=>airborne?root.y:clamp(ground(x,z),root.y-.4,root.y+.45);
 const foot=footContact(point,d,(x,z)=>({height:height(x,z),walkable:true}));
 const normal=foot.normal.y<.8?{x:0,y:1,z:0}:foot.normal;
 const contact={...foot.contact,y:foot.contact.y+lift};
 return {contact,normal,yaw:point.yaw,position:{x:contact.x+normal.x*d.ankle,y:contact.y+normal.y*d.ankle,z:contact.z+normal.z*d.ankle}};
}
