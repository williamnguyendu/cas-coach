/**
 * students-detail.js - Trang Chi tiết học viên
 * (3 Tab: Hồ sơ & Thành tích | Quá trình huấn luyện | Hoá đơn huấn luyện)
 * + Nút thao tác nhanh Cộng / Trừ số dư ví ngay trên box Số dư ví điện tử
 */
Object.assign(Students, {
  async renderDetailPage(maHocVien, flashMode = '') {
    if (this.datePicker) { this.datePicker.destroy(); this.datePicker = null; }
    Layout.setHash('students/detail/' + encodeURIComponent(maHocVien));
    const container = document.getElementById('main-content');
    document.getElementById('page-title').textContent = 'Chi tiết học viên';
    container.innerHTML = `<div class="panel-card">${this.renderInlineLoaderHtml('Đang tải hồ sơ chi tiết học viên...')}</div>`;

    try {
      const res = await API.post('getStudentDetail', { maHocVien });
      if (!res.success) {
        Utils.showToast(res.message, 'error');
        this.renderListPage();
        return;
      }

      const st = res.data.student;
      const walletObj = res.data.wallet || { SoDuVi: '0', NgayGioCapNhatCuoi: '' };
      let currentWalletBalance = String(walletObj.SoDuVi !== undefined && walletObj.SoDuVi !== null ? walletObj.SoDuVi : '0');

      const statusCls = this.getStatusClass(st.TrangThaiHocVien);
      const isLocked = st.TrangThaiHocVien === 'Tạm khoá';
      const failCount = parseInt(st.SoLanDangNhapSai, 10) || 0;
      const initial = (st.TenHocVien || 'HV').charAt(0).toUpperCase();
      const avatarHtml = st.HinhAnhDaiDien
        ? `<img src="${Utils.escapeHTML(st.HinhAnhDaiDien)}" alt="${Utils.escapeHTML(st.TenHocVien)}">`
        : Utils.escapeHTML(initial);

      container.innerHTML = `
        <div class="form-page-header">
          <button type="button" id="btn-back-st-list" class="btn btn-outline">← Quay lại danh sách</button>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${isLocked ? `<button type="button" id="btn-detail-unlock-top" class="btn btn-warning-solid">Mở khoá tài khoản</button>` : ''}
            <button type="button" id="btn-detail-edit" class="btn btn-primary">Chỉnh sửa</button>
            <button type="button" id="btn-detail-del" class="btn btn-danger-soft">Xoá học viên</button>
          </div>
        </div>

        <section class="detail-hero">
          <div class="detail-hero-left">
            <div class="avatar-preview-lg">${avatarHtml}</div>
            <div class="detail-hero-info">
              <h2>${Utils.escapeHTML(st.TenHocVien)}</h2>
              <p style="color:#475569;margin-bottom:8px;">
                <span class="code-badge">${Utils.escapeHTML(st.MaHocVien)}</span>
                ${st.BietDanh ? ' • Biệt danh: <strong>' + Utils.escapeHTML(st.BietDanh) + '</strong>' : ''}
              </p>
              <span class="status-pill ${statusCls}">${Utils.escapeHTML(st.TrangThaiHocVien)}</span>
            </div>
          </div>

          <div class="stat-card wallet-card-clickable" id="btn-open-student-wallet" style="min-width:250px;margin:0;" title="Bấm để xem lịch sử giao dịch ví">
            <small>SỐ DƯ VÍ ĐIỆN TỬ</small>
            <strong id="detail-wallet-balance" style="color:var(--primary);">${this.formatMoney(currentWalletBalance)}</strong>
            <div id="detail-wallet-updated" style="font-size:12px;color:#64748b;margin-top:4px;">Cập nhật: ${Utils.escapeHTML(walletObj.NgayGioCapNhatCuoi || '—')}</div>
            <div class="wallet-card-quick-actions">
              <button type="button" id="btn-detail-wallet-add" class="btn-wallet-mini add">+ Cộng số dư</button>
              <button type="button" id="btn-detail-wallet-sub" class="btn-wallet-mini sub">− Trừ số dư</button>
            </div>
            <span class="wallet-card-link">Xem giao dịch ví →</span>
          </div>
        </section>

        <!-- THANH CHUYỂN TAB -->
        <div class="st-detail-tabs" id="st-detail-tabs">
          <button type="button" class="st-tab-btn active" data-tab="profile">Hồ sơ &amp; Thành tích</button>
          <button type="button" class="st-tab-btn" data-tab="training">Quá trình huấn luyện</button>
          <button type="button" class="st-tab-btn" data-tab="invoices">Hoá đơn huấn luyện</button>
        </div>

        <!-- TAB 1: HỒ SƠ & THÀNH TÍCH -->
        <div id="st-tab-panel-profile">
          <div class="detail-grid">
            <div class="form-section">
              <h3 class="form-section-title">Thông tin cá nhân</h3>
              <div class="info-list">
                <div class="info-row"><span>Ngày sinh</span><strong>${Utils.escapeHTML(st.NgaySinh || '—')}</strong></div>
                <div class="info-row"><span>Giới tính</span><strong>${Utils.escapeHTML(st.GioiTinh || '—')}</strong></div>
                <div class="info-row"><span>Nghề nghiệp</span><strong>${Utils.escapeHTML(st.NgheNghiep || '—')}</strong></div>
                <div class="info-row"><span>Số điện thoại</span><strong>${Utils.escapeHTML(st.SoDienThoai || '—')}</strong></div>
                <div class="info-row"><span>Email</span><strong>${Utils.escapeHTML(st.Email || '—')}</strong></div>
              </div>
            </div>

            <div class="form-section-account" style="margin-bottom:18px;">
              <h3 class="form-section-title">
                <span class="account-title-badge">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                </span>
                Tài khoản đăng nhập dành cho học viên
              </h3>
              <div class="info-list">
                <div class="info-row"><span>Tên đăng nhập</span><strong>${Utils.escapeHTML(st.TenDangNhap || '—')}</strong></div>
                <div class="info-row"><span>Đăng nhập lần cuối</span><strong>${Utils.escapeHTML(st.DangNhapLanCuoi || 'Chưa đăng nhập')}</strong></div>
                <div class="info-row"><span>Số lần đăng nhập sai</span><strong>${failCount}</strong></div>
              </div>

              <div class="account-security-actions">
                <button type="button" id="btn-reset-login-fails" class="btn btn-outline btn-sm" ${failCount === 0 ? 'disabled' : ''}>
                  Reset số lần sai về 0
                </button>
                ${isLocked ? `
                  <button type="button" id="btn-unlock-student" class="btn btn-warning-solid btn-sm">
                    Mở khoá (Chuyển Đang hoạt động)
                  </button>
                ` : ''}
              </div>
            </div>

            <div class="form-section">
              <h3 class="form-section-title">Thông tin địa chỉ (Sau sáp nhập)</h3>
              <div class="info-list">
                <div class="info-row"><span>Tỉnh / Thành phố</span><strong>${Utils.escapeHTML(st.DiaChiTinhThanh || '—')}</strong></div>
                <div class="info-row"><span>Phường / Xã</span><strong>${Utils.escapeHTML(st.DiaChiXaPhuong || '—')}</strong></div>
                <div class="info-row"><span>Địa chỉ cụ thể</span><strong>${Utils.escapeHTML(st.DiaChiCuThe || '—')}</strong></div>
              </div>
            </div>

            <div class="form-section">
              <h3 class="form-section-title">Thông tin địa chỉ (Theo địa giới cũ)</h3>
              <div class="info-list">
                <div class="info-row"><span>Tỉnh / TP cũ</span><strong>${Utils.escapeHTML(st.DiaChiTinhTPCu || '—')}</strong></div>
                <div class="info-row"><span>Quận / Huyện cũ</span><strong>${Utils.escapeHTML(st.DiaChiQuanHuyenCu || '—')}</strong></div>
              </div>
            </div>
          </div>

          <div id="student-fees-host"></div>
          <div id="student-achievements-host"></div>
        </div>

        <!-- TAB 2: QUÁ TRÌNH HUẤN LUYỆN -->
        <div id="st-tab-panel-training" class="hidden">
          <div id="student-training-host"></div>
        </div>

        <!-- TAB 3: HOÁ ĐƠN HUẤN LUYỆN -->
        <div id="st-tab-panel-invoices" class="hidden">
          <div id="student-invoices-host"></div>
        </div>
      `;

      const heroEl = container.querySelector('.detail-hero');
      if (flashMode === 'added') SyncUI.flashAdded(heroEl);
      else if (flashMode === 'updated') SyncUI.flashUpdated(heroEl);

      const walletBox = document.getElementById('btn-open-student-wallet');
      const applyWalletDisplay = (newBal, updatedText) => {
        currentWalletBalance = String(newBal);
        const balEl = document.getElementById('detail-wallet-balance');
        const updEl = document.getElementById('detail-wallet-updated');
        if (balEl) balEl.textContent = this.formatMoney(currentWalletBalance);
        if (updEl && updatedText) updEl.textContent = 'Cập nhật: ' + updatedText;
        if (walletBox) SyncUI.flashUpdated(walletBox);
      };

      // Chuyển đổi giữa 3 Tab
      const profilePanel = document.getElementById('st-tab-panel-profile');
      const trainingPanel = document.getElementById('st-tab-panel-training');
      const invoicesPanel = document.getElementById('st-tab-panel-invoices');
      if (typeof StudentTraining !== 'undefined') StudentTraining.loaded = false;
      if (typeof StudentInvoices !== 'undefined') StudentInvoices.loaded = false;

      document.querySelectorAll('#st-detail-tabs .st-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#st-detail-tabs .st-tab-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          const tab = btn.dataset.tab;
          profilePanel.classList.toggle('hidden', tab !== 'profile');
          trainingPanel.classList.toggle('hidden', tab !== 'training');
          invoicesPanel.classList.toggle('hidden', tab !== 'invoices');

          if (tab === 'training' && typeof StudentTraining !== 'undefined') {
            StudentTraining.mountTab(st.MaHocVien, st);
          } else if (tab === 'invoices' && typeof StudentInvoices !== 'undefined') {
            StudentInvoices.mountTab(st.MaHocVien, st, {
              onWalletDeducted: (deductedAmount) => {
                const curNum = Number(String(currentWalletBalance || '0').replace(/[^\d.-]/g, '')) || 0;
                const now = new Date();
                const nowStr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                applyWalletDisplay(curNum - deductedAmount, nowStr);
              }
            });
          }
        });
      });

      document.getElementById('btn-back-st-list').addEventListener('click', () => this.renderListPage());
      document.getElementById('btn-detail-edit').addEventListener('click', () => this.renderFormPage('edit', st.MaHocVien));
      document.getElementById('btn-detail-del').addEventListener('click', () => this.confirmDelete(st.MaHocVien, st.TenHocVien));

      if (walletBox && typeof Wallet !== 'undefined') {
        walletBox.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          Wallet.renderPage(st.MaHocVien);
        });

        const openDetailQuickWallet = (loaiGiaoDich) => {
          Wallet.openTransactionModal(loaiGiaoDich, {
            maHocVien: st.MaHocVien,
            tenHocVien: st.TenHocVien,
            currentBalance: currentWalletBalance,
            onSuccess: (data) => {
              if (data && data.wallet) {
                applyWalletDisplay(data.wallet.SoDuVi || '0', data.wallet.NgayGioCapNhatCuoi || '—');
              }
            }
          });
        };

        const addWalletBtn = document.getElementById('btn-detail-wallet-add');
        if (addWalletBtn) {
          addWalletBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openDetailQuickWallet('Cộng số dư');
          });
        }

        const subWalletBtn = document.getElementById('btn-detail-wallet-sub');
        if (subWalletBtn) {
          subWalletBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openDetailQuickWallet('Trừ số dư');
          });
        }
      }

      const resetBtn = document.getElementById('btn-reset-login-fails');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => this.confirmResetLoginFails(st.MaHocVien, st.TenHocVien));
      }

      const bindUnlock = (el) => {
        if (el) el.addEventListener('click', () => this.confirmUnlockStudent(st.MaHocVien, st.TenHocVien));
      };
      bindUnlock(document.getElementById('btn-unlock-student'));
      bindUnlock(document.getElementById('btn-detail-unlock-top'));

      if (typeof StudentFees !== 'undefined') {
        StudentFees.mountSection(st.MaHocVien);
      }
      if (typeof Achievements !== 'undefined') {
        Achievements.mountSection(st.MaHocVien);
      }
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi tải chi tiết học viên.', 'error');
    }
  },

  confirmResetLoginFails(maHocVien, tenHocVien) {
    this.showConfirmModal({
      title: 'Reset số lần đăng nhập sai',
      message: `Đặt lại <strong>Số lần đăng nhập sai</strong> của học viên <strong>${Utils.escapeHTML(tenHocVien)}</strong> về <strong>0</strong>?`,
      confirmText: 'Xác nhận Reset',
      variant: 'info',
      onConfirm: async () => {
        try {
          const res = await SyncUI.run('Đang đồng bộ...', () =>
            API.post('resetStudentLoginFails', { maHocVien }, { showProgress: false })
          );
          if (!res) return;

          if (res.success) {
            Utils.showToast(res.message, 'success');
            const accBox = document.querySelector('.form-section-account');
            const rows = accBox ? accBox.querySelectorAll('.info-row strong') : [];
            if (rows[2]) rows[2].textContent = '0';
            const resetBtn = document.getElementById('btn-reset-login-fails');
            if (resetBtn) resetBtn.disabled = true;
            SyncUI.flashUpdated(accBox);
          } else {
            Utils.showToast(res.message || 'Thao tác thất bại.', 'error');
          }
        } catch (err) {
          Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
        }
      }
    });
  },

  confirmUnlockStudent(maHocVien, tenHocVien) {
    this.showConfirmModal({
      title: 'Mở khoá tài khoản học viên',
      message: `Mở khoá cho học viên <strong>${Utils.escapeHTML(tenHocVien)}</strong>?<br>Trạng thái sẽ chuyển thành <strong>Đang hoạt động</strong> và số lần đăng nhập sai sẽ đặt về <strong>0</strong>.`,
      confirmText: 'Mở khoá ngay',
      variant: 'info',
      onConfirm: async () => {
        try {
          const res = await SyncUI.run('Đang mở khoá tài khoản...', () =>
            API.post('unlockStudent', { maHocVien }, { showProgress: false })
          );
          if (!res) return;

          if (res.success) {
            Utils.showToast(res.message, 'success');
            const hero = document.querySelector('.detail-hero');
            const pill = hero ? hero.querySelector('.status-pill') : null;
            if (pill) {
              pill.className = 'status-pill active';
              pill.textContent = 'Đang hoạt động';
            }
            const accBox = document.querySelector('.form-section-account');
            const rows = accBox ? accBox.querySelectorAll('.info-row strong') : [];
            if (rows[2]) rows[2].textContent = '0';
            const resetBtn = document.getElementById('btn-reset-login-fails');
            if (resetBtn) resetBtn.disabled = true;
            ['btn-unlock-student', 'btn-detail-unlock-top'].forEach(id => {
              const el = document.getElementById(id);
              if (el) el.remove();
            });
            SyncUI.flashUpdated(hero);
            SyncUI.flashUpdated(accBox);
          } else {
            Utils.showToast(res.message || 'Mở khoá thất bại.', 'error');
          }
        } catch (err) {
          Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
        }
      }
    });
  }
});