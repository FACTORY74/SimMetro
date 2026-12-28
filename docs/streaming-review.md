# Alderney streaming review

The goal is to make the cost of visiting or editing one area depend on local density and view distance. Adding another island outside the view should add no detailed data, scene objects or simulation work to that visit.

## Worker-first design rule

Run independent simulation and data preparation in workers by default. Keep input, DOM updates, immediate interaction feedback, live scene changes and GPU submission on the main thread. When adding main-thread work, explain which live state, browser API or same-frame dependency requires it. Measure the complete frame cost, including message handling and uploads.

- Reuse bounded worker pools. Send changes to shared inputs once per revision and transfer numeric buffers. Discard stale results after edits, movement or world changes.
- Keep a synchronous path for unsupported devices, worker failures and edits that require immediate results. Use the same algorithms and test output parity.
- Traffic runs separately from the terrain pool. Terrain jobs prepare elevation, tree placement, clipped ground geometry, water meshes, masks, colours, normals and road geometry and paint where worker canvas support is available. A short-lived startup worker builds water textures and common interior finishes. The renderer mounts ready tiles and owns their GPU resources.
- Verify movement in a dense area at fixed settings. Track slow frames at 60 Hz and uncapped frame times against the 2 ms target separately.

## Map ownership

Objects now belong to the 64 m cell containing their position. Features belong to their first point and remain discoverable across their full bounds. The file writer derives each tileKey from the current coordinates. The previous property boundaries and their editor have been retired. Earlier review notes below describe the project before that change.

## First implementation pass

The original review below describes the starting point. Its line numbers refer to the code before extraction.

- `src/streaming/tiles.js` owns terrain scheduling. Ordinary movement and viewpoint visits start at most three builds per frame and stop starting builds after 5 ms. A single build can exceed that budget. Forced editor refreshes still complete synchronously. Refinement stages replacement leaves outside the scene. Out-of-range roots retire immediately.
- `src/streaming/cells.js` indexes objects, feature bounds and building footprints in 64 m cells. The renderer, minimap and grass generator use local queries. Objects use their centre and existing visibility distances. Features include curve controls. Keep the indexes in sync when adding new editing or movement paths.
- Road tiles and the minimap use the existing segment grid with the original draw order. The default road network is compiled only on demand. Editor road and plot geometry is created on editor entry and released on exit.
- The original rapid-travel replay now ends with 156 live tiles, peaking at 179, with refinement still pending. Once stationary it converges to the 157 desired leaves. Run `node --test tests/streaming.test.js` for regression checks.

The next milestone is to separate the authoring file from published data. The browser still loads full world data and terrain sources, retains the spatial indexes, builds the overview and simulates island traffic. Local queries reduce repeated work without reducing the initial download. Keep the existing export and save format intact during that transition.

## Original findings in priority order

1. **World loading still scales with the whole island.** Both paths in `src/main.js` (lines 113–144) load or construct a complete world, validate it and compile every road. The current 2,229,731-byte JSON includes 6,156 points, 392 ways, 385 plots, 941 objects, 9 features, 14,106 terrain edit rows and 519 removed trees. Before that load, `src/world/alderney.js` imports the elevation grid and builds a default road network from OSM. Splitting the JSON alone would leave these dependencies in place.
2. **Tile retirement can fall behind indefinitely during movement.** In `src/main.js` at line 338, obsolete tiles stay in the scene until the entire new queue empties. Old parents and new children can render together. Forced loads build every missing tile synchronously, including on visits and some edits. In a synthetic replay of the queue using the real `desiredTiles`, moving from x = −2048 to x < 2048 at z = 0, detail 1.65, radius 2, with an initial forced load and three builds per frame, 32 m/frame ended with 550 resident keys for 157 wanted. At 1 m/frame it ended at 157 for 157. This stress test measures scheduling, not browser memory or typical speed.
3. **Nearby meshes still require island-wide work.** Lines 204–226, 317–338 and 1399–1409 of `src/main.js` maintain building footprints, scan all objects and features every frame, advance island traffic and pass complete collections to the minimap. Interior creation and distance-based mesh removal are useful existing boundaries. The two flyby models and trails in `src/rendering/air-traffic.js` also persist when hidden.
4. **Road rendering already follows terrain tiles.** Keep `src/rendering/landscape-roads.js`. Its selection function in `road-lines.js` filters the full road list for each tile. The 32 m grid in `src/world/osm-roads.js` accelerates point queries but retains every segment. A road edit recompiles the network and resets traffic (`src/main.js` lines 619–625). Roads also raise low terrain around causeways in `naturalField`. Loading roads after terrain can therefore change the ground under a player.
5. **Hidden tools have a startup cost.** Lines 152–153 of `src/main.js` create plot and road renderers even for visitors. Their constructors build island-wide edges and handles before hiding them. The overview in `src/landscape-tour.js` samples the island and draws all roads. A fully streamed viewer needs an independent overview.

## Proposed ownership

Keep session services such as the camera, clock, weather, renderer and stream coordinator. Give every piece of world content an owner and a release path. Keep shared asset caches bounded. Avoid module-level mutable island data so two sessions can load different revisions independently.

| Module to introduce | Responsibility |
| --- | --- |
| `src/streaming/coverage.js` | Calculate required data cells, terrain LOD, preload margins and temporary pins from camera, velocity, physics, tools and map requests. Use absolute coordinates even when the render origin moves. |
| `src/streaming/scheduler.js` | Prioritise ground and collision, limit requests and main-thread build time, reject stale completions and retire unused content every frame. |
| `src/world/cells.js` | Resolve stable IDs, bounds, references, revision and local spatial queries. Expose explicit loading, ready and failed states. |
| `src/rendering/cell-view.js` | Own scene groups, picking entries, generated geometry, textures and shared asset leases. Release them together. |
| `scripts/build-world.js` | Derive versioned static cells, coarse levels and an overview from the authoring file. Use the same partition rules in the local server. |

Start with 64 m data cells aligned with `CHUNK` in `src/world/world.js`. Measure request overhead before deciding how many cells to pack per file. Keep storage independent of the 64–512 m render quadtree. Far tiles should load coarse elevation and road representations directly, without fetching every fine cell below them.

Give an object one canonical owner and index its bounds in every intersected cell. Deduplicate by ID and keep it active until its last consumer releases it. Split long roads into local spans with stable way IDs, junction links and curve context. Include neighbouring samples for normals, terrain edits, vegetation exclusions, road widths and the extra 6 m causeway influence. Clip output to tile boundaries. Apply the same rules to quays, airfields, plots and features. Preserve deterministic tree IDs and removals.

## Migration and checks

1. **Fix lifetime management first.** Extract the tile scheduler using the existing synchronous generator. Retire out-of-range tiles immediately. Keep a visible parent until its replacement children are ready, then swap the complete set together. Budget builds by elapsed time. On teleport, wait for destination collision and support surfaces before restoring the player's floor. Defer editor renderers until their tools open. Test rapid reversals, LOD changes and repeated teleports.
2. **Replace full scans with local queries.** Start with an in-memory adapter over the existing file. Compare results with brute-force queries around negative coordinates, cell edges and long curves. Update both old and new bounds on moves. Pin selected objects, occupied buildings and driven vehicles. This stage still retains the source file.
3. **Stream the hosted world.** Publish immutable revision directories and switch the small manifest last. Load only nearby cells and required coarse levels. Move default OSM construction and full elevation imports out of viewer startup. Serve a prebuilt overview and resolve a clicked destination before validating it. Preserve attribution and player revision checks. Test missing cells, out-of-order responses, retry and revision changes. Missing ground must never be treated as sea or empty space.
4. **Move editing and simulation onto the same cells.** Keep full import, validation, export and generation in local server or offline jobs. Replace whole-world browser saves with revision-checked transactions across affected cells, including shared nodes, undo and dirty edits. Keep pending changes until acknowledged. Stream traffic by local road connections, transfer moving IDs across boundaries and release distant aircraft detail. Check for duplicate vehicles and lost edits after unloading and reopening.
5. **Verify the scaling goal.** Repeat a route through St Anne, the harbour and airport in walk, drive, flight and editor modes. Track requests, resident bytes, active IDs, pending jobs, geometries, textures and frame times. After warm-up, counts should return to a stable range at the same viewpoint. Repeat with distant content multiplied. Check that initial requests, local candidate counts and simulation work stay bounded and no full island payload reaches either browser mode.
