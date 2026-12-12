/**
 * LIVEGO Local Interactive Fallback Engine v2.0.0
 * Aktif otomatis jika index.html dibuka langsung tanpa server PHP.
 * Jika api.php online tersedia, aplikasi selalu menggunakan api.php secara penuh.
 */
window.LIVEGO_LOCAL_ENGINE = (function () {
    const DB_KEY = 'livego_local_preview_db_v2';

    const GIFTS = [
        { id: 'coin', name: 'Coin', category: 'coin', price: 1, price_idr: 100, effect: 'sparkle' }
    ];

    const PACKAGES = [
        { id: 'pkg_50',  coins: 50,  bonus: 0, price_idr: 5000,  label: '50 Coin' },
        { id: 'pkg_100', coins: 100, bonus: 0, price_idr: 10000, label: '100 Coin' },
        { id: 'pkg_300', coins: 300, bonus: 0, price_idr: 30000, label: '300 Coin' },
        { id: 'pkg_500', coins: 500, bonus: 0, price_idr: 50000, label: '500 Coin' }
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
        return new Date().toISOString().slice(0, 19).replace('T', ' ');
    }

    function makeSvgThumb(title, c1, c2) {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 450 800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="450" height="800" fill="url(#g)"/><circle cx="360" cy="180" r="130" fill="rgba(255,255,255,0.06)"/><circle cx="90" cy="640" r="150" fill="rgba(255,255,255,0.05)"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-weight="700" font-size="26" opacity="0.9">${title}</text></svg>`;
        return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
    }

    window.LIVEGO_THUMB_FALLBACKS = {
        'assets/img/live_music.jpg': makeSvgThumb('Nadia Kirana Live', '#2B151D', '#131720'),
        'assets/img/live_gaming.jpg': makeSvgThumb('Rafa Pratama Live', '#112233', '#0D131F'),
        'assets/img/live_talkshow.jpg': makeSvgThumb('Dimas Saputra Live', '#261E14', '#131720'),
        'assets/img/live_dance.jpg': makeSvgThumb('Clara Wijaya Live', '#132620', '#131720')
    };

    function seed() {
        const now = nowStr();
        return {
            seq: { users: 6, rooms: 5, live_msgs: 7, dms: 4, tx: 2 },
            users: [
                { id: 1, username: 'nadia_kirana', display_name: 'Nadia Kirana', email: 'nadia@livego.id', password: 'livego123', role: 'creator', location: 'Bandung, ID', avatar_url: 'assets/img/live_music.jpg', avatar_color: '#FF3358', verified: true, coins: 500, earned_coins: 1850, is_live: true, followers: [2, 3, 4, 5], following: [2, 3], created_at: now },
                { id: 2, username: 'rafa_pratama', display_name: 'Rafa Pratama', email: 'rafa@livego.id', password: 'livego123', role: 'creator', location: 'Jakarta, ID', avatar_url: 'assets/img/live_gaming.jpg', avatar_color: '#0EA5E9', verified: true, coins: 300, earned_coins: 1290, is_live: true, followers: [1, 3, 5], following: [1, 4], created_at: now },
                { id: 3, username: 'dimas_saputra', display_name: 'Dimas Saputra', email: 'dimas@livego.id', password: 'livego123', role: 'creator', location: 'Jakarta, ID', avatar_url: 'assets/img/live_talkshow.jpg', avatar_color: '#F59E0B', verified: true, coins: 350, earned_coins: 960, is_live: true, followers: [1, 2, 4, 5], following: [1], created_at: now },
                { id: 4, username: 'clara_wijaya', display_name: 'Clara Wijaya', email: 'clara@livego.id', password: 'livego123', role: 'creator', location: 'Surabaya, ID', avatar_url: 'assets/img/live_dance.jpg', avatar_color: '#10B981', verified: true, coins: 250, earned_coins: 1420, is_live: true, followers: [1, 2, 3, 5], following: [1, 3], created_at: now },
                { id: 5, username: 'demo_user', display_name: 'Budi Santoso', email: 'demo@livego.id', password: 'livego123', role: 'viewer', location: 'Yogyakarta, ID', avatar_url: '', avatar_color: '#FF6B35', verified: false, coins: 500, earned_coins: 0, is_live: false, followers: [1], following: [1, 2, 3, 4], created_at: now }
            ],
            sessions: {},
            rooms: [
                { id: 1, host_id: 1, title: 'Akustik Malam & Request Lagu', description: 'Ngobrol santai sambil request lagu favorit malam ini.', thumbnail: 'assets/img/live_music.jpg', viewers: 128, total_gifts: 450, status: 'live', started_at: now },
                { id: 2, host_id: 2, title: 'Mabar Santai Bareng Penonton', description: 'Yuk ikut mabar dan sapa di kolom live chat.', thumbnail: 'assets/img/live_gaming.jpg', viewers: 94, total_gifts: 310, status: 'live', started_at: now },
                { id: 3, host_id: 3, title: 'Ngobrol Seru & Tanya Jawab', description: 'Diskusi bebas dan sapa teman baru di LIVEGO.', thumbnail: 'assets/img/live_talkshow.jpg', viewers: 62, total_gifts: 240, status: 'live', started_at: now },
                { id: 4, host_id: 4, title: 'Latihan Koreo & Dance Live', description: 'Tonton latihan koreo baru dan kasih semangat!', thumbnail: 'assets/img/live_dance.jpg', viewers: 83, total_gifts: 390, status: 'live', started_at: now }
            ],
            live_messages: [
                { id: 1, room_id: 1, user_id: 1, type: 'chat', content: 'Halo semua! Selamat datang di live aku.', gift: null, created_at: now },
                { id: 2, room_id: 1, user_id: 5, type: 'chat', content: 'Halo kak Nadia!', gift: null, created_at: now },
                { id: 3, room_id: 1, user_id: 3, type: 'gift', content: 'mengirim 10 Coin (Rp 1.000)', gift: { id: 'coin', name: 'Coin', qty: 10, total_coins: 10, total_idr: 1000, effect: 'sparkle' }, created_at: now },
                { id: 4, room_id: 2, user_id: 2, type: 'chat', content: 'Halo teman-teman, yuk ngobrol di live chat!', gift: null, created_at: now },
                { id: 5, room_id: 3, user_id: 3, type: 'chat', content: 'Selamat malam semuanya!', gift: null, created_at: now },
                { id: 6, room_id: 4, user_id: 4, type: 'chat', content: 'Hai semua, terima kasih sudah mampir!', gift: null, created_at: now }
            ],
            dms: [
                { id: 1, from_id: 1, to_id: 5, content: 'Halo Budi, makasih sudah mampir di live!', read: false, created_at: now },
                { id: 2, from_id: 2, to_id: 5, content: 'Halo bro, nanti malam mampir live ya!', read: false, created_at: now },
                { id: 3, from_id: 5, to_id: 1, content: 'Sama-sama kak Nadia!', read: true, created_at: now }
            ],
            transactions: [
                { id: 1, user_id: 5, type: 'deposit', amount_coins: 500, amount_idr: 50000, method: 'QRIS Instan', invoice: 'INV-LG-20260001', note: 'Deposit 500 Coin (Rp 50.000)', created_at: now }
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
            email: viewerId === u.id ? u.email : '', role: u.role,
            location: u.location, avatar_url: u.avatar_url, avatar_color: u.avatar_color,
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
                return { ok: true, app: 'LIVEGO', version: '3.0.0', mode: 'local', users_count: db.users.length, live_rooms_count: db.rooms.filter((r) => r.status === 'live').length };
            case 'sync':
                return {
                    ok: true, version: '3.0.0',
                    live_rooms_count: db.rooms.filter((r) => r.status === 'live').length,
                    users_count: db.users.length,
                    authenticated: !!me,
                    user: me ? pubUser(me, me.id) : null,
                    unread_dms: me ? db.dms.filter((m) => m.to_id === me.id && !m.read).length : 0
                };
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
                    location: 'Indonesia', avatar_url: '', avatar_color: '#FF3358', verified: false,
                    coins: 50, earned_coins: 0, is_live: false, followers: [], following: [1], created_at: nowStr()
                };
                db.users.push(u);
                const tk = 'local_' + Math.random().toString(36).slice(2) + Date.now();
                db.sessions[tk] = id;
                saveDb(db);
                return { ok: true, token: tk, user: pubUser(u, id), message: 'Akun berhasil dibuat! Bonus 50 Coin.' };
            }
            case 'logout':
                if (token) delete db.sessions[token];
                saveDb(db);
                return { ok: true };
            case 'live_list': {
                const rooms = db.rooms.filter((r) => r.status === 'live')
                    .map((r) => ({ ...r, host: pubUser(db.users.find((u) => u.id === r.host_id), meId) }));
                return { ok: true, rooms };
            }
            case 'live_start': {
                const u = needAuth();
                const title = String(body.title || '').trim();
                const description = String(body.description || '').trim();
                if (title.length < 2) fail('Judul Live minimal 2 karakter.');
                db.rooms.forEach((r) => { if (r.host_id === u.id) r.status = 'ended'; });
                const id = db.seq.rooms++;
                const room = { id, host_id: u.id, title, description, thumbnail: u.avatar_url || 'assets/img/live_talkshow.jpg', viewers: 1, total_gifts: 0, status: 'live', started_at: nowStr() };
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
                const q = String(params.q || '').toLowerCase();
                const list = db.users.filter((u) => !q || (u.display_name + ' ' + u.username + ' ' + (u.location || '')).toLowerCase().includes(q))
                    .map((u) => {
                        const room = db.rooms.find((r) => r.host_id === u.id && r.status === 'live');
                        return { ...pubUser(u, meId), is_live: !!room, live_room_id: room ? room.id : null, live_viewers: room ? room.viewers : 0 };
                    });
                return { ok: true, creators: list };
            }
            case 'users':
                return { ok: true, users: db.users.map((u) => pubUser(u, meId)) };
            case 'profile_get': {
                const uid = Number(params.user_id || 0);
                const uname = String(params.username || params.ref || '').toLowerCase();
                const target = db.users.find((u) => (uid && u.id === uid) || (uname && u.username.toLowerCase() === uname));
                if (!target) fail('Profil tidak ditemukan.', 404);
                const live_room = db.rooms.find((r) => r.host_id === target.id && r.status === 'live') || null;
                return { ok: true, profile: pubUser(target, meId), live_room };
            }
            case 'profile_update': {
                const u = needAuth();
                Object.assign(u, { display_name: body.display_name || u.display_name, role: body.role || u.role, location: body.location || u.location });
                saveDb(db);
                return { ok: true, user: pubUser(u, u.id), message: 'Profil berhasil diperbarui.' };
            }
            case 'profile_photo_local': {
                const u = needAuth();
                u.avatar_url = body.avatar_url || '';
                saveDb(db);
                return { ok: true, user: pubUser(u, u.id), message: 'Foto profil berhasil diperbarui!' };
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
                return { ok: true, gifts: GIFTS, coin_price_idr: 100 };
            case 'gift_send': {
                const u = needAuth();
                const qty = Math.max(1, Number(body.qty || body.coins || 1));
                const cost = qty;
                const totalIdr = qty * 100;
                if (u.coins < cost) fail('Saldo Coin tidak cukup! Silakan Deposit Coin.', 402);
                const t = db.users.find((x) => x.id === Number(body.target_user_id));
                u.coins -= cost;
                if (t) { t.earned_coins += cost; t.coins += cost; }
                const giftPayload = { id: 'coin', name: 'Coin', qty, total_coins: cost, total_idr: totalIdr, effect: 'sparkle' };
                const idrText = totalIdr.toLocaleString('id-ID');
                const txId = db.seq.tx++;
                db.transactions.push({ id: txId, user_id: u.id, type: 'gift_sent', amount_coins: -cost, amount_idr: totalIdr, method: 'Saldo Coin', invoice: 'COIN-LG-' + String(txId).padStart(6, '0'), note: `Sawer ${qty} Coin (Rp ${idrText}) ke ${t ? t.display_name : 'Kreator'}`, created_at: nowStr() });
                let live_message = null;
                if (Number(body.room_id) > 0) {
                    const r = db.rooms.find((x) => x.id === Number(body.room_id));
                    if (r) r.total_gifts += cost;
                    live_message = { id: db.seq.live_msgs++, room_id: Number(body.room_id), user_id: u.id, type: 'gift', content: `mengirim ${qty} Coin (Rp ${idrText})` + (body.note ? ` — "${body.note}"` : ''), gift: giftPayload, created_at: nowStr() };
                    db.live_messages.push(live_message);
                }
                saveDb(db);
                return { ok: true, balance: u.coins, gift: giftPayload, live_message, message: `Berhasil mengirim ${qty} Coin (Rp ${idrText})!` };
            }
            case 'deposit_packages':
                return { ok: true, coin_price_idr: 100, packages: PACKAGES, methods: METHODS };
            case 'deposit_create': {
                const u = needAuth();
                const pkg = PACKAGES.find((p) => p.id === body.package_id);
                const pm = METHODS.find((m) => m.id === body.payment_method);
                u.coins += pkg.coins;
                const txId = db.seq.tx++;
                const tx = { id: txId, user_id: u.id, type: 'deposit', amount_coins: pkg.coins, amount_idr: pkg.price_idr, method: pm.name, invoice: 'INV-LG-' + String(txId).padStart(6, '0'), note: `Deposit ${pkg.coins} Coin (Rp ${pkg.price_idr.toLocaleString('id-ID')})`, created_at: nowStr() };
                db.transactions.push(tx);
                saveDb(db);
                return { ok: true, balance: u.coins, transaction: tx, message: `Deposit berhasil! +${pkg.coins} Coin ditambahkan.` };
            }
            case 'transactions': {
                const u = needAuth();
                return { ok: true, transactions: db.transactions.filter((t) => t.user_id === u.id).slice().reverse() };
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
