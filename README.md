# SimMetro

SimMetro is a browser-based 3D world and exploration project, including Alderney and a starter town. Walk, drive or fly through procedurally rendered landscapes with roads, buildings, vehicles, traffic and changing weather; Alderney also has boats.

![A view along a SimMetro street](progress/2026-12-21.png)

![Animated view of traffic in Starter town](progress/2026-12-21.gif)

[Watch the Starter town video](progress/2026-12-21.webm)

**Play online:** [www.factory74.com/world](https://www.factory74.com/world/)

The hosted version is view-only. To edit the world, run SimMetro locally; the local editor can change terrain, roads, buildings, vehicles, airfields and harbours, and saves changes to the project world file.

Choose **Alderney** or **Starter town** on the loading screen. Starter town is a separate, view-only prototype with a small road grid, buildings, parking and resident traffic; it cannot edit or overwrite the Alderney world. Reload the page to choose another world.

## Run locally

Requirements: Node.js 22 or later and an internet connection for the initial Three.js download.

From the project directory, start the local server:

```powershell
npm.cmd start
```

On macOS or Linux, use `npm start`. Open <http://127.0.0.1:8001/> in your browser. No dependency installation is needed.

The local server enables editing and saves the world manifest to `alderney-world.json` and object data to `alderney-world-chunks/`. Wait for the saved status before closing the page. Back up or publish the manifest and its chunk folder together. **Export Alderney world** creates a single-file JSON backup.

The hosted app fetches nearby object chunks as you move. If you edit object data directly in a full-world JSON export, rebuild the canonical chunk files with `npm run build:world-chunks` before publishing.

## Generate town data

Run `npm run generate:town` to create `alderney-town.json` from the saved Alderney world. The generator assigns fictional residents to houses and available workplaces, and gives households and businesses initial inventories. Residents without an assigned workplace are recorded as unassigned, not presumed unemployed. It reads all referenced object chunks and does not change the world. The export is separate from the game: traffic generates the same seeded residents from the current buildings, rather than loading this file. The export's clock is an initial saved value, not a running clock.

Ambient cars represent residents travelling between their homes and reachable workplaces or shops. In Starter town, cars park visibly in home bays and business car parks, reserve a destination space before setting off, and wait if it is full. Alderney cars still appear and disappear at nearby roads. Journey and parking state lasts only for the current session; people are not yet visible as pedestrians, and daily schedules, inventories and trade are not simulated.

One car's route is highlighted at a time: red shows the roads travelled and green shows the remaining route. The selection changes every second, preferring cars in view.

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
