<?php
declare(strict_types=1);
ini_set('display_errors', '0');
try {
    $json = file_get_contents(__DIR__ . '/alderney-world.json');
    if ($json === false) throw new RuntimeException('Cannot read the Alderney world.');
    $world = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
    if (isset($_GET['full']) && array_key_exists('objectChunks', $world)) {
        if (!is_array($world['objectChunks'])) throw new RuntimeException('Invalid object chunk manifest.');
        $world['records'] = [];
        $world['features'] = [];
        foreach ($world['objectChunks'] as $key) {
            if (!is_string($key) || !preg_match('/^-?\d+,-?\d+$/D', $key)) throw new RuntimeException('Invalid object chunk key.');
            $prefix = str_replace(',', '_', $key);
            $filename = $world['objectChunkFiles'][$key] ?? $prefix . '.json';
            if (!is_string($filename) || !preg_match('/^' . preg_quote($prefix, '/') . '(?:\.[a-f0-9]{64})?\.json$/D', $filename)) throw new RuntimeException('Invalid object chunk filename.');
            $chunkJson = file_get_contents(__DIR__ . '/alderney-world-chunks/' . $filename);
            if ($chunkJson === false) throw new RuntimeException('Cannot read an object chunk.');
            $chunk = json_decode($chunkJson, true, 512, JSON_THROW_ON_ERROR);
            if (!is_array($chunk['records'] ?? null) || !is_array($chunk['features'] ?? null)) throw new RuntimeException('Invalid object chunk.');
            array_push($world['records'], ...$chunk['records']);
            array_push($world['features'], ...$chunk['features']);
        }
        unset($world['objectChunks']);
        unset($world['objectChunkFiles']);
        unset($world['objectChunkBounds']);
        $json = json_encode($world, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    }
    $revision = hash('sha256', $json);
    $etag = '"' . $revision . '"';
    header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-cache'); header('ETag: ' . $etag); header('X-SimMetro-Revision: ' . $revision);
    if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) { http_response_code(304); exit; }
    echo $json;
} catch (Throwable $error) {
    error_log(json_encode(['event'=>'world_read_failed','message'=>$error->getMessage(),'time'=>gmdate('c')]));
    http_response_code(500); header('Content-Type: application/json; charset=utf-8'); echo json_encode(['error'=>'The published world is temporarily unavailable.']);
}
