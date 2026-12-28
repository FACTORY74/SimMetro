# SimMetro

SimMetro is a browser-based 3D world and exploration project, including Alderney and a starter town. Walk, drive or fly through procedurally rendered landscapes with roads, buildings, vehicles, traffic and changing weather; Alderney also has boats.

![A view along a SimMetro street](progress/2026-12-21.png)

![Animated view of traffic in Starter town](progress/2026-12-21.gif)

[Watch the Starter town video](progress/2026-12-21.webm)

**Play online:** [www.factory74.com/world](https://www.factory74.com/world/)

The hosted version is view-only. To edit the world, run SimMetro locally; the local editor can change terrain, roads, buildings, vehicles, airfields and harbours, and saves changes to the project world file.

Choose **Alderney** or **Starter town** on the loading screen. Starter town is a separate, view-only prototype with a small road grid, buildings, parking and resident traffic; it cannot edit or overwrite the Alderney world. Reload the page to choose another world.

Weather, automatic day/night and the selected time are saved in this browser and restored after reloading. These settings are shared between the two worlds, not saved in the world file.

Your position and view are saved in this browser per world and server address, including after world edits. Flying, driving and editor viewpoints resume in flight mode; leaving the editor also keeps its current view in flight mode. If a saved walking position is obstructed, the view is restored in flight mode instead of returning to the start. If a location is unsuitable for landing, flight mode remains active. The HUD reports browser-storage failures.

In the local editor, choose **Vehicles → Forklift truck** to place a drivable forklift outdoors or on an industrial building floor. It uses rear-wheel steering and a lower speed than road cars; walk up and press **F** to drive. Its forks are fixed and do not yet lift loads. Forklifts are not spawned as ambient traffic.

Choose **Vehicles → Light truck** to place a drivable light truck. Set its colour independently; changing the seed cycles its box, van and flatbed rear bodies. Select an existing truck and use **Apply changes** to update it. Light trucks are not spawned as ambient traffic.

For **Commercial and industrial → Open skip**, even **Seed** values leave it empty and odd values fill it with junk. **Skip colour seed** independently cycles the paint colours. Use **Apply changes** to update an existing skip.

Under **Gardens**, choose **Gazebo** for a solid roof or **Pergola** for open rafters. Change **Seed** to vary the size and finish. Gazebos come in square, octagonal and hexagonal designs. Odd pergola seeds add flowering vines. The posts fit the ground individually, leaving the lawn clear for furniture.

In **Gardens ? Garden shed**, choose a size in feet or enter a custom width (1.5?6 m) and length (1.2?10 m). Select light, mid or dark wood or grey metal. Seed varies the window side and roof. To keep one roof style, choose **Apex**, **Pent** or **Offset apex** under **Layout**. Press **E** near the double doors or tap the on-screen button to open or close them. Step outside before closing. New sheds start closed unless you tick **Doors open**. Furniture and stored items can be placed on the floor. Select a shed and use **Apply changes** to update it.

In **Greenhouses**, start with **Garden size** (3 ? 5 ? 2.8 m) or **Commercial size** (12 ? 30 ? 5 m). Adjust width (2?48 m), length (2?96 m) and ridge height (2.3?12 m). Choose full glass, glass on brick, polytunnel or multi-span glass, or leave **Layout** on **From seed**. The floor plan shows the growing benches and aisles. Select a pot to edit it individually, or select a bench to move its remaining pots with it.

Under **Interiors**, choose a floor, table or windowsill houseplant. Aim at the top of a table or sill to place a small plant there. **Seed** varies the foliage. **Pot seed** cycles through square, hexagonal and octagonal pots, switching profile every three seeds. Try 0?11 for all twelve combinations. **Pot colour** changes only the ceramic. Use **Apply changes** to update a selected plant.

In the local object editor, click existing furniture, equipment or ceiling lights inside a house or commercial building to select, move, rotate or delete them. The item becomes an independent object when selected; untouched furnishings retain their original layout. Use **Interiors** in the object picker to add furniture and equipment, or **Copy interior item** to place another copy of a selected item. For placed bookshelf, shop shelving, chiller and warehouse rack objects, changing the seed changes their contents and arrangement. Objects placed on building floors follow the building when it moves; their height above the floor is editable. Moved ceiling fixtures carry their light sources. Edited generated interiors lock the building's seed, layout and dimensions; **Restore original interior items** unlocks them, retaining edited copies separately.

Water uses wind-driven ripples and two independently moving layers of multi-scale surface noise to break up highlights, with patchy shoreline foam. The overlapping ripples evolve rather than sliding as a frozen texture, and retain a gentle drift in calm weather. The surface remains level for shoreline and boat placement.

Parking bay markings remain above other surface patches, regardless of the order in which the patches are drawn.

Yellow-bordered, diagonally hatched surfaces are the built-in **TerrainPatch → Surface patches → Loading zone (yellow hatch)** patch, also used by the Loading bay object group.

## Run locally

Requirements: Node.js 22 or later and an internet connection for the initial Three.js download.

From the project directory, start the local server:

```powershell
npm.cmd start
```

On macOS or Linux, use `npm start`. Open <http://127.0.0.1:8001/> in your browser. No dependency installation is needed.

The local server enables editing and saves the world manifest to `alderney-world.json` and object data to `alderney-world-chunks/`. Wait for the saved status before closing the page. Back up or publish the manifest and its chunk folder together. **Export Alderney world** creates a single-file JSON backup.

Object chunk saves round positions, polygon vertices and curve controls to the nearest millimetre and yaw to 0.001 radians. The editor keeps full precision while you work. Road coordinates and furniture geometry retain their original precision.

The hosted app fetches nearby object chunks as you move. If you edit object data directly in a full-world JSON export, rebuild the canonical chunk files with `npm run build:world-chunks` before publishing.

## Rendering

Publish `index.html` and `src/vendor/three-0.188.0/` together. Both worlds load Three.js and its add-ons from the same origin as the game so startup works when browsers block third-party scripts.

Both worlds use the standard Three.js r188 WebGPU pipeline with a WebGL fallback. Open the game over HTTPS or localhost. The HUD reports the backend and triangle count. Desktop WebGPU warms the colour and shadow passes for nearby objects in every direction during loading. Play and local editing share the renderer's in-memory pipeline cache. New material combinations can still require compilation. Reloading starts a fresh renderer.

For comparisons, add `?meshlets` or `?perf&meshlets` to enable experimental WebGPU meshlet rendering. New batches can introduce compilation stalls during travel. In this mode the GPU chooses detail within compatible models using projected error (1 pixel on desktop, 2 pixels with a coarse pointer). Trees, vehicles and buildings use a single source model per variant. The terrain quadtree still controls ground resolution. Object chunks and nearby interiors stream independently. Windows become transparent as the interior appears and write depth as opaque surfaces once it disappears.

During free flight and aircraft operation, nearby models are built in idle time, nearest first, at most one per frame. In meshlet mode they appear when meshlet preparation finishes. Flying out of range cancels pending work. Terrain streaming builds at most one tile per frame outside forced refreshes. Startup prepares representative shaders for the loaded world, including harbour surfaces and vessels.

When object chunks change, affected grass tiles refresh one at a time during idle work; grass around newly loaded or removed objects can briefly be out of date. Editor changes still update grass immediately.

Open [the local performance display](http://127.0.0.1:8001/?perf) for the longest frame in the reporting interval, queued models, CPU timings, and GPU time when supported. Meshlet mode also reports the budget bias. Triangle slots count 64 per visible meshlet including padding. They exclude regular draws such as translucent glass and terrain. Compare steady views after streaming and shader compilation settle.

## Generate town data

Run `npm run generate:town` to create `alderney-town.json` from the saved Alderney world. The generator assigns fictional residents to houses and available workplaces, and gives households and businesses initial inventories. Residents without an assigned workplace are recorded as unassigned, not presumed unemployed. It reads all referenced object chunks and does not change the world. The export is separate from the game: traffic generates the same seeded residents from the current buildings, rather than loading this file. The export's clock is an initial saved value, not a running clock.

Ambient cars represent residents travelling between their homes and reachable workplaces or shops. They reserve a destination bay before setting off and wait if it is full. Buildings without linked bays retain off-screen parking at a nearby road. The existing Alderney staff parking near x=-576, z=-983 also has cars that leave and return, with visitors using available bays. Journey and parking state lasts only for the current session; people are not yet visible as pedestrians, and daily schedules, inventories and trade are not simulated.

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
