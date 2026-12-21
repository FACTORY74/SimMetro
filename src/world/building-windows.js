export function windowOpening(plan,p){
 const house=!plan.kind,side=['left','right'].includes(p.side),sign=['left','back'].includes(p.side)?-1:1;
 const height=p.height??(house?(p.wet?.74:1.32):p.high?1.26:p.wet?.65:plan.kind==='office'?1.55:1.88);
 const y=p.level*plan.rise+(p.y??(house?(p.wet?1.85:1.51):p.high?plan.rise-2:p.wet?1.99:1.49));
 return {x:side?(p.at??sign*plan.w/2):p.centre,y,z:side?p.centre:(p.at??sign*plan.d/2),width:p.width,height,side,sign};
}

// Subtract glazing from visual walls only; the plan still blocks walking.
export function exteriorWallPanels(plan,wall,bottom,top){
 const alongX=wall.axis?wall.axis==='x':Math.abs(Math.abs(wall.z)-plan.d/2)<1e-6&&wall.d<=.181;
 const centre=alongX?wall.x:wall.z,length=alongX?wall.w:wall.d;
 let panels=[{lo:centre-length/2,hi:centre+length/2,bottom,top}];
 for(const p of plan.windows){
  if(p.level!==wall.level)continue;
  const o=windowOpening(plan,p);
  if(o.side===alongX||Math.abs((alongX?o.z-wall.z:o.x-wall.x))>.01)continue;
  const lo=p.centre-o.width/2,hi=p.centre+o.width/2,low=o.y-o.height/2,high=o.y+o.height/2;
  panels=panels.flatMap(a=>{
   const l=Math.max(a.lo,lo),r=Math.min(a.hi,hi),b=Math.max(a.bottom,low),t=Math.min(a.top,high);
   if(l>=r||b>=t)return [a];
   return [
    {lo:a.lo,hi:l,bottom:a.bottom,top:a.top},{lo:r,hi:a.hi,bottom:a.bottom,top:a.top},
    {lo:l,hi:r,bottom:a.bottom,top:b},{lo:l,hi:r,bottom:t,top:a.top}
   ].filter(s=>s.hi-s.lo>1e-6&&s.top-s.bottom>1e-6);
  });
 }
 return panels.map(p=>({x:alongX?(p.lo+p.hi)/2:wall.x,y:(p.bottom+p.top)/2,z:alongX?wall.z:(p.lo+p.hi)/2,
  w:alongX?p.hi-p.lo:wall.w,h:p.top-p.bottom,d:alongX?wall.d:p.hi-p.lo}));
}
