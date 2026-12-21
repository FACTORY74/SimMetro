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
export function stepDriving(state,{throttle,steer},dt,canMove,onMove){
 const fast=state.kind==='f40',profile=f40Performance;
 // Keep collision and timing samples within the original 24 cm travel.
 const steps=Math.max(1,Math.ceil(dt/.02),fast?Math.ceil((Math.abs(state.speed)+profile.acceleration*dt)*dt/.24):0);
 for(let i=0;i<steps;i++){
  const h=dt/steps,previous=state.speed;
  const braking=throttle!==0&&previous*throttle<0;
  const target=braking?0:throttle>0?(fast?profile.topSpeed:12):throttle<0?-4:0;
  const accel=fast&&throttle>0?profile.acceleration*(1-.84*(previous/profile.topSpeed)**2):4;
  state.speed=approach(previous,target,(braking?(fast?profile.braking:9):throttle?accel:3)*h);
  const limit=fast?Math.min(.58,Math.atan2(profile.lateral*state.wheelbase,state.speed**2)):.55/(1+Math.abs(state.speed)*.08);
  state.steering=approach(state.steering,steer*limit,(fast?Math.min(2.9,limit*7):2)*h);
  if(fast)state.steering=Math.max(-limit,Math.min(limit,state.steering));
  const distance=(previous+state.speed)*.5*h;
  const turn=distance*Math.tan(state.steering)/state.wheelbase;
  const heading=state.yaw+turn/2;
  const next={x:state.x+Math.sin(heading)*distance,z:state.z+Math.cos(heading)*distance,yaw:wrappedAngle(state.yaw+turn)};
  if(!canMove(next,state)){state.speed=0;break;}
  if(onMove&&distance!==0)onMove(state,{...next,speed:state.speed},(i+1)/steps,steps);
  Object.assign(state,next);
 }
}
