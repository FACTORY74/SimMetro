export function streetlightBrightness(time){
 let sun=Math.sin((time-6)*Math.PI/12);
 return Math.max(0,Math.min(1,(.05-sun)/.25));
}

export function nearestStreetlights(entities,eye,limit=4,range=50){
 return [...entities]
  .filter(e=>e.r.kind==='lamppost'&&Math.hypot(e.r.x-eye.x,e.r.z-eye.z)<range)
  .sort((a,b)=>Math.hypot(a.r.x-eye.x,a.r.z-eye.z)-Math.hypot(b.r.x-eye.x,b.r.z-eye.z)||a.r.id.localeCompare(b.r.id))
  .slice(0,limit);
}
