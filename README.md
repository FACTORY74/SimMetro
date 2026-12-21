# SimMetro

SimMetro is a browser-based 3D world and exploration project set on Alderney. Walk, drive, fly or take a boat through a procedurally rendered island with roads, buildings, vehicles, traffic and changing weather.

![A view along a SimMetro street](progress/2026-12-21.png)

**Play online:** [www.factory74.com/world](https://www.factory74.com/world/)

The hosted version is view-only. To edit the world, run SimMetro locally; the local editor can change terrain, roads, buildings, vehicles, airfields and harbours, and saves changes to the project world file.

## Run locally

Requirements: Node.js 22 or later and an internet connection for the initial Three.js download.

From the project directory, start the local server:

```powershell
npm.cmd start
```

On macOS or Linux, use `npm start`. Open <http://127.0.0.1:8001/> in your browser. No dependency installation is needed.

The local server enables editing and saves changes to `alderney-world.json`. Wait for the saved status before closing the page or publishing the world file.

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
