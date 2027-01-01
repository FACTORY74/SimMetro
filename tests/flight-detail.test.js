import test from 'node:test';
import assert from 'node:assert/strict';
import {reduceFlightDetail} from '../src/streaming/flight-detail.js';
import {interiorOwners} from '../src/world/interior-streaming.js';

const buildingKinds=new Set(['house','garden-shed','greenhouse']);
function fixture(records,{mounted=[],proxies=[],pinned=[]}={}){
 const all=new Map(records.map(record=>[record.id,record])),entities=new Map(mounted.map(id=>[id,{}]));
 const ready=new Set(proxies);
 return (x=0)=>{
  const nearby=new Map(all);
  reduceFlightDetail(nearby,{position:{x,z:0},entities,buildingKinds,hasProxy:id=>ready.has(id),
   getRecord:id=>all.get(id),pinned});
  return nearby;
 };
}

test('flight detail requires a complete building proxy and uses separate enter and exit distances',()=>{
 const records=[
  {id:'near',kind:'house',x:159,z:0},
  {id:'new',kind:'house',x:170,z:0},
  {id:'resident',kind:'house',x:170,z:0},
  {id:'far',kind:'house',x:190,z:0},
  {id:'no-proxy',kind:'house',x:300,z:0}
 ];
 const nearby=fixture(records,{mounted:['resident','far'],proxies:['near','new','resident','far']})();
 assert.deepEqual([...nearby.keys()],['near','resident','no-proxy']);
 assert.ok(fixture(records,{proxies:['new']})(11).has('new'),'detail returns inside the entry radius');
});

test('support trees are removed together, but protected descendants retain every ancestor',()=>{
 const records=[
  {id:'home',kind:'house',x:250,z:0},
  {id:'table',kind:'table',x:250,z:0,supportId:'home',floorLevel:0},
  {id:'lamp',kind:'interior-table-lamp',x:250,z:0,supportId:'table'},
  {id:'shed',kind:'garden-shed',x:300,z:0},
  {id:'cargo',kind:'crate',x:300,z:0,supportId:'shed'}
 ];
 const reduced=fixture(records,{proxies:['home','shed'],pinned:['lamp']})();
 assert.deepEqual([...reduced.keys()],['home','table','lamp']);
 assert.equal(interiorOwners(reduced).get('lamp'),'home');
});

test('small distant objects are omitted without removing unrelated or pinned objects',()=>{
 const records=[
  {id:'bike',kind:'bicycle',x:111,z:0},
  {id:'occupied',kind:'bicycle',x:200,z:0},
  {id:'bench',kind:'bench',x:120,z:0},
  {id:'tree',kind:'tree',x:250,z:0},
  {id:'car',kind:'car',x:250,z:0}
 ];
 const nearby=fixture(records,{mounted:['bench'],pinned:['occupied']})();
 assert.deepEqual([...nearby.keys()],['occupied','bench','tree','car']);
});
