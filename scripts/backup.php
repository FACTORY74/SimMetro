<?php
declare(strict_types=1);
require dirname(__DIR__) . '/editor/validate.php';
require dirname(__DIR__) . '/editor/storage.php';

$backupDirectory = getenv('SIMMETRO_BACKUP_DIR');
if ($backupDirectory === false || $backupDirectory === '') throw new RuntimeException('SIMMETRO_BACKUP_DIR must point to off-host backup storage.');
if (!is_dir($backupDirectory) && !mkdir($backupDirectory, 0750, true) && !is_dir($backupDirectory)) throw new RuntimeException('Cannot create the backup directory.');
$database = world_database();
$current = world_current($database);
if ($current === null) throw new RuntimeException('No published world exists to back up.');
$stamp = gmdate('Ymd-His');
$base = rtrim($backupDirectory, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . "simmetro-$stamp-" . substr($current['revision'], 0, 12);
$sqlite = $base . '.sqlite';
$json = $base . '.json';
$database->exec('PRAGMA wal_checkpoint(FULL)');
$database->exec('VACUUM INTO ' . $database->quote($sqlite));
if (file_put_contents($json, $current['snapshot_json'], LOCK_EX) !== strlen($current['snapshot_json'])) throw new RuntimeException('Cannot write the JSON backup.');
file_put_contents($base . '.sha256', hash_file('sha256', $sqlite) . "  " . basename($sqlite) . "\n" . hash_file('sha256', $json) . "  " . basename($json) . "\n", LOCK_EX);
echo $sqlite . PHP_EOL;
