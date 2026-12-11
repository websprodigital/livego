/**
 * Konfigurasi Server API LIVEGO
 * - Jika di-hosting di server PHP yang sama (cPanel / XAMPP / VPS), biarkan default './api.php'.
 * - Jika frontend di-hosting di GitHub Pages, isi URL lengkap api.php online Anda di sini
 *   (contoh: 'https://domain-anda.com/livego/api.php') atau ubah langsung dari menu Profil / Login di aplikasi.
 */
window.LIVEGO_CONFIG = {
    DEFAULT_API_URL: './api.php',
    APP_NAME: 'LIVEGO',
    POLL_INTERVAL_MS: 3000,
    GITHUB_REPO: 'https://github.com/websprodigital/livego',
    DRIVE_FOLDER: 'https://drive.google.com/drive/folders/1CzsIud5ZCtPMYU_xLnRWfdXi9rjDErO2'
};
