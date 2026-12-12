/**
 * LIVEGO Frontend Application v3.0.0 (assets/js/app.js)
 * - Auto-Refresh versi terbaru otomatis dari GitHub/Server
 * - Sinkronisasi Real-Time lintas perangkat (sync + live + DM)
 * - Pencarian Kreator menampilkan semua akun terdaftar (sudah/belum berteman)
 * - Link Referal Akun di Profil (?ref=username) langsung buka profil tanpa pencarian
 * - Sawer Coin langsung tanpa Pop Up & tanpa tombol Sawer kuning
 * - Kamera Reels 9:16: Jarak 0,5 & 1, Flip kamera depan/belakang cepat, 6 Filter Kecantikan
 * - Pop Up Judul Live & Description Live saat Mulai Live
 * - Proteksi Anti-Screenshot & Anti-Rekam Layar
 */
(function () {
    'use strict';

    const APP_VERSION = '3.0.0';
    const STORAGE_TOKEN_KEY = 'livego_auth_token';
    const COIN_PRICE_IDR = 100;
    const MAX_PHOTO_BYTES = 1073741824; // 1 GB
    const QUICK_COIN_AMOUNTS = [1, 5, 10, 25, 50, 100];

    const BEAUTY_FILTERS = [
        { id: 'none',    cls: '',              sheen: false, rosy: false, label: 'Normal' },
        { id: 'bibir',   cls: 'beauty-bibir',  sheen: true,  rosy: true,  label: 'Cantik & Bibir Merah' },
        { id: 'cerah',   cls: 'beauty-cerah',  sheen: true,  rosy: false, label: 'Cerah' },
        { id: 'ganteng', cls: 'beauty-ganteng',sheen: false, rosy: false, label: 'Ganteng' },
        { id: 'halus',   cls: 'beauty-halus',  sheen: true,  rosy: false, label: 'Cantik & Halus' },
        { id: 'seksi',   cls: 'beauty-seksi',  sheen: true,  rosy: true,  label: 'Cantik & Seksi' },
        { id: 'tirus',   cls: 'beauty-tirus',  sheen: true,  rosy: false, label: 'Cantik & Tirus' }
    ];

    const SVG = {
        coin: `<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.5-1-1.4-1.5-2.5-1.5-1.6 0-2.7.9-2.7 2.1 0 1.3 1 1.8 2.7 2.1 1.7.3 2.7.8 2.7 2.2 0 1.3-1.2 2.1-2.8 2.1-1.2 0-2.2-.5-2.7-1.5"/><path d="M12 6.5v1.5m0 8v1.5"/></svg>`,
        eye: `<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
        chat: `<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
        video: `<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>`,
        heart: `<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`,
        share: `<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`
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
        globalSyncTimer: null,
        versionCheckTimer: null,
        cameraStream: null,
        audioTrack: null,
        cameraFacing: 'user',
        cameraZoom: '1',      // '0.5' atau '1'
        beautyId: 'cerah',    // default aktif Cerah
        isFlipping: false,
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

    function buildReferralLink(username) {
        const clean = encodeURIComponent(username || '');
        if (location.protocol === 'http:' || location.protocol === 'https:') {
            return `${location.origin}${location.pathname}?ref=${clean}`;
        }
        return `https://websprodigital.github.io/livego/?ref=${clean}`;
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
        if (!box) return;
        const el = document.createElement('div');
        el.className = `toast toast-${type}`;
        el.textContent = msg;
        box.appendChild(el);
        setTimeout(() => {
            el.style.opacity = '0';
            el.style.transition = 'opacity 0.25s';
            setTimeout(() => el.remove(), 260);
        }, 3000);
    }

    function openModal(id) {
        const el = $(id);
        if (el) el.classList.add('open');
    }

    function closeModal(id) {
        const el = $(id);
        if (el) el.classList.remove('open');
    }

    // --- Anti-Screenshot & Anti-Screen-Recording Protection ---
    function initAntiCapture() {
        const shield = $('privacyShield');
        let hideTimer = null;
        const flashShield = (ms = 2200) => {
            if (!shield) return;
            shield.classList.add('active');
            clearTimeout(hideTimer);
            hideTimer = setTimeout(() => shield.classList.remove('active'), ms);
        };

        document.addEventListener('contextmenu', (e) => e.preventDefault());
        document.addEventListener('dragstart', (e) => e.preventDefault());

        document.addEventListener('keydown', (e) => {
            const k = (e.key || '').toLowerCase();
            const isPrintScreen = e.key === 'PrintScreen' || e.keyCode === 44;
            const isCaptureCombo =
                (e.ctrlKey && e.shiftKey && (k === 's' || k === 'i' || k === 'c')) ||
                (e.metaKey && e.shiftKey && (k === '3' || k === '4' || k === '5')) ||
                ((e.ctrlKey || e.metaKey) && k === 'p') ||
                e.key === 'F12';

            if (isPrintScreen || isCaptureCombo) {
                e.preventDefault();
                e.stopPropagation();
                flashShield(2500);
                if (isPrintScreen && navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText('').catch(() => {});
                }
                toast('Screenshot & rekam layar dinonaktifkan demi keamanan.', 'error');
            }
        }, true);

        document.addEventListener('keyup', (e) => {
            if (e.key === 'PrintScreen' || e.keyCode === 44) {
                flashShield(2500);
            }
        }, true);

        // Proteksi saat tab/layar berpindah ke perekam layar eksternal
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && shield) {
                shield.classList.add('active');
            } else if (shield) {
                setTimeout(() => shield.classList.remove('active'), 180);
            }
        });
    }

    // --- Auto-Refresh Saat Ada Pembaharuan Coding di GitHub / Server ---
    function startAutoUpdateChecker() {
        if (state.versionCheckTimer) clearInterval(state.versionCheckTimer);
        state.versionCheckTimer = setInterval(async () => {
            try {
                const url = (location.protocol === 'http:' || location.protocol === 'https:')
                    ? `./version.json?t=${Date.now()}`
                    : `https://websprodigital.github.io/livego/version.json?t=${Date.now()}`;
                const resp = await fetch(url, { cache: 'no-store' });
                if (!resp.ok) return;
                const info = await resp.json();
                if (info && info.version && info.version !== APP_VERSION) {
                    toast(`Pembaruan LIVEGO v${info.version} tersedia! Memuat ulang otomatis...`, 'gold');
                    setTimeout(() => location.reload(), 1200);
                }
            } catch (_) {}
        }, 45000);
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

        const resp = await fetch(url, { method, headers, body, cache: 'no-store' });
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

    // --- Auth & Real-Time Global Sync ---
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

        if (state.user) {
            authBtn.textContent = state.user.display_name;
            coinVal.textContent = formatNum(state.user.coins || 0);
            if (depBal) depBal.textContent = formatNum(state.user.coins || 0);
        } else {
            authBtn.textContent = 'Masuk / Daftar';
            coinVal.textContent = '0';
            if (depBal) depBal.textContent = '0';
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
        await runGlobalSync();
        startGlobalSync();
    }

    async function runGlobalSync() {
        try {
            const s = await api('sync');
            $('navLiveCount').textContent = s.live_rooms_count || 0;
            if (s.authenticated && s.user) {
                state.user = s.user;
                $('topbarAuthBtn').textContent = s.user.display_name;
                $('topbarCoinValue').textContent = formatNum(s.user.coins || 0);
                if ($('depositBalanceValue')) $('depositBalanceValue').textContent = formatNum(s.user.coins || 0);
                updateDmBadge(s.unread_dms || 0);
            } else if (!state.token) {
                state.user = null;
            }
            if (state.activeView === 'live' && !state.activeRoomId) {
                loadLiveRooms(true);
            }
        } catch (_) {}
    }

    function startGlobalSync() {
        if (state.globalSyncTimer) clearInterval(state.globalSyncTimer);
        state.globalSyncTimer = setInterval(runGlobalSync, 5000);
        window.addEventListener('storage', () => runGlobalSync());
    }

    function updateDmBadge(count) {
        const badge = $('navDmBadge');
        if (!badge) return;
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
            stopCamera(true);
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
    async function loadLiveRooms(silent = false) {
        try {
            const data = await api('live_list');
            state.rooms = data.rooms || [];
            $('navLiveCount').textContent = state.rooms.length;
            renderLiveRoomsGrid();
        } catch (e) {
            if (!silent) toast('Gagal memuat daftar live: ' + e.message, 'error');
        }
    }

    function renderLiveRoomsGrid() {
        const grid = $('liveRoomsGrid');
        const q = ($('globalSearchInput')?.value || '').trim().toLowerCase();
        const filtered = state.rooms.filter((r) => {
            if (!q) return true;
            return (r.title + ' ' + (r.description || '') + ' ' + (r.host?.display_name || '') + ' ' + (r.host?.username || '')).toLowerCase().includes(q);
        });

        if (!filtered.length) {
            grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Belum ada siaran live. Klik <strong>Mulai Live</strong> untuk siaran!</div>`;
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
                        <div class="live-card-title">${esc(r.title)}</div>
                        <div class="live-card-meta">
                            <span>${esc(r.host?.display_name || '')}</span>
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

    // Mulai Live: Muncul Pop Up pertanyaan Judul Live & Description Live terlebih dahulu
    function openStartLivePrompt() {
        if (!requireLogin('Masuk akun terlebih dahulu untuk memulai siaran LIVE.')) return;
        $('startLiveTitle').value = '';
        $('startLiveDescription').value = '';
        openModal('startLiveModal');
    }

    async function enterLiveRoom(roomId, autoStartCamera = false) {
        state.activeRoomId = roomId;
        state.lastLiveMsgId = 0;
        $('liveListContainer').style.display = 'none';
        $('liveRoomTheater').style.display = 'block';
        $('liveChatMessages').innerHTML = '';
        $('giftBannerOverlay').innerHTML = '';

        renderFilterStrip();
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
        stopCamera(true);
        state.activeRoomId = null;
        state.activeRoom = null;
        $('liveRoomTheater').style.display = 'none';
        $('liveListContainer').style.display = 'block';
        loadLiveRooms();
    }

    function startLivePolling() {
        stopLivePolling();
        state.livePollTimer = setInterval(() => pollLiveRoom(false), 2500);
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

            // Tampilkan HANYA Judul Live (besar) & Description Live (kecil di bawah judul), BUKAN nama akun host
            $('stageTitle').textContent = room.title || '';
            const descEl = $('stageDescription');
            if (descEl) {
                descEl.textContent = room.description || '';
                descEl.style.display = room.description ? 'block' : 'none';
            }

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

    // --- CAMERA: Fast Front/Back Flip, Zoom 0.5x & 1x, 6 Beauty Filters ---
    async function startCamera(keepAudio = false) {
        const video = $('stageCameraVideo');
        const img = $('stageThumb');
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            toast('Browser tidak mendukung akses kamera langsung.', 'error');
            return;
        }

        // Hentikan hanya video track lama agar flip kamera super cepat
        if (state.cameraStream) {
            state.cameraStream.getVideoTracks().forEach((t) => t.stop());
            if (!keepAudio) {
                state.cameraStream.getAudioTracks().forEach((t) => t.stop());
                state.audioTrack = null;
            }
        }

        const videoConstraints = {
            facingMode: { ideal: state.cameraFacing },
            width: { ideal: 720 },
            height: { ideal: 1280 }
        };

        try {
            const needAudio = !keepAudio && !state.audioTrack;
            const stream = await navigator.mediaDevices.getUserMedia({
                video: videoConstraints,
                audio: needAudio
            });
            if (needAudio && stream.getAudioTracks().length) {
                state.audioTrack = stream.getAudioTracks()[0];
            } else if (state.audioTrack && state.audioTrack.readyState === 'live') {
                stream.addTrack(state.audioTrack);
            }
            state.cameraStream = stream;
            video.srcObject = stream;
            video.style.display = 'block';
            img.style.display = 'none';
            applyCameraVisuals();
            applyHardwareZoom();
        } catch (e) {
            // Fallback tanpa audio
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false });
                state.cameraStream = stream;
                video.srcObject = stream;
                video.style.display = 'block';
                img.style.display = 'none';
                applyCameraVisuals();
                applyHardwareZoom();
            } catch (err2) {
                toast('Izin kamera belum diberikan: ' + err2.message, 'error');
            }
        }
    }

    function stopCamera(stopAudio = true) {
        if (state.cameraStream) {
            state.cameraStream.getVideoTracks().forEach((t) => t.stop());
            if (stopAudio) state.cameraStream.getAudioTracks().forEach((t) => t.stop());
            state.cameraStream = null;
        }
        if (stopAudio && state.audioTrack) {
            state.audioTrack.stop();
            state.audioTrack = null;
        }
        const video = $('stageCameraVideo');
        const img = $('stageThumb');
        if (video) {
            video.srcObject = null;
            video.style.display = 'none';
        }
        if (img) img.style.display = 'block';
    }

    async function flipCameraFast() {
        if (state.isFlipping) return;
        state.isFlipping = true;
        state.cameraFacing = state.cameraFacing === 'user' ? 'environment' : 'user';
        try {
            await startCamera(true);
        } finally {
            state.isFlipping = false;
        }
    }

    function setCameraZoom(level) {
        state.cameraZoom = level;
        document.querySelectorAll('.zoom-btn').forEach((b) => {
            b.classList.toggle('active', b.dataset.zoom === level);
        });
        applyCameraVisuals();
        applyHardwareZoom();
    }

    async function applyHardwareZoom() {
        if (!state.cameraStream) return;
        const vTrack = state.cameraStream.getVideoTracks()[0];
        if (!vTrack || typeof vTrack.getCapabilities !== 'function') return;
        try {
            const caps = vTrack.getCapabilities();
            if (caps && caps.zoom) {
                const targetZoom = state.cameraZoom === '0.5'
                    ? caps.zoom.min
                    : Math.min(caps.zoom.max, Math.max(caps.zoom.min, caps.zoom.min + (caps.zoom.max - caps.zoom.min) * 0.25));
                await vTrack.applyConstraints({ advanced: [{ zoom: targetZoom }] });
            }
        } catch (_) {}
    }

    function renderFilterStrip() {
        const strip = $('beautyFilterStrip');
        if (!strip) return;
        strip.innerHTML = BEAUTY_FILTERS.map((f) => `
            <button type="button" class="filter-pill ${state.beautyId === f.id ? 'active' : ''}" data-fid="${f.id}">
                ${esc(f.label)}
            </button>
        `).join('');
        strip.querySelectorAll('.filter-pill').forEach((btn) => {
            btn.addEventListener('click', () => {
                state.beautyId = btn.dataset.fid;
                renderFilterStrip();
                applyCameraVisuals();
            });
        });
    }

    function applyCameraVisuals() {
        const video = $('stageCameraVideo');
        const sheen = $('beautySheen');
        const f = BEAUTY_FILTERS.find((x) => x.id === state.beautyId) || BEAUTY_FILTERS[0];

        if (video) {
            video.classList.remove(
                'beauty-bibir', 'beauty-cerah', 'beauty-ganteng',
                'beauty-halus', 'beauty-seksi', 'beauty-tirus',
                'mirror', 'zoom-05', 'zoom-1'
            );
            if (f.cls) video.classList.add(f.cls);
            if (state.cameraFacing === 'user') video.classList.add('mirror');
            video.classList.add(state.cameraZoom === '0.5' ? 'zoom-05' : 'zoom-1');
        }
        if (sheen) {
            sheen.classList.toggle('active', f.sheen);
            sheen.classList.toggle('rosy', f.rosy);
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
        setTimeout(() => b.remove(), 3800);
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
                setTimeout(() => span.remove(), 2500);
            }, i * 130);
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
                setTimeout(() => span.remove(), 2500);
            }, i * 130);
        }
    }

    // --- SAWER COIN LANGSUNG TANPA POP UP ---
    function renderQuickCoinBar() {
        const bar = $('quickGiftBar');
        bar.innerHTML = `<span style="font-size:12px;color:var(--text-secondary);white-space:nowrap;">Sawer Coin:</span>` +
            QUICK_COIN_AMOUNTS.map((amt) => `
                <button type="button" class="quick-gift-btn" data-coins="${amt}">
                    <span style="color:var(--accent-gold);display:inline-flex;">${SVG.coin}</span>
                    <span>${amt} Coin</span>
                    <span class="quick-gift-price">${formatIdr(amt * COIN_PRICE_IDR)}</span>
                </button>
            `).join('');

        bar.querySelectorAll('.quick-gift-btn').forEach((btn) => {
            btn.addEventListener('click', () => sendDirectCoin(Number(btn.dataset.coins), state.activeRoom?.host_id, state.activeRoom?.id || 0));
        });
    }

    async function sendDirectCoin(coins, targetUserId, roomId = 0) {
        if (!requireLogin('Masuk untuk mengirim Coin.')) return;
        if (!targetUserId) return;
        try {
            const res = await api('gift_send', {
                method: 'POST',
                body: { gift_id: 'coin', qty: coins, target_user_id: targetUserId, room_id: roomId }
            });
            state.user.coins = res.balance;
            updateAuthUI();
            if (roomId && roomId === state.activeRoomId) {
                if (res.live_message && res.live_message.id) state.shownGiftMsgIds.add(res.live_message.id);
                showCoinBanner(state.user.display_name, res.gift);
                spawnFloatingCoin(6);
                pollLiveRoom(false);
            }
            toast(res.message, 'gold');
        } catch (e) {
            toast(e.message, 'error');
            if (e.status === 402) switchView('deposit');
        }
    }

    // --- KREATOR & SEMUA AKUN TERDAFTAR (BERTEMAN / BELUM BERTEMAN) ---
    async function loadCreators() {
        try {
            const q = ($('creatorSearchInput')?.value || '').trim();
            const data = await api('creators', { params: { q } });
            state.creators = data.creators || [];
            renderCreatorsGrid();
        } catch (e) {
            toast('Gagal memuat daftar akun: ' + e.message, 'error');
        }
    }

    function renderCreatorsGrid() {
        const grid = $('creatorsGrid');
        if (!state.creators.length) {
            grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Akun tidak ditemukan.</div>`;
            return;
        }
        grid.innerHTML = state.creators.map((c) => {
            const isMe = state.user && Number(state.user.id) === Number(c.id);
            const friendTag = isMe
                ? '<span class="tag-pill" style="font-size:10.5px;">Akun Anda</span>'
                : (c.is_following
                    ? '<span class="tag-pill" style="font-size:10.5px;color:var(--accent-emerald);">Sudah Berteman</span>'
                    : '<span class="tag-pill" style="font-size:10.5px;">Belum Berteman</span>');

            return `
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
                        <div style="margin-top:4px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                            ${friendTag}
                            <span style="font-size:11.5px;color:var(--text-muted);">${esc(c.location || 'Indonesia')}</span>
                        </div>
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
                    ${!isMe ? `
                        <button class="btn ${c.is_following ? 'btn-secondary' : 'btn-primary'} btn-sm follow-btn" data-uid="${c.id}" style="${c.is_live ? '' : 'flex:1;'}">
                            ${c.is_following ? 'Berteman' : '+ Ikuti'}
                        </button>
                        <button class="btn btn-secondary btn-sm dm-btn" data-uid="${c.id}" title="Chat Pribadi">${SVG.chat}</button>
                    ` : ''}
                    <button class="btn btn-secondary btn-sm share-ref-btn" data-username="${esc(c.username)}" title="Bagikan Link Akun">${SVG.share}</button>
                </div>
            </div>
        `;
        }).join('');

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
        grid.querySelectorAll('.share-ref-btn').forEach((btn) => {
            btn.addEventListener('click', () => shareReferralLink(btn.dataset.username));
        });
    }

    async function toggleFollow(targetUserId, onDone) {
        if (!requireLogin('Masuk untuk mengikuti akun.')) return;
        try {
            const res = await api('follow_toggle', { method: 'POST', body: { target_user_id: targetUserId } });
            toast(res.is_following ? 'Berhasil berteman / mengikuti!' : 'Berhenti mengikuti.');
            if (onDone) onDone(res);
        } catch (e) {
            toast(e.message, 'error');
        }
    }

    async function shareReferralLink(username) {
        const url = buildReferralLink(username);
        if (navigator.share) {
            try {
                await navigator.share({ title: `Profil @${username} di LIVEGO`, text: `Buka akun @${username} langsung di LIVEGO:`, url });
                return;
            } catch (_) {}
        }
        try {
            await navigator.clipboard.writeText(url);
            toast('Link Referal Akun disalin: ' + url, 'gold');
        } catch (_) {
            toast('Link Akun: ' + url, 'gold');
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
                <button class="btn btn-secondary btn-sm" id="dmHeaderShareBtn">${SVG.share} Link Akun</button>
            `;
            $('dmHeaderProfileBtn').addEventListener('click', () => openPublicProfile(other.id));
            $('dmHeaderShareBtn').addEventListener('click', () => shareReferralLink(other.username));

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
        }, 3000);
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

    // --- PROFILE VIEW, LINK REFERAL AKUN & UPLOAD FOTO PROFIL (1 GB) ---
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
        if ($('myReferralLinkInput')) {
            $('myReferralLinkInput').value = buildReferralLink(u.username);
        }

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

    async function openPublicProfile(userId, username = '') {
        try {
            const params = username ? { username } : { user_id: userId };
            const pData = await api('profile_get', { params });
            const p = pData.profile;
            const liveRoom = pData.live_room;
            const isMe = state.user && state.user.id === p.id;
            const refUrl = buildReferralLink(p.username);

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
                        <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;word-break:break-all;">${esc(refUrl)}</div>
                    </div>
                </div>
                <div class="creator-stats" style="margin-bottom:16px;">
                    <div><div class="stat-val">${formatNum(p.followers_count)}</div><div class="stat-lbl">Pengikut</div></div>
                    <div><div class="stat-val">${formatNum(p.following_count)}</div><div class="stat-lbl">Mengikuti</div></div>
                    <div><div class="stat-val" style="color:var(--accent-gold);">${formatNum(p.earned_coins)}</div><div class="stat-lbl">Total Coin</div></div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    ${liveRoom ? `<button class="btn btn-primary btn-sm" id="pubWatchLiveBtn">${SVG.video} Tonton Live</button>` : ''}
                    ${!isMe ? `
                        <button class="btn ${p.is_following ? 'btn-secondary' : 'btn-primary'} btn-sm" id="pubFollowBtn">${p.is_following ? 'Berteman' : '+ Ikuti'}</button>
                        <button class="btn btn-secondary btn-sm" id="pubDmBtn">${SVG.chat} Chat Pribadi</button>
                    ` : ''}
                    <button class="btn btn-secondary btn-sm" id="pubShareBtn">${SVG.share} Bagikan Link Akun</button>
                </div>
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
            if ($('pubShareBtn')) $('pubShareBtn').addEventListener('click', () => shareReferralLink(p.username));
            openModal('publicProfileModal');
        } catch (e) {
            toast('Akun referal tidak ditemukan: ' + e.message, 'error');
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

        // Mulai Live: Buka Pop Up pertanyaan Judul Live & Description Live terlebih dahulu
        $('btnOpenStartLive').addEventListener('click', openStartLivePrompt);
        $('btnStartLiveHero').addEventListener('click', openStartLivePrompt);

        $('startLiveForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const title = $('startLiveTitle').value.trim();
            const description = $('startLiveDescription').value.trim();
            if (title.length < 2) return toast('Masukkan Judul Live terlebih dahulu.', 'error');
            try {
                const res = await api('live_start', { method: 'POST', body: { title, description } });
                closeModal('startLiveModal');
                toast('Siaran LIVE dimulai! Kamera aktif.');
                switchView('live');
                await enterLiveRoom(res.room.id, true);
            } catch (err) {
                toast(err.message, 'error');
            }
        });

        // Live Room controls
        $('btnBackToLiveList').addEventListener('click', leaveLiveRoom);
        $('btnFlipCamera').addEventListener('click', flipCameraFast);
        document.querySelectorAll('.zoom-btn').forEach((btn) => {
            btn.addEventListener('click', () => setCameraZoom(btn.dataset.zoom));
        });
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

        // Profile Edit, Upload Photo & Link Referal Akun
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

        $('btnCopyReferral').addEventListener('click', async () => {
            if (!state.user) return;
            const url = buildReferralLink(state.user.username);
            try {
                await navigator.clipboard.writeText(url);
                toast('Link Referal Akun berhasil disalin!', 'gold');
            } catch (_) {
                $('myReferralLinkInput').select();
                document.execCommand('copy');
                toast('Link Referal Akun disalin!', 'gold');
            }
        });

        $('btnShareReferral').addEventListener('click', () => {
            if (state.user) shareReferralLink(state.user.username);
        });
    }

    async function handleReferralParamOnBoot() {
        const params = new URLSearchParams(location.search);
        const refUser = (params.get('ref') || params.get('u') || '').trim();
        if (refUser) {
            await openPublicProfile(0, refUser);
        }
    }

    async function init() {
        initAntiCapture();
        bindEvents();
        await checkServerAndSession();
        await loadLiveRooms();
        await handleReferralParamOnBoot();
        startAutoUpdateChecker();
    }

    document.addEventListener('DOMContentLoaded', init);
})();
