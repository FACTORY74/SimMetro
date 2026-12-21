import test from 'node:test';
import assert from 'node:assert/strict';
import {hallPlans,buildHallPlan,defaultHall} from '../src/world/hall-plans.js';
import {commercialPlans,commercialSize,buildCommercialPlan} from '../src/world/commercial-plans.js';
import {setupBuildingPreview} from '../src/editor/house-preview.js';
import {buildingFloor,buildingBlocked} from '../src/world/plan-geometry.js';
import {windowOpening} from '../src/world/building-windows.js';
import {validObjectRecords} from '../src/world/objects.js';
import {grassExclusionArea} from '../src/world/features.js';
import {initialIslandWorld,islandFile,validIslandWorld} from '../src/world/alderney-world.js';
import {splitObjectChunks,mergeObjectChunks} from '../src/world/object-chunks.js';

const kind='industrial-hall',hall={width:15.5,length:44,floors:3};
const record={id:'works',kind,commercialPlan:'brick-apex',seed:31,x:122,z:-230,yaw:Math.PI/2,hall};

test('warehouse and factory options and their layouts appear with industrial buildings',()=>{
 class Element{
  constructor(value=''){this.value=value;this.children=[];}
  append(...items){
   for(const item of items){
    if(item.parent)item.parent.children.splice(item.parent.children.indexOf(item),1);
    item.parent=this;this.children.push(item);
   }
  }
  after(...items){
   const parent=this.parent,index=parent.children.indexOf(this);
   for(const item of items)item.parent=parent;
   parent.children.splice(index+1,0,...items);
  }
 }
 const select=new Element(),buildings=new Element();
 buildings.label='Buildings';
 buildings.append(...['house','office','warehouse','factory','retail','cafe'].map(value=>new Element(value)));
 select.append(buildings);
 select.querySelector=selector=>selector==='optgroup'?select.children[0]:
  select.children.flatMap(group=>group.children).find(option=>option.value===selector.match(/"([^"]+)"/)[1]);
 const previousDocument=globalThis.document,previousOption=globalThis.Option,elements={kind:select};
 globalThis.document={createElement:()=>new Element()};
 globalThis.Option=class extends Element{constructor(text,value){super(value);this.text=text;}};
 try{
  setupBuildingPreview(id=>elements[id]??=(new Element()));
  const industrial=select.children[1];
  assert.equal(industrial.label,'Industrial buildings');
  for(const name of ['warehouse','factory']){
   assert.ok(!buildings.children.some(option=>option.value===name||option.value.startsWith(name+':')));
   assert.deepEqual(industrial.children.filter(option=>option.value===name||option.value.startsWith(name+':')).map(option=>option.value),
    [name,...commercialPlans.filter(plan=>plan.kind===name).map(plan=>name+':'+plan.id)]);
  }
  assert.deepEqual(industrial.children.filter(option=>option.value.startsWith('industrial-hall:')).map(option=>option.value),
   hallPlans.map(plan=>'industrial-hall:'+plan.id));
 }finally{
  globalThis.document=previousDocument;globalThis.Option=previousOption;
 }
});

test('seed changes detailing while retaining the requested style and size',()=>{
 for(const {id} of hallPlans){
  const a=buildCommercialPlan(kind,19,id,hall);
  assert.deepEqual(a,buildHallPlan(19,id,hall));
  assert.notDeepEqual(a.architecture,buildHallPlan(20,id,hall).architecture);
  for(let seed=0;seed<20;seed++){
   const p=buildHallPlan(seed,id,hall);
   assert.deepEqual([p.w,p.d,p.levels,p.id],[15.5,44,3,id]);
   assert.equal(p.architecture.steel,id==='steel');
   assert.equal(p.architecture.pitch===0,id==='brick-flat');
   assert.deepEqual(commercialSize(kind,seed,id,hall),{w:p.w,d:p.d});
  }
 }
});

test('fitted workshops have accessible stairs and glazing clear of front openings',()=>{
 for(const {id} of hallPlans)for(const dims of [defaultHall,hall,{width:8,length:8,floors:6},{width:64,length:96,floors:2}]){
  const p=buildHallPlan(3,id,dims),a=p.architecture;
  assert.equal(p.flights.length,dims.floors-1);
  assert.equal(buildingBlocked(p,0,p.d/2,0),false);
  assert.equal(buildingBlocked(p,a.shutterX,p.d/2,0),true);
  for(const f of p.flights){
   let y=f.level*p.rise;
   for(let i=0;i<=f.count;i++){
    const z=f.start-(f.start-f.end)*i/f.count;
    assert.equal(buildingBlocked(p,f.x,z,y),false);
    y=buildingFloor(p,f.x,z,y);
   }
   assert.ok(Math.abs(y-(f.level+1)*p.rise)<1e-7);
  }
  for(const win of p.windows){
   const o=windowOpening(p,win);
   assert.ok(Math.abs(win.centre)+o.width/2<(o.side?p.d:p.w)/2);
   if(!win.level&&win.side==='front'){
    assert.ok(Math.abs(win.centre)-o.width/2>1);
    assert.ok(Math.abs(win.centre-a.shutterX)>(o.width+a.shutterWidth)/2);
   }
  }
 }
});

test('seeded fit-outs cover every floor and keep doors and stair landings clear',()=>{
 const fixtures=new Set();
 for(const {id} of hallPlans)for(const [width,length,floors] of [
  [8,8,1],[8,8,6],[8,18,3],[12,18,2],[15.5,44,3],[16,18,4],[18,28,1],[24,30,3],[64,96,6]
 ])for(let seed=0;seed<4;seed++){
  const p=buildHallPlan(seed,id,{width,length,floors});
  if(length>=18)for(const type of ['office','wc'])assert.ok(p.rooms.some(r=>r.type===type));
  for(const r of p.rooms){
   const items=p.furniture.filter(item=>item.room===r.id);
   assert.ok(items.length);
   for(const [i,a] of items.entries()){
    fixtures.add(a.type);
    assert.equal(a.level,r.level);
    assert.ok(a.x-a.w/2>r.x1&&a.x+a.w/2<r.x2&&a.z-a.d/2>r.z1&&a.z+a.d/2<r.z2);
    assert.ok(buildingBlocked(p,a.x,a.z,r.level*p.rise));
    for(const b of items.slice(i+1))assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.z-b.z)>=(a.d+b.d)/2);
   }
   if(r.type==='storage'||r.type==='machining'){
    for(let z=r.z1+1.4;z<r.z2-.4;z+=.25)assert.ok(!buildingBlocked(p,0,z,r.level*p.rise));
   }
  }
  for(const c of p.connections)if(c.kind!=='stairs')assert.ok(!buildingBlocked(p,c.x,c.z,c.level*p.rise));
  for(const f of p.flights){
   for(const [z,y] of [[f.start+.65,f.level*p.rise],[f.end-.65,(f.level+1)*p.rise]]){
    assert.ok(!buildingBlocked(p,f.x,z,y));
   }
  }
 }
 for(const type of ['machine','rack','bench','conveyor','pallet','desk','locker','toilet'])assert.ok(fixtures.has(type));
});

test('dimension validation rejects invalid edits without changing other building kinds',()=>{
 for(const bad of [null,{},{...hall,width:7},{...hall,length:97},{...hall,floors:1.5},{...hall,floors:0},{...hall,floors:7}]){
  assert.ok(!validObjectRecords([{...record,hall:bad}]));
 }
 assert.ok(!validObjectRecords([{...record,commercialPlan:'assembly'}]));
 assert.ok(!validObjectRecords([{...record,kind:'warehouse',commercialPlan:'cross-dock'}]));
 assert.ok(validObjectRecords([{...record,kind:'warehouse',commercialPlan:'cross-dock',hall:undefined}]));
});

test('industrial buildings retain custom dimensions and rotated footprint across chunk saves',()=>{
 const source=islandFile({...initialIslandWorld(),records:[record]});
 const {manifest,chunks}=splitObjectChunks(source);
 const restored=mergeObjectChunks(manifest,chunks);
 assert.ok(validIslandWorld(restored));
 const [r]=restored.records;
 assert.deepEqual(r.hall,hall);
 const area=grassExclusionArea(r);
 assert.ok(Math.abs(area.maxZ-area.minZ-hall.width-.18)<1e-7);
 assert.ok(area.maxX-area.minX>hall.length);
});
