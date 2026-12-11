# CHANGELOG — LIVEGO

## v1.1.0 (2026-12-11)
- **Self-Contained `index.html` (Langsung Rapih Saat Diklik)**:
  - Menanamkan seluruh CSS style (inline `<style>`) dan JavaScript (inline `<script>`) langsung ke dalam `index.html` sehingga saat `index.html` diklik langsung (lokal, Google Drive, atau hosting), tampilan UI/UX langsung rapih, modern, dan lengkap tanpa style yang hilang.
  - Menambahkan mode fallback interaktif otomatis (`local-fallback.js`) jika dibuka tanpa server PHP, namun tetap otomatis terhubung ke `api.php` online ketika server tersedia.
  - Menambahkan fallback SVG otomatis untuk thumbnail & avatar jika folder gambar belum disertakan.
  - Penyempurnaan tata letak tombol kartu kreator (1 baris rapi), bar `Sawer Cepat` tanpa terpotong, deduplikasi banner gift, dan favicon SVG inline.

## v1.0.0 (2026-12-11)
- **Initial Release LIVEGO**
- Menambahkan backend REST API online `api.php` dengan CORS, autentikasi token lintas perangkat, dan auto-seed database JSON (`data/livego_db.json`).
- Menambahkan seluruh 9 fitur utama: Live & Live Chat, Kreator/Artis, Profil Akun, Daftar & Login Online, Status & Komentar Pemilik Akun, Gift Coin/Binatang/Saweran, Deposit Koin, dan Chat Antar Profil (DM).
- Terhubung dengan GitHub (`websprodigital/livego`) dan dicadangkan ke Google Drive folder proyek.
