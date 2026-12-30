import test from 'node:test';
import assert from 'node:assert/strict';
import {createCells,featureBounds} from '../src/streaming/cells.js';
import {barriers,withBarriers,propColliders,lowObstacle,furnitureCollider,trunkBlocked} from '../src/world/obstacles.js';
import {stepDriving} from '../src/world/driving.js';
import {validObjectRecords} from '../src/world/objects.js';
import {treeForm,treeTrunk} from '../src/world/trees.js';
import {sitePlan} from '../src/assets/buildings/service-plan.js';
import {hooks} from './three-loader.js';

const T=await import('three');
const {generate}=await import('../src/assets/assets.js');
hooks.deregister();
const flat=()=>0;
const line=kind=>({id:'a',kind,points:[{x:-6,z:0},{x:6,z:0}],segments:[{kind:'line'}]});
const index=f=>withBarriers(createCells([f],featureBounds));

test('all hedge and fence types block the path, with clearance above and around the ends',()=>{
 for(const [kind,{height,width}] of Object.entries(barriers)){
  const cells=index(line(kind)),ground=x=>x*.1,p={x:4,z:width/2+.28};
  assert.ok(cells.blocked(p,.4,ground),kind);
  assert.ok(!cells.blocked({...p,z:p.z+.02},.4,ground));
  assert.ok(!cells.blocked({x:7,z:0},0,ground));
  assert.ok(!cells.blocked(p,.4+height,ground));
  assert.equal(cells.support(p,.4+height,ground),.4+height);
  assert.equal(cells.support(p,.4,ground),-Infinity);
 }
});

test('curves follow the sampled path through edits, resets and deletion',()=>{
 const f=line('tall-hedge'),p={x:0,z:4};
 f.segments=[{kind:'quadratic',control:{x:0,z:8}}];
 const cells=index(f);
 assert.ok(cells.blocked(p,0,flat));
 assert.ok(!cells.blocked({x:0,z:0},0,flat));
 f.segments[0].control.z=-8;cells.put(f);
 assert.ok(!cells.blocked(p,0,flat));
 f.segments[0].control.z=8;cells.reset([f]);
 assert.ok(cells.blocked(p,0,flat));
 cells.remove(f.id);
 assert.ok(!cells.blocked(p,0,flat));
 assert.ok(!index({id:'patch',kind:'flower-bed',points:f.points}).blocked({x:0,z:0},0,flat));
});

test('a moving vehicle stops at a thin fence before its centre reaches it',()=>{
 const cells=index(line('picket-fence')),state={x:0,z:-5,yaw:0,speed:12,steering:0,wheelbase:2.6};
 const advance=()=>stepDriving(state,{throttle:1,steer:0},.05,p=>!cells.blocked({...p,w:2,d:4},0,flat));
 for(let i=0;i<12&&state.speed;i++)advance();
 assert.equal(state.speed,0);
 for(let i=0;i<40;i++)advance();
 assert.ok(state.z<-2&&state.z>-2.3);
 assert.ok(cells.blocked({x:0,z:2.1,yaw:Math.PI/4,w:2,d:4},0,flat));
});

test('the 50 cm boundary applies to measured props and generated furniture',()=>{
 for(const h of [.49,.5,.501]){
  const bounds={min:{x:-1,y:1,z:0},max:{x:3,y:1+h,z:2}};
  assert.equal(lowObstacle(h),h<=.5);
  assert.deepEqual(propColliders(bounds,[]),h<=.5?[]:[{x:1,z:1,w:4,d:2}]);
  assert.equal(!!furnitureCollider([[0,2,0,1,h,1]]),h>.5);
 }
 for(const kind of ['pallet','wheel-stop','bench','shrub','road-sign','litter-bin','planter','bicycle','picnic-table','interior-chair','crate']){
  const e=generate(kind,1),bounds=new T.Box3().setFromObject(e.group);
  assert.equal(propColliders(bounds,e.colliders).length>0,!['pallet','wheel-stop'].includes(kind),kind);
 }
 const container=generate('iso-container',1);
 assert.equal(propColliders(new T.Box3().setFromObject(container.group),container.colliders),container.colliders);
});

test('cones, waste paper bins and security gates save and stand on the floor',()=>{
 for(const [kind,height,count] of [['traffic-cone',.751,1],['interior-waste-paper-bin',.336,0],['interior-security-gates',1.565,2]]){
  assert.ok(validObjectRecords([{kind,id:kind,x:0,z:0,yaw:0,seed:1}]),kind);
  const model=generate(kind,1),bounds=new T.Box3().setFromObject(model.group);
  assert.ok(Math.abs(bounds.min.y)<.001&&Math.abs(bounds.max.y-height)<.001,kind);
  const boxes=propColliders(bounds,model.colliders);
  assert.equal(boxes.length,count,kind);
  if(kind==='interior-security-gates'){
   assert.ok(boxes.some(b=>b.x+b.w/2<=-.5));
   assert.ok(boxes.some(b=>b.x-b.w/2>=.5));
   const ray=new T.Raycaster(new T.Vector3(0,1,1),new T.Vector3(0,0,-1));
   assert.equal(ray.intersectObject(model.group).length,0);
  }
 }
});

test('placed trees match the natural trunk after conversion, including the flared base',()=>{
 const tree={x:0,z:0},oak=generate('tree',7,'oak','landscape'),birch=generate('tree',7,'birch');
 assert.deepEqual(oak.trunk,treeTrunk(treeForm(7,'oak')));
 assert.deepEqual(birch.trunk,treeTrunk(treeForm(7,'birch',true)));
 assert.ok(oak.trunk.radius>birch.trunk.radius);
 for(const {trunk,colliders} of [oak,birch]){
  assert.equal(colliders[0].w,trunk.radius*2);
  const hit=(p,y=12)=>trunkBlocked(p,y,tree,12,trunk);
  assert.ok(hit({x:trunk.radius+.28,z:0}));
  assert.ok(!hit({x:trunk.radius+.3,z:0}));
  assert.ok(!hit(tree,12+trunk.height));
  assert.ok(hit({x:1.4,z:1.4,w:2,d:4,yaw:Math.PI/4}));
  assert.ok(!hit({x:3,z:0,w:2,d:4,yaw:0}));
 }
});

test('pump islands allow crossing the concrete base but keep the pump solid',()=>{
 const {parts,colliders}=sitePlan('petrol-station',0);
 const base=parts.find(p=>p.h===.15&&p.w===1.46);
 const blocked=z=>colliders.some(b=>Math.abs(base.x-b.x)<b.w/2+.29&&Math.abs(z-b.z)<b.d/2+.29);
 assert.ok(blocked(base.z));
 assert.ok(!blocked(base.z+1.1));
});
