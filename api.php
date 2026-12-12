<?php
/**
 * LIVEGO - Online REST API Backend (api.php) v2.0.0
 * Fitur: Login/Daftar Online lintas perangkat (Bearer Token), Live Streaming & Live Chat,
 * Kreator/Artis, Gift Coin (Rp 100/Coin), Deposit Coin (50/100/300/500),
 * Upload Foto Profil (hingga 1 GB), dan Chat Antar Profil (DM).
 */

declare(strict_types=1);

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-LiveGo-Token');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

date_default_timezone_set('Asia/Jakarta');

define('LIVEGO_VERSION', '3.0.0');
define('DATA_DIR', __DIR__ . '/data');
define('UPLOAD_DIR', __DIR__ . '/uploads/avatars');
define('DB_FILE', DATA_DIR . '/livego_db.json');
define('MAX_PHOTO_BYTES', 1073741824); // 1 GB

function json_out(array $payload, int $status = 200): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_error(string $message, int $status = 400, array $extra = []): void {
    json_out(array_merge(['ok' => false, 'error' => $message], $extra), $status);
}

function get_json_input(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) {
        return $_POST ?: [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : ($_POST ?: []);
}

function get_auth_token(): string {
    $headers = function_exists('getallheaders') ? getallheaders() : [];
    $auth = '';
    foreach ($headers as $k => $v) {
        $lk = strtolower((string)$k);
        if ($lk === 'authorization') {
            $auth = trim((string)$v);
        } elseif ($lk === 'x-livego-token' && !$auth) {
            $auth = trim((string)$v);
        }
    }
    if (!$auth && isset($_SERVER['HTTP_AUTHORIZATION'])) {
        $auth = trim((string)$_SERVER['HTTP_AUTHORIZATION']);
    }
    if (!$auth && isset($_SERVER['HTTP_X_LIVEGO_TOKEN'])) {
        $auth = trim((string)$_SERVER['HTTP_X_LIVEGO_TOKEN']);
    }
    if (!$auth && isset($_GET['token'])) {
        $auth = trim((string)$_GET['token']);
    }
    if (stripos($auth, 'Bearer ') === 0) {
        return trim(substr($auth, 7));
    }
    return $auth;
}

function now_iso(): string {
    return date('Y-m-d H:i:s');
}

function clean_str(?string $v, int $max = 500): string {
    $v = trim((string)($v ?? ''));
    if (mb_strlen($v) > $max) {
        $v = mb_substr($v, 0, $max);
    }
    return $v;
}

// --- Katalog Gift: HANYA COIN SAJA (1 Coin = Rp 100) ---
function get_gift_catalog(): array {
    return [
        ['id' => 'coin', 'name' => 'Coin', 'category' => 'coin', 'price' => 1, 'price_idr' => 100, 'effect' => 'sparkle', 'desc' => 'Saweran Coin LIVEGO (Rp 100 / Coin)'],
    ];
}

// --- Paket Deposit Coin: 50, 100, 300, 500 (1 Coin = Rp 100) ---
function get_deposit_packages(): array {
    return [
        ['id' => 'pkg_50',  'coins' => 50,  'bonus' => 0, 'price_idr' => 5000,  'label' => '50 Coin'],
        ['id' => 'pkg_100', 'coins' => 100, 'bonus' => 0, 'price_idr' => 10000, 'label' => '100 Coin'],
        ['id' => 'pkg_300', 'coins' => 300, 'bonus' => 0, 'price_idr' => 30000, 'label' => '300 Coin'],
        ['id' => 'pkg_500', 'coins' => 500, 'bonus' => 0, 'price_idr' => 50000, 'label' => '500 Coin'],
    ];
}

function get_payment_methods(): array {
    return [
        ['id' => 'qris',    'name' => 'QRIS Instan',        'type' => 'QRIS',     'desc' => 'Scan dari semua aplikasi pembayaran'],
        ['id' => 'dana',    'name' => 'DANA',               'type' => 'E-Wallet', 'desc' => 'Otomatis masuk dalam hitungan detik'],
        ['id' => 'gopay',   'name' => 'GoPay',              'type' => 'E-Wallet', 'desc' => 'Praktis tanpa biaya admin tambahan'],
        ['id' => 'ovo',     'name' => 'OVO',                'type' => 'E-Wallet', 'desc' => 'Pembayaran instan via OVO Cash'],
        ['id' => 'bca',     'name' => 'BCA Virtual Account','type' => 'Bank',     'desc' => 'Transfer VA BCA 24 jam'],
        ['id' => 'mandiri', 'name' => 'Mandiri VA',         'type' => 'Bank',     'desc' => 'Transfer VA Bank Mandiri'],
    ];
}

// --- Seed Data Awal (Sederhana, tanpa bio panjang & kategori) ---
function create_seed_db(): array {
    $demoPass = password_hash('livego123', PASSWORD_DEFAULT);
    $now = now_iso();
    return [
        'meta' => ['version' => LIVEGO_VERSION, 'created_at' => $now],
        'seq'  => ['users' => 6, 'rooms' => 5, 'live_msgs' => 8, 'dms' => 4, 'tx' => 2],
        'users' => [
            [
                'id' => 1,
                'username' => 'nadia_kirana',
                'display_name' => 'Nadia Kirana',
                'email' => 'nadia@livego.id',
                'password_hash' => $demoPass,
                'role' => 'creator',
                'location' => 'Bandung, ID',
                'avatar_url' => 'assets/img/live_music.jpg',
                'avatar_color' => '#FF3358',
                'verified' => true,
                'coins' => 500,
                'earned_coins' => 1850,
                'is_live' => true,
                'followers' => [2, 3, 4, 5],
                'following' => [2, 3],
                'created_at' => $now,
            ],
            [
                'id' => 2,
                'username' => 'rafa_pratama',
                'display_name' => 'Rafa Pratama',
                'email' => 'rafa@livego.id',
                'password_hash' => $demoPass,
                'role' => 'creator',
                'location' => 'Jakarta, ID',
                'avatar_url' => 'assets/img/live_gaming.jpg',
                'avatar_color' => '#0EA5E9',
                'verified' => true,
                'coins' => 300,
                'earned_coins' => 1290,
                'is_live' => true,
                'followers' => [1, 3, 5],
                'following' => [1, 4],
                'created_at' => $now,
            ],
            [
                'id' => 3,
                'username' => 'dimas_saputra',
                'display_name' => 'Dimas Saputra',
                'email' => 'dimas@livego.id',
                'password_hash' => $demoPass,
                'role' => 'creator',
                'location' => 'Jakarta, ID',
                'avatar_url' => 'assets/img/live_talkshow.jpg',
                'avatar_color' => '#F59E0B',
                'verified' => true,
                'coins' => 350,
                'earned_coins' => 960,
                'is_live' => true,
                'followers' => [1, 2, 4, 5],
                'following' => [1],
                'created_at' => $now,
            ],
            [
                'id' => 4,
                'username' => 'clara_wijaya',
                'display_name' => 'Clara Wijaya',
                'email' => 'clara@livego.id',
                'password_hash' => $demoPass,
                'role' => 'creator',
                'location' => 'Surabaya, ID',
                'avatar_url' => 'assets/img/live_dance.jpg',
                'avatar_color' => '#10B981',
                'verified' => true,
                'coins' => 250,
                'earned_coins' => 1420,
                'is_live' => true,
                'followers' => [1, 2, 3, 5],
                'following' => [1, 3],
                'created_at' => $now,
            ],
            [
                'id' => 5,
                'username' => 'demo_user',
                'display_name' => 'Budi Santoso',
                'email' => 'demo@livego.id',
                'password_hash' => $demoPass,
                'role' => 'viewer',
                'location' => 'Yogyakarta, ID',
                'avatar_url' => '',
                'avatar_color' => '#FF6B35',
                'verified' => false,
                'coins' => 500,
                'earned_coins' => 0,
                'is_live' => false,
                'followers' => [1],
                'following' => [1, 2, 3, 4],
                'created_at' => $now,
            ],
        ],
        'sessions' => [],
        'rooms' => [
            ['id' => 1, 'host_id' => 1, 'title' => 'Akustik Malam & Request Lagu', 'description' => 'Ngobrol santai sambil request lagu favorit malam ini.', 'thumbnail' => 'assets/img/live_music.jpg',    'viewers' => 128, 'total_gifts' => 450, 'status' => 'live', 'started_at' => $now],
            ['id' => 2, 'host_id' => 2, 'title' => 'Mabar Santai Bareng Penonton', 'description' => 'Yuk ikut mabar dan sapa di kolom live chat.',         'thumbnail' => 'assets/img/live_gaming.jpg',   'viewers' => 94,  'total_gifts' => 310, 'status' => 'live', 'started_at' => $now],
            ['id' => 3, 'host_id' => 3, 'title' => 'Ngobrol Seru & Tanya Jawab',   'description' => 'Diskusi bebas dan sapa teman baru di LIVEGO.',       'thumbnail' => 'assets/img/live_talkshow.jpg', 'viewers' => 62,  'total_gifts' => 240, 'status' => 'live', 'started_at' => $now],
            ['id' => 4, 'host_id' => 4, 'title' => 'Latihan Koreo & Dance Live',   'description' => 'Tonton latihan koreo baru dan kasih semangat!',      'thumbnail' => 'assets/img/live_dance.jpg',    'viewers' => 83,  'total_gifts' => 390, 'status' => 'live', 'started_at' => $now],
        ],
        'live_messages' => [
            ['id' => 1, 'room_id' => 1, 'user_id' => 1, 'type' => 'chat', 'content' => 'Halo semua! Selamat datang di live aku.', 'gift' => null, 'created_at' => $now],
            ['id' => 2, 'room_id' => 1, 'user_id' => 5, 'type' => 'chat', 'content' => 'Halo kak Nadia!', 'gift' => null, 'created_at' => $now],
            ['id' => 3, 'room_id' => 1, 'user_id' => 3, 'type' => 'gift', 'content' => 'mengirim 10 Coin (Rp 1.000)', 'gift' => ['id' => 'coin', 'name' => 'Coin', 'qty' => 10, 'total_coins' => 10, 'total_idr' => 1000, 'effect' => 'sparkle'], 'created_at' => $now],
            ['id' => 4, 'room_id' => 2, 'user_id' => 2, 'type' => 'chat', 'content' => 'Halo teman-teman, yuk ngobrol di live chat!', 'gift' => null, 'created_at' => $now],
            ['id' => 5, 'room_id' => 3, 'user_id' => 3, 'type' => 'chat', 'content' => 'Selamat malam semuanya!', 'gift' => null, 'created_at' => $now],
            ['id' => 6, 'room_id' => 4, 'user_id' => 4, 'type' => 'chat', 'content' => 'Hai semua, terima kasih sudah mampir!', 'gift' => null, 'created_at' => $now],
        ],
        'dms' => [
            ['id' => 1, 'from_id' => 1, 'to_id' => 5, 'content' => 'Halo Budi, makasih sudah mampir di live!', 'read' => false, 'created_at' => $now],
            ['id' => 2, 'from_id' => 2, 'to_id' => 5, 'content' => 'Halo bro, nanti malam mampir live ya!', 'read' => false, 'created_at' => $now],
            ['id' => 3, 'from_id' => 5, 'to_id' => 1, 'content' => 'Sama-sama kak Nadia!', 'read' => true, 'created_at' => $now],
        ],
        'transactions' => [
            ['id' => 1, 'user_id' => 5, 'type' => 'deposit', 'amount_coins' => 500, 'amount_idr' => 50000, 'method' => 'QRIS Instan', 'invoice' => 'INV-LG-20260001', 'note' => 'Deposit 500 Coin (Rp 50.000)', 'created_at' => $now],
        ],
    ];
}

function with_db(callable $fn, bool $write = false) {
    if (!is_dir(DATA_DIR)) {
        @mkdir(DATA_DIR, 0775, true);
    }
    $fp = fopen(DB_FILE, 'c+');
    if (!$fp) {
        json_error('Gagal membuka penyimpanan data server.', 500);
    }
    flock($fp, $write ? LOCK_EX : LOCK_SH);
    rewind($fp);
    $raw = stream_get_contents($fp);
    $db = $raw ? json_decode($raw, true) : null;

    if (!is_array($db) || !isset($db['users'])) {
        if (!$write) {
            flock($fp, LOCK_UN);
            flock($fp, LOCK_EX);
            rewind($fp);
            $raw2 = stream_get_contents($fp);
            $db = $raw2 ? json_decode($raw2, true) : null;
        }
        if (!is_array($db) || !isset($db['users'])) {
            $db = create_seed_db();
            ftruncate($fp, 0);
            rewind($fp);
            fwrite($fp, json_encode($db, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
            fflush($fp);
        }
    }

    $result = $fn($db);

    if ($write) {
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, json_encode($db, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        fflush($fp);
    }

    flock($fp, LOCK_UN);
    fclose($fp);
    return $result;
}

function public_user(array $u, ?int $viewerId = null): array {
    $followers = $u['followers'] ?? [];
    $following = $u['following'] ?? [];
    return [
        'id' => (int)$u['id'],
        'username' => $u['username'],
        'display_name' => $u['display_name'],
        'email' => $viewerId === (int)$u['id'] ? ($u['email'] ?? '') : '',
        'role' => $u['role'] ?? 'viewer',
        'location' => $u['location'] ?? 'Indonesia',
        'avatar_url' => $u['avatar_url'] ?? '',
        'avatar_color' => $u['avatar_color'] ?? '#FF3358',
        'verified' => (bool)($u['verified'] ?? false),
        'coins' => $viewerId === (int)$u['id'] ? (int)($u['coins'] ?? 0) : null,
        'earned_coins' => (int)($u['earned_coins'] ?? 0),
        'is_live' => (bool)($u['is_live'] ?? false),
        'followers_count' => count($followers),
        'following_count' => count($following),
        'is_following' => $viewerId ? in_array($viewerId, $followers, true) : false,
        'created_at' => $u['created_at'] ?? '',
    ];
}

function find_user_by_id(array &$db, int $id): ?array {
    foreach ($db['users'] as $u) {
        if ((int)$u['id'] === $id) return $u;
    }
    return null;
}

function find_user_index(array &$db, int $id): int {
    foreach ($db['users'] as $idx => $u) {
        if ((int)$u['id'] === $id) return $idx;
    }
    return -1;
}

function resolve_auth_user(array &$db): ?array {
    $token = get_auth_token();
    if (!$token || !isset($db['sessions'][$token])) return null;
    $uid = (int)($db['sessions'][$token]['user_id'] ?? 0);
    return find_user_by_id($db, $uid);
}

function require_auth(array &$db): array {
    $u = resolve_auth_user($db);
    if (!$u) json_error('Silakan login terlebih dahulu.', 401);
    return $u;
}

$action = $_GET['action'] ?? $_POST['action'] ?? 'ping';
$method = $_SERVER['REQUEST_METHOD'];

switch ($action) {
    case 'ping': {
        $info = with_db(function (array &$db) {
            $liveCount = 0;
            foreach ($db['rooms'] as $r) {
                if (($r['status'] ?? '') === 'live') $liveCount++;
            }
            return [
                'ok' => true,
                'app' => 'LIVEGO',
                'version' => LIVEGO_VERSION,
                'users_count' => count($db['users']),
                'live_rooms_count' => $liveCount,
            ];
        }, false);
        json_out($info);
        break;
    }

    case 'register': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $username = strtolower(preg_replace('/[^a-zA-Z0-9_]/', '', (string)($in['username'] ?? '')));
        $displayName = clean_str($in['display_name'] ?? '', 60);
        $email = strtolower(clean_str($in['email'] ?? '', 120));
        $password = (string)($in['password'] ?? '');
        $role = ($in['role'] ?? 'viewer') === 'creator' ? 'creator' : 'viewer';

        if (strlen($username) < 3 || strlen($username) > 24) json_error('Username harus 3–24 karakter.');
        if (strlen($displayName) < 2) json_error('Nama tampilan minimal 2 karakter.');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) json_error('Format email tidak valid.');
        if (strlen($password) < 6) json_error('Password minimal 6 karakter.');

        $res = with_db(function (array &$db) use ($username, $displayName, $email, $password, $role) {
            foreach ($db['users'] as $u) {
                if (strtolower($u['username']) === $username) json_error('Username sudah dipakai.', 409);
                if (strtolower($u['email']) === $email) json_error('Email sudah terdaftar.', 409);
            }

            $colors = ['#FF3358', '#F59E0B', '#10B981', '#0EA5E9', '#FF6B35'];
            $newId = (int)($db['seq']['users'] ?? count($db['users']) + 1);
            $db['seq']['users'] = $newId + 1;
            $now = now_iso();

            $newUser = [
                'id' => $newId,
                'username' => $username,
                'display_name' => $displayName,
                'email' => $email,
                'password_hash' => password_hash($password, PASSWORD_DEFAULT),
                'role' => $role,
                'location' => 'Indonesia',
                'avatar_url' => '',
                'avatar_color' => $colors[$newId % count($colors)],
                'verified' => false,
                'coins' => 50,
                'earned_coins' => 0,
                'is_live' => false,
                'followers' => [],
                'following' => [1],
                'created_at' => $now,
            ];
            $db['users'][] = $newUser;

            $token = bin2hex(random_bytes(32));
            $db['sessions'][$token] = ['user_id' => $newId, 'created_at' => $now];

            return [
                'ok' => true,
                'token' => $token,
                'user' => public_user($newUser, $newId),
                'message' => 'Akun berhasil dibuat! Bonus 50 Coin.',
            ];
        }, true);

        json_out($res, 201);
        break;
    }

    case 'login': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $identifier = strtolower(trim((string)($in['identifier'] ?? $in['username'] ?? $in['email'] ?? '')));
        $password = (string)($in['password'] ?? '');

        if (!$identifier || !$password) json_error('Masukkan username/email dan password.');

        $res = with_db(function (array &$db) use ($identifier, $password) {
            $found = null;
            foreach ($db['users'] as $u) {
                if (strtolower($u['username']) === $identifier || strtolower($u['email']) === $identifier) {
                    $found = $u;
                    break;
                }
            }
            if (!$found || !password_verify($password, $found['password_hash'])) {
                json_error('Username/email atau password salah.', 401);
            }

            $token = bin2hex(random_bytes(32));
            $db['sessions'][$token] = ['user_id' => (int)$found['id'], 'created_at' => now_iso()];

            return [
                'ok' => true,
                'token' => $token,
                'user' => public_user($found, (int)$found['id']),
                'message' => 'Login berhasil! Selamat datang, ' . $found['display_name'] . '.',
            ];
        }, true);

        json_out($res);
        break;
    }

    case 'logout': {
        $token = get_auth_token();
        if ($token) {
            with_db(function (array &$db) use ($token) {
                unset($db['sessions'][$token]);
            }, true);
        }
        json_out(['ok' => true, 'message' => 'Berhasil keluar dari sesi.']);
        break;
    }

    case 'me': {
        $res = with_db(function (array &$db) {
            $me = resolve_auth_user($db);
            if (!$me) return ['ok' => true, 'authenticated' => false, 'user' => null, 'unread_dms' => 0];
            $unread = 0;
            foreach ($db['dms'] as $m) {
                if ((int)$m['to_id'] === (int)$me['id'] && empty($m['read'])) $unread++;
            }
            return ['ok' => true, 'authenticated' => true, 'user' => public_user($me, (int)$me['id']), 'unread_dms' => $unread];
        }, false);
        json_out($res);
        break;
    }

    case 'sync': {
        $res = with_db(function (array &$db) {
            $me = resolve_auth_user($db);
            $liveCount = 0;
            foreach ($db['rooms'] as $r) {
                if (($r['status'] ?? '') === 'live') $liveCount++;
            }
            $unread = 0;
            if ($me) {
                foreach ($db['dms'] as $m) {
                    if ((int)$m['to_id'] === (int)$me['id'] && empty($m['read'])) $unread++;
                }
            }
            return [
                'ok' => true,
                'version' => LIVEGO_VERSION,
                'live_rooms_count' => $liveCount,
                'users_count' => count($db['users']),
                'authenticated' => $me !== null,
                'user' => $me ? public_user($me, (int)$me['id']) : null,
                'unread_dms' => $unread,
            ];
        }, false);
        json_out($res);
        break;
    }

    case 'creators': {
        $q = strtolower(clean_str($_GET['q'] ?? '', 80));
        $res = with_db(function (array &$db) use ($q) {
            $me = resolve_auth_user($db);
            $viewerId = $me ? (int)$me['id'] : null;

            $liveRoomByHost = [];
            foreach ($db['rooms'] as $r) {
                if (($r['status'] ?? '') === 'live') $liveRoomByHost[(int)$r['host_id']] = $r;
            }

            $list = [];
            foreach ($db['users'] as $u) {
                if ($q) {
                    $hay = strtolower(($u['display_name'] ?? '') . ' ' . ($u['username'] ?? '') . ' ' . ($u['location'] ?? ''));
                    if (strpos($hay, $q) === false) continue;
                }
                $pu = public_user($u, $viewerId);
                $room = $liveRoomByHost[(int)$u['id']] ?? null;
                $pu['is_live'] = $room !== null;
                $pu['live_room_id'] = $room ? (int)$room['id'] : null;
                $pu['live_viewers'] = $room ? (int)$room['viewers'] : 0;
                $list[] = $pu;
            }
            usort($list, fn($a, $b) => ($b['is_live'] <=> $a['is_live']) ?: ($b['followers_count'] <=> $a['followers_count']));
            return ['ok' => true, 'creators' => $list];
        }, false);
        json_out($res);
        break;
    }

    case 'users': {
        $q = strtolower(clean_str($_GET['q'] ?? '', 80));
        $res = with_db(function (array &$db) use ($q) {
            $me = resolve_auth_user($db);
            $viewerId = $me ? (int)$me['id'] : null;
            $out = [];
            foreach ($db['users'] as $u) {
                if ($q && strpos(strtolower(($u['display_name'] ?? '') . ' ' . ($u['username'] ?? '')), $q) === false) continue;
                $out[] = public_user($u, $viewerId);
            }
            return ['ok' => true, 'users' => $out];
        }, false);
        json_out($res);
        break;
    }

    case 'profile_get': {
        $uid = (int)($_GET['user_id'] ?? 0);
        $uname = strtolower(clean_str($_GET['username'] ?? $_GET['ref'] ?? '', 40));
        $res = with_db(function (array &$db) use ($uid, $uname) {
            $me = resolve_auth_user($db);
            $viewerId = $me ? (int)$me['id'] : null;
            $target = null;
            foreach ($db['users'] as $u) {
                if (($uid && (int)$u['id'] === $uid) || ($uname && strtolower($u['username']) === $uname)) {
                    $target = $u;
                    break;
                }
            }
            if (!$target) json_error('Profil akun tidak ditemukan.', 404);

            $liveRoom = null;
            foreach ($db['rooms'] as $r) {
                if ((int)$r['host_id'] === (int)$target['id'] && ($r['status'] ?? '') === 'live') {
                    $liveRoom = $r;
                    break;
                }
            }
            return ['ok' => true, 'profile' => public_user($target, $viewerId), 'live_room' => $liveRoom];
        }, false);
        json_out($res);
        break;
    }

    case 'profile_update': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $res = with_db(function (array &$db) use ($in) {
            $me = require_auth($db);
            $idx = find_user_index($db, (int)$me['id']);
            if ($idx < 0) json_error('Akun tidak ditemukan.', 404);

            if (isset($in['display_name'])) {
                $dn = clean_str($in['display_name'], 60);
                if (strlen($dn) < 2) json_error('Nama tampilan minimal 2 karakter.');
                $db['users'][$idx]['display_name'] = $dn;
            }
            if (isset($in['location'])) {
                $db['users'][$idx]['location'] = clean_str($in['location'], 60) ?: 'Indonesia';
            }
            if (isset($in['role']) && in_array($in['role'], ['viewer', 'creator'], true)) {
                $db['users'][$idx]['role'] = $in['role'];
            }
            return ['ok' => true, 'user' => public_user($db['users'][$idx], (int)$me['id']), 'message' => 'Profil berhasil diperbarui.'];
        }, true);
        json_out($res);
        break;
    }

    // Upload Foto Profil (mendukung file hingga 1 GB)
    case 'profile_photo_upload': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $res = with_db(function (array &$db) {
            $me = require_auth($db);
            $idx = find_user_index($db, (int)$me['id']);
            if ($idx < 0) json_error('Akun tidak ditemukan.', 404);

            if (!isset($_FILES['photo']) || $_FILES['photo']['error'] !== UPLOAD_ERR_OK) {
                json_error('File foto tidak ditemukan atau gagal diunggah.');
            }
            $file = $_FILES['photo'];
            if ((int)$file['size'] > MAX_PHOTO_BYTES) {
                json_error('Ukuran foto melebihi batas maksimal 1 GB.');
            }

            $finfo = finfo_open(FILEINFO_MIME_TYPE);
            $mime = $finfo ? finfo_file($finfo, $file['tmp_name']) : ($file['type'] ?? '');
            if ($finfo) finfo_close($finfo);

            $allowed = [
                'image/jpeg' => 'jpg',
                'image/png'  => 'png',
                'image/webp' => 'webp',
                'image/gif'  => 'gif',
            ];
            if (!isset($allowed[$mime])) {
                json_error('Format file harus berupa gambar (JPG, PNG, WEBP, atau GIF).');
            }

            if (!is_dir(UPLOAD_DIR)) {
                @mkdir(UPLOAD_DIR, 0775, true);
            }
            $ext = $allowed[$mime];
            $filename = 'avatar_' . (int)$me['id'] . '_' . time() . '.' . $ext;
            $dest = UPLOAD_DIR . '/' . $filename;
            if (!move_uploaded_file($file['tmp_name'], $dest)) {
                json_error('Gagal menyimpan foto profil ke server.', 500);
            }

            $publicUrl = 'uploads/avatars/' . $filename;
            $db['users'][$idx]['avatar_url'] = $publicUrl;

            return [
                'ok' => true,
                'avatar_url' => $publicUrl,
                'user' => public_user($db['users'][$idx], (int)$me['id']),
                'message' => 'Foto profil berhasil diunggah!',
            ];
        }, true);
        json_out($res, 201);
        break;
    }

    case 'follow_toggle': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $targetId = (int)($in['target_user_id'] ?? 0);
        $res = with_db(function (array &$db) use ($targetId) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            if ($targetId <= 0 || $targetId === $myId) json_error('Target akun tidak valid.');
            $myIdx = find_user_index($db, $myId);
            $tIdx = find_user_index($db, $targetId);
            if ($tIdx < 0) json_error('Akun tidak ditemukan.', 404);

            $followers = $db['users'][$tIdx]['followers'] ?? [];
            $following = $db['users'][$myIdx]['following'] ?? [];
            if (in_array($myId, $followers, true)) {
                $followers = array_values(array_filter($followers, fn($id) => (int)$id !== $myId));
                $following = array_values(array_filter($following, fn($id) => (int)$id !== $targetId));
                $nowFollowing = false;
            } else {
                $followers[] = $myId;
                if (!in_array($targetId, $following, true)) $following[] = $targetId;
                $nowFollowing = true;
            }
            $db['users'][$tIdx]['followers'] = $followers;
            $db['users'][$myIdx]['following'] = $following;
            return ['ok' => true, 'is_following' => $nowFollowing, 'followers_count' => count($followers)];
        }, true);
        json_out($res);
        break;
    }

    case 'live_list': {
        $res = with_db(function (array &$db) {
            $me = resolve_auth_user($db);
            $viewerId = $me ? (int)$me['id'] : null;
            $rooms = [];
            foreach ($db['rooms'] as $r) {
                if (($r['status'] ?? '') !== 'live') continue;
                $host = find_user_by_id($db, (int)$r['host_id']);
                if (!$host) continue;
                $rooms[] = array_merge($r, ['host' => public_user($host, $viewerId)]);
            }
            usort($rooms, fn($a, $b) => (int)$b['viewers'] <=> (int)$a['viewers']);
            return ['ok' => true, 'rooms' => $rooms];
        }, false);
        json_out($res);
        break;
    }

    // Mulai Live dengan Judul Live & Description Live
    case 'live_start': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $title = clean_str($in['title'] ?? '', 100);
        $description = clean_str($in['description'] ?? '', 260);
        if (strlen($title) < 2) json_error('Judul Live minimal 2 karakter.');

        $res = with_db(function (array &$db) use ($title, $description) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            $myIdx = find_user_index($db, $myId);

            foreach ($db['rooms'] as &$r) {
                if ((int)$r['host_id'] === $myId && ($r['status'] ?? '') === 'live') {
                    $r['status'] = 'ended';
                }
            }
            unset($r);

            $roomId = (int)($db['seq']['rooms'] ?? count($db['rooms']) + 1);
            $db['seq']['rooms'] = $roomId + 1;
            $now = now_iso();

            $room = [
                'id' => $roomId,
                'host_id' => $myId,
                'title' => $title,
                'description' => $description,
                'thumbnail' => $me['avatar_url'] ?: 'assets/img/live_talkshow.jpg',
                'viewers' => 1,
                'total_gifts' => 0,
                'status' => 'live',
                'started_at' => $now,
            ];
            $db['rooms'][] = $room;
            $db['users'][$myIdx]['is_live'] = true;
            $db['users'][$myIdx]['role'] = 'creator';

            $msgId = (int)($db['seq']['live_msgs'] ?? 1);
            $db['seq']['live_msgs'] = $msgId + 1;
            $db['live_messages'][] = [
                'id' => $msgId,
                'room_id' => $roomId,
                'user_id' => $myId,
                'type' => 'system',
                'content' => $me['display_name'] . ' memulai siaran LIVE!',
                'gift' => null,
                'created_at' => $now,
            ];

            return [
                'ok' => true,
                'room' => array_merge($room, ['host' => public_user($db['users'][$myIdx], $myId)]),
                'message' => 'Siaran LIVE aktif!',
            ];
        }, true);
        json_out($res, 201);
        break;
    }

    case 'live_end': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $roomId = (int)($in['room_id'] ?? 0);
        $res = with_db(function (array &$db) use ($roomId) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            foreach ($db['rooms'] as &$r) {
                if ((int)$r['host_id'] === $myId && ($roomId === 0 || (int)$r['id'] === $roomId) && ($r['status'] ?? '') === 'live') {
                    $r['status'] = 'ended';
                }
            }
            unset($r);
            $myIdx = find_user_index($db, $myId);
            if ($myIdx >= 0) $db['users'][$myIdx]['is_live'] = false;
            return ['ok' => true, 'message' => 'Siaran LIVE telah diakhiri.'];
        }, true);
        json_out($res);
        break;
    }

    case 'live_detail': {
        $roomId = (int)($_GET['room_id'] ?? 0);
        $sinceId = (int)($_GET['since_id'] ?? 0);
        if ($roomId <= 0) json_error('room_id tidak valid.');

        $res = with_db(function (array &$db) use ($roomId, $sinceId) {
            $me = resolve_auth_user($db);
            $viewerId = $me ? (int)$me['id'] : null;

            $room = null;
            foreach ($db['rooms'] as $r) {
                if ((int)$r['id'] === $roomId) { $room = $r; break; }
            }
            if (!$room) json_error('Ruang live tidak ditemukan.', 404);

            $host = find_user_by_id($db, (int)$room['host_id']);
            $msgs = [];
            foreach ($db['live_messages'] as $m) {
                if ((int)$m['room_id'] === $roomId && (int)$m['id'] > $sinceId) {
                    $sender = find_user_by_id($db, (int)$m['user_id']);
                    $msgs[] = [
                        'id' => (int)$m['id'],
                        'room_id' => (int)$m['room_id'],
                        'type' => $m['type'],
                        'content' => $m['content'],
                        'gift' => $m['gift'] ?? null,
                        'created_at' => $m['created_at'],
                        'user' => $sender ? public_user($sender, $viewerId) : null,
                    ];
                }
            }
            return ['ok' => true, 'room' => array_merge($room, ['host' => $host ? public_user($host, $viewerId) : null]), 'messages' => array_slice($msgs, -80)];
        }, false);
        json_out($res);
        break;
    }

    case 'live_chat_send': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $roomId = (int)($in['room_id'] ?? 0);
        $content = clean_str($in['content'] ?? '', 300);
        if ($roomId <= 0 || !$content) json_error('Pesan tidak boleh kosong.');

        $res = with_db(function (array &$db) use ($roomId, $content) {
            $me = require_auth($db);
            $foundRoom = false;
            foreach ($db['rooms'] as $r) {
                if ((int)$r['id'] === $roomId && ($r['status'] ?? '') === 'live') { $foundRoom = true; break; }
            }
            if (!$foundRoom) json_error('Ruang live sudah berakhir.', 404);

            $msgId = (int)($db['seq']['live_msgs'] ?? 1);
            $db['seq']['live_msgs'] = $msgId + 1;
            $msg = ['id' => $msgId, 'room_id' => $roomId, 'user_id' => (int)$me['id'], 'type' => 'chat', 'content' => $content, 'gift' => null, 'created_at' => now_iso()];
            $db['live_messages'][] = $msg;
            return ['ok' => true, 'message' => array_merge($msg, ['user' => public_user($me, (int)$me['id'])])];
        }, true);
        json_out($res, 201);
        break;
    }

    case 'gift_catalog': {
        json_out(['ok' => true, 'gifts' => get_gift_catalog(), 'coin_price_idr' => 100]);
        break;
    }

    // Kirim Gift Coin Saja (1 Coin = Rp 100)
    case 'gift_send': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $qty = max(1, min(10000, (int)($in['qty'] ?? $in['coins'] ?? 1)));
        $targetUserId = (int)($in['target_user_id'] ?? 0);
        $roomId = (int)($in['room_id'] ?? 0);
        $note = clean_str($in['note'] ?? '', 120);

        $totalCost = $qty;
        $totalIdr = $qty * 100;

        $res = with_db(function (array &$db) use ($qty, $totalCost, $totalIdr, $targetUserId, $roomId, $note) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            $myIdx = find_user_index($db, $myId);

            if ($targetUserId <= 0 && $roomId > 0) {
                foreach ($db['rooms'] as $r) {
                    if ((int)$r['id'] === $roomId) { $targetUserId = (int)$r['host_id']; break; }
                }
            }
            $tIdx = find_user_index($db, $targetUserId);
            if ($tIdx < 0) json_error('Penerima coin tidak ditemukan.', 404);

            $currentCoins = (int)($db['users'][$myIdx]['coins'] ?? 0);
            if ($currentCoins < $totalCost) {
                json_error('Saldo Coin tidak cukup! Silakan Deposit Coin terlebih dahulu.', 402, ['required' => $totalCost, 'balance' => $currentCoins]);
            }

            $now = now_iso();
            $db['users'][$myIdx]['coins'] = $currentCoins - $totalCost;
            $db['users'][$tIdx]['earned_coins'] = (int)($db['users'][$tIdx]['earned_coins'] ?? 0) + $totalCost;
            $db['users'][$tIdx]['coins'] = (int)($db['users'][$tIdx]['coins'] ?? 0) + $totalCost;
            $targetName = $db['users'][$tIdx]['display_name'];

            $txId = (int)($db['seq']['tx'] ?? 1);
            $db['seq']['tx'] = $txId + 1;
            $idrFormatted = number_format($totalIdr, 0, ',', '.');
            $db['transactions'][] = [
                'id' => $txId,
                'user_id' => $myId,
                'type' => 'gift_sent',
                'amount_coins' => -$totalCost,
                'amount_idr' => $totalIdr,
                'method' => 'Saldo Coin',
                'invoice' => 'COIN-LG-' . str_pad((string)$txId, 6, '0', STR_PAD_LEFT),
                'note' => "Sawer {$qty} Coin (Rp {$idrFormatted}) ke {$targetName}",
                'created_at' => $now,
            ];

            $giftPayload = ['id' => 'coin', 'name' => 'Coin', 'qty' => $qty, 'total_coins' => $totalCost, 'total_idr' => $totalIdr, 'effect' => 'sparkle'];

            $liveMsg = null;
            if ($roomId > 0) {
                foreach ($db['rooms'] as &$r) {
                    if ((int)$r['id'] === $roomId) {
                        $r['total_gifts'] = (int)($r['total_gifts'] ?? 0) + $totalCost;
                        break;
                    }
                }
                unset($r);

                $msgId = (int)($db['seq']['live_msgs'] ?? 1);
                $db['seq']['live_msgs'] = $msgId + 1;
                $text = "mengirim {$qty} Coin (Rp {$idrFormatted})" . ($note ? " — \"{$note}\"" : '');
                $liveMsg = [
                    'id' => $msgId,
                    'room_id' => $roomId,
                    'user_id' => $myId,
                    'type' => 'gift',
                    'content' => $text,
                    'gift' => $giftPayload,
                    'created_at' => $now,
                ];
                $db['live_messages'][] = $liveMsg;
            }

            return [
                'ok' => true,
                'balance' => (int)$db['users'][$myIdx]['coins'],
                'gift' => $giftPayload,
                'live_message' => $liveMsg,
                'message' => "Berhasil mengirim {$qty} Coin (Rp {$idrFormatted}) ke {$targetName}!",
            ];
        }, true);
        json_out($res, 201);
        break;
    }

    case 'deposit_packages': {
        json_out(['ok' => true, 'coin_price_idr' => 100, 'packages' => get_deposit_packages(), 'methods' => get_payment_methods()]);
        break;
    }

    case 'deposit_create': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $pkgId = clean_str($in['package_id'] ?? '', 40);
        $methodId = clean_str($in['payment_method'] ?? 'qris', 40);

        $pkg = null;
        foreach (get_deposit_packages() as $p) {
            if ($p['id'] === $pkgId) { $pkg = $p; break; }
        }
        if (!$pkg) json_error('Paket deposit tidak valid.');

        $pm = null;
        foreach (get_payment_methods() as $m) {
            if ($m['id'] === $methodId) { $pm = $m; break; }
        }
        if (!$pm) json_error('Metode pembayaran tidak valid.');

        $totalCoins = (int)$pkg['coins'];
        $res = with_db(function (array &$db) use ($pkg, $pm, $totalCoins) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            $myIdx = find_user_index($db, $myId);
            $db['users'][$myIdx]['coins'] = (int)($db['users'][$myIdx]['coins'] ?? 0) + $totalCoins;

            $txId = (int)($db['seq']['tx'] ?? 1);
            $db['seq']['tx'] = $txId + 1;
            $invoice = 'INV-LG-' . date('Ymd') . '-' . str_pad((string)$txId, 4, '0', STR_PAD_LEFT);
            $idrFormatted = number_format((int)$pkg['price_idr'], 0, ',', '.');
            $tx = [
                'id' => $txId,
                'user_id' => $myId,
                'type' => 'deposit',
                'amount_coins' => $totalCoins,
                'amount_idr' => (int)$pkg['price_idr'],
                'method' => $pm['name'],
                'invoice' => $invoice,
                'note' => "Deposit {$totalCoins} Coin (Rp {$idrFormatted})",
                'created_at' => now_iso(),
            ];
            $db['transactions'][] = $tx;

            return [
                'ok' => true,
                'balance' => (int)$db['users'][$myIdx]['coins'],
                'transaction' => $tx,
                'message' => "Deposit berhasil! +{$totalCoins} Coin ditambahkan ke saldo kamu.",
            ];
        }, true);
        json_out($res, 201);
        break;
    }

    case 'transactions': {
        $res = with_db(function (array &$db) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            $list = [];
            foreach (array_reverse($db['transactions']) as $tx) {
                if ((int)$tx['user_id'] === $myId) $list[] = $tx;
            }
            return ['ok' => true, 'transactions' => array_slice($list, 0, 50)];
        }, false);
        json_out($res);
        break;
    }

    case 'dm_conversations': {
        $res = with_db(function (array &$db) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            $peers = [];
            foreach ($db['dms'] as $m) {
                $from = (int)$m['from_id'];
                $to = (int)$m['to_id'];
                if ($from !== $myId && $to !== $myId) continue;
                $otherId = $from === $myId ? $to : $from;
                if (!isset($peers[$otherId])) {
                    $otherUser = find_user_by_id($db, $otherId);
                    if (!$otherUser) continue;
                    $peers[$otherId] = [
                        'user' => public_user($otherUser, $myId),
                        'last_message' => $m['content'],
                        'last_time' => $m['created_at'],
                        'last_id' => (int)$m['id'],
                        'unread' => 0,
                    ];
                } else {
                    $peers[$otherId]['last_message'] = $m['content'];
                    $peers[$otherId]['last_time'] = $m['created_at'];
                    $peers[$otherId]['last_id'] = (int)$m['id'];
                }
                if ($to === $myId && empty($m['read'])) $peers[$otherId]['unread']++;
            }
            $list = array_values($peers);
            usort($list, fn($a, $b) => $b['last_id'] <=> $a['last_id']);
            return ['ok' => true, 'conversations' => $list];
        }, false);
        json_out($res);
        break;
    }

    case 'dm_messages': {
        $withUserId = (int)($_GET['with_user_id'] ?? 0);
        if ($withUserId <= 0) json_error('with_user_id tidak valid.');
        $res = with_db(function (array &$db) use ($withUserId) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            $other = find_user_by_id($db, $withUserId);
            if (!$other) json_error('Akun tujuan tidak ditemukan.', 404);
            $msgs = [];
            foreach ($db['dms'] as &$m) {
                $from = (int)$m['from_id'];
                $to = (int)$m['to_id'];
                if (($from === $myId && $to === $withUserId) || ($from === $withUserId && $to === $myId)) {
                    if ($to === $myId && empty($m['read'])) $m['read'] = true;
                    $msgs[] = $m;
                }
            }
            unset($m);
            return ['ok' => true, 'with_user' => public_user($other, $myId), 'messages' => array_slice($msgs, -100)];
        }, true);
        json_out($res);
        break;
    }

    case 'dm_send': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $toId = (int)($in['to_user_id'] ?? 0);
        $content = clean_str($in['content'] ?? '', 600);
        if ($toId <= 0 || !$content) json_error('Pesan tidak boleh kosong.');
        $res = with_db(function (array &$db) use ($toId, $content) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            if ($toId === $myId) json_error('Tidak bisa mengirim pesan ke akun sendiri.');
            if (!find_user_by_id($db, $toId)) json_error('Akun tujuan tidak ditemukan.', 404);
            $id = (int)($db['seq']['dms'] ?? 1);
            $db['seq']['dms'] = $id + 1;
            $dm = ['id' => $id, 'from_id' => $myId, 'to_id' => $toId, 'content' => $content, 'read' => false, 'created_at' => now_iso()];
            $db['dms'][] = $dm;
            return ['ok' => true, 'message' => $dm];
        }, true);
        json_out($res, 201);
        break;
    }

    case 'download_apk': {
        $apkPath = __DIR__ . '/downloads/LIVEGO.apk';
        if (!is_file($apkPath)) {
            json_error('File aplikasi LIVEGO.apk belum tersedia di server.', 404);
        }
        header_remove('Content-Type');
        header('Content-Type: application/vnd.android.package-archive');
        header('Content-Disposition: attachment; filename="LIVEGO.apk"');
        header('Content-Length: ' . filesize($apkPath));
        header('Cache-Control: no-cache');
        readfile($apkPath);
        exit;
    }

    default:
        json_error('Action API tidak dikenali: ' . $action, 404);
}
