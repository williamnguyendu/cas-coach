/**
 * config.js - Cấu hình kết nối Backend Google Apps Script & Timeout
 */
const APP_CONFIG = {
  // Thay bằng URL Web App sau khi Deploy Google Apps Script
  API_URL: 'https://script.google.com/macros/s/AKfycbx5Phon2f8KgHrAXu5GnruXN8j4dwE_2gdi_epsNR9Llb40QQNz3_L_2S0C9oy2mIUnnQ/exec',
  STORAGE_TOKEN_KEY: 'cas_session_token',
  IDLE_TIMEOUT_MS: 60 * 60 * 1000 // 60 phút không thao tác -> Tự động đăng xuất
};