const approach=(value,target,amount)=>value<target?Math.min(target,value+amount):Math.max(target,value-amount);
export const wrappedAngle=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));

export function vehiclePoint(pose,x,z){
 const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
 return {x:pose.x+c*x+s*z,z:pose.z-s*x+c*z};
}

export function vehicleDistance(point,pose,bounds){
 const dx=point.x-pose.x,dz=point.z-pose.z,c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
 return Math.hypot(Math.max(0,Math.abs(c*dx-s*dz)-bounds.w/2),Math.max(0,Math.abs(s*dx+c*dz)-bounds.d/2));
}

export function rectanglesOverlap(a,b){
 const axes=angle=>[[Math.cos(angle),-Math.sin(angle)],[Math.sin(angle),Math.cos(angle)]];
 const aa=axes(a.yaw),bb=axes(b.yaw),dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
 return [...aa,...bb].every(axis=>{
  const distance=Math.abs((b.x-a.x)*axis[0]+(b.z-a.z)*axis[1]);
  const radius=rect=>{const [x,z]=axes(rect.yaw);return Math.abs(dot(axis,x))*rect.w/2+Math.abs(dot(axis,z))*rect.d/2;};
  return distance<radius(a)+radius(b);
 });
}

export function vehicleSamples(bounds){
 const points=[],nx=Math.ceil(bounds.w/.7),nz=Math.ceil(bounds.d/.7);
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++)points.push({x:bounds.w*(i/nx-.5),z:bounds.d*(j/nz-.5)});
 return points;
}

export function vehicleBuildingBlocked(pose,bounds,building,level=0){
 const {plan,r}=building,rect={...pose,w:bounds.w,d:bounds.d};
 const obstacles=[...plan.walls.filter(part=>part.level===level),
  ...(plan.doorWalls??[]).filter(part=>part.level===level),
  ...(plan.kind==='industrial-hall'||plan.kind==='greenhouse'?(plan.activeBenches??plan.furniture).filter(part=>part.level===level):[]),
  ...plan.flights.filter(stair=>stair.level===level||stair.level+1===level).map(stair=>({
   x:stair.x,z:(stair.start+stair.end)/2,w:stair.w+.2,d:Math.abs(stair.start-stair.end)+.2
  }))];
 for(const part of obstacles){
  const centre=vehiclePoint(r,part.x,part.z);
  if(rectanglesOverlap(rect,{...centre,yaw:r.yaw,w:part.w,d:part.d}))return true;
 }
 return false;
}

export function vehicleExit(pose,bounds,seatZ,canStand){
 const side=bounds.w/2+.65,end=bounds.d/2+.65;
 const candidates=[[-side,seatZ],[side,seatZ],[-side,0],[side,0],[0,-end],[0,end],[-side,-end],[side,-end]];
 for(const [x,z] of candidates){
  const point=vehiclePoint(pose,x,z);
  if(canStand(point))return point;
 }
 return null;
}

// Game tuning in metres and seconds. Limit lateral acceleration at speed
// so that full keyboard steering stays controllable on the straights.
export const f40Performance={topSpeed:80,acceleration:8.6,braking:14,lateral:14};
export const forkliftPerformance={topSpeed:4,reverseSpeed:3,acceleration:2.5,braking:6};
export const lightTruckPerformance={topSpeed:18,reverseSpeed:3.5,acceleration:2.8,braking:8};
export function stepDriving(state,{throttle,steer},dt,canMove,onMove){
 const fast=state.kind==='f40',forklift=state.kind==='forklift',truck=state.kind==='light-truck',bicycle=state.kind==='bicycle',profile=f40Performance;
 // Keep collision and timing samples within the original 24 cm travel.
 const steps=Math.max(1,Math.ceil(dt/.02),fast||truck||bicycle?
  Math.ceil((Math.abs(state.speed)+(fast?profile.acceleration:truck?lightTruckPerformance.acceleration:bicycle?2.5:0)*dt)*dt/(bicycle ? .2 : .24)):0);
 for(let i=0;i<steps;i++){
  const h=dt/steps,previous=state.speed;
  const braking=throttle!==0&&previous*throttle<0;
  const target=braking?0:throttle>0?(fast?profile.topSpeed:forklift?forkliftPerformance.topSpeed:truck?lightTruckPerformance.topSpeed:bicycle?8:12):
   throttle<0?-(forklift?forkliftPerformance.reverseSpeed:truck?lightTruckPerformance.reverseSpeed:bicycle?3:4):0;
  const accel=fast&&throttle>0?profile.acceleration*(1-.84*(previous/profile.topSpeed)**2):
   forklift?forkliftPerformance.acceleration:truck?lightTruckPerformance.acceleration:bicycle?2.5:4;
  state.speed=approach(previous,target,(braking?(fast?profile.braking:forklift?forkliftPerformance.braking:truck?lightTruckPerformance.braking:bicycle?6:9):throttle?accel:3)*h);
  const limit=fast?Math.min(.58,Math.atan2(profile.lateral*state.wheelbase,state.speed**2)):
   forklift ? .85 : bicycle ? .48/(1+Math.abs(state.speed)*.12) : .55/(1+Math.abs(state.speed)*.08);
  state.steering=approach(state.steering,steer*limit,(fast?Math.min(2.9,limit*7):bicycle?1.6:2)*h);
  if(fast)state.steering=Math.max(-limit,Math.min(limit,state.steering));
  const distance=(previous+state.speed)*.5*h;
  const turn=distance*Math.tan(state.steering)/state.wheelbase;
  const heading=state.yaw+(bicycle?Math.PI/2:0)+turn/2;
  const yaw=wrappedAngle(state.yaw+turn);
  const offset=forklift?(state.frontAxleOffset??state.wheelbase/2):0;
  const next={x:state.x+Math.sin(heading)*distance+offset*(Math.sin(state.yaw)-Math.sin(yaw)),
   z:state.z+Math.cos(heading)*distance+offset*(Math.cos(state.yaw)-Math.cos(yaw)),yaw};
  if(!canMove(next,state)){state.speed=0;break;}
  if(onMove&&distance!==0)onMove(state,{...next,speed:state.speed},(i+1)/steps,steps);
  Object.assign(state,next);
 }
}
