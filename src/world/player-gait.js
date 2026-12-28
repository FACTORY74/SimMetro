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
  phase:0,moving:false,pelvis:null,feet:{}};
}
// Duty is the share of a cycle each foot is grounded; under half gives a running flight phase.
export function gaitShape(speed,height){
 const run=clamp((speed-2)/2.5,0,1);
 // Short steps keep the legs within reach, so heel strikes do not pull the hips down.
 return {run,cycle:(1.15+1.55*run)*height/1.75,duty:.52-.26*run};
}
// `root` is {x,y,z,yaw}; `ground(x,z)` returns the support height beneath a foot.
export function stepGait(state,root,dt,ground,airborne=false){
 const d=state.dimensions,h=d.height;
 let dx=state.last?root.x-state.last.x:0,dz=state.last?root.z-state.last.z:0,distance=Math.hypot(dx,dz);
 if(!state.last||distance>teleport){
  distance=0;state.speed=0;state.moving=false;state.pelvis=null;
  for(const [side,sign] of sides)state.feet[side]={point:offset(root,sign*d.hips/2,0),planted:true};
 }
 state.last={x:root.x,z:root.z};
 if(dt>0)state.speed+=(distance/dt-state.speed)*ease(15,dt);
 if(distance>1e-4)state.dir={x:dx/distance,z:dz/distance};
 const {run,cycle,duty}=gaitShape(state.speed,h),moving=!airborne&&state.speed>.2;
 // Set off with the left foot already leaving the ground.
 if(moving&&!state.moving)state.phase=duty;
 state.moving=moving;
 if(moving)state.phase=(state.phase+distance/cycle)%1;

 const feet={};
 for(const [side,sign,shift] of sides){
  const foot=state.feet[side],rest=offset(root,sign*d.hips/2,0);
  const lateral={x:rest.x-root.x,z:rest.z-root.z};
  let lift=0;
  if(airborne){
   foot.point=rest;foot.planted=false;foot.settle=null;lift=h*.1;
  }else if(moving){
   const p=(state.phase+shift)%1,half=duty*cycle/2;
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
    if(foot.planted){foot.from={x:foot.point.x-root.x,z:foot.point.z-root.z};foot.planted=false;}
    const s=(p-duty)/(1-duty),u=smooth(s);
    const to={x:lateral.x+state.dir.x*half,z:lateral.z+state.dir.z*half};
    foot.point={x:root.x+foot.from.x+(to.x-foot.from.x)*u,z:root.z+foot.from.z+(to.z-foot.from.z)*u};
    lift=h*(.05+.09*run)*Math.sin(Math.PI*s);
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
  feet[side]=placeFoot({...foot.point,yaw:root.yaw},root,d,ground,airborne,lift);
 }
 // Hips stay nearly level: a slight rise over the planted leg walking, a slight dip running.
 const target=h*(moving?.488+.003*(1-3*run)*Math.cos(4*Math.PI*(state.phase-duty/2)):.5);
 state.pelvis=state.pelvis===null?target:state.pelvis+(target-state.pelvis)*ease(20,dt);
 return bodyPose(d,root,feet,state.pelvis);
}
function placeFoot(point,root,d,ground,airborne,lift){
 // Feet stay near body height so ledges and stair edges cannot pull the legs apart.
 const height=(x,z)=>airborne?root.y:clamp(ground(x,z),root.y-.4,root.y+.45);
 const foot=footContact(point,d,(x,z)=>({height:height(x,z),walkable:true}));
 const normal=foot.normal.y<.8?{x:0,y:1,z:0}:foot.normal;
 const contact={...foot.contact,y:foot.contact.y+lift};
 return {contact,normal,yaw:point.yaw,position:{x:contact.x+normal.x*d.ankle,y:contact.y+normal.y*d.ankle,z:contact.z+normal.z*d.ankle}};
}
