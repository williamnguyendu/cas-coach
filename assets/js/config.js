/**
 * config.js - Cấu hình kết nối Backend Google Apps Script & Timeout
 */
const APP_CONFIG = {
  // Thay bằng URL Web App sau khi Deploy Google Apps Script
  API_URL: 'https://script.google.com/macros/s/AKfycbz5n-I8ecZIn1bR92HfXfDMOLMZxkKmqNTyTvSU6YaN3AM71FXpEiPq-aLKfP2hgDhhJg/exec',
  STORAGE_TOKEN_KEY: 'cas_session_token',
  IDLE_TIMEOUT_MS: 60 * 60 * 1000 // 60 phút không thao tác -> Tự động đăng xuất
};