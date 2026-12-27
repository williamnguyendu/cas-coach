/**
 * app.js - Khởi tạo ứng dụng kèm thanh tiến độ mượt
 */
const App = {
  async init() {
    ProgressLoader.setInitProgress(35, 'Đang khởi tạo giao diện...');
    Auth.init();
    Layout.init();
    await this.checkInitialSession();
  },

  async checkInitialSession() {
    const token = localStorage.getItem(APP_CONFIG.STORAGE_TOKEN_KEY);
    if (!token) {
      ProgressLoader.setInitProgress(100, 'Sẵn sàng!');
      setTimeout(() => this.showAuthView(), 180);
      return;
    }

    ProgressLoader.setInitProgress(65, 'Đang xác thực phiên làm việc...');
    try {
      const res = await API.post('checkSession', {}, { showProgress: false });
      ProgressLoader.setInitProgress(100, 'Hoàn tất!');
      if (res.success && res.data && res.data.user) {
        setTimeout(() => this.showDashboard(res.data.user), 180);
      } else {
        localStorage.removeItem(APP_CONFIG.STORAGE_TOKEN_KEY);
        if (res.message) Utils.showToast(res.message, 'error');
        this.showAuthView();
      }
    } catch (err) {
      Utils.showToast('Không thể xác thực phiên làm việc.', 'error');
      this.showAuthView();
    }
  },

  showAuthView() {
    Layout.stopIdleTracker();
    document.getElementById('app-loader').classList.add('hidden');
    document.getElementById('dashboard-view').classList.add('hidden');
    document.getElementById('auth-view').classList.remove('hidden');
  },

  showDashboard(user) {
    document.getElementById('app-loader').classList.add('hidden');
    document.getElementById('auth-view').classList.add('hidden');
    document.getElementById('dashboard-view').classList.remove('hidden');

    Layout.setUser(user);
    Layout.startIdleTracker();
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());