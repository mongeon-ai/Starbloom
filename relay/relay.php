<?php
/* STARBLOOM relay: passes game messages between phones that cannot reach each other directly.
   Each room is one small file in ./data, removed a day after it was last used.
   Works on plain shared hosting (PHP 7 or newer, no database). */

const MAX_BODY = 262144;      // one request
const MAX_FILE = 1500000;     // one room
const MAX_ROOMS = 300;
const MAX_CONNS = 8;
const MAX_QUEUE = 60;         // waiting messages, per direction
const HOST_GONE = 25;         // seconds of silence before a room counts as closed
const GUEST_GONE = 20;
const KEEP = 86400;

$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
if (in_array($origin, ['https://mongeon-ai.github.io', 'https://studiomoribond.com', 'https://www.studiomoribond.com'], true)
    || preg_match('#^http://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$#', $origin)) {
  header('Access-Control-Allow-Origin: ' . $origin);
}
header('Vary: Origin');
header('Cache-Control: no-store');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function out($a) { echo json_encode($a, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit; }
function fail($e, $code = 200) { http_response_code($code); out(['err' => $e]); }
function token($v) { return is_string($v) && preg_match('/^[A-Za-z0-9_-]{8,64}$/', $v); }
function num($v) { return is_int($v) && $v >= 0 ? $v : 0; }

$method = isset($_SERVER['REQUEST_METHOD']) ? $_SERVER['REQUEST_METHOD'] : '';
if ($method === 'OPTIONS') { header('Access-Control-Allow-Methods: POST'); header('Access-Control-Allow-Headers: Content-Type'); http_response_code(204); exit; }
if ($method !== 'POST') out(['relay' => 'starbloom', 'v' => 1]);   // open this page in a browser to see that it runs

$raw = file_get_contents('php://input', false, null, 0, MAX_BODY + 1);
if ($raw === false || strlen($raw) > MAX_BODY) fail('big', 413);
$in = json_decode($raw, true, 24);
if (!is_array($in)) fail('bad', 400);
$room = isset($in['room']) ? $in['room'] : '';
$op = isset($in['op']) ? $in['op'] : '';
if (!is_string($room) || !preg_match('/^[A-Z]{4}$/', $room)) fail('bad', 400);
if (!token(isset($in['key']) ? $in['key'] : null)) fail('bad', 400);
$key = hash('sha256', $in['key']);

$dir = __DIR__ . '/data';
if (!is_dir($dir)) { @mkdir($dir, 0700); }
if (!is_dir($dir) || !is_writable($dir)) fail('storage', 500);
if (!file_exists($dir . '/.htaccess')) @file_put_contents($dir . '/.htaccess', "Require all denied\n");
$file = $dir . '/' . $room . '.php';
const GUARD = "<?php exit; ?>\n";   // a room file opened in a browser shows nothing

if (mt_rand(1, 60) === 1) {
  foreach (glob($dir . '/*.php') ?: [] as $f) if (@filemtime($f) < time() - KEEP) @unlink($f);
}
if (!file_exists($file)) {
  if ($op !== 'host') fail('noroom');
  $all = glob($dir . '/*.php') ?: [];
  if (count($all) >= MAX_ROOMS) {   // make space: forget rooms nobody has used for five minutes
    foreach ($all as $f) if (@filemtime($f) < time() - 300) @unlink($f);
    if (count(glob($dir . '/*.php') ?: []) >= MAX_ROOMS) fail('full', 503);
  }
}
$fh = @fopen($file, $op === 'host' ? 'c+' : 'r+');
if (!$fh) fail('noroom');
if (!flock($fh, LOCK_EX)) fail('busy', 503);
clearstatcache();
$text = stream_get_contents($fh);
$r = null;
if (strlen($text) > strlen(GUARD)) $r = json_decode(substr($text, strlen(GUARD)), true);
$now = time();

/* keep only well-formed messages that are new, in order */
function take(&$queue, &$last, $list) {
  if (!is_array($list)) return true;
  foreach ($list as $m) {
    if (!is_array($m) || count($m) !== 2 || !isset($m[0]) || !is_int($m[0]) || !isset($m[1]) || !is_string($m[1]) || strlen($m[1]) > 65536) continue;
    if ($m[0] !== $last + 1) continue;
    if (count($queue) >= MAX_QUEUE) return false;
    $queue[] = [$m[0], $m[1]]; $last = $m[0];
  }
  return true;
}
function acked($queue, $ack) { return array_values(array_filter($queue, function ($m) use ($ack) { return $m[0] > $ack; })); }
function save($fh, $r) {
  $t = GUARD . json_encode($r, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  if (strlen($t) > MAX_FILE) { flock($fh, LOCK_UN); fail('full', 503); }
  rewind($fh); ftruncate($fh, 0); fwrite($fh, $t); fflush($fh); flock($fh, LOCK_UN); fclose($fh);
}

if ($op === 'host') {
  $boot = isset($in['boot']) ? $in['boot'] : null;
  if (!token($boot)) fail('bad', 400);
  if (is_array($r) && $r['hk'] !== $key && $now - $r['seen'] < 120) fail('taken');
  if (!is_array($r) || $r['hk'] !== $key) $r = ['hk' => $key, 'boot' => '', 'seen' => 0, 'c' => []];
  /* only a page's first request may take the room over, so an old tab cannot throw players out */
  if ($r['boot'] !== '' && $r['boot'] !== $boot && (empty($in['new']) || !empty($in['bye']))) { flock($fh, LOCK_UN); fail('taken'); }
  if ($r['boot'] !== $boot) { $r['boot'] = $boot; $r['c'] = []; }   // the host's page restarted: everyone rejoins
  $r['seen'] = $now;
  if (!empty($in['bye'])) { $r['seen'] = 0; $r['boot'] = ''; $r['c'] = []; save($fh, $r); out(['ok' => 1, 'conns' => new stdClass]); }
  foreach (isset($in['drop']) && is_array($in['drop']) ? $in['drop'] : [] as $id) if (is_string($id) && isset($r['c'][$id])) $r['c'][$id]['shut'] = $now;
  $res = [];
  foreach ($r['c'] as $id => $c) {
    $mine = isset($in['conns'][$id]) && is_array($in['conns'][$id]) ? $in['conns'][$id] : [];
    $c['up'] = acked($c['up'], num(isset($mine['ack']) ? $mine['ack'] : 0));
    if (!take($c['down'], $c['dl'], isset($mine['send']) ? $mine['send'] : null)) $c['shut'] = $now;
    $gone = $c['bye'] || $c['shut'] || $now - $c['seen'] > GUEST_GONE;
    if ($gone && !$c['shut']) $c['shut'] = $now;
    $res[$id] = ['got' => $c['dl'], 'msgs' => $c['up']] + ($gone ? ['gone' => 1] : []);
    $r['c'][$id] = $c;
    if ($c['shut'] && $now - $c['shut'] > 60) unset($r['c'][$id]);
  }
  save($fh, $r);
  out(['ok' => 1, 'conns' => $res ? $res : new stdClass]);
}

if ($op === 'guest') {
  $id = isset($in['id']) ? $in['id'] : null;
  if (!token($id)) fail('bad', 400);
  if (!is_array($r) || $now - $r['seen'] > HOST_GONE) { flock($fh, LOCK_UN); fail('noroom'); }
  if (!isset($r['c'][$id])) {
    if (empty($in['new'])) { flock($fh, LOCK_UN); fail('closed'); }
    $live = 0; foreach ($r['c'] as $c) if (!$c['shut']) $live++;
    if ($live >= MAX_CONNS || count($r['c']) >= 40) { flock($fh, LOCK_UN); fail('full'); }
    $r['c'][$id] = ['k' => $key, 'seen' => $now, 'up' => [], 'ul' => 0, 'down' => [], 'dl' => 0, 'bye' => 0, 'shut' => 0];
  }
  $c = $r['c'][$id];
  if ($c['k'] !== $key || ($c['shut'] && $now - $c['shut'] > 3) || ($c['shut'] && !$c['down'])) { flock($fh, LOCK_UN); fail('closed'); }
  $c['seen'] = $now;
  $c['down'] = acked($c['down'], num(isset($in['ack']) ? $in['ack'] : 0));
  if (!take($c['up'], $c['ul'], isset($in['send']) ? $in['send'] : null)) $c['shut'] = $now;
  if (!empty($in['bye'])) $c['bye'] = 1;
  $r['c'][$id] = $c;
  save($fh, $r);
  out(['ok' => 1, 'got' => $c['ul'], 'msgs' => $c['down']]);
}
flock($fh, LOCK_UN);
fail('bad', 400);
