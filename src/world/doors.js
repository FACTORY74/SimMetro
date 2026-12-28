// Target state is saved immediately. Passage becomes clear only at full travel.
export function doorMotion(open,duration,pose,passage){
 let position=open?1:0,target=position;
 pose(position);
 passage(!!open);
 function setDoorsOpen(value){
  target=value?1:0;
  passage(target===1&&position===1);
 }
 function updateDoors(dt){
  if(position===target||dt<=0)return;
  const step=dt/duration;
  position=target?Math.min(1,position+step):Math.max(0,position-step);
  pose(position*position*(3-2*position));
  if(position===1)passage(true);
 }
 return {setDoorsOpen,updateDoors};
}

export function doorBox({x,z,axis,width,level=0}){
 return {level,x,z,w:axis==='z'?.1:width,d:axis==='z'?width:.1};
}

// Split the solid exterior before either the cladding or its inner finish is built.
export function cutLoadingBays(plan){
 const {architecture:a,walls,d}=plan;
 const bays=plan.kind==='industrial-hall'?
  [{x:a.shutterX,z:d/2,width:a.shutterWidth,height:3.5,label:'delivery shutter'}]:
  plan.rooms.filter(r=>r.type==='receiving'||r.type==='dispatch').map(r=>({
   x:r.x,z:Math.sign(r.z)*d/2,width:4.35,height:4.2,label:r.name+' shutter'
  }));
 for(const bay of bays){
  const {x,z,width}=bay,lo=x-width/2,hi=x+width/2;
  const i=walls.findIndex(b=>b.outer&&!b.level&&b.z===z&&b.x-b.w/2<=lo&&b.x+b.w/2>=hi);
  if(i<0)throw Error('Missing wall for '+bay.label);
  const b=walls[i],left=b.x-b.w/2,right=b.x+b.w/2;
  walls.splice(i,1,{...b,x:(left+lo)/2,w:lo-left},{...b,x:(hi+right)/2,w:right-hi});
  plan.connections.push({...bay,kind:'shutter',axis:'x',level:0});
 }
 return bays;
}

export function buildingDoors(plan){
 const doors=[];
 for(const p of plan.connections){
  if(p.kind==='stairs')continue;
  const inside=p.kind==='door',green=plan.kind==='greenhouse';
  // Wide open-plan arches between living areas and galleries stay unobstructed.
  if(inside&&!plan.industrial&&(p.width>2.4||!plan.kind&&plan.rooms[p.from].type==='kitchen'&&
   ['living','dining'].includes(plan.rooms[p.to].type)))continue;
  const roller=p.kind==='shutter'||inside&&plan.industrial&&p.width>2;
  const style=roller?'roller':!inside&&(green||plan.kind&&!plan.industrial)?'glass':'swing';
  const height=p.height??(inside?(roller?3.75:plan.kind?2.17:2.11):
   green?Math.min(plan.eaves-.055,2.15):plan.industrial?2.53:plan.kind?2.33:2.17);
  let label=p.label??(green?'greenhouse door':'front door'),direction=plan.kind?-1:1;
  if(inside){
   // Swing into the room, leaving the circulation space clear.
   const to=plan.rooms[p.to],room=['hall','landing','lobby','gallery'].includes(to.type)?plan.rooms[p.from]:to;
   direction=p.axis==='z'?Math.sign(p.x-room.x):Math.sign(room.z-p.z);
   label=room.name+(roller?' shutter':' door');
  }
  doors.push({...p,inside,style,label,height,direction,y:p.level*plan.rise});
 }
 return doors;
}

// Sight line in plan coordinates. Ignore the target leaf itself, but keep
// doors around corners and behind other closed doors out of the action prompt.
export function canReachDoor(x,z,door,plan,colliders){
 const dx=door.x-x,dz=door.z-z;
 if(dx*dx+dz*dz>3.2**2)return false;
 function obstructs(b){
  if((b.level??0)!==(door.level??0)||b.x===door.x&&b.z===door.z)return false;
  const u=b.x-x,v=b.z-z;
  // Separating axes of the rectangle and the line segment.
  return Math.abs(u-dx/2)<(b.w+Math.abs(dx))/2&&Math.abs(v-dz/2)<(b.d+Math.abs(dz))/2&&
   Math.abs(u*dz-v*dx)<(b.w*Math.abs(dz)+b.d*Math.abs(dx))/2;
 }
 return !(plan?.walls??colliders).some(obstructs)&&!plan?.doorWalls?.some(obstructs);
}
