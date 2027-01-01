# SimMetro

**Running Live at:** [www.factory74.com/world](https://www.factory74.com/world/)

SimMetro is a browser-based 3D world and exploration project, including Alderney and a starter town. Walk, drive or fly through procedurally rendered landscapes with roads, buildings, vehicles, traffic and changing weather; Alderney also has boats.

[Compare four Alderney views before and after the graphics update](progress/graphics/index.html). Open the HTML file locally with the PNGs alongside it.

In the object editor, use **Another seed** to vary the selected design. Choosing a colour locks it across seed changes. **Default colours** releases the colour locks. For planters, set **Trough style** and **Planting** independently or leave either on **From seed**.

Browse the rendered [planter combinations](progress/graphics/planters.png), [street and garden objects](progress/graphics/props.png) and [interior and yard objects](progress/graphics/indoors.png).

Under **Edit > Features**, choose a short or tall hedge, low wall (0.9 m) or high wall (2 m). Select a finish and seed, then use **Draw feature**. Choose straight or curved segments before placing each endpoint. Select an existing boundary to change its colours or finish. [Preview the hedge and wall finishes](progress/graphics/boundaries.png).

For a **Flower bed**, choose daisies, lavender, tulips or mixed planting and select stone, timber, brick or no edging. Draw at least three corners, then finish the bed. Lock foliage and flower colours to keep them while trying other seeds. [Preview all 16 flowerbed combinations](progress/graphics/flowerbeds.png).

Choose **Graphics** and **Season** before entering either world. The browser remembers both choices. Automatic uses Low on coarse-pointer devices and High elsewhere. Reload to change the preset. Seasonal colour affects foliage and ground cover.

| Preset | Shadow map | Shadow width | Pixel ratio cap | WebGPU effects |
| --- | ---: | ---: | ---: | --- |
| Low | 1024 | 72 m | 1 | Basic lighting and wet surfaces |
| Medium | 1536 | 92 m | 1.25 | Adds grass movement, cloud shading and tyre spray |
| High | 2048 | 112 m | 1.5 | Adds ambient occlusion, bloom, crown detail and exterior weathering |
| Ultra | 4096 | 160 m | 2 | Adds light shafts and higher resolution ambient occlusion |

Adaptive resolution still applies. WebGL skips the screen-space effects. Water and polished surfaces use an approximation of reflected sky and sun. The seasons are colour treatments. Rain wets surfaces progressively and they dry after the rain stops.

Use **Coastal footpath**, **Victoria Street**, **Industrial estate** and **Harbour 12 mooring** in the Alderney destination menu to revisit the comparison cameras. Set clear weather and 15:30. Add `?perf` to the local URL for timing information. The captures are development snapshots taken during streaming, so moving objects and detail levels can differ.

![Walking among placed people on an Alderney footpath](progress/2026-12-28.png)

![Animated view of traffic in Starter town](progress/2026-12-21.gif)

[Watch the Starter town video](progress/2026-12-21.webm)

The hosted version is view-only. To edit the world, run SimMetro locally; the local editor can change terrain, roads, buildings, vehicles, airfields and harbours, and saves changes to the project world file.

Choose **Alderney** or **Starter town** on the loading screen. Starter town is a separate, view-only prototype with a small road grid, buildings, parking and resident traffic; it cannot edit or overwrite the Alderney world. Reload the page to choose another world.

Weather, automatic day/night and the selected time are saved in this browser and restored after reloading. These settings are shared between the two worlds, not saved in the world file.

Visit **Golf course - first tee** on Alderney at X 1049, Z ?300. The first fairway runs east-northeast to a putting green at X 1174, Z ?335. In **TerrainPatch ? Surface patches**, draw a golf fairway, putting green, tee box or sand bunker. Each uses the existing terrain shape. Golf balls roll furthest on a green, slow down on fairways and tee boxes, and stop quickly in rough and sand. Unmarked ground plays as rough.

In **Golf course** in the object picker, choose a tee marker, golf ball, flagstick, cup, combined flag and hole, bag of clubs, ball washer or bunker rake. The first tee has a ball between the two red markers. Face the target near a resting ball. Hold **P** to power a putt or **Shift + P** for a lofted shot, then release **P** to swing. The on-screen buttons work the same way. Full power takes 1.8 seconds. Lofted shots drift slightly with the wind shown on the minimap. The meter estimates carry using the current wind and shows measured carry on first landing. Wind leaves putts and ground roll unchanged. Putts show an estimate for level ground. Press **Esc** to cancel a charge. Use **G** to pick up or place a ball, including retrieving it from a cup. A short swing view shows contact. Follow the yellow arrow and distance label to the ball. The cyan trail records its flight, bounces and roll. Press **U** or select **Reset last shot** to return the ball to its position before the most recent stroke, even during flight.

Place a **Football** under **Gardens** in the object editor. Walk into it for a soft kick or run into it with **Shift** for a harder shot. Press **G** nearby to pick it up, aim with the mouse and press **G** again to throw. The ball rolls down steep slopes and settles on flatter ground. Returning to the editor restores its placed position.

Press **1** for first person or **3** for third person on foot or while driving a road vehicle or forklift. On foot, **W A S D** walks, **Shift** runs, **Space** jumps and the mouse turns the view. The third-person walking camera moves closer when a wall or object is behind you. Press **E** near an interactive door to reach out and open or close it.

Your position and view are saved in this browser per world and server address, including after world edits. Flying, driving and editor viewpoints resume in flight mode; leaving the editor also keeps its current view in flight mode. If a saved walking position is obstructed, the view is restored in flight mode instead of returning to the start. If a location is unsuitable for landing, flight mode remains active. The HUD reports browser-storage failures.

In the local editor, choose **Vehicles → Forklift truck** to place a drivable forklift outdoors or on an industrial building floor. It uses rear-wheel steering and a lower speed than road cars; walk up and press **F** to drive. Its forks are fixed and do not yet lift loads. Forklifts are not spawned as ambient traffic.

Choose **Vehicles → Light truck** to place a drivable pickup truck based on the supplied model. Set its colour independently; select an existing truck and use **Apply changes** to repaint it. The same pickup also appears in ambient traffic. To regenerate its shared meshes, run `node scripts/prepare-truck.js <path-to-truck.glb>`.

The supplied textured van replaces the previous van model, both when placed and in ambient traffic. Choose its colour when placing it, or select an existing van and use **Apply changes** to repaint it. Vans without a selected colour, including traffic, use a seed-selected colour. To regenerate its geometry and textures, run `node scripts/prepare-van.js <path-to-van.glb>`.

The supplied open-top Jeep replaces the 4×4, including that variant in ambient traffic. To regenerate its meshes, run `node scripts/prepare-jeep.js <path-to-jeep.glb>`.

The sports car is an open-top, two-seat roadster. Its seed varies the paint colour, and it can be driven in either camera view.

The saloon uses the supplied saloon GLB, baked into shared meshes with independently animated wheels and steering. To regenerate it from that source, run `node scripts/prepare-saloon.js <path-to-saloon.glb>`.

For **Commercial and industrial → Open skip**, even **Seed** values leave it empty and odd values fill it with junk. **Skip colour seed** independently cycles the paint colours. Use **Apply changes** to update an existing skip.

Under **Gardens**, choose **Gazebo** for a solid roof or **Pergola** for open rafters. Change **Seed** to vary the size and finish. Gazebos come in square, octagonal and hexagonal designs. Odd pergola seeds add flowering vines. The posts fit the ground individually, leaving the lawn clear for furniture.

Under **Gardens**, choose **Tree (varied)** or a named tree. Change **Species** and **Seed** to preview it before placement. **From seed** chooses from ten species. Landscape trees share a world tree seed for species and shape. Cleared tree locations and trees edited individually retain their saved identities.

Choose **Interiors > Rug** to place a rug. Edit **Seed** or click **New pattern** to preview different borders, checks, stripes and woven patterns. Each design uses two close shades of one muted colour. Select an existing living-room rug to edit it, then click **Apply changes**. Copying a rug keeps its seed.

Under **Interiors**, choose **Sofa** to generate a one-, two- or three-seat design. Set the **Colour seed** and **Style seed** independently; both settings are saved with the sofa and can be changed with **Apply changes**.

In walking mode, face a nearby door and press **E** or use the on-screen button. Press again to reverse the movement. Wait for the opening to clear before walking or driving through. House and room doors swing, glazed entrances slide, and loading shutters roll up. Open each industrial shutter on foot before driving a forklift through it. Workshop bays start open. Local saves remember the chosen door positions.

Near an accessible land-based bench, picnic table bench, chair or sofa, press **R** or use the on-screen button to sit; press it again to stand. Boat seating and automatic NPC seating are not yet supported.

While walking, move towards a solid prop or vehicle and press **Space** to jump. Low obstacles can be stepped onto or jumped over; reachable higher edges are grabbed and climbed automatically. Edges more than 1.8 m above the take-off point cannot be climbed, and a clear, supported landing is required. Boat boarding uses its existing jump controls.

In **Gardens ? Garden shed**, choose a size in feet or enter a custom width (1.5?6 m) and length (1.2?10 m). Select light, mid or dark wood or grey metal. Seed varies the window side and roof. To keep one roof style, choose **Apex**, **Pent** or **Offset apex** under **Layout**. Press **E** near the double doors or tap the on-screen button to open or close them. Step outside before closing. New sheds start closed unless you tick **Doors open**. Furniture and stored items can be placed on the floor. Select a shed and use **Apply changes** to update it.

In **Greenhouses**, start with **Garden size** (3 ? 5 ? 2.8 m) or **Commercial size** (12 ? 30 ? 5 m). Adjust width (2?48 m), length (2?96 m) and ridge height (2.3?12 m). Choose full glass, glass on brick, polytunnel or multi-span glass, or leave **Layout** on **From seed**. The floor plan shows the growing benches and aisles. Select a pot to edit it individually, or select a bench to move its remaining pots with it.

Under **Interiors**, choose a floor, table or windowsill houseplant. Aim at the top of a table or sill to place a small plant there. **Seed** varies the foliage. **Pot seed** cycles through square, hexagonal and octagonal pots, switching profile every three seeds. Try 0?11 for all twelve combinations. **Pot colour** changes only the ceramic. Use **Apply changes** to update a selected plant.

In the local object editor, click existing furniture, equipment or ceiling lights inside a house or commercial building to select, move, rotate or delete them. The item becomes an independent object when selected; untouched furnishings retain their original layout. Use **Interiors** in the object picker to add furniture and equipment, or **Copy interior item** to place another copy of a selected item. For placed bookshelf, shop shelving, chiller and warehouse rack objects, changing the seed changes their contents and arrangement. Objects placed on building floors follow the building when it moves; their height above the floor is editable. Moved ceiling fixtures carry their light sources. Edited generated interiors lock the building's seed, layout and dimensions; **Restore original interior items** unlocks them, retaining edited copies separately.

To put stackable cargo inside an ISO container, open its doors and aim through the doorway at the floor when placing or dragging the object. Aim at the roof to stack on top instead. Cargo follows the container when it moves, and stays inside when its doors close.

Water uses wind-driven ripples and two independently moving layers of multi-scale surface noise to break up highlights, with patchy shoreline foam. The overlapping ripples evolve rather than sliding as a frozen texture, and retain a gentle drift in calm weather. The surface remains level for shoreline and boat placement.

Parking bay markings remain above other surface patches, regardless of the order in which the patches are drawn.

Residential and distributor roads have approximate 1.5 m pavements on both sides by default. Mapped sidewalk tags can specify either side or no pavement; other road types only have pavements when mapped. Pavements and kerbs are painted onto the terrain rather than raised geometry, and intersecting roads remain open.

The Brands Hatch Indy-inspired circuit near x=1082, z=-1303 has a pit lane, start/finish line and painted red-and-white corner kerbs. Use the **Brands Hatch Indy** viewpoint to visit it. Circuit and pit-lane roads do not spawn ordinary traffic.

Yellow-bordered, diagonally hatched surfaces are the built-in **TerrainPatch → Surface patches → Loading zone (yellow hatch)** patch, also used by the Loading bay object group.

## Run locally

Requirements: Node.js 22 or later and an internet connection for the initial Three.js download.

From the project directory, start the local server:

```powershell
npm.cmd start
```

On macOS or Linux, use `npm start`. Open <http://127.0.0.1:8001/> in your browser. No dependency installation is needed.

The local server enables editing and saves the world manifest to `alderney-world.json` and object data to `alderney-world-chunks/`. Wait for the saved status before closing the page. Back up or publish the manifest and its chunk folder together. **Export Alderney world** creates a single-file JSON backup.

Vehicle positions continue to autosave while driving; their recovery draft reuses the unchanged world data between saves, and uploads run in a worker to avoid interrupting rendering.

Object chunk saves round positions, polygon vertices and curve controls to the nearest millimetre and yaw to 0.001 radians. The editor keeps full precision while you work. Road coordinates and furniture geometry retain their original precision.

The hosted app fetches nearby object chunks as you move. If you edit object data directly in a full-world JSON export, rebuild the canonical chunk files with `npm run build:world-chunks` before publishing.

## Rendering

Publish `index.html` and `src/vendor/three-0.188.0/` together. Both worlds load Three.js and its add-ons from the same origin as the game so startup works when browsers block third-party scripts.

Both worlds use the Three.js r188 WebGPU renderer with a WebGL fallback. Open the game over HTTPS or localhost. The HUD reports the backend and triangle count. Desktop WebGPU warms the colour and shadow passes for nearby objects in every direction during loading. Play and local editing share the renderer's in-memory pipeline cache. New material combinations can still require compilation. Reloading starts a fresh renderer.

Vehicles and buildings use a single source model per variant. Scattered landscape trees are independent of terrain tiles: a worker generates them in 64 m cells, nearest first, out to 900 m. Each tree picks its own level by distance: the full model with wind sway to 180 m, a simplified model to 400 m, then a plain crown. Without workers, cells are generated on the main thread within the frame budget. The terrain quadtree controls ground resolution. Object chunks and nearby interiors stream independently. Windows become transparent as the interior appears and write depth as opaque surfaces once it disappears.

During free flight and aircraft operation, nearby models are built nearest and ahead first, within a per-frame time budget that shrinks when frames run long. The work budget and adaptive detail follow the measured display refresh rate, though an individual model build can exceed its slice. Completed vegetation cells are also prepared within that budget. Compatible opaque building details and foundations are batched by area during flight; animated doors and object picking retain their original behaviour. These batches are prepared incrementally and released when returning to ground or editor mode. Flying out of range cancels pending work. Until a model is ready, buildings, trees, containers, tanks and towers show as instanced low-detail massing. Their chunks are prefetched out to 900 m, nearest first. Proxies cast no shadows and are not shown while the full world is loaded for editing. Vegetation, proxy and turbine instance buffers use explicit update ranges rather than WebGPU's unconditional dynamic-buffer uploads. Terrain streaming builds at most one tile per frame outside forced refreshes. Startup prepares representative shaders for the loaded world, including harbour surfaces and vessels.

**Environment → Faster flight** is on by default. In streamed worlds it keeps distant buildings as simplified opaque massing and hides small garden and street objects beyond the nearby detailed area; nearby buildings and interiors load normally. Turn it off to retain the previous flight detail. Walking, road driving and the editor retain their normal detail.

When object chunks change, affected grass tiles refresh one at a time within the same budget; grass around newly loaded or removed objects can briefly be out of date. Editor changes still update grass immediately.

Open [the local performance display](http://127.0.0.1:8001/?perf) for mounted models, draw calls, the longest frame in the reporting interval, queued models, CPU timings (including scene updates and scheduled work), and GPU time when supported. Its **Town flight benchmark** flies a fixed route west over St Anne and Victoria Street. The HUD reports FPS, p95 and p99 frame times, and frames over the 10 ms budget for 100 FPS. Load and arrival times, waypoint model and rendering counts, and the full results are also available as `window.simmetroBenchmark` in the browser console. Keep the tab visible and use the same graphics, weather, time of day and display settings when comparing runs; browser and display refresh limits can cap the reported FPS.

## People

A placed person is assembled from swappable head, torso, legs and shoes parts in [src/assets/people](src/assets/people), skinned to one walking skeleton. Choose height, gender and skin colour, plus a seed for each part; blank appearance fields follow the object's seed. The choice of styles and colours is plain data in [src/world/person-appearance.js](src/world/person-appearance.js), so adding a hairstyle or garment means adding its name there and its shape in the matching part file. A walking person either paces a short straight line or, given a footpath or road ID, walks its whole length and back, keeping left and starting at the point nearest where they were placed. Each person is one draw call with three levels of detail. Changing the style lists changes which look a saved seed produces.

## Generate town data

Run `npm run generate:town` to create `alderney-town.json` from the saved Alderney world. The generator assigns fictional residents to houses and available workplaces, and gives households and businesses initial inventories. Residents without an assigned workplace are recorded as unassigned, not presumed unemployed. It reads all referenced object chunks and does not change the world. The export is separate from the game: traffic generates the same seeded residents from the current buildings, rather than loading this file. The export's clock is an initial saved value, not a running clock.

Ambient cars represent residents travelling between their homes and reachable workplaces or shops. Light trucks and vans also circulate on the roads, but do not use the car-sized parking bays. Nearby vehicles have drivers at the wheel, including when stopped in traffic; parked cars are empty. Cars reserve a destination bay before setting off and wait if it is full. Buildings without linked bays retain off-screen parking at a nearby road. The existing Alderney staff parking near x=-576, z=-983 also has cars that leave and return, with visitors using available bays. Journey and parking state lasts only for the current session. People can be placed as animated walkers and assigned a road or footpath, but they are not yet generated as an autonomous pedestrian population; daily schedules, inventories and trade are not simulated.

Petrol stations and EV chargers automatically attract car journeys. Face the open forecourt towards a connected road. Cars reserve a space between the pump islands or in a marked charging bay, stop briefly and return home. These sites need no separate parking patch.

To name an object, select it in the local editor, enter an optional **Name**, and apply changes. To add functional parking, choose **TerrainPatch → Surface patches → Parking bays**, draw and finish a polygon, then select its **Parking for** house or business. The list shows the 20 closest buildings to the patch, including their names when set; existing links outside that list remain intact. Unassigned patches are markings only. Bays are 2.5 × 5 m; the layout uses the first edge or its perpendicular, whichever fits more spaces, and requires room for a full bay. Place them near a connected driving road with enough clear space for cars to manoeuvre. A bay must have a reachable road anchor within 80 m and a route back; painted markings do not create a road or guarantee an obstacle-free driveway. Placed passenger cars overlapping a bay occupy it. Traffic restarts with the edited parking when leaving the editor.

At junctions, road class and alignment determine the major road. Broken give-way lines mark only incoming minor roads, whose cars stay behind the line until their crossing path and exit are clear. Gaps are judged using approaching traffic's speed and distance, including travel through nearby junctions, not ownership of an entire road section. Waiting longer does not grant priority.

Cars wait outside a junction when their exit is congested, including on an unmarked through road, and allow vehicles already committed to a conflicting manoeuvre to clear. A stopped priority car with a blocked exit does not hold up a clear minor-road manoeuvre or get forecast through the queue. Opposing cars already committed at neighbouring junctions or on adjacent short links can clear one at a time when the first car's path and exit are unobstructed; the other remains stopped until it can safely proceed. On a short link with no room between junction clearances, new entrants wait for a stopped opposing occupant to clear rather than recreating the blockage; an occupant can leave when the opposing entrant is waiting for it. Road shape points, including those near parking, do not become junctions unless roads actually connect or the road type changes. At acute junctions a blocked car can stop farther back to leave a narrow-road occupant's route clear. A straight junction continuation does not impose a corner-speed limit. Cars follow vehicles ahead across road and junction boundaries; turns whose actual paths cross oncoming through traffic yield to that traffic, even when the turn shares a road ID, but following a bend in the designated major road does not itself create a give-way rule. A stationary car that physically blocks a priority turn may clear first when its own path is safe. Narrow-road entries remain collision-protected without treating two opposing intentions as mutual blockers. Cars keep tighter queues and avoid immediate U-turns except at dead ends.

Use **Inspect object** at the bottom right, then click a visible car, object, tree, feature, road, structure, airfield surface or terrain. The details dialog shows available data; a car's live state includes its speed, track, priority, stopping reason, blocker and junction reservation. Click another object to inspect it, or turn off inspect mode to resume normal controls.

Enable **Environment → Show Internal Data** for traffic overlays. Red shows the selected car's travelled route, green the remaining route, blue arrows the nearby directional tracks, and orange the approximate vehicle bodies. The selection changes every second, preferring cars in view; use **Hold car** to keep the current selection, or inspect a car to follow it. These diagnostics show the simulation's decisions, not a guarantee of collision-free traffic.

To select a world, output and seed, run `npm run generate:town -- world.json town.json 42`. The same seed and buildings give the same result. Existing output files are never overwritten; choose a new output when regenerating after editing buildings.

## Tests

Run the JavaScript test suite with:

```sh
npm test
```

The PHP validation and storage test is optional and requires PHP with PDO SQLite:

```sh
php tests/building-validation.php
```

## Guides

- [Controls, world features and data sources](docs/landscapes.md)
- [Backup and restore procedures](docs/operations.md)

The road network includes data from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See [LICENSE](LICENSE) for the project license.
