# SimMetro industrial site detail

Use the hand-built Alderney site as the first test area. Aim for the visual density of the Southampton industrial estate reference while keeping the site recognisably local, editable, walkable and driveable.

**Build each new capability as a generator function.** The editor should let us draw a boundary, choose a purpose and adjust a few settings. The generator should place the individual elements, explain anything it could not fit and let us keep the parts we like.

Start with the existing buildings, surface painting, containers, vehicles and mast. Preserve their positions. From the air, prioritise roof shapes, paved areas and parking. At street level, prioritise entrances, boundaries, signs, materials and evidence of everyday use.

## 0. Establish a baseline and prove the workflow

- [ ] Save a separate copy of the original site and record its boundary, world revision and camera positions. Keep the original available for comparisons.
- [ ] Capture the same aerial, entrance, driver and pedestrian views in daylight and at night. Record time, weather, resolution and graphics settings.
- [ ] Drive through the entrance, park, walk to each door and leave. Record which spaces must remain clear, including the mast access, container doors and delivery turning area.
- [ ] Use `?perf` to record CPU timings, active traffic and terrain queue. Add frame-time percentiles, draw calls, triangles and memory measurements where missing. Record cold entry, repeat visits and fast travel separately.
- [ ] **First working example:** select one existing warehouse and generate a pitched roof with repeating skylights, ridge caps, gutters and downpipes. Preview three seeds, lock one skylight, regenerate and verify the lock survives save and reload.
- [ ] Compare that building with the original from all four viewpoints before expanding to the rest of the site.

## Generator design

The names below are proposed interfaces. Keep layout calculations in plain JavaScript so they can run in tests and workers. Keep Three.js mesh creation, selection and scene changes on the rendering side.

```js
// The editor and the full site generator call the same function.
const result = generateParking({
  siteId, seed, boundary, entrance, terrain, occupied, reserved, settings
});
// result contains placements, surface features, reserved space and warnings.
```

- [ ] Define shared inputs in world metres. Include site and parent IDs, a seed, generator version, boundary, local axes, terrain samples, existing footprints, access routes and exclusions.
- [ ] Return a plain data plan with stable element IDs, transforms, dimensions, materials, collision footprints, clearance zones and warnings. Preview the plan without changing the saved world.
- [ ] Derive independent seeds from the site, generator, parent and element slot. Changing roof weathering must leave parked cars and fences in place. Reuse `rng` in [world.js](src/world/world.js).
- [ ] Give each generator a bounded number of placement attempts. If a site is too small, reduce the count and report what did not fit. Never fill an access route to meet a target.
- [ ] Treat hand-placed and locked elements as occupied space. Reserve door swings, paths, vehicle turning areas, sight lines and maintenance access before adding decoration.
- [ ] Support preview, regenerate selected layer, apply, cancel and undo. Show additions, moves, removals and unresolved conflicts before applying. A repeated apply must never duplicate objects.
- [ ] Allow individual items to be moved, deleted, locked or detached into ordinary editable objects. Persist overrides and deliberate deletions across regeneration.
- [ ] Save settings, seeds, version and overrides for repeatable decoration. Use normal world records for interactive objects. Define ownership so an item is never loaded twice across chunk boundaries.
- [ ] Test import, export, local and shared-world validation, old saves, road edits, chunk unload/reload and generator upgrades. Keep existing sites unchanged until the user applies a plan.

## 1. Industrial roofs and façades

In **Objects → Industrial buildings**, choose brick with an apex roof, brick with a flat roof, or steel cladding with a steel roof. Set the frontage width (8–64 m), length (8–96 m) and floor count (1–6). Change the seed to try different finishes and layouts while keeping those dimensions. [Compare four rendered examples](docs/industrial-halls.png).

Start with [commercial plans](src/world/commercial-plans.js), [commercial assets](src/assets/buildings/commercial.js) and [factory assets](src/assets/buildings/factory.js).

- [ ] **`generateRoof`** splits a footprint into structural bays. Offer flat, single-slope, gabled and repeated pitched roofs. Expose pitch, bay width, ridge direction, eaves and panel spacing.
- [ ] Add corrugated metal and fibre cement finishes, ridge caps, flashing, skylight strips, gutters and downpipes. Align detail to the roof slope and panel spacing.
- [ ] **`generateRoofEquipment`** places vents, extractors, air conditioning units, occasional solar panels and replacement sheets. Avoid skylights, valleys, roof edges and other equipment.
- [ ] **`generateFacade`** follows structural bays and existing openings. Mix brick bases, vertical or horizontal metal cladding, steel columns, window frames and sills.
- [ ] Add recessed roller shutters, loading bays, fire exits, external stairs, canopies, business signs, wall lights, pipework and utility cabinets. Keep interiors, glazing, stairs and door access usable.
- [ ] Check that roof sections read distinctly from the aerial view and each entrance has a plausible connection to the ground.

## 2. Hardstanding, surface polygons and decals

Extend [area features](src/world/features.js), [terrain edits](src/world/terrain-edits.js) and [ground materials](src/rendering/ground-material.js).

- [ ] **`generateHardstanding`** subdivides the yard around buildings and access routes. Support crisp surveyed edges, soft worn edges, holes, snapping and terrain-following surfaces.
- [ ] Offer old and new asphalt, jointed concrete slabs, gravel, compacted dirt, paving slabs, utility trenches and rectangular repairs. Vary surfaces by use and construction period.
- [ ] **`generateDrainage`** follows low edges and downpipe outlets with channels, grates, gullies and manhole covers.
- [ ] **`generateDecals`** places oil spots under parked engines, tyre marks at turns, patches along repairs, puddles in depressions, dirt at edges and cracks in older surfaces.
- [ ] Provide a manual stamp tool using the same library. Include loose gravel, moss, weeds, road markings and faded paint. Expose scale, rotation, opacity and age.
- [ ] Check for floating markings, flicker between overlapping surfaces, abrupt texture repetition, grass through paving and seams between terrain tiles.

## 3. Parking and loading areas

- [ ] **`generateParking`** accepts a line or polygon and an access direction. Fit perpendicular, angled or parallel rows, circulation aisles, pedestrian routes, markings and optional wheel stops.
- [ ] Start with editable 2.5 m × 5 m bays, 75% occupancy, slight alignment variation and a 60% car, 35% van, 5% truck mix. Give larger vehicles separate bays sized to fit.
- [ ] Fit vehicles within the site using their actual footprints. Exclude gates, loading aprons, doorways, fire access and turning areas. Report requested and achieved capacity.
- [ ] **`generateLoadingArea`** connects shutter doors to the access road. Place loading markings, bollards, pallet staging and delivery vehicles outside the swept path.
- [ ] Use lightweight parked models at distance and detailed models nearby. Preserve vehicle identity, colour and orientation when switching detail. Keep parked headlamps off.
- [ ] Drive the largest intended vehicle through the site, turn and exit. Check the same route on foot.

## 4. Extensions and phased development

- [ ] **`generateExtensions`** attaches lean-tos, offices, workshops, storage sheds and covered links to selected wall sections. Let users draw or resize an attachment in the editor.
- [ ] Give each addition its own age, height, materials and roof. Resolve shared walls, flashing, drainage, door connections, foundations and collision bounds.
- [ ] Reject extensions that obstruct existing openings or cross a boundary. Recheck yard and parking layouts when a footprint changes.
- [ ] Test a warehouse with a later front office and a side lean-to on sloping ground.

## 5. Boundaries, utilities and connections

- [ ] **`generateBoundaries`** extends the existing fence and hedge tools with chain-link and palisade fencing, stone and brick walls, retaining walls, gates, kerbs and guardrails.
- [ ] Repeat posts, panels and bollards along straight and curved segments. Fit corners and short end sections, follow terrain and leave openings at entrances.
- [ ] **`generateUtilities`** connects poles, overhead cables, pipes, conduits, cabinets and building service points. Make endpoints snap to walls and other features.
- [ ] Check gate clearances, fence continuity, pedestrian crossings, vehicle access and the connection between the yard and the public road.

## 6. Reusable groups of objects

- [x] **[`generateObjectGroup`](src/world/object-groups.js)** creates eight layouts with adjustable spacing, orientation, density and seed. Waste and maintenance also support stain condition. Preview, reroll, rotate and save settings in the browser. Placement creates independent editable members.
- [x] Offer optional alignment to a nearby building wall. Check collisions and existing entrance and container access before placement. Use [industrial object dimensions](src/world/industrial.js) for spacing and stacking.

| Preset to build | Typical contents |
| --- | --- |
| Waste collection | Skip, bins, discarded pallets, ground stains |
| Loading bay | Pallets, crates, bollards, delivery van |
| Staff entrance | Steps, handrails, sign, bin, wall light |
| Maintenance | Barrels, tools, fencing, oil stains |
| Electrical installation | Cabinet, transformer, enclosure, warning signs |
| Container yard | Containers, stacked materials, clear access lanes |
| Staff parking | Cars, bicycle rack, markings, kerbs |
| Outdoor storage | Racking, timber, pipes, tarpaulins |

- [x] Build waste collection and loading bay presets using existing assets. Verify that regenerating one group leaves its neighbours unchanged.

Use **Objects → Object groups** for an arrangement, or **Commercial and industrial** for individual props. **TerrainPatch → Surface patches** includes concrete slabs, loading zones, oil stains and parking bays. The first edge sets the preferred direction. The perpendicular layout wins if more 2.5 × 5 m bays fit. Larger blocks leave 6 m aisles between pairs of rows. Leave access to the outer edges.

The [parking registry](src/world/parking.js) derives bay IDs, centres, headings and entry points from loaded patches. Call `parkingRegistry.nearby({x,z}, radius)` on the main thread. Future NPC parking needs occupancy checks, route planning and reservations. Editing a patch redraws markings and updates the registry. Independently placed cars and wheel stops stay where the editor put them.

## 7. Material condition and weathering

- [ ] **`generateWeathering`** shares construction period, condition, maintenance, exposure, dampness and vegetation settings across buildings, vehicles, surfaces and props.
- [ ] Try a 1970s building at 65% condition, moderate maintenance, high exposure, 40% dampness and 25% vegetation growth. Keep these controls independent.
- [ ] Apply fading to exposed paint, rust to metal joints, streaks beneath windows and gutters, dirt at foundations, moss in damp corners, patch repairs and replacement panels.
- [ ] Include Alderney variations for exposed coastal metalwork, damp stone and wind-facing surfaces. Keep recently repaired sections visibly newer.
- [ ] Check that weathering stays aligned after rotation, streaming and reload. Compare maintained and neglected versions of the same site.

## 8. Incidental vegetation

- [ ] **`generateEdgeVegetation`** samples fence bases, foundations, slab joints, utility poles, asphalt edges, container backs, unused corners and bare plots.
- [ ] Mix weeds, small grasses, brambles, scrub and occasional self-seeded trees. Vary density with maintenance, shade, dampness and disturbance.
- [ ] Respect paving exclusions, recently cleared areas, gates, doors, pedestrian routes and traffic. Preserve deliberate removals when regenerating.
- [ ] Check the site at walking height and from the air for repeated patterns or vegetation clipping through structures.

## 9. Assemble the industrial site generator

- [ ] **`generateIndustrialSite`** composes the individual generators. Support enriching an existing hand-built site and laying out a new site from a boundary.
- [ ] Expose site type, development period, building coverage, building count, height limit, parking demand, occupancy, storage, activity, condition, vegetation and seed.
- [ ] Try a light industrial preset with 1970–1990 development, 45% building coverage, 4–7 buildings, 9 m maximum height, 22 parking spaces, 70% occupancy, moderate storage, busy activity, 65% condition, low vegetation and seed 18347.
- [ ] Show actual coverage and capacity next to the requested values. Display conflicts on the map and allow a user to lock selected results before another preview.

Run the passes in this order so later details respect earlier decisions.

1. Read the boundary, existing features and locks. Establish road access.
2. Place or retain buildings and extensions. Identify doors and service points.
3. Reserve turning circles, delivery routes, footpaths and emergency access.
4. Construct hardstanding, paving and drainage.
5. Fit parking and loading areas.
6. Add boundaries, gates and utility connections.
7. Place equipment, storage and other object groups.
8. Apply decals and weathering.
9. Fill eligible gaps with vegetation and validate the finished site.

## 10. Scheduled activity

- [ ] Vary parking occupancy between work hours, evenings and weekends. Keep player-owned or edited vehicles under player control.
- [ ] Schedule deliveries and staff arrivals. Connect pedestrian destinations to entrances and safe walking routes.
- [ ] Coordinate window, yard and entrance lighting with activity and daylight. Reuse the existing vehicle lighting system.
- [ ] Test a full simulated day for blocked roads, vehicles appearing in occupied spaces, abrupt changes in view and frame-time spikes.

## Detail targets for the benchmark site

These are starting estimates for visual comparisons. Count existing elements first. Leave working space empty where the site needs it.

| Element | Target |
| --- | ---: |
| Main buildings | 3–5 |
| Attached structures | 3–8 |
| Distinct roof sections | 6–12 |
| Parked vehicles | 12–25 |
| Surface regions | 8–15 |
| Surface decals | 40–100 |
| Roof details | 20–50 |
| Wall details | 30–60 |
| Industrial props | 50–100 |
| Boundary sections | 10–20 |
| Vegetation clusters | 30–80 |
| Signs and markings | 15–30 |

## Performance and streaming checks for every stage

Use these distances for the first experiment. Tune against measured frame times, camera height and on-screen size. Review the [streaming notes](docs/streaming-review.md) before changing chunk ownership.

| Distance | Initial rendering approach |
| --- | --- |
| 0–40 m | Full geometry, interactive props and fine materials |
| 40–120 m | Simplified geometry and grouped objects |
| 120–300 m | Combined building meshes and simplified vehicles |
| 300–800 m | Building silhouettes and textured roofs |
| Beyond 800 m | Simplified major structures and terrain imagery |

- [ ] Instance repeated props, vehicles, vents and vegetation. Use shared texture atlases for signs, decals and materials. Bake static stains and cracks into terrain tiles where practical.
- [ ] Generate layouts and expensive geometry data in workers. Limit queued jobs, discard obsolete previews and spread mesh uploads over frames. Keep the editor responsive during regeneration.
- [ ] Stream by chunk with stable ownership. Test a building and its attachments straddling a chunk boundary. Check that colliders remain available when visual detail changes.
- [ ] Limit shadow casters and nearby dynamic lights. Reuse fixed light pools so passing vehicles and nearby buildings do not continually change shader variants.
- [ ] Compare the baseline route after each stage. Track median, 95th and 99th percentile frame times, worst hitch, draw calls, triangles, memory and generation time. At 60 FPS the whole frame has 16.7 ms.
- [ ] Verify cold arrival, repeated travel, zooming, rapid camera movement, day/night transitions and repeated preview/cancel cycles. Investigate visible popping, sustained slowdown or rising memory before scaling up.

## Definition of done for each generator

- [ ] Same inputs reproduce the same plan. Changing a single layer leaves unrelated layers unchanged.
- [ ] Automated tests cover an empty site, a crowded site, irregular boundaries, slopes, impossible requests, exclusions and locked edits. Run `npm test`.
- [ ] Preview, apply, undo, edit, regenerate, export and reload preserve the intended result. Hand-built work remains intact.
- [ ] Compare screenshots and performance with the baseline. Record the seed, settings, achieved counts, remaining defects and any performance trade-offs.
- [ ] Once the industrial site works at all viewing distances, reuse the proven generators for residential streets, farms, shops, harbour facilities and larger areas of Alderney.
