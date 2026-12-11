# LIVEGO — Aplikasi Live Chat, Live Streaming, Kreator & Gift Saweran

**LIVEGO** adalah aplikasi web Live Chat & Sosial Media modern dengan backend PHP online (`api.php`) yang mendukung login lintas perangkat (HP, Tablet, Laptop, Desktop) melalui autentikasi **Bearer Token** dan CORS.

- **GitHub Repository**: https://github.com/websprodigital/livego
- **Google Drive Backup & Storage**: https://drive.google.com/drive/folders/1CzsIud5ZCtPMYU_xLnRWfdXi9rjDErO2

---

## Fitur Utama

1. **Fitur Live & Live Chat Real-Time** — Tonton ruang siaran langsung, mulai siaran live sendiri (dukungan kamera perangkat), kirim pesan live chat real-time, animasi reaksi, dan banner saweran langsung di panggung.
2. **Pilihan Kreator / Artis** — Jelajahi kreator berdasarkan kategori (*Musik, Gaming, Talkshow, Dance, Hiburan*), pencarian cepat, indikator sedang LIVE, follow/unfollow, dan akses langsung ke profil.
3. **Menu Profil Akun** — Edit nama tampilan, bio, lokasi, ubah mode *Penonton* atau *Kreator*, pantau saldo koin & pendapatan saweran, serta atur endpoint server `api.php`.
4. **Daftar Akun & Login Akun Online** — Registrasi akun baru (otomatis mendapat bonus 250 Koin) dan login aman (`password_hash` + token sesi) dari perangkat mana pun.
5. **Status Kreator / Artis** — Buat status dengan mood & tag kategori, lihat feed status terbaru dari para kreator, dan tombol suka.
6. **Komentar pada Status Pemilik Akun** — Berdiskusi langsung melalui kolom komentar interaktif di setiap status kreator/pemilik akun.
7. **Gift Coin, Gift Binatang & Gift Saweran** — 17 pilihan gift termasuk *Koin Emas, Mawar Merah, Kopi Susu, Kucing Gemoy 🐱, Panda Imut 🐼, Rubah Api 🦊, Elang Emas 🦅, Paus Biru 🐳, Singa Emas 🦁, Naga Langit 🐉, Roket 🚀, Mobil Sport 🏎️, Mahkota Sultan 👑, Istana Berlian 🏰*.
8. **Deposit Koin** — Pilihan paket koin beserta bonus, metode pembayaran (*QRIS, DANA, GoPay, OVO, BCA VA, Mandiri VA*), konfirmasi instan, dan riwayat invoice transaksi.
9. **Chat Antar Profil Akun (DM)** — Kirim pesan pribadi antar profil akun/kreator secara langsung dengan pencarian pengguna dan notifikasi pesan belum dibaca.

---

## Akun Demo Siap Pakai

| Username | Email | Password | Role |
|---|---|---|---|
| `demo_user` | `demo@livego.id` | `livego123` | Penonton (Saldo 1.500 Koin) |
| `nadia_akustik` | `nadia@livego.id` | `livego123` | Kreator Musik |
| `rafa_gaming` | `rafa@livego.id` | `livego123` | Kreator Gaming |
| `dimas_talk` | `dimas@livego.id` | `livego123` | Kreator Talkshow |
| `clara_dance` | `clara@livego.id` | `livego123` | Kreator Dance |

---

## Cara Menjalankan & Deploy Online

### 1. Hosting PHP (cPanel / Hostinger / VPS / Laragon / XAMPP)
1. Upload seluruh isi folder proyek (`index.html`, `api.php`, folder `assets/`, dan folder `data/`) ke direktori `public_html` atau subfolder `livego/`.
2. Pastikan folder `data/` memiliki izin tulis (`chmod 775 data`). Database JSON (`data/livego_db.json`) akan dibuat otomatis saat pertama kali diakses.
3. Buka `https://domain-anda.com/livego/` — aplikasi langsung siap digunakan online dari perangkat manapun!

### 2. Frontend di GitHub Pages + Backend `api.php` di Hosting PHP
1. Aktifkan **GitHub Pages** pada repo `websprodigital/livego` (branch `main`, folder `/`).
2. Upload `api.php` dan folder `data/` ke hosting PHP Anda (misal `https://api.domain-anda.com/api.php`).
3. Edit `assets/js/config.js` pada nilai `DEFAULT_API_URL` menjadi URL `api.php` Anda, atau atur langsung dari menu **Profil Akun → Koneksi Server Online (api.php)** di aplikasi.

### 3. Menjalankan Lokal (Pengembangan)
```bash
php -S 0.0.0.0:8080
```
Lalu buka `http://localhost:8080` di browser.

---

## Endpoint `api.php`

Semua endpoint dipanggil via `api.php?action=<nama_action>` dengan header `Authorization: Bearer <token>` untuk aksi terautentikasi:
- **Auth**: `ping`, `register`, `login`, `logout`, `me`
- **Profil & Kreator**: `creators`, `users`, `profile_get`, `profile_update`, `follow_toggle`
- **Live & Chat**: `live_list`, `live_start`, `live_end`, `live_detail`, `live_chat_send`
- **Gift & Deposit**: `gift_catalog`, `gift_send`, `deposit_packages`, `deposit_create`, `transactions`
- **Status & Komentar**: `statuses_list`, `status_create`, `status_like`, `status_comment_add`
- **Chat Antar Profil (DM)**: `dm_conversations`, `dm_messages`, `dm_send`
