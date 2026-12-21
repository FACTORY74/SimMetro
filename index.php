<?php
header('Cache-Control: no-store');
$html = file_get_contents(__DIR__ . '/index.html');
if ($html === false) {
    http_response_code(500);
    exit('Cannot load the SimMetro application.');
}
$island = is_file(__DIR__ . '/alderney-world.json') ? ' data-island-file="yes"' : '';
echo str_replace(' data-island-file="yes"', $island, $html);
