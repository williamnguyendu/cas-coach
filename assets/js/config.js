/**
 * config.js - Cấu hình kết nối Backend Google Apps Script & Timeout
 */
const APP_CONFIG = {
  // Thay bằng URL Web App sau khi Deploy Google Apps Script
  API_URL: 'https://script.google.com/macros/s/AKfycbyG_i02iqzV5qZwPSAkUPKY_hBgNwUzVwfwzi-kZo-GTDOolQvaPBzTOWRqtTAHUFmFqg/exec',
  STORAGE_TOKEN_KEY: 'cas_session_token',
  IDLE_TIMEOUT_MS: 60 * 60 * 1000 // 60 phút không thao tác -> Tự động đăng xuất
};