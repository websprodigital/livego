# CHANGELOG — LIVEGO

## v3.0.0 (2026-12-12)
- **Auto-Refresh APK & Web**: Mengaktifkan GitHub Pages (`https://websprodigital.github.io/livego/`) + `version.json` dan `MainActivity.java` dengan `LOAD_NO_CACHE` sehingga setiap perubahan coding otomatis memperbarui tampilan APK tanpa instal ulang (tetap ada fallback offline).
- **Sinkronisasi Real-Time Lintas Perangkat**: Endpoint `api.php?action=sync` + polling otomatis (Live 2.5 detik, DM 3 detik, Global Sync 5 detik).
- **Pencarian Kreator / Semua Akun**: Menampilkan seluruh akun terdaftar (baik yang sudah berteman maupun belum berteman).
- **Link Referal Akun di Profil**: Fitur salin & bagikan link `?ref=username` agar orang lain bisa langsung membuka profil akun tanpa pencarian.
- **Sawer Coin Tanpa Pop Up & Tanpa Tombol Kuning**: Menghapus popup Sawer Coin dan tombol Sawer kuning; menggeser tombol **Suka** & **Chat** ke sisi kanan.
- **Pop Up Judul Live & Description Live**: Muncul saat klik **Mulai Live**, tampil di bawah kamera (Judul lebih besar, Deskripsi lebih kecil di bawah judul), tanpa nama akun host di bawah kamera.
- **Kamera 9:16 Ditingkatkan**: Pilihan jarak **0,5** & **1**, perpindahan kamera depan/belakang lebih cepat, dan **6 Filter Kecantikan** (*Cantik & Bibir Merah, Cerah, Ganteng, Cantik & Halus, Cantik & Seksi, Cantik & Tirus*).
- **Perbaikan Topbar Mobile**: Tombol Coin `+ Top Up` tidak terpotong batas layar HP.
- **Anti-Screenshot & Anti-Rekam Layar**: Kunci OS Android `FLAG_SECURE` pada `LIVEGO.apk` + proteksi privacy shield & blokir pintasan tangkapan layar di Web.

## v2.1.0 (2026-12-12)
- Aplikasi Android `LIVEGO.apk` + tombol **Download Aplikasi Sekarang**.

## v2.0.0 (2026-12-11)
- Penyederhanaan Reels 9:16, Coin-only Rp 100/Coin, Deposit 50/100/300/500, Upload Foto Profil hingga 1 GB, dan icon grafik SVG.

## v1.1.0 (2026-12-11)
- Self-contained `index.html` dengan inline CSS/JS dan mode fallback lokal.

## v1.0.0 (2026-12-11)
- Initial Release LIVEGO.
