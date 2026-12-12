# CHANGELOG — LIVEGO

## v2.1.0 (2026-12-12)
- **Aplikasi Android Native (`LIVEGO.apk`)**:
  - Membangun dan menandatangani aplikasi Android siap pasang `downloads/LIVEGO.apk` (`com.livego.app`, v2.1.0, Android 7.0–15+, signed APK Signature Scheme v2/v3) lengkap dengan izin kamera, mikrofon, dan galeri foto profil.
  - Menambahkan tombol **Download Aplikasi Sekarang** tepat di bawah tombol **Masuk / Daftar Sekarang** (di halaman Profil Akun, modal Login/Daftar, dan Sidebar).
  - Menambahkan endpoint `api.php?action=download_apk` dengan header `application/vnd.android.package-archive` agar klik tombol langsung mengunduh dan menyimpan `LIVEGO.apk` ke perangkat HP pengguna secara otomatis.

## v2.0.0 (2026-12-11)
- Penyederhanaan aplikasi: Reels 9:16 Live, auto-kamera + putar kamera depan/belakang + filter kecantikan, Gift Coin saja (Rp 100/Coin), Deposit 50/100/300/500, Upload Foto Profil hingga 1 GB, dan icon grafik SVG.

## v1.1.0 (2026-12-11)
- Self-contained `index.html` dengan inline `<style>` & `<script>` serta mode fallback lokal otomatis.

## v1.0.0 (2026-12-11)
- Initial Release LIVEGO dengan backend online `api.php`.
