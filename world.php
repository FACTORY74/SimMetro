<?php
declare(strict_types=1);
ini_set('display_errors', '0');
try {
    $json = file_get_contents(__DIR__ . '/alderney-world.json');
    if ($json === false) throw new RuntimeException('Cannot read the Alderney world.');
    $revision = hash('sha256', $json);
    $etag = '"' . $revision . '"';
    header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-cache'); header('ETag: ' . $etag); header('X-SimMetro-Revision: ' . $revision);
    if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) { http_response_code(304); exit; }
    echo $json;
} catch (Throwable $error) {
    error_log(json_encode(['event'=>'world_read_failed','message'=>$error->getMessage(),'time'=>gmdate('c')]));
    http_response_code(500); header('Content-Type: application/json; charset=utf-8'); echo json_encode(['error'=>'The published world is temporarily unavailable.']);
}
