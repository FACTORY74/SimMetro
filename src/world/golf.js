// Resistance is deceleration in m/s². Restitution scales the normal
// velocity on impact, retention the speed along the playing surface.
export const golfSurfaces={
 'patch-fairway':{colour:'#659947',resistance:1.9,restitution:.29,retention:.52},
 'patch-green':{colour:'#91bc59',resistance:.88,restitution:.36,retention:.64},
 'patch-tee-box':{colour:'#45824a',resistance:2.5,restitution:.25,retention:.48},
 'patch-bunker':{colour:'#e6ce96',resistance:8,restitution:.065,retention:.16}
};

// Unmarked ground plays as rough. These are contact properties only,
// so picking a surface never changes the carry of a shot in flight.
export const rough={resistance:5,restitution:.13,retention:.28};
export function golfBallSurface(kind){
 if(kind==='patch-sand')return golfSurfaces['patch-bunker'];
 return golfSurfaces[kind]??rough;
}

export const golfItems={
 'golf-tee-marker':'Tee marker',
 'golf-pin':'Flag and hole',
 'golf-flag':'Flagstick',
 'golf-hole':'Golf hole',
 'golf-ball':'Golf ball',
 'golf-bag':'Golf bag and clubs',
 'golf-washer':'Ball washer',
 'golf-rake':'Bunker rake'
};
export const golfBallRadius=.02135,cupRadius=.054;

export const chargeDuration=1800;
export const shotPower=milliseconds=>Math.max(0,Math.min(1,milliseconds/chargeDuration));

export function strikeGolfBall(b,yaw,chip,power){
 if(b.holed||!b.asleep)return false;
 const speed=power===undefined?(chip?12:2.2):chip?4+50*power:.45+4.55*power;
 Object.assign(b,{vx:-Math.sin(yaw)*speed,vz:-Math.cos(yaw)*speed,vy:chip?speed*.5:0,flight:chip,asleep:false});
 return true;
}

export function sinkGolfBall(b,cups){
 if(Math.hypot(b.vx,b.vz)>2.4||Math.abs(b.vy)>2)return false;
 for(const {r,y} of cups){
  if(Math.abs(b.y-y)>.04||Math.hypot(b.x-r.x,b.z-r.z)>cupRadius-golfBallRadius)continue;
  Object.assign(b,{x:r.x,y:y-.1,z:r.z,vx:0,vy:0,vz:0,asleep:true,holed:true});
  return true;
 }
 return false;
}
