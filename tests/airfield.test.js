import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {validAirfield,requireAirfield,airfieldHeight,airfieldSample,onAirfield,runwayDesignation,surfaceDistance} from '../src/world/airfield.js';
import {validWorld} from '../src/world/world-validation.js';
import {islandFile,initialIslandWorld,validIslandWorld} from '../src/world/alderney-world.js';

const runway=(id,points,priority=0)=>({id,name:id,kind:'runway',surface:'asphalt',width:30,priority,points});
function crossing(){
 return {elevation:72,magneticVariation:0,surfaces:[
  runway('east-west',[{x:-200,z:0},{x:200,z:0}],1),
  runway('north-south',[{x:0,z:-200},{x:0,z:200}]),
  {id:'taxiway',name:'A',kind:'taxiway',surface:'asphalt',width:18,points:[{x:-100,z:0},{x:-100,z:80},{x:-150,z:80}]},
  {id:'apron',name:'Apron',kind:'apron',surface:'concrete',points:[{x:-200,z:60},{x:-130,z:60},{x:-130,z:110},{x:-200,z:110}]}
 ]};
}
const world=airfield=>({version:3,points:{},ways:[],records:[],features:[],airfield});

test('crossing runways, taxiways and aprons grade to one level, with bounded smooth earthworks',()=>{
 const a=crossing();assert.ok(validAirfield(a));
 for(const [x,z] of [[0,0],[190,0],[0,-190],[-100,55],[-180,90],[0,30]]){
  assert.equal(airfieldHeight(a,x,z,150),72);
 }
 assert.equal(airfieldHeight(a,300,300,150),150);
 const middle=airfieldHeight(a,0,-244,150);
 assert.ok(middle>72&&middle<150);
 assert.equal(airfieldHeight({...a,surfaces:[]},0,0,150),150,'deleting all surfaces restores natural terrain');
 const before=JSON.stringify(a);airfieldHeight(a,40,40,110);
 assert.equal(JSON.stringify(a),before,'compiled grading never changes saved geometry');
});

test('surface coverage respects runway end planes, round taxiway joins and concave aprons',()=>{
 const a=crossing();
 assert.ok(onAirfield(a,200,14));assert.equal(onAirfield(a,201,14),false);
 assert.equal(surfaceDistance(a.surfaces[2],-94,86),0);
 assert.ok(surfaceDistance(a.surfaces[2],-90,90)>0);
 const apron={kind:'apron',points:[{x:0,z:0},{x:60,z:0},{x:60,z:20},{x:20,z:20},{x:20,z:60},{x:0,z:60}]};
 assert.equal(surfaceDistance(apron,10,50),0);assert.equal(surfaceDistance(apron,40,40),20);
});

test('graded landscape samples drain surface water locally without changing natural areas',()=>{
 const a=crossing(),wet={height:60,water:80,depth:20,slope:2,kind:'freshwater'};
 const p=airfieldSample(a,0,0,wet);
 assert.equal(p.height,72);assert.equal(p.kind,'grass');assert.equal(p.slope,0);assert.ok(p.depth<0);
 assert.deepEqual(airfieldSample(a,500,500,wet),wet);
 assert.deepEqual(wet,{height:60,water:80,depth:20,slope:2,kind:'freshwater'});
});

test('runway numbers use magnetic heading and exact reciprocal designations across north',()=>{
 const north=runway('north',[{x:0,z:0},{x:0,z:-200}]);
 assert.deepEqual(runwayDesignation(north),['36','18']);
 assert.deepEqual(runwayDesignation(north,4),['36','18']);
 assert.deepEqual(runwayDesignation(north,6),['35','17']);
 assert.deepEqual(runwayDesignation(crossing().surfaces[0],20),['07','25']);
 assert.deepEqual(runwayDesignation(crossing().surfaces[0],-20),['11','29']);
});

function invalidExamples(){
 const examples=[],bad=change=>{const a=crossing();change(a);examples.push(a);};
 bad(a=>a.elevation=NaN);bad(a=>a.magneticVariation=181);bad(a=>a.surfaces[0].priority=.5);
 bad(a=>a.surfaces[0].width=151);bad(a=>a.surfaces[0].points[1].x=-100);
 bad(a=>a.surfaces[0].points[0].z=499);
 bad(a=>a.surfaces[1].id=a.surfaces[0].id);
 bad(a=>a.surfaces[3].points=[{x:0,z:0},{x:40,z:40},{x:0,z:40},{x:40,z:0}]);
 bad(a=>a.surfaces[3].points=[{x:0,z:0},{x:40,z:0},{x:40,z:40},{x:20,z:0},{x:0,z:40}]);
 return examples;
}
test('invalid airfield edits reject crossings of apron edges, collapsed strips and out-of-bounds pavement',()=>{
 for(const a of invalidExamples()){
  assert.equal(validAirfield(a),false);assert.equal(validWorld(world(a)),false);assert.throws(()=>requireAirfield(a),/Invalid airfield/);
 }
 assert.ok(validWorld(world(undefined)),'old worlds need no airfield field');
 assert.equal(validWorld(world(null)),false);
});

test('airfield geometry survives Alderney JSON exports',()=>{
 const airfield=crossing();
 const restored=JSON.parse(JSON.stringify(islandFile({...initialIslandWorld(),airfield})));
 assert.ok(validIslandWorld(restored));assert.deepEqual(restored.airfield,airfield);
});

test('hosted PHP validation accepts the same airfield geometry and rejects invalid imports',t=>{
 const examples=[crossing(),...invalidExamples()].map(a=>world(JSON.parse(JSON.stringify(a))));
 const code=`require 'editor/validate.php'; $worlds=json_decode(stream_get_contents(STDIN)); echo json_encode(array_map('valid_world',$worlds));`;
 const result=spawnSync('php',['-r',code],{input:JSON.stringify(examples),encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.skip('PHP CLI unavailable');return;}
 assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),examples.map(validWorld));
});
