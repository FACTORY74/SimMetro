<?php
declare(strict_types=1);

require dirname(__DIR__) . '/editor/validate.php';
require dirname(__DIR__) . '/editor/storage.php';

$legacy = $argv[1] ?? throw new RuntimeException('Supply a legacy database test fixture path.');
$database = world_database();
if (!world_import_legacy($database, $legacy)) throw new RuntimeException('Expected the legacy world to be imported.');
$current = world_current($database);
if ($current === null || !preg_match('/^[a-f0-9]{64}$/D', $current['revision'])) throw new RuntimeException('Current revision is missing.');
$world = json_decode($current['snapshot_json']);
if (!valid_world($world)) throw new RuntimeException('Stored snapshot is invalid.');
$checks = ['world_revisions'=>1, 'world_points'=>count(get_object_vars($world->points)), 'world_ways'=>count($world->ways), 'world_objects'=>count($world->records), 'world_features'=>count($world->features ?? [])];
foreach ($checks as $table => $expected) {
    $actual = (int)$database->query('SELECT COUNT(*) FROM ' . $table)->fetchColumn();
    if ($actual !== $expected) throw new RuntimeException("$table count $actual did not match $expected.");
}
if (world_import_legacy($database, $legacy)) throw new RuntimeException('Legacy import was not idempotent.');
echo "SQLite storage smoke test passed.\n";
