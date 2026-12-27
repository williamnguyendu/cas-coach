/**
 * layout.js - Quản lý Left Menu (có thu gọn), Giữ nguyên trang khi Refresh (URL Hash),
 * Đồng hồ đếm ngược Tự động đăng xuất sau 60 phút & Kích hoạt chạy ngầm BookingAutoSync
 */
const Layout = {
  idleCountdownInterval: null,
  idleRemainingSec: 3600,
  lastActivityTs: 0,
  currentUser: null,
  activityEvents: ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'],
  boundResetIdle: null,
  isInitialized: false,

  init() {
    if (this.isInitialized) return;
    this.isInitialized = true;
    this.boundResetIdle = () => this.onUserActivity();
    this.bindSidebarEvents();
    this.bindMenuNavigation();

    window.addEventListener('hashchange', () => {
      if (this.currentUser) {
        this.restoreCurrentRoute();
      }
    });
  },

  bindSidebarEvents() {
    const sidebar = document.getElementById('app-sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const openBtn = document.getElementById('btn-open-sidebar');
    const closeBtn = document.getElementById('btn-close-sidebar');
    const collapseBtn = document.getElementById('btn-toggle-collapse');

    if (localStorage.getItem('cas_sidebar_collapsed') === '1') {
      sidebar.classList.add('collapsed');
    }

    collapseBtn.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
      localStorage.setItem('cas_sidebar_collapsed', sidebar.classList.contains('collapsed') ? '1' : '0');
    });

    const closeDrawer = () => {
      sidebar.classList.remove('open');
      backdrop.classList.remove('show');
    };

    openBtn.addEventListener('click', () => {
      sidebar.classList.add('open');
      backdrop.classList.add('show');
    });

    closeBtn.addEventListener('click', closeDrawer);
    backdrop.addEventListener('click', closeDrawer);
  },

  bindMenuNavigation() {
    const items = document.querySelectorAll('.sidebar-nav .nav-item');
    items.forEach(item => {
      item.addEventListener('click', () => {
        const route = item.dataset.route;
        this.navigateTo(route);

        document.getElementById('app-sidebar').classList.remove('open');
        document.getElementById('sidebar-backdrop').classList.remove('show');
      });
    });
  },

  cleanupFloatingTooltips() {
    if (typeof Expenses !== 'undefined' && typeof Expenses.hidePieTooltip === 'function') {
      Expenses.hidePieTooltip();
    }
    if (typeof Reports !== 'undefined' && typeof Reports.hideTooltip === 'function') {
      Reports.hideTooltip();
    }
  },

  setHash(hashPath) {
    const target = '#' + hashPath;
    if (window.location.hash !== target) {
      history.replaceState(null, '', target);
    }
  },

  navigateTo(route) {
    this.cleanupFloatingTooltips();
    this.setHash(route);
    this.setActiveMenu(route);
    const navItem = document.querySelector(`.sidebar-nav .nav-item[data-route="${route}"]`);
    const title = navItem ? navItem.dataset.title : 'Bảng điều khiển';
    document.getElementById('page-title').textContent = title;
    this.renderRoute(route, title);
  },

  setActiveMenu(route) {
    const items = document.querySelectorAll('.sidebar-nav .nav-item');
    items.forEach(i => {
      i.classList.toggle('active', i.dataset.route === route);
    });
  },

  setUser(user) {
    this.currentUser = user;
    document.getElementById('user-display-name').innerHTML = Utils.escapeHTML(user.hoTen || '');
    document.getElementById('user-display-email').innerHTML = Utils.escapeHTML(user.email || '');

    const words = String(user.hoTen || 'CA').trim().split(/\s+/);
    const initials = words.length >= 2
      ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
      : String(user.hoTen || 'CA').substring(0, 2).toUpperCase();
    document.getElementById('user-avatar-initials').textContent = initials;

    if (typeof BookingAutoSync !== 'undefined') BookingAutoSync.start();

    this.restoreCurrentRoute();
  },

  restoreCurrentRoute() {
    this.cleanupFloatingTooltips();
    const rawHash = (window.location.hash || '').replace(/^#/, '').trim();
    if (!rawHash) {
      this.navigateTo('dashboard');
      return;
    }

    // Nhóm Huấn luyện - Lịch huấn luyện
    if (rawHash === 'training-schedule') {
      this.setActiveMenu('training-schedule');
      Bookings.renderPage();
      return;
    }

    // Nhóm Huấn luyện - Nhật ký huấn luyện
    if (rawHash === 'training-log') {
      this.setActiveMenu('training-log');
      TrainingLog.renderListPage();
      return;
    }
    if (rawHash.startsWith('training-log/detail/')) {
      const maNK = decodeURIComponent(rawHash.replace('training-log/detail/', ''));
      this.setActiveMenu('training-log');
      TrainingLog.renderDetailPage(maNK);
      return;
    }

    // Doanh thu
    if (rawHash === 'revenue') {
      this.setActiveMenu('revenue');
      Revenue.renderPage();
      return;
    }

    // Chi phí
    if (rawHash === 'expenses') {
      this.setActiveMenu('expenses');
      Expenses.renderPage();
      return;
    }

    // Báo cáo (mặc định mở Doanh thu theo tháng / năm, hỗ trợ deep-link #reports/<key>)
    if (rawHash === 'reports') {
      this.setActiveMenu('reports');
      Reports.renderPage('revenue-period');
      return;
    }
    if (rawHash.startsWith('reports/')) {
      const reportKey = decodeURIComponent(rawHash.replace('reports/', ''));
      this.setActiveMenu('reports');
      Reports.renderPage(reportKey);
      return;
    }

    // Quản lý học viên & Ví điện tử
    if (rawHash === 'students') {
      this.setActiveMenu('students');
      Students.renderListPage();
      return;
    }
    if (rawHash === 'students/create') {
      this.setActiveMenu('students');
      Students.renderFormPage('create');
      return;
    }
    if (rawHash.startsWith('students/detail/')) {
      const maHV = decodeURIComponent(rawHash.replace('students/detail/', ''));
      this.setActiveMenu('students');
      Students.renderDetailPage(maHV);
      return;
    }
    if (rawHash.startsWith('students/edit/')) {
      const maHV = decodeURIComponent(rawHash.replace('students/edit/', ''));
      this.setActiveMenu('students');
      Students.renderFormPage('edit', maHV);
      return;
    }
    if (rawHash.startsWith('students/wallet/')) {
      const maHV = decodeURIComponent(rawHash.replace('students/wallet/', ''));
      this.setActiveMenu('students');
      Wallet.renderPage(maHV);
      return;
    }

    // Cài đặt - Sân tập
    if (rawHash === 'settings-courts') {
      this.setActiveMenu('settings-courts');
      Courts.renderListPage();
      return;
    }
    if (rawHash.startsWith('settings-courts/detail/')) {
      const maSan = decodeURIComponent(rawHash.replace('settings-courts/detail/', ''));
      this.setActiveMenu('settings-courts');
      Courts.renderDetailPage(maSan);
      return;
    }

    // Cài đặt - Lịch huấn luyện (Khoá lịch)
    if (rawHash === 'settings-schedule') {
      this.setActiveMenu('settings-schedule');
      ScheduleLocks.renderPage();
      return;
    }

    // Cài đặt - Phí huấn luyện, Phí nhà cung cấp & Tài khoản thanh toán
    if (rawHash === 'settings-training-fees') {
      this.setActiveMenu('settings-training-fees');
      Fees.renderTrainingFeesPage();
      return;
    }
    if (rawHash === 'settings-supplier-fees') {
      this.setActiveMenu('settings-supplier-fees');
      Fees.renderSupplierFeesPage();
      return;
    }
    if (rawHash === 'settings-payment-accounts') {
      this.setActiveMenu('settings-payment-accounts');
      PaymentAccounts.renderPage();
      return;
    }

    // Các route chuẩn trên Left Menu
    const navItem = document.querySelector(`.sidebar-nav .nav-item[data-route="${rawHash}"]`);
    if (navItem) {
      this.setActiveMenu(rawHash);
      document.getElementById('page-title').textContent = navItem.dataset.title;
      this.renderRoute(rawHash, navItem.dataset.title);
    } else {
      this.navigateTo('dashboard');
    }
  },

  renderRoute(route, title) {
    const container = document.getElementById('main-content');

    if (route === 'training-schedule') {
      Bookings.renderPage();
      return;
    }
    if (route === 'training-log') {
      TrainingLog.renderListPage();
      return;
    }
    if (route === 'revenue') {
      Revenue.renderPage();
      return;
    }
    if (route === 'expenses') {
      Expenses.renderPage();
      return;
    }
    if (route === 'reports') {
      Reports.renderPage('revenue-period');
      return;
    }
    if (route === 'students') {
      Students.renderListPage();
      return;
    }
    if (route === 'settings-courts') {
      Courts.renderListPage();
      return;
    }
    if (route === 'settings-schedule') {
      ScheduleLocks.renderPage();
      return;
    }
    if (route === 'settings-training-fees') {
      Fees.renderTrainingFeesPage();
      return;
    }
    if (route === 'settings-supplier-fees') {
      Fees.renderSupplierFeesPage();
      return;
    }
    if (route === 'settings-payment-accounts') {
      PaymentAccounts.renderPage();
      return;
    }

    if (route === 'dashboard' && this.currentUser) {
      if (typeof Dashboard !== 'undefined' && typeof Dashboard.renderPage === 'function') {
        Dashboard.renderPage(this.currentUser);
        return;
      }
    }

    container.innerHTML = `
      <section class="module-placeholder">
        <h3>${Utils.escapeHTML(title)}</h3>
        <p>Phân hệ <strong>${Utils.escapeHTML(title)}</strong> đang sẵn sàng triển khai.</p>
      </section>
    `;
  },

  /* =========================================================
     ĐỒNG HỒ ĐẾM NGƯỢC TỰ ĐỘNG ĐĂNG XUẤT (60 PHÚT KHÔNG THAO TÁC)
  ========================================================= */
  startIdleTracker() {
    this.stopIdleTracker();
    const totalSeconds = Math.max(60, Math.floor((APP_CONFIG.IDLE_TIMEOUT_MS || 3600000) / 1000));
    this.idleRemainingSec = totalSeconds;
    this.lastActivityTs = Date.now();
    this.updateIdleCountdownUI();

    this.activityEvents.forEach(evt => {
      window.addEventListener(evt, this.boundResetIdle, { passive: true });
    });

    this.idleCountdownInterval = setInterval(() => {
      this.idleRemainingSec--;
      if (this.idleRemainingSec <= 0) {
        this.idleRemainingSec = 0;
        this.updateIdleCountdownUI();
        Auth.handleLogout(true);
        return;
      }
      this.updateIdleCountdownUI();
    }, 1000);
  },

  onUserActivity() {
    const now = Date.now();
    if (now - this.lastActivityTs < 1000) return;
    this.lastActivityTs = now;
    this.idleRemainingSec = Math.max(60, Math.floor((APP_CONFIG.IDLE_TIMEOUT_MS || 3600000) / 1000));
    this.updateIdleCountdownUI();
  },

  updateIdleCountdownUI() {
    const labelEl = document.querySelector('.session-badge .nav-label');
    const badgeEl = document.querySelector('.session-badge');
    if (!labelEl) return;

    const mins = Math.floor(this.idleRemainingSec / 60);
    const secs = this.idleRemainingSec % 60;
    const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    labelEl.textContent = `Tự động đăng xuất: ${formatted}`;
    if (badgeEl) {
      badgeEl.title = `Tự động đăng xuất sau ${formatted} nếu không có thao tác`;
    }
  },

  stopIdleTracker() {
    this.cleanupFloatingTooltips();
    if (this.idleCountdownInterval) {
      clearInterval(this.idleCountdownInterval);
      this.idleCountdownInterval = null;
    }
    if (this.boundResetIdle) {
      this.activityEvents.forEach(evt => {
        window.removeEventListener(evt, this.boundResetIdle);
      });
    }
    if (typeof BookingAutoSync !== 'undefined') BookingAutoSync.stop();
  }
};