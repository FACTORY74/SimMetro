import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlayerPosition} from '../src/world/player-position.js';

const revision='a'.repeat(64),next='b'.repeat(64);
const player={x:1536.25,y:8.95,z:-4032.7},yaw=-3.8,pitch=.4;
function browser(){
 const data=new Map();
 const storage={
  writes:0,
  getItem:key=>data.get(key)??null,
  setItem(key,value){data.set(key,value);this.writes++;},
  removeItem:key=>data.delete(key)
 };
 return {data,storage,open:(rev=revision,scope='shared:/world/')=>createPlayerPosition(scope,rev,()=>storage)};
}

test('rejoining restores absolute foot coordinates and view for this browser and world',()=>{
 const {open,storage}=browser();
 const session=open();
 assert.equal(session.load(),null);
 session.save(player,yaw,pitch);
 session.save(player,yaw,pitch);
 assert.equal(storage.writes,1);
 assert.deepEqual(open().load(),{revision,...player,yaw,pitch});
 assert.equal(open(revision,'local:/world/').load(),null);
 assert.equal(open(revision,'shared:/another/').load(),null);
 assert.equal(browser().open().load(),null);
 session.save(player,.9,0);
 assert.equal(open().load().yaw,.9);
 session.clear();
 assert.equal(open().load(),null);
});

test('a changed revision removes the previous location, leaving editor storage alone',()=>{
 const {data,open}=browser();
 data.set('simmetro-shared-draft','untouched');
 open().save(player,yaw,pitch);
 assert.equal(open(next).load(),null);
 assert.equal(open().load(),null);
 assert.deepEqual([...data],[['simmetro-shared-draft','untouched']]);
});

test('publishing or saving a changed world invalidates the position during the session',()=>{
 const {open}=browser(),session=open();
 session.save(player,yaw,pitch);
 session.changeRevision(revision);
 assert.equal(open().load().x,player.x);
 session.changeRevision(next);
 assert.equal(open().load(),null);
 session.save(player,yaw,pitch);
 assert.equal(open(next).load().revision,next);
});

test('a stale tab cannot overwrite a location saved on a newer revision',()=>{
 const {open}=browser(),older=open(),newer=open(next);
 older.save(player,yaw,pitch);
 assert.equal(newer.load(),null);
 newer.save(player,1,0);
 older.save({...player,x:0},yaw,pitch);
 assert.equal(open(next).load().yaw,1);
});

test('damaged or invalid positions are discarded without affecting entry',()=>{
 const {data,open}=browser();
 const session=open();
 session.save(player,yaw,pitch);
 const [key]=data.keys(),valid={revision,...player,yaw,pitch};
 for(const value of ['{','null','{}',...[
  {x:1e12},{y:null},{z:'1'},{pitch:1.51},{yaw:undefined}
 ].map(fields=>JSON.stringify({...valid,...fields}))]){
  data.set(key,value);
  assert.equal(open().load(),null);
  assert.ok(!data.has(key));
 }
 session.save({...player,x:NaN},yaw,pitch);
 assert.equal(data.size,0);
});

test('denied access and exhausted storage do not interrupt play',()=>{
 const denied=()=>{throw Error('Storage blocked');};
 for(const getStorage of [denied,()=>({getItem:()=>null,setItem:denied,removeItem:denied})]){
  const session=createPlayerPosition('shared:/world/',revision,getStorage);
  assert.equal(session.load(),null);
  session.save(player,yaw,pitch);
  session.clear();
  session.changeRevision(next);
 }
});
