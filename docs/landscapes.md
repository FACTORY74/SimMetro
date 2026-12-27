# Alderney

Open the application root to enter Alderney. All application editing tools remain available locally: roads, objects, features, airfields, quays and OSM house generation. The hosted site is view-only, with walking, flying and driving. Existing Alderney content and walking-position storage are preserved.

| Local preview | What to try |
| --- | --- |
| [Alderney](http://127.0.0.1:8001/) | Start at Braye beach and walk downhill to the wet sand. Visit the south cliffs and fly out over the sea, then turn towards land. Compare the mill pond and stream to Longis Pond. |

Choose a viewpoint and press **Visit**. Open **Landscape map** to see your heading and click dry ground to move there. North is up. The map links to your approximate coordinates in OpenStreetMap. Press **Esc** to get out of a car or release the mouse. **F** enters a nearby parked vehicle; otherwise it switches between walking and flying. **Space** climbs, **Q** or **C** descends and **Shift** speeds up flight. Landing over deep water or steep terrain returns you to your previous walking point.

## Editing and traffic

On the local Node server, use **Enter editor [E]**. Right-drag to look around. Use WASD to fly, Space to climb and Q or C to descend. Press E again to return to your walking position. For flight without the editing overlay, use **Fly**.

- Use **Edit** to switch between **Objects**, **Features**, **TerrainPatch**, **TerrainBlock**, **Terrain** and **Marine**. In Objects, choose any asset and place it at the camera aim. Buildings and access steps follow the current landscape terrain.
- **Marine** draws editable quay polygons representing solid concrete, not water basins. Choose **Draw quay**, click 3-64 corners and **Finish quay**, then set each edge's effect and **Apply quay settings and edge**. **Blend land to apron level** connects terrain to the apron over 8 m. **Waterside wall + dredge outward** generates a vertical wall and dredges the water-facing side, without wrapping behind the edge's ends. **No outside effect** leaves outside terrain unchanged: no smoothing, wall or dredging. New edges default to no effect. Yellow = blend, cyan = dredge, grey = no effect, orange = selected edge. The edge list names each treatment; **Clear all edge effects** retains the apron while restoring outside terrain. Older waterfront/landward saves retain their meaning. Apron elevation is 0.2-100 m above sea, dredged depth 0.5-30 m below sea and width 2-100 m. The seabed transitions over a further 8 m outside the dredged width and is never raised if already deeper. Select quays on the terrain or in the list; drag corners or enter X/Z and **Move quay corner**. Escape cancels a drawing or drag. Deleting restores underlying terrain edits rather than permanently sculpting the island. Up to 100 non-touching quay polygons are supported, clear of airfield surfaces and their existing safety buffer. Terrain triangles are split on the exact boundary at every detail level, rather than forming a bank; boats can approach the wall and walking uses the level apron. Quays have tiled concrete finishes and appear on both maps. Authored objects and roads are not cleared: relocate conflicts manually. Berths, mooring, accessories and a surveyed Braye Harbour layout are outside this first implementation.
- **Land use** in Terrain blends ESA WorldCover 2021 classes over natural grass. The underlying beach, cliff and water surfaces retain their own materials. Brush overrides apply to any unprotected terrain. Use **Restore reference** to erase them. The optional `landUseEdits` array stores [x, z, value] on the 2 m grid. The low three bits index the palette in `src/world/land-use.js`. Bit 8 selects `finishes` when set and `covers` otherwise. Bits 3 through 7 give coverage from 1 to 31. Use `alderney.landUse.materialAt(x,z)` for the exact material including specialty finishes. It returns undefined for unclassified terrain. For logic, `alderney.landUse.at(x,z)` returns the WorldCover code at the nearest paint sample with at least half coverage, otherwise the reference code (0 outside the raster). Use `referenceAt(x,z)` for the original classification. Rendering blends neighbouring samples.
- **Terrain** opens the sculpting toolbar. Drag with the left mouse button to raise or lower the ground, or use Level to extend the elevation under the first click. Use **Smooth** to soften uneven ground while preserving the overall slope. Hold to increase the effect. Adjust the brush radius with the slider. The cyan ring follows the ground and turns amber over protected quay aprons. Escape cancels an unfinished stroke or disables the brush. Re-enable it with **Enable terrain brush**. Undo and redo work on complete strokes. Local saves and exports store centimetre offsets on the 2 m terrain grid in the optional `terrainEdits` array of [x, z, offset] triples. Water levels remain fixed.
- **TerrainPatch** combines the road, airfield and surface-patch tools. Choose a category in the bottom picker, then an item to start drawing; Escape cancels. Sand, gravel and tarmac patches are polygons: click corners, then finish. Select a patch to change its material, drag corners or enter coordinates. They follow the ground, exclude grass and natural trees, and render above terrain but below roads and airfield surfaces. Patches share the feature polygon limits (3–128 corners, at most 200 m in either dimension) and stream and save with features. Existing authored objects are not removed.
- The **Airfield** TerrainPatch category draws editable runways by their two ends, taxiways as paths and aprons as polygons. Choose an item in the picker, or choose a type and **Draw airfield surface**; taxiways and aprons require **Finish surface**. Surfaces follow the terrain and no longer automatically grade it, including existing airfields; use **Terrain > Level** to prepare runways. Pavements use world-aligned aggregate and weathering, with runway and taxiway tyre wear and concrete slab joints. Higher-priority runway markings interrupt lower-priority runway and taxiway markings. Surfaces appear on the minimap and persist independently with each landscape. Existing authored objects and roads remain, so clear or relocate those manually. See [airfield controls and simulation limitations](../README.md#controls).
- Select **Objects** to place or move an object. Tile coordinates are floor(x / 64), floor(z / 64). The tile ID updates as the object moves.
- Placed objects and traffic blend between detail levels over 0.6 seconds. Selected and occupied objects, and objects with visible interiors, retain their full models. Procedural terrain trees use a separate tile-based detail system.
- Select **Features** to draw a fence, hedge, drive or flower bed directly on the terrain. The first point sets the home tile. Crossing a tile edge does not split the feature.

- In the **Roads** TerrainPatch tool, select a segment or drag a node. Use the arrow keys or X/Z fields to position the selected point. Dragging a node onto an existing node joins the roads.
- Pick Residential, Distributor, Unclassified, Service, Track, Pedestrian, Footway, Path or Steps to draw a new road; choose Straight or Bézier, then **Finish road**. Click existing nodes to connect roads; crossings require a shared node. Delete removes the selected segment. Steps are rendered as a path, not individual stair geometry.
- Imported and authored segments use the same road classes and default styles; residential roads default to 4.8 m. A mapped segment also uses its OSM width, surface and direction where supplied. Changing its type, or clearing **Use original OSM settings**, makes that segment two-way with the selected class defaults; the source access restriction still applies. Tick the box to restore its mapped settings. Curves, shared node edits and splits preserve the source way ID. These changes affect SimMetro only.
- The shared road compiler drives the terrain surface, editor, maps and traffic. Terrain tiles and the minimap request clipped sections from the road index. Each road tile owns its canvas texture and mesh, which unload with the terrain. The complete source network stays in memory for routing, editing and spatial queries. Near tiles show [asphalt and paint](road-preview.jpg). Centre dashes follow the distance along each way, continuing through side-road junctions. Edge lines leave openings on the joining side and tyre wear continues through the intersection. Markings are inferred from road type, width and direction. Editing updates affected tiles and restarts traffic. Roads, objects and features support coordinates from −4,096 to 4,096 m on each axis.
- Up to 96 resident cars travel between homes and reachable workplaces or shops, with smaller fleets on shorter networks. In Starter town each house has one bay and each business has four spaces. In the local editor, draw a parking-bay surface patch and link it to a house or business using **Parking for**; unassigned patches do not serve resident journeys. The selector lists the 20 buildings closest to the patch and includes optional object names set in the object editor. An existing link outside the list remains assigned until changed or cleared. Each generated bay is 2.5 × 5 m and needs a usable road anchor within 80 m and a reachable return route. A patch with no fitting or reachable bays cannot serve journeys; an unlinked building keeps its off-screen parking. Placed passenger cars overlapping a bay occupy it, and drivers reserve their destination before leaving and wait if it is full. The parking curve is geometric: road connectivity and vehicle clearance still need checking, and other solid objects are not routed around. Cars follow one-way tags and avoid private access, driveways, parking aisles, tracks, steps and walking paths by default. They follow a smoothed lane through intermediate shape points, slow for bends and steer along tangent-matched junction curves. Cars leave junctions clear when there is insufficient space beyond them, and may take an alternative route to the same destination when an exit is occupied. Cars wait if all exits are occupied. Journey and parking state is session-only and is absent from exports.
- One car's journey is shown on the roads: red traces its actual route from the origin and green follows its remaining route to the destination. The selection changes every second, preferring cars in view; the lines disappear until the next selection if that car parks.

### Walking mannequins

The **People / Walking mannequin** object provides a first articulated character rig. Height and gender/build vary its proportions without changing the bone names. The nested `person` settings store `height`, `gender`, `pose`, `walkDistance`, `walkSpeed` and optional `seatHeight`; omitted settings use the default 1.75 m neutral walker. World saves retain the route origin, not animated positions.

The route is a short, straight out-and-back demonstration. Stance feet keep world-space contact anchors while swing feet lift and advance; foot soles align with sampled terrain, roads, quays and supporting floors. Ankles sit at the heel, with the foot extending forwards; ground checks cover that same heel-to-toe footprint. Hip height adapts to keep both legs within reach, and two-bone IK bends the knees forwards and elbows behind the shoulder-to-hand line. Unsupported water, obstructions or excessive steps stop the next stride and report the problem in the selected character's status.

The renderer exposes a Three.js skeleton with named hips, spine, chest, neck, head, upper/lower arms, hands, upper/lower legs and feet. Rigid stick segments follow those bones; there is no skinned character mesh yet. Sitting is a grounded pose with configurable seat height, not automatic attachment to a bench or moving boat. Characters are non-colliding demonstration objects, not autonomous pedestrians. Animation restarts when an object is streamed back in.

### Tracing Braye Harbour

Quay aprons and walls use subtle, generic concrete textures without a slab grid.
Clipped terrain uses consistent one-sided boundary heights, so thin edge triangles cannot jump between apron level and seabed level.

Trace the U-shaped strip of solid apron around the marina, including its projecting arms. Follow the basin-facing waterline around the U, then return along the outer, landward boundary to close one concave polygon. Do not draw a filled polygon around the basin: that would replace its water with concrete. The entrance between the arms stays outside the polygon.

Set the basin-facing edges and exposed sides of the projecting arms to **Waterside wall + dredge outward**, and the road-facing edges to **Blend land to apron level**. Use **No outside effect** wherever surrounding terrain should remain untouched. Short segments approximate rounded pier ends. The generated waterfront wall follows those exact segments vertically from apron level down below the seabed; dredging acts only outward beside the marked edges. The landward boundary blends into the existing terrain instead of excavating it. An aerial image helps identify the shape, but measured map coordinates are needed to place it accurately in the world.

### Saving landscape edits

The local Node server stores `alderney-world.json` as a manifest and `alderney-world-chunks/` as versioned object data, preserving roads, objects, features, airfields and quays together, with revision and conflict checks. Local exploration streams nearby object chunks. Before editing, driving, or changing container doors, the app loads the complete world so saves cannot overwrite unseen objects; after saving and returning to walking, it resumes streaming. The local server still assembles the whole world when computing revisions. If no file exists it starts with the built-in OSM network and creates the files on the first edit. Export before switching machines or browser profiles. The village and Highlands endpoints and saves have been removed.

Use **Export Alderney world** for a backup and **Import world** to reload a matching map. **Reset world edits** clears authored objects and features and restores the map's original roads after confirmation. Keep an export before refreshing the underlying OSM extract: the file remains tied to its OSM snapshot. Older road-only Alderney exports still load.

Shared hosting is view-only: there is no owner sign-in or hosted editor, and old browser world drafts are ignored without being deleted. The app loads object records and features from nearby 64-metre chunks rather than fetching all object data at startup. The current manifest is still about 3 MB because terrain edits and road/map data remain global, so object chunking alone makes a modest startup-transfer reduction on today's map; chunking those larger spatial datasets is separate work. To publish local edits, upload `alderney-world.json` and the complete `alderney-world-chunks/` folder together beside the updated `index.php`. Driving on the hosted site does not save car positions across reloads. Alderney does not use database publishing. Always include the updated `src/`, `index.html` and stylesheet.

### Houses from OSM buildings

In the Alderney editor, choose **Generate houses from OSM**. This explicitly adds content to your current world, keeps existing edits and creates a pre-generation backup. Use **Download pre-generation backup** before reloading if you want to undo the operation. Generated content uses the normal world save/export flow. Running the generator again does not duplicate houses already present.

The bundled [building extract](../src/world/alderney-buildings.js) contains 905 closed building footprints from OpenStreetMap, imported on 16 December 2026. The generator checks for conflicts with roads, nearby buildings and authored features before placing a house.

Procedural house walls must fit inside the mapped footprint. Houses face the nearest mapped road where the shape permits. Known non-residential buildings, overlapping footprints, water, excessive foundation drops and footprints too narrow or irregular for an existing house layout are skipped. The result reports the counts. Unclassified `building=yes` outlines can use house proxies: neither their residential use nor the procedural appearance, height and interiors are claimed to match the real building. Small town-centre terraces may remain empty until smaller layouts are available.

The extract retains source way IDs and selected building tags, not contributor details or addresses. It currently supports complete, simple closed ways; point-only buildings, incomplete polygons and multipolygon relations are counted as unsupported, not approximated as solid buildings. The bundled snapshot is loaded locally, with no runtime request to OSM.

To refresh it, run `node scripts/import-alderney-buildings.js`. To import a cached OSM map or Overpass JSON response, append its filename. The default source is the [OSM map API bounding box](https://api.openstreetmap.org/api/0.6/map.json?bbox=-2.25,49.69,-2.14,49.742). Refreshing the extract does not replace existing authored content; export a backup before resetting or regenerating. Building data is [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licensed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

## How the terrain works

A single function returns the ground elevation and water level at a given X and Z in metres. In dry areas the water level lies below the ground. The renderer draws only triangles touching water. The difference in levels controls shallow water colour and wading depth. Sea level is zero. Ponds and lakes have horizontal surfaces, and stream sections can descend between control points. Ripples are animated. There is no fluid simulation, swimming, tide cycle or measured bathymetry.

The same field supplies the walking surface, terrain mesh, map and vegetation. Nearby terrain uses a 2 m grid. Gentle low shores become sand, exposed slopes become rock, and grass and trees only grow on suitable land. The controller stops at water deeper than 0.52 m or slopes above a 0.92 rise per metre. Coarser distant tiles can simplify small waterways and show seams during transitions.

### Trees

![Procedural oak, weeping willow, conifer and silver birch](tree-species.png)

Look for weeping willows around Longis Pond and beside the Bonne Terre stream. Oaks and silver birches mix with conifers on drier ground. This distribution is procedural. Each tree has a stable position, species, size and orientation across tile changes. Roots sit on the rendered terrain triangles, and distant tiles use simpler models.

To edit a default tree, enter the editor and choose **Objects**. Select and drag it, use arrow keys and [ / ], or edit X/Z, yaw, seed and Species with **Apply changes**. Selecting alone does not alter the world. On its first edit it becomes a normal saved object with its natural appearance; its original generated instance stays suppressed. Delete or **Delete selected** clears it. These changes survive reloading and tile/detail changes and are included in exports/imports; other worlds are unaffected. **Reset world edits** restores the original trees.

## Alderney data and assumptions

The [reference area](https://www.openstreetmap.org/#map=15/49.71584/-2.20493) uses a local approximation centred at 49.71410654134827, −2.1937513000557067. X increases east and Z south. One degree spans approximately 72,100 m east–west and 111,220 m north–south. The **Island origin** viewpoint is the supplied coordinate. The local projection is shared by the elevation grid, OSM ways and location links.

### Roads and paths

[View the full island road map](alderney-roads.png). Choose **Victoria Street** or **Braye harbour** and press **Visit**. The name or type under the viewpoint selector links to the current OSM way. The landscape map and minimap show the network as you explore.

The 16 December 2026 snapshot contains every way tagged `highway` within the island query, including unnamed ways, driveways and private routes. It preserves 4,130 distinct nodes and the order of each way's references. The 391 ways total about 84.7 km of mapped lines. A street may consist of several ways.

| OSM class | Ways | Length |
| --- | ---: | ---: |
| Unclassified | 61 | 23.47 km |
| Residential | 58 | 10.23 km |
| Service | 97 | 8.34 km |
| Track | 71 | 17.69 km |
| Footway | 35 | 9.81 km |
| Path | 67 | 15.18 km |
| Pedestrian and steps | 2 | 0.02 km |

The island loads the bundled extract without a network call to OSM. Terrain tiles draw each line over their own triangles, with shoulders on streets and wheel tracks on unpaved tracks. The width and any missing surface type are estimated by class. Low embankments support coastal routes where the elevation model loses the shoreline, and small freshwater crossings use a simple surface above the water. Individual steps, engineered bridge structures and route guidance are not modelled.

**Data credit** — [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The extracted road database in [alderney-osm.js](../src/world/alderney-osm.js) is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The original way IDs were cross-checked against the [Geofabrik Guernsey and Jersey extract](https://download.geofabrik.de/europe/guernsey-jersey.html) dated 15 December 2026.

To refresh the data, run `node scripts/import-alderney-roads.js` from the project directory. To reproduce an existing extract offline, append the path to a saved Overpass JSON response. The query is `[out:json][timeout:60];way["highway"](49.69,-2.25,49.742,-2.14);out body geom;`. The imported timestamp forms part of the island revision. Back up and move any previous island file aside before switching snapshots. After refreshing, check counts, reference points and the map against the new data.

### Relief and freshwater

The [Copernicus GLO-30 surface model](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) includes vegetation and structures. Its resolution supports the plateau, bays and southern cliffs. Coastline, materials and individual slopes are approximate. Zero pixels become a synthetic seabed 4 m below sea level. The generator adds small variations to the interpolated surface. Trees are procedural. Buildings can be authored or generated from OSM footprints; detailed landmark models remain absent.

The [Bonne Terre valley](https://www.alderneywildlife.org/nature-reserves/bonne-terre-valley) and [Longis reserve](https://www.alderneywildlife.org/nature-reserves/longis-reserve) informed the freshwater features. Survey locations from the [Alderney Wildlife Trust water rail report, table 1](https://www.alderneywildlife.org/sites/default/files/2020-09/water_rail_survey_report_30012020_0.pdf#page=7) guided their placement. Pond outlines, depths, water levels, the stream course and its connection to the sea are illustrative. The stream is widened to remain visible on the mesh.

### Elevation data credit

produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

To reproduce the elevation array, read the full-resolution band of [tile N49 W003](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N49_00_W003_00_DEM/Copernicus_DSM_COG_10_N49_00_W003_00_DEM.tif). Select zero-based columns 2728 through 3051 and rows 951 through 1102 inclusive. Multiply metres by ten and round to signed integers in row-major order. The 324 × 152 samples are bundled in `src/world/alderney-dem.js`. No terrain service is needed at runtime.

## Next development steps

1. **Improve publishing.** Streamline uploading the saved local Alderney file while keeping the hosted application view-only.
2. **Refine the coast.** Add editable shoreline and beach outlines, local rock outcrops, tidal exposure and a higher resolution mesh where the waterline crosses terrain. Verify the same locations at low and high water and across tile transitions.
3. **Author watercourses.** Let the editor draw paths in any direction and polygons for lakes. Give each river a downhill profile, width and depth. The prototype interpolates cross-sections along Z. Check connections at confluences, lakes, dams and the sea.
4. **Build on the island.** Grade the imported streets around St Anne, reserve crossings and exclude steep or flood-prone ground before placing buildings. Compare the harbour, airport and town against the map before expanding coverage.
