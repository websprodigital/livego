<?php
/**
 * LIVEGO - Online REST API Backend (api.php)
 * Mendukung login online lintas perangkat (Bearer Token), Live Chat,
 * Kreator/Artis, Status & Komentar, Gift Coin / Binatang / Saweran,
 * Deposit Koin, Profil Akun, dan Chat Antar Profil (DM).
 *
 * Zero-config storage: otomatis menyimpan data di ./data/livego_db.json
 * dengan file locking (flock) sehingga langsung jalan di hosting PHP mana pun.
 */

declare(strict_types=1);

// --- CORS & Headers (agar bisa diakses dari perangkat/domain manapun termasuk GitHub Pages) ---
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-LiveGo-Token');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

date_default_timezone_set('Asia/Jakarta');

define('LIVEGO_VERSION', '1.0.0');
define('DATA_DIR', __DIR__ . '/data');
define('DB_FILE', DATA_DIR . '/livego_db.json');

// --- Helper JSON Response ---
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

// --- Katalog Gift (Coin, Binatang, Saweran) ---
function get_gift_catalog(): array {
    return [
        // Gift Coin & Saweran
        ['id' => 'koin_emas',     'name' => 'Koin Emas',       'category' => 'coin',    'icon' => '🪙', 'price' => 10,   'effect' => 'sparkle', 'desc' => 'Saweran koin emas cepat'],
        ['id' => 'mawar',         'name' => 'Mawar Merah',     'category' => 'saweran', 'icon' => '🌹', 'price' => 15,   'effect' => 'float',   'desc' => 'Tanda apresiasi hangat'],
        ['id' => 'kopi_santai',   'name' => 'Kopi Susu',       'category' => 'saweran', 'icon' => '☕', 'price' => 25,   'effect' => 'float',   'desc' => 'Traktir ngopi biar semangat live'],
        ['id' => 'tepuk_tangan',  'name' => 'Tepuk Tangan',    'category' => 'saweran', 'icon' => '👏', 'price' => 50,   'effect' => 'burst',   'desc' => 'Sorakan meriah untuk kreator'],
        ['id' => 'mik_emas',      'name' => 'Mikrofon Emas',   'category' => 'saweran', 'icon' => '🎙️', 'price' => 100,  'effect' => 'burst',   'desc' => 'Suara emas panggung live'],
        ['id' => 'roket',         'name' => 'Roket Meluncur',  'category' => 'saweran', 'icon' => '🚀', 'price' => 250,  'effect' => 'banner',  'desc' => 'Bawa room live terbang tinggi'],
        ['id' => 'mobil_sport',   'name' => 'Mobil Sport',     'category' => 'sultan',  'icon' => '🏎️', 'price' => 500,  'effect' => 'mega',    'desc' => 'Saweran mewah masuk panggung'],
        ['id' => 'mahkota',       'name' => 'Mahkota Sultan',  'category' => 'sultan',  'icon' => '👑', 'price' => 1000, 'effect' => 'mega',    'desc' => 'Penghargaan tertinggi penggemar'],
        ['id' => 'istana',        'name' => 'Istana Berlian',  'category' => 'sultan',  'icon' => '🏰', 'price' => 2500, 'effect' => 'mega',    'desc' => 'Gift legendaris LIVEGO'],
        // Gift Binatang
        ['id' => 'kucing_gemoy',  'name' => 'Kucing Gemoy',    'category' => 'binatang','icon' => '🐱', 'price' => 20,   'effect' => 'float',   'desc' => 'Kucing lucu pengirim semangat'],
        ['id' => 'anjing_imut',   'name' => 'Puppy Setia',     'category' => 'binatang','icon' => '🐶', 'price' => 30,   'effect' => 'float',   'desc' => 'Teman setia nonton live'],
        ['id' => 'panda_imut',    'name' => 'Panda Imut',      'category' => 'binatang','icon' => '🐼', 'price' => 60,   'effect' => 'burst',   'desc' => 'Panda gemas favorit penonton'],
        ['id' => 'rubah_api',     'name' => 'Rubah Api',       'category' => 'binatang','icon' => '🦊', 'price' => 120,  'effect' => 'banner',  'desc' => 'Pesona rubah cepat & keren'],
        ['id' => 'elang_emas',    'name' => 'Elang Emas',      'category' => 'binatang','icon' => '🦅', 'price' => 200,  'effect' => 'banner',  'desc' => 'Terbang gagah di atas panggung'],
        ['id' => 'paus_biru',     'name' => 'Paus Biru',       'category' => 'binatang','icon' => '🐳', 'price' => 350,  'effect' => 'mega',    'desc' => 'Lompatan paus spektakuler'],
        ['id' => 'singa_emas',    'name' => 'Singa Emas',      'category' => 'binatang','icon' => '🦁', 'price' => 750,  'effect' => 'mega',    'desc' => 'Auman raja rimba LIVEGO'],
        ['id' => 'naga_langit',   'name' => 'Naga Langit',     'category' => 'binatang','icon' => '🐉', 'price' => 1500, 'effect' => 'mega',    'desc' => 'Naga mitologi penakluk panggung'],
    ];
}

// --- Paket Deposit Koin ---
function get_deposit_packages(): array {
    return [
        ['id' => 'pkg_100',   'coins' => 100,   'bonus' => 0,    'price_idr' => 10000,   'label' => 'Starter'],
        ['id' => 'pkg_300',   'coins' => 300,   'bonus' => 30,   'price_idr' => 29000,   'label' => 'Hemat'],
        ['id' => 'pkg_600',   'coins' => 600,   'bonus' => 80,   'price_idr' => 55000,   'label' => 'Populer'],
        ['id' => 'pkg_1500',  'coins' => 1500,  'bonus' => 250,  'price_idr' => 135000,  'label' => 'Favorit'],
        ['id' => 'pkg_3500',  'coins' => 3500,  'bonus' => 700,  'price_idr' => 300000,  'label' => 'VIP'],
        ['id' => 'pkg_10000', 'coins' => 10000, 'bonus' => 2500, 'price_idr' => 850000,  'label' => 'Sultan'],
    ];
}

function get_payment_methods(): array {
    return [
        ['id' => 'qris',    'name' => 'QRIS Instan',       'type' => 'QRIS',     'desc' => 'Scan dari semua aplikasi pembayaran'],
        ['id' => 'dana',    'name' => 'DANA',              'type' => 'E-Wallet', 'desc' => 'Otomatis masuk dalam hitungan detik'],
        ['id' => 'gopay',   'name' => 'GoPay',             'type' => 'E-Wallet', 'desc' => 'Praktis tanpa biaya admin tambahan'],
        ['id' => 'ovo',     'name' => 'OVO',               'type' => 'E-Wallet', 'desc' => 'Pembayaran instan via OVO Cash'],
        ['id' => 'bca',     'name' => 'BCA Virtual Account','type' => 'Bank',    'desc' => 'Transfer VA BCA 24 jam'],
        ['id' => 'mandiri', 'name' => 'Mandiri VA',        'type' => 'Bank',    'desc' => 'Transfer VA Bank Mandiri'],
    ];
}

// --- Seed Data Awal ---
function create_seed_db(): array {
    $demoPass = password_hash('livego123', PASSWORD_DEFAULT);
    $now = now_iso();
    return [
        'meta' => ['version' => LIVEGO_VERSION, 'created_at' => $now],
        'seq'  => ['users' => 6, 'rooms' => 5, 'live_msgs' => 10, 'statuses' => 5, 'comments' => 6, 'dms' => 4, 'tx' => 3],
        'users' => [
            [
                'id' => 1,
                'username' => 'nadia_akustik',
                'display_name' => 'Nadia Kirana',
                'email' => 'nadia@livego.id',
                'password_hash' => $demoPass,
                'role' => 'creator',
                'category' => 'Musik',
                'bio' => 'Penyanyi akustik & penulis lagu dari Bandung. Request lagu favoritmu tiap malam di LIVEGO!',
                'location' => 'Bandung, ID',
                'avatar_url' => 'assets/img/live_music.jpg',
                'avatar_color' => '#FF3358',
                'verified' => true,
                'coins' => 4200,
                'earned_coins' => 18450,
                'is_live' => true,
                'followers' => [2, 3, 4, 5],
                'following' => [2, 3],
                'created_at' => $now,
            ],
            [
                'id' => 2,
                'username' => 'rafa_gaming',
                'display_name' => 'Rafa Pratama',
                'email' => 'rafa@livego.id',
                'password_hash' => $demoPass,
                'role' => 'creator',
                'category' => 'Gaming',
                'bio' => 'Pro FPS & Mabar santai setiap sore. Yang kirim Singa Emas langsung mabar 1 squad!',
                'location' => 'Jakarta, ID',
                'avatar_url' => 'assets/img/live_gaming.jpg',
                'avatar_color' => '#0EA5E9',
                'verified' => true,
                'coins' => 2850,
                'earned_coins' => 12900,
                'is_live' => true,
                'followers' => [1, 3, 5],
                'following' => [1, 4],
                'created_at' => $now,
            ],
            [
                'id' => 3,
                'username' => 'dimas_talk',
                'display_name' => 'Dimas Saputra',
                'email' => 'dimas@livego.id',
                'password_hash' => $demoPass,
                'role' => 'creator',
                'category' => 'Talkshow',
                'bio' => 'Ngobrol santai soal bisnis kreatif, teknologi, dan curhat malam bareng komunitas LIVEGO.',
                'location' => 'Jakarta Selatan, ID',
                'avatar_url' => 'assets/img/live_talkshow.jpg',
                'avatar_color' => '#F59E0B',
                'verified' => true,
                'coins' => 3100,
                'earned_coins' => 9600,
                'is_live' => true,
                'followers' => [1, 2, 4, 5],
                'following' => [1],
                'created_at' => $now,
            ],
            [
                'id' => 4,
                'username' => 'clara_dance',
                'display_name' => 'Clara Wijaya',
                'email' => 'clara@livego.id',
                'password_hash' => $demoPass,
                'role' => 'creator',
                'category' => 'Dance',
                'bio' => 'Koreografer & urban dancer. Live latihan koreo baru + tantangan dance request dari penonton!',
                'location' => 'Surabaya, ID',
                'avatar_url' => 'assets/img/live_dance.jpg',
                'avatar_color' => '#10B981',
                'verified' => true,
                'coins' => 1950,
                'earned_coins' => 14200,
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
                'category' => 'Hiburan',
                'bio' => 'Penggemar live musik & mabar di LIVEGO. Siap sawer kreator favorit!',
                'location' => 'Yogyakarta, ID',
                'avatar_url' => '',
                'avatar_color' => '#FF6B35',
                'verified' => false,
                'coins' => 1500,
                'earned_coins' => 0,
                'is_live' => false,
                'followers' => [1],
                'following' => [1, 2, 3, 4],
                'created_at' => $now,
            ],
        ],
        'sessions' => [],
        'rooms' => [
            [
                'id' => 1,
                'host_id' => 1,
                'title' => 'Akustik Malam Minggu • Request Lagu Galau & Indie 🎸',
                'category' => 'Musik',
                'thumbnail' => 'assets/img/live_music.jpg',
                'viewers' => 1284,
                'total_gifts' => 4850,
                'status' => 'live',
                'started_at' => $now,
            ],
            [
                'id' => 2,
                'host_id' => 2,
                'title' => 'Push Rank Immortal + Mabar Bareng Penonton 🔥',
                'category' => 'Gaming',
                'thumbnail' => 'assets/img/live_gaming.jpg',
                'viewers' => 942,
                'total_gifts' => 3120,
                'status' => 'live',
                'started_at' => $now,
            ],
            [
                'id' => 3,
                'host_id' => 3,
                'title' => 'Podcast Malam: Cerita Sukses Kreator & Tanya Jawab',
                'category' => 'Talkshow',
                'thumbnail' => 'assets/img/live_talkshow.jpg',
                'viewers' => 618,
                'total_gifts' => 2400,
                'status' => 'live',
                'started_at' => $now,
            ],
            [
                'id' => 4,
                'host_id' => 4,
                'title' => 'Latihan Koreo Hip-Hop Baru + Dance Challenge 💃',
                'category' => 'Dance',
                'thumbnail' => 'assets/img/live_dance.jpg',
                'viewers' => 835,
                'total_gifts' => 3950,
                'status' => 'live',
                'started_at' => $now,
            ],
        ],
        'live_messages' => [
            ['id' => 1, 'room_id' => 1, 'user_id' => 1, 'type' => 'chat', 'content' => 'Halo semua! Selamat datang di panggung akustik LIVEGO 🎸 Mau request lagu apa malam ini?', 'gift' => null, 'created_at' => $now],
            ['id' => 2, 'room_id' => 1, 'user_id' => 5, 'type' => 'chat', 'content' => 'Kak Nadia suaranya adem banget! Request lagu Tulus dong 🙌', 'gift' => null, 'created_at' => $now],
            ['id' => 3, 'room_id' => 1, 'user_id' => 3, 'type' => 'gift', 'content' => 'mengirim Kucing Gemoy x2 (40 Koin)', 'gift' => ['id' => 'kucing_gemoy', 'name' => 'Kucing Gemoy', 'icon' => '🐱', 'qty' => 2, 'total_coins' => 40, 'effect' => 'float'], 'created_at' => $now],
            ['id' => 4, 'room_id' => 2, 'user_id' => 2, 'type' => 'chat', 'content' => 'Gas mabar guys! Tulis ID kalian di live chat ya!', 'gift' => null, 'created_at' => $now],
            ['id' => 5, 'room_id' => 2, 'user_id' => 5, 'type' => 'gift', 'content' => 'mengirim Kopi Susu x1 (25 Koin)', 'gift' => ['id' => 'kopi_santai', 'name' => 'Kopi Susu', 'icon' => '☕', 'qty' => 1, 'total_coins' => 25, 'effect' => 'float'], 'created_at' => $now],
            ['id' => 6, 'room_id' => 3, 'user_id' => 3, 'type' => 'chat', 'content' => 'Selamat malam teman-teman LIVEGO, topik malam ini bebas curhat & diskusi karier kreatif!', 'gift' => null, 'created_at' => $now],
            ['id' => 7, 'room_id' => 4, 'user_id' => 4, 'type' => 'chat', 'content' => 'Pemanasan dulu sebelum koreo inti! Drop emoji api kalau siap 🔥', 'gift' => null, 'created_at' => $now],
        ],
        'statuses' => [
            [
                'id' => 1,
                'user_id' => 1,
                'content' => 'Baru selesai latihan 3 lagu akustik baru buat live malam ini! Terima kasih buat semua yang sudah kirim gift Kucing Gemoy & Mawar kemarin ❤️',
                'mood' => '🎵 Lagi di Studio',
                'tag' => 'Musik',
                'likes' => [2, 3, 4, 5],
                'created_at' => $now,
            ],
            [
                'id' => 2,
                'user_id' => 2,
                'content' => 'Win streak 8x berturut-turut hari ini! Jam 20.00 WIB kita lanjut open mabar di room LIVEGO, siapkan squad terbaik kalian.',
                'mood' => '🔥 On Fire',
                'tag' => 'Gaming',
                'likes' => [1, 5],
                'created_at' => $now,
            ],
            [
                'id' => 3,
                'user_id' => 3,
                'content' => 'Lagi nyiapin bintang tamu spesial buat Talkshow akhir pekan. Menurut kalian topik apa yang paling seru dibahas bareng?',
                'mood' => '🎙️ Persiapan Live',
                'tag' => 'Talkshow',
                'likes' => [1, 2, 4],
                'created_at' => $now,
            ],
            [
                'id' => 4,
                'user_id' => 4,
                'content' => 'Koreo baru akhirnya kelar 100%! Yang mau lihat tutorial pelan-pelan mampir ke Live aku sekarang ya 💃✨',
                'mood' => '✨ Semangat',
                'tag' => 'Dance',
                'likes' => [1, 3, 5],
                'created_at' => $now,
            ],
        ],
        'comments' => [
            ['id' => 1, 'status_id' => 1, 'user_id' => 5, 'content' => 'Siap merapat kak Nadia! Ditunggu lagu barunya 🎸', 'created_at' => $now],
            ['id' => 2, 'status_id' => 1, 'user_id' => 3, 'content' => 'Keren banget konsistensinya, sukses terus live-nya!', 'created_at' => $now],
            ['id' => 3, 'status_id' => 2, 'user_id' => 5, 'content' => 'Ikut mabar bang Rafa, aku support dari belakang!', 'created_at' => $now],
            ['id' => 4, 'status_id' => 3, 'user_id' => 1, 'content' => 'Bahas tips membangun komunitas kreator yang solid bang!', 'created_at' => $now],
            ['id' => 5, 'status_id' => 4, 'user_id' => 2, 'content' => 'Koreonya energik banget, mantap Clara!', 'created_at' => $now],
        ],
        'dms' => [
            ['id' => 1, 'from_id' => 1, 'to_id' => 5, 'content' => 'Halo Budi! Makasih banyak ya sudah sering hadir di live akustik aku 🎸', 'gift' => null, 'read' => false, 'created_at' => $now],
            ['id' => 2, 'from_id' => 2, 'to_id' => 5, 'content' => 'Yo bro, nanti malam jadi ikut mabar kan? DM ID game-nya di sini aja!', 'gift' => null, 'read' => false, 'created_at' => $now],
            ['id' => 3, 'from_id' => 5, 'to_id' => 1, 'content' => 'Sama-sama kak Nadia! Keren banget lagunya tadi malam 🙌', 'gift' => null, 'read' => true, 'created_at' => $now],
        ],
        'transactions' => [
            ['id' => 1, 'user_id' => 5, 'type' => 'deposit', 'amount_coins' => 1500, 'amount_idr' => 135000, 'method' => 'QRIS Instan', 'invoice' => 'INV-LG-20260001', 'note' => 'Deposit Paket Favorit (1500 Koin)', 'created_at' => $now],
            ['id' => 2, 'user_id' => 5, 'type' => 'gift_sent', 'amount_coins' => -25, 'amount_idr' => 0, 'method' => 'Saldo Koin', 'invoice' => 'GFT-LG-20260002', 'note' => 'Kirim Kopi Susu x1 ke Rafa Pratama', 'created_at' => $now],
        ],
    ];
}

// --- Atomic File-Locked DB Access ---
function with_db(callable $fn, bool $write = false) {
    if (!is_dir(DATA_DIR)) {
        @mkdir(DATA_DIR, 0775, true);
    }
    $fp = fopen(DB_FILE, 'c+');
    if (!$fp) {
        json_error('Gagal membuka penyimpanan data server (cek izin folder data/).', 500);
    }
    flock($fp, $write ? LOCK_EX : LOCK_SH);
    rewind($fp);
    $raw = stream_get_contents($fp);
    $db = $raw ? json_decode($raw, true) : null;

    if (!is_array($db) || !isset($db['users'])) {
        // Need exclusive lock to initialize seed DB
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
        'category' => $u['category'] ?? 'Hiburan',
        'bio' => $u['bio'] ?? '',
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
    if (!$token) return null;
    if (!isset($db['sessions'][$token])) return null;
    $sess = $db['sessions'][$token];
    $uid = (int)($sess['user_id'] ?? 0);
    return find_user_by_id($db, $uid);
}

function require_auth(array &$db): array {
    $u = resolve_auth_user($db);
    if (!$u) {
        json_error('Silakan login terlebih dahulu untuk mengakses fitur ini.', 401);
    }
    return $u;
}

// --- Routing ---
$action = $_GET['action'] ?? $_POST['action'] ?? 'ping';
$method = $_SERVER['REQUEST_METHOD'];

switch ($action) {
    // 1. Health check & bootstrap info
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
                'server_time' => now_iso(),
                'users_count' => count($db['users']),
                'live_rooms_count' => $liveCount,
            ];
        }, false);
        json_out($info);
        break;
    }

    // 2. Register Akun
    case 'register': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $username = strtolower(preg_replace('/[^a-zA-Z0-9_]/', '', (string)($in['username'] ?? '')));
        $displayName = clean_str($in['display_name'] ?? '', 60);
        $email = strtolower(clean_str($in['email'] ?? '', 120));
        $password = (string)($in['password'] ?? '');
        $role = ($in['role'] ?? 'viewer') === 'creator' ? 'creator' : 'viewer';
        $category = clean_str($in['category'] ?? 'Hiburan', 40) ?: 'Hiburan';

        if (strlen($username) < 3 || strlen($username) > 24) {
            json_error('Username harus 3–24 karakter (huruf, angka, atau garis bawah).');
        }
        if (strlen($displayName) < 2) {
            json_error('Nama tampilan minimal 2 karakter.');
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            json_error('Format email tidak valid.');
        }
        if (strlen($password) < 6) {
            json_error('Password minimal 6 karakter.');
        }

        $res = with_db(function (array &$db) use ($username, $displayName, $email, $password, $role, $category) {
            foreach ($db['users'] as $u) {
                if (strtolower($u['username']) === $username) {
                    json_error('Username sudah dipakai. Pilih username lain.', 409);
                }
                if (strtolower($u['email']) === $email) {
                    json_error('Email sudah terdaftar. Silakan login.', 409);
                }
            }

            $colors = ['#FF3358', '#F59E0B', '#10B981', '#0EA5E9', '#FF6B35', '#EC4899'];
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
                'category' => $category,
                'bio' => $role === 'creator' ? 'Kreator baru di LIVEGO! Ikuti live dan status terbaru aku.' : 'Pengguna baru LIVEGO.',
                'location' => 'Indonesia',
                'avatar_url' => '',
                'avatar_color' => $colors[$newId % count($colors)],
                'verified' => false,
                'coins' => 250, // Bonus daftar akun baru
                'earned_coins' => 0,
                'is_live' => false,
                'followers' => [],
                'following' => [1],
                'created_at' => $now,
            ];
            $db['users'][] = $newUser;

            // Bonus transaction log
            $txId = (int)($db['seq']['tx'] ?? 1);
            $db['seq']['tx'] = $txId + 1;
            $db['transactions'][] = [
                'id' => $txId,
                'user_id' => $newId,
                'type' => 'bonus',
                'amount_coins' => 250,
                'amount_idr' => 0,
                'method' => 'Bonus Pendaftaran',
                'invoice' => 'BNS-LG-' . str_pad((string)$txId, 6, '0', STR_PAD_LEFT),
                'note' => 'Bonus 250 Koin selamat datang di LIVEGO',
                'created_at' => $now,
            ];

            $token = bin2hex(random_bytes(32));
            $db['sessions'][$token] = [
                'user_id' => $newId,
                'device' => clean_str($_SERVER['HTTP_USER_AGENT'] ?? 'Web', 120),
                'created_at' => $now,
            ];

            return [
                'ok' => true,
                'token' => $token,
                'user' => public_user($newUser, $newId),
                'message' => 'Akun berhasil dibuat! Kamu mendapat bonus 250 Koin.',
            ];
        }, true);

        json_out($res, 201);
        break;
    }

    // 3. Login Akun (Online lintas perangkat)
    case 'login': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $identifier = strtolower(trim((string)($in['identifier'] ?? $in['username'] ?? $in['email'] ?? '')));
        $password = (string)($in['password'] ?? '');

        if (!$identifier || !$password) {
            json_error('Masukkan username/email dan password.');
        }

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
            $db['sessions'][$token] = [
                'user_id' => (int)$found['id'],
                'device' => clean_str($_SERVER['HTTP_USER_AGENT'] ?? 'Web', 120),
                'created_at' => now_iso(),
            ];

            return [
                'ok' => true,
                'token' => $token,
                'user' => public_user($found, (int)$found['id']),
                'message' => 'Login berhasil! Selamat datang kembali, ' . $found['display_name'] . '.',
            ];
        }, true);

        json_out($res);
        break;
    }

    // 4. Logout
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

    // 5. Current User (Me)
    case 'me': {
        $res = with_db(function (array &$db) {
            $me = resolve_auth_user($db);
            if (!$me) {
                return ['ok' => true, 'authenticated' => false, 'user' => null, 'unread_dms' => 0];
            }
            $unread = 0;
            foreach ($db['dms'] as $m) {
                if ((int)$m['to_id'] === (int)$me['id'] && empty($m['read'])) {
                    $unread++;
                }
            }
            return [
                'ok' => true,
                'authenticated' => true,
                'user' => public_user($me, (int)$me['id']),
                'unread_dms' => $unread,
            ];
        }, false);
        json_out($res);
        break;
    }

    // 6. Daftar Kreator / Artis
    case 'creators': {
        $category = clean_str($_GET['category'] ?? '', 40);
        $q = strtolower(clean_str($_GET['q'] ?? '', 80));
        $liveOnly = ($_GET['live_only'] ?? '') === '1';

        $res = with_db(function (array &$db) use ($category, $q, $liveOnly) {
            $me = resolve_auth_user($db);
            $viewerId = $me ? (int)$me['id'] : null;

            $liveRoomByHost = [];
            foreach ($db['rooms'] as $r) {
                if (($r['status'] ?? '') === 'live') {
                    $liveRoomByHost[(int)$r['host_id']] = $r;
                }
            }

            $list = [];
            foreach ($db['users'] as $u) {
                if (($u['role'] ?? 'viewer') !== 'creator' && empty($u['is_live'])) continue;
                if ($category && $category !== 'Semua' && strcasecmp($u['category'] ?? '', $category) !== 0) continue;
                if ($liveOnly && empty($liveRoomByHost[(int)$u['id']])) continue;
                if ($q) {
                    $hay = strtolower(($u['display_name'] ?? '') . ' ' . ($u['username'] ?? '') . ' ' . ($u['bio'] ?? '') . ' ' . ($u['category'] ?? ''));
                    if (strpos($hay, $q) === false) continue;
                }
                $pu = public_user($u, $viewerId);
                $room = $liveRoomByHost[(int)$u['id']] ?? null;
                $pu['is_live'] = $room !== null;
                $pu['live_room_id'] = $room ? (int)$room['id'] : null;
                $pu['live_title'] = $room ? $room['title'] : null;
                $pu['live_viewers'] = $room ? (int)$room['viewers'] : 0;
                $list[] = $pu;
            }

            usort($list, function ($a, $b) {
                if ($a['is_live'] !== $b['is_live']) return $b['is_live'] <=> $a['is_live'];
                return $b['followers_count'] <=> $a['followers_count'];
            });

            return ['ok' => true, 'creators' => $list];
        }, false);

        json_out($res);
        break;
    }

    // 7. Daftar Semua Profil Akun (untuk DM / pencarian akun)
    case 'users': {
        $q = strtolower(clean_str($_GET['q'] ?? '', 80));
        $res = with_db(function (array &$db) use ($q) {
            $me = resolve_auth_user($db);
            $viewerId = $me ? (int)$me['id'] : null;
            $out = [];
            foreach ($db['users'] as $u) {
                if ($q) {
                    $hay = strtolower(($u['display_name'] ?? '') . ' ' . ($u['username'] ?? ''));
                    if (strpos($hay, $q) === false) continue;
                }
                $out[] = public_user($u, $viewerId);
            }
            return ['ok' => true, 'users' => $out];
        }, false);
        json_out($res);
        break;
    }

    // 8. Detail Profil Akun
    case 'profile_get': {
        $uid = (int)($_GET['user_id'] ?? 0);
        $uname = strtolower(clean_str($_GET['username'] ?? '', 40));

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

            $statuses = [];
            foreach (array_reverse($db['statuses']) as $st) {
                if ((int)$st['user_id'] === (int)$target['id']) {
                    $statuses[] = $st;
                }
            }

            return [
                'ok' => true,
                'profile' => public_user($target, $viewerId),
                'live_room' => $liveRoom,
                'statuses_count' => count($statuses),
            ];
        }, false);

        json_out($res);
        break;
    }

    // 9. Update Profil Akun Sendiri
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
            if (isset($in['bio'])) {
                $db['users'][$idx]['bio'] = clean_str($in['bio'], 240);
            }
            if (isset($in['category'])) {
                $db['users'][$idx]['category'] = clean_str($in['category'], 40) ?: 'Hiburan';
            }
            if (isset($in['location'])) {
                $db['users'][$idx]['location'] = clean_str($in['location'], 60) ?: 'Indonesia';
            }
            if (isset($in['role']) && in_array($in['role'], ['viewer', 'creator'], true)) {
                $db['users'][$idx]['role'] = $in['role'];
            }
            if (isset($in['avatar_color']) && preg_match('/^#[0-9a-fA-F]{6}$/', (string)$in['avatar_color'])) {
                $db['users'][$idx]['avatar_color'] = $in['avatar_color'];
            }
            if (isset($in['avatar_url'])) {
                $url = clean_str($in['avatar_url'], 300);
                if ($url === '' || preg_match('#^(https?://|assets/img/)#', $url)) {
                    $db['users'][$idx]['avatar_url'] = $url;
                }
            }

            return [
                'ok' => true,
                'user' => public_user($db['users'][$idx], (int)$me['id']),
                'message' => 'Profil berhasil diperbarui.',
            ];
        }, true);

        json_out($res);
        break;
    }

    // 10. Follow / Unfollow
    case 'follow_toggle': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $targetId = (int)($in['target_user_id'] ?? 0);

        $res = with_db(function (array &$db) use ($targetId) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            if ($targetId <= 0 || $targetId === $myId) {
                json_error('Target akun tidak valid.');
            }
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

            return [
                'ok' => true,
                'is_following' => $nowFollowing,
                'followers_count' => count($followers),
            ];
        }, true);

        json_out($res);
        break;
    }

    // 11. Daftar Ruang Live Aktif
    case 'live_list': {
        $category = clean_str($_GET['category'] ?? '', 40);
        $res = with_db(function (array &$db) use ($category) {
            $me = resolve_auth_user($db);
            $viewerId = $me ? (int)$me['id'] : null;
            $rooms = [];
            foreach ($db['rooms'] as $r) {
                if (($r['status'] ?? '') !== 'live') continue;
                if ($category && $category !== 'Semua' && strcasecmp($r['category'] ?? '', $category) !== 0) continue;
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

    // 12. Mulai Siaran Live
    case 'live_start': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $title = clean_str($in['title'] ?? '', 100);
        $category = clean_str($in['category'] ?? 'Hiburan', 40) ?: 'Hiburan';
        $thumbnail = clean_str($in['thumbnail'] ?? 'assets/img/live_talkshow.jpg', 250);

        if (strlen($title) < 3) {
            json_error('Judul siaran live minimal 3 karakter.');
        }

        $res = with_db(function (array &$db) use ($title, $category, $thumbnail) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            $myIdx = find_user_index($db, $myId);

            // End any existing live room by this user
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
                'category' => $category,
                'thumbnail' => $thumbnail ?: 'assets/img/live_talkshow.jpg',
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
                'content' => $me['display_name'] . ' memulai siaran LIVE! Sapa di kolom chat atau kirim gift saweran.',
                'gift' => null,
                'created_at' => $now,
            ];

            return [
                'ok' => true,
                'room' => array_merge($room, ['host' => public_user($db['users'][$myIdx], $myId)]),
                'message' => 'Siaran LIVE kamu sekarang aktif!',
            ];
        }, true);

        json_out($res, 201);
        break;
    }

    // 13. Akhiri Siaran Live
    case 'live_end': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $roomId = (int)($in['room_id'] ?? 0);

        $res = with_db(function (array &$db) use ($roomId) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            $ended = false;
            foreach ($db['rooms'] as &$r) {
                if ((int)$r['host_id'] === $myId && ($roomId === 0 || (int)$r['id'] === $roomId) && ($r['status'] ?? '') === 'live') {
                    $r['status'] = 'ended';
                    $ended = true;
                }
            }
            unset($r);
            $myIdx = find_user_index($db, $myId);
            if ($myIdx >= 0) $db['users'][$myIdx]['is_live'] = false;

            return ['ok' => true, 'ended' => $ended, 'message' => 'Siaran LIVE telah diakhiri.'];
        }, true);

        json_out($res);
        break;
    }

    // 14. Detail Ruang Live + Polling Chat & Gift
    case 'live_detail': {
        $roomId = (int)($_GET['room_id'] ?? 0);
        $sinceId = (int)($_GET['since_id'] ?? 0);
        if ($roomId <= 0) json_error('room_id tidak valid.');

        $res = with_db(function (array &$db) use ($roomId, $sinceId) {
            $me = resolve_auth_user($db);
            $viewerId = $me ? (int)$me['id'] : null;

            $room = null;
            foreach ($db['rooms'] as $r) {
                if ((int)$r['id'] === $roomId) {
                    $room = $r;
                    break;
                }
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
                        'user' => $sender ? [
                            'id' => (int)$sender['id'],
                            'username' => $sender['username'],
                            'display_name' => $sender['display_name'],
                            'avatar_url' => $sender['avatar_url'] ?? '',
                            'avatar_color' => $sender['avatar_color'] ?? '#FF3358',
                            'verified' => (bool)($sender['verified'] ?? false),
                            'role' => $sender['role'] ?? 'viewer',
                        ] : null,
                    ];
                }
            }
            if (count($msgs) > 80) {
                $msgs = array_slice($msgs, -80);
            }

            return [
                'ok' => true,
                'room' => array_merge($room, ['host' => $host ? public_user($host, $viewerId) : null]),
                'messages' => $msgs,
            ];
        }, false);

        json_out($res);
        break;
    }

    // 15. Kirim Pesan Live Chat
    case 'live_chat_send': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $roomId = (int)($in['room_id'] ?? 0);
        $content = clean_str($in['content'] ?? '', 300);

        if ($roomId <= 0 || !$content) {
            json_error('Pesan tidak boleh kosong.');
        }

        $res = with_db(function (array &$db) use ($roomId, $content) {
            $me = require_auth($db);
            $foundRoom = false;
            foreach ($db['rooms'] as $r) {
                if ((int)$r['id'] === $roomId && ($r['status'] ?? '') === 'live') {
                    $foundRoom = true;
                    break;
                }
            }
            if (!$foundRoom) json_error('Ruang live sudah berakhir atau tidak ditemukan.', 404);

            $msgId = (int)($db['seq']['live_msgs'] ?? 1);
            $db['seq']['live_msgs'] = $msgId + 1;
            $now = now_iso();

            $msg = [
                'id' => $msgId,
                'room_id' => $roomId,
                'user_id' => (int)$me['id'],
                'type' => 'chat',
                'content' => $content,
                'gift' => null,
                'created_at' => $now,
            ];
            $db['live_messages'][] = $msg;

            return [
                'ok' => true,
                'message' => array_merge($msg, [
                    'user' => [
                        'id' => (int)$me['id'],
                        'username' => $me['username'],
                        'display_name' => $me['display_name'],
                        'avatar_url' => $me['avatar_url'] ?? '',
                        'avatar_color' => $me['avatar_color'] ?? '#FF3358',
                        'verified' => (bool)($me['verified'] ?? false),
                        'role' => $me['role'] ?? 'viewer',
                    ],
                ]),
            ];
        }, true);

        json_out($res, 201);
        break;
    }

    // 16. Katalog Gift
    case 'gift_catalog': {
        json_out(['ok' => true, 'gifts' => get_gift_catalog()]);
        break;
    }

    // 17. Kirim Gift (Coin / Binatang / Saweran)
    case 'gift_send': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $giftId = clean_str($in['gift_id'] ?? '', 40);
        $qty = max(1, min(99, (int)($in['qty'] ?? 1)));
        $targetUserId = (int)($in['target_user_id'] ?? 0);
        $roomId = (int)($in['room_id'] ?? 0);
        $note = clean_str($in['note'] ?? '', 120);

        $catalog = get_gift_catalog();
        $gift = null;
        foreach ($catalog as $g) {
            if ($g['id'] === $giftId) {
                $gift = $g;
                break;
            }
        }
        if (!$gift) json_error('Gift tidak ditemukan.');

        $totalCost = (int)$gift['price'] * $qty;

        $res = with_db(function (array &$db) use ($gift, $qty, $totalCost, $targetUserId, $roomId, $note) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            $myIdx = find_user_index($db, $myId);

            // Resolve target from room if not provided
            if ($targetUserId <= 0 && $roomId > 0) {
                foreach ($db['rooms'] as $r) {
                    if ((int)$r['id'] === $roomId) {
                        $targetUserId = (int)$r['host_id'];
                        break;
                    }
                }
            }
            $tIdx = find_user_index($db, $targetUserId);
            if ($tIdx < 0) json_error('Kreator penerima gift tidak ditemukan.', 404);

            $currentCoins = (int)($db['users'][$myIdx]['coins'] ?? 0);
            if ($currentCoins < $totalCost) {
                json_error('Saldo koin tidak cukup! Silakan Deposit Koin terlebih dahulu.', 402, [
                    'required' => $totalCost,
                    'balance' => $currentCoins,
                ]);
            }

            $now = now_iso();
            $db['users'][$myIdx]['coins'] = $currentCoins - $totalCost;
            $db['users'][$tIdx]['earned_coins'] = (int)($db['users'][$tIdx]['earned_coins'] ?? 0) + $totalCost;
            $db['users'][$tIdx]['coins'] = (int)($db['users'][$tIdx]['coins'] ?? 0) + (int)floor($totalCost * 0.8);

            $targetName = $db['users'][$tIdx]['display_name'];

            // Record transaction
            $txId = (int)($db['seq']['tx'] ?? 1);
            $db['seq']['tx'] = $txId + 1;
            $db['transactions'][] = [
                'id' => $txId,
                'user_id' => $myId,
                'type' => 'gift_sent',
                'amount_coins' => -$totalCost,
                'amount_idr' => 0,
                'method' => 'Saldo Koin',
                'invoice' => 'GFT-LG-' . str_pad((string)$txId, 6, '0', STR_PAD_LEFT),
                'note' => "Kirim {$gift['icon']} {$gift['name']} x{$qty} ke {$targetName}",
                'created_at' => $now,
            ];

            $giftPayload = [
                'id' => $gift['id'],
                'name' => $gift['name'],
                'icon' => $gift['icon'],
                'category' => $gift['category'],
                'qty' => $qty,
                'total_coins' => $totalCost,
                'effect' => $gift['effect'],
            ];

            // Inject live room event if room_id provided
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
                $text = "mengirim {$gift['name']} x{$qty} ({$totalCost} Koin)" . ($note ? " — \"{$note}\"" : '');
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
                'message' => "Berhasil mengirim {$gift['icon']} {$gift['name']} x{$qty} ke {$targetName}!",
            ];
        }, true);

        json_out($res, 201);
        break;
    }

    // 18. Paket Deposit & Metode Pembayaran
    case 'deposit_packages': {
        json_out([
            'ok' => true,
            'packages' => get_deposit_packages(),
            'methods' => get_payment_methods(),
        ]);
        break;
    }

    // 19. Proses Deposit Koin
    case 'deposit_create': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $pkgId = clean_str($in['package_id'] ?? '', 40);
        $methodId = clean_str($in['payment_method'] ?? 'qris', 40);

        $packages = get_deposit_packages();
        $pkg = null;
        foreach ($packages as $p) {
            if ($p['id'] === $pkgId) {
                $pkg = $p;
                break;
            }
        }
        if (!$pkg) json_error('Paket deposit tidak valid.');

        $methods = get_payment_methods();
        $pm = null;
        foreach ($methods as $m) {
            if ($m['id'] === $methodId) {
                $pm = $m;
                break;
            }
        }
        if (!$pm) json_error('Metode pembayaran tidak valid.');

        $totalCoins = (int)$pkg['coins'] + (int)$pkg['bonus'];

        $res = with_db(function (array &$db) use ($pkg, $pm, $totalCoins) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            $myIdx = find_user_index($db, $myId);

            $db['users'][$myIdx]['coins'] = (int)($db['users'][$myIdx]['coins'] ?? 0) + $totalCoins;

            $txId = (int)($db['seq']['tx'] ?? 1);
            $db['seq']['tx'] = $txId + 1;
            $invoice = 'INV-LG-' . date('Ymd') . '-' . str_pad((string)$txId, 4, '0', STR_PAD_LEFT);
            $tx = [
                'id' => $txId,
                'user_id' => $myId,
                'type' => 'deposit',
                'amount_coins' => $totalCoins,
                'amount_idr' => (int)$pkg['price_idr'],
                'method' => $pm['name'],
                'invoice' => $invoice,
                'note' => "Deposit {$pkg['label']} ({$pkg['coins']} + {$pkg['bonus']} Bonus Koin)",
                'created_at' => now_iso(),
            ];
            $db['transactions'][] = $tx;

            return [
                'ok' => true,
                'balance' => (int)$db['users'][$myIdx]['coins'],
                'transaction' => $tx,
                'message' => "Deposit berhasil! +{$totalCoins} Koin telah ditambahkan ke saldo kamu.",
            ];
        }, true);

        json_out($res, 201);
        break;
    }

    // 20. Riwayat Transaksi User
    case 'transactions': {
        $res = with_db(function (array &$db) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            $list = [];
            foreach (array_reverse($db['transactions']) as $tx) {
                if ((int)$tx['user_id'] === $myId) {
                    $list[] = $tx;
                }
            }
            return ['ok' => true, 'transactions' => array_slice($list, 0, 50)];
        }, false);
        json_out($res);
        break;
    }

    // 21. Daftar Status Kreator/Artis & Pemilik Akun (+ Komentar)
    case 'statuses_list': {
        $filterUserId = (int)($_GET['user_id'] ?? 0);
        $tag = clean_str($_GET['tag'] ?? '', 40);

        $res = with_db(function (array &$db) use ($filterUserId, $tag) {
            $me = resolve_auth_user($db);
            $viewerId = $me ? (int)$me['id'] : null;

            // Group comments by status_id
            $commentsByStatus = [];
            foreach ($db['comments'] as $c) {
                $author = find_user_by_id($db, (int)$c['user_id']);
                $commentsByStatus[(int)$c['status_id']][] = [
                    'id' => (int)$c['id'],
                    'status_id' => (int)$c['status_id'],
                    'content' => $c['content'],
                    'created_at' => $c['created_at'],
                    'user' => $author ? [
                        'id' => (int)$author['id'],
                        'username' => $author['username'],
                        'display_name' => $author['display_name'],
                        'avatar_url' => $author['avatar_url'] ?? '',
                        'avatar_color' => $author['avatar_color'] ?? '#FF3358',
                        'verified' => (bool)($author['verified'] ?? false),
                        'role' => $author['role'] ?? 'viewer',
                    ] : null,
                ];
            }

            $list = [];
            foreach (array_reverse($db['statuses']) as $st) {
                if ($filterUserId > 0 && (int)$st['user_id'] !== $filterUserId) continue;
                if ($tag && $tag !== 'Semua' && strcasecmp($st['tag'] ?? '', $tag) !== 0) continue;
                $author = find_user_by_id($db, (int)$st['user_id']);
                if (!$author) continue;
                $likes = $st['likes'] ?? [];
                $list[] = [
                    'id' => (int)$st['id'],
                    'content' => $st['content'],
                    'mood' => $st['mood'] ?? '',
                    'tag' => $st['tag'] ?? 'Umum',
                    'likes_count' => count($likes),
                    'liked_by_me' => $viewerId ? in_array($viewerId, $likes, true) : false,
                    'created_at' => $st['created_at'],
                    'user' => public_user($author, $viewerId),
                    'comments' => $commentsByStatus[(int)$st['id']] ?? [],
                ];
            }
            return ['ok' => true, 'statuses' => $list];
        }, false);

        json_out($res);
        break;
    }

    // 22. Buat Status Baru
    case 'status_create': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $content = clean_str($in['content'] ?? '', 600);
        $mood = clean_str($in['mood'] ?? '', 50);
        $tag = clean_str($in['tag'] ?? 'Umum', 40) ?: 'Umum';

        if (strlen($content) < 2) json_error('Isi status tidak boleh kosong.');

        $res = with_db(function (array &$db) use ($content, $mood, $tag) {
            $me = require_auth($db);
            $id = (int)($db['seq']['statuses'] ?? 1);
            $db['seq']['statuses'] = $id + 1;
            $now = now_iso();

            $st = [
                'id' => $id,
                'user_id' => (int)$me['id'],
                'content' => $content,
                'mood' => $mood,
                'tag' => $tag,
                'likes' => [],
                'created_at' => $now,
            ];
            $db['statuses'][] = $st;

            return [
                'ok' => true,
                'status' => [
                    'id' => $id,
                    'content' => $content,
                    'mood' => $mood,
                    'tag' => $tag,
                    'likes_count' => 0,
                    'liked_by_me' => false,
                    'created_at' => $now,
                    'user' => public_user($me, (int)$me['id']),
                    'comments' => [],
                ],
                'message' => 'Status berhasil dipublikasikan!',
            ];
        }, true);

        json_out($res, 201);
        break;
    }

    // 23. Like / Unlike Status
    case 'status_like': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $statusId = (int)($in['status_id'] ?? 0);

        $res = with_db(function (array &$db) use ($statusId) {
            $me = require_auth($db);
            $myId = (int)$me['id'];

            foreach ($db['statuses'] as &$st) {
                if ((int)$st['id'] === $statusId) {
                    $likes = $st['likes'] ?? [];
                    if (in_array($myId, $likes, true)) {
                        $likes = array_values(array_filter($likes, fn($id) => (int)$id !== $myId));
                        $liked = false;
                    } else {
                        $likes[] = $myId;
                        $liked = true;
                    }
                    $st['likes'] = $likes;
                    return ['ok' => true, 'liked_by_me' => $liked, 'likes_count' => count($likes)];
                }
            }
            unset($st);
            json_error('Status tidak ditemukan.', 404);
        }, true);

        json_out($res);
        break;
    }

    // 24. Tambah Komentar pada Status Pemilik Akun
    case 'status_comment_add': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $statusId = (int)($in['status_id'] ?? 0);
        $content = clean_str($in['content'] ?? '', 400);

        if ($statusId <= 0 || !$content) {
            json_error('Komentar tidak boleh kosong.');
        }

        $res = with_db(function (array &$db) use ($statusId, $content) {
            $me = require_auth($db);
            $exists = false;
            foreach ($db['statuses'] as $st) {
                if ((int)$st['id'] === $statusId) {
                    $exists = true;
                    break;
                }
            }
            if (!$exists) json_error('Status tidak ditemukan.', 404);

            $cid = (int)($db['seq']['comments'] ?? 1);
            $db['seq']['comments'] = $cid + 1;
            $now = now_iso();

            $comment = [
                'id' => $cid,
                'status_id' => $statusId,
                'user_id' => (int)$me['id'],
                'content' => $content,
                'created_at' => $now,
            ];
            $db['comments'][] = $comment;

            return [
                'ok' => true,
                'comment' => [
                    'id' => $cid,
                    'status_id' => $statusId,
                    'content' => $content,
                    'created_at' => $now,
                    'user' => [
                        'id' => (int)$me['id'],
                        'username' => $me['username'],
                        'display_name' => $me['display_name'],
                        'avatar_url' => $me['avatar_url'] ?? '',
                        'avatar_color' => $me['avatar_color'] ?? '#FF3358',
                        'verified' => (bool)($me['verified'] ?? false),
                        'role' => $me['role'] ?? 'viewer',
                    ],
                ],
                'message' => 'Komentar terkirim.',
            ];
        }, true);

        json_out($res, 201);
        break;
    }

    // 25. Daftar Percakapan Chat Antar Profil (DM)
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
                if ($to === $myId && empty($m['read'])) {
                    $peers[$otherId]['unread']++;
                }
            }

            $list = array_values($peers);
            usort($list, fn($a, $b) => $b['last_id'] <=> $a['last_id']);

            return ['ok' => true, 'conversations' => $list];
        }, false);

        json_out($res);
        break;
    }

    // 26. Isi Pesan Chat Antar Profil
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
                    if ($to === $myId && empty($m['read'])) {
                        $m['read'] = true;
                    }
                    $msgs[] = $m;
                }
            }
            unset($m);

            return [
                'ok' => true,
                'with_user' => public_user($other, $myId),
                'messages' => array_slice($msgs, -100),
            ];
        }, true);

        json_out($res);
        break;
    }

    // 27. Kirim Pesan Chat Antar Profil (DM)
    case 'dm_send': {
        if ($method !== 'POST') json_error('Gunakan metode POST.', 405);
        $in = get_json_input();
        $toId = (int)($in['to_user_id'] ?? 0);
        $content = clean_str($in['content'] ?? '', 600);

        if ($toId <= 0 || !$content) {
            json_error('Pesan tidak boleh kosong.');
        }

        $res = with_db(function (array &$db) use ($toId, $content) {
            $me = require_auth($db);
            $myId = (int)$me['id'];
            if ($toId === $myId) json_error('Tidak bisa mengirim pesan ke akun sendiri.');
            if (!find_user_by_id($db, $toId)) json_error('Akun tujuan tidak ditemukan.', 404);

            $id = (int)($db['seq']['dms'] ?? 1);
            $db['seq']['dms'] = $id + 1;
            $dm = [
                'id' => $id,
                'from_id' => $myId,
                'to_id' => $toId,
                'content' => $content,
                'gift' => null,
                'read' => false,
                'created_at' => now_iso(),
            ];
            $db['dms'][] = $dm;

            return ['ok' => true, 'message' => $dm];
        }, true);

        json_out($res, 201);
        break;
    }

    default:
        json_error('Action API tidak dikenali: ' . $action, 404);
}
