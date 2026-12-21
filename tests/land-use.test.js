import test from 'node:test';
import assert from 'node:assert/strict';
import {alderney} from '../src/world/alderney.js';
import {createTerrainEdits,validTerrainEdits} from '../src/world/terrain-edits.js';
import {initialIslandWorld,islandFile,validIslandWorld,project} from '../src/world/alderney-world.js';
import {covers,finishes,createLandUse,grassStyle} from '../src/world/land-use.js';

test('WorldCover uses north-down Alderney coordinates and all local classes',()=>{
 const land=alderney.landUse;
 assert.deepEqual([...new Set(land.cells)].sort(),covers.map(c=>c.code));
 assert.equal(land.referenceAt(0,0),30);
 assert.equal(land.referenceAt(-3000,-2800),80);
 assert.equal(land.referenceAt(4096,4096),0);
 assert.equal(land.cells.length,1320*624);
});

test('only unmown grassland grows tufts and repainting updates the style',()=>{
 for(const {code} of [...covers,...finishes]){
  assert.equal(grassStyle(code),({30:'grass',301:'flowers',303:'long'})[code]??null);
 }
 const edits=createTerrainEdits(()=>0),land=createLandUse(project,edits);
 const style=()=>grassStyle(land.materialAt(0,0)?.code);
 assert.equal(style(),'grass');
 for(const [code,expected] of [[301,'flowers'],[302,null],[303,'long'],[501,null],[0,'grass']]){
  edits.begin('paint',code);edits.stamp(0,0,6,1);edits.finish();
  assert.equal(style(),expected);
 }
 edits.undo();assert.equal(style(),null);
 edits.redo();assert.equal(style(),'grass');
});

test('specialty brushes keep their parent class, history and saved finish',()=>{
 const edits=createTerrainEdits(()=>0),land=createLandUse(project,edits);
 for(const finish of finishes){
  edits.load([],[[0,0,248]]);
  assert.equal(land.materialAt(0,0).code,10);
  edits.begin('paint',finish.code);edits.stamp(0,0,8,1);edits.finish();
  assert.equal(land.at(0,0),finish.parent);
  assert.equal(land.materialAt(0,0),finish);
  edits.undo();assert.equal(edits.paintAt(0,0),248);
  edits.redo();
  const world=islandFile({...initialIslandWorld(),landUseEdits:edits.serializePaint()});
  assert.ok(validIslandWorld(world));
  edits.load([],JSON.parse(JSON.stringify(world.landUseEdits)));
  assert.equal(land.materialAt(0,0),finish);
  edits.begin('paint',0);edits.stamp(0,0,8,1,undefined,.75);edits.finish();
  assert.equal(land.at(0,0),land.referenceAt(0,0));
  edits.begin('paint',0);edits.stamp(0,0,8,1);edits.finish();
  assert.equal(edits.paintAt(0,0),0);
 }
});

test('paint crosses tile edges, respects protection and shares sculpt history',()=>{
 const edits=createTerrainEdits(()=>0),land=createLandUse(project,edits);
 const original=land.at(-64,0);
 const code=original===10?40:10;
 edits.begin('paint',code);edits.stamp(-64,0,12,1,(x,z)=>z>0);
 assert.equal(edits.finish().painting,true);
 assert.equal(land.at(-66,0),code);
 assert.equal(land.at(-62,0),code);
 assert.equal(edits.paintAt(-64,2),0);
 assert.equal(edits.offset(-64,0),0);
 assert.equal(land.referenceAt(-64,0),original);
 edits.begin('raise');edits.stamp(-64,0,5,1);edits.finish();
 assert.equal(edits.undo().painting,false);
 assert.equal(land.at(-64,0),code);
 edits.undo();assert.equal(land.at(-64,0),original);
 edits.redo();assert.equal(land.at(-64,0),code);
 edits.begin('paint',0);edits.stamp(-64,0,12,1);edits.finish(true);
 assert.equal(land.at(-64,0),code);
 edits.begin('paint',0);edits.stamp(-64,0,12,1);edits.finish();
 assert.equal(land.at(-64,0),original);
});

test('repeated gentle strokes can replace and erase another material',()=>{
 const edits=createTerrainEdits(()=>0),land=createLandUse(project,edits);
 for(const code of [10,40,0]){
  edits.begin('paint',code);
  for(let i=0;i<40;i++)edits.stamp(0,0,6,1,undefined,.1);
  edits.finish();
  assert.equal(land.at(0,0),code||land.referenceAt(0,0));
 }
 assert.equal(edits.paintAt(0,0),0);
});

test('land-use layer round trips separately and clears on legacy loads',()=>{
 const edits=createTerrainEdits(()=>0);
 edits.begin('paint',90);edits.stamp(0,0,8,1,undefined,.25);edits.finish();
 const rows=edits.serializePaint();
 const world=JSON.parse(JSON.stringify(islandFile({...initialIslandWorld(),landUseEdits:rows})));
 assert.ok(validIslandWorld(world));
 assert.equal(world.terrainEdits,undefined);
 edits.load(world.terrainEdits,world.landUseEdits);
 assert.deepEqual(edits.serializePaint(),rows);
 assert.equal(edits.paintAt(0,0)>>3,8);
 edits.load();assert.deepEqual(edits.serializePaint(),[]);
 for(const row of [[0,0,256],[0,0,263],[0,0,512],[0,0,7],[1,0,40],[4098,0,40]])assert.equal(validTerrainEdits([row],true),false);
 assert.equal(validIslandWorld({...world,landUseEdits:[rows[0],rows[0]]}),false);
});
