import test from 'node:test';
import assert from 'node:assert/strict';
import './three-loader.js';
import {streetDesigns,planterStyles,plantings,propDesign} from '../src/world/prop-design.js';
import {validObjectRecords} from '../src/world/objects.js';
import {splitObjectChunks,mergeObjectChunks,validObjectChunk} from '../src/world/object-chunks.js';
const {industrial}=await import('../src/assets/outdoor/industrial.js');
const {generate}=await import('../src/assets/assets.js');

const make=(kind,seed,options)=>generate(kind,seed,undefined,undefined,undefined,options).group;
function release(group){
 group.traverse(o=>{
  for(const resource of o.userData.owned??[])resource.dispose();
  if(o.isInstancedMesh)o.dispose();
 });
}
function geometry(group){
 let geo;
 group.traverse(o=>{if(!geo&&o.isMesh)geo=o.geometry;});
 return geo;
}

test('automatic planters cover every pairing and foliage locks preserve flower colours',()=>{
 const pairs=new Set();
 for(let seed=1;seed<=16;seed++){
  const {style,planting,accent}=propDesign('planter',seed);
  pairs.add(style+'/'+planting);
  assert.equal(propDesign('planter',seed,{foliageColour:'#778844'}).accent,accent);
 }
 assert.equal(pairs.size,16);
});

test('all trough and planting combinations stay within one draw and the near triangle budget',()=>{
 for(const planterStyle of planterStyles)for(const planting of plantings){
  const base={planterStyle,planting};
  const a=make('planter',43,base),b=make('planter',43,{...base,objectColour:'#336699',foliageColour:'#598024',accentColour:'#cc0099'});
  const g=geometry(a),other=geometry(b);
  assert.equal(a.children.length,1);
  assert.ok(g.index.count/3<=2100,planterStyle+' '+planting);
  assert.deepEqual(g.attributes.position.array,other.attributes.position.array);
  assert.notDeepEqual(g.attributes.color.array,other.attributes.color.array);
  assert.ok(g.attributes.position.array.every(Number.isFinite));
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
  release(a);release(b);
 }
});

test('street designs are stable and custom paint never changes another copy',()=>{
 for(const kind of Object.keys(streetDesigns)){
  const a=make(kind,17),b=make(kind,17),c=make(kind,17,{objectColour:'#dcef56',accentColour:'#db7876'});
  const g=geometry(a);
  assert.equal(g,geometry(b));
  assert.notEqual(g,geometry(c));
  assert.deepEqual(g.attributes.position.array,geometry(c).attributes.position.array);
  assert.notDeepEqual(g.attributes.color.array,geometry(c).attributes.color.array);
  assert.equal(propDesign(kind,2,{objectColour:'#dcef56'}).paint,0xdcef56);
  let disposed=false;
  g.addEventListener('dispose',()=>{disposed=true;});
  release(a);assert.equal(disposed,false);
  release(b);assert.equal(disposed,true);release(c);
 }
});

test('bicycle props provide a seated rider, handlebar and rideable footprint',()=>{
 const bike=generate('bicycle',17);
 assert.deepEqual(bike.colliders,[{x:0,z:0,w:1.45,d:.62}]);
 assert.ok(bike.driver.seat.x<0&&bike.driver.seat.y>.9);
 assert.equal(bike.driver.orientation,Math.PI/2);
 bike.driver.setSteering(.2);
 assert.ok(bike.driver.steering.rotation.y>Math.PI/2);
 release(bike.group);
});

test('wind turbine rotor uses the default seed when the record omits one',()=>{
 const {group,rotor,spin}=industrial({kind:'wind-turbine'});
 assert.equal(rotor.blades.rotation.z,1);
 spin(undefined,.25);
 assert.equal(rotor.blades.rotation.z,1.25);
 release(group);
});

test('colour and planting parameters survive world chunk storage and reject malformed settings',()=>{
 const record={kind:'planter',id:'p',x:50,z:50,yaw:0,seed:12,objectColour:'#009944',accentColour:'#aa55FF',
  planterStyle:'stone',foliageColour:'#008844',planting:'lavender'};
 const {manifest,chunks}=splitObjectChunks({records:[record]});
 const stored=new Map(JSON.parse(JSON.stringify([...chunks])));
 for(const [key,chunk] of stored)assert.ok(validObjectChunk(key,chunk));
 assert.deepEqual(mergeObjectChunks(manifest,stored).records,[record]);
 for(const invalid of [{kind:'bench'},{objectColour:'#444'},{accentColour:42},{planterStyle:'glass'},{planting:'unknown'},{foliageColour:null}]){
  assert.equal(validObjectRecords([{...record,...invalid}]),false);
 }
});

test('a custom finish on a baked mesh never leaks into its shared source',()=>{
 const original=make('football',1),first=geometry(original).attributes.color.array.slice();
 const custom=make('football',1,{objectColour:'#aa6622',accentColour:'#00bb44'}),next=make('football',1);
 assert.deepEqual(geometry(next).attributes.color.array,first);
 assert.notDeepEqual(geometry(custom).attributes.color.array,first);
 for(const group of [original,custom,next])release(group);
});
