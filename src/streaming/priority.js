// Lower values build first: nearby, ahead of the viewer, and large enough to matter.
export function buildPriority(x,z,viewer,yaw,large=false){
 const dx=x-viewer.x,dz=z-viewer.z,distance=Math.hypot(dx,dz);
 const ahead=distance?-(dx*Math.sin(yaw)+dz*Math.cos(yaw))/distance:1;
 return distance*(1.5-.5*ahead)*(large?.6:1);
}

export function distanceToBounds(bounds,p){
 return Math.hypot(Math.max(bounds.minX-p.x,0,p.x-bounds.maxX),Math.max(bounds.minZ-p.z,0,p.z-bounds.maxZ));
}
