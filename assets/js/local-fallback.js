/**
 * LIVEGO Local Interactive Fallback Engine
 * Aktif otomatis hanya jika index.html dibuka langsung tanpa server PHP (file:// atau static preview).
 * Jika api.php online tersedia, aplikasi selalu menggunakan api.php secara penuh.
 */
window.LIVEGO_LOCAL_ENGINE = (function () {
    const DB_KEY = 'livego_local_preview_db_v1';

    const GIFTS = [
        { id: 'koin_emas', name: 'Koin Emas', category: 'coin', icon: '🪙', price: 10, effect: 'sparkle' },
        { id: 'mawar', name: 'Mawar Merah', category: 'saweran', icon: '🌹', price: 15, effect: 'float' },
        { id: 'kopi_santai', name: 'Kopi Susu', category: 'saweran', icon: '☕', price: 25, effect: 'float' },
        { id: 'tepuk_tangan', name: 'Tepuk Tangan', category: 'saweran', icon: '👏', price: 50, effect: 'burst' },
        { id: 'mik_emas', name: 'Mikrofon Emas', category: 'saweran', icon: '🎙️', price: 100, effect: 'burst' },
        { id: 'roket', name: 'Roket Meluncur', category: 'saweran', icon: '🚀', price: 250, effect: 'banner' },
        { id: 'mobil_sport', name: 'Mobil Sport', category: 'sultan', icon: '🏎️', price: 500, effect: 'mega' },
        { id: 'mahkota', name: 'Mahkota Sultan', category: 'sultan', icon: '👑', price: 1000, effect: 'mega' },
        { id: 'istana', name: 'Istana Berlian', category: 'sultan', icon: '🏰', price: 2500, effect: 'mega' },
        { id: 'kucing_gemoy', name: 'Kucing Gemoy', category: 'binatang', icon: '🐱', price: 20, effect: 'float' },
        { id: 'anjing_imut', name: 'Puppy Setia', category: 'binatang', icon: '🐶', price: 30, effect: 'float' },
        { id: 'panda_imut', name: 'Panda Imut', category: 'binatang', icon: '🐼', price: 60, effect: 'burst' },
        { id: 'rubah_api', name: 'Rubah Api', category: 'binatang', icon: '🦊', price: 120, effect: 'banner' },
        { id: 'elang_emas', name: 'Elang Emas', category: 'binatang', icon: '🦅', price: 200, effect: 'banner' },
        { id: 'paus_biru', name: 'Paus Biru', category: 'binatang', icon: '🐳', price: 350, effect: 'mega' },
        { id: 'singa_emas', name: 'Singa Emas', category: 'binatang', icon: '🦁', price: 750, effect: 'mega' },
        { id: 'naga_langit', name: 'Naga Langit', category: 'binatang', icon: '🐉', price: 1500, effect: 'mega' }
    ];

    const PACKAGES = [
        { id: 'pkg_100', coins: 100, bonus: 0, price_idr: 10000, label: 'Starter' },
        { id: 'pkg_300', coins: 300, bonus: 30, price_idr: 29000, label: 'Hemat' },
        { id: 'pkg_600', coins: 600, bonus: 80, price_idr: 55000, label: 'Populer' },
        { id: 'pkg_1500', coins: 1500, bonus: 250, price_idr: 135000, label: 'Favorit' },
        { id: 'pkg_3500', coins: 3500, bonus: 700, price_idr: 300000, label: 'VIP' },
        { id: 'pkg_10000', coins: 10000, bonus: 2500, price_idr: 850000, label: 'Sultan' }
    ];

    const METHODS = [
        { id: 'qris', name: 'QRIS Instan', type: 'QRIS', desc: 'Scan dari semua aplikasi pembayaran' },
        { id: 'dana', name: 'DANA', type: 'E-Wallet', desc: 'Otomatis masuk dalam hitungan detik' },
        { id: 'gopay', name: 'GoPay', type: 'E-Wallet', desc: 'Praktis tanpa biaya admin tambahan' },
        { id: 'ovo', name: 'OVO', type: 'E-Wallet', desc: 'Pembayaran instan via OVO Cash' },
        { id: 'bca', name: 'BCA Virtual Account', type: 'Bank', desc: 'Transfer VA BCA 24 jam' },
        { id: 'mandiri', name: 'Mandiri VA', type: 'Bank', desc: 'Transfer VA Bank Mandiri' }
    ];

    function nowStr() {
        const d = new Date();
        return d.toISOString().slice(0, 19).replace('T', ' ');
    }

    function makeSvgThumb(title, emoji, c1, c2) {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="800" height="450" fill="url(#g)"/><circle cx="640" cy="110" r="140" fill="rgba(255,255,255,0.06)"/><circle cx="150" cy="360" r="170" fill="rgba(255,255,255,0.05)"/><text x="50%" y="46%" dominant-baseline="middle" text-anchor="middle" font-size="92">${emoji}</text><text x="50%" y="68%" dominant-baseline="middle" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-weight="700" font-size="28" opacity="0.92">${title}</text></svg>`;
        return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
    }

    window.LIVEGO_THUMB_FALLBACKS = {
        'assets/img/live_music.jpg': makeSvgThumb('Akustik Live Studio', '🎸', '#2B151D', '#131720'),
        'assets/img/live_gaming.jpg': makeSvgThumb('Esports Live Arena', '🎮', '#112233', '#0D131F'),
        'assets/img/live_talkshow.jpg': makeSvgThumb('Jakarta Live Talkshow', '🎙️', '#261E14', '#131720'),
        'assets/img/live_dance.jpg': makeSvgThumb('Urban Dance Stage', '💃', '#132620', '#131720')
    };

    function seed() {
        const now = nowStr();
        return {
            seq: { users: 6, rooms: 5, live_msgs: 8, statuses: 5, comments: 6, dms: 4, tx: 3 },
            users: [
                { id: 1, username: 'nadia_akustik', display_name: 'Nadia Kirana', email: 'nadia@livego.id', password: 'livego123', role: 'creator', category: 'Musik', bio: 'Penyanyi akustik & penulis lagu dari Bandung. Request lagu favoritmu tiap malam di LIVEGO!', location: 'Bandung, ID', avatar_url: 'assets/img/live_music.jpg', avatar_color: '#FF3358', verified: true, coins: 4200, earned_coins: 18450, is_live: true, followers: [2, 3, 4, 5], following: [2, 3], created_at: now },
                { id: 2, username: 'rafa_gaming', display_name: 'Rafa Pratama', email: 'rafa@livego.id', password: 'livego123', role: 'creator', category: 'Gaming', bio: 'Pro FPS & Mabar santai setiap sore. Yang kirim Singa Emas langsung mabar 1 squad!', location: 'Jakarta, ID', avatar_url: 'assets/img/live_gaming.jpg', avatar_color: '#0EA5E9', verified: true, coins: 2850, earned_coins: 12900, is_live: true, followers: [1, 3, 5], following: [1, 4], created_at: now },
                { id: 3, username: 'dimas_talk', display_name: 'Dimas Saputra', email: 'dimas@livego.id', password: 'livego123', role: 'creator', category: 'Talkshow', bio: 'Ngobrol santai soal bisnis kreatif, teknologi, dan curhat malam bareng komunitas LIVEGO.', location: 'Jakarta Selatan, ID', avatar_url: 'assets/img/live_talkshow.jpg', avatar_color: '#F59E0B', verified: true, coins: 3100, earned_coins: 9600, is_live: true, followers: [1, 2, 4, 5], following: [1], created_at: now },
                { id: 4, username: 'clara_dance', display_name: 'Clara Wijaya', email: 'clara@livego.id', password: 'livego123', role: 'creator', category: 'Dance', bio: 'Koreografer & urban dancer. Live latihan koreo baru + tantangan dance request dari penonton!', location: 'Surabaya, ID', avatar_url: 'assets/img/live_dance.jpg', avatar_color: '#10B981', verified: true, coins: 1950, earned_coins: 14200, is_live: true, followers: [1, 2, 3, 5], following: [1, 3], created_at: now },
                { id: 5, username: 'demo_user', display_name: 'Budi Santoso', email: 'demo@livego.id', password: 'livego123', role: 'viewer', category: 'Hiburan', bio: 'Penggemar live musik & mabar di LIVEGO. Siap sawer kreator favorit!', location: 'Yogyakarta, ID', avatar_url: '', avatar_color: '#FF6B35', verified: false, coins: 1500, earned_coins: 0, is_live: false, followers: [1], following: [1, 2, 3, 4], created_at: now }
            ],
            sessions: {},
            rooms: [
                { id: 1, host_id: 1, title: 'Akustik Malam Minggu • Request Lagu Galau & Indie 🎸', category: 'Musik', thumbnail: 'assets/img/live_music.jpg', viewers: 1284, total_gifts: 4850, status: 'live', started_at: now },
                { id: 2, host_id: 2, title: 'Push Rank Immortal + Mabar Bareng Penonton 🔥', category: 'Gaming', thumbnail: 'assets/img/live_gaming.jpg', viewers: 942, total_gifts: 3120, status: 'live', started_at: now },
                { id: 3, host_id: 3, title: 'Podcast Malam: Cerita Sukses Kreator & Tanya Jawab', category: 'Talkshow', thumbnail: 'assets/img/live_talkshow.jpg', viewers: 618, total_gifts: 2400, status: 'live', started_at: now },
                { id: 4, host_id: 4, title: 'Latihan Koreo Hip-Hop Baru + Dance Challenge 💃', category: 'Dance', thumbnail: 'assets/img/live_dance.jpg', viewers: 835, total_gifts: 3950, status: 'live', started_at: now }
            ],
            live_messages: [
                { id: 1, room_id: 1, user_id: 1, type: 'chat', content: 'Halo semua! Selamat datang di panggung akustik LIVEGO 🎸 Mau request lagu apa malam ini?', gift: null, created_at: now },
                { id: 2, room_id: 1, user_id: 5, type: 'chat', content: 'Kak Nadia suaranya adem banget! Request lagu Tulus dong 🙌', gift: null, created_at: now },
                { id: 3, room_id: 1, user_id: 3, type: 'gift', content: 'mengirim Kucing Gemoy x2 (40 Koin)', gift: { id: 'kucing_gemoy', name: 'Kucing Gemoy', icon: '🐱', qty: 2, total_coins: 40, effect: 'float' }, created_at: now },
                { id: 4, room_id: 2, user_id: 2, type: 'chat', content: 'Gas mabar guys! Tulis ID kalian di live chat ya!', gift: null, created_at: now },
                { id: 5, room_id: 3, user_id: 3, type: 'chat', content: 'Selamat malam teman-teman LIVEGO, topik malam ini bebas curhat & diskusi karier kreatif!', gift: null, created_at: now },
                { id: 6, room_id: 4, user_id: 4, type: 'chat', content: 'Pemanasan dulu sebelum koreo inti! Drop emoji api kalau siap 🔥', gift: null, created_at: now }
            ],
            statuses: [
                { id: 1, user_id: 1, content: 'Baru selesai latihan 3 lagu akustik baru buat live malam ini! Terima kasih buat semua yang sudah kirim gift Kucing Gemoy & Mawar kemarin ❤️', mood: '🎵 Lagi di Studio', tag: 'Musik', likes: [2, 3, 4, 5], created_at: now },
                { id: 2, user_id: 2, content: 'Win streak 8x berturut-turut hari ini! Jam 20.00 WIB kita lanjut open mabar di room LIVEGO, siapkan squad terbaik kalian.', mood: '🔥 On Fire', tag: 'Gaming', likes: [1, 5], created_at: now },
                { id: 3, user_id: 3, content: 'Lagi nyiapin bintang tamu spesial buat Talkshow akhir pekan. Menurut kalian topik apa yang paling seru dibahas bareng?', mood: '🎙️ Persiapan Live', tag: 'Talkshow', likes: [1, 2, 4], created_at: now },
                { id: 4, user_id: 4, content: 'Koreo baru akhirnya kelar 100%! Yang mau lihat tutorial pelan-pelan mampir ke Live aku sekarang ya 💃✨', mood: '✨ Semangat', tag: 'Dance', likes: [1, 3, 5], created_at: now }
            ],
            comments: [
                { id: 1, status_id: 1, user_id: 5, content: 'Siap merapat kak Nadia! Ditunggu lagu barunya 🎸', created_at: now },
                { id: 2, status_id: 1, user_id: 3, content: 'Keren banget konsistensinya, sukses terus live-nya!', created_at: now },
                { id: 3, status_id: 2, user_id: 5, content: 'Ikut mabar bang Rafa, aku support dari belakang!', created_at: now },
                { id: 4, status_id: 3, user_id: 1, content: 'Bahas tips membangun komunitas kreator yang solid bang!', created_at: now }
            ],
            dms: [
                { id: 1, from_id: 1, to_id: 5, content: 'Halo Budi! Makasih banyak ya sudah sering hadir di live akustik aku 🎸', read: false, created_at: now },
                { id: 2, from_id: 2, to_id: 5, content: 'Yo bro, nanti malam jadi ikut mabar kan? DM ID game-nya di sini aja!', read: false, created_at: now },
                { id: 3, from_id: 5, to_id: 1, content: 'Sama-sama kak Nadia! Keren banget lagunya tadi malam 🙌', read: true, created_at: now }
            ],
            transactions: [
                { id: 1, user_id: 5, type: 'deposit', amount_coins: 1500, amount_idr: 135000, method: 'QRIS Instan', invoice: 'INV-LG-20260001', note: 'Deposit Paket Favorit (1500 Koin)', created_at: now }
            ]
        };
    }

    function loadDb() {
        try {
            const raw = localStorage.getItem(DB_KEY);
            if (raw) return JSON.parse(raw);
        } catch (_) {}
        const s = seed();
        saveDb(s);
        return s;
    }

    function saveDb(db) {
        try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (_) {}
    }

    function pubUser(u, viewerId) {
        return {
            id: u.id, username: u.username, display_name: u.display_name,
            email: viewerId === u.id ? u.email : '', role: u.role, category: u.category,
            bio: u.bio, location: u.location, avatar_url: u.avatar_url, avatar_color: u.avatar_color,
            verified: !!u.verified, coins: viewerId === u.id ? u.coins : null,
            earned_coins: u.earned_coins || 0, is_live: !!u.is_live,
            followers_count: (u.followers || []).length, following_count: (u.following || []).length,
            is_following: viewerId ? (u.followers || []).includes(viewerId) : false, created_at: u.created_at
        };
    }

    function fail(msg, status = 400) {
        const e = new Error(msg);
        e.status = status;
        throw e;
    }

    async function handle(action, { params = {}, body = {}, token = '' } = {}) {
        const db = loadDb();
        const meId = token && db.sessions[token] ? db.sessions[token] : null;
        const me = meId ? db.users.find((u) => u.id === meId) : null;
        const needAuth = () => { if (!me) fail('Silakan login terlebih dahulu.', 401); return me; };

        switch (action) {
            case 'ping':
                return { ok: true, app: 'LIVEGO', mode: 'local', users_count: db.users.length, live_rooms_count: db.rooms.filter((r) => r.status === 'live').length };
            case 'me':
                if (!me) return { ok: true, authenticated: false, user: null, unread_dms: 0 };
                return { ok: true, authenticated: true, user: pubUser(me, me.id), unread_dms: db.dms.filter((m) => m.to_id === me.id && !m.read).length };
            case 'login': {
                const idf = String(body.identifier || '').toLowerCase().trim();
                const found = db.users.find((u) => u.username.toLowerCase() === idf || u.email.toLowerCase() === idf);
                if (!found || found.password !== body.password) fail('Username/email atau password salah.', 401);
                const tk = 'local_' + Math.random().toString(36).slice(2) + Date.now();
                db.sessions[tk] = found.id;
                saveDb(db);
                return { ok: true, token: tk, user: pubUser(found, found.id), message: 'Login berhasil! Selamat datang, ' + found.display_name + '.' };
            }
            case 'register': {
                const uname = String(body.username || '').toLowerCase().replace(/[^a-z0-9_]/g, '');
                if (uname.length < 3) fail('Username minimal 3 karakter.');
                if (db.users.some((u) => u.username.toLowerCase() === uname)) fail('Username sudah dipakai.', 409);
                const id = db.seq.users++;
                const u = {
                    id, username: uname, display_name: body.display_name || uname, email: body.email || '',
                    password: body.password || '123456', role: body.role === 'creator' ? 'creator' : 'viewer',
                    category: body.category || 'Hiburan', bio: 'Pengguna baru LIVEGO.', location: 'Indonesia',
                    avatar_url: '', avatar_color: '#FF3358', verified: false, coins: 250, earned_coins: 0,
                    is_live: false, followers: [], following: [1], created_at: nowStr()
                };
                db.users.push(u);
                const tk = 'local_' + Math.random().toString(36).slice(2) + Date.now();
                db.sessions[tk] = id;
                saveDb(db);
                return { ok: true, token: tk, user: pubUser(u, id), message: 'Akun berhasil dibuat! Bonus 250 Koin.' };
            }
            case 'logout':
                if (token) delete db.sessions[token];
                saveDb(db);
                return { ok: true };
            case 'live_list': {
                const cat = params.category || 'Semua';
                const rooms = db.rooms.filter((r) => r.status === 'live' && (cat === 'Semua' || r.category === cat))
                    .map((r) => ({ ...r, host: pubUser(db.users.find((u) => u.id === r.host_id), meId) }));
                return { ok: true, rooms };
            }
            case 'live_start': {
                const u = needAuth();
                db.rooms.forEach((r) => { if (r.host_id === u.id) r.status = 'ended'; });
                const id = db.seq.rooms++;
                const room = { id, host_id: u.id, title: body.title, category: body.category || 'Hiburan', thumbnail: body.thumbnail || 'assets/img/live_talkshow.jpg', viewers: 1, total_gifts: 0, status: 'live', started_at: nowStr() };
                db.rooms.push(room);
                u.is_live = true; u.role = 'creator';
                db.live_messages.push({ id: db.seq.live_msgs++, room_id: id, user_id: u.id, type: 'system', content: u.display_name + ' memulai siaran LIVE!', gift: null, created_at: nowStr() });
                saveDb(db);
                return { ok: true, room: { ...room, host: pubUser(u, u.id) }, message: 'Siaran LIVE aktif!' };
            }
            case 'live_end': {
                const u = needAuth();
                db.rooms.forEach((r) => { if (r.host_id === u.id) r.status = 'ended'; });
                u.is_live = false;
                saveDb(db);
                return { ok: true };
            }
            case 'live_detail': {
                const rid = Number(params.room_id);
                const since = Number(params.since_id || 0);
                const room = db.rooms.find((r) => r.id === rid);
                if (!room) fail('Ruang live tidak ditemukan.', 404);
                const host = db.users.find((u) => u.id === room.host_id);
                const messages = db.live_messages.filter((m) => m.room_id === rid && m.id > since).map((m) => {
                    const sender = db.users.find((u) => u.id === m.user_id);
                    return { ...m, user: sender ? pubUser(sender, meId) : null };
                });
                return { ok: true, room: { ...room, host: host ? pubUser(host, meId) : null }, messages };
            }
            case 'live_chat_send': {
                const u = needAuth();
                const msg = { id: db.seq.live_msgs++, room_id: Number(body.room_id), user_id: u.id, type: 'chat', content: body.content, gift: null, created_at: nowStr() };
                db.live_messages.push(msg);
                saveDb(db);
                return { ok: true, message: { ...msg, user: pubUser(u, u.id) } };
            }
            case 'creators': {
                const cat = params.category || 'Semua';
                const q = String(params.q || '').toLowerCase();
                const list = db.users.filter((u) => u.role === 'creator' && (cat === 'Semua' || u.category === cat) && (!q || (u.display_name + ' ' + u.username + ' ' + u.bio).toLowerCase().includes(q)))
                    .map((u) => {
                        const room = db.rooms.find((r) => r.host_id === u.id && r.status === 'live');
                        return { ...pubUser(u, meId), is_live: !!room, live_room_id: room ? room.id : null, live_viewers: room ? room.viewers : 0 };
                    });
                return { ok: true, creators: list };
            }
            case 'users':
                return { ok: true, users: db.users.map((u) => pubUser(u, meId)) };
            case 'profile_get': {
                const target = db.users.find((u) => u.id === Number(params.user_id));
                if (!target) fail('Profil tidak ditemukan.', 404);
                const live_room = db.rooms.find((r) => r.host_id === target.id && r.status === 'live') || null;
                return { ok: true, profile: pubUser(target, meId), live_room };
            }
            case 'profile_update': {
                const u = needAuth();
                Object.assign(u, { display_name: body.display_name || u.display_name, bio: body.bio ?? u.bio, role: body.role || u.role, category: body.category || u.category, location: body.location || u.location });
                saveDb(db);
                return { ok: true, user: pubUser(u, u.id), message: 'Profil berhasil diperbarui.' };
            }
            case 'follow_toggle': {
                const u = needAuth();
                const t = db.users.find((x) => x.id === Number(body.target_user_id));
                if (!t) fail('Akun tidak ditemukan.', 404);
                const has = t.followers.includes(u.id);
                if (has) {
                    t.followers = t.followers.filter((id) => id !== u.id);
                    u.following = u.following.filter((id) => id !== t.id);
                } else {
                    t.followers.push(u.id);
                    if (!u.following.includes(t.id)) u.following.push(t.id);
                }
                saveDb(db);
                return { ok: true, is_following: !has, followers_count: t.followers.length };
            }
            case 'gift_catalog':
                return { ok: true, gifts: GIFTS };
            case 'gift_send': {
                const u = needAuth();
                const g = GIFTS.find((x) => x.id === body.gift_id);
                const qty = Math.max(1, Number(body.qty || 1));
                const cost = g.price * qty;
                if (u.coins < cost) fail('Saldo koin tidak cukup! Silakan Deposit Koin.', 402);
                const t = db.users.find((x) => x.id === Number(body.target_user_id));
                u.coins -= cost;
                if (t) { t.earned_coins += cost; t.coins += Math.floor(cost * 0.8); }
                const giftPayload = { ...g, qty, total_coins: cost };
                const txId = db.seq.tx++;
                db.transactions.push({ id: txId, user_id: u.id, type: 'gift_sent', amount_coins: -cost, amount_idr: 0, method: 'Saldo Koin', invoice: 'GFT-LG-' + String(txId).padStart(6, '0'), note: `Kirim ${g.icon} ${g.name} x${qty} ke ${t ? t.display_name : 'Kreator'}`, created_at: nowStr() });
                let live_message = null;
                if (Number(body.room_id) > 0) {
                    const r = db.rooms.find((x) => x.id === Number(body.room_id));
                    if (r) r.total_gifts += cost;
                    live_message = { id: db.seq.live_msgs++, room_id: Number(body.room_id), user_id: u.id, type: 'gift', content: `mengirim ${g.name} x${qty} (${cost} Koin)` + (body.note ? ` — "${body.note}"` : ''), gift: giftPayload, created_at: nowStr() };
                    db.live_messages.push(live_message);
                }
                saveDb(db);
                return { ok: true, balance: u.coins, gift: giftPayload, live_message, message: `Berhasil mengirim ${g.icon} ${g.name} x${qty}!` };
            }
            case 'deposit_packages':
                return { ok: true, packages: PACKAGES, methods: METHODS };
            case 'deposit_create': {
                const u = needAuth();
                const pkg = PACKAGES.find((p) => p.id === body.package_id);
                const pm = METHODS.find((m) => m.id === body.payment_method);
                const total = pkg.coins + pkg.bonus;
                u.coins += total;
                const txId = db.seq.tx++;
                const tx = { id: txId, user_id: u.id, type: 'deposit', amount_coins: total, amount_idr: pkg.price_idr, method: pm.name, invoice: 'INV-LG-' + String(txId).padStart(6, '0'), note: `Deposit ${pkg.label} (${pkg.coins} + ${pkg.bonus} Bonus Koin)`, created_at: nowStr() };
                db.transactions.push(tx);
                saveDb(db);
                return { ok: true, balance: u.coins, transaction: tx, message: `Deposit berhasil! +${total} Koin ditambahkan.` };
            }
            case 'transactions': {
                const u = needAuth();
                return { ok: true, transactions: db.transactions.filter((t) => t.user_id === u.id).slice().reverse() };
            }
            case 'statuses_list': {
                const uid = Number(params.user_id || 0);
                const list = db.statuses.slice().reverse().filter((s) => !uid || s.user_id === uid).map((s) => ({
                    ...s,
                    likes_count: s.likes.length,
                    liked_by_me: meId ? s.likes.includes(meId) : false,
                    user: pubUser(db.users.find((u) => u.id === s.user_id), meId),
                    comments: db.comments.filter((c) => c.status_id === s.id).map((c) => ({ ...c, user: pubUser(db.users.find((u) => u.id === c.user_id), meId) }))
                }));
                return { ok: true, statuses: list };
            }
            case 'status_create': {
                const u = needAuth();
                const id = db.seq.statuses++;
                db.statuses.push({ id, user_id: u.id, content: body.content, mood: body.mood || '', tag: body.tag || 'Umum', likes: [], created_at: nowStr() });
                saveDb(db);
                return { ok: true, message: 'Status berhasil dipublikasikan!' };
            }
            case 'status_like': {
                const u = needAuth();
                const st = db.statuses.find((s) => s.id === Number(body.status_id));
                if (st.likes.includes(u.id)) st.likes = st.likes.filter((id) => id !== u.id);
                else st.likes.push(u.id);
                saveDb(db);
                return { ok: true };
            }
            case 'status_comment_add': {
                const u = needAuth();
                db.comments.push({ id: db.seq.comments++, status_id: Number(body.status_id), user_id: u.id, content: body.content, created_at: nowStr() });
                saveDb(db);
                return { ok: true, message: 'Komentar terkirim.' };
            }
            case 'dm_conversations': {
                const u = needAuth();
                const map = {};
                db.dms.forEach((m) => {
                    if (m.from_id !== u.id && m.to_id !== u.id) return;
                    const otherId = m.from_id === u.id ? m.to_id : m.from_id;
                    const other = db.users.find((x) => x.id === otherId);
                    if (!other) return;
                    if (!map[otherId]) map[otherId] = { user: pubUser(other, u.id), last_message: m.content, last_time: m.created_at, last_id: m.id, unread: 0 };
                    else { map[otherId].last_message = m.content; map[otherId].last_time = m.created_at; map[otherId].last_id = m.id; }
                    if (m.to_id === u.id && !m.read) map[otherId].unread++;
                });
                return { ok: true, conversations: Object.values(map).sort((a, b) => b.last_id - a.last_id) };
            }
            case 'dm_messages': {
                const u = needAuth();
                const wid = Number(params.with_user_id);
                const other = db.users.find((x) => x.id === wid);
                const msgs = db.dms.filter((m) => (m.from_id === u.id && m.to_id === wid) || (m.from_id === wid && m.to_id === u.id));
                msgs.forEach((m) => { if (m.to_id === u.id) m.read = true; });
                saveDb(db);
                return { ok: true, with_user: pubUser(other, u.id), messages: msgs };
            }
            case 'dm_send': {
                const u = needAuth();
                const dm = { id: db.seq.dms++, from_id: u.id, to_id: Number(body.to_user_id), content: body.content, read: false, created_at: nowStr() };
                db.dms.push(dm);
                saveDb(db);
                return { ok: true, message: dm };
            }
            default:
                fail('Action tidak dikenali: ' + action, 404);
        }
    }

    return { handle };
})();
