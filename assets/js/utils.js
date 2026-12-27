/**
 * utils.js - Chống XSS, Browser Fingerprint, Validate & Toast
 */
const Utils = {
  /**
   * Chống XSS: Mã hoá toàn bộ ký tự HTML đặc biệt trước khi render
   */
  escapeHTML: function (str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  /**
   * Tạo Browser Fingerprint ổn định cho thiết bị/trình duyệt hiện tại
   */
  getBrowserFingerprint: async function () {
    const raw = [
      navigator.userAgent || '',
      navigator.language || '',
      screen.width + 'x' + screen.height + 'x' + screen.colorDepth,
      Intl.DateTimeFormat().resolvedOptions().timeZone || '',
      navigator.hardwareConcurrency || '',
      navigator.platform || ''
    ].join('|');

    // Băm SHA-256 bằng Web Crypto API
    if (window.crypto && window.crypto.subtle) {
      const data = new TextEncoder().encode(raw);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(hashBuffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    }
    return btoa(unescape(encodeURIComponent(raw)));
  },

  isValidEmail: function (email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  },

  isValidPassword: function (password) {
    return typeof password === 'string' &&
      password.length >= 8 &&
      /[a-zA-Z]/.test(password) &&
      /[0-9]/.test(password);
  },

  showToast: function (message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message; // Dùng textContent để an toàn tuyệt đối
    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 4000);
  }
};