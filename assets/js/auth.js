/**
 * auth.js - Quản lý luồng Đăng nhập, Quên mật khẩu (OTP), Đổi mật khẩu & Ripple
 */
const Auth = {
  otpCountdownTimer: null,

  init() {
    this.bindEvents();
  },

  bindEvents() {
    document.querySelectorAll('.toggle-pass-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.target);
        if (!input) return;
        const isPass = input.type === 'password';
        input.type = isPass ? 'text' : 'password';
        btn.textContent = isPass ? 'Ẩn' : 'Hiện';
      });
    });

    document.querySelectorAll('.ripple-btn').forEach(btn => {
      btn.addEventListener('click', function (e) {
        const rect = this.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height);
        const circle = document.createElement('span');
        circle.className = 'ripple-circle';
        circle.style.width = circle.style.height = size + 'px';
        circle.style.left = (e.clientX - rect.left - size / 2) + 'px';
        circle.style.top = (e.clientY - rect.top - size / 2) + 'px';
        this.appendChild(circle);
        setTimeout(() => circle.remove(), 600);
      });
    });

    document.getElementById('btn-show-forgot').addEventListener('click', () => {
      document.getElementById('login-form').classList.add('hidden');
      document.getElementById('forgot-section').classList.remove('hidden');
      document.getElementById('auth-heading').textContent = 'Khôi phục mật khẩu';
      document.getElementById('auth-subheading').textContent = 'Chỉ áp dụng cho tài khoản đang hoạt động.';
    });

    document.getElementById('btn-back-login').addEventListener('click', () => {
      document.getElementById('forgot-section').classList.add('hidden');
      document.getElementById('login-form').classList.remove('hidden');
      document.getElementById('auth-heading').textContent = 'Chào mừng trở lại!';
      document.getElementById('auth-subheading').textContent = 'Đăng nhập bằng tài khoản đang hoạt động để vào sân.';
    });

    document.getElementById('login-form').addEventListener('submit', e => this.handleLogin(e));
    document.getElementById('otp-request-form').addEventListener('submit', e => this.handleRequestOTP(e));
    document.getElementById('reset-password-form').addEventListener('submit', e => this.handleResetPassword(e));
    document.getElementById('btn-logout').addEventListener('click', () => this.handleLogout(false));

    document.getElementById('btn-open-change-pass').addEventListener('click', () => {
      document.getElementById('change-pass-form').reset();
      document.getElementById('change-pass-modal').classList.remove('hidden');
    });
    document.getElementById('btn-close-change-pass').addEventListener('click', () => this.closeChangePassModal());
    document.getElementById('btn-cancel-change-pass').addEventListener('click', () => this.closeChangePassModal());
    document.getElementById('change-pass-form').addEventListener('submit', e => this.handleChangePassword(e));
  },

  async handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const btn = document.getElementById('btn-login-submit');
    const btnLabel = btn.querySelector('span');

    if (!Utils.isValidEmail(email)) {
      Utils.showToast('Email không đúng định dạng.', 'error');
      return;
    }

    btn.disabled = true;
    if (btnLabel) btnLabel.textContent = 'Đang xác thực...';

    try {
      const res = await API.post('login', { email, password });
      if (res.success) {
        localStorage.setItem(APP_CONFIG.STORAGE_TOKEN_KEY, res.data.token);
        document.getElementById('login-password').value = '';
        Utils.showToast(res.message, 'success');
        App.showDashboard(res.data.user);
      } else {
        Utils.showToast(res.message || 'Đăng nhập thất bại.', 'error');
      }
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
    } finally {
      btn.disabled = false;
      if (btnLabel) btnLabel.textContent = 'Đăng nhập';
    }
  },

  async handleRequestOTP(e) {
    e.preventDefault();
    const email = document.getElementById('forgot-email').value.trim();
    const btn = document.getElementById('btn-send-otp');

    if (!Utils.isValidEmail(email)) {
      Utils.showToast('Vui lòng nhập email hợp lệ.', 'error');
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Đang gửi mã OTP...';

    try {
      const res = await API.post('requestOTP', { email });
      if (res.success) {
        Utils.showToast(res.message, 'success');
        document.getElementById('reset-password-form').classList.remove('hidden');
        this.startOtpCooldown(res.data.cooldownSeconds || 180);
      } else {
        Utils.showToast(res.message, 'error');
        if (res.code === 'OTP_COOLDOWN' && res.waitSeconds) {
          this.startOtpCooldown(res.waitSeconds);
        } else {
          btn.disabled = false;
          btn.textContent = 'Gửi mã OTP (6 số)';
        }
      }
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
      btn.disabled = false;
      btn.textContent = 'Gửi mã OTP (6 số)';
    }
  },

  startOtpCooldown(seconds) {
    const btn = document.getElementById('btn-send-otp');
    clearInterval(this.otpCountdownTimer);
    let remaining = seconds;

    const updateText = () => {
      const mins = Math.floor(remaining / 60);
      const secs = remaining % 60;
      btn.disabled = true;
      btn.textContent = `Gửi lại mã sau ${mins}:${String(secs).padStart(2, '0')}`;
    };

    updateText();
    this.otpCountdownTimer = setInterval(() => {
      remaining--;
      if (remaining <= 0) {
        clearInterval(this.otpCountdownTimer);
        btn.disabled = false;
        btn.textContent = 'Gửi lại mã OTP';
      } else {
        updateText();
      }
    }, 1000);
  },

  async handleResetPassword(e) {
    e.preventDefault();
    const email = document.getElementById('forgot-email').value.trim();
    const otp = document.getElementById('reset-otp').value.trim();
    const newPassword = document.getElementById('reset-new-password').value;
    const confirmPassword = document.getElementById('reset-confirm-password').value;
    const btn = document.getElementById('btn-reset-submit');
    const btnLabel = btn.querySelector('span');

    if (!/^\d{6}$/.test(otp)) {
      Utils.showToast('Mã OTP phải gồm đúng 6 chữ số.', 'error');
      return;
    }
    if (!Utils.isValidPassword(newPassword)) {
      Utils.showToast('Mật khẩu mới tối thiểu 8 ký tự, gồm cả chữ và số.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      Utils.showToast('Mật khẩu xác nhận không khớp.', 'error');
      return;
    }

    btn.disabled = true;
    if (btnLabel) btnLabel.textContent = 'Đang cập nhật...';

    try {
      const res = await API.post('resetPassword', { email, otp, newPassword });
      if (res.success) {
        Utils.showToast(res.message, 'success');
        document.getElementById('reset-password-form').reset();
        document.getElementById('reset-password-form').classList.add('hidden');
        document.getElementById('btn-back-login').click();
        document.getElementById('login-email').value = email;
      } else {
        Utils.showToast(res.message, 'error');
      }
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
    } finally {
      btn.disabled = false;
      if (btnLabel) btnLabel.textContent = 'Xác nhận đổi mật khẩu';
    }
  },

  closeChangePassModal() {
    document.getElementById('change-pass-modal').classList.add('hidden');
  },

  async handleChangePassword(e) {
    e.preventDefault();
    const oldPassword = document.getElementById('cp-old-pass').value;
    const newPassword = document.getElementById('cp-new-pass').value;
    const confirmPassword = document.getElementById('cp-confirm-pass').value;
    const btn = document.getElementById('btn-submit-change-pass');

    if (!Utils.isValidPassword(newPassword)) {
      Utils.showToast('Mật khẩu mới tối thiểu 8 ký tự, gồm cả chữ và số.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      Utils.showToast('Mật khẩu xác nhận không khớp.', 'error');
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Đang cập nhật...';

    try {
      const res = await API.post('changePassword', { oldPassword, newPassword });
      if (res.success) {
        this.closeChangePassModal();
        Utils.showToast(res.message, 'success');
        Layout.stopIdleTracker();
        localStorage.removeItem(APP_CONFIG.STORAGE_TOKEN_KEY);
        setTimeout(() => App.showAuthView(), 800);
      } else {
        Utils.showToast(res.message || 'Đổi mật khẩu thất bại.', 'error');
      }
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Lưu mật khẩu mới';
    }
  },

  async handleLogout(isIdleTimeout = false) {
    Layout.stopIdleTracker();
    try {
      await API.post('logout');
    } catch (_) {
      // Bỏ qua lỗi mạng khi đăng xuất
    } finally {
      localStorage.removeItem(APP_CONFIG.STORAGE_TOKEN_KEY);
      if (isIdleTimeout) {
        Utils.showToast('Hệ thống đã tự động đăng xuất do không có thao tác trong 60 phút.', 'info');
      } else {
        Utils.showToast('Đã đăng xuất thành công.', 'info');
      }
      App.showAuthView();
    }
  }
};