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

test('a changed revision preserves the location, leaving editor storage alone',()=>{
 const {data,open}=browser();
 data.set('simmetro-shared-draft','untouched');
 open().save(player,yaw,pitch);
 const updated=open(next);
 assert.deepEqual(updated.load(),{revision,...player,yaw,pitch});
 updated.save(player,yaw,pitch);
 assert.deepEqual(open(next).load(),{revision:next,...player,yaw,pitch});
 assert.equal(data.get('simmetro-shared-draft'),'untouched');
});

test('saving a changed world preserves the position during the session',()=>{
 const {open}=browser(),session=open();
 session.save(player,yaw,pitch);
 session.changeRevision(revision);
 assert.equal(open().load().x,player.x);
 session.changeRevision(next);
 assert.equal(open().load().x,player.x);
 session.save(player,yaw,pitch);
 assert.equal(open(next).load().revision,next);
});

test('a tab can save a newly changed position after another world revision',()=>{
 const {open}=browser(),older=open(),newer=open(next);
 older.save(player,yaw,pitch);
 assert.equal(newer.load().yaw,yaw);
 newer.save(player,1,0);
 older.save({...player,x:0},yaw,pitch);
 assert.deepEqual(open(next).load(),{revision,...player,x:0,yaw,pitch});
});

test('an unchanged inactive tab does not overwrite another tab',()=>{
 const {open}=browser(),first=open(),second=open(next);
 first.save(player,yaw,pitch);
 second.load();
 second.save({...player,x:12},1,0);
 first.save(player,yaw,pitch);
 assert.equal(open(next).load().x,12);
});

test('flying and editor viewpoints restore camera and walking anchor',()=>{
 const {open}=browser(),camera={x:100,y:80,z:-200};
 open().save(camera,yaw,pitch,{viewMode:'fly',player});
 assert.deepEqual(open(next).load(),{revision,...camera,yaw,pitch,viewMode:'fly',player});
});

test('damaged or invalid positions are reported without deleting saved data',()=>{
 const {data,open,storage}=browser();
 const session=open();
 session.save(player,yaw,pitch);
 const [key]=data.keys(),valid={revision,...player,yaw,pitch};
 for(const value of ['{','null','{}',...[
  {x:1e12},{y:null},{z:'1'},{pitch:1.51},{yaw:undefined},
  {viewMode:'fly',player:{...player,y:NaN}},{viewMode:'editor',player}
 ].map(fields=>JSON.stringify({...valid,...fields}))]){
  data.set(key,value);
  const errors=[],reader=createPlayerPosition('shared:/world/',revision,()=>storage,message=>errors.push(message));
  assert.equal(reader.load(),null);
  assert.ok(errors.some(message=>message?.includes('Could not restore')));
  assert.equal(data.get(key),value);
 }
 session.save({...player,x:NaN},yaw,pitch);
 assert.equal(data.size,1);
});

test('a corrupt saved position is not replaced until the user moves',()=>{
 const {data,storage,open}=browser(),key='simmetro-player-position:shared:/world/';
 data.set(key,'{');
 const errors=[],session=createPlayerPosition('shared:/world/',revision,()=>storage,message=>errors.push(message));
 assert.equal(session.load(),null);
 session.save(player,yaw,pitch);
 session.changeRevision(next);
 session.save(player,yaw,pitch);
 assert.equal(data.get(key),'{');
 session.save({...player,x:player.x+1},yaw,pitch);
 assert.equal(open().load().x,player.x+1);
 assert.equal(errors.at(-1),null);
});

test('denied access and exhausted storage are reported without interrupting play',()=>{
 const denied=()=>{throw Error('Storage blocked');};
 for(const getStorage of [denied,()=>({getItem:()=>null,setItem:denied,removeItem:denied})]){
  const errors=[],session=createPlayerPosition('shared:/world/',revision,getStorage,message=>errors.push(message));
  assert.equal(session.load(),null);
  session.save(player,yaw,pitch);
  session.clear();
  session.changeRevision(next);
  assert.ok(errors.some(message=>message?.includes('Storage blocked')));
 }
});

test('a failed position save is retried and clears its warning on success',()=>{
 const {storage,open}=browser(),errors=[],setItem=storage.setItem;
 let fail=true;
 storage.setItem=function(key,value){
  if(fail)throw Error('Storage full');
  setItem.call(this,key,value);
 };
 const session=createPlayerPosition('shared:/world/',revision,()=>storage,message=>errors.push(message));
 session.save(player,yaw,pitch);
 assert.match(errors.at(-1),/Storage full/);
 fail=false;
 session.save(player,yaw,pitch);
 assert.equal(errors.at(-1),null);
 assert.deepEqual(open().load(),{revision,...player,yaw,pitch});
});
