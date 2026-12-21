<?php
declare(strict_types=1);

const SIMMETRO_SCHEMA_VERSION = 3;

function world_tile_key(object $point): string {
    return floor($point->x / 64) . ',' . floor($point->z / 64);
}

function world_data_directory(): string {
    $configured = getenv('SIMMETRO_DATA_DIR');
    $directory = $configured !== false && $configured !== '' ? $configured : dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'simmetro-data';
    if (!is_dir($directory) && !@mkdir($directory, 0750, true) && !is_dir($directory)) throw new RuntimeException('Cannot create the private data directory.');
    if (!is_writable($directory)) throw new RuntimeException('The private data directory is not writable.');
    return $directory;
}

function world_database(): PDO {
    if (!extension_loaded('pdo_sqlite')) throw new RuntimeException('The PDO SQLite extension is required.');
    $database = new PDO('sqlite:' . world_data_directory() . DIRECTORY_SEPARATOR . 'simmetro.sqlite', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]);
    $database->exec('PRAGMA foreign_keys = ON');
    $database->exec('PRAGMA busy_timeout = 5000');
    $database->exec('PRAGMA journal_mode = WAL');
    world_migrate($database);
    return $database;
}

function world_migrate(PDO $database): void {
    $database->exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)');
    $version = (int)$database->query('SELECT COALESCE(MAX(version), 0) FROM schema_migrations')->fetchColumn();
    if ($version > SIMMETRO_SCHEMA_VERSION) throw new RuntimeException('The database schema is newer than this application.');
    if ($version < SIMMETRO_SCHEMA_VERSION) {
        $database->exec('BEGIN IMMEDIATE');
        try {
            $version = (int)$database->query('SELECT COALESCE(MAX(version), 0) FROM schema_migrations')->fetchColumn();
            if ($version > SIMMETRO_SCHEMA_VERSION) throw new RuntimeException('The database schema is newer than this application.');
            if ($version < 1) {
                $database->exec('CREATE TABLE world_revisions (revision TEXT PRIMARY KEY, world_version INTEGER NOT NULL, snapshot_json TEXT NOT NULL, actor TEXT NOT NULL, created_at TEXT NOT NULL)');
                $database->exec('CREATE TABLE world_state (singleton INTEGER PRIMARY KEY CHECK (singleton = 1), revision TEXT NOT NULL REFERENCES world_revisions(revision))');
                $database->exec('CREATE TABLE world_points (revision TEXT NOT NULL REFERENCES world_revisions(revision) ON DELETE CASCADE, point_id TEXT NOT NULL, x REAL NOT NULL, z REAL NOT NULL, PRIMARY KEY (revision, point_id))');
                $database->exec('CREATE TABLE world_ways (revision TEXT NOT NULL REFERENCES world_revisions(revision) ON DELETE CASCADE, way_id TEXT NOT NULL, nodes_json TEXT NOT NULL, segments_json TEXT NOT NULL, road_type TEXT, PRIMARY KEY (revision, way_id))');
                $database->exec('CREATE TABLE world_objects (revision TEXT NOT NULL REFERENCES world_revisions(revision) ON DELETE CASCADE, object_id TEXT NOT NULL, tile_key TEXT, kind TEXT NOT NULL, x REAL NOT NULL, z REAL NOT NULL, yaw REAL NOT NULL, seed REAL NOT NULL, record_json TEXT NOT NULL, PRIMARY KEY (revision, object_id))');
                $database->exec('CREATE TABLE world_features (revision TEXT NOT NULL REFERENCES world_revisions(revision) ON DELETE CASCADE, feature_id TEXT NOT NULL, tile_key TEXT NOT NULL, kind TEXT NOT NULL, feature_json TEXT NOT NULL, PRIMARY KEY (revision, feature_id))');
                $database->prepare('INSERT INTO schema_migrations(version, applied_at) VALUES (1, ?)')->execute([gmdate('c')]);
            }
            if ($version < 2) {
                $database->exec('CREATE TABLE world_file_state (singleton INTEGER PRIMARY KEY CHECK (singleton = 1), content_hash TEXT NOT NULL)');
                $database->exec("INSERT INTO world_file_state(singleton, content_hash) SELECT 1, revision FROM world_revisions WHERE actor = 'legacy-import' ORDER BY rowid LIMIT 1");
                $database->prepare('INSERT INTO schema_migrations(version, applied_at) VALUES (2, ?)')->execute([gmdate('c')]);
            }
            if ($version < 3) {
                foreach (['world_objects', 'world_features'] as $table) {
                    $columns = $database->query("PRAGMA table_info($table)")->fetchAll(PDO::FETCH_COLUMN, 1);
                    if (in_array('plot_id', $columns, true)) {
                        $database->exec("ALTER TABLE $table RENAME COLUMN plot_id TO tile_key");
                        $rows = $database->query("SELECT rowid, " . ($table === 'world_objects' ? 'record_json' : 'feature_json') . " AS item FROM $table")->fetchAll(PDO::FETCH_ASSOC);
                        $set = $database->prepare("UPDATE $table SET tile_key = ? WHERE rowid = ?");
                        foreach ($rows as $row) {
                            $item = json_decode($row['item'], false, 512, JSON_THROW_ON_ERROR);
                            $set->execute([world_tile_key($table === 'world_objects' ? $item : $item->points[0]), $row['rowid']]);
                        }
                    }
                }
                $database->prepare('INSERT INTO schema_migrations(version, applied_at) VALUES (3, ?)')->execute([gmdate('c')]);
            }
            $database->exec('COMMIT');
        } catch (Throwable $error) { $database->exec('ROLLBACK'); throw $error; }
    }
}

function world_current(PDO $database): ?array {
    $row = $database->query('SELECT r.revision, r.snapshot_json FROM world_state s JOIN world_revisions r ON r.revision = s.revision WHERE s.singleton = 1')->fetch();
    return $row === false ? null : $row;
}

function world_insert(PDO $database, object $world, string $json, string $revision, string $actor): void {
    $database->prepare('INSERT INTO world_revisions(revision, world_version, snapshot_json, actor, created_at) VALUES (?, ?, ?, ?, ?)')->execute([$revision, $world->version, $json, $actor, gmdate('c')]);
    $point = $database->prepare('INSERT INTO world_points(revision, point_id, x, z) VALUES (?, ?, ?, ?)');
    foreach ($world->points as $id => $value) $point->execute([$revision, $id, $value->x, $value->z]);
    $way = $database->prepare('INSERT INTO world_ways(revision, way_id, nodes_json, segments_json, road_type) VALUES (?, ?, ?, ?, ?)');
    foreach ($world->ways as $value) $way->execute([$revision, $value->id, json_encode($value->nodes, JSON_THROW_ON_ERROR), json_encode($value->segments, JSON_THROW_ON_ERROR), $value->roadType ?? null]);
    $object = $database->prepare('INSERT INTO world_objects(revision, object_id, tile_key, kind, x, z, yaw, seed, record_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    foreach ($world->records as $value) $object->execute([$revision, $value->id, world_tile_key($value), $value->kind, $value->x, $value->z, $value->yaw, $value->seed, json_encode($value, JSON_THROW_ON_ERROR)]);
    $feature = $database->prepare('INSERT INTO world_features(revision, feature_id, tile_key, kind, feature_json) VALUES (?, ?, ?, ?, ?)');
    foreach ($world->features ?? [] as $value) $feature->execute([$revision, $value->id, world_tile_key($value->points[0]), $value->kind, json_encode($value, JSON_THROW_ON_ERROR)]);
    $database->prepare('INSERT INTO world_state(singleton, revision) VALUES (1, ?) ON CONFLICT(singleton) DO UPDATE SET revision = excluded.revision')->execute([$revision]);
}

function world_uploaded_file(string $path): string {
    $limit = 20 * 1024 * 1024;
    $json = file_get_contents($path, false, null, 0, $limit + 1);
    if ($json === false) throw new RuntimeException('Cannot read the uploaded world file.');
    if (strlen($json) > $limit) throw new RuntimeException('The uploaded world file exceeds 20 MB.');
    return $json;
}

// Keep the existing entry point so updating storage.php also updates deployed callers.
function world_import_legacy(PDO $database, string $path): bool {
    if (getenv('SIMMETRO_AUTO_IMPORT') === '0' || !is_file($path)) return false;
    $json = world_uploaded_file($path);
    $hash = hash('sha256', $json);
    $last = $database->query('SELECT content_hash FROM world_file_state WHERE singleton = 1')->fetchColumn();
    if ($last !== false && hash_equals($last, $hash)) return false;

    $database->exec('BEGIN IMMEDIATE');
    try {
        $json = world_uploaded_file($path);
        $hash = hash('sha256', $json);
        $last = $database->query('SELECT content_hash FROM world_file_state WHERE singleton = 1')->fetchColumn();
        if ($last !== false && hash_equals($last, $hash)) {
            $database->exec('COMMIT');
            return false;
        }
        $world = json_decode($json);
        if (json_last_error() !== JSON_ERROR_NONE || !valid_world($world)) throw new RuntimeException('The uploaded world file is invalid.');
        $current = world_current($database);
        $changed = $current === null || !hash_equals($current['revision'], $hash);
        if ($changed) {
            $existing = $database->prepare('SELECT 1 FROM world_revisions WHERE revision = ?');
            $existing->execute([$hash]);
            if ($existing->fetchColumn() !== false) {
                $database->prepare('INSERT INTO world_state(singleton, revision) VALUES (1, ?) ON CONFLICT(singleton) DO UPDATE SET revision = excluded.revision')->execute([$hash]);
            } else {
                world_insert($database, $world, $json, $hash, $current === null ? 'legacy-import' : 'file-import');
            }
        }
        $database->prepare('INSERT INTO world_file_state(singleton, content_hash) VALUES (1, ?) ON CONFLICT(singleton) DO UPDATE SET content_hash = excluded.content_hash')->execute([$hash]);
        $database->exec('COMMIT');
        if ($changed) error_log(json_encode(['event'=>'world_file_published', 'revision'=>$hash, 'time'=>gmdate('c')]));
        return $changed;
    } catch (Throwable $error) { $database->exec('ROLLBACK'); throw $error; }
}
