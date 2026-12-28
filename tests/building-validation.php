<?php
declare(strict_types=1);

require dirname(__DIR__) . '/editor/validate.php';
require dirname(__DIR__) . '/editor/storage.php';

$world = json_decode('{"version":3,"records":[],"points":{"a":{"id":"a","x":0,"z":0},"b":{"id":"b","x":20,"z":0},"c":{"id":"c","x":0,"z":20}},"ways":[]}');
foreach (['office', 'warehouse', 'factory', 'retail', 'cafe', 'lamppost', 'litter-bin', 'postbox', 'road-sign', 'shrub', 'planter', 'picnic-table', 'car', 'saloon', 'hatchback', 'sports-car','f40', 'forklift', 'light-truck', 'van', '4x4-truck', 'cessna', 'a320','harbour12','harbour18','harbour24', 'lorry', 'bicycle', 'dumpster', 'pallet', 'barrel'] as $i => $kind) {
    $world->records[] = (object)['id' => $kind, 'kind' => $kind, 'x' => $i * 20, 'z' => 0, 'yaw' => 0, 'seed' => $i];
}
foreach (['office' => ['studio','suites','hub'], 'cafe' => ['coffee','bistro','social'], 'factory' => ['assembly','machining','packing'],
          'retail' => ['market','boutique','homewares'], 'warehouse' => ['pallet-store','fulfilment','cross-dock']] as $kind => $layouts) {
    foreach ($layouts as $layout) {
        $world->records[] = (object)['id' => $layout, 'kind' => $kind, 'commercialPlan' => $layout, 'x' => 4, 'z' => 2, 'yaw' => 0, 'seed' => 5];
    }
}
$treeSpecies = ['oak','willow','conifer','birch','maple','beech','poplar','cherry','scots-pine','cypress'];
foreach ($treeSpecies as $species) {
    $world->records[] = (object)['id' => $species, 'kind' => 'tree', 'treeSpecies' => $species, 'x' => 4, 'z' => 2, 'yaw' => 0, 'seed' => 8];
}
$tree = end($world->records);
$tree->treeSpecies = 'unknown';
if (valid_world($world)) throw new RuntimeException('Invalid species was accepted.');
$tree->treeSpecies = $tree->id;
$world->records[0]->treeSpecies = 'oak';
if (valid_world($world)) throw new RuntimeException('Non-tree accepted a tree species.');
unset($world->records[0]->treeSpecies);
foreach (['bungalow','terrace','family','garden','detached','villa'] as $plan) {
    $world->records[] = (object)['id' => $plan, 'kind' => 'house', 'housePlan' => $plan, 'x' => 1, 'z' => 1, 'yaw' => 0, 'seed' => 42];
}
$world->records[0]->openDoors = [0, 0];
if (valid_world($world)) throw new RuntimeException('Duplicate door index accepted.');
$world->records[0]->openDoors = [0, 3];
if (!valid_world($world)) throw new RuntimeException('Open office doors rejected.');
$garage = (object)['id'=>'garage','kind'=>'garage','x'=>1,'z'=>4,'yaw'=>0,'seed'=>3,'garageDoors'=>8];
$world->records[] = $garage;
if (valid_world($world)) throw new RuntimeException('Invalid garage door state accepted.');
$garage->garageDoors = 5;
if (!valid_world($world)) throw new RuntimeException('Garage rejected.');
$shed = (object)['id'=>'shed','kind'=>'garden-shed','x'=>4,'z'=>3,'yaw'=>0,'seed'=>2,
    'shed'=>(object)['width'=>2.44,'length'=>1.83,'material'=>'pine']];
$world->records[] = $shed;
if (valid_world($world)) throw new RuntimeException('Unknown shed finish accepted.');
$shed->shed->material = 'mid-wood';
$shed->doorsOpen = 'false';
if (valid_world($world)) throw new RuntimeException('Invalid shed door state accepted.');
$shed->doorsOpen = false;
foreach (['apex','pent','offset-apex'] as $style) {
    $shed->commercialPlan = $style;
    if (!valid_world($world)) throw new RuntimeException('Shed style rejected.');
}
unset($shed->commercialPlan);
$hall = (object)['id'=>'unit7','kind'=>'industrial-hall','commercialPlan'=>'brick-apex','x'=>2,'z'=>3,'yaw'=>0,'seed'=>7,
    'hall'=>(object)['width'=>15.5,'length'=>44,'floors'=>2]];
$world->records[] = $hall;
foreach (['brick-apex','brick-flat','steel'] as $style) {
    $hall->commercialPlan = $style;
    if (!valid_world($world)) throw new RuntimeException('Industrial building rejected.');
}
$hall->hall->floors = 1.5;
if (valid_world($world)) throw new RuntimeException('Fractional floors accepted.');
$hall->hall->floors = 2;
if (!valid_world($world)) throw new RuntimeException('Valid building layouts were rejected.');
$world->records[0]->housePlan = 'family';
if (valid_world($world)) throw new RuntimeException('A non-house accepted a house layout.');
unset($world->records[0]->housePlan);
foreach (['coffee', 'assembly', 'market', 'pallet-store', 'missing', null] as $invalid) {
    $world->records[0]->commercialPlan = $invalid;
    if (valid_world($world)) throw new RuntimeException('Office accepted an invalid layout.');
}
unset($world->records[0]->commercialPlan);
$world->terrainEdits = [[-64, 2, 25], [-64, 2, 30]];
if (valid_world($world)) throw new RuntimeException('Duplicate terrain samples were accepted.');
$world->terrainEdits = [[-64, 2, 25], [0, 4, -90]];
if (!valid_world($world)) throw new RuntimeException('Terrain grid was rejected.');
$world->landUseEdits = [[0, 0, 256]];
if (valid_world($world)) throw new RuntimeException('Invalid land use accepted.');
$world->landUseEdits = [[0, 0, 248], [-64, 2, 255], [2, 0, 504], [4, 0, 511]];
if (!valid_world($world)) throw new RuntimeException('Land use rejected.');
$database = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
world_migrate($database);
$json = json_encode($world, JSON_THROW_ON_ERROR);
world_insert($database, $world, $json, hash('sha256', $json), 'test');
$stored = json_decode(world_current($database)['snapshot_json']);
if (array_column($stored->records, 'shed') != [$shed->shed]) throw new RuntimeException('Shed settings did not round trip.');
if ($stored->records[0]->openDoors !== [0, 3]) throw new RuntimeException('Office doors did not round trip.');
if (array_column($stored->records, 'garageDoors') !== [5]) throw new RuntimeException('Garage doors did not round trip.');
if (array_column($stored->records, 'doorsOpen') !== [false]) throw new RuntimeException('Shed doors did not round trip.');
if ($stored->landUseEdits !== $world->landUseEdits) throw new RuntimeException('Land use did not round trip.');
if ($stored->terrainEdits !== $world->terrainEdits) throw new RuntimeException('Terrain edits did not round trip.');
if (array_column($stored->records, 'commercialPlan') !== ['studio','suites','hub','coffee','bistro','social','assembly','machining','packing','market','boutique','homewares','pallet-store','fulfilment','cross-dock','steel']) throw new RuntimeException('Commercial layouts did not round trip.');
if (end($stored->records)->hall != $hall->hall) throw new RuntimeException('Industrial dimensions did not round trip.');
if (array_column($stored->records, 'treeSpecies') !== $treeSpecies) throw new RuntimeException('Tree species did not round trip.');
if (array_column($stored->records, 'housePlan') !== ['bungalow','terrace','family','garden','detached','villa']) throw new RuntimeException('House layout did not round trip.');
if (!valid_world($stored) || (int)$database->query('SELECT COUNT(*) FROM world_objects')->fetchColumn() !== count($world->records)) throw new RuntimeException('Object storage round trip failed.');
$world->records[0]->kind = 'unknown';
if (valid_world($world)) throw new RuntimeException('Unknown building type was accepted.');

$file = tempnam(sys_get_temp_dir(), 'simmetro-import-');
if ($file === false) throw new RuntimeException('Cannot create import test file.');
$previousAutoImport = getenv('SIMMETRO_AUTO_IMPORT');
try {
    putenv('SIMMETRO_AUTO_IMPORT');
    $a = json_encode($stored, JSON_THROW_ON_ERROR);
    $bWorld = json_decode($a, false, 512, JSON_THROW_ON_ERROR); $bWorld->records[0]->x += 1;
    $b = json_encode($bWorld, JSON_THROW_ON_ERROR);
    $cWorld = json_decode($a, false, 512, JSON_THROW_ON_ERROR); $cWorld->records[0]->x += 2;
    $c = json_encode($cWorld, JSON_THROW_ON_ERROR);
    $db = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    world_migrate($db);
    file_put_contents($file, $a);
    if (!world_import_legacy($db, $file) || world_import_legacy($db, $file)) throw new RuntimeException('Fresh file import was not idempotent.');

    $db->exec('DROP TABLE world_file_state');
    $db->exec('DELETE FROM schema_migrations WHERE version >= 2');
    $db->exec('ALTER TABLE world_objects RENAME COLUMN tile_key TO plot_id');
    $db->exec("UPDATE world_objects SET plot_id = 'former-owner'");
    world_migrate($db);
    if ($db->query("SELECT COUNT(*) FROM world_objects WHERE tile_key = 'former-owner'")->fetchColumn()) throw new RuntimeException('Object tile migration failed.');
    if ($db->query('SELECT content_hash FROM world_file_state')->fetchColumn() !== hash('sha256', $a)) throw new RuntimeException('Migration lost the original file baseline.');
    file_put_contents($file, $b);
    if (!world_import_legacy($db, $file) || world_current($db)['snapshot_json'] !== $b) throw new RuntimeException('Updated file did not publish.');
    if ((int)$db->query('SELECT COUNT(*) FROM world_revisions')->fetchColumn() !== 2) throw new RuntimeException('Previous file revision was not retained.');

    world_insert($db, $cWorld, $c, hash('sha256', $c), 'owner');
    if (world_import_legacy($db, $file) || world_current($db)['snapshot_json'] !== $c) throw new RuntimeException('Unchanged file overwrote an editor publication.');
    file_put_contents($file, $a);
    if (!world_import_legacy($db, $file) || world_current($db)['snapshot_json'] !== $a) throw new RuntimeException('Re-uploading a previous revision did not publish it.');
    if ((int)$db->query('SELECT COUNT(*) FROM world_revisions')->fetchColumn() !== 3) throw new RuntimeException('Re-uploading a previous revision created a duplicate.');

    file_put_contents($file, '{');
    try { world_import_legacy($db, $file); throw new LogicException('Invalid upload was accepted.'); }
    catch (RuntimeException $error) { if ($error->getMessage() !== 'The uploaded world file is invalid.') throw $error; }
    if (world_current($db)['snapshot_json'] !== $a) throw new RuntimeException('Invalid upload changed the current revision.');
    file_put_contents($file, $b);
    putenv('SIMMETRO_AUTO_IMPORT=0');
    if (world_import_legacy($db, $file) || world_current($db)['snapshot_json'] !== $a) throw new RuntimeException('Disabled file import changed the current revision.');
    putenv('SIMMETRO_AUTO_IMPORT');
    if (!world_import_legacy($db, $file) || world_current($db)['snapshot_json'] !== $b) throw new RuntimeException('Valid upload was not imported after recovery.');
} finally {
    if ($previousAutoImport === false) putenv('SIMMETRO_AUTO_IMPORT'); else putenv('SIMMETRO_AUTO_IMPORT=' . $previousAutoImport);
    unlink($file);
}
echo "Building validation and SQLite round trip passed.\n";
echo "World file publishing and migration passed.\n";
