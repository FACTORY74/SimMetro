<?php
declare(strict_types=1);

if ($argc !== 3) throw new RuntimeException('Usage: php scripts/restore.php BACKUP.sqlite EMPTY_RESTORE_DIRECTORY');
[$script, $source, $targetDirectory] = $argv;
if (!is_file($source)) throw new RuntimeException('The backup database does not exist.');
if (file_exists($targetDirectory) && (!is_dir($targetDirectory) || count(scandir($targetDirectory)) > 2)) throw new RuntimeException('The restore directory must be absent or empty.');
if (!is_dir($targetDirectory) && !mkdir($targetDirectory, 0750, true) && !is_dir($targetDirectory)) throw new RuntimeException('Cannot create the restore directory.');
$sourceDatabase = new PDO('sqlite:' . $source, null, null, [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
if ($sourceDatabase->query('PRAGMA integrity_check')->fetchColumn() !== 'ok') throw new RuntimeException('Backup integrity check failed.');
$row = $sourceDatabase->query('SELECT r.revision, r.snapshot_json FROM world_state s JOIN world_revisions r ON r.revision=s.revision WHERE s.singleton=1')->fetch(PDO::FETCH_ASSOC);
if ($row === false || !hash_equals($row['revision'], hash('sha256', $row['snapshot_json']))) throw new RuntimeException('Backup current revision is invalid.');
require dirname(__DIR__) . '/editor/validate.php';
$world = json_decode($row['snapshot_json']);
if (json_last_error() !== JSON_ERROR_NONE || !valid_world($world)) throw new RuntimeException('Backup world validation failed.');
$destination = rtrim($targetDirectory, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'simmetro.sqlite';
if (!copy($source, $destination)) throw new RuntimeException('Cannot copy the restored database.');
echo "Restored and verified $destination\nSet SIMMETRO_DATA_DIR to this directory, start the application, and smoke-test before retiring the previous database.\n";
