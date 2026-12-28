import {rectanglesOverlap,vehiclePoint} from './driving.js';
import {isFuelStop,siteSize,stationLayout} from './service-sites.js';

// Dimensions are metres. A pair of rows parks back-to-back. Further pairs
// share a manoeuvring aisle, with the outer rows accessed from the perimeter.
export const bayWidth=2.5,bayDepth=5,aisleWidth=6;
// Two independently millimetre-rounded corners can shorten a rotated
// edge by more than 1 mm. Keep exact-fit bays after a save and reload.
const epsilon=.002,cache=new WeakMap();

export function parkingBayOccupied(bay,vehicle){
 return rectanglesOverlap({x:bay.x,z:bay.z,yaw:bay.yaw,w:bayWidth,d:bayDepth},
  {x:vehicle.x,z:vehicle.z,yaw:vehicle.yaw,w:2.1,d:4.4});
}

// Intersect the usable horizontal spans across the entire depth of a row.
// Splitting at polygon vertices makes each edge linear within a slice. This
// catches narrow notches that a four-corner containment test would miss.
function rowSpans(points,top){
 const bottom=top+bayDepth;
 const cuts=[top,...points.map(p=>p.y).filter(y=>y>top+epsilon&&y<bottom-epsilon),bottom].sort((a,b)=>a-b);
 let spans=[[-Infinity,Infinity]];
 for(let j=1;j<cuts.length&&spans.length;j++){
  const a=cuts[j-1],b=cuts[j],mid=(a+b)/2;
  if(b-a<epsilon)continue;
  const edges=[];
  for(let i=0;i<points.length;i++){
   const p=points[i],q=points[(i+1)%points.length];
   if((p.y>mid)===(q.y>mid))continue;
   const at=y=>p.x+(q.x-p.x)*(y-p.y)/(q.y-p.y);
   edges.push({x:at(mid),min:Math.min(at(a),at(b)),max:Math.max(at(a),at(b))});
  }
  edges.sort((u,v)=>u.x-v.x);
  const next=[];
  for(let i=1;i<edges.length;i+=2)for(const [left,right] of spans){
   const l=Math.max(left,edges[i-1].max),r=Math.min(right,edges[i].min);
   if(r-l>=bayWidth-epsilon)next.push([l,r]);
  }
  spans=next;
 }
 return spans;
}

export function generateParking({id,points}){
 if(points.length<3)return [];
 const [a,b]=points,angle=Math.atan2(b.z-a.z,b.x-a.x),c=Math.cos(angle),s=Math.sin(angle);
 // Prefer the drawn direction on ties. A short first edge should not turn
 // a long narrow strip into an empty patch when perpendicular bays fit.
 const along=fitRows(id,points,a,c,s),across=fitRows(id,points,a,-s,c);
 return across.length>along.length?across:along;
}

function fitRows(id,points,a,c,s){
 const local=points.map(p=>({x:(p.x-a.x)*c+(p.z-a.z)*s,y:(p.z-a.z)*c-(p.x-a.x)*s}));
 const min=Math.min(...local.map(p=>p.y)),max=Math.max(...local.map(p=>p.y));
 const world=(x,y)=>({x:a.x+c*x-s*y,z:a.z+s*x+c*y});
 const pitch=2*bayDepth+aisleWidth;
 const pairs=Math.floor((max-min+aisleWidth+epsilon)/pitch);
 const rows=2*pairs+(max-min+epsilon>=pairs*pitch+bayDepth?1:0);
 if(!rows)return [];
 const slack=max-min-rows*bayDepth-Math.floor((rows-1)/2)*aisleWidth;
 // Try both edges and the centre for irregular plots. When a central aisle
 // fits between two rows, the entries should face inwards towards it.
 const central=rows===2&&slack>=aisleWidth-epsilon;
 let best=[];
 for(const offset of new Set([slack/2,0,slack])){
  const bays=[];
  for(let row=0;row<rows;row++){
   const top=central?min+row*(max-min-bayDepth):min+offset+Math.floor(row/2)*pitch+(row%2)*bayDepth;
   const facing=(row%2?-1:1)*(central?-1:1);
   let column=0;
   for(const [l,r] of rowSpans(local,top)){
    const count=Math.floor((r-l+epsilon)/bayWidth),start=(l+r-count*bayWidth)/2;
    for(let i=0;i<count;i++){
     const x=start+(i+.5)*bayWidth,y=top+bayDepth/2;
     bays.push({id:id+'/'+row+'/'+column++,patchId:id,...world(x,y),
      yaw:Math.atan2(-s*facing,c*facing),width:bayWidth,depth:bayDepth,
      entry:world(x,y-facing*bayDepth/2)});
    }
   }
  }
  if(bays.length>best.length)best=bays;
 }
 return best;
}

// Editor moves replace the points array. One layout is shared by all tiles
// touched by a patch and by the NPC index. Only the polygon is saved.
export function parkingBays(feature){
 if(isFuelStop(feature.kind)){
  const {kind,seed,id,yaw}=feature,{w,d}=siteSize(kind,seed);
  const {lanes,z}=stationLayout(kind,w);
  return lanes.map((x,i)=>({id:id+'/bay/'+i,patchId:id,width:bayWidth,depth:bayDepth,
   ...vehiclePoint(feature,x,kind==='charging-station'?0:z),yaw:yaw+Math.PI,
   entry:vehiclePoint(feature,x,d/2),forecourt:true}));
 }
 const cached=cache.get(feature);
 if(cached?.points===feature.points&&cached.count===feature.points.length)return cached.bays;
 const bays=generateParking(feature);
 cache.set(feature,{points:feature.points,count:feature.points.length,bays});
 return bays;
}

export function parkingVisitInputs(items,areas){
 // Allocate local visitors to stations before the shared visitor pool fills
 // up with trips to ordinary parking lots elsewhere on the island.
 const lots=items.filter(record=>isFuelStop(record.kind)).concat(areas.filter(feature=>feature.kind==='patch-parking'));
 const bays=lots.flatMap(parkingBays);
 return {features:lots,records:items.filter(record=>record.kind==='hatchback'&&
  bays.some(bay=>Math.hypot(record.x-bay.x,record.z-bay.z)<.75))};
}

export function createParkingRegistry(){
 const patches=new Map();
 return {
  reset(features){
   patches.clear();
   for(const f of features)if(f.kind==='patch-parking')patches.set(f.id,parkingBays(f));
  },
  // These are geometric targets; callers must check occupancy and access.
  nearby({x,z},radius){
   const matches=[];
   for(const bays of patches.values())for(const bay of bays){
    if(Math.hypot(bay.x-x,bay.z-z)<=radius)matches.push(bay);
   }
   return matches;
  }
 };
}

// Main-thread index of the loaded world, including cross-tile patches.
export const parkingRegistry=createParkingRegistry();
