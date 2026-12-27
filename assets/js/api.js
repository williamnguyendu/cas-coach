/**
 * api.js - Lớp gọi API tới Google Apps Script (kèm thanh trượt tiến độ)
 */
const API = {
  async post(action, data = {}, options = {}) {
    const showProgress = options.showProgress !== false;
    if (showProgress && typeof ProgressLoader !== 'undefined') {
      ProgressLoader.start();
    }

    try {
      const token = localStorage.getItem(APP_CONFIG.STORAGE_TOKEN_KEY) || '';
      const fingerprint = await Utils.getBrowserFingerprint();

      const response = await fetch(APP_CONFIG.API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, token, fingerprint, ...data })
      });

      if (!response.ok) {
        throw new Error('Không thể kết nối tới máy chủ.');
      }

      const result = await response.json();

      if (result && result.code === 'UNAUTHORIZED') {
        localStorage.removeItem(APP_CONFIG.STORAGE_TOKEN_KEY);
        if (typeof App !== 'undefined' && App.showAuthView) {
          App.showAuthView();
        }
      }

      return result;
    } finally {
      if (showProgress && typeof ProgressLoader !== 'undefined') {
        ProgressLoader.done();
      }
    }
  }
};