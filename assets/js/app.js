/**
 * LIVEGO Frontend Application (assets/js/app.js)
 * Terhubung ke api.php (mendukung login online lintas perangkat via Bearer Token)
 */
(function () {
    'use strict';

    const STORAGE_TOKEN_KEY = 'livego_auth_token';
    const STORAGE_API_KEY = 'livego_api_url';

    const state = {
        apiUrl: localStorage.getItem(STORAGE_API_KEY) || (window.LIVEGO_CONFIG && window.LIVEGO_CONFIG.DEFAULT_API_URL) || './api.php',
        token: localStorage.getItem(STORAGE_TOKEN_KEY) || '',
        useLocalFallback: false,
        user: null,
        activeView: 'live',
        liveCategory: 'Semua',
        creatorCategory: 'Semua',
        rooms: [],
        creators: [],
        statuses: [],
        gifts: [],
        depositPackages: [],
        paymentMethods: [],
        selectedPackageId: 'pkg_600',
        selectedMethodId: 'qris',
        // Active Live Room
        activeRoomId: null,
        activeRoom: null,
        lastLiveMsgId: 0,
        shownGiftMsgIds: new Set(),
        livePollTimer: null,
        cameraStream: null,
        // Gift Modal
        giftTargetUserId: null,
        giftTargetName: '',
        giftRoomId: 0,
        giftCategory: 'all',
        selectedGiftId: null,
        giftQty: 1,
        // DM
        dmConversations: [],
        activeDmUserId: null,
        dmPollTimer: null,
        allUsersCache: []
    };

    // --- Helpers ---
    const $ = (id) => document.getElementById(id);

    function esc(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatIdr(n) {
        return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
    }

    function formatNum(n) {
        return Number(n || 0).toLocaleString('id-ID');
    }

    function initials(name) {
        const parts = String(name || 'LG').trim().split(/\s+/);
        return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
    }

    function fallbackThumb(src) {
        const map = window.LIVEGO_THUMB_FALLBACKS || {};
        return map[src] || map['assets/img/live_music.jpg'] || '';
    }

    function renderAvatarHtml(u, sizeClass = '') {
        if (!u) return `<div class="avatar ${sizeClass}" style="background:#FF3358;">LG</div>`;
        const init = esc(initials(u.display_name || u.username));
        if (u.avatar_url) {
            return `<div class="avatar ${sizeClass}" style="background:${esc(u.avatar_color || '#FF3358')};"><img src="${esc(u.avatar_url)}" alt="${esc(u.display_name)}" onerror="this.remove()"><span>${init}</span></div>`;
        }
        return `<div class="avatar ${sizeClass}" style="background:${esc(u.avatar_color || '#FF3358')};">${init}</div>`;
    }

    function toast(msg, type = 'success') {
        const box = $('toastContainer');
        const el = document.createElement('div');
        el.className = `toast toast-${type}`;
        el.textContent = msg;
        box.appendChild(el);
        setTimeout(() => {
            el.style.opacity = '0';
            el.style.transition = 'opacity 0.25s';
            setTimeout(() => el.remove(), 260);
        }, 3400);
    }

    function openModal(id) {
        const el = $(id);
        if (el) el.classList.add('open');
    }

    function closeModal(id) {
        const el = $(id);
        if (el) el.classList.remove('open');
    }

    // --- API Client ---
    async function api(action, options = {}) {
        if (state.useLocalFallback && window.LIVEGO_LOCAL_ENGINE) {
            return window.LIVEGO_LOCAL_ENGINE.handle(action, {
                params: options.params || {},
                body: options.body || {},
                token: state.token
            });
        }
        const method = options.method || 'GET';
        const params = new URLSearchParams({ action, ...(options.params || {}) });
        const sep = state.apiUrl.includes('?') ? '&' : '?';
        const url = `${state.apiUrl}${sep}${params.toString()}`;

        const headers = { 'Accept': 'application/json' };
        if (state.token) {
            headers['Authorization'] = `Bearer ${state.token}`;
            headers['X-LiveGo-Token'] = state.token;
        }
        let body;
        if (method !== 'GET' && options.body !== undefined) {
            headers['Content-Type'] = 'application/json';
            body = JSON.stringify(options.body);
        }

        const resp = await fetch(url, { method, headers, body });
        const text = await resp.text();
        let data;
        try {
            data = JSON.parse(text);
        } catch (_) {
            throw new Error('Server tidak mengembalikan JSON valid (pastikan dijalankan di PHP server).');
        }
        if (!resp.ok || data.ok === false) {
            const err = new Error(data.error || `HTTP ${resp.status}`);
            err.status = resp.status;
            err.data = data;
            throw err;
        }
        return data;
    }

    // --- Auth & Session ---
    function setAuth(token, user) {
        state.token = token || '';
        state.user = user || null;
        if (state.token) {
            localStorage.setItem(STORAGE_TOKEN_KEY, state.token);
        } else {
            localStorage.removeItem(STORAGE_TOKEN_KEY);
        }
        updateAuthUI();
    }

    function updateAuthUI() {
        const authBtn = $('topbarAuthBtn');
        const coinVal = $('topbarCoinValue');
        const depBal = $('depositBalanceValue');
        const giftBal = $('giftModalBalance');

        if (state.user) {
            authBtn.textContent = `👤 ${state.user.display_name}`;
            coinVal.textContent = formatNum(state.user.coins || 0);
            if (depBal) depBal.textContent = formatNum(state.user.coins || 0);
            if (giftBal) giftBal.textContent = `🪙 ${formatNum(state.user.coins || 0)}`;
        } else {
            authBtn.textContent = 'Masuk / Daftar';
            coinVal.textContent = '0';
            if (depBal) depBal.textContent = '0';
            if (giftBal) giftBal.textContent = '🪙 0';
        }
        renderProfileView();
    }

    function requireLogin(promptMsg = 'Silakan login akun LIVEGO terlebih dahulu.') {
        if (!state.user) {
            toast(promptMsg, 'error');
            openModal('authModal');
            return false;
        }
        return true;
    }

    async function checkServerAndSession() {
        $('serverUrlLabel').textContent = state.apiUrl;
        if ($('apiEndpointInput')) $('apiEndpointInput').value = state.apiUrl;
        state.useLocalFallback = false;
        try {
            const ping = await api('ping');
            $('serverDot').className = 'dot dot-online';
            $('serverStatusText').textContent = `Online • ${ping.users_count} Akun`;
            $('navLiveCount').textContent = ping.live_rooms_count || 0;
        } catch (e) {
            if (window.LIVEGO_LOCAL_ENGINE) {
                state.useLocalFallback = true;
                const ping = await api('ping');
                $('serverDot').className = 'dot dot-online';
                $('serverStatusText').textContent = `Mode Preview • ${ping.users_count} Akun`;
                $('serverUrlLabel').textContent = 'Lokal (Atur api.php di Profil)';
                $('navLiveCount').textContent = ping.live_rooms_count || 0;
            } else {
                $('serverDot').className = 'dot dot-offline';
                $('serverStatusText').textContent = 'Server Offline';
                toast('Tidak dapat terhubung ke api.php. Cek pengaturan URL API di menu Profil.', 'error');
                return;
            }
        }

        try {
            const me = await api('me');
            if (me.authenticated && me.user) {
                setAuth(state.token, me.user);
                updateDmBadge(me.unread_dms || 0);
            } else {
                setAuth('', null);
            }
        } catch (e) {
            setAuth('', null);
        }
    }

    function updateDmBadge(count) {
        const badge = $('navDmBadge');
        if (count > 0) {
            badge.textContent = count;
            badge.style.display = 'inline-block';
        } else {
            badge.style.display = 'none';
        }
    }

    // --- Navigation ---
    function switchView(viewName) {
        state.activeView = viewName;
        document.querySelectorAll('.view-section').forEach((s) => s.classList.remove('active'));
        const target = $(`view-${viewName}`);
        if (target) target.classList.add('active');

        document.querySelectorAll('.sidebar .nav-item, .mobile-nav button').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.view === viewName);
        });

        if (viewName !== 'live') stopLivePolling();
        if (viewName !== 'messages') stopDmPolling();

        if (viewName === 'live') {
            if (!state.activeRoomId) loadLiveRooms();
        } else if (viewName === 'creators') {
            loadCreators();
        } else if (viewName === 'status') {
            loadStatuses();
        } else if (viewName === 'messages') {
            loadDmView();
        } else if (viewName === 'deposit') {
            loadDepositView();
        } else if (viewName === 'profile') {
            renderProfileView();
        }
    }

    // --- LIVE ROOMS & THEATER ---
    async function loadLiveRooms() {
        try {
            const data = await api('live_list', { params: { category: state.liveCategory } });
            state.rooms = data.rooms || [];
            $('navLiveCount').textContent = state.rooms.length;
            renderLiveRoomsGrid();
        } catch (e) {
            toast('Gagal memuat daftar live: ' + e.message, 'error');
        }
    }

    function renderLiveRoomsGrid() {
        const grid = $('liveRoomsGrid');
        const q = ($('globalSearchInput')?.value || '').trim().toLowerCase();
        const filtered = state.rooms.filter((r) => {
            if (!q) return true;
            return (r.title + ' ' + r.category + ' ' + (r.host?.display_name || '') + ' ' + (r.host?.username || '')).toLowerCase().includes(q);
        });

        if (!filtered.length) {
            grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Belum ada siaran live di kategori ini. Klik <strong>Mulai Siaran Live</strong> untuk menjadi yang pertama!</div>`;
            return;
        }

        grid.innerHTML = filtered.map((r) => {
            const thumb = r.thumbnail || 'assets/img/live_music.jpg';
            const fb = fallbackThumb(thumb);
            return `
            <article class="live-card" data-room-id="${r.id}">
                <div class="live-thumb">
                    <img src="${esc(thumb)}" alt="${esc(r.title)}" onerror="this.onerror=null;this.src='${fb}';">
                    <div class="live-thumb-overlay">
                        <div class="live-badges">
                            <span class="badge-live">LIVE</span>
                            <span class="badge-viewers">👁 ${formatNum(r.viewers)}</span>
                        </div>
                        <div style="display:flex;justify-content:space-between;align-items:center;">
                            <span class="tag-pill" style="background:rgba(11,13,17,0.75);color:#fff;">${esc(r.category)}</span>
                            <span class="badge-viewers" style="color:var(--accent-gold);">🪙 ${formatNum(r.total_gifts)}</span>
                        </div>
                    </div>
                </div>
                <div class="live-card-body">
                    ${renderAvatarHtml(r.host)}
                    <div style="min-width:0;flex:1;">
                        <div class="live-card-title">${esc(r.title)}</div>
                        <div class="live-card-meta">
                            <span>${esc(r.host?.display_name || 'Kreator')}</span>
                            ${r.host?.verified ? '<span class="verified-badge">✓</span>' : ''}
                            <span>• @${esc(r.host?.username || '')}</span>
                        </div>
                    </div>
                </div>
            </article>
        `;
        }).join('');

        grid.querySelectorAll('.live-card').forEach((card) => {
            card.addEventListener('click', () => enterLiveRoom(Number(card.dataset.roomId)));
        });
    }

    async function enterLiveRoom(roomId) {
        state.activeRoomId = roomId;
        state.lastLiveMsgId = 0;
        $('liveListContainer').style.display = 'none';
        $('liveRoomTheater').style.display = 'block';
        $('liveChatMessages').innerHTML = '';
        $('giftBannerOverlay').innerHTML = '';

        await loadGiftsCatalog();
        renderQuickGiftBar();
        await pollLiveRoom(true);
        startLivePolling();
    }

    function leaveLiveRoom() {
        stopLivePolling();
        stopCamera();
        state.activeRoomId = null;
        state.activeRoom = null;
        $('liveRoomTheater').style.display = 'none';
        $('liveListContainer').style.display = 'block';
        loadLiveRooms();
    }

    function startLivePolling() {
        stopLivePolling();
        const ms = (window.LIVEGO_CONFIG && window.LIVEGO_CONFIG.POLL_INTERVAL_MS) || 3000;
        state.livePollTimer = setInterval(() => pollLiveRoom(false), ms);
    }

    function stopLivePolling() {
        if (state.livePollTimer) {
            clearInterval(state.livePollTimer);
            state.livePollTimer = null;
        }
    }

    async function pollLiveRoom(isInitial) {
        if (!state.activeRoomId) return;
        try {
            const data = await api('live_detail', {
                params: { room_id: state.activeRoomId, since_id: state.lastLiveMsgId }
            });
            const room = data.room;
            state.activeRoom = room;

            const thumbUrl = room.thumbnail || 'assets/img/live_music.jpg';
            const stageImg = $('stageThumb');
            stageImg.onerror = () => { stageImg.onerror = null; stageImg.src = fallbackThumb(thumbUrl); };
            stageImg.src = thumbUrl;
            $('stageTitle').textContent = room.title;
            $('stageCategory').textContent = `Kategori: ${room.category} • Dimulai ${room.started_at}`;
            $('stageViewers').textContent = `👁 ${formatNum(room.viewers)}`;
            $('stageTotalGifts').textContent = `🪙 ${formatNum(room.total_gifts)}`;

            if (room.host) {
                $('stageHostAvatar').outerHTML = renderAvatarHtml(room.host, 'avatar-sm').replace('<div ', '<div id="stageHostAvatar" ');
                $('stageHostName').innerHTML = `${esc(room.host.display_name)} ${room.host.verified ? '<span class="verified-badge">✓</span>' : ''}`;
                $('stageHostSub').textContent = `@${room.host.username} • ${formatNum(room.host.followers_count)} pengikut`;
                const isMe = state.user && state.user.id === room.host.id;
                $('stageFollowBtn').style.display = isMe ? 'none' : 'inline-flex';
                $('stageFollowBtn').textContent = room.host.is_following ? 'Mengikuti' : 'Ikuti';
                $('stageFollowBtn').className = room.host.is_following ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm';
                $('btnEndMyLive').style.display = isMe ? 'inline-flex' : 'none';
                $('btnToggleCamera').style.display = isMe ? 'inline-flex' : 'none';
            }

            const msgs = data.messages || [];
            if (msgs.length) {
                appendLiveMessages(msgs, !isInitial);
                state.lastLiveMsgId = msgs[msgs.length - 1].id;
            }
        } catch (e) {
            if (isInitial) {
                toast('Gagal masuk ruang live: ' + e.message, 'error');
                leaveLiveRoom();
            }
        }
    }

    function appendLiveMessages(msgs, triggerEffects) {
        const wrap = $('liveChatMessages');
        msgs.forEach((m) => {
            const el = document.createElement('div');
            if (m.type === 'system') {
                el.className = 'chat-msg-system';
                el.textContent = m.content;
            } else if (m.type === 'gift') {
                el.className = 'chat-msg chat-msg-gift';
                el.innerHTML = `
                    ${renderAvatarHtml(m.user, 'avatar-sm')}
                    <div style="min-width:0;flex:1;">
                        <span class="chat-author" style="color:var(--accent-gold);" data-uid="${m.user?.id || ''}">${esc(m.user?.display_name || 'User')}</span>
                        <span>${esc(m.gift?.icon || '🎁')} ${esc(m.content)}</span>
                    </div>
                `;
                if (triggerEffects && m.gift && !state.shownGiftMsgIds.has(m.id)) {
                    state.shownGiftMsgIds.add(m.id);
                    showGiftBanner(m.user?.display_name || 'Penonton', m.gift);
                    spawnFloatingEmoji(m.gift.icon || '🎁', m.gift.effect === 'mega' ? 10 : 5);
                }
            } else {
                el.className = 'chat-msg';
                el.innerHTML = `
                    ${renderAvatarHtml(m.user, 'avatar-sm')}
                    <div style="min-width:0;flex:1;">
                        <span class="chat-author" data-uid="${m.user?.id || ''}">${esc(m.user?.display_name || 'User')}</span>
                        ${m.user?.verified ? '<span class="verified-badge">✓</span> ' : ''}
                        <span style="color:var(--text-primary);word-break:break-word;">${esc(m.content)}</span>
                    </div>
                `;
            }
            el.querySelectorAll('.chat-author[data-uid]').forEach((a) => {
                a.addEventListener('click', () => {
                    if (a.dataset.uid) openPublicProfile(Number(a.dataset.uid));
                });
            });
            wrap.appendChild(el);
        });
        wrap.scrollTop = wrap.scrollHeight;
    }

    function showGiftBanner(senderName, gift) {
        const overlay = $('giftBannerOverlay');
        const b = document.createElement('div');
        b.className = 'gift-banner';
        b.innerHTML = `
            <span class="gift-banner-icon">${esc(gift.icon)}</span>
            <div>
                <div style="font-weight:700;font-size:13px;color:var(--accent-gold);">${esc(senderName)}</div>
                <div style="font-size:12px;">Mengirim <strong>${esc(gift.name)} x${gift.qty || 1}</strong> (${formatNum(gift.total_coins)} Koin)</div>
            </div>
        `;
        overlay.appendChild(b);
        setTimeout(() => b.remove(), 4200);
    }

    function spawnFloatingEmoji(emoji, count = 4) {
        const layer = $('floatingFxLayer');
        if (!layer) return;
        for (let i = 0; i < count; i++) {
            setTimeout(() => {
                const span = document.createElement('span');
                span.className = 'floating-emoji';
                span.textContent = emoji;
                span.style.left = (15 + Math.random() * 70) + '%';
                layer.appendChild(span);
                setTimeout(() => span.remove(), 2700);
            }, i * 160);
        }
    }

    function renderQuickGiftBar() {
        const bar = $('quickGiftBar');
        const quickIds = ['koin_emas', 'mawar', 'kucing_gemoy', 'kopi_santai', 'panda_imut', 'singa_emas', 'naga_langit'];
        const quickGifts = state.gifts.filter((g) => quickIds.includes(g.id));
        bar.innerHTML = `<span style="font-size:12px;color:var(--text-secondary);white-space:nowrap;">Sawer Cepat:</span>` +
            quickGifts.map((g) => `
                <button type="button" class="quick-gift-btn" data-gift-id="${g.id}">
                    <span>${g.icon}</span>
                    <span>${esc(g.name)}</span>
                    <span class="quick-gift-price">🪙${g.price}</span>
                </button>
            `).join('');

        bar.querySelectorAll('.quick-gift-btn').forEach((btn) => {
            btn.addEventListener('click', () => quickSendGift(btn.dataset.giftId));
        });
    }

    async function quickSendGift(giftId) {
        if (!requireLogin('Masuk untuk mengirim Gift Saweran.')) return;
        if (!state.activeRoom) return;
        try {
            const res = await api('gift_send', {
                method: 'POST',
                body: {
                    gift_id: giftId,
                    qty: 1,
                    target_user_id: state.activeRoom.host_id,
                    room_id: state.activeRoom.id
                }
            });
            state.user.coins = res.balance;
            updateAuthUI();
            if (res.live_message && res.live_message.id) state.shownGiftMsgIds.add(res.live_message.id);
            showGiftBanner(state.user.display_name, res.gift);
            spawnFloatingEmoji(res.gift.icon, res.gift.effect === 'mega' ? 10 : 5);
            toast(res.message, 'gold');
            pollLiveRoom(false);
        } catch (e) {
            toast(e.message, 'error');
            if (e.status === 402) switchView('deposit');
        }
    }

    async function toggleCamera() {
        const video = $('stageCameraVideo');
        const img = $('stageThumb');
        if (state.cameraStream) {
            stopCamera();
            return;
        }
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
            state.cameraStream = stream;
            video.srcObject = stream;
            video.style.display = 'block';
            img.style.display = 'none';
            $('btnToggleCamera').textContent = '📷 Matikan Kamera';
            toast('Kamera live aktif!');
        } catch (e) {
            toast('Tidak dapat mengakses kamera perangkat: ' + e.message, 'error');
        }
    }

    function stopCamera() {
        if (state.cameraStream) {
            state.cameraStream.getTracks().forEach((t) => t.stop());
            state.cameraStream = null;
        }
        if ($('stageCameraVideo')) $('stageCameraVideo').style.display = 'none';
        if ($('stageThumb')) $('stageThumb').style.display = 'block';
        if ($('btnToggleCamera')) $('btnToggleCamera').textContent = '📷 Aktifkan Kamera';
    }

    // --- CREATORS / ARTISTS ---
    async function loadCreators() {
        try {
            const q = ($('creatorSearchInput')?.value || '').trim();
            const data = await api('creators', {
                params: { category: state.creatorCategory, q }
            });
            state.creators = data.creators || [];
            renderCreatorsGrid();
        } catch (e) {
            toast('Gagal memuat kreator: ' + e.message, 'error');
        }
    }

    function renderCreatorsGrid() {
        const grid = $('creatorsGrid');
        if (!state.creators.length) {
            grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Kreator tidak ditemukan.</div>`;
            return;
        }
        grid.innerHTML = state.creators.map((c) => `
            <div class="creator-card">
                <div class="creator-top">
                    <div style="cursor:pointer;" class="open-profile-trigger" data-uid="${c.id}">
                        ${renderAvatarHtml(c, 'avatar-lg')}
                    </div>
                    <div style="min-width:0;flex:1;">
                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                            <strong style="font-size:15px;cursor:pointer;" class="open-profile-trigger" data-uid="${c.id}">${esc(c.display_name)}</strong>
                            ${c.verified ? '<span class="verified-badge">✓</span>' : ''}
                            ${c.is_live ? '<span class="badge-live" style="padding:2px 6px;font-size:10px;">LIVE</span>' : ''}
                        </div>
                        <div style="font-size:12px;color:var(--text-secondary);">@${esc(c.username)} • ${esc(c.category)}</div>
                        <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">📍 ${esc(c.location || 'Indonesia')}</div>
                    </div>
                </div>
                <p style="font-size:13px;color:var(--text-secondary);min-height:38px;">${esc(c.bio || 'Kreator aktif di LIVEGO.')}</p>
                <div class="creator-stats">
                    <div>
                        <div class="stat-val">${formatNum(c.followers_count)}</div>
                        <div class="stat-lbl">Pengikut</div>
                    </div>
                    <div>
                        <div class="stat-val" style="color:var(--accent-gold);">${formatNum(c.earned_coins)}</div>
                        <div class="stat-lbl">Koin Sawer</div>
                    </div>
                    <div>
                        <div class="stat-val">${c.is_live ? formatNum(c.live_viewers) : '—'}</div>
                        <div class="stat-lbl">Penonton</div>
                    </div>
                </div>
                <div class="creator-actions">
                    ${c.is_live ? `<button class="btn btn-primary btn-sm watch-live-btn" data-room-id="${c.live_room_id}" style="flex:1;">📺 Tonton Live</button>` : ''}
                    <button class="btn ${c.is_following ? 'btn-secondary' : 'btn-primary'} btn-sm follow-btn" data-uid="${c.id}" style="${c.is_live ? '' : 'flex:1;'}">
                        ${c.is_following ? 'Mengikuti' : '+ Ikuti'}
                    </button>
                    <button class="btn btn-secondary btn-sm dm-btn" data-uid="${c.id}" title="Chat Pribadi">💬</button>
                    <button class="btn btn-gold btn-sm gift-btn" data-uid="${c.id}" data-name="${esc(c.display_name)}" title="Kirim Gift">🎁</button>
                </div>
            </div>
        `).join('');

        grid.querySelectorAll('.open-profile-trigger').forEach((el) => {
            el.addEventListener('click', () => openPublicProfile(Number(el.dataset.uid)));
        });
        grid.querySelectorAll('.watch-live-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                switchView('live');
                enterLiveRoom(Number(btn.dataset.roomId));
            });
        });
        grid.querySelectorAll('.follow-btn').forEach((btn) => {
            btn.addEventListener('click', () => toggleFollow(Number(btn.dataset.uid), loadCreators));
        });
        grid.querySelectorAll('.dm-btn').forEach((btn) => {
            btn.addEventListener('click', () => startDmWith(Number(btn.dataset.uid)));
        });
        grid.querySelectorAll('.gift-btn').forEach((btn) => {
            btn.addEventListener('click', () => openGiftModal(Number(btn.dataset.uid), btn.dataset.name, 0));
        });
    }

    async function toggleFollow(targetUserId, onDone) {
        if (!requireLogin('Masuk untuk mengikuti kreator.')) return;
        try {
            const res = await api('follow_toggle', { method: 'POST', body: { target_user_id: targetUserId } });
            toast(res.is_following ? 'Berhasil mengikuti!' : 'Berhenti mengikuti.');
            if (onDone) onDone(res);
        } catch (e) {
            toast(e.message, 'error');
        }
    }

    // --- STATUS & KOMENTAR PEMILIK AKUN ---
    async function loadStatuses() {
        try {
            const data = await api('statuses_list');
            state.statuses = data.statuses || [];
            renderStatusesFeed();
        } catch (e) {
            toast('Gagal memuat status: ' + e.message, 'error');
        }
    }

    function renderStatusesFeed() {
        const feed = $('statusesFeed');
        if (!state.statuses.length) {
            feed.innerHTML = `<div class="empty-state">Belum ada status kreator. Buat status pertamamu di atas!</div>`;
            return;
        }
        feed.innerHTML = state.statuses.map((st) => `
            <article class="status-card" data-status-id="${st.id}">
                <div class="status-header">
                    <div style="display:flex;align-items:center;gap:11px;cursor:pointer;" class="open-profile-trigger" data-uid="${st.user.id}">
                        ${renderAvatarHtml(st.user)}
                        <div>
                            <div style="font-weight:700;font-size:14.5px;">
                                ${esc(st.user.display_name)}
                                ${st.user.verified ? '<span class="verified-badge">✓</span>' : ''}
                                ${st.user.role === 'creator' ? '<span class="tag-pill" style="margin-left:4px;font-size:10.5px;">Kreator</span>' : ''}
                            </div>
                            <div style="font-size:12px;color:var(--text-secondary);">@${esc(st.user.username)} • ${esc(st.created_at)}</div>
                        </div>
                    </div>
                    <button class="btn btn-ghost btn-sm gift-status-btn" data-uid="${st.user.id}" data-name="${esc(st.user.display_name)}">🎁 Sawer</button>
                </div>

                <div class="status-tags">
                    ${st.mood ? `<span class="tag-pill">${esc(st.mood)}</span>` : ''}
                    <span class="tag-pill">#${esc(st.tag || 'Umum')}</span>
                </div>

                <div class="status-body">${esc(st.content)}</div>

                <div class="status-actions">
                    <button class="btn btn-secondary btn-sm like-status-btn" data-id="${st.id}" style="${st.liked_by_me ? 'color:var(--accent-live);' : ''}">
                        ${st.liked_by_me ? '❤️' : '🤍'} <span>${st.likes_count} Suka</span>
                    </button>
                    <span style="font-size:12.5px;color:var(--text-secondary);">💬 ${st.comments.length} Komentar</span>
                </div>

                <div class="comments-box">
                    ${st.comments.map((c) => `
                        <div class="comment-item">
                            ${renderAvatarHtml(c.user, 'avatar-sm')}
                            <div style="min-width:0;flex:1;">
                                <div style="font-size:12.5px;">
                                    <strong style="cursor:pointer;" class="open-profile-trigger" data-uid="${c.user?.id || ''}">${esc(c.user?.display_name || 'Pengguna')}</strong>
                                    ${c.user?.verified ? '<span class="verified-badge">✓</span>' : ''}
                                    <span style="color:var(--text-muted);font-size:11px;margin-left:6px;">${esc(c.created_at)}</span>
                                </div>
                                <div style="font-size:13.5px;margin-top:2px;">${esc(c.content)}</div>
                            </div>
                        </div>
                    `).join('')}

                    <form class="comment-form" data-status-id="${st.id}">
                        <input type="text" placeholder="Tulis komentar untuk status ${esc(st.user.display_name)}..." required>
                        <button type="submit" class="btn btn-primary btn-sm">Komentar</button>
                    </form>
                </div>
            </article>
        `).join('');

        feed.querySelectorAll('.open-profile-trigger').forEach((el) => {
            el.addEventListener('click', () => {
                if (el.dataset.uid) openPublicProfile(Number(el.dataset.uid));
            });
        });
        feed.querySelectorAll('.gift-status-btn').forEach((btn) => {
            btn.addEventListener('click', () => openGiftModal(Number(btn.dataset.uid), btn.dataset.name, 0));
        });
        feed.querySelectorAll('.like-status-btn').forEach((btn) => {
            btn.addEventListener('click', async () => {
                if (!requireLogin('Masuk untuk menyukai status.')) return;
                try {
                    await api('status_like', { method: 'POST', body: { status_id: Number(btn.dataset.id) } });
                    loadStatuses();
                } catch (e) {
                    toast(e.message, 'error');
                }
            });
        });
        feed.querySelectorAll('.comment-form').forEach((form) => {
            form.addEventListener('submit', async (ev) => {
                ev.preventDefault();
                if (!requireLogin('Masuk untuk menulis komentar pada status.')) return;
                const input = form.querySelector('input');
                const content = input.value.trim();
                if (!content) return;
                try {
                    await api('status_comment_add', {
                        method: 'POST',
                        body: { status_id: Number(form.dataset.statusId), content }
                    });
                    input.value = '';
                    toast('Komentar berhasil dikirim!');
                    loadStatuses();
                } catch (e) {
                    toast(e.message, 'error');
                }
            });
        });
    }

    // --- DIRECT MESSAGES (CHAT ANTAR PROFIL) ---
    async function loadDmView() {
        if (!state.user) {
            $('dmConversationsList').innerHTML = `<div class="empty-state">Silakan <strong>Masuk / Daftar</strong> untuk menggunakan Chat Antar Profil.</div>`;
            $('dmMessagesList').innerHTML = `<div class="empty-state"><button class="btn btn-primary" id="dmLoginCta">Masuk Sekarang</button></div>`;
            const cta = $('dmLoginCta');
            if (cta) cta.addEventListener('click', () => openModal('authModal'));
            $('dmSendForm').style.display = 'none';
            return;
        }
        try {
            const [convRes, usersRes] = await Promise.all([api('dm_conversations'), api('users')]);
            state.dmConversations = convRes.conversations || [];
            state.allUsersCache = (usersRes.users || []).filter((u) => u.id !== state.user.id);
            renderDmSidebar();
            if (state.activeDmUserId) {
                await loadDmThread(state.activeDmUserId);
            }
            startDmPolling();
        } catch (e) {
            toast('Gagal memuat pesan: ' + e.message, 'error');
        }
    }

    function renderDmSidebar() {
        const q = ($('dmUserSearch')?.value || '').trim().toLowerCase();
        const box = $('dmConversationsList');

        if (q) {
            const matches = state.allUsersCache.filter((u) =>
                (u.display_name + ' ' + u.username).toLowerCase().includes(q)
            );
            if (!matches.length) {
                box.innerHTML = `<div class="empty-state" style="padding:20px;">Akun tidak ditemukan.</div>`;
                return;
            }
            box.innerHTML = matches.map((u) => `
                <div class="dm-thread-item ${state.activeDmUserId === u.id ? 'active' : ''}" data-uid="${u.id}">
                    ${renderAvatarHtml(u)}
                    <div style="min-width:0;flex:1;">
                        <div style="font-weight:700;font-size:13.5px;">${esc(u.display_name)}</div>
                        <div style="font-size:12px;color:var(--text-secondary);">@${esc(u.username)} • Mulai chat</div>
                    </div>
                </div>
            `).join('');
        } else {
            const existingIds = new Set(state.dmConversations.map((c) => c.user.id));
            const suggestions = state.allUsersCache.filter((u) => !existingIds.has(u.id)).slice(0, 4);

            let html = state.dmConversations.map((c) => `
                <div class="dm-thread-item ${state.activeDmUserId === c.user.id ? 'active' : ''}" data-uid="${c.user.id}">
                    ${renderAvatarHtml(c.user)}
                    <div style="min-width:0;flex:1;">
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                            <strong style="font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(c.user.display_name)}</strong>
                            ${c.unread > 0 ? `<span class="nav-badge">${c.unread}</span>` : ''}
                        </div>
                        <div style="font-size:12px;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(c.last_message)}</div>
                    </div>
                </div>
            `).join('');

            if (suggestions.length) {
                html += `<div style="padding:10px 14px 4px;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">Akun Lainnya</div>`;
                html += suggestions.map((u) => `
                    <div class="dm-thread-item" data-uid="${u.id}">
                        ${renderAvatarHtml(u, 'avatar-sm')}
                        <div style="min-width:0;flex:1;">
                            <div style="font-weight:600;font-size:13px;">${esc(u.display_name)}</div>
                            <div style="font-size:11.5px;color:var(--text-muted);">@${esc(u.username)}</div>
                        </div>
                    </div>
                `).join('');
            }
            box.innerHTML = html || `<div class="empty-state" style="padding:20px;">Belum ada percakapan.</div>`;
        }

        box.querySelectorAll('.dm-thread-item').forEach((item) => {
            item.addEventListener('click', () => loadDmThread(Number(item.dataset.uid)));
        });
    }

    async function loadDmThread(withUserId) {
        state.activeDmUserId = withUserId;
        renderDmSidebar();
        try {
            const data = await api('dm_messages', { params: { with_user_id: withUserId } });
            const other = data.with_user;
            $('dmChatHeader').innerHTML = `
                <div style="display:flex;align-items:center;gap:10px;cursor:pointer;" id="dmHeaderProfileBtn">
                    ${renderAvatarHtml(other, 'avatar-sm')}
                    <div>
                        <div style="font-weight:700;font-size:14px;">${esc(other.display_name)} ${other.verified ? '<span class="verified-badge">✓</span>' : ''}</div>
                        <div style="font-size:11.5px;color:var(--text-secondary);">@${esc(other.username)}</div>
                    </div>
                </div>
                <button class="btn btn-gold btn-sm" id="dmHeaderGiftBtn">🎁 Kirim Gift</button>
            `;
            $('dmHeaderProfileBtn').addEventListener('click', () => openPublicProfile(other.id));
            $('dmHeaderGiftBtn').addEventListener('click', () => openGiftModal(other.id, other.display_name, 0));

            const list = $('dmMessagesList');
            const msgs = data.messages || [];
            if (!msgs.length) {
                list.innerHTML = `<div class="empty-state">Belum ada pesan dengan ${esc(other.display_name)}. Sapa sekarang!</div>`;
            } else {
                list.innerHTML = msgs.map((m) => {
                    const isOut = Number(m.from_id) === Number(state.user.id);
                    return `
                        <div class="dm-bubble ${isOut ? 'dm-bubble-out' : 'dm-bubble-in'}">
                            <div>${esc(m.content)}</div>
                            <span class="dm-time">${esc(m.created_at)}</span>
                        </div>
                    `;
                }).join('');
                list.scrollTop = list.scrollHeight;
            }
            $('dmSendForm').style.display = 'flex';
        } catch (e) {
            toast('Gagal membuka obrolan: ' + e.message, 'error');
        }
    }

    function startDmPolling() {
        stopDmPolling();
        state.dmPollTimer = setInterval(() => {
            if (state.activeView === 'messages' && state.user && state.activeDmUserId) {
                loadDmThread(state.activeDmUserId);
            }
        }, 4000);
    }

    function stopDmPolling() {
        if (state.dmPollTimer) {
            clearInterval(state.dmPollTimer);
            state.dmPollTimer = null;
        }
    }

    function startDmWith(userId) {
        if (!requireLogin('Masuk untuk mengirim pesan pribadi.')) return;
        if (state.user && state.user.id === userId) {
            toast('Ini adalah akun kamu sendiri.', 'error');
            return;
        }
        state.activeDmUserId = userId;
        closeModal('publicProfileModal');
        switchView('messages');
    }

    // --- GIFT MODAL ---
    async function loadGiftsCatalog() {
        if (state.gifts.length) return;
        const data = await api('gift_catalog');
        state.gifts = data.gifts || [];
    }

    async function openGiftModal(targetUserId, targetName, roomId = 0) {
        if (!requireLogin('Masuk untuk mengirim Gift Coin, Binatang, atau Saweran.')) return;
        await loadGiftsCatalog();
        state.giftTargetUserId = targetUserId;
        state.giftTargetName = targetName;
        state.giftRoomId = roomId;
        state.giftQty = 1;
        state.selectedGiftId = state.gifts[0]?.id || null;

        $('giftTargetLabel').textContent = `Penerima: ${targetName}`;
        $('giftNoteInput').value = '';
        document.querySelectorAll('.gift-qty-btn').forEach((b) => b.classList.toggle('active', b.dataset.qty === '1'));
        updateAuthUI();
        renderGiftGrid();
        openModal('giftModal');
    }

    function renderGiftGrid() {
        const grid = $('giftCatalogGrid');
        const items = state.gifts.filter((g) => {
            if (state.giftCategory === 'all') return true;
            if (state.giftCategory === 'saweran') return g.category === 'saweran' || g.category === 'coin';
            return g.category === state.giftCategory;
        });

        grid.innerHTML = items.map((g) => `
            <div class="gift-item ${state.selectedGiftId === g.id ? 'selected' : ''}" data-gid="${g.id}">
                <div class="gift-item-icon">${g.icon}</div>
                <div class="gift-item-name">${esc(g.name)}</div>
                <div class="gift-item-price">🪙 ${formatNum(g.price)}</div>
            </div>
        `).join('');

        grid.querySelectorAll('.gift-item').forEach((el) => {
            el.addEventListener('click', () => {
                state.selectedGiftId = el.dataset.gid;
                renderGiftGrid();
            });
        });

        const sel = state.gifts.find((g) => g.id === state.selectedGiftId);
        if (sel) {
            const total = sel.price * state.giftQty;
            $('giftTotalCostLabel').textContent = `${sel.icon} ${sel.name} x${state.giftQty} = 🪙 ${formatNum(total)} Koin`;
        } else {
            $('giftTotalCostLabel').textContent = 'Pilih gift terlebih dahulu';
        }
    }

    // --- DEPOSIT KOIN ---
    async function loadDepositView() {
        try {
            if (!state.depositPackages.length) {
                const data = await api('deposit_packages');
                state.depositPackages = data.packages || [];
                state.paymentMethods = data.methods || [];
            }
            renderDepositOptions();
            if (state.user) {
                const txData = await api('transactions');
                renderTransactions(txData.transactions || []);
            } else {
                $('depositTxList').innerHTML = `<div class="empty-state" style="padding:20px;">Silakan masuk akun untuk melihat riwayat transaksi.</div>`;
            }
        } catch (e) {
            toast('Gagal memuat paket deposit: ' + e.message, 'error');
        }
    }

    function renderDepositOptions() {
        const pkgGrid = $('depositPackagesGrid');
        pkgGrid.innerHTML = state.depositPackages.map((p) => `
            <div class="pkg-card ${state.selectedPackageId === p.id ? 'selected' : ''}" data-pid="${p.id}">
                <span class="tag-pill" style="align-self:flex-start;">${esc(p.label)}</span>
                <div class="pkg-coins">🪙 ${formatNum(p.coins)}</div>
                <div class="pkg-bonus">${p.bonus > 0 ? `+ Bonus ${formatNum(p.bonus)} Koin` : 'Paket Dasar'}</div>
                <div class="pkg-price">${formatIdr(p.price_idr)}</div>
            </div>
        `).join('');

        pkgGrid.querySelectorAll('.pkg-card').forEach((c) => {
            c.addEventListener('click', () => {
                state.selectedPackageId = c.dataset.pid;
                renderDepositOptions();
            });
        });

        const mGrid = $('paymentMethodsGrid');
        mGrid.innerHTML = state.paymentMethods.map((m) => `
            <div class="method-card ${state.selectedMethodId === m.id ? 'selected' : ''}" data-mid="${m.id}">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                    <strong>${esc(m.name)}</strong>
                    <span class="tag-pill" style="font-size:10.5px;">${esc(m.type)}</span>
                </div>
                <div style="font-size:12px;color:var(--text-secondary);">${esc(m.desc)}</div>
            </div>
        `).join('');

        mGrid.querySelectorAll('.method-card').forEach((c) => {
            c.addEventListener('click', () => {
                state.selectedMethodId = c.dataset.mid;
                renderDepositOptions();
            });
        });

        const selPkg = state.depositPackages.find((p) => p.id === state.selectedPackageId);
        const selM = state.paymentMethods.find((m) => m.id === state.selectedMethodId);
        if (selPkg && selM) {
            $('depositSummaryText').textContent = `${formatNum(selPkg.coins + selPkg.bonus)} Koin (${formatIdr(selPkg.price_idr)}) via ${selM.name}`;
        }
    }

    function renderTransactions(txs) {
        const box = $('depositTxList');
        if (!txs.length) {
            box.innerHTML = `<div class="empty-state" style="padding:20px;">Belum ada transaksi.</div>`;
            return;
        }
        box.innerHTML = txs.map((t) => {
            const positive = Number(t.amount_coins) >= 0;
            return `
                <div class="tx-item">
                    <div>
                        <div style="font-weight:700;font-size:13.5px;">${esc(t.note)}</div>
                        <div style="font-size:12px;color:var(--text-secondary);">${esc(t.invoice)} • ${esc(t.method)} • ${esc(t.created_at)}</div>
                    </div>
                    <div style="text-align:right;font-weight:700;color:${positive ? 'var(--accent-emerald)' : 'var(--accent-live)'};">
                        ${positive ? '+' : ''}${formatNum(t.amount_coins)} 🪙
                        ${t.amount_idr ? `<div style="font-size:11.5px;color:var(--text-muted);">${formatIdr(t.amount_idr)}</div>` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

    // --- PROFILE VIEW & PUBLIC PROFILE MODAL ---
    function renderProfileView() {
        const guestBox = $('profileGuestBox');
        const authBox = $('profileAuthContent');
        const logoutBtn = $('btnLogoutProfile');
        if (!guestBox || !authBox) return;

        if (!state.user) {
            guestBox.style.display = 'block';
            authBox.style.display = 'none';
            logoutBtn.style.display = 'none';
            return;
        }

        guestBox.style.display = 'none';
        authBox.style.display = 'grid';
        logoutBtn.style.display = 'inline-flex';

        const u = state.user;
        $('myProfileAvatar').outerHTML = renderAvatarHtml(u, 'avatar-lg').replace('<div ', '<div id="myProfileAvatar" ');
        $('myProfileName').textContent = u.display_name;
        $('myProfileHandle').textContent = `@${u.username} • ${u.email || ''}`;
        $('myProfileRoleBadge').textContent = u.role === 'creator' ? '🌟 Kreator / Artis' : '👤 Penonton';
        $('myProfileCoinsBadge').textContent = `🪙 ${formatNum(u.coins || 0)} Koin`;
        $('myProfileEarnedBadge').textContent = `💎 ${formatNum(u.earned_coins || 0)} Saweran`;

        $('profDisplayName').value = u.display_name || '';
        $('profBio').value = u.bio || '';
        $('profRole').value = u.role || 'viewer';
        $('profCategory').value = u.category || 'Hiburan';
        $('profLocation').value = u.location || 'Indonesia';
        $('apiEndpointInput').value = state.apiUrl;

        $('myStatFollowers').textContent = formatNum(u.followers_count || 0);
        $('myStatFollowing').textContent = formatNum(u.following_count || 0);
        $('myStatCoins').textContent = formatNum(u.coins || 0);
    }

    async function openPublicProfile(userId) {
        try {
            const [pData, sData] = await Promise.all([
                api('profile_get', { params: { user_id: userId } }),
                api('statuses_list', { params: { user_id: userId } })
            ]);
            const p = pData.profile;
            const liveRoom = pData.live_room;
            const statuses = sData.statuses || [];
            const isMe = state.user && state.user.id === p.id;

            $('publicProfileBody').innerHTML = `
                <div style="display:flex;align-items:center;gap:16px;margin-bottom:16px;flex-wrap:wrap;">
                    ${renderAvatarHtml(p, 'avatar-xl')}
                    <div style="flex:1;min-width:200px;">
                        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                            <h3 style="font-size:20px;">${esc(p.display_name)}</h3>
                            ${p.verified ? '<span class="verified-badge">✓</span>' : ''}
                            ${liveRoom ? '<span class="badge-live">SEDANG LIVE</span>' : ''}
                        </div>
                        <div style="font-size:13px;color:var(--text-secondary);">@${esc(p.username)} • ${esc(p.category)} • 📍 ${esc(p.location)}</div>
                        <p style="margin-top:8px;font-size:13.5px;">${esc(p.bio || 'Belum ada bio.')}</p>
                    </div>
                </div>
                <div class="creator-stats" style="margin-bottom:16px;">
                    <div><div class="stat-val">${formatNum(p.followers_count)}</div><div class="stat-lbl">Pengikut</div></div>
                    <div><div class="stat-val">${formatNum(p.following_count)}</div><div class="stat-lbl">Mengikuti</div></div>
                    <div><div class="stat-val" style="color:var(--accent-gold);">${formatNum(p.earned_coins)}</div><div class="stat-lbl">Total Saweran</div></div>
                </div>
                ${!isMe ? `
                    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px;">
                        ${liveRoom ? `<button class="btn btn-primary btn-sm" id="pubWatchLiveBtn">📺 Tonton Live</button>` : ''}
                        <button class="btn ${p.is_following ? 'btn-secondary' : 'btn-primary'} btn-sm" id="pubFollowBtn">${p.is_following ? 'Mengikuti' : '+ Ikuti'}</button>
                        <button class="btn btn-secondary btn-sm" id="pubDmBtn">💬 Chat Pribadi</button>
                        <button class="btn btn-gold btn-sm" id="pubGiftBtn">🎁 Kirim Gift</button>
                    </div>
                ` : ''}
                <h4 style="margin-bottom:10px;font-size:14px;">Status Terbaru (${statuses.length})</h4>
                <div style="display:flex;flex-direction:column;gap:10px;">
                    ${statuses.length ? statuses.slice(0, 4).map((st) => `
                        <div style="background:var(--bg-elevated);padding:12px;border-radius:var(--radius-md);">
                            <div style="font-size:12px;color:var(--text-secondary);margin-bottom:4px;">${esc(st.mood || '')} • ${esc(st.created_at)}</div>
                            <div style="font-size:13.5px;">${esc(st.content)}</div>
                            <div style="font-size:12px;color:var(--text-muted);margin-top:6px;">❤️ ${st.likes_count} Suka • 💬 ${st.comments.length} Komentar</div>
                        </div>
                    `).join('') : '<div style="color:var(--text-muted);font-size:13px;">Belum ada status.</div>'}
                </div>
            `;

            if ($('pubWatchLiveBtn') && liveRoom) {
                $('pubWatchLiveBtn').addEventListener('click', () => {
                    closeModal('publicProfileModal');
                    switchView('live');
                    enterLiveRoom(liveRoom.id);
                });
            }
            if ($('pubFollowBtn')) {
                $('pubFollowBtn').addEventListener('click', () => toggleFollow(p.id, () => openPublicProfile(p.id)));
            }
            if ($('pubDmBtn')) {
                $('pubDmBtn').addEventListener('click', () => startDmWith(p.id));
            }
            if ($('pubGiftBtn')) {
                $('pubGiftBtn').addEventListener('click', () => {
                    closeModal('publicProfileModal');
                    openGiftModal(p.id, p.display_name, liveRoom ? liveRoom.id : 0);
                });
            }

            openModal('publicProfileModal');
        } catch (e) {
            toast('Gagal memuat profil: ' + e.message, 'error');
        }
    }

    // --- Event Bindings ---
    function bindEvents() {
        // Navigation
        document.querySelectorAll('.sidebar .nav-item, .mobile-nav button').forEach((btn) => {
            btn.addEventListener('click', () => switchView(btn.dataset.view));
        });
        $('brandHomeBtn').addEventListener('click', () => {
            if (state.activeRoomId) leaveLiveRoom();
            switchView('live');
        });
        $('topbarCoinBtn').addEventListener('click', () => switchView('deposit'));
        $('topbarAuthBtn').addEventListener('click', () => {
            if (state.user) switchView('profile');
            else openModal('authModal');
        });
        $('btnProfileLoginPrompt').addEventListener('click', () => openModal('authModal'));
        $('btnServerConfig').addEventListener('click', () => switchView('profile'));

        // Global search
        $('globalSearchInput').addEventListener('input', () => {
            if (state.activeView === 'live') renderLiveRoomsGrid();
            else if (state.activeView === 'creators') {
                $('creatorSearchInput').value = $('globalSearchInput').value;
                loadCreators();
            }
        });
        $('creatorSearchInput').addEventListener('input', loadCreators);

        // Modal close
        document.querySelectorAll('[data-close]').forEach((btn) => {
            btn.addEventListener('click', () => closeModal(btn.dataset.close));
        });
        document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
            backdrop.addEventListener('click', (e) => {
                if (e.target === backdrop) backdrop.classList.remove('open');
            });
        });

        // Auth tabs
        $('tabLoginBtn').addEventListener('click', () => {
            $('tabLoginBtn').classList.add('active');
            $('tabRegisterBtn').classList.remove('active');
            $('loginForm').style.display = 'block';
            $('registerForm').style.display = 'none';
        });
        $('tabRegisterBtn').addEventListener('click', () => {
            $('tabRegisterBtn').classList.add('active');
            $('tabLoginBtn').classList.remove('active');
            $('registerForm').style.display = 'block';
            $('loginForm').style.display = 'none';
        });
        $('btnFillDemo').addEventListener('click', () => {
            $('loginIdentifier').value = 'demo_user';
            $('loginPassword').value = 'livego123';
        });

        // Login submit
        $('loginForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const res = await api('login', {
                    method: 'POST',
                    body: {
                        identifier: $('loginIdentifier').value.trim(),
                        password: $('loginPassword').value
                    }
                });
                setAuth(res.token, res.user);
                closeModal('authModal');
                toast(res.message);
                if (state.activeView === 'messages') loadDmView();
                if (state.activeView === 'deposit') loadDepositView();
            } catch (err) {
                toast(err.message, 'error');
            }
        });

        // Register submit
        $('registerForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const res = await api('register', {
                    method: 'POST',
                    body: {
                        display_name: $('regDisplayName').value.trim(),
                        username: $('regUsername').value.trim(),
                        email: $('regEmail').value.trim(),
                        password: $('regPassword').value,
                        role: $('regRole').value,
                        category: $('regCategory').value
                    }
                });
                setAuth(res.token, res.user);
                closeModal('authModal');
                toast(res.message, 'gold');
            } catch (err) {
                toast(err.message, 'error');
            }
        });

        // Logout
        $('btnLogoutProfile').addEventListener('click', async () => {
            try { await api('logout', { method: 'POST' }); } catch (_) {}
            setAuth('', null);
            toast('Berhasil keluar dari akun.');
        });

        // Category chips
        $('liveCategoryChips').querySelectorAll('.chip').forEach((chip) => {
            chip.addEventListener('click', () => {
                $('liveCategoryChips').querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
                chip.classList.add('active');
                state.liveCategory = chip.dataset.cat;
                loadLiveRooms();
            });
        });
        $('creatorCategoryChips').querySelectorAll('.chip').forEach((chip) => {
            chip.addEventListener('click', () => {
                $('creatorCategoryChips').querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
                chip.classList.add('active');
                state.creatorCategory = chip.dataset.cat;
                loadCreators();
            });
        });

        // Start Live
        const openStartLive = () => {
            if (!requireLogin('Masuk akun terlebih dahulu untuk memulai siaran LIVE.')) return;
            openModal('startLiveModal');
        };
        $('btnOpenStartLive').addEventListener('click', openStartLive);
        $('btnStartLiveHero').addEventListener('click', openStartLive);

        $('startLiveForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const res = await api('live_start', {
                    method: 'POST',
                    body: {
                        title: $('startLiveTitle').value.trim(),
                        category: $('startLiveCategory').value,
                        thumbnail: $('startLiveThumb').value
                    }
                });
                closeModal('startLiveModal');
                toast(res.message);
                switchView('live');
                enterLiveRoom(res.room.id);
            } catch (err) {
                toast(err.message, 'error');
            }
        });

        // Live Room controls
        $('btnBackToLiveList').addEventListener('click', leaveLiveRoom);
        $('btnToggleCamera').addEventListener('click', toggleCamera);
        $('btnEndMyLive').addEventListener('click', async () => {
            if (!state.activeRoom) return;
            try {
                await api('live_end', { method: 'POST', body: { room_id: state.activeRoom.id } });
                toast('Siaran LIVE telah diakhiri.');
                leaveLiveRoom();
            } catch (err) {
                toast(err.message, 'error');
            }
        });
        $('stageHostPill').addEventListener('click', (e) => {
            if (e.target.id === 'stageFollowBtn') return;
            if (state.activeRoom?.host) openPublicProfile(state.activeRoom.host.id);
        });
        $('stageFollowBtn').addEventListener('click', () => {
            if (state.activeRoom?.host) toggleFollow(state.activeRoom.host.id, () => pollLiveRoom(false));
        });
        $('btnSendHeart').addEventListener('click', () => spawnFloatingEmoji('❤️', 5));
        $('btnDmHost').addEventListener('click', () => {
            if (state.activeRoom?.host) startDmWith(state.activeRoom.host.id);
        });
        $('btnOpenGiftDrawer').addEventListener('click', () => {
            if (state.activeRoom?.host) {
                openGiftModal(state.activeRoom.host.id, state.activeRoom.host.display_name, state.activeRoom.id);
            }
        });

        // Live Chat Send
        $('liveChatForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!requireLogin('Masuk untuk ikut mengirim Live Chat.')) return;
            const input = $('liveChatInput');
            const content = input.value.trim();
            if (!content || !state.activeRoomId) return;
            try {
                await api('live_chat_send', {
                    method: 'POST',
                    body: { room_id: state.activeRoomId, content }
                });
                input.value = '';
                pollLiveRoom(false);
            } catch (err) {
                toast(err.message, 'error');
            }
        });

        // Gift Modal filters & send
        $('giftCategoryChips').querySelectorAll('.chip').forEach((chip) => {
            chip.addEventListener('click', () => {
                $('giftCategoryChips').querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
                chip.classList.add('active');
                state.giftCategory = chip.dataset.gcat;
                renderGiftGrid();
            });
        });
        document.querySelectorAll('.gift-qty-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.gift-qty-btn').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                state.giftQty = Number(btn.dataset.qty);
                renderGiftGrid();
            });
        });
        $('btnGiftGoDeposit').addEventListener('click', () => {
            closeModal('giftModal');
            switchView('deposit');
        });
        $('btnSendGiftConfirm').addEventListener('click', async () => {
            if (!state.selectedGiftId || !state.giftTargetUserId) return;
            try {
                const res = await api('gift_send', {
                    method: 'POST',
                    body: {
                        gift_id: state.selectedGiftId,
                        qty: state.giftQty,
                        target_user_id: state.giftTargetUserId,
                        room_id: state.giftRoomId,
                        note: $('giftNoteInput').value.trim()
                    }
                });
                state.user.coins = res.balance;
                updateAuthUI();
                closeModal('giftModal');
                toast(res.message, 'gold');
                if (state.giftRoomId && state.giftRoomId === state.activeRoomId) {
                    if (res.live_message && res.live_message.id) state.shownGiftMsgIds.add(res.live_message.id);
                    showGiftBanner(state.user.display_name, res.gift);
                    spawnFloatingEmoji(res.gift.icon, res.gift.effect === 'mega' ? 12 : 6);
                    pollLiveRoom(false);
                }
            } catch (err) {
                toast(err.message, 'error');
                if (err.status === 402) {
                    closeModal('giftModal');
                    switchView('deposit');
                }
            }
        });

        // Post Status
        $('btnPostStatus').addEventListener('click', async () => {
            if (!requireLogin('Masuk untuk mempublikasikan status baru.')) return;
            const content = $('statusContentInput').value.trim();
            if (!content) return toast('Tulis isi status terlebih dahulu.', 'error');
            try {
                const res = await api('status_create', {
                    method: 'POST',
                    body: {
                        content,
                        mood: $('statusMoodInput').value,
                        tag: $('statusTagInput').value
                    }
                });
                $('statusContentInput').value = '';
                toast(res.message);
                loadStatuses();
            } catch (err) {
                toast(err.message, 'error');
            }
        });

        // DM Search & Send
        $('dmUserSearch').addEventListener('input', renderDmSidebar);
        $('dmSendForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!requireLogin('Masuk untuk mengirim pesan.')) return;
            const input = $('dmMessageInput');
            const content = input.value.trim();
            if (!content || !state.activeDmUserId) return;
            try {
                await api('dm_send', {
                    method: 'POST',
                    body: { to_user_id: state.activeDmUserId, content }
                });
                input.value = '';
                await loadDmThread(state.activeDmUserId);
                loadDmView();
            } catch (err) {
                toast(err.message, 'error');
            }
        });

        // Deposit Confirm
        $('btnConfirmDeposit').addEventListener('click', async () => {
            if (!requireLogin('Masuk akun terlebih dahulu untuk melakukan deposit koin.')) return;
            try {
                const res = await api('deposit_create', {
                    method: 'POST',
                    body: {
                        package_id: state.selectedPackageId,
                        payment_method: state.selectedMethodId
                    }
                });
                state.user.coins = res.balance;
                updateAuthUI();
                toast(res.message, 'gold');
                loadDepositView();
            } catch (err) {
                toast(err.message, 'error');
            }
        });

        // Profile Edit
        $('profileEditForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const res = await api('profile_update', {
                    method: 'POST',
                    body: {
                        display_name: $('profDisplayName').value.trim(),
                        bio: $('profBio').value.trim(),
                        role: $('profRole').value,
                        category: $('profCategory').value,
                        location: $('profLocation').value.trim()
                    }
                });
                state.user = res.user;
                updateAuthUI();
                toast(res.message);
            } catch (err) {
                toast(err.message, 'error');
            }
        });

        // API Endpoint Settings
        $('btnSaveApiEndpoint').addEventListener('click', async () => {
            const val = $('apiEndpointInput').value.trim() || './api.php';
            state.apiUrl = val;
            localStorage.setItem(STORAGE_API_KEY, val);
            await checkServerAndSession();
            loadLiveRooms();
            toast('Endpoint API disimpan & diperiksa.');
        });
        $('btnResetApiEndpoint').addEventListener('click', async () => {
            const def = (window.LIVEGO_CONFIG && window.LIVEGO_CONFIG.DEFAULT_API_URL) || './api.php';
            state.apiUrl = def;
            localStorage.removeItem(STORAGE_API_KEY);
            $('apiEndpointInput').value = def;
            await checkServerAndSession();
            loadLiveRooms();
        });
    }

    // --- Boot ---
    async function init() {
        bindEvents();
        await checkServerAndSession();
        await Promise.all([loadLiveRooms(), loadGiftsCatalog()]);
    }

    document.addEventListener('DOMContentLoaded', init);
})();
