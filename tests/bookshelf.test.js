import test from 'node:test';
import assert from 'node:assert/strict';
import {bookshelf,bookshelfKeyPosition} from '../src/assets/indoor/bookshelf.js';
import {interiorItemKey} from '../src/world/interior-items.js';

function generate(item,seed=12){
 const boxes=[];
 const along=(u,y,v,a,b,c,colour)=>{
  const [x,z,w,d]=item.w>=item.d?[u,v,a,c]:[v,u,c,a];
  boxes.push([x,y,z,w,b,d,colour]);
 };
 bookshelf(along,item,seed);
 return boxes;
}

test('bookshelf panels close the short ends and back while leaving the front open',()=>{
 for(const [w,d] of [[.48,1.6],[1.6,.48]]){
  const item={x:2,z:-3,w,d,level:1};
  const boxes=generate(item),length=Math.max(w,d),depth=Math.min(w,d);
  const long=w>=d?0:2,short=w>=d?2:0,longSize=long+3,shortSize=short+3;
  for(const [i,sign] of [-1,1].entries()){
   const panel=boxes[i];
   assert.equal(panel[long],sign*(length/2-.04));
   assert.equal(panel[short],0);
   assert.equal(panel[longSize],.08);
   assert.equal(panel[shortSize],depth);
  }
  const back=boxes[2];
  assert.equal(back[longSize],length-.16);
  assert.equal(back[short],-depth/2+.02);
  assert.equal(back[shortSize],.04);
  for(const shelf of boxes.slice(3,8)){
   assert.equal(shelf[longSize],length-.16);
   assert.equal(shelf[shortSize],depth-.04);
   assert.ok(Math.abs((shelf[short]-shelf[shortSize]/2)-(back[short]+back[shortSize]/2))<1e-10);
  }
  for(const book of boxes.slice(8)){
   assert.ok(Math.abs(book[long])+book[longSize]/2<=length/2-.08+1e-10);
   assert.ok(Math.abs(book[short])+book[shortSize]/2<depth/2);
   assert.ok(book[short]-book[shortSize]/2>back[short]+back[shortSize]/2);
   assert.ok(Array.from({length:4},(_,i)=>.255+.43*i)
    .some(y=>Math.abs(book[1]-book[4]/2-y)<1e-10));
  }
  assert.ok(boxes.length>8);
  assert.deepEqual(generate(item),boxes);
  assert.notDeepEqual(generate(item,13),boxes);
 }
});

test('correcting shelf panels preserves previously saved removal keys',()=>{
 for(const [w,d] of [[.48,1.6],[1.6,.48]]){
  const item={type:'shelf',x:2,z:-3,w,d,level:1};
  const previous=w>=d?[item.x,4,item.z-(d/2-.04)]:[item.x-(w/2-.04),4,item.z];
  const descriptor={level:item.level,type:item.type,boxes:generate(item),keyPosition:bookshelfKeyPosition(item,3)};
  assert.equal(interiorItemKey(descriptor),[item.level,item.type,...previous].join('|'));
 }
});
