export function officeExterior(add,plan,colours=plan.architecture.colours){
 const {architecture,w,d,rise,levels}=plan,{wall,accent,frame}=colours;
 const {canopyDepth,canopyWidth,roofLift,bandHeight}=architecture;
 const top=rise*levels,front=d/2;
 for(const r of plan.roofs){
  const y=(r.level+1)*rise;
  add(r.x,y+.08,r.z,r.w+.18,.16,r.d+.18,frame);
 }
 for(const [level,b] of plan.floorBounds.entries()){
  const width=b.x2-b.x1,depth=b.z2-b.z1,y=(level+1)*rise;
  for(const z of [b.z1,b.z2])add((b.x1+b.x2)/2,y+bandHeight/2,z,width+.32,bandHeight,.25,accent);
  for(const x of [b.x1,b.x2])add(x,y+bandHeight/2,(b.z1+b.z2)/2,.25,bandHeight,depth,accent);
 }
 if(plan.id==='studio'){
  add(0,3.05,front+canopyDepth/2,canopyWidth,.26,canopyDepth+.3,frame);
  add(0,2.89,front+canopyDepth/2,canopyWidth,.07,canopyDepth+.36,accent);
  for(const x of [-canopyWidth/2+.2,canopyWidth/2-.2])add(x,1.46,front+canopyDepth-.15,.22,2.92,.22,wall);
  const lobby=plan.rooms.find(r=>r.type==='lobby');
  for(const x of [-w/2+.25,lobby.x1-.18,lobby.x2+.18,w/2-.25]){
   add(x,rise/2,front+.14,.45,rise,.3,accent);
   for(let i=-1;i<=1;i++)add(x+i*.12,rise/2,front+.31,.035,rise,.035,frame);
  }
  const work=plan.rooms.filter(r=>r.type==='work').sort((a,b)=>b.w*b.d-a.w*a.d)[0];
  add(work.x,top+roofLift/2,work.z,work.w*.92,roofLift,work.d*.9,accent);
  add(work.x,top+roofLift+.06,work.z,work.w*.92+.4,.12,work.d*.9+.4,frame);
 }else if(plan.id==='suites'){
  const portal=canopyWidth+1,depth=front-plan.floorBounds[1].z2+.5;
  for(const x of [-portal/2,portal/2]){
   add(x,top/2,front+.25,.64,top+.65,.64,accent);
   add(x-Math.sign(x)*.37,top/2,front+.16,.12,top,.64,frame);
  }
  add(0,top+.2,front-depth/2+.3,portal+.64,.52,depth+.6,accent);
  add(0,top-.12,front-depth/2+.3,portal-.64,.1,depth+.4,frame);
  add(0,2.65,front+canopyDepth/2,canopyWidth,.16,canopyDepth+.3,frame);
  for(const side of [-1,1]){
   const x=side*(w/2-.4);
   add(x,rise/2,front+.15,.52,rise,.32,accent);
  }
 }else{
  for(let level=1;level<levels;level++){
   const upper=plan.floorBounds[level],upperWidth=upper.x2-upper.x1,y=rise*(level+1);
   add((upper.x1+upper.x2)/2,y+.3,upper.z2+.3,upperWidth+.85,.54,.7,accent);
   add(upper.x1-.27,y-rise/2,upper.z2+.3,.48,rise+.6,.7,accent);
   add(upper.x2+.27,y-rise/2,upper.z2+.3,.48,rise+.6,.7,accent);
   add((upper.x1+upper.x2)/2,y-rise+.08,upper.z2+.55,upperWidth+.7,.24,1.2,accent);
  }
  for(const x of [-w/2+.4,w/2-.4])add(x,rise/2,front+.16,.5,rise,.36,frame);
  add(0,2.65,front+canopyDepth/2,canopyWidth,.18,canopyDepth+.3,accent);
  for(let level=0;level<levels-1;level++){
   const b=plan.floorBounds[level],next=plan.floorBounds[level+1],y=rise*(level+1);
   for(let x=b.x1+.5;x<=b.x2-.5;x+=1.15)add(x,y+.65,b.z2-.25,.045,1.1,.045,frame);
   add((b.x1+b.x2)/2,y+1.2,b.z2-.25,b.x2-b.x1-.8,.06,.065,frame);
   const left=next.x1-b.x1>b.x2-next.x2,strip=left?next.x1-b.x1:b.x2-next.x2;
   if(strip>=1.5){
    const x=left?(b.x1+next.x1)/2:(b.x2+next.x2)/2,z=(b.z1+next.z2)/2,depth=next.z2-b.z1-1;
    add(x,y+.32,z,strip-.4,.48,depth,0x6a7168);
    add(x,y+.64,z,strip-.6,.22,depth-.2,0x5c7951);
   }
  }
 }
}
