import {designControls} from './editor/design-fields.js';
import {createObjectFields,personValueError,sofaValueError} from './editor/object-fields.js';
import {createTerrainPool,workerCount} from './streaming/terrain-pool.js';
import {createVegetationStream,treeCell,VEGETATION_CELL} from './streaming/vegetation-cells.js';
import {createVegetationView} from './rendering/vegetation-view.js';
import {createTileStream} from './streaming/tiles.js';
import {createModelQueue} from './streaming/models.js';
import {createFrameScheduler,measureFrameTime} from './streaming/scheduler.js';
import {buildPriority,distanceToBounds} from './streaming/priority.js';
import {createFlightBenchmark} from './debug/flight-benchmark.js';
import {createProxyCells} from './streaming/proxy-cells.js';
import {reduceFlightDetail} from './streaming/flight-detail.js';
import {createProxyView} from './rendering/proxy-view.js';
import {createBuildingBatches} from './rendering/building-batches.js';
import {createTurbineView} from './rendering/turbine-view.js';
import {createGrassRefreshQueue} from './streaming/grass-refresh.js';
import {createCells,createObjectCells,featureBounds} from './streaming/cells.js';
import {withBarriers,lowObstacle,propColliders,trunkBlocked} from './world/obstacles.js';
import * as T from 'three';
import {loadLandscape,setupTour} from './landscape-tour.js';
import {createGroundMaterial} from './rendering/ground-material.js';
import {setInteriorTextures} from './assets/indoor/interior-materials.js';
import {loadTextureMaps} from './rendering/water-maps.js';
import {moveWater,prepareWater} from './rendering/landscape.js';
import {CHUNK,chunkKey,localPosition,foundation,onFoundation,surfaceFrame} from './world/world.js';
import {generate} from './assets/assets.js';
import {prepareVanTextures} from './assets/vehicles/van.js';
import {isFuelStop,isServiceSite,siteGround} from './world/service-sites.js';
import {isCommercialPlan} from './world/commercial-plans.js';
import {buildingBlocked,buildingFloor,accessHeight,stride} from './world/plan-geometry.js';
import {setupBuildingPreview,hallDimensions,greenhouseDimensions,shedSettings} from './editor/house-preview.js';
import {canReachDoor} from './world/doors.js';
import {validShed,defaultShed,shedDoorsOpen,shedDoorOffset} from './world/garden-shed.js';
import {validGreenhouse,defaultGreenhouse} from './world/greenhouse.js';
import {validHall} from './world/hall-plans.js';
import {roadSurface} from './world/roads.js';
import {inRoadBounds,compileRoads,moveRoadPoint,nearestRoadNode,addRoadWay,snapRoadPoint,deleteRoadSegment,pickRoad} from './world/road-vectors.js';
import {createTerrainTile,GRASS_RADIUS} from './rendering/terrain.js';
import {createRoadEditor} from './rendering/road-editor.js';
import {createFillOutline} from './rendering/fill-outline.js';
import {createAdaptiveLod} from './rendering/adaptive-lod.js';
import {createAirTraffic} from './rendering/air-traffic.js';
import {createEnvironment} from './environment/environment.js';
import {bindEnvironmentPreferences} from './environment/preferences.js';
import {transformFromKeys} from './editor/transform.js';
import {loadSharedWorld,loadSharedObjectChunks} from './world/shared-world.js';
import {createObjectChunkStream,objectChunkKey} from './world/object-chunks.js';
import {createPlayerPosition} from './world/player-position.js';
import {createLockedLook} from './rendering/locked-look.js';
import {loadLocalWorld,loadEditableLocalWorld,createLocalSaver,createLocalDraft,createRecordWorldSnapshot,createLocalSaveTransport} from './world/local-world.js';
import {validObjectRecords,addWorldObject,defaultTreeObject,addDefaultTreeObject} from './world/objects.js';
import {createGolfMeter} from './rendering/golf-meter.js';
import {createGolfPlay} from './world/golf-play.js';
import {createGolfOverlay,golfCamera} from './rendering/golf-overlay.js';
import {golfBallSurface,golfBallRadius,sinkGolfBall} from './world/golf.js';
import {terrainPatchAt,validFeature,grassExclusionArea,isLinearFeature,isTerrainPatch,pointInFeatureArea} from './world/features.js';
import {createStreetlights} from './rendering/streetlights.js';
import {createVehicleLights} from './rendering/vehicle-lights.js';
import {parkingBayOccupied,parkingBays,parkingRegistry,parkingVisitInputs} from './world/parking.js';
import {alignToWall,groupConflict} from './world/object-groups.js';
import {createGroupControls} from './editor/group-controls.js';
import {createPlacementPreview} from './editor/placement-preview.js';
import {createInteriorLighting} from './rendering/interior-lighting.js';
import {createInteriorFade} from './rendering/interior-fade.js';
import {buildingInteriorState,interiorOwners} from './world/interior-streaming.js';
import {createTyreSpray} from './rendering/tyre-spray.js';
import {createWorldView} from './rendering/world-view.js';
import {boundaryControls} from './editor/boundary-fields.js';
import {createFeature,createFeatureHandles} from './rendering/features.js';
import {createTrafficStream,createJourneySelector} from './streaming/traffic-stream.js';
import {trafficVehicleSize} from './world/traffic-rules.js';
import {createJourneyOverlay} from './rendering/journey-overlay.js';
import {generateTown} from './world/town-generator.js';
import {drawMinimap,zoomMinimap,updateWindIndicator} from './rendering/minimap.js';
import {populateMappedBuildings} from './world/osm-buildings.js';
import {configureSurface} from './world/terrain-surface.js';
import {onAirfield,surfaceDistance,airfieldSurfaceHeight,changedAirfieldBounds,boundsTouch} from './world/airfield.js';
import {createTerrainEditor} from './editor/terrain-editor.js';
import {createObjectPicker} from './editor/object-picker.js';
import {updateParkingBuildingSelector} from './editor/parking-buildings.js';
import {createTerrainPatchPicker} from './editor/terrain-patch-picker.js';
import {terrainPatchPreview} from './rendering/terrain-patch-preview.js';
import {createAirfieldEditor} from './editor/airfield-editor.js';
import {quayMaterials} from './rendering/quays.js';
import {blockMaterial} from './rendering/terrain-block.js';
import {createBlockEditor} from './editor/terrain-block-editor.js';
import {polygonLayers,isTerrainBlock,validQuays,quayAt,changedQuayBounds,requireQuays} from './world/quays.js';
import {createQuayEditor} from './editor/quay-editor.js';
import {flightState,stepFlight,gearFrame} from './world/aircraft.js';
import {harbourPlans} from './world/harbour-plans.js';
import {deckPosition,deckHeight,beginBoardingJump,jumpDeck,onBoat,walkDeck,stern,bridge,atHelm,atStern,shorePoint,navigable,stepBoat,canBoardBoat,boatBoardingReach,boatTransferHeight,boatBobbing} from './world/boating.js';
import {stepDriving,wrappedAngle,vehiclePoint,vehicleDistance,rectanglesOverlap,vehicleSamples,vehicleExit,vehicleBuildingBlocked} from './world/driving.js';
import {createPersonState,stepPerson} from './world/person.js';
import {createPlayerView} from './rendering/player-view.js';
import {createTrafficDriver,updateTrafficDriver,TRAFFIC_DRIVER_RADIUS} from './rendering/traffic-driver.js';
import {objectSeats,worldSeats,nearestSeat} from './world/seating.js';
import {findClimb,hitsHighEdge,stepClimb} from './world/climbing.js';
import {createRouteLookup} from './world/person-route.js';
import {footballSurfaces,ballRadius,footballState,kickBall,throwBall,stepBall} from './world/football.js';
import {createObstacleIndex} from './world/obstacle-index.js';
import {TREE_EFFECT_RADIUS,BOAT_EFFECT_RADIUS,TURBINE_EFFECT_RADIUS,PERSON_EFFECT_RADIUS,effectWeight} from './world/object-effects.js';
import {containerFloorContains,containerFloorHeight,isIndustrial,industrialSpec,nearestContainerDoor} from './world/industrial.js';
import {isRug,isInteriorItem,isHouseplant,interiorRecords} from './world/interior-items.js';
import {stackable,stackAbove,carryStack,clearSupport,validStacks,floorRoom} from './world/stacks.js';
import {restOn,dropTarget,supportPoint} from './editor/stack.js';
const $=id=>document.getElementById(id), stage=(s,n)=>{$('status').textContent=s;$('progress').value=n;};
const editKind=()=>$('edit-kind').value==='terrain-patch'?$('terrain-patch-tool').value:$('edit-kind').value;
const landscape=await loadLandscape(document.body.dataset.landscape);
const starterTown=landscape.id==='starter-town';
const terrainEdits=landscape.terrainEdits;
let airfield,quays=[],removedTrees=new Set(),selectedDefaultTree=null;
configureSurface(landscape,()=>airfield,()=>quays);
const height=(x,z)=>landscape.height(x,z);
const island=landscape?.roadEditor;
const worldEditor=island;
const camera=new T.PerspectiveCamera(65,innerWidth/innerHeight,.08,35000);
const scene=new T.Scene(),environment=createEnvironment(scene,landscape,camera),streetlights=createStreetlights(scene),interiorLighting=createInteriorLighting(scene);
const updateVehicleLights=createVehicleLights(scene);
const showTimings=new URLSearchParams(location.search).has('perf');
const textureReady=Promise.all([loadTextureMaps(),prepareVanTextures()]).then(([{water,interiors}])=>{
 setInteriorTextures(interiors);
 return prepareWater(water);
});
const tyreSpray=createTyreSpray(scene);
const worldView=await createWorldView(scene,camera,showTimings);
const {renderer}=worldView,canvas=renderer.domElement;
$('viewport').append(canvas);
// Keep high-altitude overflights in range. Local terrain still uses its
// usual streaming radius and distance fog.
const updateAirTraffic=createAirTraffic(scene);
stage('Preparing terrain…',1);
// Measured before loading work starts to disturb the frame rate.
const frameTime=await measureFrameTime();
const lod=createAdaptiveLod(worldView.mobile,{refresh:1000/frameTime});
worldView.setResolution(lod.resolutionScale);
const origin=new T.Vector3(),player={x:0,y:0,z:14},eye={x:0,y:1.65,z:14};let yaw=0,pitch=0,mode='walk',vy=0,selected=null,selectionBox=null,keys=new Set(),look=false,drag=null;const tiles=new Map(),entities=new Map(),featureEntities=new Map(),roadData={points:{},ways:[],roads:[]};let records=[],features=[],serial=0;const sharedMode=starterTown||document.body.dataset.worldMode!=='local';let localSaver=null;
$('mode').hidden=sharedMode;
const positionScope=(sharedMode?'shared:':'local:')+new URL('.',location.href).pathname;
let playerPosition,updateMap,savedPlayerPosition=null;
const positionSaveError=message=>{$('position-save-status').textContent=message??'';};
let aboard=null,boardingJump=null,driving=null,driveDirty=false,driveNotice='',drivingSnapshot=null,sitting=null,climbing=null,jumpStart=null,jumpRecoil=null;
let minimapRange=150,lastMinimap=0,showTileLines=$('tile-lines').checked;
let controllerEnabled=false,touchLook=null;
const touchPointers=new Map(),touchButtons=[...document.querySelectorAll('[data-control]')];let objectChunkManifest=null,objectChunkStream=null,objectChunkRetryAt=0,localStreamRevision=null,localHydration=null,localStreamingReady=false,localResume=null;
function clearController(){touchPointers.clear();touchLook=null;for(let button of touchButtons)button.removeAttribute('data-held');}
function setController(enabled){
 controllerEnabled=enabled;clearController();$('touch-controller').hidden=!enabled;$('controller-toggle').setAttribute('aria-pressed',String(enabled));document.body.classList.toggle('controller-active',enabled);
 if(enabled&&document.pointerLockElement)document.exitPointerLock();
}
$('controller-toggle').onclick=()=>setController(!controllerEnabled);
for(let button of touchButtons){
 button.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();button.setPointerCapture(e.pointerId);touchPointers.set(e.pointerId,button);button.setAttribute('data-held','');});
 const release=e=>{if(touchPointers.get(e.pointerId)!==button)return;touchPointers.delete(e.pointerId);if(![...touchPointers.values()].includes(button))button.removeAttribute('data-held');};
 button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);
}
const lookPad=$('touch-look');
lookPad.addEventListener('pointerdown',e=>{if(touchLook||e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();lookPad.setPointerCapture(e.pointerId);touchLook={id:e.pointerId,x:e.clientX,y:e.clientY};});
lookPad.addEventListener('pointermove',e=>{if(!touchLook||touchLook.id!==e.pointerId)return;yaw-=(e.clientX-touchLook.x)*.006;pitch=Math.max(-1.5,Math.min(1.5,pitch-(e.clientY-touchLook.y)*.006));touchLook.x=e.clientX;touchLook.y=e.clientY;});
const releaseLook=e=>{if(touchLook?.id===e.pointerId)touchLook=null;};
lookPad.addEventListener('pointerup',releaseLook);lookPad.addEventListener('pointercancel',releaseLook);lookPad.addEventListener('lostpointercapture',releaseLook);
setController(matchMedia('(pointer: coarse)').matches);
const pressed=code=>keys.has(code)||[...touchPointers.values()].some(button=>button.dataset.control===code);
function valid(a){return validObjectRecords(a);}
function worldFile(){return worldEditor.serialize({...roadData,records,features,airfield,quays,terrainEdits:terrainEdits.serialize(),landUseEdits:terrainEdits.serializePaint(),removedTrees:[...removedTrees]});}
function validCurrentWorld(world){return worldEditor.valid(world);}
let islandStorage='simmetro-island:'+positionScope+':'+landscape?.revision;
const localDraft=sharedMode?null:createLocalDraft('simmetro-project-draft:'+positionScope+':'+landscape.id);
function setupLocalSaver(revision,endpoint,pendingDraft){
 let abandoning=false;
 const abandon=$('abandon-edits');
 $('local-save').hidden=false;
 $('local-save-status').hidden=false;
 localSaver=createLocalSaver(revision,(message,failed)=>{
  $('local-save-status').textContent=message;$('retry-local-save').hidden=!failed;
  $('local-save').dataset.failed=String(failed);$('export-unsaved').hidden=!failed;
  abandon.hidden=!localSaver.canAbandon();
  if(!failed&&localStreamingReady&&!localSaver.isDirty())resumeLocalStreaming();
 },next=>{
  localStreamRevision=next;
  playerPosition.changeRevision(next);
  savePlayerPosition();
  if(pendingDraft){
   try{if(localStorage.getItem(islandStorage)===pendingDraft)localStorage.removeItem(islandStorage);}catch{}
   pendingDraft=null;
  }
 },endpoint,localDraft,createLocalSaveTransport());
 $('retry-local-save').onclick=()=>localSaver.retry();
 abandon.onclick=async()=>{
  abandon.disabled=true;
  try{
   const saved=await loadLocalWorld(endpoint);
   if(!saved||saved.usingDefault||!validCurrentWorld(saved.world))throw Error('No saved project is available to reload.');
   if(!localSaver.canAbandon())return;
   if(!confirm('Abandon all unsaved edits in this tab and reload the latest saved project? This removes the browser recovery draft. Export first if you want a copy.'))return;
   localSaver.abandon();
   abandoning=true;
   location.reload();
  }catch(error){
   if(localSaver.canAbandon())$('local-save-status').textContent='Could not abandon edits. '+error.message;
  }finally{abandon.disabled=false;}
 };
 window.addEventListener('beforeunload',event=>{if(!abandoning&&(localSaver.isDirty()||transformDirty||driveDirty)){event.preventDefault();event.returnValue='';}});
}
{
 playerPosition=createPlayerPosition(positionScope+':'+landscape.id,landscape.revision,()=>localStorage,positionSaveError);
 const endpoint='./api/alderney',filename='alderney-world.json';
 let loaded=starterTown?null:sharedMode
  ?(document.body.dataset.islandFile==='yes'?await loadSharedWorld('./'+filename):null)
  :await loadLocalWorld(endpoint,{manifest:true});
 if(loaded){
  playerPosition=createPlayerPosition(positionScope+':'+landscape.id,loaded.revision,()=>localStorage,positionSaveError);
  if(sharedMode)islandStorage+=':'+loaded.revision;
 }
 savedPlayerPosition=playerPosition.load();
 let a=loaded?.world??worldEditor.initial(),draft=null,recovery=null,recoveryError=null;
 if(!sharedMode){
  try{
   recovery=localDraft.load(world=>worldEditor.valid(world));
  }catch(error){recovery=null;recoveryError=error.message;}
  if(recovery){
   if(loaded&&Array.isArray(loaded.world.objectChunks)){
    loaded=await loadLocalWorld(endpoint);
    a=loaded.world;
   }
   if(loaded&&JSON.stringify(worldEditor.serialize(recovery.world))===JSON.stringify(worldEditor.serialize(a))){
    localDraft.clear();recovery=null;
   }else a=recovery.world;
  }
 }
 if(!sharedMode&&!recovery&&(!loaded||loaded.usingDefault)){
  try{
   const saved=JSON.parse(localStorage.getItem(islandStorage));
   if(saved!==null){
    if(!worldEditor.valid(saved))throw Error('The saved Alderney draft is invalid.');
    a=draft=saved;
   }
  }catch{ $('message').textContent='Cannot load the browser draft. Export to keep your edits.'; }
 }
 if(loaded&&!sharedMode){
  localStreamRevision=recovery?.revision??loaded.revision;
  setupLocalSaver(recovery?.revision??loaded.revision,endpoint,draft&&JSON.stringify(draft));
  $('local-save-status').textContent='Alderney edits save to '+filename+'.';
  if(recovery&&localDraft.hasRecordSnapshot)localSaver.enqueueRecordSnapshot(createRecordWorldSnapshot(a),a.records);
  else if(recovery||draft)localSaver.enqueue(a);
 }else if(!sharedMode){
  $('local-save').hidden=false;
  $('local-save-status').hidden=false;
  $('local-save-status').textContent='Saving in this browser until the local server restarts.';
 }
 if(recoveryError){
  $('local-save').dataset.failed='true';$('export-unsaved').hidden=false;
  $('local-save-status').textContent='Cannot read browser recovery: '+recoveryError+'. Export your edits before leaving.';
 }
 if(!worldEditor.valid(a))throw Error('Invalid '+landscape.name+' world file.');
 a=worldEditor.serialize(a);
 if(Array.isArray(a.objectChunks)){
  objectChunkManifest=a;
  if(!sharedMode)localStreamRevision=loaded.revision;
 }
 terrainEdits.load(a.terrainEdits,a.landUseEdits);
 roadData.roadLimit=worldEditor.limit;roadData.points=a.points;roadData.ways=a.ways;records=a.records;features=a.features??[];airfield=a.airfield;quays=a.quays??[];removedTrees=new Set(a.removedTrees??[]);
 roadData.roads=compileRoads(a.points,a.ways);worldEditor.setRoads(roadData.roads);
 $('save').textContent='Export Alderney world';$('clear').textContent='Reset world edits';
 updateMap=setupTour(landscape,place=>{keys.clear();clearController();flushTransform();positionPlayer(place);},!sharedMode);
}
if(savedPlayerPosition){
 const savedPlayer=savedPlayerPosition.viewMode?savedPlayerPosition.player:savedPlayerPosition;
 Object.assign(player,{x:savedPlayer.x,y:savedPlayer.y,z:savedPlayer.z});yaw=savedPlayerPosition.yaw;pitch=savedPlayerPosition.pitch;
 Object.assign(eye,savedPlayerPosition.viewMode?{x:savedPlayerPosition.x,y:savedPlayerPosition.y,z:savedPlayerPosition.z}:
  {x:player.x,y:player.y+1.65,z:player.z});
}
function persist(){
 drivingSnapshot=null;
 if(sharedMode)throw Error('World editing is only available on the local server.');
 if(objectChunkStream)throw Error('Cannot save a partially loaded world.');
 if(localSaver){localSaver.enqueue(worldFile());return true;}
 try{localStorage.setItem(islandStorage,JSON.stringify(worldFile()));$('message').textContent=landscape.name+' world saved in this browser.';return true;}
 catch{$('message').textContent='Could not save locally. Export the world before leaving.';return false;}
}
let placing=false,roadView=null,selectedWay=null,selectedSegment=0,selectedRoadPoint=null,fillOutline=createFillOutline(height),roadDraft=null,featureDraft=null,selectedFeature=null,selectedFeaturePoint=null,featureSegment=0,featureHandles=createFeatureHandles(height);
fillOutline.group.visible=false;scene.add(fillOutline.group,featureHandles.group);
function openEditorViews(){
 roadView=createRoadEditor(roadData,height);
 roadView.rebase(origin);
 scene.add(roadView.group);
}
function closeEditorViews(){
 scene.remove(roadView.group);
 roadView.dispose();roadView=null;
}
const airfieldEditor=createAirfieldEditor({$,scene,height,get:()=>airfield,limit:worldEditor?.limit??500,
 beforeDraw(){flushTransform();cancelRoadDrawing();selectFeature(null);select(null);},
 set(next){
  requireQuays(quays,worldEditor.limit,next);
  const bounds=changedAirfieldBounds(airfield,next);airfield=next;
  for(const [key,{t,g}] of tiles)if(bounds.some(b=>boundsTouch(b,{minX:t.x,minZ:t.z,maxX:t.x+t.size,maxZ:t.z+t.size}))){dispose(g);tiles.delete(key);}
  turbineView.invalidateTerrain();
  for(const e of entities.values())positionEntity(e);
  for(const id of featureEntities.keys())removeFeatureEntity(id);
  roadView.refreshNetwork();
  stream(true);player.y=groundAt(player.x,player.z);lastMinimap=0;persist();
 }
});
airfieldEditor.refresh();
const polygonTools={$,scene,get:()=>quays,getAirfield:()=>airfield,limit:worldEditor.limit,
 beforeDraw(){flushTransform();cancelRoadDrawing();selectFeature(null);select(null);},
 set(next){
  if(!validQuays(next,worldEditor.limit,airfield))throw Error('Use separate, non-crossing polygons clear of airfields. Block tops must be 0 to 1000 m above sea level.');
  const bounds=changedQuayBounds(quays,next);quays=next;landscape.quays=quays;
  for(const [key,{t,g}] of tiles)if(bounds.some(b=>boundsTouch(b,{minX:t.x,minZ:t.z,maxX:t.x+t.size,maxZ:t.z+t.size}))){dispose(g);tiles.delete(key);}
  turbineView.invalidateTerrain();
  for(const e of entities.values())positionEntity(e);
  for(const id of featureEntities.keys())removeFeatureEntity(id);
  roadView.refreshNetwork();
  stream(true);player.y=groundAt(player.x,player.z);lastMinimap=0;
  if(!persist())throw Error('Structure updated, but saving failed. Export the world before leaving.');
 }
};
const blockEditor=createBlockEditor(polygonTools);
const quayEditor=createQuayEditor({...polygonTools,
 get:()=>quays.filter(q=>!isTerrainBlock(q)),
 set:next=>polygonTools.set([...next,...quays.filter(isTerrainBlock)])
});
landscape.quays=quays;quayEditor.refresh();blockEditor.refresh();
let terrainOverlaysDirty=false;
function tileTouches(t,bounds){
 return boundsTouch(bounds,{minX:t.x,minZ:t.z,maxX:t.x+t.size,maxZ:t.z+t.size},2);
}
const terrainEditor=createTerrainEditor({$,canvas,scene,camera,origin,tiles,height:landscape.terrainSurface.height,edits:terrainEdits,landUse:landscape.landUse,
 protectedAt:(x,z)=>!!quayAt(polygonLayers(quays).quays,x,z),
 preview(bounds){
  if(bounds.painting)return groundMaterial.userData.refreshPaint(bounds);
  for(const {t,g} of tiles.values())if(tileTouches(t,bounds))g.userData.previewTerrain(bounds);
 },
 commit(bounds,save){
  if(bounds.painting){groundMaterial.userData.refreshPaint(bounds);refreshGrass([bounds]);if(save)persist();return;}
  tileStream.invalidate();
  for(const [id,{t,g}] of tiles)if(tileTouches(t,bounds)){
   dispose(g);const next=buildTerrain(t);mountTerrain(t,next);tiles.set(id,{t,g:next});
  }
  turbineView.invalidateTerrain();
  for(const e of entities.values())positionEntity(e);
  for(const id of featureEntities.keys())removeFeatureEntity(id);
  player.y=groundAt(player.x,player.z);
  terrainOverlaysDirty=true;lastMinimap=0;
  if(save)persist();
 }
});
function at(g,x,y,z){g.position.set(...localPosition(x,y,z,origin));}
function dispose(g){g.traverse(o=>{if(o.userData.owned)for(let a of o.userData.owned)a.dispose();if(o.isInstancedMesh)o.dispose();});scene.remove(g);}
// Keep building footprints independent of the render distance and reuse them
// while dragging one object or editing a surface.
const objectCells=createObjectCells(records),featureCells=withBarriers(createCells(features,featureBounds));
const buildingAreas=createCells([],area=>area);
function loadGrassAreas(){
 parkingRegistry.reset(features);
 buildingAreas.reset([]);
 for(const r of records)if(r.kind==='house'||isCommercialPlan(r.kind)||isServiceSite(r.kind)||isIndustrial(r.kind)||r.kind==='pallet'){
  buildingAreas.put({id:r.id,...grassExclusionArea(r)});
 }
}
loadGrassAreas();
function tileGrassAreas(t){
 if(t.size!==CHUNK)return [];
 const centre={x:t.x+t.size/2,z:t.z+t.size/2},range=t.size/2+GRASS_RADIUS;
 const areas=[...buildingAreas.query(centre,range).values()];
 for(const feature of featureCells.query(centre,range).values()){
  const area=grassExclusionArea(feature);
  if(area)areas.push(area);
 }
 return areas;
}
function tilePatches(t){
 const centre={x:t.x+t.size/2,z:t.z+t.size/2};
 return [...featureCells.query(centre,t.size/2).values()].filter(feature=>isTerrainPatch(feature.kind)).sort((a,b)=>a.id.localeCompare(b.id));
}
function refreshPatches(changed){
 parkingRegistry.reset(features);
 if(!changed.length)return;
 tileStream.invalidate();
 for(const {t,g} of tiles.values())if(changed.some(bounds=>bounds&&tileTouches(t,bounds)))g.userData.updatePatches(tilePatches(t));
 vegetationView.refresh();
 lastMinimap=0;
}
const waterSurface=await textureReady;
const groundMaterial=createGroundMaterial(origin,landscape.landUse,terrainEdits);
function buildTerrain(t,grid){
 return createTerrainTile(t,origin,groundMaterial,roadData.roads,tileGrassAreas(t),landscape,showTileLines,airfield,quays,grid,tilePatches(t));
}
function mountTerrain(t,g){
 at(g,t.x,0,t.z);
 g.userData.setTileLines(showTileLines);
 scene.add(g);
}
const terrainPool=createTerrainPool(starterTown?0:workerCount(navigator),()=>({roads:roadData.roads,edits:terrainEdits,airfield,quays}));
const tileStream=createTileStream({tiles,pool:terrainPool,build:buildTerrain,mount:mountTerrain,release:dispose,radius:landscape?2:1});
// Scattered trees are independent of terrain tiles: fixed cells feed one set of
// instanced meshes with a level of detail per tree.
function keptTrees(key){
 const [i,j]=key.split(',').map(Number),centre={x:(i+.5)*VEGETATION_CELL,z:(j+.5)*VEGETATION_CELL};
 const patches=[...featureCells.query(centre,VEGETATION_CELL/2).values()].filter(feature=>isTerrainPatch(feature.kind));
 return tree=>!removedTrees.has(tree.id)&&!onAirfield(airfield,tree.x,tree.z,(tree.radius??5)+2)&&
  !patches.some(patch=>pointInFeatureArea(tree.x,tree.z,patch.points,starterTown&&patch.kind==='patch-parking'?(tree.radius??5):0));
}
const vegetationView=createVegetationView(scene,{keep:keptTrees});
const vegetationStream=createVegetationStream({
 state:()=>({roads:roadData.roads,edits:terrainEdits,airfield,quays}),
 local:key=>treeCell(key,landscape,roadData.roads,landscape.terrainSurface?.height??height),
 spawn:starterTown||!workerCount(navigator)?null:()=>new Worker(new URL('./streaming/vegetation-worker.js',import.meta.url),{type:'module'}),
 onCell:vegetationView.setCell,onRemove:vegetationView.removeCell
});
const grassRefresh=createGrassRefreshQueue(tiles,(t,g)=>g.userData.updateGrass(tileGrassAreas(t)));
function refreshGrass(changed=[],updated=[],removed=[],defer=false){
 for(const r of removed)if(buildingAreas.get(r.id)){
  changed.push(buildingAreas.get(r.id));buildingAreas.remove(r.id);
 }
 for(const r of updated)if(r.kind==='house'||isCommercialPlan(r.kind)||isServiceSite(r.kind)||isIndustrial(r.kind)||r.kind==='pallet'){
  const area=grassExclusionArea(r);
  changed.push(buildingAreas.get(r.id),area);
  buildingAreas.put({id:r.id,...area});
 }
 let affected=changed.filter(Boolean);if(!affected.length)return;
 tileStream.invalidate();
 for(let {t,g} of tiles.values())if(g.userData.updateGrass&&affected.some(a=>a.maxX+GRASS_RADIUS>=t.x&&a.minX-GRASS_RADIUS<=t.x+t.size&&a.maxZ+GRASS_RADIUS>=t.z&&a.minZ-GRASS_RADIUS<=t.z+t.size)){
  if(defer)grassRefresh.request(t,g);
  else{grassRefresh.cancel(t.key);g.userData.updateGrass(tileGrassAreas(t));}
 }
}
function refreshActiveObjectChunks(){
 if(!objectChunkStream)return;
 const nextRecords=objectChunkStream.records,nextFeatures=objectChunkStream.features;
 // Retained chunks reuse their record references. Only changed footprints
 // can invalidate grass and patch meshes on the already mounted tiles.
 const nextObjects=new Set(nextRecords),nextAreas=new Set(nextFeatures);
 const removed=records.filter(r=>!nextObjects.has(r));
 const added=nextRecords.filter(r=>objectCells.get(r.id)!==r);
 const lost=features.filter(f=>!nextAreas.has(f));
 const changed=lost.concat(nextFeatures.filter(f=>featureCells.get(f.id)!==f));
 for(const r of removed)removeEntity(r.id);
 for(const f of lost)removeFeatureEntity(f.id);
 records=nextRecords;features=nextFeatures;
 objectCells.reset(records);featureCells.reset(features);
 if(changed.length)refreshPatches(changed.filter(f=>isTerrainPatch(f.kind)).map(featureBounds));
 refreshGrass(changed.map(grassExclusionArea),added,removed,true);
}
const proxyView=createProxyView(scene),turbineView=createTurbineView(scene,height);
let proxyCells=null,proxyManifest=null;
// Proxies mirror published chunks. A fully loaded, editable world shows none,
// so they can never disagree with unsaved changes.
function streamProxies(p){
 const manifest=objectChunkStream?objectChunkManifest:null;
 if(manifest!==proxyManifest){
  proxyCells?.dispose();proxyView.clear();turbineView.clear();proxyManifest=manifest;
  const folder=sharedMode?'./alderney-world-chunks/':'./api/alderney/chunks/';
  proxyCells=manifest&&createProxyCells(manifest,async key=>(await loadSharedObjectChunks(manifest,[key],folder)).get(key),{
   range:TURBINE_EFFECT_RADIUS+CHUNK/2,
   onLoad(key,chunk){proxyView.setCell(key,chunk.records,height);turbineView.setCell(key,chunk.records);},
   onUnload(key){proxyView.removeCell(key);turbineView.removeCell(key);}
  });
 }
 proxyCells?.update(p);
 proxyView.update(id=>entities.has(id),origin,performance.now());
}
if(objectChunkManifest){
 const folder=sharedMode?'./alderney-world-chunks/':'./api/alderney/chunks/';
 objectChunkStream=createObjectChunkStream(objectChunkManifest,keys=>loadSharedObjectChunks(objectChunkManifest,keys,folder),{onChange:refreshActiveObjectChunks});
 await objectChunkStream.update(savedPlayerPosition??landscape.places[0]??player,380);
}
async function ensureEditableWorld(){
 if(sharedMode||!objectChunkStream)return true;
 if(!localHydration){
  localHydration=(async()=>{
   const world=await loadEditableLocalWorld(localStreamRevision,validCurrentWorld);
   const residentRecords=new Map(records.map(record=>[record.id,record]));
   const residentFeatures=new Map(features.map(feature=>[feature.id,feature]));
   objectChunkStream=null;objectChunkManifest=null;
   records=world.records.map(record=>residentRecords.get(record.id)??record);
   features=(world.features??[]).map(feature=>residentFeatures.get(feature.id)??feature);
   objectCells.reset(records);featureCells.reset(features);loadGrassAreas();
   refreshPatches(features.filter(feature=>isTerrainPatch(feature.kind)).map(featureBounds));
   for(const {t,g} of tiles.values())if(g.userData.updateGrass)g.userData.updateGrass(tileGrassAreas(t));
  })().finally(()=>{localHydration=null;});
 }
 try{await localHydration;return true;}
 catch(error){$('message').textContent=`Cannot load the full world for editing: ${error.message}`;return false;}
}
async function resumeLocalStreaming(){
 if(sharedMode||!localStreamingReady||!localSaver||objectChunkStream||localResume||localHydration||
  mode==='editor'||driving||driveDirty||transformDirty||localSaver.isDirty())return;
 localResume=(async()=>{
  const revision=localStreamRevision,loaded=await loadLocalWorld('./api/alderney',{manifest:true});
  if(!loaded||loaded.revision!==revision)throw Error('The project changed elsewhere. Reload before continuing.');
  if(!Array.isArray(loaded.world.objectChunks))return;
  const manifest=loaded.world;
  const stream=createObjectChunkStream(manifest,keys=>loadSharedObjectChunks(manifest,keys,'./api/alderney/chunks/'),{onChange:refreshActiveObjectChunks});
  await stream.update(mode==='walk'?player:eye,380,aboard?.e?.r?[objectChunkKey(aboard.e.r)]:[]);
  if(objectChunkStream||localHydration||localStreamRevision!==revision||mode==='editor'||driving||driveDirty||transformDirty||localSaver.isDirty())return;
  const residentRecords=new Map(records.map(record=>[record.id,record]));
  const residentFeatures=new Map(features.map(feature=>[feature.id,feature]));
  for(const chunk of stream.active.values()){
   chunk.records=chunk.records.map(record=>residentRecords.get(record.id)??record);
   chunk.features=chunk.features.map(feature=>residentFeatures.get(feature.id)??feature);
  }
  objectChunkManifest=manifest;objectChunkStream=stream;refreshActiveObjectChunks();
 })().catch(error=>{$('message').textContent=`Cannot resume object streaming: ${error.message}`;})
  .finally(()=>{localResume=null;});
 await localResume;
}
// Every model passes through here before it enters the scene.
function enableObjectShadows(group){group.traverse(object=>{if(object.isMesh&&!object.userData.noShadow){object.castShadow=true;object.receiveShadow=true;}});}
const vehicleKinds=new Set(['car','saloon','hatchback','sports-car','f40','forklift','light-truck','van','4x4-truck','lorry','bicycle']);
const slopeMatrix=new T.Matrix4(),slopeX=new T.Vector3(),slopeY=new T.Vector3(),slopeZ=new T.Vector3();
const activeSites=new Set();
function alignVehicle(group,x,z,yaw,w,d,offset=0){let frame=surfaceFrame(x,z,yaw,w,d,drivingGround);
 applyTerrainFrame(group,frame);
 if(Math.hypot(x-eye.x,z-eye.z)<42)group.userData.driver?.suspension?.(frame,x,z,drivingGround);
 return frame.y+(island||onAirfield(airfield,x,z)?0:offset);
}
function applyTerrainFrame(group,frame){
 slopeX.fromArray(frame.xAxis);slopeY.fromArray(frame.yAxis);slopeZ.fromArray(frame.zAxis);slopeMatrix.makeBasis(slopeX,slopeY,slopeZ);group.quaternion.setFromRotationMatrix(slopeMatrix);
}
function positionEntity(e){
 const r=e.r;
 if(r.supportId!==undefined&&restOn(e,entities.get(r.supportId))){
  at(e.group,e.renderPosition.x,e.y,e.renderPosition.z);return;
 }
 if(e.bounds){e.renderPosition=null;e.group.rotation.set(0,r.yaw,0);}
 if(e.ball){
  if(heldBall===e)heldBall=null;
  golfPlay.remove(e);
  e.y=drivingGround(r.x,r.z);e.renderPosition=null;
 }else if(e.character){
  e.y=drivingGround(r.x,r.z);e.motion=personMotion(r);
  positionPerson(e,stepPerson(e.motion,r,0,(x,z)=>personGround(e,x,z)));return;
 }else if(e.boat){
  e.group.rotation.y=r.yaw;
  e.y=landscape.field(r.x,r.z).water;
 }else if(e.aircraft){
  e.aircraft.bank.rotation.z=0;
  const frame=gearFrame(r,drivingGround,e.aircraft.profile.gear);
  e.y=frame.y;
  applyTerrainFrame(e.group,frame);
 }else if(r.kind==='golf-rake'){
  e.y=alignVehicle(e.group,r.x,r.z,r.yaw,.58,1.54);
 }else if(e.bounds&&!e.foundation){
  const surface=r.kind==='forklift'?(x,z)=>groundAt(x,z,e.y??drivingGround(x,z)):drivingGround;
  const frame=surfaceFrame(r.x,r.z,r.yaw,e.bounds.max.x-e.bounds.min.x,e.bounds.max.z-e.bounds.min.z,surface);
  applyTerrainFrame(e.group,frame);e.y=frame.y-e.bounds.min.y;
 }else if(vehicleKinds.has(r.kind)){
  const bounds=e.colliders?.[0]??{w:2,d:4};
  e.y=alignVehicle(e.group,r.x,r.z,r.yaw,bounds.w,bounds.d);
 }else{
  e.group.rotation.y=r.yaw;
  if(e.fitPosts)e.y=e.fitPosts(r,height);
  else if(e.foundation){
   const base=foundation(r.x,r.z,r.yaw,e.w,e.d,height,e.clearance);
   e.y=base.top;
   const inset=e.foundationInset??0;
   e.foundation.scale.y=base.depth-inset;
   e.foundation.position.y=-(base.depth+inset)/2;
   if(e.fitAccess)e.access=e.fitAccess(r,e.y,height);
  }else e.y=height(r.x,r.z);
 }
 at(e.group,r.x,e.y+(e.bob??0),r.z);
}
const footpathRoute=createRouteLookup(()=>roadData);
function personMotion(r){return createPersonState(r,footpathRoute(r.person?.footpath));}
const activeBalls=new Set(),golfCups=new Set();
const golfPlay=createGolfPlay(),drawGolfOverlay=createGolfOverlay($('golf-overlay'));
let heldBall=null;
const walkerObstacles=createObstacleIndex(()=>entities.values());
const playerView=createPlayerView(scene);enableObjectShadows(playerView.group);
function personGround(e,x,z){
 // Placement checks (no entity yet) must see the newest objects; walkers use the grid.
 const near=e&&walkerObstacles.near(x,z);
 const height=groundAt(x,z,e?.y??drivingGround(x,z),near??entities.values());
 return {height,walkable:!blocked(x,z,e,height,near??entities.values())};
}
function positionPerson(e,pose,animate=true){
 e.y=pose.position.y;e.renderPosition=pose.position;
 e.group.rotation.y=pose.yaw;at(e.group,pose.position.x,e.y,pose.position.z);
 if(animate)e.character.applyPose(pose,performance.now()*.001);
 e.character.status=pose.status;
}
function updatePersons(dt){
 walkerObstacles.update(dt);
 for(const e of entities.values())if(e.character){
  // An edited footpath restarts its walkers on the new line.
  if(e.motion.route&&e.motion.route!==footpathRoute(e.r.person.footpath))e.motion=personMotion(e.r);
  const animate=effectWeight(eye,{x:e.motion.root.x,y:e.y,z:e.motion.root.z},PERSON_EFFECT_RADIUS)>0;
  const pose=stepPerson(e.motion,e.r,dt,(x,z)=>personGround(e,x,z),animate);
  positionPerson(e,pose,animate);
  if(selected===e.r.id){
   const text=e.character.status||'Ground-following rig active. X/Z and yaw define the walking route origin.';
   if($('person-status').textContent!==text)$('person-status').textContent=text;
  }
 }
}
function validPersonPlacement(r){
 if(r.kind!=='person')return true;
 const pose=stepPerson(personMotion(r),r,0,(x,z)=>personGround(null,x,z));
 if(pose.status){$('message').textContent=pose.status;return false;}
 return true;
}
function updateBoatBobbing(seconds){
 for(const e of entities.values())if(e.boat){
  const weight=e===driving?.entity||e===aboard?.e?1:effectWeight(eye,{x:e.r.x,y:e.y,z:e.r.z},BOAT_EFFECT_RADIUS);
  if(!weight&&!e.bob)continue;
  e.bob=weight?boatBobbing(e.r,seconds)*weight:0;at(e.group,e.r.x,e.y+e.bob,e.r.z);
 }
 if(driving?.entity.boat)updateDriverView();
 else if(aboard&&mode==='walk'){
  Object.assign(player,onBoat(aboard.e,aboard.p));
  Object.assign(eye,player,{y:player.y+1.65});
 }
}
function validBoatPlacement(r){
 if(!harbourPlans[r.kind]||navigable(r,landscape))return true;
 $('message').textContent='Place the cruiser in deeper water with room for the entire hull.';
 return false;
}
function repositionStack(items){
 for(const r of items){
  const e=entities.get(r.id);
  if(e)positionEntity(e);
  objectCells.put(r);
 }
}
function inheritSupport(r,record){
 clearSupport(r);
 if(record.supportId!==undefined&&supportPoint(entities.get(record.supportId),r.x,r.z,record.floorLevel,record.supportSurface)){
  r.supportId=record.supportId;
  if(record.floorLevel!==undefined)r.floorLevel=record.floorLevel;
  if(record.supportSurface!==undefined)r.supportSurface=record.supportSurface;
 }
}
// Nudging a box off a pallet should leave it on the same storey.
function checkSupport(r){
 while(r.supportId!==undefined&&!supportPoint(entities.get(r.supportId),r.x,r.z,r.floorLevel,r.supportSurface)){
  const base=objectCells.get(r.supportId);
  if(!base||base.supportId===undefined){clearSupport(r);return;}
  clearSupport(r);
  r.supportId=base.supportId;
  if(base.floorLevel!==undefined)r.floorLevel=base.floorLevel;
  if(base.supportSurface!==undefined)r.supportSurface=base.supportSurface;
 }
}
function detachRemoved(record){
 for(const r of records)if(r.supportId===record.id){
  inheritSupport(r,record);
  repositionStack([r,...stackAbove(records,r.id)]);
 }
}
function moveEntity(e,next,items=stackAbove(records,e.r.id)){
 checkSupport(next);
 const carried=items.map(r=>({...r}));
 carryStack(carried,e.r,next);
 if(!valid([next,...carried])){$('message').textContent='The object or its cargo would move outside the supported coordinates.';return false;}
 if(!validBoatPlacement(next)||!validPersonPlacement(next))return false;
 for(let i=0;i<items.length;i++)Object.assign(items[i],carried[i]);
 clearSupport(e.r);Object.assign(e.r,next);objectCells.put(e.r);showObjectTile(e.r);
 positionEntity(e);
 repositionStack(items);
 if(items.length||e.plan||e.serviceSite||isIndustrial(e.r.kind)||e.r.kind==='pallet')refreshGrass([],[e.r,...items]);
 design.show(e.r);selectionFields(e.r);
 transformDirty=true;
 return true;
}
function buildEntity(r){
 const a=generate(r.kind,r.seed,r.housePlan??r.commercialPlan??r.treeSpecies,r.treeStyle,r.person,r),e={...a,r};
 e.group.userData.id=r.id;
 if(stackable(r.kind)||r.kind==='forklift'||r.kind==='shrub')e.bounds=r.kind==='iso-container'
  ?new T.Box3(new T.Vector3(-e.w/2,0,-e.d/2),new T.Vector3(e.w/2,industrialSpec(r).h,e.d/2))
  :new T.Box3().setFromObject(e.group);
 if(e.bounds){
  const bounds=e.bounds;
  e.low=lowObstacle(bounds.max.y-bounds.min.y);
  e.colliders=propColliders(bounds,e.colliders);
 }
 if(!e.bounds&&vehicleKinds.has(r.kind)&&!e.boat&&!e.aircraft)e.climbBounds=new T.Box3().setFromObject(e.group);
 return e;
}
const modelQueue=createModelQueue({release:model=>dispose(model.group)});
const buildingBatches=createBuildingBatches(scene);
const scheduler=createFrameScheduler([grassRefresh,vegetationStream,buildingBatches,modelQueue],{frame:frameTime});
// Flight and aircraft never build inline. On the ground, anything close enough
// to collide with must exist in the same frame.
const COLLISION_RANGE=60;
const defers=distance=>mode!=='editor'&&(mode==='fly'||!!driving?.entity.aircraft||distance>=COLLISION_RANGE);
function createEntity(r,e=buildEntity(r)){
 enableObjectShadows(e.group);positionEntity(e);scene.add(e.group);entities.set(r.id,e);
 if(e.plan&&e.foundation)buildingBatches.track(e.group,e.foundation);
 if(e.ball)activeBalls.add(e);
 if(e.cup)golfCups.add(e);
 if(e.serviceSite||r.kind==='garage')activeSites.add(e);
 return e;
}
function streamedEntity(r,p,defer){
 const current=entities.get(r.id);
 if(current)return current;
 if(!defer||!defers(Math.hypot(r.x-p.x,r.z-p.z)))return addEntity(r);
 // Load stacks from the bottom up. A support may itself still be queued.
 if(r.supportId!==undefined&&!entities.has(r.supportId))return null;
 const model=modelQueue.request(r,buildPriority(r.x,r.z,p,yaw,largeBuildings.has(r.kind)),()=>buildEntity(r));
 return model&&createEntity(r,model);
}
function addEntity(r){
 const chain=[],seen=new Set();
 while(!entities.has(r.id)){
  if(seen.has(r.id))throw Error('Cyclic object support: '+r.id);
  chain.push(r);seen.add(r.id);
  if(r.supportId===undefined)break;
  const support=objectCells.get(r.supportId);
  if(!support)throw Error('Missing object support: '+r.supportId);
  r=support;
 }
 let entity;
 while(chain.length)entity=createEntity(chain.pop());
 return entity??entities.get(r.id);
}
function removeEntity(id){let e=entities.get(id);if(e){buildingBatches.untrack(e.group);activeSites.delete(e);activeBalls.delete(e);golfPlay.remove(e);golfCups.delete(e);if(heldBall===e)heldBall=null;dispose(e.group);entities.delete(id);}}
function removeFeatureEntity(id){let e=featureEntities.get(id);if(e){dispose(e.group);featureEntities.delete(id);}}
const residentBuildingKinds=new Set(['house','office','warehouse','factory','industrial-hall','retail','cafe']);
const residentBuildings=items=>items.filter(item=>residentBuildingKinds.has(item.kind));
const buildingSignature=items=>JSON.stringify(items.map(({id,kind,x,z})=>[id,kind,x,z]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0));
function residentParkingInputs(items,areas){
 const lots=areas.filter(feature=>feature.kind==='patch-parking'&&feature.buildingId);
 const bays=lots.flatMap(parkingBays);
 return {features:lots,records:items.filter(record=>['car','saloon','hatchback','sports-car','f40','4x4-truck'].includes(record.kind)&&
  bays.some(bay=>parkingBayOccupied(bay,record)))};
}
// Reuse the existing startup scan. First use of the vessel material groups
// otherwise compiles several GPU pipelines during the first harbour flyby.
const warmModels=new Map();
function scanResidents(items){
 for(const r of items){
  if(r.kind==='harbour12'||r.kind==='harbour18'||r.kind==='harbour24'){
   const paint=r.kind==='harbour12'?0:Math.abs(Math.trunc(r.seed))%4;
   warmModels.set(r.kind+':'+paint,r);
  }else if(['house','car','hatchback','f40','cessna','industrial-hall','iso-container','lamppost','person'].includes(r.kind)&&!warmModels.has(r.kind)){
   warmModels.set(r.kind,r);
  }
 }
 return residentBuildings(items);
}
let trafficBuildings=scanResidents(records);
let trafficParking=parkingVisitInputs(records,features);
let trafficResidentParking=residentParkingInputs(records,features);
if(objectChunkManifest){
 stage('Preparing resident journeys…',1);
 await new Promise(requestAnimationFrame);
 if(!sharedMode){
  const full=await loadEditableLocalWorld(localStreamRevision,validCurrentWorld);
  trafficBuildings=scanResidents(full.records);
  trafficParking=parkingVisitInputs(full.records,full.features??[]);
  trafficResidentParking=residentParkingInputs(full.records,full.features??[]);
 }else{
  trafficBuildings=[];
  const parkingRecords=[],parkingFeatures=[];
  for(let i=0;i<objectChunkManifest.objectChunks.length;i+=16){
   const chunks=await loadSharedObjectChunks(objectChunkManifest,objectChunkManifest.objectChunks.slice(i,i+16));
   for(const chunk of chunks.values()){
    trafficBuildings.push(...scanResidents(chunk.records));
    parkingRecords.push(...chunk.records.filter(record=>isFuelStop(record.kind)||['car','saloon','hatchback','sports-car','f40','4x4-truck'].includes(record.kind)));
    parkingFeatures.push(...chunk.features.filter(feature=>feature.kind==='patch-parking'));
   }
  }
  trafficParking=parkingVisitInputs(parkingRecords,parkingFeatures);
  trafficResidentParking=residentParkingInputs(parkingRecords,parkingFeatures);
 }
}
let trafficBuildingSignature=buildingSignature(trafficBuildings),trafficParkingSignature=JSON.stringify([trafficParking,trafficResidentParking]),trafficNoticeShown=false;
function startTraffic(){
 const town=trafficBuildings.some(building=>building.kind==='house')
  ?generateTown(trafficBuildings):{households:[],residents:[],workplaces:[]};
 const parking=starterTown?{features:features.filter(feature=>feature.kind==='patch-parking'),records:[]}:trafficResidentParking;
 // Leave room for parking visitors on the island's short shared approaches.
 return createTrafficStream(roadData.points,roadData.ways,{count:island?40:36,lightTrucks:4,vans:3,scaleToRoads:true,
  residentTown:{records:trafficBuildings,town,...(parking.features.length?{parking:parking.features,parkingRecords:parking.records}:{})},
  parkingVisits:trafficParking});
}
let traffic=startTraffic();
const journeyOverlay=createJourneyOverlay((x,z)=>landscape.groundAt(x,z)),journeySelector=createJourneySelector(),journeyProjection=new T.Vector3();
scene.add(journeyOverlay.group);
let highlightedJourney=null,journeyRefresh=0,trafficDebugRefresh=0,inspected=null,inspectorRefresh=0,inspectorOutline=null,inspectorTarget=null;
const trafficDebugHold=$('traffic-debug-hold');
trafficDebugHold.onclick=()=>{
 const held=trafficDebugHold.getAttribute('aria-pressed')!=='true';
 trafficDebugHold.setAttribute('aria-pressed',String(held));trafficDebugHold.textContent=held?'Resume car selection':'Hold car';
};
const showInternalData=$('show-internal-data');
function clearJourneyOverlay(){
 traffic.select(inspected?.type==='traffic'?inspected.id:null);
 journeySelector.reset();journeyOverlay.clear();highlightedJourney=null;journeyRefresh=0;trafficDebugRefresh=0;
 trafficDebugHold.hidden=true;trafficDebugHold.setAttribute('aria-pressed','false');trafficDebugHold.textContent='Hold car';
}
showInternalData.onchange=()=>{
 if(!showInternalData.checked)clearJourneyOverlay();
};
// A vehicle keeps the same seed and id until the roads change. Cache its
// model on first sight (at most one per fleet member), but keep distant
// models out of the scene, shadow passes and headlight selection.
const trafficModels=new Map(),trafficEntities=new Map();
function alignTraffic(group,vehicle){
 const {w,d}=trafficVehicleSize(vehicle);
 return alignVehicle(group,vehicle.x,vehicle.z,vehicle.yaw,w,vehicle.kind==='light-truck'||vehicle.kind==='van'?d:4.45,.14);
}
function rebuildTraffic(){
 if(!objectChunkStream){
  trafficBuildings=residentBuildings(records);trafficParking=parkingVisitInputs(records,features);
  trafficResidentParking=residentParkingInputs(records,features);
 }
 trafficBuildingSignature=buildingSignature(trafficBuildings);trafficNoticeShown=false;
 trafficParkingSignature=JSON.stringify([trafficParking,trafficResidentParking]);
 clearJourneyOverlay();
 traffic.dispose();
 for(const e of trafficModels.values())dispose(e.group);
 trafficModels.clear();trafficEntities.clear();
 traffic=startTraffic();
}
function updateTraffic(dt,p,defer){
 const fleet=traffic.update(dt);
 if(traffic.ready&&!fleet.length&&!trafficNoticeShown){
  $('message').textContent='No resident car journeys: connected homes and workplaces or shops are needed.';
  trafficNoticeShown=true;
 }
 // Spread first-time construction over frames after a teleport. Prioritise
 // the closest missing car so distant ones never delay nearby traffic.
 let next=null,nearest=420;
 for(const vehicle of fleet){
  if(mode==='editor'&&vehicle.parkingVisit)continue;
  if(vehicle.parked&&!vehicle.visibleParked||vehicle.visible===false)continue;
  if(trafficModels.has(vehicle.id))continue;
  const distance=Math.hypot(vehicle.x-p.x,vehicle.z-p.z);
  if(distance>=nearest)continue;
  if(defer){
   const {id,seed}=vehicle,kind=vehicle.kind??'car';
   const model=modelQueue.request('traffic:'+id,buildPriority(vehicle.x,vehicle.z,p,yaw),()=>generate(kind,seed));
   if(model){
    enableObjectShadows(model.group);
    trafficModels.set(id,{group:model.group,driver:model.driver,r:{kind,seed}});
   }
  }else{next=vehicle;nearest=distance;}
 }
 if(next){
  const {group,driver}=generate(next.kind??'car',next.seed);
  enableObjectShadows(group);
  const e={group,driver,r:{kind:next.kind??'car',seed:next.seed}};
  trafficModels.set(next.id,e);
 }
 for(const vehicle of fleet){
  const {id,x,z,yaw:vehicleYaw}=vehicle;
  let e=trafficEntities.get(id);
  if(mode==='editor'&&vehicle.parkingVisit||vehicle.parked&&!vehicle.visibleParked||vehicle.visible===false){
   if(e){scene.remove(e.group);trafficEntities.delete(id);}
   continue;
  }
  if(Math.hypot(x-p.x,z-p.z)>=420){
   if(e){scene.remove(e.group);trafficEntities.delete(id);}
   continue;
  }
  if(!e){
   e=trafficModels.get(id);
   if(!e)continue;
   scene.add(e.group);trafficEntities.set(id,e);
  }else e.driver?.rollWheels?.(e.r,vehicle);
  const distance=Math.hypot(x-p.x,z-p.z);
  updateTrafficDriver(e,!vehicle.parked&&distance<TRAFFIC_DRIVER_RADIUS,()=>
   modelQueue.request('traffic-driver:'+id+':'+vehicle.seed,buildPriority(x,z,p,yaw),()=>createTrafficDriver(vehicle.seed)));
  // Snapshot world coordinates: traffic reuses poses and the render origin moves.
  e.spraySpeed=vehicle.parked?0:vehicle.speed;
  e.r.x=x;e.r.z=z;e.r.yaw=vehicleYaw;
  const y=alignTraffic(e.group,vehicle);
  at(e.group,x,y,z);
 }
}
function updateJourneyOverlay(now){
 journeyOverlay.rebase(origin);
 const held=trafficDebugHold.getAttribute('aria-pressed')==='true';
 const available=traffic.vehicles.filter(vehicle=>(!vehicle.parked||held&&vehicle.id===highlightedJourney)&&
  vehicle.visible!==false&&trafficEntities.has(vehicle.id));
 const onScreen=available.filter(vehicle=>{
  journeyProjection.set(vehicle.x-origin.x,landscape.groundAt(vehicle.x,vehicle.z)+1-origin.y,vehicle.z-origin.z).project(camera);
  return Math.abs(journeyProjection.x)<=1&&Math.abs(journeyProjection.y)<=1&&journeyProjection.z>=-1&&journeyProjection.z<=1;
 });
 const id=inspected?.type==='traffic'&&available.some(vehicle=>vehicle.id===inspected.id)?inspected.id:
  held&&available.some(vehicle=>vehicle.id===highlightedJourney)?highlightedJourney:
  journeySelector.update(available,now,onScreen);
 if(id!==highlightedJourney){
  highlightedJourney=id;traffic.select(id);journeyOverlay.clear();journeyRefresh=0;trafficDebugRefresh=0;
 }
 if(!id){trafficDebugHold.hidden=true;return;}
 trafficDebugHold.hidden=false;
 const vehicle=available.find(item=>item.id===id);
 if(now>=journeyRefresh){
  const route=traffic.route;
  if(route?.id===id)journeyOverlay.set(route,vehicle);else journeyOverlay.clearRoute();
  journeyRefresh=now+100;
 }else journeyOverlay.move(vehicle);
 if(now>=trafficDebugRefresh){
  const debug=traffic.debug;
  if(debug?.id===id)journeyOverlay.debug(debug);
  trafficDebugRefresh=now+500;
 }
}
const inspectButton=$('inspect-object'),inspector=$('inspector');
function closeInspector(){
 if(inspector.open){inspector.close();inspectButton.focus();}
 inspected=null;inspectorRefresh=0;
 if(inspectorOutline){scene.remove(inspectorOutline);inspectorOutline.geometry.dispose();inspectorOutline.material.dispose();inspectorOutline=null;inspectorTarget=null;}
 if(!showInternalData.checked)traffic.select(null);
}
function setInspectMode(enabled){
 inspectButton.setAttribute('aria-pressed',String(enabled));
 if(enabled){
  if(document.pointerLockElement)document.exitPointerLock();
  $('message').textContent='Inspect mode: click an object, road or the ground.';
 }else{closeInspector();$('message').textContent='';}
}
inspectButton.onclick=()=>setInspectMode(inspectButton.getAttribute('aria-pressed')!=='true');
$('inspector-close').onclick=closeInspector;
inspector.addEventListener('keydown',event=>{
 if(event.key==='Escape'){event.preventDefault();closeInspector();}
 event.stopPropagation();
});
function inspectAt(event){
 const roots=new Map();
 for(const [id,entity] of trafficEntities)roots.set(entity.group,{type:'traffic',id});
 for(const [id,entity] of entities)if(entity.group.visible)roots.set(entity.group,{type:'object',id});
 for(const [id,entity] of featureEntities)roots.set(entity.group,{type:'feature',id});
 const trees=vegetationView.meshes.filter(mesh=>mesh.visible);
 const surfaces=[...tiles.values()].flatMap(({g})=>[g.children[0],...g.children.filter(child=>child.userData.terrainBlock)]);
 const ray=new T.Raycaster();
 ray.setFromCamera(new T.Vector2(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2),camera);
 scene.updateMatrixWorld();
 const hit=ray.intersectObjects([...roots.keys(),...trees,...surfaces],true)[0];
 if(!hit){$('message').textContent='Nothing inspectable at that point. Click again.';return;}
 let object=hit.object,selection=null;
 while(object&&!roots.has(object))object=object.parent;
 if(object)selection=roots.get(object);
 else if(hit.object.userData.defaultTrees){
  const tree=hit.object.userData.defaultTrees[hit.instanceId];
  if(tree)selection={type:'tree',data:tree};
 }else if(hit.object.userData.terrainBlock){
  selection={type:'structure',data:quays.find(item=>item.id===hit.object.userData.terrainBlock)};
 }else{
  const x=hit.point.x+origin.x,z=hit.point.z+origin.z;
  const patch=terrainPatchAt(featureCells.query({x,z},0).values(),x,z);
  const structure=quayAt(quays,x,z);
  const surface=airfield?.surfaces.find(item=>surfaceDistance(item,x,z)<.01);
  const road=pickRoad(roadData.points,roadData.ways,x,z);
  if(patch)selection={type:'feature',id:patch.id};
  else if(structure)selection={type:'structure',data:structure};
  else if(surface)selection={type:'airfield',data:surface};
  else if(road)selection={type:'road',data:{way:road.way,segment:road.index,point:{x,z}}};
  else selection={type:'terrain',data:{x,z,...landscape.field(x,z)}};
 }
 if(!selection){$('message').textContent='The selected object is no longer available.';return;}
 inspected=selection;inspectorRefresh=0;
 if(selection.type==='traffic')traffic.select(selection.id);
 else if(!showInternalData.checked)traffic.select(null);
 if(!inspector.open)inspector.show();
 updateInspector(performance.now());
}
function updateInspector(now){
 if(!inspector.open||!inspected||now<inspectorRefresh)return;
 const target=inspected.type==='traffic'?trafficEntities.get(inspected.id)?.group:
  inspected.type==='object'?entities.get(inspected.id)?.group:
  inspected.type==='feature'?featureEntities.get(inspected.id)?.group:null;
 if(target!==inspectorTarget){
  if(inspectorOutline){scene.remove(inspectorOutline);inspectorOutline.geometry.dispose();inspectorOutline.material.dispose();inspectorOutline=null;}
  inspectorTarget=target;
  if(target){inspectorOutline=new T.BoxHelper(target,0x64ffe1);scene.add(inspectorOutline);}
 }
 inspectorOutline?.update();
 inspectorRefresh=now+250;
 let data,status='';
 if(inspected.type==='traffic'){
  const vehicle=traffic.vehicles.find(item=>item.id===inspected.id),debug=traffic.debug;
  if(!vehicle)status='This car is no longer available.';
  else if(debug?.id!==inspected.id)status='Loading live traffic state…';
  else{
   const {tracks,occupied,...state}=debug;
   data={vehicle:{id:vehicle.id,kind:vehicle.kind??'car',seed:vehicle.seed,
    residentId:vehicle.residentId??vehicle.driver?.id??null,sourceId:vehicle.sourceId??null,
    parkingVisit:!!vehicle.parkingVisit,parked:!!vehicle.parked},simulation:state};
   status='Live state: speed in m/s, distances in metres; updates approximately twice per second.';
  }
 }else if(inspected.type==='object'){
  data=objectCells.get(inspected.id);
  if(!data)status='This object is no longer loaded.';
 }else if(inspected.type==='feature'){
  data=featureCells.get(inspected.id);
  if(!data)status='This feature is no longer loaded.';
 }else data=inspected.data;
 $('inspector-title').textContent=inspected.type==='traffic'?'Traffic car':`${inspected.type[0].toUpperCase()}${inspected.type.slice(1)} details`;
 $('inspector-status').textContent=status;
 $('inspector-data').textContent=data?JSON.stringify(data,null,2):'';
}
function streamFeatures(p,defer=false){
 const nearby=featureCells.query(p,380,mode==='editor'?selectedFeature?.id:null);
 for(const id of featureEntities.keys())if(!nearby.has(id))removeFeatureEntity(id);
 for(const feature of nearby.values())if(!featureEntities.has(feature.id)){
  if(isTerrainPatch(feature.kind))continue;
  const first=feature.points[0];
  const e=defer&&defers(distanceToBounds(featureBounds(feature),p))
   ?modelQueue.request(feature,buildPriority(first.x,first.z,p,yaw),()=>createFeature(feature,height)):createFeature(feature,height);
  if(!e)continue;
  e.group.userData.featureId=feature.id;
  featureEntities.set(feature.id,e);
  at(e.group,e.x,e.y,e.z);scene.add(e.group);
 }
 const range=mode==='editor'?Infinity:lod.hedgeRange;
 for(const e of featureEntities.values())e.updateDetail?.(p,range);
}
const largeBuildings=new Set(['garage','garden-shed','greenhouse','house','office','warehouse','factory','retail','cafe','industrial-hall']);
const fastFlightActive=()=>$('fast-flight-detail').checked&&!!objectChunkStream&&mode!=='editor'&&(mode==='fly'||!!driving?.entity.aircraft);
function streamGlazedInterior(e,distance,dt,defer){
 const flying=mode==='fly'||driving?.entity.aircraft;
 // Glass roofs expose the crops from above. Use normal viewing distance
 // instead of the shorter overhead range used for solid roofs.
 const aboveRoof=flying?Math.max(0,eye.y-e.y-(e.shelterHeight??6))/(e.r.kind==='greenhouse'?4:1):0;
 const state=buildingInteriorState(distance,e.w,e.d,e.interiorOpacity??0,dt,e.inside?.userData.interiorReady!==false,aboveRoof);
 if(!e.inside&&!state.load)return;
 if(!e.inside){
  const inside=defer&&defers(distance)?modelQueue.request(e,buildPriority(e.r.x,e.r.z,mode==='walk'?player:eye,yaw),()=>({group:e.interior()}))?.group:e.interior();
  if(!inside)return;
  e.inside=inside;enableObjectShadows(inside);e.group.add(inside);
  e.fadeInterior=createInteriorFade(e.inside);
 }
 e.interiorOpacity=e.inside.userData.interiorReady===false?0:state.visibility;
 e.fadeInterior(e.interiorOpacity);e.setInteriorVisible?.(e.interiorOpacity);
 if(!state.retain){
  e.group.remove(e.inside);dispose(e.inside);e.inside=null;e.fadeInterior=null;
 }
}
const costs={terrain:0,objects:0,motion:0,scene:0,render:0,queued:0};
function stream(force=false,dt=0,defer=false){
 const p=mode==='walk'?player:eye;
 if(objectChunkStream&&performance.now()>=objectChunkRetryAt){
  const pinned=[];
  if(mode==='editor'&&selected){const record=objectCells.get(selected);if(record)pinned.push(objectChunkKey(record));}
  if(driving?.entity?.r)pinned.push(objectChunkKey(driving.entity.r));
  for(const e of activeBalls)if(e===golfPlay.last?.entity||e.renderPosition&&Math.hypot(e.renderPosition.x-p.x,e.renderPosition.z-p.z)<60)pinned.push(objectChunkKey(e.r));
  if(aboard?.e?.r)pinned.push(objectChunkKey(aboard.e.r));
  objectChunkStream.update(p,380,pinned).catch(error=>{objectChunkRetryAt=performance.now()+5000;$('message').textContent=`Object streaming failed: ${error.message}. Retrying shortly.`;});
 }
 const before=showTimings?performance.now():0;
 tileStream.update(p,lod.detail,force);
 const after=showTimings?performance.now():0;
 const pin=mode==='editor'?selected:null;
 const nearby=objectCells.query(p,380,pin);
 const simulatedCars=mode==='editor'||!traffic.ready?new Set():new Set(traffic.vehicles.map(vehicle=>vehicle.sourceId).filter(Boolean));
 for(const id of simulatedCars)nearby.delete(id);
 for(const [id,r] of nearby){
  const dx=r.x-p.x,dz=r.z-p.z,limit=r.population===1?(largeBuildings.has(r.kind)?190:110):380;
  if(dx*dx+dz*dz>=limit*limit&&id!==pin&&r!==driving?.entity.r)nearby.delete(id);
 }
 for(const r of nearby.values())if(r.supportId!==undefined){
  const support=objectCells.get(r.supportId);
  if(!support)throw Error('Missing object support: '+r.supportId);
  nearby.set(support.id,support);
 }
 if(fastFlightActive()){
  const pinned=[driving?.entity?.r?.id,driving?.parked?.id,aboard?.e?.r?.id,heldBall?.r?.id,golfPlay.last?.entity?.r?.id,
   inspected?.type==='object'?inspected.id:null];
  for(const e of activeBalls)if(e.renderPosition&&Math.hypot(e.renderPosition.x-p.x,e.renderPosition.z-p.z)<380)pinned.push(e.r.id);
  reduceFlightDetail(nearby,{position:p,entities,buildingKinds:largeBuildings,
   hasProxy:id=>proxyView.has(id),getRecord:id=>objectCells.get(id),pinned});
 }
 const owners=interiorOwners(nearby);
 for(const [id,e] of entities)if(e!==driving?.entity&&e!==golfPlay.last?.entity&&!nearby.has(id)&&!(e.ball&&e.renderPosition&&Math.hypot(e.renderPosition.x-p.x,e.renderPosition.z-p.z)<380))removeEntity(id);
 // Resolve building lifetimes before any of their contents. Otherwise
 // addEntity would recreate an unloaded pallet for every box on top of it.
 for(const r of nearby.values())if(largeBuildings.has(r.kind)){
  const e=streamedEntity(r,p,defer);
  if(!e)continue;
  e.updateDoors?.(dt);
  streamGlazedInterior(e,Math.hypot(r.x-p.x,r.z-p.z),dt,defer);
 }
 for(const r of nearby.values()){
  if(r===driving?.parked||largeBuildings.has(r.kind))continue;
  const ownerId=owners.get(r.id),owner=ownerId===undefined?null:entities.get(ownerId);
  if(ownerId!==undefined&&!owner?.inside){
   if(r.id===pin){drag=null;select(null);}
   removeEntity(r.id);
   continue;
  }
  const e=streamedEntity(r,p,defer);
  if(!e)continue;
  e.updateDoors?.(dt);
  if(e.interior){
   const distance=Math.hypot(r.x-p.x,r.z-p.z);
   if(e.setInteriorVisible){streamGlazedInterior(e,distance,dt,defer);continue;}
   const inside=distance<Math.max(17,Math.hypot(e.w,e.d)/2+4)&&(r.kind!=='iso-container'||r.doorsOpen||e.showContainerInterior());
   if(inside&&!e.inside){
    e.inside=defer&&defers(distance)?modelQueue.request(e,buildPriority(r.x,r.z,p,yaw),()=>({group:e.interior()}))?.group:e.interior();
    if(e.inside){enableObjectShadows(e.inside);e.group.add(e.inside);}
   }else if(!inside&&e.inside){
    e.group.remove(e.inside);dispose(e.inside);e.inside=null;
   }
  }
  // Keep world transforms for picking, collision and floating-origin shifts.
  // The interior controls residency and opacity, including during fade-out.
  if(!owner&&e.propFade){e.propFade.restore();e.propFade=null;e.propOpacity=undefined;}
  if(owner&&(e.interior||e.propOpacity!==owner.interiorOpacity)){
   (e.propFade??=createInteriorFade(e.group))(owner.interiorOpacity);
   e.propOpacity=owner.interiorOpacity;
  }
 }
 if(showTimings&&!force&&dt>0){
  costs.terrain+=after-before;
  costs.objects+=performance.now()-after;
 }
}
function rebase(){if(Math.hypot(eye.x-origin.x,eye.z-origin.z)<256)return;origin.x=Math.floor(eye.x/64)*64;origin.z=Math.floor(eye.z/64)*64;origin.y=Math.floor(eye.y/64)*64;for(let {t,g} of tiles.values())at(g,t.x,0,t.z);for(let e of entities.values()){let p=e.renderPosition??e.r;at(e.group,p.x,e.y+(e.bob??0),p.z);}for(let e of featureEntities.values())at(e.group,e.x,e.y,e.z);for(let vehicle of traffic.vehicles){let e=trafficEntities.get(vehicle.id);if(e){let y=alignTraffic(e.group,vehicle);at(e.group,vehicle.x,y,vehicle.z);}}roadView?.rebase(origin);fillOutline.rebase(origin);featureHandles.rebase(origin);airfieldEditor.rebase(origin);quayEditor.rebase(origin);blockEditor.rebase(origin);}
function groundAt(x,z,standingHeight=player.y,objects=entities.values()){
 let ground;
 if(landscape?.groundAt)ground=landscape.groundAt(x,z);
 else{
  const type=roadSurface(roadData.roads,x,z);
  ground=height(x,z)+(type?(type==='pavement'?.23:.13):0);
 }
 if(onAirfield(airfield,x,z))ground=height(x,z)+airfieldSurfaceHeight;
 for(const e of objects){
  // Short props act as steps. Higher props only support a landing from above.
  const bounds=e.bounds??e.climbBounds;
  if(bounds&&(e.low||standingHeight>=e.y+bounds.max.y-.01)){
   const {min,max}=bounds;
   const centre=e.renderPosition??e.r;
   const reach=Math.max(-min.x,max.x)+Math.max(-min.z,max.z)+.6;
   if(Math.abs(x-centre.x)<reach&&Math.abs(z-centre.z)<reach){
    const local=e.group.worldToLocal(new T.Vector3(x-origin.x,standingHeight-origin.y,z-origin.z));
    const margin=e.low?0:.29;
    if(local.x>=min.x-margin&&local.x<=max.x+margin&&local.z>=min.z-margin&&local.z<=max.z+margin&&
     (e.low?lowObstacle(max.y-local.y):local.y>=max.y-.01)){
     local.y=max.y;
     ground=Math.max(ground,e.group.localToWorld(local).y+origin.y);
    }
   }
  }
  if(e.r.kind==='iso-container'&&e.r.doorsOpen){
   const local=e.group.worldToLocal(new T.Vector3(x-origin.x,standingHeight-origin.y,z-origin.z));
   if(Math.abs(local.x)<e.w/2-.14&&local.z>-e.d/2+.14&&local.z<e.d/2&&local.y>=containerFloorHeight-.4){
    local.y=containerFloorHeight;
    ground=Math.max(ground,e.group.localToWorld(local).y+origin.y);
   }
  }
  if(!e.foundation)continue;
  if(e.serviceSite||e.r.kind==='garage'){ground=siteGround(e,x,z,ground);continue;}
  if(!e.plan){if(onFoundation(x,z,e.r,e.w,e.d))ground=Math.max(ground,e.y);continue;}
  const dx=x-e.r.x,dz=z-e.r.z,c=Math.cos(e.r.yaw),s=Math.sin(e.r.yaw);
  const u=c*dx-s*dz,v=s*dx+c*dz;
  if(Math.abs(u)<=e.w/2&&Math.abs(v)<=e.d/2){
   ground=Math.max(ground,e.y+buildingFloor(e.plan,u,v,standingHeight-e.y));
   for(const b of e.inside?.userData.furnitureColliders??[]){
    if(standingHeight>=e.y+b.top&&Math.abs(u-b.x)<b.w/2+.29&&Math.abs(v-b.z)<b.d/2+.29)
     ground=Math.max(ground,e.y+b.top);
   }
  }else if(v>e.d/2){
   ground=Math.max(ground,e.y+accessHeight(e.access,u,v));
  }
 }
 if(!lowObstacle(standingHeight-ground))ground=Math.max(ground,featureCells.support({x,z},standingHeight,height));
 return ground;
}
function outdoorBlocked(p,feet){
 return featureCells.blocked(p,feet,height)||vegetationView.blocked(p,feet,vegetationStream.ensureCell);
}
function blocked(x,z,ignore=null,standingHeight=player.y,objects=entities.values(),terrain=true,jump=null,seat=null){
 if(terrain&&landscape&&!landscape.walkable(x,z)&&!(jump&&landscape.sample(x,z).depth>0))return true;
 if(outdoorBlocked({x,z},standingHeight))return true;
 for(const e of objects){
  if(e===ignore||e.low||seat?.entity===e&&!e.plan)continue;
  if(e.boat&&jump?.boats.includes(e)){
   if(jumpDeck(e,{x,y:standingHeight,z})?.blocked)return true;
   continue;
  }
  if(e.trunk){
   if(trunkBlocked({x,z},standingHeight,e.r,e.y,e.trunk))return true;
   continue;
  }
  const bounds=e.bounds??e.climbBounds;
  const local=bounds?e.group.worldToLocal(new T.Vector3(x-origin.x,standingHeight-origin.y,z-origin.z)):null;
  if(local&&(local.y>=bounds.max.y-.01||local.y+1.65<=bounds.min.y))continue;
  const r=e.r,dx=x-r.x,dz=z-r.z,c=Math.cos(r.yaw),s=Math.sin(r.yaw),lx=local?.x??c*dx-s*dz,lz=local?.z??s*dx+c*dz;
  if(e.plan){
   if(Math.abs(lx)>e.w/2+.5||Math.abs(lz)>e.d/2+.5)continue;
   const feet=standingHeight-e.y;
   if(buildingBlocked(e.plan,lx,lz,feet))return true;
   for(const b of e.inside?.userData.furnitureColliders??[]){
    if(seat?.entity===e&&seat.collider===b)continue;
    if(feet<b.top&&feet+1.65>b.bottom&&Math.abs(lx-b.x)<b.w/2+.29&&Math.abs(lz-b.z)<b.d/2+.29)return true;
   }
  }else for(const b of e.colliders||[])if(Math.abs(lx-b.x)<b.w/2+.29&&Math.abs(lz-b.z)<b.d/2+.29)return true;
 }
 return false;
}
function positionPlayer(saved){
 if(driving&&!exitVehicle())return;
 sitting=null;climbing=null;jumpStart=null;jumpRecoil=null;
 boardingJump=null;
 if(!driveNotice.startsWith('Save failed:'))driveNotice='';
 saved??=landscape?.places[0];
 const {x,y=0,z}=saved??{x:0,z:14};
 Object.assign(player,{x,y,z});
 yaw=saved?.yaw??0;
 pitch=mode==='walk'?(saved?.pitch??0):-.45;
 vy=0;
 Object.assign(eye,{x,y:y+(mode==='walk'?1.65:18),z});
 // Load destination objects before resolving the saved floor or boat. Terrain
 // uses the same collision field independently and can stream in over frames.
 stream();
 aboard=null;
 for(const e of entities.values()){
  if(!e.boat)continue;
  const p=deckPosition(e,player),h=deckHeight(p,e.boat);
  if(h!==null&&Math.abs(h-p.h)<.15){aboard={e,p:{...p,h}};break;}
 }
 player.y=aboard?onBoat(aboard.e,aboard.p).y:groundAt(x,z);
 eye.y=player.y+(mode==='walk'?1.65:18);
 rebase();
}
function reset(){
 if(driving&&!exitVehicle())return;
 playerPosition.clear();
 $('view-status').textContent='';
 positionPlayer();
 savePlayerPosition();
}
$('reset').onclick=reset;

function savePlayerPosition(){
 if(mode==='walk'&&$('loading').hidden)playerPosition.save(sitting?.exit??climbing?.start??boardingJump?.start??player,yaw,pitch);
 else if((mode==='fly'||mode==='editor'||driving)&&$('loading').hidden)
  playerPosition.save(eye,yaw,pitch,{viewMode:'fly',player:{x:player.x,y:player.y,z:player.z}});
}
function nearbyVehicle(){
 let nearest=null,distance=1.8,boat=null,reach=boatBoardingReach;
 for(const e of entities.values()){
  if(!e.driver)continue;
  const d=vehicleDistance(player,e.r,e.colliders[0]);
  if(e.boat){
   if(d<=reach&&canBoardBoat(player,e.r,e.colliders[0],e.y)){boat=e;reach=d;}
   continue;
  }
  if(Math.abs(player.y-e.y)>1.2)continue;
  if(d<distance){
   const steps=Math.max(1,Math.ceil(d/.15));
   let accessible=true;
   for(let i=1;i<=steps;i++){
    const t=i/steps*Math.min(1,d/Math.max(.001,Math.hypot(e.r.x-player.x,e.r.z-player.z)));
    if(blocked(player.x+(e.r.x-player.x)*t,player.z+(e.r.z-player.z)*t,e)){accessible=false;break;}
   }
   if(accessible){nearest=e;distance=d;}
  }
 }
 return nearest??boat;
}
function standOnBoat(e,p){
 boardingJump=null;
 aboard={e,p};
 Object.assign(player,onBoat(e,p));
 Object.assign(eye,player,{y:player.y+1.65});
 vy=0;
}
function useVehicle(){
 if(driving){exitVehicle();return;}
 if(mode!=='walk')return;
 if(climbing)return;
 if(sitting&&!standUp())return;
 if(aboard){
  const {e,p}=aboard;
  if(atHelm(p,e.boat)){enterVehicle(e);return;}
  if(!atStern(p,e.boat))return;
  const landing=shorePoint(e.r,({x,z})=>{
   const y=landscape.groundAt(x,z);
   return y>=landscape.field(x,z).water&&Math.abs(y-e.y)<=boatTransferHeight&&!blocked(x,z);
  });
  if(!landing){driveNotice='Move closer to shore to disembark';updateDrivingHud();return;}
  aboard=null;
  Object.assign(player,landing,{y:groundAt(landing.x,landing.z)});
  Object.assign(eye,player,{y:player.y+1.65});
 }else{
  const e=nearbyVehicle();
  if(!e){toggleFlight();return;}
  if(!e.boat){enterVehicle(e);return;}
  standOnBoat(e,e.boat.stern??stern);
  yaw=e.r.yaw+Math.PI;pitch=-.16;
 }
 keys.clear();clearController();driveNotice='';savePlayerPosition();updateDrivingHud();
}
function drivingGround(x,z){
 let surface=landscape?.groundAt?.(x,z)??height(x,z)+(onAirfield(airfield,x,z)?airfieldSurfaceHeight:0);
 for(const e of activeSites)surface=siteGround(e,x,z,surface);
 return surface;
}
function canDriveTo(next,previous){
 if(Math.abs(next.x)>=1e12||Math.abs(next.z)>=1e12)return false;
 const {entity,bounds,samples}=driving,rect={...bounds,...next};
 if(outdoorBlocked(rect,entity.y))return false;
 if(entity.boat){
  if(!navigable(next,landscape,entity.boat))return false;
 }else{
  const nearby=entity.r.kind==='forklift'?[...entities.values()].filter(e=>
   (e.foundation||e.r.kind==='iso-container'&&e.r.doorsOpen)&&
   Math.hypot(e.r.x-next.x,e.r.z-next.z)<Math.hypot(e.w,e.d)/2+Math.hypot(bounds.w,bounds.d)+1):null;
  const ground=nearby?(p=>groundAt(p.x,p.z,entity.y,nearby)):(p=>drivingGround(p.x,p.z));
  for(const sample of samples){
   const point=vehiclePoint(next,sample.x,sample.z),old=vehiclePoint(previous,sample.x,sample.z);
   if(landscape&&!landscape.walkable(point.x,point.z)||!lowObstacle(Math.abs(ground(point)-ground(old))))return false;
  }
 }
 for(const e of entities.values()){
  if(e===entity||e.low)continue;
  if(e.trunk){
   if(trunkBlocked(rect,entity.y,e.r,e.y,e.trunk))return false;
   continue;
  }
  if(e.bounds&&(entity.y>=e.y+e.bounds.max.y||entity.y+1.65<=e.y+e.bounds.min.y))continue;
  if(e.r.kind==='garage'||entity.r.kind==='forklift'&&e.plan?.industrial){
   if(Math.hypot(e.r.x-next.x,e.r.z-next.z)>Math.hypot(e.w,e.d)/2+Math.hypot(bounds.w,bounds.d)+1)continue;
   const level=Math.max(0,Math.min(e.plan.levels-1,Math.round((entity.y-e.y)/e.plan.rise)));
   if(vehicleBuildingBlocked(next,bounds,e,level))return false;
   continue;
  }
  const boxes=e.foundation&&!e.serviceSite?[{x:0,z:0,w:e.w,d:e.d}]:e.colliders??[];
  for(const b of boxes){
   if(Math.hypot(e.r.x-next.x,e.r.z-next.z)>Math.hypot(b.x,b.z)+Math.hypot(b.w,b.d)+Math.hypot(bounds.w,bounds.d))continue;
   const obstacle={...vehiclePoint(e.r,b.x,b.z),yaw:e.r.yaw,w:b.w+.1,d:b.d+.1};
   if(rectanglesOverlap(rect,obstacle))return false;
  }
 }
 return true;
}
function drivingExit(){
 if(driving.state.airborne)return null;
 const {entity:e,bounds}=driving,start=vehiclePoint(e.r,e.driver.seat.x,e.driver.seat.z);
 return vehicleExit(e.r,bounds,e.driver.seat.z,point=>{
  if(blocked(point.x,point.z)||Math.abs(groundAt(point.x,point.z)-e.y)>.65)return false;
  const steps=Math.max(1,Math.ceil(Math.hypot(point.x-start.x,point.z-start.z)/.15));
  for(let i=0;i<=steps;i++){
   const x=start.x+(point.x-start.x)*i/steps,z=start.z+(point.z-start.z)*i/steps;
   if(blocked(x,z,e)||Math.abs(groundAt(x,z)-e.y)>.65)return false;
  }
  return true;
 });
}
function flushDriving(){
 if(!driveDirty)return;
 if(sharedMode){driveDirty=false;return;}
 if(!localSaver){if(persist())driveDirty=false;return;}
 if(objectChunkStream)throw Error('Cannot save a partially loaded world.');
 if(!drivingSnapshot||drivingSnapshot.revision!==terrainEdits.revision)
  drivingSnapshot={revision:terrainEdits.revision,snapshot:createRecordWorldSnapshot(worldFile())};
 const current=worldEditor.serialize({...roadData,records,features:[]});
 localSaver.enqueueRecordSnapshot(drivingSnapshot.snapshot,current.records);
 driveDirty=false;
}
function stopDriving(){if(driving&&!driving.state.airborne){driving.state.speed=0;driving.state.throttle=0;}flushDriving();}
const flightRotation=new T.Quaternion();
const driverSeat=new T.Vector3(),driverLook=new T.Quaternion(),driverEuler=new T.Euler(0,0,0,'YXZ');
function flyAircraft(dt,pitchInput,roll){
 const {entity:e,state:a,parked}=driving;
 const throttle=Number(pressed('ArrowUp'))-Number(pressed('ArrowDown'));
 const {profile}=e.aircraft;
 const floor=(x,z,yaw)=>gearFrame({x,z,yaw},drivingGround,profile.gear).y;
 stepFlight(a,{pitch:pitchInput,roll,throttle},dt,floor,canDriveTo,profile);
 if(!a.airborne){
  if(!landscape.walkable(a.x,a.z)){
   // Recover at the last ground position after ditching.
   Object.assign(a,flightState(parked,floor(parked.x,parked.z,parked.yaw)));
  }
  if(a.x!==parked.x||a.z!==parked.z||a.yaw!==parked.yaw){
   Object.assign(parked,{x:a.x,z:a.z,yaw:a.yaw});objectCells.put(parked);driveDirty=true;
  }
 }
 Object.assign(e.r,{x:a.x,z:a.z,yaw:a.yaw});
 let clearance=0;
 if(a.airborne){
  e.y=a.y;
  const frame=gearFrame(a,drivingGround,profile.gear);
  clearance=a.y-frame.y;
  // Blend back to wheel alignment on short final so the nose and
  // low engine nacelles stay above the runway as the jet touches down.
  const blend=profile.levelHeight?T.MathUtils.clamp(clearance/profile.levelHeight,0,1):1;
  e.group.rotation.set(-a.pitch,a.yaw,0,'YXZ');
  if(blend<1){
   flightRotation.copy(e.group.quaternion);
   applyTerrainFrame(e.group,frame);
   e.group.quaternion.slerp(flightRotation,blend);
  }
  e.aircraft.bank.rotation.z=a.roll*blend;
 }else{
  positionEntity(e);
  a.y=e.y;
 }
 e.aircraft.animate(dt,a,clearance);
 at(e.group,a.x,a.y,a.z);
 updateDriverView();
}
function updateDriverView(){
 const {entity:e}=driving;
 if(e.aircraft){
  const a=driving.state;
  yaw=a.yaw+Math.PI;
  const {distance,height,target}=e.aircraft.profile.camera;
  const x=a.x-distance*Math.sin(a.yaw),z=a.z-distance*Math.cos(a.yaw);
  const y=Math.max(drivingGround(x,z)+2,a.y+height-distance*2/3*a.pitch);
  pitch=Math.atan2(a.y+target-y,distance);
  Object.assign(eye,{x,y,z});
  Object.assign(player,{x:a.x,y:a.y,z:a.z});
  return;
 }
 const forward=e.r.kind==='bicycle'?-Math.PI/2:Math.PI;
 yaw=e.r.yaw+forward+Math.max(-1.4,Math.min(1.4,wrappedAngle(yaw-e.r.yaw-forward)));
 pitch=Math.max(-.65,Math.min(.5,pitch));
 driverSeat.copy(e.driver.eye??e.driver.seat).applyQuaternion(e.group.quaternion);
 Object.assign(eye,{x:e.r.x+driverSeat.x,y:e.y+(e.bob??0)+driverSeat.y,z:e.r.z+driverSeat.z});
 Object.assign(player,{x:e.r.x,y:e.y,z:e.r.z});
}
async function enterVehicle(e){
 if(mode!=='walk'||!$('loading').hidden)return;
 if(!sharedMode&&!(await ensureEditableWorld()))return;
 if(mode!=='walk'||entities.get(e.r.id)!==e)return;
 if(!sharedMode&&localSaver)
  drivingSnapshot={revision:terrainEdits.revision,snapshot:createRecordWorldSnapshot(worldFile())};
 savePlayerPosition();keys.clear();clearController();
 boardingJump=null;
 const bounds=e.colliders[0];
 if(e.boat){
  driving={entity:e,bounds,state:{length:e.d,x:e.r.x,z:e.r.z,yaw:e.r.yaw,speed:0}};
 }else if(e.aircraft){
  // Keep the serializable record on land while the rendered pose flies.
  driving={entity:e,bounds,parked:e.r,state:flightState(e.r,e.y),
   samples:e.aircraft.profile.gear};
  e.r={...e.r};
 }else driving={entity:e,bounds,samples:vehicleSamples(bounds),state:{x:e.r.x,z:e.r.z,yaw:e.r.yaw,speed:0,steering:0,wheelbase:e.driver.wheelbase,frontAxleOffset:e.driver.frontAxleOffset,kind:e.r.kind}};
 mode='drive';vy=0;yaw=e.r.yaw+(e.r.kind==='bicycle'?-Math.PI/2:Math.PI);pitch=e.boat?-.19:-.05;driveNotice='';
 e.driver.setOccupied?.(true);updateDriverView();updateDrivingHud();
}
function exitVehicle(){
 if(!driving)return true;
 if(driving.state.airborne)return false;
 driving.state.speed=0;driving.state.throttle=0;keys.clear();clearController();flushDriving();localSaver?.finishRecordSnapshots();drivingSnapshot=null;
 if(driving.entity.boat){
  standOnBoat(driving.entity,driving.entity.boat.bridge??bridge);
  driving=null;mode='walk';pitch=-.12;
  resumeLocalStreaming();
  savePlayerPosition();updateDrivingHud();return true;
 }
 const point=drivingExit();
 if(!point){driveNotice='No safe space to get out. Move the vehicle away from the obstruction first.';updateDrivingHud();return false;}
 if(driving.parked)driving.entity.r=driving.parked;
 else{driving.entity.driver.setOccupied(false);driving.entity.driver.setSteering(0);}
 driving=null;mode='walk';vy=0;pitch=0;
 resumeLocalStreaming();
 Object.assign(player,{...point,y:groundAt(point.x,point.z)});
 Object.assign(eye,{x:player.x,y:player.y+1.65,z:player.z});
 if(!driveNotice.startsWith('Save failed:'))driveNotice='';
 savePlayerPosition();updateDrivingHud();return true;
}
function updateDrivingHud(){
 if(aboard&&(mode==='walk'||driving)){
  const {p,e}=aboard,{name}=e.boat,helm=atHelm(p,e.boat),aft=atStern(p,e.boat);
  $('drive-action').hidden=!driving&&!helm&&!aft;
  $('drive-action').textContent=driving?'Leave helm [F / Esc]':helm?`Pilot ${name} [F]`:'Disembark [F]';
  $('drive-status').hidden=false;
  $('drive-status').textContent=driveNotice||(driving?
   (driving.state.speed*1.94384).toFixed(1)+' kn · W ahead · S brake / reverse · A/D steer':
   helm?'Flybridge · Take the helm':p.h>3?'Walk forward along the aisle to reach the helm':
   p.h>1.2?'Stairs to flybridge':aft?name+' · Saloon ahead · Stairs on the right':
   name+' · Return to the stern for stairs or shore');
  $('island-flight').textContent='Fly';
  return;
 }
 const car=mode==='walk'&&$('loading').hidden?nearbyVehicle():null;
 $('drive-action').hidden=!driving&&!car;
 $('drive-action').textContent=driving?'Get out [Esc]':car?.boat?`Board ${car.boat.name} [F]`:car?.aircraft?`Fly ${car.aircraft.name} [F]`:car?.r.kind==='bicycle'?'Ride bicycle [F]':`Drive ${car?.r.kind==='f40'?'Ferrari F40':car?.r.kind.replaceAll('-',' ')??'car'} [F]`;
 $('drive-status').hidden=!driving&&!driveNotice;
 $('drive-status').textContent=driveNotice||(driving?`${Math.round(Math.abs(driving.state.speed)*3.6)} km/h · W accelerate · S brake / reverse · A/D steer · Esc get out`:'');
 if(driving?.entity.aircraft){
  const {state:a,entity:{aircraft:p}}=driving;
  $('drive-action').hidden=a.airborne;
  if(!driveNotice)$('drive-status').textContent=
   `${p.number} · ${p.registration} · ${Math.round(a.speed*1.944)} kt · ${Math.round(a.y*3.281)} ft · ${Math.round(a.throttle*100)}% throttle · ↑/↓ throttle · W/S nose down/up · A/D steer or bank · ${a.airborne?"Land to exit":"S at "+p.profile.takeoffKnots+" kt to lift off"}`;
 }
 if(landscape)$('island-flight').textContent=(mode==='fly'?'Land':'Fly')+(car||driving?'':' [F]');
}
$('drive-action').onclick=()=>{useVehicle();$('drive-action').blur();};
let transformDirty=false,transformSaveTime=0,roadsDirty=new Set();
function flushTransform(){
 if(roadsDirty.size){
  let previous=roadData.roads,next=compileRoads(roadData.points,roadData.ways),bounds=[...previous,...next].filter(r=>roadsDirty.has(r.wayId??r.id)).map(r=>({...r.bounds}));
  roadData.roads=next;worldEditor?.setRoads(next);roadsDirty.clear();rebuildTraffic();
  if(island)for(const b of bounds){b.minX-=6;b.minZ-=6;b.maxX+=6;b.maxZ+=6;}
  for(let [key,tile] of tiles)if(bounds.some(b=>b.maxX>=tile.t.x&&b.minX<=tile.t.x+tile.t.size&&b.maxZ>=tile.t.z&&b.minZ<=tile.t.z+tile.t.size)){dispose(tile.g);tiles.delete(key);}
  if(island)stream(true);roadView.refreshNetwork();if(persist())transformDirty=false;
 }else if(transformDirty){
  if(persist())transformDirty=false;
 }
}
let editorRoll=0;
function setMode(){
 const entering=mode!=='editor';
 if(climbing)return;
 if(sitting&&!standUp())return;
 jumpRecoil=null;jumpStart=null;
 // Exiting a vehicle moves the walking anchor. Keep the rendered seat
 // view, including any tilt inherited from the vehicle on a slope.
 const seatView=driving&&{...eye,rotation:new T.Euler().setFromQuaternion(camera.quaternion,'YXZ')};
 if(driving&&!exitVehicle())return;
 terrainEditor.setActive(entering&&editKind()==='terrain');
 savePlayerPosition();drag=null;flushTransform();
 mode=entering?'editor':'fly';
 editorRoll=0;
 if(seatView){
  const {rotation,...position}=seatView;
  Object.assign(eye,position);
  pitch=rotation.x;yaw=rotation.y;editorRoll=rotation.z;
 }
 objectPicker.setActive(entering&&editKind()==='objects');
 terrainPatchPicker.setActive(entering&&$('edit-kind').value==='terrain-patch');
 lockedLook.release();look=false;
 keys.clear();clearController();
 $('editor').hidden=!entering;$('cross').hidden=entering;
 $('mode').textContent=entering?'Leave editor [E]':'Enter editor [E]';
 if(landscape){
  $('island-flight').hidden=entering;
  $('island-flight').textContent='Land [F]';
 }
 if(entering){openEditorViews();featureList();}
 roadView.group.visible=entering&&editKind()==='roads';
 airfieldEditor.setActive(entering&&editKind()==='airfield');
 blockEditor.setActive(entering&&editKind()==='blocks');
 quayEditor.setActive(entering&&editKind()==='marine');
 if(!entering){
  cancelRoadDrawing();cancelFeatureDrawing();cancelPlacement();
  if(buildingSignature(residentBuildings(records))!==trafficBuildingSignature||
   JSON.stringify([parkingVisitInputs(records,features),residentParkingInputs(records,features)])!==trafficParkingSignature)rebuildTraffic();
  aboard=null;
  select(null);selectFeature(null);selectRoad(null);closeEditorViews();
 }
 $('view-status').textContent='';
 savePlayerPosition();
 updateDrivingHud();
 if(!entering)resumeLocalStreaming();
}
function toggleFlight(){
 if(!landscape||mode==='editor')return;
 if(climbing)return;
 if(sitting&&!standUp())return;
 jumpRecoil=null;jumpStart=null;
 if(driving&&!exitVehicle())return;
 savePlayerPosition();keys.clear();clearController();
 if(mode==='walk'){
  mode='fly';eye.y+=22;
 }else{
  const ground=groundAt(eye.x,eye.z);
  if(!landscape.walkable(eye.x,eye.z)||blocked(eye.x,eye.z,null,ground)){
   $('view-status').textContent='Cannot land here. Move to a clear place and try again.';
   return;
  }
  mode='walk';
  positionPlayer({x:eye.x,z:eye.z,y:ground,yaw,pitch});
 }
 $('view-status').textContent='';
 $('island-flight').textContent=(mode==='walk'?'Fly':'Land')+' [F]';
 savePlayerPosition();
 updateDrivingHud();
}
$('island-flight').onclick=toggleFlight;
let togglingMode=false;
async function toggleMode(){
 if(sharedMode||togglingMode)return;
 togglingMode=true;
 try{if(mode==='editor'||await ensureEditableWorld())setMode();}
 finally{togglingMode=false;}
}
$('mode').onclick=toggleMode;
const doorPosition=new T.Vector3();
const doorName=r=>r.kind==='garden-shed'?'shed':'container';
const doorsOpen=r=>r.kind==='garden-shed'?shedDoorsOpen(r):r.doorsOpen===true;
function* interactiveDoors(){
 for(const e of entities.values())if(e.setDoorsOpen){
  if(e.boat?aboard?.e!==e:aboard)continue;
  if(Math.hypot(e.r.x-eye.x,e.r.z-eye.z)>Math.hypot(e.w,e.d)/2+4)continue;
  if(e.doors||e.r.kind==='garage'){
   const dx=player.x-e.r.x,dz=player.z-e.r.z,c=Math.cos(e.r.yaw),s=Math.sin(e.r.yaw);
   for(const portal of e.doors??e.plan.connections){
    if(!e.boat&&!canReachDoor(c*dx-s*dz,s*dx+c*dz,portal,e.plan,e.colliders))continue;
    const base=portal.y??0;
    if(Math.abs(player.y-e.y-base)>1.2)continue;
    doorPosition.set(portal.x,base+1,portal.z);
    yield {record:{record:e.r,portal},door:e.group.localToWorld(doorPosition)};
   }
   continue;
  }
  const shed=e.r.kind==='garden-shed';
  doorPosition.set(0,shed?1:e.shelterHeight/2,e.d/2+(shed?shedDoorOffset:0));
  yield {record:{record:e.r},door:e.group.localToWorld(doorPosition)};
 }
}
function nearbyDoor(){
 if(mode!=='walk'||driving)return null;
 return nearestContainerDoor(interactiveDoors(),{x:eye.x-origin.x,y:eye.y-origin.y,z:eye.z-origin.z},3.2,yaw);
}
async function toggleDoors(target){
 if(!sharedMode&&!(await ensureEditableWorld()))return;
 const current=nearbyDoor();
 if(current?.record.id!==target.record.id||current.portal?.bit!==target.portal?.bit||current.portal?.index!==target.portal?.index)return;
 const {record,portal}=current,e=entities.get(record.id);
 if(portal){
  const mask=record.garageDoors??0;
  if(portal.open??(mask&portal.bit)){
   const door={...vehiclePoint(record,portal.x,portal.z),yaw:record.yaw+(portal.axis==='z'?Math.PI/2:0),w:portal.width,d:.18};
   const occupied=vehicleDistance(player,door,door)<.3||[...entities.values()].some(other=>
    vehicleKinds.has(other.r.kind)&&Math.abs(other.y-e.y-(portal.y??0))<1.5&&rectanglesOverlap(door,{...other.colliders[0],...other.r}));
   if(occupied){
    $('container-status').textContent='Clear the doorway before closing it.';
    $('container-status').hidden=false;return;
   }
  }
  playerView.reach();
  if(e.doors){
   e.setDoorsOpen(portal.index,!portal.open);
   record.openDoors=e.doors.filter(d=>d.open).map(d=>d.index);
  }else{
   record.garageDoors=mask^portal.bit;
   e.setDoorsOpen(record.garageDoors);
  }
  $('container-status').hidden=true;
  if(!sharedMode)persist();
  return;
 }
 const open=doorsOpen(record);
 if(open){
  const local=e.group.worldToLocal(new T.Vector3(player.x-origin.x,player.y-origin.y,player.z-origin.z));
  const shed=record.kind==='garden-shed';
  const inside=Math.abs(local.x)<e.w/2-.14&&local.z>-e.d/2+.14&&local.z<e.d/2;
  const inDoorway=shed&&Math.abs(local.x)<e.plan.connections[0].width/2+.29&&
   Math.abs(local.z-e.d/2-shedDoorOffset)<.33;
  if(local.y>-.4&&local.y<e.shelterHeight&&(inside||inDoorway)){
   $('container-status').textContent='Step outside the '+doorName(record)+' before closing its doors.';
   $('container-status').hidden=false;return;
  }
 }
 playerView.reach();
 record.doorsOpen=!open;
 e.setDoorsOpen(record.doorsOpen);
 $('container-status').hidden=true;
 if(selected===record.id){
  if(record.kind==='garden-shed')showBuildingPreview(record);
  else containerFields(record);
 }
 if(!sharedMode)persist();
}
function updateDoorAction(){
 const target=$('loading').hidden&&!sitting?nearbyDoor():null,button=$('container-action');
 button.hidden=!target;
 if(target){
  const {record,portal}=target,open=portal?.open??(portal?record.garageDoors&portal.bit:doorsOpen(record));
  const label=(open?'Close ':'Open ')+(portal?.label??doorName(record))+' [E]';
  if(button.textContent!==label)button.textContent=label;
 }else $('container-status').hidden=true;
}
$('container-action').onclick=()=>{
 const target=nearbyDoor();
 if(target)toggleDoors(target);
 $('container-action').blur();
};
function nearbySeat(){
 if(mode!=='walk'||driving||aboard||boardingJump||climbing||vy!==0)return null;
 const seats=[];
 for(const e of entities.values()){
  if(Math.hypot(e.r.x-player.x,e.r.z-player.z)>Math.hypot(e.w??0,e.d??0)/2+4)continue;
  const local=e.inside?.userData.furnitureSeats??objectSeats(e.r);
  const position={...(e.renderPosition??e.r),y:e.y,yaw:e.r.yaw};
  const transformed=worldSeats(local,position);
  for(let i=0;i<local.length;i++)seats.push({...transformed[i],entity:e,collider:local[i].collider});
 }
 return nearestSeat(seats,player,seat=>[...entities.values()].some(e=>e.character&&
  Math.abs(e.y-player.y)<1&&Math.hypot(e.motion.root.x-seat.x,e.motion.root.z-seat.z)<.4),seat=>{
  const distance=Math.hypot(seat.x-player.x,seat.z-player.z),steps=Math.ceil(distance/.15);
  for(let i=1;i<=steps;i++){
   const t=i/steps,x=player.x+(seat.x-player.x)*t,z=player.z+(seat.z-player.z)*t;
   if(blocked(x,z,null,player.y,entities.values(),true,null,seat))return false;
  }
  return true;
 });
}
function standUp(){
 if(!sitting)return true;
 const exit=sitting.exit,ground=groundAt(exit.x,exit.z,exit.y);
 if(Math.abs(ground-exit.y)>.3||blocked(exit.x,exit.z,null,ground)){
  $('seat-status').textContent='There is no clear space to stand up.';$('seat-status').hidden=false;return false;
 }
 Object.assign(player,exit,{y:ground});Object.assign(eye,player,{y:ground+1.65});
 sitting=null;vy=0;keys.clear();clearController();$('seat-status').hidden=true;savePlayerPosition();return true;
}
function useSeat(){
 if(sitting){standUp();return;}
 const seat=nearbySeat();
 if(!seat)return;
 sitting={...seat,exit:{...player}};
 Object.assign(player,{x:seat.x,z:seat.z});
 Object.assign(eye,player,{y:player.y+1.65});
 yaw=seat.yaw+Math.PI;vy=0;keys.clear();clearController();
 $('seat-status').hidden=true;savePlayerPosition();
}
function ballPatch(x,z){
 return terrainPatchAt(featureCells.query({x,z},0).values(),x,z)?.kind;
}
const golfSurfaceAt=(x,z)=>golfBallSurface(ballPatch(x,z));
const footballSurfaceAt=(x,z)=>footballSurfaces[ballPatch(x,z)];
function ballFloor(x,z,y){
 return groundAt(x,z,y,walkerObstacles.near(x,z));
}
function ballBlocked(x,z,y){
 return blocked(x,z,null,y,walkerObstacles.near(x,z),false);
}
function canPlayBall(){
 return mode==='walk'&&!sitting&&!aboard&&!climbing&&$('loading').hidden;
}
function nearbyBall(){
 if(!canPlayBall())return null;
 let nearest=null,reach=1.65;
 for(const e of activeBalls){
  const b=e.renderPosition;
  if(!b)continue;
  const distance=Math.hypot(player.x-b.x,player.z-b.z,player.y+.8-b.y);
  if(distance<reach&&!ballBlocked((player.x+b.x)/2,(player.z+b.z)/2,player.y)){
   nearest=e;reach=distance;
  }
 }
 return nearest;
}
function useBall(){
 if(!canPlayBall()||golfPlay.swing||golfPlay.charge)return;
 if(heldBall){
  if(heldBall.r.kind==='golf-ball'){
   const x=player.x-.75*Math.sin(yaw),z=player.z-.75*Math.cos(yaw);
   if(ballBlocked(x,z,player.y)||ballBlocked((x+player.x)/2,(z+player.z)/2,player.y))return;
   Object.assign(heldBall.renderPosition,footballState({x,y:ballFloor(x,z,player.y),z},golfBallRadius));
  }else throwBall(heldBall.renderPosition,yaw,pitch);
  heldBall=null;
 }else{
  heldBall=nearbyBall();
  if(heldBall){
   heldBall.renderPosition.holed=false;
   if(golfPlay.last?.entity===heldBall)golfPlay.last.finished=true;
  }
 }
}
$('ball-action').onclick=()=>{useBall();$('ball-action').blur();};
const updateGolfMeter=createGolfMeter($,golfPlay,ballFloor,golfSurfaceAt);
function startGolfCharge(chip,input){
 if(!heldBall)return golfPlay.startCharge(nearbyBall(),chip,input,performance.now());
}
function releaseGolfCharge(input){
 if(golfPlay.charge?.input!==input)return;
 if(heldBall||nearbyBall()!==golfPlay.charge.entity){golfPlay.cancel();return;}
 golfPlay.release(input,performance.now(),yaw);
}
for(const id of ['golf-shot','golf-loft']){
 const button=$(id);
 button.onpointerdown=e=>{
  if(e.button!==0||!startGolfCharge(id==='golf-loft'||e.shiftKey,e.pointerId))return;
  e.preventDefault();button.setPointerCapture(e.pointerId);
 };
 button.onpointerup=e=>releaseGolfCharge(e.pointerId);
 button.onlostpointercapture=e=>{if(golfPlay.charge?.input===e.pointerId)golfPlay.cancel();};
 button.onkeydown=e=>{
  if(e.code!=='Space'&&e.code!=='Enter')return;
  e.preventDefault();e.stopPropagation();
  if(!e.repeat)startGolfCharge(id==='golf-loft'||e.shiftKey,e.code);
 };
 button.onkeyup=e=>releaseGolfCharge(e.code);
}
function resetGolfShot(){
 if(!canPlayBall())return;
 const e=golfPlay.reset();
 if(e&&heldBall===e)heldBall=null;
}
$('golf-reset').onclick=()=>{resetGolfShot();$('golf-reset').blur();};
function showGolfBall(){
 let e=null;
 if(canPlayBall()&&!heldBall){
  e=golfPlay.charge?.entity??golfPlay.swing?.entity??golfPlay.last?.entity;
  if(!e){
   let closest=60;
   for(const candidate of activeBalls){
    const b=candidate.renderPosition;
    if(!b||candidate.r.kind!=='golf-ball')continue;
    const distance=Math.hypot(b.x-player.x,b.z-player.z);
    if(distance<closest){closest=distance;e=candidate;}
   }
  }
 }
 const trail=e&&e===golfPlay.last?.entity&&(!golfPlay.swing||golfPlay.swing.hit)?golfPlay.last.trail:null;
 drawGolfOverlay(camera,origin,player,e?.renderPosition,trail);
}
function captureGolfBall(b){
 golfPlay.contact(b);
 return sinkGolfBall(b,golfCups);
}
const spinAxis=new T.Vector3();
function updateBalls(dt,dx,dz){
 const button=$('ball-action');
 const playing=canPlayBall();
 if(!playing&&heldBall){
  Object.assign(heldBall.renderPosition,{vx:0,vy:0,vz:0,asleep:false});
  heldBall=null;
 }
 for(const e of activeBalls){
  // Editor records retain the placed spawn point throughout play.
  if(mode==='editor'){
   if(e.renderPosition)positionEntity(e);
   continue;
  }
  if(!e.renderPosition&&Math.hypot(e.r.x-eye.x,e.r.z-eye.z)>60)continue;
  const golf=e.r.kind==='golf-ball';
  const b=e.renderPosition??=footballState({x:e.r.x,y:e.y,z:e.r.z},golf?golfBallRadius:ballRadius);
  if(e===heldBall){
   const forward=.48*Math.cos(pitch)+.24*Math.sin(pitch);
   const x=player.x-forward*Math.sin(yaw)+.22*Math.cos(yaw);
   const z=player.z-forward*Math.cos(yaw)-.22*Math.sin(yaw);
   const y=eye.y+.48*Math.sin(pitch)-.24*Math.cos(pitch)-b.radius;
   if(ballBlocked(x,z,y)||ballBlocked((x+player.x)/2,(z+player.z)/2,y))Object.assign(b,{x:player.x,z:player.z,y});
   else Object.assign(b,{x,z,y});
  }else{
   if(!golf&&playing&&(dx||dz)&&Math.hypot(b.x-player.x,b.z-player.z)<=.55&&
      !ballBlocked((player.x+b.x)/2,(player.z+b.z)/2,b.y))kickBall(b,player,dx,dz,dt);
   const x=b.x,z=b.z;
   stepBall(b,dt,ballFloor,ballBlocked,golf?golfSurfaceAt:footballSurfaceAt,golf?captureGolfBall:null,environment.state);
   const distance=Math.hypot(b.x-x,b.z-z);
   if(distance)e.ball.rotateOnWorldAxis(spinAxis.set(b.z-z,0,x-b.x).normalize(),distance/b.radius);
  }
  e.y=b.y;
  at(e.group,b.x,b.y,b.z);
 }
 golfPlay.advance(dt,playing);
 $('golf-reset').hidden=!playing||!golfPlay.last;
 const target=heldBall||nearbyBall(),golf=target?.r.kind==='golf-ball';
 if(golfPlay.charge&&target!==golfPlay.charge.entity)golfPlay.cancel();
 updateGolfMeter(performance.now(),yaw,playing,environment.state);
 button.hidden=!target||!!golfPlay.swing;
 $('golf-loft').hidden=$('golf-shot').hidden=!!golfPlay.swing||!golf||!!heldBall||!target.renderPosition.asleep||!!target.renderPosition.holed;
 const label=golf?(heldBall?'Place golf ball [G]':target.renderPosition.holed?'Holed! Retrieve ball [G]':'Pick up golf ball [G]'):
  heldBall?'Throw football [G]':'Pick up football [G]';
 if(button.textContent!==label)button.textContent=label;
}

function updateSeatAction(){
 const button=$('seat-action'),available=$('loading').hidden&&(sitting||nearbySeat());
 button.hidden=!available;
 if(available){
  const label=sitting?'Stand up [R]':'Sit down [R]';
  if(button.textContent!==label)button.textContent=label;
 }
}
$('seat-action').onclick=()=>{useSeat();$('seat-action').blur();};
const lockedLook=createLockedLook(canvas);
addEventListener('keydown',e=>{
 if(e.code==='Escape'){
  golfPlay.cancel();
  look=false;
  if(document.pointerLockElement===canvas){
   lockedLook.release();
   if(!driving){keys.clear();return;}
  }
 }
 if(e.code==='Escape'&&inspectButton.getAttribute('aria-pressed')==='true'){
  e.preventDefault();setInspectMode(false);return;
 }
 if(driving&&e.code==='Escape'){e.preventDefault();if(!e.repeat)exitVehicle();return;}
 let input=['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName),zoomFocus=!e.target.isContentEditable&&(!input||e.target.tagName==='INPUT'&&['checkbox','radio'].includes(e.target.type));
 if(mode==='editor'&&e.code==='Escape'&&editKind()==='objects'){
  e.preventDefault();cancelPlacement();drag=null;select(null);return;
 }
 if(zoomFocus&&$('loading').hidden&&['PageUp','PageDown'].includes(e.code)){e.preventDefault();minimapRange=zoomMinimap(minimapRange,e.code==='PageUp');lastMinimap=0;return;}
 if(placing&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&['BracketLeft','BracketRight','KeyR'].includes(e.code)&&
    (!input||$('object-edit').contains(e.target))){
  e.preventDefault();
  if(!e.repeat||e.code!=='KeyR')rotatePlacement(e.code==='KeyR'?90:(e.shiftKey?1:15)*(e.code==='BracketLeft'?-1:1));
  return;
 }
 if(input||e.target.isContentEditable)return;
 if(e.code==='KeyU'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&golfPlay.last&&canPlayBall()){
  e.preventDefault();resetGolfShot();return;
 }
 if(e.code==='KeyP'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&canPlayBall()){
  e.preventDefault();startGolfCharge(e.shiftKey,e.code);return;
 }
 if(e.code==='KeyG'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&canPlayBall()){
  e.preventDefault();useBall();return;
 }
 if(e.code==='KeyR'&&!e.repeat&&$('loading').hidden&&mode==='walk'&&(sitting||nearbySeat())){
  e.preventDefault();useSeat();return;
 }
 if(mode==='editor'&&terrainEditor.key(e)){e.preventDefault();return;}
 if(mode==='editor'&&e.code==='Escape'&&airfieldEditor.escape()){e.preventDefault();return;}
 if(mode==='editor'&&e.code==='Escape'&&(blockEditor.escape()||quayEditor.escape())){e.preventDefault();return;}
 if(mode==='editor'&&e.code==='Escape'){cancelRoadDrawing();cancelFeatureDrawing();cancelPlacement();}
 if(mode==='editor'&&e.code==='Delete'){e.preventDefault();if(!e.repeat){let kind=editKind();$(kind==='features'||kind==='patches'?'feature-delete':kind==='roads'?'road-delete':kind==='airfield'?'airfield-delete':kind==='blocks'?'block-delete':kind==='marine'?'quay-delete':'delete').click();}return;}
 if(driving?.entity.aircraft&&['ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();
 if(['Space','KeyW','KeyA','KeyS','KeyD','KeyQ','KeyC'].includes(e.code)||mode==='editor'&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','BracketLeft','BracketRight'].includes(e.code))e.preventDefault();
 if(e.code==='KeyE'&&!e.repeat){
  if(sitting)return;
  const door=nearbyDoor();
  if(door){e.preventDefault();toggleDoors(door);return;}
  toggleMode();
 }
 if(mode!=='editor'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&['Digit1','Digit3'].includes(e.code)){
  e.preventDefault();playerView.setThirdPerson(e.code==='Digit3');return;
 }
 if(e.code==='KeyF'&&!e.repeat&&$('loading').hidden){
  if(mode==='fly')toggleFlight();
  else if(!driving||driving.entity.boat)useVehicle();
  return;
 }
 keys.add(e.code);
});
addEventListener('keyup',e=>{
 releaseGolfCharge(e.code);
 keys.delete(e.code);const arrows=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
 if([...arrows,'BracketLeft','BracketRight'].includes(e.code))flushTransform();
});
function resetInput(){golfPlay.cancel();keys.clear();clearController();drag=null;look=false;lockedLook.clear();terrainEditor.finish();airfieldEditor.mouseUp();quayEditor.mouseUp();blockEditor.mouseUp();stopDriving();flushTransform();}
function editableTarget(target){
 const element=target instanceof Element?target:target?.parentElement;
 return Boolean(element&&(element.closest('input,select,textarea')||element.isContentEditable));
}
addEventListener('blur',resetInput);
addEventListener('pointercancel',resetInput);
addEventListener('pagehide',()=>{resetInput();savePlayerPosition();});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){resetInput();savePlayerPosition();}
});
addEventListener('focusin',e=>{if(editableTarget(e.target))resetInput();});
document.addEventListener('selectstart',e=>{if(!editableTarget(e.target))e.preventDefault();});
document.addEventListener('dragstart',e=>{if(!editableTarget(e.target))e.preventDefault();resetInput();});
document.addEventListener('contextmenu',e=>{if(e.target instanceof Element&&e.target.closest('#touch-controller'))e.preventDefault();else if(e.target!==canvas)resetInput();});
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement){resetInput();if(driving)exitVehicle();}});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
function startPointDrag(ray,kind,id){
 let hit=ray.intersectObjects([...tiles.values()].map(a=>a.g.children[0]),false)[0],point=roadData.points[id];
 if(hit)drag={kind,id,x:point.x-hit.point.x-origin.x,z:point.z-hit.point.z-origin.z};
 else $('message').textContent='Cannot drag here: terrain is not available beneath the pointer.';
}
function pickEditableObject(ray){
 const trees=vegetationView.meshes.filter(mesh=>mesh.visible);
 const ground=[...tiles.values()].map(({g})=>g.children[0]);
 const hit=ray.intersectObjects([...entities.values()].filter(e=>e.group.visible).map(e=>e.group).concat(trees,ground),true)[0];
 if(hit?.object.userData.defaultTrees)return {tree:hit.object.userData.defaultTrees[hit.instanceId],mesh:hit.object,index:hit.instanceId};
 const itemId=hit?.object.userData.interiorItems?.[hit.instanceId];
 let object=hit?.object;
 while(object&&!object.userData.id)object=object.parent;
 if(object?.userData.id&&itemId!==undefined)return {
  interior:{owner:object.userData.id,index:itemId,item:hit.object.userData.interiorDescriptors.get(itemId)}
 };
 return object?.userData.id?{id:object.userData.id}:null;
}
function promoteInteriorItem({owner,index,item}){
 const building=entities.get(owner);
 if(!building?.inside||!item||building.r.removedInterior?.includes(index)){
  $('message').textContent='This interior item is no longer available.';return null;
 }
 const additions=interiorRecords(building.r,building.plan.rise,item,`interior-${Date.now()}-${serial}`);
 const removedInterior=[...(building.r.removedInterior??[]),index];
 if(!valid([{...building.r,removedInterior},...additions])){
  $('message').textContent='Cannot edit this item: its generated data is invalid.';return null;
 }
 try{addWorldObject(records,...additions);}
 catch(error){$('message').textContent=error.message;return null;}
 building.r.removedInterior=removedInterior;
 objectCells.put(building.r);
 for(const record of additions)objectCells.put(record);
 serial+=additions.length;
 building.group.remove(building.inside);dispose(building.inside);
 building.inside=null;building.fadeInterior=null;
 stream();transformDirty=true;
 return additions[0].id;
}
function startObjectDrag(ray,id,defaultTree){
 if(defaultTree)selectDefaultTree(defaultTree);else select(id);
 const entity=entities.get(id),record=defaultTree?.tree??entity?.r;
 let hit=ray.intersectObjects([...tiles.values()].map(a=>a.g.children[0]),false)[0],planeY;
 if(!hit&&record?.floorLevel!==undefined&&entity){
  planeY=entity.y;
  const point=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),origin.y-planeY),new T.Vector3());
  if(point)hit={point};
 }
 if(hit&&record){
  drag={id,kind:defaultTree?'default-tree':undefined,x:record.x-hit.point.x-origin.x,z:record.z-hit.point.z-origin.z};
  if(planeY!==undefined)drag.planeY=planeY;
  if(stackable(record.kind)){
   drag.items=stackAbove(records,id);
   drag.exclude=new Set([id,...drag.items.map(r=>r.id)]);
   if(record.supportId!==undefined&&planeY===undefined)drag.x=drag.z=0;
  }
 }
 else $('message').textContent='Cannot drag here: terrain is not available beneath the pointer.';
}
canvas.addEventListener('mousedown',e=>{
 e.preventDefault();
 if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
 if(e.button===1)return;
 if(e.button===0&&inspectButton.getAttribute('aria-pressed')==='true'){inspectAt(e);return;}
 if(mode==='walk'||mode==='fly'||driving){if(!controllerEnabled)canvas.requestPointerLock?.();return;}
 if(e.button===2){look={x:e.clientX,y:e.clientY};return;}
 if(e.button!==0)return;
 if(editKind()==='terrain'){terrainEditor.down(e);return;}
 let ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
 if(editKind()==='airfield'){airfieldEditor.mouseDown(ray,ray.intersectObjects([...tiles.values()].map(a=>a.g.children[0]),false)[0]);return;}
 if(editKind()==='blocks'){
  const surfaces=[...tiles.values()].flatMap(({g})=>[g.children[0],...g.children.filter(child=>child.userData.terrainBlock)]);
  const hit=ray.intersectObjects(surfaces,false).find(h=>h.object.userData.terrainBlock||h.faceIndex<h.object.userData.surfaceFaces);
  blockEditor.mouseDown(ray,hit);return;
 }
 if(editKind()==='marine'){quayEditor.mouseDown(ray,ray.intersectObjects([...tiles.values()].map(a=>a.g.children[0]),false)[0]);return;}
 if(editKind()==='features'||editKind()==='patches'){
  if(featureDraft){addFeatureDrawingPoint(ray);return;}
  let featureMarker=ray.intersectObjects(featureHandles.group.children)[0];
  if(featureMarker){
   selectFeaturePoint(featureMarker.object.userData.featurePoint);
   let hit=ray.intersectObjects([...tiles.values()].map(a=>a.g.children[0]),false)[0],p=currentFeaturePoint();
   if(hit)drag={kind:'feature',id:selectedFeaturePoint,x:p.x-hit.point.x-origin.x,z:p.z-hit.point.z-origin.z};
   else $('message').textContent='Cannot drag here: terrain is not available beneath the pointer.';
   return;
  }
  if(editKind()==='patches'){
   const hit=ray.intersectObjects([...tiles.values()].map(a=>a.g.children[0]),false)[0];
   const point=hit&&{x:hit.point.x+origin.x,z:hit.point.z+origin.z};
   const found=point&&terrainPatchAt(featureCells.query(point,0).values(),point.x,point.z);
   selectFeature(found??null);return;
  }
  const hit=ray.intersectObjects([...featureEntities.values()].map(e=>e.group),true)[0];
  let node=hit?.object;
  while(node&&!node.userData.featureId)node=node.parent;
  selectFeature(featureCells.get(node?.userData.featureId)??null);return;
 }
 if(editKind()==='roads'){
  if(roadDraft){addRoadDrawingPoint(ray);return;}
  let marker=ray.intersectObjects(roadView.handles.children)[0];
  if(marker){
   let id=marker.object.userData.pointIds[marker.instanceId],way=selectedWay,index=selectedSegment;
   let matches=(w,i)=>w.nodes[i]===id||w.nodes[i+1]===id||w.segments[i].kind==='quadratic'&&w.segments[i].control===id;
   if(!way||!matches(way,index)){
    let candidates=selectedWay?[selectedWay,...roadData.ways.filter(w=>w!==selectedWay)]:roadData.ways;
    for(let candidate of candidates){let i=candidate.segments.findIndex((s,j)=>matches(candidate,j));if(i>=0){way=candidate;index=i;break;}}
    selectRoad(way,index);
   }
   selectRoadPoint(id);
   startPointDrag(ray,'road',selectedRoadPoint);
   return;
  }
  let hit=ray.intersectObjects([...tiles.values()].map(a=>a.g.children[0]),false)[0];
  let road=hit&&pickRoad(roadData.points,roadData.ways,hit.point.x+origin.x,hit.point.z+origin.z);
  selectRoad(road?.way||null,road?.index||0);return;
 }
 if(placing){
  const target=placementTarget(ray);
  if(!target){$('message').textContent='Choose a point on the visible terrain.';return;}
  if(placeObject(target))cancelPlacement();
  return;
 }
 const object=pickEditableObject(ray);
 if(object?.tree)startObjectDrag(ray,null,object);
 else if(object?.interior){
  const id=promoteInteriorItem(object.interior);
  if(id)startObjectDrag(ray,id);
 }
 else if(object?.id)startObjectDrag(ray,object.id);
 else select(null);
});
addEventListener('mouseup',event=>{
 if(event.button===0)terrainEditor.finish();
 look=false;
 airfieldEditor.mouseUp();
 quayEditor.mouseUp();blockEditor.mouseUp();
 if(drag){
  if(drag.kind==='road'&&drag.moved&&selectedRoadPoint===drag.id){
   let snapped=snapRoadPoint(roadData,drag.id);
   if(snapped){for(let id of snapped.affected)roadsDirty.add(id);roadSegmentFields();selectedRoadPoint=snapped.id;$('road-point').value=snapped.id;roadFields();roadView.select(selectedWay,selectedSegment,snapped.id);}
  }
  drag=null;flushTransform();
 }
});addEventListener('mousemove',e=>{
 if(look&&!(e.buttons&2)||drag&&!(e.buttons&1))resetInput();
 if(look){
  yaw-=(e.clientX-look.x)*.0024;
  pitch=Math.max(-1.5,Math.min(1.5,pitch-(e.clientY-look.y)*.0024));
  look.x=e.clientX;look.y=e.clientY;return;
 }
 if(mode==='editor'&&editKind()==='airfield'){
  const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
  if(airfieldEditor.mouseMove(ray.intersectObjects([...tiles.values()].map(a=>a.g.children[0]),false)[0]))return;
 }
 if(mode==='editor'&&editKind()==='blocks'){
  const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
  if(blockEditor.mouseMove(ray))return;
 }
 if(mode==='editor'&&editKind()==='marine'){
  const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
  if(quayEditor.mouseMove(ray.intersectObjects([...tiles.values()].map(a=>a.g.children[0]),false)[0]))return;
 }
 if(drag){
  let ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
  let hit=drag.planeY===undefined?ray.intersectObjects([...tiles.values()].map(a=>a.g.children[0]),false)[0]:
   {point:ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),origin.y-drag.planeY),new T.Vector3())};
  if(hit&&!hit.point)return;
  if(hit){
   let x=hit.point.x+origin.x+drag.x,z=hit.point.z+origin.z+drag.z;
   if(drag.kind==='road'){if(selectedRoadPoint===drag.id){let p=roadData.points[drag.id],changed=p.x!==x||p.z!==z;if(changed&&moveSelectedRoadPoint(x,z))drag.moved=true;}}
   else if(drag.kind==='feature'){if(selectedFeaturePoint===drag.id)moveFeaturePoint(x,z);}
   else{
    if(drag.kind==='default-tree'){
     if(!selectedDefaultTree||Math.hypot(x-selectedDefaultTree.x,z-selectedDefaultTree.z)<.001)return;
     const entity=promoteDefaultTree({x,z});
     if(!entity){drag=null;return;}
     drag.id=entity.r.id;drag.kind=undefined;
    }
    let entity=entities.get(drag.id);
    if(entity){
     if(drag.planeY!==undefined){
      const next={...entity.r,x,z};
      if(!supportPoint(entities.get(next.supportId),x,z,next.floorLevel,next.supportSurface)){
       $('message').textContent='Keep the object over a building floor.';return;
      }
      if(valid([next]))moveEntity(entity,next,drag.items);else $('message').textContent='Object position is outside the supported range.';
      return;
     }
     const target=dropTarget(ray,hit,entities,entity.r.kind,drag.exclude);
     const next={...entity.r,x,z};
     clearSupport(next);Object.assign(next,target);
     if(valid([next]))moveEntity(entity,next,drag.items);else $('message').textContent='Object position is outside the supported range.';
    }
   }
  }
 }else lockedLook.move(e);
});
function changeEditKind(){
 const kind=editKind(),sculpt=kind==='terrain';
 terrainEditor.setActive(mode==='editor'&&sculpt);
 $('terrain-edit').hidden=!sculpt;
 if(!sculpt&&terrainOverlaysDirty){
  roadView.refreshNetwork();terrainOverlaysDirty=false;
 }
 $('edit-kind').blur();
 drag=null;flushTransform();cancelRoadDrawing();cancelFeatureDrawing();cancelPlacement();
 select(null);selectFeature(null);selectRoad(null);
 objectPicker.setActive(mode==='editor'&&kind==='objects');
 terrainPatchPicker.setActive(mode==='editor'&&$('edit-kind').value==='terrain-patch');
 for(const [key,panel] of Object.entries({features:'features',roads:'road',objects:'object',airfield:'airfield',marine:'marine',blocks:'blocks'})){
  $(panel+'-edit').hidden=kind!==key&&!(key==='features'&&kind==='patches');
 }
 $('feature-kind-row').hidden=kind==='patches';$('patch-kind-row').hidden=kind!=='patches';
 $('feature-draw-shape-row').hidden=kind==='patches'||!isLinearFeature($('feature-kind').value);
 const patch=kind==='patches';
 $('feature-help').textContent=patch?'Click corners to draw a ground-following patch, then finish. Select it to drag or move its corners.':'Draw on terrain, then finish. For fences, hedges and walls, choose the shape before each endpoint. Select a feature to drag its points or curve controls.';
 $('feature-list-label').textContent=patch?'Patches':'Features';
 for(const [id,featureText,patchText] of [['feature-draw','Draw feature','Draw patch'],['feature-finish','Finish feature','Finish patch'],['feature-cancel','Cancel feature','Cancel patch'],['feature-apply','Move feature point','Move patch corner'],['feature-delete','Delete feature','Delete patch']])$(id).textContent=patch?patchText:featureText;
 featureList();
 airfieldEditor.setActive(mode==='editor'&&kind==='airfield');
 if(kind==='marine')quayEditor.refresh();
 blockEditor.setActive(mode==='editor'&&kind==='blocks');
 quayEditor.setActive(mode==='editor'&&kind==='marine');
 roadView.group.visible=mode==='editor'&&kind==='roads';
}
$('edit-kind').onchange=changeEditKind;
$('terrain-patch-tool').onchange=changeEditKind;
function featureList(){
 const input=$('feature-list'),items=features.filter(feature=>isTerrainPatch(feature.kind)===(editKind()==='patches'));
 const patch=editKind()==='patches';
 input.replaceChildren(new Option(items.length?(patch?'Choose a patch':'Choose a feature'):(patch?'No patches yet':'No features yet'),''));
 for(let feature of items){
  const name=patch?feature.kind.slice(6).replace(/^./,letter=>letter.toUpperCase()):feature.kind;
  input.add(new Option(`${name} / tile ${chunkKey(feature.points[0].x,feature.points[0].z)} / ${feature.id}`,feature.id));
 }
 input.value=selectedFeature?.id||'';
}
function currentFeaturePoint(){
 if(!selectedFeature||!selectedFeaturePoint)return null;
 let index=Number(selectedFeaturePoint.slice(1));
 return selectedFeaturePoint[0]==='p'?selectedFeature.points[index]:selectedFeature.segments[index]?.control;
}
const boundaryFields=boundaryControls($,()=>{
 const target=featureDraft??selectedFeature;
 if(!target)return;
 boundaryFields.read(target);
 if(!featureDraft){refreshFeature();persist();}
});
function featureFields(){
 let feature=selectedFeature,fence=!!feature?.segments;
 if(!featureDraft)$('feature-status').textContent=feature?.kind==='patch-parking'?
  parkingBays(feature).length+' bays (2.5 × 5 m). Rows follow the first edge or its perpendicular.':'';
 $('feature-edit').hidden=!feature;$('feature-segment-row').hidden=!fence;$('feature-shape-row').hidden=!fence;
 $('parking-building-row').hidden=feature?.kind!=='patch-parking';
 if(feature?.kind==='patch-parking'){
  updateParkingBuildingSelector($('parking-building'),$('parking-building-current'),residentBuildings(records),feature);
 }
 let segments=$('feature-segment');segments.replaceChildren();
 if(fence){
  feature.segments.forEach((s,i)=>segments.add(new Option(`Segment ${i+1}`,String(i))));
  featureSegment=Math.min(featureSegment,feature.segments.length-1);segments.value=String(featureSegment);$('feature-shape').value=feature.segments[featureSegment].kind;
 }
 let input=$('feature-point');input.replaceChildren(new Option('Choose a point',''));
 if(feature){
  feature.points.forEach((p,i)=>input.add(new Option(fence?`${feature.kind.endsWith('hedge')?'Hedge point':feature.kind.endsWith('wall')?'Wall point':'Post'} ${i+1}`:`Corner ${i+1}`,`p${i}`)));
  if(fence)feature.segments.forEach((s,i)=>{if(s.kind==='quadratic')input.add(new Option(`Curve control ${i+1}`,`c${i}`));});
 }
 input.value=selectedFeaturePoint||'';
 let point=currentFeaturePoint();$('feature-x').value=point?point.x:'';$('feature-z').value=point?point.z:'';
 featureHandles.update(feature,selectedFeaturePoint);featureList();
}
function selectFeature(feature){
 flushTransform();if(feature&&selected)select(null);
 selectedFeature=feature;selectedFeaturePoint=null;featureSegment=0;featureFields();
 if(feature&&!isTerrainPatch(feature.kind))$('feature-kind').value=feature.kind;
 if(!featureDraft){
  $('feature-draw-shape-row').hidden=editKind()==='patches'||!isLinearFeature($('feature-kind').value);
  boundaryFields.show(editKind()==='patches'?null:$('feature-kind').value,feature);
 }
 if(feature&&isTerrainPatch(feature.kind))$('patch-kind').value=feature.kind;
}
function selectFeaturePoint(key){flushTransform();selectedFeaturePoint=key;featureFields();}
function refreshFeature(){
 featureCells.put(selectedFeature);removeFeatureEntity(selectedFeature.id);featureFields();streamFeatures(mode==='walk'?player:eye);transformDirty=true;
}
function moveFeaturePoint(x,z){
 if(!selectedFeaturePoint)return false;
 let index=Number(selectedFeaturePoint.slice(1)),candidate={...selectedFeature,points:selectedFeature.points.map(p=>({...p}))};
 if(selectedFeature.segments)candidate.segments=selectedFeature.segments.map(s=>({...s,control:s.control&&{...s.control}}));
 let point=selectedFeaturePoint[0]==='p'?candidate.points[index]:candidate.segments[index]?.control;
 if(!point)return false;
 point.x=x;point.z=z;
 if(!validFeature(candidate,roadData.roadLimit)){$('message').textContent='Point move rejected: keep the feature valid, within the world editing bounds and size limits.';return false;}
 let previous=grassExclusionArea(selectedFeature);
 selectedFeature.points=candidate.points;if(candidate.segments)selectedFeature.segments=candidate.segments;
 refreshFeature();refreshGrass([previous,grassExclusionArea(selectedFeature)]);
 if(isTerrainPatch(selectedFeature.kind))refreshPatches([previous,grassExclusionArea(selectedFeature)]);
 return true;
}
function cancelFeatureDrawing(){
 if(!featureDraft)return;
 featureDraft=null;fillOutline.update([]);fillOutline.group.visible=false;$('feature-kind').disabled=false;$('patch-kind').disabled=false;$('feature-draw').disabled=false;$('feature-finish').disabled=true;$('feature-cancel').disabled=true;$('feature-status').textContent='';
}
function addFeatureDrawingPoint(ray){
 let hit=ray.intersectObjects([...tiles.values()].map(tile=>tile.g.children[0]),false)[0];
 if(!hit){$('message').textContent='Choose a point on the visible terrain.';return;}
 let point={x:hit.point.x+origin.x,z:hit.point.z+origin.z},last=featureDraft.points.at(-1);
 if(!inRoadBounds(roadData,point.x,point.z)||featureDraft.points.length>=128){$('message').textContent='Features must be within the world editing bounds and have at most 128 points.';return;}
 if(last&&Math.hypot(point.x-last.x,point.z-last.z)<.1){$('message').textContent='Choose a different point.';return;}
 if(last&&featureDraft.segments){
  let kind=$('feature-draw-shape').value,segment={kind};
  if(kind==='quadratic')segment.control={x:(last.x+point.x)/2,z:(last.z+point.z)/2};
  featureDraft.segments.push(segment);
 }
 featureDraft.points.push(point);fillOutline.update(featureDraft.points);
 let min=featureDraft.segments?2:3;$('feature-finish').disabled=featureDraft.points.length<min;
 const count=featureDraft.kind==='patch-parking'&&validFeature(featureDraft,roadData.roadLimit)
  ?' · '+parkingBays(featureDraft).length+' bays':'';
 $('feature-status').textContent=`${featureDraft.points.length} points${count}. Click to continue or finish.`;$('message').textContent='';
}
$('feature-kind').onchange=()=>selectFeature(null);
$('patch-kind').onchange=()=>{
 if(!selectedFeature||!isTerrainPatch(selectedFeature.kind))return;
 selectedFeature.kind=$('patch-kind').value;
 if(selectedFeature.kind!=='patch-parking')delete selectedFeature.buildingId;
 refreshPatches([grassExclusionArea(selectedFeature)]);featureFields();persist();
};
$('parking-building').onchange=e=>{
 if(selectedFeature?.kind!=='patch-parking')return;
 if(e.target.value)selectedFeature.buildingId=e.target.value;
 else delete selectedFeature.buildingId;
 featureFields();persist();
};
$('feature-draw').onclick=()=>{
 const design=boundaryFields.read({kind:$('feature-kind').value});
 select(null);selectFeature(null);
 let kind=editKind()==='patches'?$('patch-kind').value:$('feature-kind').value,id=`feature-${Date.now()}-${serial++}`;
 featureDraft={id,kind,points:[],...(isLinearFeature(kind)?{segments:[]}:{})};
 if(kind===design.kind){
  Object.assign(featureDraft,design);
  boundaryFields.show(kind,featureDraft);
 }
 fillOutline.update([]);fillOutline.group.visible=true;$('feature-kind').disabled=true;$('patch-kind').disabled=true;$('feature-draw').disabled=true;$('feature-finish').disabled=true;$('feature-cancel').disabled=false;
 $('feature-status').textContent=kind==='patch-parking'?'Draw the first edge along the row. Allow 2.5 × 5 m per bay.':'Click terrain to add points.';
};
$('feature-cancel').onclick=()=>{cancelFeatureDrawing();$('message').textContent='Feature drawing canceled.';};
$('feature-finish').onclick=()=>{
 if(!featureDraft)return;
 if(features.length>=1000||features.some(feature=>feature.id===featureDraft.id)||!validFeature(featureDraft,roadData.roadLimit)){$('message').textContent='Invalid feature: check for crossing edges, distinct points, and the 200 m area or 1 km boundary size limits.';return;}
 let feature=featureDraft;features.push(feature);featureCells.put(feature);refreshGrass([grassExclusionArea(feature)]);
 if(isTerrainPatch(feature.kind))refreshPatches([grassExclusionArea(feature)]);
 cancelFeatureDrawing();selectFeature(feature);streamFeatures(eye);persist();
};
$('feature-list').onchange=e=>selectFeature(features.find(feature=>feature.id===e.target.value)||null);
$('feature-segment').onchange=e=>{featureSegment=Number(e.target.value);featureFields();};
$('feature-point').onchange=e=>selectFeaturePoint(e.target.value||null);
$('feature-shape').onchange=e=>{
 if(!selectedFeature?.segments)return;
 let segment=selectedFeature.segments[featureSegment],kind=e.target.value,a=selectedFeature.points[featureSegment],b=selectedFeature.points[featureSegment+1];
 let candidate={...selectedFeature,segments:selectedFeature.segments.map((s,i)=>i===featureSegment?{kind,...(kind==='quadratic'?{control:s.control||{x:(a.x+b.x)/2,z:(a.z+b.z)/2}}:{})}:s)};
 if(!validFeature(candidate,roadData.roadLimit)){$('message').textContent='Segment change exceeds the boundary size limit.';featureFields();return;}
 selectedFeature.segments=candidate.segments;
 if(selectedFeaturePoint===`c${featureSegment}`&&kind==='line')selectedFeaturePoint=null;
 refreshFeature();flushTransform();
};
$('feature-apply').onclick=()=>{if(!selectedFeaturePoint){$('message').textContent='Select a feature point first.';return;}if($('feature-x').value===''||$('feature-z').value===''){$('message').textContent='Enter both point coordinates.';return;}moveFeaturePoint(Number($('feature-x').value),Number($('feature-z').value));flushTransform();};
$('feature-delete').onclick=()=>{
 if(!selectedFeature){$('message').textContent='Select a feature first.';return;}
 let id=selectedFeature.id,area=grassExclusionArea(selectedFeature),patch=isTerrainPatch(selectedFeature.kind);selectFeature(null);features=features.filter(feature=>feature.id!==id);featureCells.remove(id);refreshGrass([area]);if(patch)refreshPatches([area]);removeFeatureEntity(id);featureList();persist();
};
function roadFields(){let p=roadData.points[selectedRoadPoint];$('road-x').value=p?p.x:'';$('road-z').value=p?p.z:'';}
function selectRoadPoint(id){flushTransform();selectedRoadPoint=id;roadView.select(selectedWay,selectedSegment,id);$('road-point').value=id||'';roadFields();}
function roadSegmentFields(){
 let s=selectedWay?.segments[selectedSegment],input=$('road-point');input.replaceChildren(new Option('Choose a point',''));
 const typeInput=$('road-type');
 typeInput.querySelector('[value="mapped"]')?.remove();
 $('road-osm-row').hidden=!s||!selectedWay?.osm;
 if(s){
  for(let [label,id] of [['Start',selectedWay.nodes[selectedSegment]],['End',selectedWay.nodes[selectedSegment+1]],...(s.kind==='quadratic'?[['Control',s.control]]:[])]){
   let count=roadData.ways.filter(w=>w.nodes.includes(id)).length;input.add(new Option(count>1?`${label} (${count} roads)`:label,id));
  }
  const type=s.roadType??selectedWay.roadType,mapped=type==='mapped';
  const display=mapped?selectedWay.osm.tags.highway:type;
  const supported=[...typeInput.options].some(option=>option.value===display);
  if(!supported)typeInput.add(new Option('OSM · '+display,'mapped'));
  typeInput.value=supported?display:'mapped';
  $('road-use-osm').checked=mapped;
  $('road-use-osm').disabled=mapped&&!supported;
  $('road-shape').value=s.kind;
 }else if(!typeInput.value){
  typeInput.value='residential';
 }
 selectedRoadPoint=null;roadView.select(selectedWay,selectedSegment);roadFields();
}
function selectRoad(way,index=0){
 flushTransform();selectedWay=way;selectedSegment=index;$('road-selection').textContent=way?.osm?(way.osm.tags.name||way.osm.tags.highway)+' · OSM '+way.osm.id:way?.id??'No road selected';
 let input=$('road-segment');input.replaceChildren();
 if(way)way.segments.forEach((s,i)=>input.add(new Option(`Segment ${i+1}`,String(i))));
 input.value=String(index);roadSegmentFields();
}
function markRoadPoint(id){for(let way of roadData.ways)if(way.nodes.includes(id)||way.segments.some(s=>s.control===id))roadsDirty.add(way.id);transformDirty=true;}
function moveSelectedRoadPoint(x,z){
 if(!selectedRoadPoint)return false;
 if(!moveRoadPoint(roadData,selectedRoadPoint,x,z)){$('message').textContent=island?'Keep road points distinct and inside the island editing area.':'Road point move rejected: keep segments distinct and inside the 1 km area.';return false;}
 markRoadPoint(selectedRoadPoint);roadView.select(selectedWay,selectedSegment,selectedRoadPoint);roadFields();return true;
}
function cancelRoadDrawing(){
 if(!roadDraft)return;
 roadDraft=null;fillOutline.update([]);fillOutline.group.visible=false;$('road-draw').disabled=false;$('road-finish').disabled=true;$('road-cancel').disabled=true;$('road-draw-status').textContent='';
}
function addRoadDrawingPoint(ray){
 let marker=ray.intersectObjects(roadView.handles.children)[0],id=marker&&marker.object.userData.pointIds[marker.instanceId],isNode=id&&roadData.ways.some(way=>way.nodes.includes(id)),point;
 if(isNode){
  let p=roadData.points[id];point={x:p.x,z:p.z,nodeId:id};
 }else{
  let hit=ray.intersectObjects([...tiles.values()].map(tile=>tile.g.children[0]),false)[0];
  if(!hit){$('message').textContent='Choose a point on the visible terrain.';return;}
  let x=hit.point.x+origin.x,z=hit.point.z+origin.z;
  if(!inRoadBounds(roadData,x,z)){$('message').textContent=island?'Keep road points inside the island editing area.':'Road points must be inside the 1 km area.';return;}
  let nearest=nearestRoadNode(roadData,x,z),last=roadDraft.nodes.at(-1);
  if(nearest&&(!last||last.nodeId!==nearest)){let p=roadData.points[nearest];point={x:p.x,z:p.z,nodeId:nearest};}
  else{
   let index=roadDraft.nodes.findIndex((p,i)=>i<roadDraft.nodes.length-1&&Math.hypot(p.x-x,p.z-z)<=2);
   if(index>=0){let p=roadDraft.nodes[index];point={x:p.x,z:p.z,draftIndex:index};}else point={x,z};
  }
 }
 let previous=roadDraft.nodes.at(-1);
 if(previous&&Math.hypot(point.x-previous.x,point.z-previous.z)<.05){$('message').textContent='Choose a different point for the next segment.';return;}
 if(previous)roadDraft.segments.push({kind:$('road-shape').value,roadType:$('road-type').value});
 roadDraft.nodes.push(point);fillOutline.update(roadDraft.nodes);$('road-finish').disabled=roadDraft.segments.length===0;$('road-draw-status').textContent=`${roadDraft.segments.length} segments; click to continue or finish.`;$('message').textContent='';
}
$('road-draw').onclick=()=>{flushTransform();selectRoad(null);roadDraft={nodes:[],segments:[]};fillOutline.update([]);fillOutline.group.visible=true;$('road-draw').disabled=true;$('road-finish').disabled=true;$('road-cancel').disabled=false;$('road-draw-status').textContent='Click a starting point or existing road node.';};
$('road-cancel').onclick=()=>{cancelRoadDrawing();$('message').textContent='Road drawing canceled.';};
$('road-finish').onclick=()=>{
 try{let {way,affected}=addRoadWay(roadData,roadDraft.nodes,roadDraft.segments);cancelRoadDrawing();roadsDirty.add(way.id);for(let id of affected)roadsDirty.add(id);transformDirty=true;flushTransform();selectRoad(way,way.segments.length-1);}catch(error){$('message').textContent=error.message;}
};
$('road-segment').onchange=e=>{if(selectedWay){flushTransform();selectedSegment=Number(e.target.value);roadSegmentFields();}};
$('road-point').onchange=e=>selectRoadPoint(e.target.value||null);
function changeRoadType(type){
 if(!selectedWay)return;
 flushTransform();selectedWay.segments[selectedSegment].roadType=type;
 roadsDirty.add(selectedWay.id);for(let id of [selectedWay.nodes[selectedSegment],selectedWay.nodes[selectedSegment+1]])for(let way of roadData.ways)if(way.nodes.includes(id))roadsDirty.add(way.id);
 transformDirty=true;flushTransform();roadSegmentFields();
}
$('road-type').onchange=e=>changeRoadType(e.target.value);
$('road-use-osm').onchange=e=>changeRoadType(e.target.checked?'mapped':selectedWay.osm.tags.highway);
$('road-shape').onchange=e=>{
 if(!selectedWay)return;flushTransform();let s=selectedWay.segments[selectedSegment],kind=e.target.value;
 if(kind==='quadratic'&&!s.control){let id=`road-control-${selectedWay.id}-${selectedSegment}`,i=0;while(Object.prototype.hasOwnProperty.call(roadData.points,id))id=`road-control-${selectedWay.id}-${selectedSegment}-${++i}`;let a=roadData.points[selectedWay.nodes[selectedSegment]],b=roadData.points[selectedWay.nodes[selectedSegment+1]];roadData.points[id]={id,x:(a.x+b.x)/2,z:(a.z+b.z)/2};s.control=id;}
 s.kind=kind;roadsDirty.add(selectedWay.id);transformDirty=true;roadSegmentFields();flushTransform();
};
$('road-apply').onclick=()=>{if(!selectedRoadPoint){$('message').textContent='Select a road point first.';return;}if($('road-x').value===''||$('road-z').value===''){$('message').textContent='Enter both road point coordinates.';return;}moveSelectedRoadPoint(Number($('road-x').value),Number($('road-z').value));flushTransform();};
$('road-delete').onclick=()=>{
 if(!selectedWay){$('message').textContent='Select a road segment first.';return;}
 let id=selectedWay.id,index=selectedSegment,nodes=[selectedWay.nodes[index],selectedWay.nodes[index+1]];
 let neighbors=roadData.ways.filter(way=>nodes.some(node=>way.nodes.includes(node))).map(way=>way.id);selectRoad(null);
 let remaining=deleteRoadSegment(roadData,id,index);roadsDirty.add(id);for(let wayId of remaining)roadsDirty.add(wayId);
 for(let wayId of neighbors)roadsDirty.add(wayId);
 transformDirty=true;flushTransform();
};
const showBuildingPreview=setupBuildingPreview($);
const design=designControls($);
const {selectionFields,containerFields,applyContainerOptions,rugFields,skipFields,readSkipFields,plantFields,readPlantFields,sofaFields,readSofaFields,personControls}=createObjectFields({$,selectedRecord:()=>objectCells.get(selected),recordById:id=>objectCells.get(id)});
$('stack-detach').onclick=()=>{
 const e=entities.get(selected);
 if(!e)return;
 const next={...e.r};
 let root=e.r;
 while(root.supportId!==undefined&&root.floorLevel===undefined&&root.supportSurface===undefined)root=objectCells.get(root.supportId);
 if(root!==e.r&&(root.floorLevel!==undefined||root.supportSurface!==undefined))inheritSupport(next,root);
 else clearSupport(next);
 if(moveEntity(e,next))flushTransform();
};
function showObjectTile(r){
 $('object-tile').textContent=r?'Map tile '+chunkKey(r.x,r.z)+' ('+CHUNK+' m)':'';
}
function select(id){
 flushTransform();if(id&&selectedFeature)selectFeature(null);selected=id;selectedDefaultTree=null;
 for(const field of ['px','pz','yaw','seed','apply','tree-species'])$(field).disabled=false;
 if(selectionBox){scene.remove(selectionBox);selectionBox.geometry.dispose();selectionBox.material.dispose();selectionBox=null;}
 let r=objectCells.get(id);$('selection').textContent=r?`${r.name?r.name+' / ':''}${r.kind} / ${r.id}`:'No selection';design.show(r);selectionFields(r);showObjectTile(r);
 $('tree-options').hidden=r?.kind!=='tree';
 $('tree-species').value=r?.treeSpecies??'';
 showBuildingPreview(r);
 if(r&&!entities.has(id)&&mode==='editor')stream();
 if(r&&entities.has(id)){let group=entities.get(id).group;selectionBox=new T.BoxHelper(group.userData.selection||group,0x64ffe1);scene.add(selectionBox);}
}
function selectDefaultTree({tree,mesh,index}){
 select(null);
 const matrix=new T.Matrix4();mesh.getMatrixAt(index,matrix);matrix.premultiply(mesh.matrixWorld);
 mesh.geometry.computeBoundingBox();
 const bounds=mesh.geometry.boundingBox.clone().applyMatrix4(matrix).translate(new T.Vector3(origin.x,origin.y,origin.z));
 selectedDefaultTree={...tree,bounds};
 selectionBox=new T.Box3Helper(bounds.clone(),0x64ffe1);updateDefaultTreeSelection();scene.add(selectionBox);
 $('selection').textContent=`Default ${tree.species} / ${tree.id}`;showObjectTile(tree);
 selectionFields(defaultTreeObject(tree));design.show(defaultTreeObject(tree));
 $('tree-options').hidden=false;$('tree-species').value=tree.species;
}
function updateDefaultTreeSelection(){
 if(selectedDefaultTree&&selectionBox)selectionBox.box.copy(selectedDefaultTree.bounds).translate(new T.Vector3(-origin.x,-origin.y,-origin.z));
}
// Hides a cleared or edited tree at once; its replacement object loads now.
function refreshDefaultTrees(){
 vegetationView.refresh();stream(true);lastMinimap=0;
}
function promoteDefaultTree(changes){
 const tree=selectedDefaultTree;
 let record;
 try{record=addDefaultTreeObject(records,removedTrees,tree,changes);}
 catch(error){$('message').textContent=error.message;return null;}
 objectCells.put(record);select(null);refreshDefaultTrees();select(record.id);transformDirty=true;
 return entities.get(record.id);
}
// Cursor preview and click use the same ray, including water and stack snaps.
let interiorCopy=null;
function placementTarget(ray){
 if(harbourPlans[$('kind').value]){
  const water=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),origin.y),new T.Vector3());
  if(water)return {x:water.x+origin.x,z:water.z+origin.z};
 }
 const hits=ray.intersectObjects([...tiles.values()].map(a=>a.g.children[0]),false),hit=hits[0],p=hit?.point;
 const target=dropTarget(ray,hit,entities,interiorCopy?.kind??$('kind').value.split(':')[0]);
 if(target)return target;
 return p?{x:p.x+origin.x,z:p.z+origin.z}:null;
}
function aim(){
 const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(),camera);
 return placementTarget(ray)??{x:eye.x-Math.sin(yaw)*12,z:eye.z-Math.cos(yaw)*12};
}
function placementRecord(position,id){
 if(interiorCopy){
  const {kind,name,seed,interiorPieces,interiorElevation,interiorLight,yaw,sofaSeats,sofaColourSeed,sofaStyleSeed}=interiorCopy;
  const copy={id,kind,...(name?{name}:{}),...position,yaw:yaw+Number($('placement-angle').value)*Math.PI/180,seed,
   ...(interiorPieces?{interiorPieces}:{}),...(interiorLight?{interiorLight}:{}),
   ...(sofaSeats!==undefined?{sofaSeats,sofaColourSeed,sofaStyleSeed}:{}),
   ...(interiorElevation!==undefined&&position.interiorElevation===undefined&&!isHouseplant(kind)?{interiorElevation}:{})};
  if(isRug(copy))copy.seed=Number($('seed').value);
  if(isHouseplant(kind))readPlantFields(copy);
  if(kind==='interior-sofa')readSofaFields(copy);
  if($('seed').value!=='')copy.seed=$('seed').valueAsNumber;
  return design.read(copy);
 }
 const [kind,layout]=$('kind').value.split(':');
 const attribute=kind==='tree'?'treeSpecies':kind==='house'?'housePlan':'commercialPlan';
 // Stacked items inherit their support's angle before any manual adjustment.
 const angle=Number($('placement-angle').value)*Math.PI/180;
 const r={id,kind,...(layout?{[attribute]:layout}:{}),...position,yaw:(position.yaw??0)+angle,seed:serial+1};
 if(kind==='garden-shed'||kind==='industrial-hall'||kind==='greenhouse'){
  const field=kind==='garden-shed'?'shed':kind==='greenhouse'?'greenhouse':'hall';
  r[field]=field==='shed'?shedSettings($):field==='greenhouse'?greenhouseDimensions($):hallDimensions($);
  if(!$(field+'-options').hidden){
   r.seed=$('seed').valueAsNumber;
   if($('house-plan').value)r.commercialPlan=$('house-plan').value;
   else delete r.commercialPlan;
  }
 }
 if(kind==='tree'&&placing&&!$('tree-options').hidden){
  if($('seed').value!=='')r.seed=Number($('seed').value);
  if($('tree-species').value)r.treeSpecies=$('tree-species').value;
  else delete r.treeSpecies;
 }
 if(kind==='interior-rug'&&!$('rug-options').hidden)r.seed=Number($('seed').value);
 if(kind==='garage'&&!$('house-options').hidden)r.seed=$('seed').valueAsNumber;
 if(kind==='garden-shed')r.doorsOpen=$('shed-doors-open').checked;
 if(kind==='iso-container')applyContainerOptions(r);
 if(kind==='light-truck'){
  if($('seed').value!=='')r.seed=Number($('seed').value);
  r.lightTruckColour=$('light-truck-colour').value;
 }
 if(kind==='van'){
  if($('seed').value!=='')r.seed=Number($('seed').value);
  r.vanColour=$('van-colour').value;
 }
 if(kind==='skip'&&!$('skip-options').hidden)readSkipFields(r);
 if(isHouseplant(kind)){
  if($('plant-options').hidden)r.potSeed=serial;
  else readPlantFields(r);
 }
 if(kind==='interior-sofa')readSofaFields(r);
 if(kind==='person')r.person=personControls();
 if(placing&&$('seed').value!=='')r.seed=$('seed').valueAsNumber;
 return placing?design.read(r):r;
}
function placeObject(position){
 if(isGroupPlacement())return placeGroup(position);
 const r=placementRecord(position,`user-${Date.now()}-${serial}`),kind=r.kind;
 if(kind==='garden-shed'&&!valid([r])){$('message').textContent='Check shed dimensions, material and seed.';return false;}
 if(kind==='greenhouse'&&!valid([r])){$('message').textContent='Check greenhouse dimensions and seed.';return false;}
 if(kind==='industrial-hall'&&!valid([r])){$('message').textContent='Check the industrial dimensions and seed.';return false;}
 if(kind==='person'&&!valid([r])){$('message').textContent=personValueError;return false;}
 if(kind==='interior-sofa'&&!valid([r])){$('message').textContent=sofaValueError;return false;}
 if(!validBoatPlacement(r)||!validPersonPlacement(r))return false;
 if(kind==='person'&&$('message').textContent===personValueError)$('message').textContent='';
 try{addWorldObject(records,r);}catch(error){$('message').textContent=error.message;return false;}
 objectCells.put(r);refreshGrass([],[r]);serial++;stream();select(r.id);persist();return true;
}
const placementPreview=createPlacementPreview({scene,build:buildEntity,position:positionEntity,dispose,height,origin});
const placementCursor=new T.Vector2(),placementRay=new T.Raycaster(),lastView=new T.Matrix4();
let placementDirty=false,lastSnapAngle=null;
const isGroupPlacement=()=>$('kind').value.startsWith('group:');
canvas.addEventListener('mousemove',event=>{
 if(!placing)return;
 placementCursor.set(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2);
 placementDirty=true;
});
for(const event of ['input','change','click'])$('object-edit').addEventListener(event,()=>{
 if(placing)placementDirty=true;
});
function rotatePlacement(degrees){
 const group=isGroupPlacement(),field=$(group?'group-angle':'placement-angle');
 let current=Number(field.value);
 // Manual rotation releases wall alignment. Start from the displayed wall
 // heading so the first keypress turns by exactly the requested amount.
 if(group&&$('group-wall').checked){
  $('group-wall').checked=false;
  current=lastSnapAngle??current;
 }
 field.value=((current+degrees)%360+360)%360;
 field.dispatchEvent(new Event('input',{bubbles:true}));
}
function updatePlacementPreview(){
 // Coalesce mouse events into one raycast per frame. A stationary pointer
 // must also follow the ground while the camera moves or the world rebases.
 camera.updateMatrixWorld();
 if(!placementDirty&&lastView.equals(camera.matrixWorld))return;
 lastView.copy(camera.matrixWorld);placementDirty=false;
 placementRay.setFromCamera(placementCursor,camera);
 const target=placementTarget(placementRay);
 if(!target){placementPreview.hide();return;}
 let plan;
 if(isGroupPlacement()){
  plan=groupPlan(target,'preview');
  if(plan&&$('group-wall').checked)lastSnapAngle=plan.records[0].yaw*180/Math.PI;
 }else{
  const r=placementRecord(target,'preview');
  if(valid([r]))plan={records:[r],features:[]};
 }
 if(plan)placementPreview.show(plan);
 else placementPreview.hide();
}
$('place').onclick=()=>{if(placeObject(aim()))cancelPlacement();};
function cancelPlacement(){
 if(placing&&!selected&&!$('house-options').hidden)showBuildingPreview(null);
 if(placing&&!selected){plantFields(null);rugFields(null);sofaFields(null);$('tree-options').hidden=true;}
 placementPreview.clear();lastSnapAngle=null;
 $('placement-angle-row').hidden=true;$('placement-angle').value=0;
 canvas.style.cursor='';
 placing=false;interiorCopy=null;$('place-on-map').disabled=false;$('cancel-placement').hidden=true;$('place-status').textContent='';
 objectPicker.setPlacement(false);
}
function startPlacement(){
 interiorCopy=null;
 const [kind,layout]=$('kind').value.split(':');
 const shed=kind==='garden-shed'?shedSettings($):null;
 const size=kind==='greenhouse'&&!$('greenhouse-options').hidden?greenhouseDimensions($):null;
 const previous=kind==='industrial-hall'&&!$('hall-options').hidden?hallDimensions($):null;
 placementPreview.clear();placementDirty=true;placementCursor.set(0,0);lastSnapAngle=null;
 $('placement-angle').value=0;$('placement-angle-row').hidden=isGroupPlacement();
 canvas.style.cursor='crosshair';
 select(null);placing=true;
 $('seed').value=serial+1;
 design.show({kind});$('place-on-map').disabled=true;$('cancel-placement').hidden=false;
 if(kind==='garage'){
  $('seed').value=serial+1;
  showBuildingPreview({kind});
 }
 if(kind==='garden-shed'){
  $('seed').value=serial+1;
  showBuildingPreview({kind,shed:validShed(shed)?shed:defaultShed,doorsOpen:false});
 }
 if(kind==='greenhouse'){
  $('seed').value=serial+1;
  showBuildingPreview({kind,commercialPlan:layout,greenhouse:validGreenhouse(size)?size:defaultGreenhouse});
 }
 if(kind==='industrial-hall'){
  $('seed').value=serial+1;
  showBuildingPreview({kind,commercialPlan:layout,hall:validHall(previous)?previous:undefined});
 }
 if(kind==='tree'){
  $('seed').value=serial+1;
  $('tree-options').hidden=false;
  $('tree-species').value=layout??'';
 }
 if(kind==='interior-rug')rugFields({kind,seed:serial+1});
 if(isHouseplant(kind))plantFields({kind,seed:serial+1,potSeed:serial});
 if(kind==='skip')skipFields({kind,seed:serial+1,skipColourSeed:0});
 if(kind==='light-truck'||kind==='van')$('seed').value=serial+1;
 objectPicker.setPlacement(true);
 $('place-status').textContent='Move to preview '+$('kind').selectedOptions[0].text+'. Use [ / ] or R to rotate. Click to place.';
}
const groupControls=createGroupControls($);
function groupPlan({x,z},id){
 const snap=$('group-wall').checked;
 const plan=groupControls.plan({id,x:snap?0:x,z:snap?0:z});
 return plan&&snap?alignToWall(plan,{x,z},entities.values()):plan;
}
function placeGroup({x,z}){
 const plan=groupPlan({x,z},`yard-${Date.now()}-${serial}`);
 if(!plan){
  if($('group-wall').checked)$('message').textContent='Click within 4 m of a building wall or disable alignment.';
  return false;
 }
 const {records:items,features:patches}=plan;
 if(features.length+patches.length>1000||records.length+items.length>1_000_000||
  !valid(items)||items.some(r=>objectCells.get(r.id)||!inRoadBounds(roadData,r.x,r.z))||
  patches.some(f=>featureCells.get(f.id)||!validFeature(f,roadData.roadLimit))){
  $('message').textContent='Cannot fit this group within the world or editor limits.';return false;
 }
 // Check the whole arrangement before inserting anything. Existing models
 // expose their collision rectangles relative to the parent orientation.
 const occupied=[];
 for(const {r,colliders,access,d} of entities.values()){
  const c=Math.cos(r.yaw),s=Math.sin(r.yaw);
  if(access?.steps||r.kind==='iso-container'){
   const depth=access?access.porchDepth+access.steps.length*access.depth+1:1.6;
   const front=d/2+depth/2;
   occupied.push({x:r.x+s*front,z:r.z+c*front,w:2.6,d:depth,yaw:r.yaw});
  }
  for(const b of colliders??[])occupied.push({x:r.x+c*b.x+s*b.z,z:r.z-s*b.x+c*b.z,w:b.w,d:b.d,yaw:r.yaw});
 }
 const clash=groupConflict(items,occupied);
 if(clash){$('message').textContent='No room for '+clash.kind+'. Move the group or rotate it.';return false;}
 // Expand once into ordinary records so individual edits, chunk saves and
 // deletion use the normal editor paths. Never regenerate on world load.
 for(const r of items){records.push(r);objectCells.put(r);}
 for(const f of patches){features.push(f);featureCells.put(f);}
 const areas=patches.map(grassExclusionArea);
 refreshGrass([...areas],items);refreshPatches(areas);
 serial++;stream();select(items[0].id);persist();
 $('message').textContent=`Placed ${items.length} objects and ${patches.length} patches. Edit each separately.`;
 return true;
}
const objectPicker=createObjectPicker({$,renderer,place:startPlacement,cancel:cancelPlacement});
const terrainPatchPicker=createTerrainPatchPicker({$,thumbnail:terrainPatchPreview,
 setCategory(category){
  $('terrain-patch-tool').value=category;$('terrain-patch-tool').dispatchEvent(new Event('change'));
 },
 draw(category,value){
  airfieldEditor.cancel();changeEditKind();
  if(category==='patches')selectFeature(null);
  const [select,button]=category==='roads'?['road-type','road-draw']:category==='airfield'?['airfield-kind','airfield-draw']:['patch-kind','feature-draw'];
  $(select).value=value;$(select).dispatchEvent(new Event('change'));$(button).click();
 }
});
$('place-on-map').onclick=startPlacement;
$('cancel-placement').onclick=cancelPlacement;
$('interior-copy').onclick=()=>{
 const r=objectCells.get(selected);
 if(!r||r.kind!=='interior-custom'&&!isInteriorItem(r.kind))return;
 $('kind').value=isInteriorItem(r.kind)?r.kind:'interior-chair';
 startPlacement();interiorCopy={...r};$('seed').value=r.seed;design.show(r);plantFields(r);rugFields(r);sofaFields(r);
 if(r.kind==='interior-custom')objectPicker.setPlacement(false);
 $('place-status').textContent=`Move to preview a copy of ${r.name||r.kind}. Use [ / ] or R to rotate. Click to place.`;
};
$('interior-restore').onclick=()=>{
 const r=objectCells.get(selected);
 if(!r?.removedInterior?.length)return;
 if(!confirm('Restore the original interior items? Edited copies will remain and may overlap the restored items.'))return;
 delete r.removedInterior;
 removeEntity(r.id);stream();select(r.id);persist();
};
$('apply').onclick=()=>{
 const r=selectedDefaultTree?defaultTreeObject(selectedDefaultTree):records.find(r=>r.id===selected);
 if(!r)return;
 const a={...r,x:Number($('px').value),z:Number($('pz').value),yaw:Number($('yaw').value)*Math.PI/180,seed:Number($('seed').value)};
 design.read(a);
 const name=$('object-name').value.trim();
 if(name)a.name=name;else delete a.name;
 if(r.kind==='garden-shed'){
  a.shed=shedSettings($);
  a.doorsOpen=$('shed-doors-open').checked;
  if(!validShed(a.shed)){$('message').textContent='Check shed dimensions and material.';return;}
 }
 if(r.kind==='greenhouse'){
  a.greenhouse=greenhouseDimensions($);
  if(!validGreenhouse(a.greenhouse)){$('message').textContent='Check greenhouse width, length and height.';return;}
 }
 if(r.kind==='industrial-hall'){
  a.hall=hallDimensions($);
  if(!validHall(a.hall)){$('message').textContent='Check width, length and floor count.';return;}
 }
 if(r.kind==='house'||isCommercialPlan(r.kind)){
  const key=r.kind==='house'?'housePlan':'commercialPlan';
  if($('house-plan').value)a[key]=$('house-plan').value;
  else delete a[key];
  if(r.removedInterior?.length&&(a.seed!==r.seed||a[key]!==r[key]||
   JSON.stringify(a.hall)!==JSON.stringify(r.hall)||
   r.kind==='garden-shed'&&['width','length'].some(k=>a.shed[k]!== (r.shed??defaultShed)[k])||
   r.kind==='greenhouse'&&Object.keys(defaultGreenhouse).some(key=>a.greenhouse[key]!== (r.greenhouse??defaultGreenhouse)[key]))){
   $('message').textContent='This building has edited interior items. Its layout, seed and dimensions cannot be changed.';return;
  }
 }
 if(r.kind==='tree'){
  if($('tree-species').value)a.treeSpecies=$('tree-species').value;
  else delete a.treeSpecies;
 }
 if(a.openDoors&&(r.seed!==a.seed||r.housePlan!==a.housePlan||r.commercialPlan!==a.commercialPlan||
  JSON.stringify(r.hall)!==JSON.stringify(a.hall)))delete a.openDoors;
 if(r.kind==='person')a.person=personControls();
 if(r.kind==='iso-container')applyContainerOptions(a);
 if(isHouseplant(r.kind))readPlantFields(a);
 if(r.kind==='interior-sofa')readSofaFields(a);
 if(r.kind==='light-truck')a.lightTruckColour=$('light-truck-colour').value;
 if(r.kind==='van')a.vanColour=$('van-colour').value;
 if(r.kind==='skip')readSkipFields(a);
 if((r.kind==='interior-custom'||isInteriorItem(r.kind))&&r.floorLevel!==undefined){
  if($('interior-elevation').value===''){$('message').textContent='Enter a height above the floor.';return;}
  a.interiorElevation=Number($('interior-elevation').value);
 }
 if(!valid([a])){$('message').textContent=r.kind==='person'?personValueError:r.kind==='interior-sofa'?sofaValueError:'Invalid object values.';return;}
 if(!validBoatPlacement(a)||!validPersonPlacement(a))return;
 if(r.kind==='person'&&$('message').textContent===personValueError)$('message').textContent='';
 if(selectedDefaultTree){if(promoteDefaultTree({...a,treeSpecies:a.treeSpecies}))flushTransform();return;}
 const items=stackAbove(records,r.id),carried=items.map(item=>({...item}));
 carryStack(carried,r,a);
 if(!valid([a,...carried])){$('message').textContent='The object or its cargo would move outside the supported coordinates.';return;}
 checkSupport(a);
 if(items.length&&(a.kind==='house'||isCommercialPlan(a.kind))&&!validStacks([a,...carried])){
  $('message').textContent='This change would remove a floor under a placed object. Move the object first.';return;
 }
 if(a.kind==='iso-container'&&carried.some(item=>item.supportId===a.id&&item.supportSurface==='container-floor'&&!containerFloorContains(a,item.x,item.z))){
  $('message').textContent='This container size would leave cargo outside its floor. Move the cargo first.';return;
 }
 for(let i=0;i<items.length;i++)Object.assign(items[i],carried[i]);
 records[records.indexOf(r)]=a;objectCells.put(a);
 for(const item of items)objectCells.put(item);
 refreshGrass([],[a,...items]);
 removeEntity(r.id);stream();
 for(const item of items)if(item.supportId===a.id&&!supportPoint(entities.get(a.id),item.x,item.z,item.floorLevel,item.supportSurface))clearSupport(item);
 repositionStack(items);select(r.id);persist();
};
$('delete').onclick=()=>{
 if(selectedDefaultTree){
  if(removedTrees.size>=50000){$('message').textContent='The world has reached the 50,000 cleared default trees limit.';return;}
  const {id}=selectedDefaultTree;removedTrees.add(id);select(null);
  refreshDefaultTrees();
  if(persist())$('message').textContent='Default tree cleared. It will stay removed when the world reloads.';
  return;
 }
 if(!selected){$('message').textContent='Select an object first.';return;}
 const removed=objectCells.get(selected);
 objectCells.remove(selected);records=records.filter(r=>r.id!==selected);refreshGrass([],[],[{id:selected}]);removeEntity(selected);
 detachRemoved(removed);select(null);persist();
};
function downloadWorld(data,name){let url=URL.createObjectURL(new Blob([data],{type:'application/json'}));let a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('save').onclick=async()=>{
 if(!sharedMode&&!(await ensureEditableWorld()))return;
 flushDriving();flushTransform();downloadWorld(JSON.stringify(worldFile(),null,2),'alderney-world.json');
};
$('export-unsaved').onclick=()=>$('save').click();
let localGenerationBackup=null;
function backupGeneration(original){
 localGenerationBackup=original;return 'Download the pre-generation backup before reloading.';
}
if(worldEditor?.buildingSource){
 $('mapped-buildings').disabled=false;
 $('mapped-building-help').textContent='Fit houses inside mapped building outlines. Existing edits are kept.';
}
$('mapped-buildings').onclick=async()=>{
 if(!worldEditor?.buildingSource){$('message').textContent='This world has no mapped building footprints.';return;}
 if(!confirm('Generate houses from OSM building footprints? Existing edits will be kept and a backup made.'))return;
 $('mapped-buildings').disabled=true;$('message').textContent='Loading mapped building footprints…';
 let committed=false;
 try{
  const {buildings}=await worldEditor.buildingSource();
  flushTransform();
  const original=JSON.stringify(worldFile()),result=populateMappedBuildings(worldFile(),buildings,roadData.roads,landscape);
  const counts=result.skipped,summary=`Skipped: ${counts.nonResidential} non-residential, ${counts.existing} already present, ${counts.conflict} conflicts, ${counts.tooSmall} too small, ${counts.unsuitable} terrain/water, ${counts.limit} capacity.`;
  if(!result.placed){$('message').textContent='No houses added. '+summary;return;}
  if(!validCurrentWorld(result.world))throw Error('Generated world failed validation.');
  const backup=backupGeneration(original);
  committed=true;replaceWorld(result.world);
  $('message').textContent=`Added ${result.placed} houses from ${buildings.length} mapped footprints. ${summary} ${backup}`;
 }catch(error){$('message').textContent=committed?`Generation could not finish displaying: ${error.message}. Export your world or restore the pre-generation backup.`:`Building generation failed: ${error.message}. Existing world kept.`;}
 finally{$('mapped-buildings').disabled=false;}
};
$('download-population-backup').onclick=()=>{
 try{
  if(localGenerationBackup===null)throw Error('No pre-generation backup is available in this session.');
  downloadWorld(localGenerationBackup,'simmetro-before-generation.json');
 }catch(error){$('message').textContent=`Could not download backup: ${error.message}`;}
};
function replaceWorld(a){
 if(driving&&!exitVehicle())return;
 terrainEditor.finish(true);
 a=worldEditor.serialize(a);
 let newRoads=compileRoads(a.points,a.ways);
 flushTransform();cancelRoadDrawing();cancelFeatureDrawing();cancelPlacement();airfieldEditor.cancel();quayEditor.cancel();
 if(roadView){select(null);selectFeature(null);selectRoad(null);closeEditorViews();}
 for(let id of entities.keys())removeEntity(id);
 for(let id of featureEntities.keys())removeFeatureEntity(id);
 terrainEdits.load(a.terrainEdits,a.landUseEdits);groundMaterial.userData.refreshPaint();terrainEditor.reset();terrainOverlaysDirty=false;
 records=a.records;features=a.features??[];airfield=a.airfield;quays=a.quays??[];landscape.quays=quays;removedTrees=new Set(a.removedTrees??[]);airfieldEditor.refresh();quayEditor.refresh();blockEditor.refresh();loadGrassAreas();objectCells.reset(records);featureCells.reset(features);roadData.points=a.points;roadData.ways=a.ways;roadData.roads=newRoads;worldEditor.setRoads(newRoads);
 rebuildTraffic();
 if(mode==='editor'){
  openEditorViews();
  roadView.group.visible=editKind()==='roads';
 }
 for(let tile of tiles.values())dispose(tile.g);tiles.clear();vegetationView.refresh();stream(true);persist();
}
$('import').onchange=async e=>{
 let file=e.target.files[0];if(!file)return;
 try{
  let a=JSON.parse(await file.text());
  if(!worldEditor.valid(a))throw Error('Choose an Alderney world export from this map revision.');
  replaceWorld(a);
 }catch(error){$('message').textContent=error.message;}finally{e.target.value='';}
};
$('clear').onclick=()=>{
 if(confirm('Reset all Alderney terrain, feature, object, road, airfield, quay and tree-clearing edits? Export a backup first.'))replaceWorld(worldEditor.initial());
};
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();worldView.resize(innerWidth,innerHeight);});
bindEnvironmentPreferences({weather:$('weather'),automaticTime:$('auto-time'),time:$('time'),status:$('environment-save-status')},
 environment,new URL('.',location.href).pathname);
$('tile-lines').onchange=e=>{showTileLines=e.target.checked;for(let {g} of tiles.values())g.userData.setTileLines(showTileLines);};
// Objects near a point can support or obstruct; a boat underfoot never obstructs the camera.
function updatePlayerBody(dt){
 const near=(x,z)=>walkerObstacles.near(x,z);
 const ground=aboard?()=>player.y:(x,z)=>groundAt(x,z,player.y,near(x,z));
 if(golfPlay.swing){
  playerView.swing(golfPlay.swing,ground,at);
  return eye;
 }
 const airborne=!!climbing||!sitting&&!aboard&&player.y>ground(player.x,player.z)+.001;
 const height=playerView.update(dt,player,yaw,ground,airborne,at,vy,mode==='walk'&&!playerView.thirdPerson,sitting,climbing);
 return {...eye,y:eye.y+height-1.65};
}
function nearbyClimb(direction){
 const boxes=[];
 for(const e of entities.values()){
  if(e.boat||e.aircraft||e.character||e.trunk||e.low)continue;
  const p=e.renderPosition??e.r;
  const bounds=e.bounds??e.climbBounds;
  const reach=bounds?Math.hypot(Math.max(-bounds.min.x,bounds.max.x),Math.max(-bounds.min.z,bounds.max.z))+2:
   Math.hypot(e.w??0,e.d??0)/2+4;
  if(Math.hypot(p.x-player.x,p.z-player.z)>reach)continue;
  if(bounds){
   const {min,max}=bounds;
   const top=e.group.localToWorld(new T.Vector3((min.x+max.x)/2,max.y,(min.z+max.z)/2)).y+origin.y;
   boxes.push({x:p.x,z:p.z,yaw:e.r.yaw,minX:min.x,maxX:max.x,minZ:min.z,maxZ:max.z,top,entity:e});
  }
  for(const collider of e.inside?.userData.furnitureColliders??[]){
   boxes.push({x:p.x,z:p.z,yaw:e.r.yaw,minX:collider.x-collider.w/2,maxX:collider.x+collider.w/2,
    minZ:collider.z-collider.d/2,maxZ:collider.z+collider.d/2,top:e.y+collider.top,entity:e,collider});
  }
 }
 const ignore=box=>box.collider?null:box.entity;
 const seat=box=>box.collider?{entity:box.entity,collider:box.collider}:null;
 const collision=(box,target)=>
  blocked(target.x,target.z,null,player.y,[box.entity],false)&&
  !blocked(target.x,target.z,ignore(box),player.y,entities.values(),true,null,seat(box));
 const result=findClimb(player,direction,jumpStart,boxes,collision,(box,target)=>{
  const support=groundAt(target.x,target.z,target.y+.05);
  if(Math.abs(support-target.y)>.12||blocked(target.x,target.z,null,support+.02))return false;
  target.y=support;
  const sample={start:{...player},target,progress:0};
  for(let i=0;i<20;i++){
   const p=stepClimb(sample,.8/20);
   if(blocked(p.x,p.z,ignore(box),p.y,entities.values(),true,null,seat(box)))return false;
  }
  return true;
 });
 if(result)result.yaw=Math.atan2(direction.x,direction.z);
 const tooHigh=!result&&hitsHighEdge(player,direction,jumpStart,boxes,collision);
 return {result,tooHigh};
}
function chaseCamera(dt,anchor){
 const near=(x,z)=>walkerObstacles.near(x,z);
 return playerView.chase(dt,anchor,yaw,pitch,
  (x,y,z)=>blocked(x,z,aboard?.e,y-1.2,near(x,z),false),
  (x,z)=>aboard?player.y:groundAt(x,z,player.y,near(x,z)));
}
function carCamera(dt,e){
 const dip=playerView.drive(dt,e);
 if(!playerView.thirdPerson)return {...eye,y:eye.y-dip};
 const distance=driving.bounds.d/2+3.3;
 const x=e.r.x+Math.sin(yaw)*distance,z=e.r.z+Math.cos(yaw)*distance;
 return {x,z,y:Math.max(drivingGround(x,z)+.5,eye.y+distance*(.31-pitch*.6))};
}
stage('Generating '+landscape.name+'…',2);await new Promise(requestAnimationFrame);
// The initial chunks and eye already use the saved view. Streaming at the
// walking anchor first would unload those chunks when restoring flight.
const previousPosition=savedPlayerPosition;
if(previousPosition?.viewMode){
 mode='fly';stream();rebase();updateDrivingHud();
}else positionPlayer(previousPosition);
while(tileStream.pending){
 await new Promise(resolve=>setTimeout(resolve,0));
 tileStream.update(mode==='walk'?player:eye,lod.detail);
}
if(mode==='walk'&&!aboard&&previousPosition&&blocked(player.x,player.z)){
 mode='fly';
 Object.assign(eye,{x:previousPosition.x,y:previousPosition.y+1.65,z:previousPosition.z});
 yaw=previousPosition.yaw;pitch=previousPosition.pitch;rebase();updateDrivingHud();
 $('view-status').textContent='Saved walking position is obstructed; restored the view in flight mode.';
}
streamFeatures(eye);
streamProxies(eye);
vegetationStream.update(eye);
at(camera,eye.x,eye.y,eye.z);
camera.rotation.set(pitch,yaw,0,'YXZ');
function updateSky(elapsed,weather){
 const pixelAngle=2/(camera.projectionMatrix.elements[5]*innerHeight);
 updateAirTraffic(elapsed,eye,origin,weather,pixelAngle);
}
updateSky(0,environment.update(0,eye,origin));
stage('Preparing GPU…',3);
const warmup=new T.Group();
warmup.position.copy(camera.position).addScaledVector(camera.getWorldDirection(new T.Vector3()),30);
for(const r of warmModels.values()){
 if(!entities.has(r.id))warmup.add(buildEntity(r).group);
}
// Compile the textured interior and fade variants before entering the first house.
for(const e of entities.values())if(e.r.kind==='house'){
 warmup.add(e.interior());
 const inside=e.interior();
 createInteriorFade(inside)(.5);
 warmup.add(inside);
 break;
}
warmModels.clear();
// These textured surfaces may be outside the starting camera frustum.
const surfaces=quays.some(q=>!isTerrainBlock(q))?quayMaterials():[];
const block=quays.find(isTerrainBlock);
if(block)surfaces.push(blockMaterial(block.material));
surfaces.push(waterSurface);
for(const material of surfaces){
 const mesh=new T.Mesh(new T.PlaneGeometry(),material);
 if(material===waterSurface){
  mesh.geometry.setAttribute('waterDepth',new T.Float32BufferAttribute([1,1,1,1],1));
  mesh.geometry.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(12).fill(1),3));
 }
 // A render hook routes this sample through the ordinary draw path used
 // by newly streamed tiles.
 mesh.onBeforeRender=()=>{};
 mesh.userData.owned=[mesh.geometry];
 warmup.add(mesh);
}
enableObjectShadows(warmup);
scene.add(warmup);
try{await worldView.prepare();}
finally{dispose(warmup);warmup.clear();}
worldView.render();
stage('Ready',4);$('loading').hidden=true;$('inspect-object').hidden=false;localStreamingReady=true;
savePlayerPosition();
if(!sharedMode&&!objectChunkStream)resumeLocalStreaming();
let last=performance.now(),frames=0,lastStats=last,lastPositionSave=last,longestFrame=0;
const minimap=$('minimap'),minimapContext=minimap.getContext('2d');
const windIndicator=$('wind-indicator'),windArrow=$('wind-arrow'),windSpeed=$('wind-speed');
let benchmark=null,lastBenchmarkDrawCalls=0,lastBenchmarkTriangles=0;
$('benchmark').hidden=!showTimings||starterTown;
$('benchmark').onclick=()=>{
 if(mode!=='walk'&&mode!=='fly')return;
 if(driving&&!exitVehicle())return;
 if(mode==='walk')toggleFlight();
 if(mode!=='fly')return;
 $('benchmark').blur();
 $('benchmark').disabled=true;
 $('benchmark-status').hidden=false;
 $('benchmark-status').textContent='Town flight benchmark: loading…';
 delete window.simmetroBenchmark;
 benchmark=createFlightBenchmark();
};
function flyBenchmark(now){
 const pending=modelQueue.pending+tileStream.pending+vegetationStream.pending+buildingBatches.pending+(objectChunkStream?.pending??0);
 Object.assign(eye,benchmark.step(now,pending,()=>({
  fastFlight:fastFlightActive(),models:entities.size,
  buildings:[...entities.values()].filter(e=>largeBuildings.has(e.r.kind)).length,
  drawCalls:lastBenchmarkDrawCalls,triangles:lastBenchmarkTriangles
 })));
 yaw=benchmark.yaw;pitch=benchmark.pitch;
 const {report}=benchmark;
 const status=report
  ?`Town flight: ${report.flight.fps} FPS · p95 ${report.flight.p95} ms · p99 ${report.flight.p99} ms · ${report.flight.over10}/${report.flight.frames} frames over 10 ms${report.loadTimedOut?' · start loading timed out':''}${report.fullDetailSeconds===null?' · arrival loading timed out':''}`
  :`Town flight benchmark: ${{load:'loading',fly:'flying',arrive:'settling'}[benchmark.phase]}…`;
 if($('benchmark-status').textContent!==status)$('benchmark-status').textContent=status;
 if(report){window.simmetroBenchmark=report;console.log('Flight benchmark',report);benchmark=null;$('benchmark').disabled=false;}
}
function timings(){
 if(!showTimings)return '';
 const average=key=>(costs[key]/frames).toFixed(1);
 const summary=`\n${entities.size} models mounted / ${renderer.info.render.drawCalls} draw calls\nTerrain workers ${terrainPool.count} / queued ${tileStream.pending}\nTraffic ${traffic.threaded?'worker':'local'} / ${trafficEntities.size} active / ${trafficModels.size} cached\nCPU ms/frame\nTerrain ${average('terrain')}  Objects ${average('objects')}\nMotion ${average('motion')}  Scene ${average('scene')}  Render ${average('render')}\nScheduled work ${average('queued')}`;
 for(const key in costs)costs[key]=0;
 const peak=longestFrame;
 longestFrame=0;
 return summary+worldView.timings()+'\nLongest frame '+peak.toFixed(1)+' ms / models queued '+modelQueue.pending;
}
function tick(now){
 const start=showTimings?performance.now():0;
 const elapsed=Math.max(0,(now-last)/1000);
 if(showTimings)longestFrame=Math.max(longestFrame,elapsed*1000);
 let dt=Math.min(.05,elapsed);last=now;
 const startX=player.x,startZ=player.z;
 const mouseView=lockedLook.frame(yaw,pitch);
 if(mouseView)({yaw,pitch}=mouseView);
 yaw+=(Number(pressed('TurnLeft'))-Number(pressed('TurnRight')))*1.8*dt;
 let f=Number(pressed('KeyW'))-Number(pressed('KeyS')),s=Number(pressed('KeyD'))-Number(pressed('KeyA')),l=Math.hypot(f,s)||1,spd=(mode==='walk'?(keys.has('ShiftLeft')?4.8:1.6):(keys.has('ShiftLeft')?65:18))*dt;
 let dx=(s*Math.cos(yaw)-f*Math.sin(yaw))*spd/l,dz=(-s*Math.sin(yaw)-f*Math.cos(yaw))*spd/l;
 if(golfPlay.swing||golfPlay.charge)dx=dz=0;
 if(jumpRecoil){
  dx=jumpRecoil.x*dt;dz=jumpRecoil.z*dt;
  jumpRecoil.time-=dt;if(jumpRecoil.time<=0)jumpRecoil=null;
 }
 if(driving?.entity.aircraft){flyAircraft(dt,-f,s);updateDrivingHud();}
 else if(driving){
  const {entity:e,state}=driving,previous={x:state.x,z:state.z,yaw:state.yaw};
  // +Z is the model's front, so positive yaw turns left in the cockpit.
  const advance=e.boat?stepBoat:stepDriving;
  advance(state,{throttle:f,steer:-s},dt,canDriveTo);
  if(state.x!==previous.x||state.z!==previous.z||state.yaw!==previous.yaw){
   e.driver.rollWheels?.(previous,state);
   Object.assign(e.r,{x:state.x,z:state.z,yaw:state.yaw});
   if(e.r.kind==='forklift'){
    checkSupport(e.r);
    if(e.r.supportId===undefined)for(const building of entities.values()){
     if(!building.plan?.industrial||Math.abs(e.y-building.y)>.65)continue;
     const dx=e.r.x-building.r.x,dz=e.r.z-building.r.z,c=Math.cos(building.r.yaw),s=Math.sin(building.r.yaw);
     if(floorRoom(building.plan,0,c*dx-s*dz,s*dx+c*dz)){
      e.r.supportId=building.r.id;e.r.floorLevel=0;break;
     }
    }
   }
   objectCells.put(e.r);positionEntity(e);driveDirty=true;
   if(!driveNotice.startsWith('Save failed:'))driveNotice='';
  }
  yaw+=wrappedAngle(state.yaw-previous.yaw);
  e.driver.setSteering?.(state.steering,state.speed);updateDriverView();
 }else if(mode==='walk'&&sitting){
  // Remain in the chair until the explicit stand action.
 }else if(mode==='walk'&&climbing){
  const target=climbing.target;
  if(entities.get(climbing.box.entity.r.id)!==climbing.box.entity||
   blocked(target.x,target.z,null,target.y+.02)||Math.abs(groundAt(target.x,target.z,target.y+.05)-target.y)>.12){
   const start=climbing.start;
   if(!blocked(start.x,start.z,null,start.y))Object.assign(player,start);
   Object.assign(eye,player,{y:player.y+1.65});
   climbing=null;vy=-1.2;
   $('view-status').textContent='Climb interrupted: the landing is no longer clear.';
  }else{
   Object.assign(player,stepClimb(climbing,dt));
   Object.assign(eye,player,{y:player.y+1.65});
   if(climbing.progress===1){climbing=null;jumpStart=null;vy=0;savePlayerPosition();}
  }
 }else if(mode==='walk'&&aboard){
  const {e,p}=aboard,angle=yaw-e.r.yaw-Math.PI,step=1.8*dt/l;
  const next=walkDeck(p,(s*Math.cos(angle)-f*Math.sin(angle))*step,(f*Math.cos(angle)+s*Math.sin(angle))*step,e.boat,e.doors?.[0]);
  if(atHelm(next,e.boat)!==atHelm(p,e.boat)||atStern(next,e.boat)!==atStern(p,e.boat)){
   driveNotice='';aboard.p=next;updateDrivingHud();
  }
  if(next!==p)standOnBoat(e,next);
 }else if(mode==='walk'){
  const canMove=(x,z)=>!blocked(x,z,null,player.y,entities.values(),true,boardingJump)&&lowObstacle(groundAt(x,z)-player.y);
  // Subdivide long strides so even a sprint visits each stair tread.
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/stride));
  let hit=false;
  for(let i=0;i<steps;i++){
   const x=player.x+dx/steps,z=player.z+dz/steps;
   if(dx!==0){if(canMove(x,player.z))player.x=x;else hit=true;}
   if(dz!==0){if(canMove(player.x,z))player.z=z;else hit=true;}
   const support=groundAt(player.x,player.z);
   if(support>player.y||!boardingJump&&vy===0&&player.y-support<.32)player.y=support;
  }

  if(hit&&vy>0&&jumpStart!==null&&!boardingJump){
   const attempt=nearbyClimb({x:dx,z:dz});
   climbing=attempt.result;
   if(climbing)vy=0;
   else if(attempt.tooHigh){
    const length=Math.hypot(dx,dz);
    jumpRecoil={x:-dx/length*2,z:-dz/length*2,time:.25};vy=-1.2;
   }
  }
  const ground=groundAt(player.x,player.z);
  if(!golfPlay.swing&&!golfPlay.charge&&!climbing&&!boardingJump&&player.y<=ground+.03&&pressed('Space')){
   boardingJump=beginBoardingJump(player,entities.values());
   jumpStart=player.y;
   vy=boardingJump?.lift??4.5;
  }
  if(!climbing){
   vy-=9.8*dt;
   const nextY=Math.max(ground,player.y+vy*dt);
   const landing=vy<=0&&boardingJump?.boats.map(e=>jumpDeck(e,player)).find(deck=>deck&&!deck.blocked&&nextY<=deck.y);
   if(landing){
    standOnBoat(landing.e,landing.p);jumpStart=null;
    updateDrivingHud();
   }else{
    player.y=nextY;
    // There is no swimming mode. Recover missed jumps at the take-off point.
    if(boardingJump&&vy<=0&&(nextY===ground||nextY<=boardingJump.water)){
     if(blocked(player.x,player.z))Object.assign(player,boardingJump.start);
     boardingJump=null;jumpStart=null;
     vy=0;
    }else if(nextY===ground){vy=0;jumpStart=null;jumpRecoil=null;}
    Object.assign(eye,{x:player.x,y:player.y+1.65,z:player.z});
   }
  }
 }else{
  eye.x+=dx;eye.z+=dz;
  const dy=(Number(pressed('Space'))-Number(pressed('KeyQ')||keys.has('KeyC')))*spd;
  // A stationary editor view may be below the flight clearance.
  if(mode!=='editor'||dx||dy||dz){
   const ground=landscape?.field(eye.x,eye.z);
   const floor=ground?Math.max(ground.height,ground.water):height(eye.x,eye.z);
   eye.y=Math.max(floor+1,eye.y+dy);
  }
  if(mode==='editor'){
   if((editKind()==='features'||editKind()==='patches')&&selectedFeaturePoint){
    let p=currentFeaturePoint(),next=p&&transformFromKeys({...p,yaw:0},keys,dt,yaw);
    if(next&&(next.x!==p.x||next.z!==p.z)&&moveFeaturePoint(next.x,next.z)&&now-transformSaveTime>500){flushTransform();transformSaveTime=now;}
   }else if(editKind()==='roads'){
    let p=roadData.points[selectedRoadPoint],next=p&&transformFromKeys({...p,yaw:0},keys,dt,yaw);
    if(next&&(next.x!==p.x||next.z!==p.z))moveSelectedRoadPoint(next.x,next.z);
   }else{
    let e=entities.get(selected),record=selectedDefaultTree?defaultTreeObject(selectedDefaultTree):e?.r,next=record&&transformFromKeys(record,keys,dt,yaw);
    if(next){
     if(valid([next])){
      if(selectedDefaultTree)e=promoteDefaultTree(next);else moveEntity(e,next);
      if(e&&now-transformSaveTime>500){flushTransform();transformSaveTime=now;}
     }else $('message').textContent='Object position is outside the supported range.';
    }
   }
  }
 }
 if(benchmark){
  if(mode==='fly')flyBenchmark(now);
  else{benchmark=null;$('benchmark').disabled=false;$('benchmark-status').textContent='Town flight benchmark cancelled.';}
 }
 rebase();
 if(showTimings)costs.motion+=performance.now()-start;
 const deferModels=mode!=='editor';
 buildingBatches.setActive(mode==='fly'||!!driving?.entity.aircraft);
 modelQueue.begin();
 stream(false,dt,deferModels);
 const featuresStart=showTimings?performance.now():0;
 streamFeatures(mode==='walk'?player:eye,deferModels);
 streamProxies(mode==='walk'?player:eye);
 vegetationStream.update(mode==='walk'?player:eye);
 const motionStart=showTimings?performance.now():0;
 if(showTimings)costs.objects+=motionStart-featuresStart;
 updateBoatBobbing(now/1000);updatePersons(dt);updateTraffic(dt,mode==='walk'?player:eye,deferModels);
 modelQueue.finish();
 updateBalls(dt,player.x-startX,player.z-startZ);
 const car=driving?.entity.driver.steering?driving.entity:null;
 const anchor=mode==='walk'||mode==='editor'?updatePlayerBody(dt):eye;
 const chasing=mode==='walk'&&playerView.thirdPerson;
 const view=car?carCamera(dt,car):chasing?chaseCamera(dt,anchor):mode==='walk'?anchor:eye;
 if(showTimings)costs.motion+=performance.now()-motionStart;
 at(camera,view.x,view.y,view.z);
 if(golfPlay.swing)golfCamera(camera,golfPlay.swing,origin);
 else if(car&&playerView.thirdPerson)camera.rotation.set(Math.atan2(eye.y-view.y,driving.bounds.d/2+3.3),yaw,0,'YXZ');
 else if(driving&&!driving.entity.aircraft)camera.quaternion.copy(driving.entity.group.quaternion).multiply(driverLook.setFromEuler(driverEuler.set(pitch,wrappedAngle(yaw-driving.entity.r.yaw),0)));
 else camera.rotation.set(pitch,yaw,mode==='editor'?editorRoll:0,'YXZ');
 camera.updateMatrixWorld();
 showGolfBall();
 if(showInternalData.checked)updateJourneyOverlay(now);
 updateInspector(now);
 if(mode==='editor'&&editKind()==='terrain'){camera.updateMatrixWorld();terrainEditor.update(dt);}
 if(placing)updatePlacementPreview();
 playerView.group.visible=chasing&&!golfPlay.swing?playerView.visibleToChase:!!car||mode==='walk'||
  mode==='editor'&&Math.hypot(eye.x-player.x,eye.y-player.y-1.65,eye.z-player.z)>.55;
 if(selectionBox&&entities.has(selected)){
  selectionBox.visible=entities.get(selected).group.visible;
  if(selectionBox.visible)selectionBox.update();
 }
 updateDefaultTreeSelection();
 const sceneStart=showTimings?performance.now():0;
 let occupied=[...entities.values()].find(e=>{
  if(e.sheltered)return e.sheltered(e.r,eye,e.y);
  if(e.r.kind==='iso-container'){
   if(!e.r.doorsOpen)return false;
   const p=e.group.worldToLocal(new T.Vector3(eye.x-origin.x,eye.y-origin.y,eye.z-origin.z));
   return Math.abs(p.x)<e.w/2&&Math.abs(p.z)<e.d/2&&p.y>0&&p.y<e.shelterHeight;
  }
  if(!e.foundation||!onFoundation(eye.x,eye.z,e.r,e.w,e.d)||eye.y<e.y||eye.y>=e.y+(e.shelterHeight??3))return false;
  if(!e.plan?.floorBounds)return true;
  const bounds=e.plan.floorBounds[Math.floor((eye.y-e.y)/e.plan.rise)];
  const dx=eye.x-e.r.x,dz=eye.z-e.r.z,c=Math.cos(e.r.yaw),s=Math.sin(e.r.yaw),x=c*dx-s*dz,z=s*dx+c*dz;
  return bounds&&x>=bounds.x1&&x<=bounds.x2&&z>=bounds.z1&&z<=bounds.z2;
 });
 const weather=environment.update(dt,eye,origin,mode==='walk'&&!!occupied);
 vegetationView.update(eye,origin,weather,now/1000,now);
 turbineView.update(dt,weather,eye,origin,objectCells.turbines,entities);
 for(const e of entities.values()){
  if(e.group.userData.updatePropDetail){
   const distance=e.r.id===selected?0:Math.hypot(e.r.x-eye.x,e.r.z-eye.z,e.y-eye.y);
   e.group.userData.updatePropDetail(distance);
  }
  if(e.r.kind!=='tree')continue;
  const point={x:e.r.x,y:e.y,z:e.r.z};
  e.group.userData.updateTreeWind(weather,now/1000,effectWeight(eye,point,TREE_EFFECT_RADIUS),e.r.yaw);
 }
 updateDoorAction();
 updateSeatAction();
 moveWater(dt,weather,eye,driving?.entity.boat?driving.state:null);
 updateSky(elapsed,weather);streetlights.update(weather.time,eye,entities.values());interiorLighting.update(entities.values(),eye,origin,weather,dt);
 tyreSpray(now*.001,camera.position,trafficEntities.values(),driving);
 updateVehicleLights(weather.time,camera.position,trafficEntities.values(),driving?.entity.group,weather.rain);
 buildingBatches.update(origin);
 const renderStart=showTimings?performance.now():0;
 if(showTimings)costs.scene+=renderStart-sceneStart;
 worldView.render();
 if(benchmark){lastBenchmarkDrawCalls=renderer.info.render.drawCalls;lastBenchmarkTriangles=renderer.info.render.triangles;}
 if(showTimings)costs.render+=performance.now()-renderStart;
 // After submitting the frame, so queued work does not delay it.
 const queuedStart=showTimings?performance.now():0;
 scheduler.run(elapsed*1000);
 if(showTimings)costs.queued+=performance.now()-queuedStart;
 minimap.hidden=!$('loading').hidden;
 windIndicator.hidden=minimap.hidden;
 if(!minimap.hidden&&now-lastMinimap>=250){
  const centre=mode==='walk'?player:eye;
  const trees=vegetationView.treesNear(centre,minimapRange);
  drawMinimap(minimapContext,{player:centre,yaw,roads:roadData.roads,buildings:buildingAreas.query(centre,minimapRange).values(),features:featureCells.query(centre,minimapRange).values(),records:objectCells.query(centre,minimapRange+5).values(),trees,vehicles:traffic.vehicles,landscape,airfield,quays,range:minimapRange});
  updateWindIndicator(windIndicator,windArrow,windSpeed,weather);
  lastMinimap=now;
 }
 if(now-lastPositionSave>=1000&&!document.hidden){
  flushDriving();savePlayerPosition();updateDrivingHud();
  lastPositionSave=now;
 }
 if(lod.update(now,!document.hidden&&$('loading').hidden,!!tileStream.pending)){
  worldView.setResolution(lod.resolutionScale);
 }
 frames++;if(now-lastStats>500){updateMap?.(eye,yaw);$('stats').textContent=`${Math.round(frames*1000/(now-lastStats))} FPS  ·  ${tiles.size} tiles  ·  Terrain ${lod.detail.toFixed(2)}\nX ${eye.x.toFixed(2)}  Y ${eye.y.toFixed(2)}  Z ${eye.z.toFixed(2)}\n${records.length} objects loaded  ·  ${worldView.stats()}`+timings();let hours=Math.floor(weather.time),minutes=Math.floor((weather.time-hours)*60);$('environment-status').textContent=`${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')} · ${weather.weather} · wind ${Math.round(weather.windDegrees)}° / ${Math.hypot(weather.windX,weather.windZ).toFixed(1)} m/s`;$('time').value=weather.time;frames=0;lastStats=now;}requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
