export function solarDirection(time){
 let angle=(time-6)*Math.PI/12,tilt=Math.PI/9;
 return {x:Math.cos(angle),y:Math.sin(angle)*Math.cos(tilt),z:-Math.sin(angle)*Math.sin(tilt)};
}

export function solarLighting(time,weather,cloud){
 let direction=solarDirection(time),solar=Math.sin((time-6)*Math.PI/12);
 const direct=Math.max(0,Math.min(1,(.72-cloud)/.24)),visible=solar>1e-6&&direct>0;
 const daylight=Math.max(0,Math.min(1,(solar+.18)*3));
 return {direction,daylight,intensity:visible?solar*(3.3-cloud*.9)*direct:0,visible,
  ambient:.4+daylight*(.37+cloud*.45),shadow:.94-cloud*.3};
}

export function shadowFocus(x,y,z,direction,texel){
 const {x:dx,y:dy,z:dz}=direction,horizontal=Math.hypot(dx,dz);
 const right={x:dz/horizontal,y:0,z:-dx/horizontal};
 const up={x:-dy*dx/horizontal,y:horizontal,z:-dy*dz/horizontal};
 const side=x*right.x+z*right.z,vertical=x*up.x+y*up.y+z*up.z;
 const a=Math.round(side/texel)*texel-side,b=Math.round(vertical/texel)*texel-vertical;
 return {x:x+right.x*a+up.x*b,y:y+up.y*b,z:z+right.z*a+up.z*b};
}
