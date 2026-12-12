/**
 * LIVEGO Frontend Application v2.0.0 (assets/js/app.js)
 * Fitur sederhana & cepat:
 * - Live Reels 9:16 (auto-aktif kamera, flip depan/belakang, filter kecantikan)
 * - Gift Coin saja (Rp 100 / Coin) & Deposit Coin (50, 100, 300, 500)
 * - Kreator & Artis, Chat Antar Profil (DM), Profil Akun + Upload Foto hingga 1 GB
 */
(function () {
    'use strict';

    const STORAGE_TOKEN_KEY = 'livego_auth_token';
    const COIN_PRICE_IDR = 100;
    const MAX_PHOTO_BYTES = 1073741824; // 1 GB
    const QUICK_COIN_AMOUNTS = [1, 5, 10, 25, 50, 100];

    const BEAUTY_MODES = [
        { id: 'none', cls: '', sheen: false, label: 'Filter: Normal' },
        { id: 'soft', cls: 'beauty-soft', sheen: true, label: 'Filter: Cerah' },
        { id: 'glow', cls: 'beauty-glow', sheen: true, label: 'Filter: Cantik' },
        { id: 'hd',   cls: 'beauty-hd',   sheen: false, label: 'Filter: Jernih HD' }
    ];

    const SVG = {
        coin: `<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.5-1-1.4-1.5-2.5-1.5-1.6 0-2.7.9-2.7 2.1 0 1.3 1 1.8 2.7 2.1 1.7.3 2.7.8 2.7 2.2 0 1.3-1.2 2.1-2.8 2.1-1.2 0-2.2-.5-2.7-1.5"/><path d="M12 6.5v1.5m0 8v1.5"/></svg>`,
        eye: `<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
        chat: `<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
        video: `<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>`,
        heart: `<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`
    };

    const state = {
        apiUrl: (window.LIVEGO_CONFIG && window.LIVEGO_CONFIG.DEFAULT_API_URL) || './api.php',
        token: localStorage.getItem(STORAGE_TOKEN_KEY) || '',
        useLocalFallback: false,
        user: null,
        activeView: 'live',
        rooms: [],
        creators: [],
        depositPackages: [],
        paymentMethods: [],
        selectedPackageId: 'pkg_100',
        selectedMethodId: 'qris',
        // Active Live Room
        activeRoomId: null,
        activeRoom: null,
        lastLiveMsgId: 0,
        shownGiftMsgIds: new Set(),
        livePollTimer: null,
        cameraStream: null,
        cameraFacing: 'user',
        beautyIndex: 1, // Default langsung aktif Filter Cerah agar kamera tampak cerah & jernih
        // Coin Gift Modal
        giftTargetUserId: null,
        giftTargetName: '',
        giftRoomId: 0,
        giftQty: 10,
        // DM
        dmConversations: [],
        activeDmUserId: null,
        dmPollTimer: null,
        allUsersCache: []
    };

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
        }, 3200);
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
        if (options.formData) {
            body = options.formData;
        } else if (method !== 'GET' && options.body !== undefined) {
            headers['Content-Type'] = 'application/json';
            body = JSON.stringify(options.body);
        }

        const resp = await fetch(url, { method, headers, body });
        const text = await resp.text();
        let data;
        try {
            data = JSON.parse(text);
        } catch (_) {
            throw new Error('Respon server tidak valid.');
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
        if (state.token) localStorage.setItem(STORAGE_TOKEN_KEY, state.token);
        else localStorage.removeItem(STORAGE_TOKEN_KEY);
        updateAuthUI();
    }

    function updateAuthUI() {
        const authBtn = $('topbarAuthBtn');
        const coinVal = $('topbarCoinValue');
        const depBal = $('depositBalanceValue');
        const giftBal = $('giftModalBalance');

        if (state.user) {
            authBtn.textContent = state.user.display_name;
            coinVal.textContent = formatNum(state.user.coins || 0);
            if (depBal) depBal.textContent = formatNum(state.user.coins || 0);
            if (giftBal) giftBal.textContent = `${formatNum(state.user.coins || 0)} Coin`;
        } else {
            authBtn.textContent = 'Masuk / Daftar';
            coinVal.textContent = '0';
            if (depBal) depBal.textContent = '0';
            if (giftBal) giftBal.textContent = '0 Coin';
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
        state.useLocalFallback = false;
        try {
            const ping = await api('ping');
            $('navLiveCount').textContent = ping.live_rooms_count || 0;
        } catch (_) {
            if (window.LIVEGO_LOCAL_ENGINE) {
                state.useLocalFallback = true;
                const ping = await api('ping');
                $('navLiveCount').textContent = ping.live_rooms_count || 0;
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
        } catch (_) {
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

        if (viewName !== 'live') {
            stopLivePolling();
            stopCamera();
        }
        if (viewName !== 'messages') stopDmPolling();

        if (viewName === 'live') {
            if (!state.activeRoomId) loadLiveRooms();
        } else if (viewName === 'creators') {
            loadCreators();
        } else if (viewName === 'messages') {
            loadDmView();
        } else if (viewName === 'deposit') {
            loadDepositView();
        } else if (viewName === 'profile') {
            renderProfileView();
        }
    }

    // --- LIVE ROOMS & 9:16 REELS THEATER ---
    async function loadLiveRooms() {
        try {
            const data = await api('live_list');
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
            return (r.title + ' ' + (r.host?.display_name || '') + ' ' + (r.host?.username || '')).toLowerCase().includes(q);
        });

        if (!filtered.length) {
            grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Belum ada siaran live. Klik <strong>Mulai Live</strong> untuk langsung siaran!</div>`;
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
                            <span class="badge-viewers">${SVG.eye} ${formatNum(r.viewers)}</span>
                        </div>
                        <div style="display:flex;justify-content:flex-end;">
                            <span class="badge-viewers" style="color:var(--accent-gold);">${SVG.coin} ${formatNum(r.total_gifts)}</span>
                        </div>
                    </div>
                </div>
                <div class="live-card-body">
                    ${renderAvatarHtml(r.host)}
                    <div style="min-width:0;flex:1;">
                        <div class="live-card-title">${esc(r.host?.display_name || r.title)}</div>
                        <div class="live-card-meta">
                            <span>@${esc(r.host?.username || '')}</span>
                            ${r.host?.verified ? '<span class="verified-badge">✓</span>' : ''}
                        </div>
                    </div>
                </div>
            </article>
        `;
        }).join('');

        grid.querySelectorAll('.live-card').forEach((card) => {
            card.addEventListener('click', () => enterLiveRoom(Number(card.dataset.roomId), false));
        });
    }

    // Mulai Live 1-Klik: Langsung mulai room & langsung aktif kamera tanpa pilihan apapun
    async function startInstantLive() {
        if (!requireLogin('Masuk akun terlebih dahulu untuk memulai siaran LIVE.')) return;
        try {
            const res = await api('live_start', { method: 'POST', body: {} });
            toast('Siaran LIVE dimulai! Kamera aktif.');
            switchView('live');
            await enterLiveRoom(res.room.id, true);
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    async function enterLiveRoom(roomId, autoStartCamera = false) {
        state.activeRoomId = roomId;
        state.lastLiveMsgId = 0;
        $('liveListContainer').style.display = 'none';
        $('liveRoomTheater').style.display = 'block';
        $('liveChatMessages').innerHTML = '';
        $('giftBannerOverlay').innerHTML = '';

        renderQuickCoinBar();
        await pollLiveRoom(true);
        startLivePolling();

        const isHost = state.user && state.activeRoom && Number(state.activeRoom.host_id) === Number(state.user.id);
        if (autoStartCamera || isHost) {
            await startCamera();
        }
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

            $('stageTitle').textContent = room.host ? room.host.display_name : room.title;
            $('stageViewers').innerHTML = `${SVG.eye} ${formatNum(room.viewers)}`;
            $('stageTotalGifts').innerHTML = `${SVG.coin} ${formatNum(room.total_gifts)}`;

            if (room.host) {
                $('stageHostAvatar').outerHTML = renderAvatarHtml(room.host, 'avatar-sm').replace('<div ', '<div id="stageHostAvatar" ');
                $('stageHostName').innerHTML = `${esc(room.host.display_name)} ${room.host.verified ? '<span class="verified-badge">✓</span>' : ''}`;
                $('stageHostSub').textContent = `@${room.host.username} • ${formatNum(room.host.followers_count)} pengikut`;
                const isMe = state.user && Number(state.user.id) === Number(room.host.id);
                $('stageFollowBtn').style.display = isMe ? 'none' : 'inline-flex';
                $('stageFollowBtn').textContent = room.host.is_following ? 'Mengikuti' : 'Ikuti';
                $('stageFollowBtn').className = room.host.is_following ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm';
                $('btnEndMyLive').style.display = isMe ? 'inline-flex' : 'none';
                $('cameraBottomControls').style.display = isMe ? 'flex' : 'none';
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

    // --- CAMERA (Auto-Active, Flip Front/Back, Beauty Filter) ---
    async function startCamera() {
        stopCamera();
        const video = $('stageCameraVideo');
        const img = $('stageThumb');
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            toast('Browser tidak mendukung akses kamera langsung.', 'error');
            return;
        }
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: state.cameraFacing, aspectRatio: { ideal: 9 / 16 } },
                audio: true
            });
            state.cameraStream = stream;
            video.srcObject = stream;
            video.style.display = 'block';
            img.style.display = 'none';
            applyCameraVisuals();
        } catch (e) {
            // Fallback tanpa audio jika mikrofon ditolak
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: state.cameraFacing },
                    audio: false
                });
                state.cameraStream = stream;
                video.srcObject = stream;
                video.style.display = 'block';
                img.style.display = 'none';
                applyCameraVisuals();
            } catch (err2) {
                toast('Izin kamera belum diberikan: ' + err2.message, 'error');
            }
        }
    }

    function stopCamera() {
        if (state.cameraStream) {
            state.cameraStream.getTracks().forEach((t) => t.stop());
            state.cameraStream = null;
        }
        const video = $('stageCameraVideo');
        const img = $('stageThumb');
        if (video) {
            video.srcObject = null;
            video.style.display = 'none';
        }
        if (img) img.style.display = 'block';
    }

    async function flipCamera() {
        state.cameraFacing = state.cameraFacing === 'user' ? 'environment' : 'user';
        toast(state.cameraFacing === 'user' ? 'Beralih ke Kamera Depan' : 'Beralih ke Kamera Belakang');
        await startCamera();
    }

    function cycleBeautyFilter() {
        state.beautyIndex = (state.beautyIndex + 1) % BEAUTY_MODES.length;
        applyCameraVisuals();
        toast(BEAUTY_MODES[state.beautyIndex].label + ' aktif');
    }

    function applyCameraVisuals() {
        const video = $('stageCameraVideo');
        const sheen = $('beautySheen');
        const btn = $('btnBeautyFilter');
        const label = $('beautyFilterLabel');
        const mode = BEAUTY_MODES[state.beautyIndex];

        if (video) {
            video.classList.remove('beauty-soft', 'beauty-glow', 'beauty-hd', 'mirror');
            if (mode.cls) video.classList.add(mode.cls);
            if (state.cameraFacing === 'user') video.classList.add('mirror');
        }
        if (sheen) sheen.classList.toggle('active', mode.sheen);
        if (btn) btn.classList.toggle('active', mode.id !== 'none');
        if (label) label.textContent = mode.label;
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
                        <span>${esc(m.content)}</span>
                    </div>
                `;
                if (triggerEffects && m.gift && !state.shownGiftMsgIds.has(m.id)) {
                    state.shownGiftMsgIds.add(m.id);
                    showCoinBanner(m.user?.display_name || 'Penonton', m.gift);
                    spawnFloatingCoin(6);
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

    function showCoinBanner(senderName, gift) {
        const overlay = $('giftBannerOverlay');
        const b = document.createElement('div');
        b.className = 'gift-banner';
        const qty = gift.qty || gift.total_coins || 1;
        b.innerHTML = `
            <span class="gift-banner-icon">${SVG.coin}</span>
            <div>
                <div style="font-weight:700;font-size:13px;color:var(--accent-gold);">${esc(senderName)}</div>
                <div style="font-size:12px;">Mengirim <strong>${formatNum(qty)} Coin</strong> (${formatIdr(qty * COIN_PRICE_IDR)})</div>
            </div>
        `;
        overlay.appendChild(b);
        setTimeout(() => b.remove(), 4000);
    }

    function spawnFloatingCoin(count = 5) {
        const layer = $('floatingFxLayer');
        if (!layer) return;
        for (let i = 0; i < count; i++) {
            setTimeout(() => {
                const span = document.createElement('span');
                span.className = 'floating-emoji';
                span.style.color = 'var(--accent-gold)';
                span.innerHTML = SVG.coin;
                span.style.left = (15 + Math.random() * 70) + '%';
                layer.appendChild(span);
                setTimeout(() => span.remove(), 2600);
            }, i * 140);
        }
    }

    function spawnFloatingHeart(count = 5) {
        const layer = $('floatingFxLayer');
        if (!layer) return;
        for (let i = 0; i < count; i++) {
            setTimeout(() => {
                const span = document.createElement('span');
                span.className = 'floating-emoji';
                span.style.color = 'var(--accent-live)';
                span.innerHTML = SVG.heart;
                span.style.left = (15 + Math.random() * 70) + '%';
                layer.appendChild(span);
                setTimeout(() => span.remove(), 2600);
            }, i * 140);
        }
    }

    // --- SAWER CEPAT (HANYA COIN) ---
    function renderQuickCoinBar() {
        const bar = $('quickGiftBar');
        bar.innerHTML = `<span style="font-size:12px;color:var(--text-secondary);white-space:nowrap;">Sawer Cepat:</span>` +
            QUICK_COIN_AMOUNTS.map((amt) => `
                <button type="button" class="quick-gift-btn" data-coins="${amt}">
                    <span style="color:var(--accent-gold);display:inline-flex;">${SVG.coin}</span>
                    <span>${amt} Coin</span>
                    <span class="quick-gift-price">${formatIdr(amt * COIN_PRICE_IDR)}</span>
                </button>
            `).join('');

        bar.querySelectorAll('.quick-gift-btn').forEach((btn) => {
            btn.addEventListener('click', () => quickSendCoin(Number(btn.dataset.coins)));
        });
    }

    async function quickSendCoin(coins) {
        if (!requireLogin('Masuk untuk mengirim Coin.')) return;
        if (!state.activeRoom) return;
        try {
            const res = await api('gift_send', {
                method: 'POST',
                body: {
                    gift_id: 'coin',
                    qty: coins,
                    target_user_id: state.activeRoom.host_id,
                    room_id: state.activeRoom.id
                }
            });
            state.user.coins = res.balance;
            updateAuthUI();
            if (res.live_message && res.live_message.id) state.shownGiftMsgIds.add(res.live_message.id);
            showCoinBanner(state.user.display_name, res.gift);
            spawnFloatingCoin(6);
            toast(res.message, 'gold');
            pollLiveRoom(false);
        } catch (e) {
            toast(e.message, 'error');
            if (e.status === 402) switchView('deposit');
        }
    }

    // --- CREATORS / ARTIS ---
    async function loadCreators() {
        try {
            const q = ($('creatorSearchInput')?.value || '').trim();
            const data = await api('creators', { params: { q } });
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
                        <div style="font-size:12px;color:var(--text-secondary);">@${esc(c.username)}</div>
                        <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">${esc(c.location || 'Indonesia')}</div>
                    </div>
                </div>
                <div class="creator-stats">
                    <div>
                        <div class="stat-val">${formatNum(c.followers_count)}</div>
                        <div class="stat-lbl">Pengikut</div>
                    </div>
                    <div>
                        <div class="stat-val" style="color:var(--accent-gold);">${formatNum(c.earned_coins)}</div>
                        <div class="stat-lbl">Coin</div>
                    </div>
                    <div>
                        <div class="stat-val">${c.is_live ? formatNum(c.live_viewers) : '—'}</div>
                        <div class="stat-lbl">Penonton</div>
                    </div>
                </div>
                <div class="creator-actions">
                    ${c.is_live ? `<button class="btn btn-primary btn-sm watch-live-btn" data-room-id="${c.live_room_id}" style="flex:1;">${SVG.video} Tonton</button>` : ''}
                    <button class="btn ${c.is_following ? 'btn-secondary' : 'btn-primary'} btn-sm follow-btn" data-uid="${c.id}" style="${c.is_live ? '' : 'flex:1;'}">
                        ${c.is_following ? 'Mengikuti' : '+ Ikuti'}
                    </button>
                    <button class="btn btn-secondary btn-sm dm-btn" data-uid="${c.id}" title="Chat Pribadi">${SVG.chat}</button>
                    <button class="btn btn-gold btn-sm gift-btn" data-uid="${c.id}" data-name="${esc(c.display_name)}" title="Kirim Coin">${SVG.coin}</button>
                </div>
            </div>
        `).join('');

        grid.querySelectorAll('.open-profile-trigger').forEach((el) => {
            el.addEventListener('click', () => openPublicProfile(Number(el.dataset.uid)));
        });
        grid.querySelectorAll('.watch-live-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                switchView('live');
                enterLiveRoom(Number(btn.dataset.roomId), false);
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
            if (state.activeDmUserId) await loadDmThread(state.activeDmUserId);
            startDmPolling();
        } catch (e) {
            toast('Gagal memuat pesan: ' + e.message, 'error');
        }
    }

    function renderDmSidebar() {
        const q = ($('dmUserSearch')?.value || '').trim().toLowerCase();
        const box = $('dmConversationsList');

        if (q) {
            const matches = state.allUsersCache.filter((u) => (u.display_name + ' ' + u.username).toLowerCase().includes(q));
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
                <button class="btn btn-gold btn-sm" id="dmHeaderGiftBtn">${SVG.coin} Kirim Coin</button>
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

    // --- COIN GIFT MODAL (HANYA COIN, Rp 100 / COIN) ---
    function openGiftModal(targetUserId, targetName, roomId = 0) {
        if (!requireLogin('Masuk untuk mengirim Coin.')) return;
        state.giftTargetUserId = targetUserId;
        state.giftTargetName = targetName;
        state.giftRoomId = roomId;
        state.giftQty = 10;

        $('giftTargetLabel').textContent = `Penerima: ${targetName} • Harga 1 Coin = Rp 100`;
        $('giftNoteInput').value = '';
        updateAuthUI();
        renderCoinGiftModal();
        openModal('giftModal');
    }

    function renderCoinGiftModal() {
        const grid = $('giftCatalogGrid');
        const options = [1, 5, 10, 25, 50, 100, 300, 500];
        grid.innerHTML = options.map((amt) => `
            <div class="gift-item ${state.giftQty === amt ? 'selected' : ''}" data-amt="${amt}">
                <div class="gift-item-icon" style="color:var(--accent-gold);display:grid;place-items:center;">${SVG.coin.replace('svg-icon-sm', 'svg-icon-lg')}</div>
                <div class="gift-item-name">${formatNum(amt)} Coin</div>
                <div class="gift-item-price">${formatIdr(amt * COIN_PRICE_IDR)}</div>
            </div>
        `).join('');

        grid.querySelectorAll('.gift-item').forEach((el) => {
            el.addEventListener('click', () => {
                state.giftQty = Number(el.dataset.amt);
                renderCoinGiftModal();
            });
        });

        $('giftTotalCostLabel').textContent = `Total: ${formatNum(state.giftQty)} Coin (${formatIdr(state.giftQty * COIN_PRICE_IDR)})`;
    }

    // --- DEPOSIT COIN (50, 100, 300, 500 @ Rp 100/Coin) ---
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
                <span class="tag-pill" style="align-self:flex-start;">Rp 100 / Coin</span>
                <div class="pkg-coins">${formatNum(p.coins)} Coin</div>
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
            $('depositSummaryText').textContent = `${formatNum(selPkg.coins)} Coin (${formatIdr(selPkg.price_idr)}) via ${selM.name}`;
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
                        ${positive ? '+' : ''}${formatNum(t.amount_coins)} Coin
                        ${t.amount_idr ? `<div style="font-size:11.5px;color:var(--text-muted);">${formatIdr(t.amount_idr)}</div>` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

    // --- PROFILE VIEW & UPLOAD FOTO PROFIL (HINGGA 1 GB) ---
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
        $('myProfileRoleBadge').textContent = u.role === 'creator' ? 'Kreator / Artis' : 'Penonton';
        $('myProfileCoinsBadge').textContent = `${formatNum(u.coins || 0)} Coin`;
        $('myProfileEarnedBadge').textContent = `Saweran: ${formatNum(u.earned_coins || 0)} Coin`;

        $('profDisplayName').value = u.display_name || '';
        $('profRole').value = u.role || 'viewer';
        $('profLocation').value = u.location || 'Indonesia';

        $('myStatFollowers').textContent = formatNum(u.followers_count || 0);
        $('myStatFollowing').textContent = formatNum(u.following_count || 0);
        $('myStatCoins').textContent = formatNum(u.coins || 0);
    }

    async function handleProfilePhotoUpload(file) {
        if (!file) return;
        if (!requireLogin('Masuk untuk mengunggah foto profil.')) return;
        if (!file.type.startsWith('image/')) {
            toast('File harus berupa gambar (JPG, PNG, WEBP, GIF).', 'error');
            return;
        }
        if (file.size > MAX_PHOTO_BYTES) {
            toast('Ukuran foto melebihi batas maksimal 1 GB.', 'error');
            return;
        }

        const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
        $('photoUploadStatus').textContent = `Mengunggah ${file.name} (${sizeMb} MB)...`;

        if (!state.useLocalFallback) {
            try {
                const fd = new FormData();
                fd.append('photo', file);
                const res = await api('profile_photo_upload', { method: 'POST', formData: fd });
                state.user = res.user;
                updateAuthUI();
                $('photoUploadStatus').textContent = `Foto profil tersimpan (${sizeMb} MB).`;
                toast(res.message);
                return;
            } catch (err) {
                toast('Gagal upload ke server: ' + err.message, 'error');
                $('photoUploadStatus').textContent = 'Gagal mengunggah foto.';
                return;
            }
        }

        // Local preview mode: buat thumbnail terkompresi agar muat di localStorage
        const reader = new FileReader();
        reader.onload = async () => {
            const img = new Image();
            img.onload = async () => {
                const canvas = document.createElement('canvas');
                const maxDim = 320;
                const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
                const res = await api('profile_photo_local', { method: 'POST', body: { avatar_url: dataUrl } });
                state.user = res.user;
                updateAuthUI();
                $('photoUploadStatus').textContent = `Foto profil diterapkan (${sizeMb} MB).`;
                toast(res.message);
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    }

    async function openPublicProfile(userId) {
        try {
            const pData = await api('profile_get', { params: { user_id: userId } });
            const p = pData.profile;
            const liveRoom = pData.live_room;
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
                        <div style="font-size:13px;color:var(--text-secondary);">@${esc(p.username)} • ${esc(p.location || 'Indonesia')}</div>
                    </div>
                </div>
                <div class="creator-stats" style="margin-bottom:16px;">
                    <div><div class="stat-val">${formatNum(p.followers_count)}</div><div class="stat-lbl">Pengikut</div></div>
                    <div><div class="stat-val">${formatNum(p.following_count)}</div><div class="stat-lbl">Mengikuti</div></div>
                    <div><div class="stat-val" style="color:var(--accent-gold);">${formatNum(p.earned_coins)}</div><div class="stat-lbl">Total Coin</div></div>
                </div>
                ${!isMe ? `
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        ${liveRoom ? `<button class="btn btn-primary btn-sm" id="pubWatchLiveBtn">${SVG.video} Tonton Live</button>` : ''}
                        <button class="btn ${p.is_following ? 'btn-secondary' : 'btn-primary'} btn-sm" id="pubFollowBtn">${p.is_following ? 'Mengikuti' : '+ Ikuti'}</button>
                        <button class="btn btn-secondary btn-sm" id="pubDmBtn">${SVG.chat} Chat Pribadi</button>
                        <button class="btn btn-gold btn-sm" id="pubGiftBtn">${SVG.coin} Kirim Coin</button>
                    </div>
                ` : ''}
            `;

            if ($('pubWatchLiveBtn') && liveRoom) {
                $('pubWatchLiveBtn').addEventListener('click', () => {
                    closeModal('publicProfileModal');
                    switchView('live');
                    enterLiveRoom(liveRoom.id, false);
                });
            }
            if ($('pubFollowBtn')) $('pubFollowBtn').addEventListener('click', () => toggleFollow(p.id, () => openPublicProfile(p.id)));
            if ($('pubDmBtn')) $('pubDmBtn').addEventListener('click', () => startDmWith(p.id));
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

    function downloadLivegoApp() {
        const isHttp = location.protocol === 'http:' || location.protocol === 'https:';
        const localUrl = state.useLocalFallback
            ? 'https://github.com/websprodigital/livego/raw/main/downloads/LIVEGO.apk'
            : (isHttp ? './api.php?action=download_apk' : 'https://github.com/websprodigital/livego/raw/main/downloads/LIVEGO.apk');

        toast('Mengunduh aplikasi LIVEGO.apk ke perangkat Anda...', 'gold');
        const a = document.createElement('a');
        a.href = localUrl;
        a.setAttribute('download', 'LIVEGO.apk');
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => a.remove(), 1200);
    }

    // --- Event Bindings ---
    function bindEvents() {
        document.querySelectorAll('.btn-download-app').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                downloadLivegoApp();
            });
        });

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

        // Login
        $('loginForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const res = await api('login', {
                    method: 'POST',
                    body: { identifier: $('loginIdentifier').value.trim(), password: $('loginPassword').value }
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

        // Register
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
                        role: $('regRole').value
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

        // Instant Start Live (1-klik langsung aktif kamera tanpa pilihan apapun)
        $('btnOpenStartLive').addEventListener('click', startInstantLive);
        $('btnStartLiveHero').addEventListener('click', startInstantLive);

        // Live Room controls
        $('btnBackToLiveList').addEventListener('click', leaveLiveRoom);
        $('btnFlipCamera').addEventListener('click', flipCamera);
        $('btnBeautyFilter').addEventListener('click', cycleBeautyFilter);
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
        $('btnSendHeart').addEventListener('click', () => spawnFloatingHeart(5));
        $('btnDmHost').addEventListener('click', () => {
            if (state.activeRoom?.host) startDmWith(state.activeRoom.host.id);
        });
        $('btnOpenGiftDrawer').addEventListener('click', () => {
            if (state.activeRoom?.host) openGiftModal(state.activeRoom.host.id, state.activeRoom.host.display_name, state.activeRoom.id);
        });

        // Live Chat Send
        $('liveChatForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!requireLogin('Masuk untuk ikut mengirim Live Chat.')) return;
            const input = $('liveChatInput');
            const content = input.value.trim();
            if (!content || !state.activeRoomId) return;
            try {
                await api('live_chat_send', { method: 'POST', body: { room_id: state.activeRoomId, content } });
                input.value = '';
                pollLiveRoom(false);
            } catch (err) {
                toast(err.message, 'error');
            }
        });

        // Coin Gift Modal send
        $('btnGiftGoDeposit').addEventListener('click', () => {
            closeModal('giftModal');
            switchView('deposit');
        });
        $('btnSendGiftConfirm').addEventListener('click', async () => {
            if (!state.giftTargetUserId) return;
            try {
                const res = await api('gift_send', {
                    method: 'POST',
                    body: {
                        gift_id: 'coin',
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
                    showCoinBanner(state.user.display_name, res.gift);
                    spawnFloatingCoin(8);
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

        // DM Search & Send
        $('dmUserSearch').addEventListener('input', renderDmSidebar);
        $('dmSendForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!requireLogin('Masuk untuk mengirim pesan.')) return;
            const input = $('dmMessageInput');
            const content = input.value.trim();
            if (!content || !state.activeDmUserId) return;
            try {
                await api('dm_send', { method: 'POST', body: { to_user_id: state.activeDmUserId, content } });
                input.value = '';
                await loadDmThread(state.activeDmUserId);
                loadDmView();
            } catch (err) {
                toast(err.message, 'error');
            }
        });

        // Deposit Confirm
        $('btnConfirmDeposit').addEventListener('click', async () => {
            if (!requireLogin('Masuk akun terlebih dahulu untuk melakukan deposit Coin.')) return;
            try {
                const res = await api('deposit_create', {
                    method: 'POST',
                    body: { package_id: state.selectedPackageId, payment_method: state.selectedMethodId }
                });
                state.user.coins = res.balance;
                updateAuthUI();
                toast(res.message, 'gold');
                loadDepositView();
            } catch (err) {
                toast(err.message, 'error');
            }
        });

        // Profile Edit & Upload Photo (up to 1 GB)
        $('profileEditForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const res = await api('profile_update', {
                    method: 'POST',
                    body: {
                        display_name: $('profDisplayName').value.trim(),
                        role: $('profRole').value,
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

        $('profPhotoInput').addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (file) handleProfilePhotoUpload(file);
        });
    }

    async function init() {
        bindEvents();
        await checkServerAndSession();
        await loadLiveRooms();
    }

    document.addEventListener('DOMContentLoaded', init);
})();
