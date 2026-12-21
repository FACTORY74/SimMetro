// One set of footprints for the plan view and the streamed 3D fit-out.
export function commercialFurniture(rooms,id,kind){
 const items=[];
 for(const r of rooms){
  const {x,z,level}=r,side=Math.sign(x);
  function place(type,x,z,w,d,facing=1){
   items.push({type,room:r.id,level,x,z,w,d,facing});
  }
  function table(x,z,w,d,count){
   place('table',x,z,w,d);
   for(let i=0;i<count;i++)for(const sign of [-1,1]){
    const t=(i+.5)/count-.5;
    if(w>=d)place('chair',x+w*t,z+sign*(d/2+.34),.45,.45,sign);
    else place('chair',x+sign*(w/2+.34),z+d*t,.45,.45,2*sign);
   }
  }
  function desk(x,z){
   place('desk',x,z,1.35,.72);
   place('chair',x,z+.72,.48,.48);
  }
  if(kind==='office'){
   officeFurniture(r,place,table,desk,id);
   continue;
  }
  if(kind==='retail'){
   shopFurniture(r,id,place);
   continue;
  }
  if(kind==='warehouse'&&['storage','picking','packing','staging','sorting','returns'].includes(r.type)){
   warehouseFurniture(r,id,place);
   continue;
  }
  if(kind==='factory'||kind==='warehouse'){
   industrialFurniture(r,place,table,desk);
   continue;
  }
  switch(r.type){
   case 'wc':
    if(r.x===0||id==='bistro'){
     place('toilet',x-.5,r.z1+.57,.48,.76);
     place('sink',x+.55,r.z1+.45,.66,.52);
    }else{
     place('toilet',side*3.88,z-.5,.76,.48,side);
     place('sink',side*4,z+.51,.52,.66);
    }
    break;
   case 'store':
    place('shelf',side*(Math.max(Math.abs(r.x1),Math.abs(r.x2))-.42),z,.48,r.d-.4);
    break;
   case 'kitchen':
    if(id==='bistro')place('prep',x,-3.49,r.w-.48,.7);
    else place('prep',side*3.98,z,.7,r.d-.48);
    break;
   case 'seating':
    if(id==='bistro'){
     place('counter',-1.45,.15,4.25,.72);
     for(const u of [-3.4,-1.65,1.65,3.4])table(u,2.48,.85,.78,1);
    }else{
     place('counter',-side*.34,-1.4,.72,3.65);
     if(id==='coffee'){
      for(const v of [-2.7,-.9,.9,2.7])table(-3.05,v,.78,.85,1);
     }else{
      table(2.75,-1.55,1,3.1,4);
      place('sofa',3.88,2.02,.8,2.5,1);
      place('table',2.8,2.02,.65,1.36);
      place('chair',2.05,2.02,.48,.48,-2);
     }
    }
    break;
  }
 }
 return items;
}

function officeFurniture(r,place,table,desk,id){
 const {type,x,z,x1,x2,z1,z2,w,d}=r;
 switch(type){
  case 'work':{
   const inset=id==='studio'?1.25:1.6;
   const columns=id==='studio'||w>=8?[x1+inset,x2-inset]:[x];
   for(const u of columns)for(const v of [z1+.85,z2-1.6])desk(u,v);
   break;
  }
  case 'private':
   desk(x,z1+1.1);
   place('shelf',x<0?x1+.45:x2-.45,z2-1.2,.48,1.6);
   break;
  case 'meeting':
   table(x,z,Math.min(3,w-1.8),1.1,3);
   place('screen',x<0?x1+.2:x2-.2,z,.08,1.65);
   break;
  case 'reception':
   place('reception',x,z2-1.2,Math.min(3,w-2),.8);
   place('chair',x,z2-.5,.48,.48,1);
   place('sofa',x<0?x1+.65:x2-.65,z1+1.35,.8,2,Math.sign(x));
   break;
  case 'break':
   place('prep',x,z1+.55,w-.8,.7);
   table(id==='studio'?x1+1.1:x,z+.6,id==='studio'?1.2:Math.min(2,w-1.6),.8,2);
   break;
  case 'wc':
   place('toilet',x1+.65,z1+.65,.48,.76);
   place('sink',x2-.65,z1+.5,.66,.52);
   break;
 }
}

// Keep the centre of each loading bay and the lobby clear for through traffic.
function industrialFurniture(r,place,table,desk){
 const {type,x,z,x1,x2,z1,z2,w,d}=r;
 switch(type){
  case 'receiving':
  case 'dispatch':
   place('rack',x1+.85,z,1.2,4.6);
   for(const v of [-1.6,0,1.6])place('pallet',x2-.95,z+v,1.35,1.12);
   break;
  case 'office':
   desk(x,z1+1.2);
   place('shelf',x1+.48,z2-1.32,.58,2);
   break;
  case 'lockers':
   place('locker',x2-.48,z,.6,2.5);
   break;
  case 'wc':
   place('toilet',x2-.6,z-.63,.76,.48,1);
   place('sink',x2-.5,z+.65,.52,.66);
   break;
  case 'break':
   place('prep',x,z1+.56,w-.6,.7);
   table(x,z+.45,2,.76,2);
   break;
  case 'parts':
   for(const u of [x1+.85,x2-.85])place('rack',u,z,1.2,d-1);
   break;
  case 'assembly':
   for(const sign of [-1,1]){
    place('conveyor',sign*5.4,1.1,6.6,1.04);
    for(const u of [3,5.4,7.8])place('bench',sign*u,-3.22,1.85,1);
    place('machine',sign*9.7,-1.4,1.8,2.3);
   }
   break;
  case 'machining':
   for(const u of [-2.6,2.6])for(const v of [-8.35,-4.55,1.65])place('machine',u,v,2.35,2);
   break;
  case 'tooling':
   place('rack',x1+.85,z,1.2,d-1);
   place('bench',x+.5,z1+1,2.8,1);
   break;
  case 'sorting':
   for(const u of [-5.35,1.35])place('conveyor',u,z,1.15,4.8);
   for(const v of [-1.3,1.3])place('pallet',-9.65,z+v,1.35,1.15);
   break;
  case 'packing':
   if(w>10){
    place('conveyor',x,z+1.45,10,1.2);
    for(let i=-2;i<=2;i++)place('bench',x+i*2.6,z-1.5,1.95,1);
   }else{
    place('conveyor',x-1.65,z,1,5.2);
    for(const v of [-2,0,2])place('bench',x+1.8,z+v,1,1.6);
   }
   break;
  case 'inspection':
   place('bench',x,z1+1,w-2,1.1);
   place('rack',x2-.78,z2-1.55,1,2.35);
   if(d>7)place('bench',x2-1,z,1,2.4);
   break;
 }
}

function shopFurniture(r,id,place){
 const {type,x,z,x1,x2,z1,z2,w,d}=r;
 switch(type){
  case 'wc':
   if(id==='market'){
    place('toilet',x2-.56,z-.51,.72,.46,1);
    place('sink',x2-.47,z+.54,.49,.59);
   }else{
    place('toilet',x-.42,z1+.55,.46,.72);
    place('sink',x+.43,z1+.47,.59,.49);
   }
   break;
  case 'stock':
   if(id==='market'){
    for(const v of [z1+.46,z2-.46])place('supply',x,v,w-.45,.53);
   }else{
    place('supply',x,z1+.46,w-.48,.54);
    if(id==='homewares')place('supply',x1+.44,z+.45,.52,1.04);
   }
   break;
  case 'break':
   if(id==='market'){
    place('prep',x,z1+.5,w-.4,.65);
    place('chair',x2-.6,z+.46,.46,.46,2);
   }else{
    place('prep',x,z1+.5,w-.4,.65);
    place('chair',x1+.48,z+.22,.45,.45,-2);
   }
   break;
  case 'fitting':
   place('mirror',x,z1+.15,1.1,.08);
   place('chair',x1+.49,z-.27,.48,.48,-2);
   break;
  case 'gallery':
   for(const u of [.2,2.4,4.6])place('lampStand',u,z-.7,1.3,1);
   break;
  case 'sales':
   if(id==='market'){
    place('checkout',-3.15,3.3,2.7,.8);
    place('chiller',-1.5,-4.42,7.9,.74);
    place('supply',-5.5,-.45,.58,5.5);
    for(const u of [-3.4,-1.12,1.16])place('gondola',u,-.52,.82,4.23);
   }else if(id==='boutique'){
    place('checkout',4.03,2.65,.8,2.55);
    for(const u of [-5.46,5.46])place('rail',u,.92,.64,3.8);
    for(const u of [-2.65,1.63])place('display',u,.38,1.95,1.25);
    place('rail',-3.2,3.61,3,.62);
   }else{
    place('checkout',-3.55,3.4,2.55,.8);
    place('sofa',5.31,2.07,.86,2.47,1);
    place('table',4.1,2.07,.76,1.5);
    place('chair',3.04,2.07,.52,.52,-2);
    place('display',-2.1,1.19,1.88,.9);
    place('lampStand',2.54,4.25,1.74,.85);
   }
   break;
 }
}

function warehouseFurniture(r,id,place){
 const {type,x,z,x1,x2,z1,z2}=r;
 switch(type){
  case 'storage':
   if(id==='pallet-store'){
    for(const u of [-10.85,-6.05,-3.1,3.1,6.05,10.85])place('rack',u,z-.74,1.36,5.56);
   }else if(id==='fulfilment'){
    for(const u of [x1+1,x2-1])place('rack',u,z+1.35,1.4,7.5);
   }else{
    for(const u of [x-2.92,x+2.92])for(const v of [-1.45,0,1.45])place('pallet',u,z+v,1.35,1.12);
   }
   break;
  case 'picking':
   if(id==='fulfilment'){
    for(const u of [-3.78,-1.36,1.36,3.78])place('rack',u,z+.84,1.1,6.8);
   }else{
    place('rack',x1+1,z,1.2,3);
    place('bench',x+2.6,z1+.5,2.25,.75);
   }
   break;
  case 'staging':
   for(const u of [x1+1.1,x2-1.1])for(const v of [-.94,.94])place('pallet',u,z+v,1.35,1.12);
   break;
  case 'packing':
   if(id==='fulfilment'){
    place('conveyor',x-1.7,z+1.1,1.1,7.8);
    for(const v of [-3,0,3])place('bench',x+1.9,z+v,1.1,2.25);
   }else if(id==='cross-dock'){
    place('bench',x,z2-.86,5,1.1);
    place('pallet',x1+1,z-1.3,1.35,1.12);
   }else{
    place('bench',x2-.88,z,1.1,3.18);
    place('bench',x-.75,z1+.5,3.9,.8);
   }
   break;
  case 'returns':
   place('bench',x,z1+1,5.5,1.1);
   place('rack',x1+.95,z+1.1,1.2,2.95);
   break;
  case 'sorting':
   for(const u of [-4.7,4.7])place('conveyor',u,z,5.6,1.08);
   for(const u of [-10.55,10.55])for(const v of [-1.52,1.52])place('pallet',u,v,1.35,1.12);
   break;
 }
}
