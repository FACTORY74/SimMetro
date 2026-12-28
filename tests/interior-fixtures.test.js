import test from 'node:test';
import assert from 'node:assert/strict';
import {shopFixture,repairCapturedShopShelves} from '../src/assets/indoor/shop.js';
import {industrialEquipment} from '../src/assets/buildings/factory.js';
import {furnitureRandom} from '../src/assets/indoor/furniture-random.js';
import {captureInteriorItem} from '../src/world/interior-items.js';

function fixture(type,w,d,seed=1,x=0){
 const boxes=[],put=(...box)=>boxes.push(box);
 const along=(u,y,v,a,b,c,colour)=>w>=d?put(u,y,v,a,b,c,colour):put(v,y,u,c,b,a,colour);
 const random=furnitureRandom({x,z:0,level:0},seed);
 const generator=['rack','pallet','conveyor','machine','bench','locker'].includes(type)?industrialEquipment:shopFixture;
 generator(type,put,along,w,d,0x678478,random);
 return boxes;
}

function overlappingFaces(boxes){
 const overlaps=[];
 for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++)for(let axis=0;axis<3;axis++){
  const a=boxes[i],b=boxes[j],other=[0,1,2].filter(k=>k!==axis);
  if(!other.every(k=>Math.min(a[k]+a[k+3]/2,b[k]+b[k+3]/2)-
   Math.max(a[k]-a[k+3]/2,b[k]-b[k+3]/2)>1e-6))continue;
  for(const sign of [-1,1])if(Math.abs(a[axis]+sign*a[axis+3]/2-b[axis]-sign*b[axis+3]/2)<1e-6)
   overlaps.push(`${i}/${j} ${'xyz'[axis]} ${sign}`);
 }
 return overlaps;
}

test('shop and industrial fixtures avoid overlapping coplanar faces',()=>{
 const sizes={
  supply:[1.8,.53],gondola:[1.8,.8],chiller:[1.8,.8],checkout:[1.8,.9],
  display:[1.4,.8],lampStand:[.7,.7],rail:[1.5,.6],mirror:[.8,.1],
  rack:[1.2,3],pallet:[1.35,1.12],conveyor:[4,1.04],machine:[2.35,2],
  bench:[1.85,1],locker:[.6,2.5]
 };
 for(const [type,[w,d]] of Object.entries(sizes))for(const [a,b] of [[w,d],[d,w]])
  for(const seed of [0,1,2,17])
   assert.deepEqual(overlappingFaces(fixture(type,a,b,seed)),[],`${type} ${a} x ${b}, seed ${seed}`);
});

test('shelf contents are stable per seed and vary by seed and fixture position',()=>{
 for(const [type,w,d] of [['supply',1.8,.53],['gondola',1.8,.8],['chiller',1.8,.8],['rack',1.2,3]]){
  const first=fixture(type,w,d,1),second=fixture(type,w,d,2);
  assert.deepEqual(fixture(type,w,d,1),first);
  assert.notDeepEqual(second.map(box=>box.slice(0,6)),first.map(box=>box.slice(0,6)),`${type} positions`);
  assert.notDeepEqual(second.map(box=>box[6]),first.map(box=>box[6]),`${type} colours`);
  assert.notDeepEqual(fixture(type,w,d,1,1),first,type);
 }
});

test('previously captured shop shelving is repaired without changing saved pieces or contents',()=>{
 for(const [w,d,rows] of [[1.8,.8,3],[.82,4.23,3],[.58,5.5,4]]){
  const boxes=[],put=(...box)=>boxes.push(box);
  const along=(u,y,v,a,b,c,colour)=>w>=d?put(u,y,v,a,b,c,colour):put(v,y,u,c,b,a,colour);
  const length=Math.max(w,d),depth=Math.min(w,d),count=Math.floor(length/.44),spacing=length/count;
  along(0,.1,0,length,.2,depth,0x678478);
  for(const s of [-1,1])along(s*(length/2-.04),rows*.21+.12,0,.08,rows*.42+.24,depth,0x344851);
  for(let i=0;i<rows;i++){
   const y=.23+i*.42;
   along(0,y,0,length,.065,depth,0xf5ecdb);
   for(let j=0;j<count;j++){
    const h=.2+((j+i)%3)*.045,u=(j+.5-count/2)*spacing;
    along(u,y+.035+h/2,0,spacing*.72,h,depth-.15,0xdca350);
    along(u,y+.14,0,spacing*.46,.08,depth-.13,0xf5ecdb);
   }
  }
  const pieces=captureInteriorItem(boxes,0,3).interiorPieces,before=structuredClone(pieces);
  assert.ok(overlappingFaces(pieces).length>0);
  const repaired=repairCapturedShopShelves(pieces);
  assert.deepEqual(overlappingFaces(repaired),[]);
  assert.deepEqual(pieces,before);
  for(let i=0;i<rows;i++){
   const index=3+i*(1+2*count);
   assert.deepEqual(repaired.slice(index+1,index+1+2*count),pieces.slice(index+1,index+1+2*count));
  }
  const unrelated=pieces.slice(0,-1);
  assert.equal(repairCapturedShopShelves(unrelated),unrelated);
  const current=fixture('gondola',w,d);
  assert.equal(repairCapturedShopShelves(current),current);
 }
});
