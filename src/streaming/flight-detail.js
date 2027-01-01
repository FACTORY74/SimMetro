const buildingEnter=160,buildingExit=190,smallEnter=110,smallExit=135;
const smallKinds=new Set(['bicycle','bench','picnic-table','planter','shrub','wheelie-bin']);

// Remove whole support trees together; their full models return when the
// viewer approaches, while distant buildings retain a complete proxy.
export function reduceFlightDetail(nearby,{position,entities,buildingKinds,hasProxy,getRecord,pinned=[]}){
 const protectedIds=new Set();
 for(const id of pinned){
  let record=getRecord(id);
  while(record&&!protectedIds.has(record.id)){
   protectedIds.add(record.id);
   record=record.supportId===undefined?null:getRecord(record.supportId);
  }
 }
 const hidden=new Set();
 for(const r of nearby.values()){
  if(protectedIds.has(r.id))continue;
  const building=buildingKinds.has(r.kind);
  if(building?!hasProxy(r.id):!smallKinds.has(r.kind))continue;
  const limit=building?(entities.has(r.id)?buildingExit:buildingEnter):(entities.has(r.id)?smallExit:smallEnter);
  const dx=r.x-position.x,dz=r.z-position.z;
  if(dx*dx+dz*dz>=limit*limit)hidden.add(r.id);
 }
 if(!hidden.size)return;
 const children=new Map();
 for(const r of nearby.values())if(r.supportId!==undefined){
  const group=children.get(r.supportId)??[];
  group.push(r.id);children.set(r.supportId,group);
 }
 for(const id of hidden)for(const child of children.get(id)??[])hidden.add(child);
 for(const id of hidden)nearby.delete(id);
}
