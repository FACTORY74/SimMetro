<?php
declare(strict_types=1);
header('Content-Disposition: attachment; filename="alderney-world.json"');
$_GET['full'] = '1';
require __DIR__ . '/world.php';
