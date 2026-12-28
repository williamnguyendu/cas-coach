/**
 * wallet.js - Trang Lịch sử giao dịch Ví điện tử học viên
 * - Popup Cộng / Trừ số dư ví dùng chung cho: Trang Ví, Danh sách học viên & Chi tiết học viên
 * - Khi chọn Chuyển khoản ở Cộng số dư ví: tải & hiển thị danh sách tài khoản (Đang sử dụng) từ TaiKhoanThanhToan
 * - Tìm kiếm, lọc theo loại giao dịch, phân trang tối đa 50 giao dịch/trang
 */
const Wallet = {
  state: {
    maHocVien: '',
    page: 1,
    pageSize: 50,
    search: '',
    type: '',
    total: 0,
    totalPages: 1
  },
  paymentAccounts: [],
  paymentAccountsLoaded: false,
  studentInfo: null,
  walletInfo: null,
  searchTimer: null,

  formatMoney(val) {
    const num = Number(String(val || '0').replace(/[^\d.-]/g, '')) || 0;
    return num.toLocaleString('vi-VN') + ' ₫';
  },

  normalizePaymentAccountsList(rawList) {
    if (!Array.isArray(rawList)) return [];
    return rawList
      .map(a => {
        const ma = String(a.MaTaiKhoanThanhToan || a.MaTaiKhoan || '').trim();
        const bank = String(a.TenNganHang || a.NganHang || '').trim();
        const soTK = String(a.SoTaiKhoan || '').trim();
        const chuTK = String(a.ChuTaiKhoan || a.TenTaiKhoan || '').trim();
        const trangThai = String(a.TrangThai || '').trim();
        const label = String(a.Label || '').trim() || [bank, soTK, chuTK].filter(Boolean).join(' - ') || ma;
        return {
          MaTaiKhoanThanhToan: ma,
          TenNganHang: bank,
          SoTaiKhoan: soTK,
          ChuTaiKhoan: chuTK,
          TrangThai: trangThai,
          Label: label
        };
      })
      .filter(a => Boolean(a.MaTaiKhoanThanhToan) && (!a.TrangThai || a.TrangThai === 'Đang sử dụng'));
  },

  /**
   * Tải danh sách tài khoản thanh toán đang ở trạng thái "Đang sử dụng"
   */
  async loadActivePaymentAccounts(force = false) {
    if (!force && this.paymentAccountsLoaded && this.paymentAccounts.length) {
      return this.paymentAccounts;
    }

    try {
      const res = await API.post('listPaymentAccounts', {
        page: 1,
        pageSize: 500,
        status: 'Đang sử dụng'
      }, { showProgress: false });

      if (res && res.success && res.data) {
        const raw = Array.isArray(res.data.items) ? res.data.items : (Array.isArray(res.data) ? res.data : []);
        this.paymentAccounts = this.normalizePaymentAccountsList(raw);
        this.paymentAccountsLoaded = true;
      }
    } catch (_) {
      // Giữ lại danh sách hiện có nếu lỗi mạng tạm thời
    }

    return this.paymentAccounts;
  },

  /* =========================================================
     1. RENDER TRANG LỊCH SỬ GIAO DỊCH VÍ HỌC VIÊN
  ========================================================= */
  renderPage(maHocVien) {
    this.state = {
      maHocVien,
      page: 1,
      pageSize: 50,
      search: '',
      type: '',
      total: 0,
      totalPages: 1
    };

    Layout.setHash('students/wallet/' + encodeURIComponent(maHocVien));
    document.getElementById('page-title').textContent = 'Ví điện tử & Lịch sử giao dịch';

    const container = document.getElementById('main-content');
    container.innerHTML = `
      <div class="form-page-header">
        <button type="button" id="btn-wallet-back" class="btn btn-outline">← Quay lại hồ sơ học viên</button>
        <div id="wallet-student-badge" style="font-size:14.5px;color:#475569;"></div>
      </div>

      <!-- HERO SỐ DƯ VÍ & NÚT CỘNG / TRỪ -->
      <section class="wallet-hero" id="wallet-hero-box">
        <div class="wallet-hero-balance">
          <small>SỐ DƯ VÍ HIỆN TẠI</small>
          <div class="wallet-hero-amount" id="wallet-balance-val">-- ₫</div>
          <div class="wallet-hero-sub" id="wallet-hero-sub">
            <span>Tổng cộng: <strong>-- ₫</strong></span>
            <span>Tổng trừ: <strong>-- ₫</strong></span>
            <span>Cập nhật: <strong>—</strong></span>
          </div>
        </div>

        <div class="wallet-hero-actions">
          <button type="button" id="btn-wallet-add" class="btn btn-wallet-add">+ Cộng số dư ví</button>
          <button type="button" id="btn-wallet-sub" class="btn btn-wallet-sub">− Trừ số dư ví</button>
        </div>
      </section>

      <!-- DANH SÁCH GIAO DỊCH -->
      <div class="panel-card">
        <div class="panel-toolbar">
          <div class="toolbar-filters">
            <div class="search-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="wallet-search" class="search-input"
                placeholder="Tìm nội dung, mã giao dịch, người thực hiện...">
            </div>

            <div class="status-segment" id="wallet-type-segment" role="group" aria-label="Lọc loại giao dịch">
              <button type="button" class="seg-btn active" data-type="">
                <span class="seg-dot all"></span><span>Tất cả</span>
              </button>
              <button type="button" class="seg-btn" data-type="Cộng số dư">
                <span class="seg-dot on"></span><span>Cộng số dư</span>
              </button>
              <button type="button" class="seg-btn" data-type="Trừ số dư">
                <span class="seg-dot" style="background:#ef4444;"></span><span>Trừ số dư</span>
              </button>
            </div>
          </div>
        </div>

        <div id="wallet-tx-list" class="tx-list">
          ${Students.renderInlineLoaderHtml('Đang tải lịch sử giao dịch ví...')}
        </div>

        <div class="pagination-bar" id="wallet-pagination"></div>
      </div>
    `;

    document.getElementById('btn-wallet-back').addEventListener('click', () => {
      Students.renderDetailPage(maHocVien);
    });

    document.getElementById('btn-wallet-add').addEventListener('click', () => {
      this.openTransactionModal('Cộng số dư');
    });

    document.getElementById('btn-wallet-sub').addEventListener('click', () => {
      this.openTransactionModal('Trừ số dư');
    });

    document.getElementById('wallet-search').addEventListener('input', (e) => {
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(() => {
        this.state.search = e.target.value.trim();
        this.state.page = 1;
        this.fetchTransactions();
      }, 350);
    });

    document.querySelectorAll('#wallet-type-segment .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#wallet-type-segment .seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.state.type = btn.dataset.type;
        this.state.page = 1;
        this.fetchTransactions();
      });
    });

    this.fetchTransactions();
  },

  updateWalletHero(w) {
    if (!w) return;
    this.walletInfo = w;
    const balEl = document.getElementById('wallet-balance-val');
    const subEl = document.getElementById('wallet-hero-sub');
    if (balEl) balEl.textContent = this.formatMoney(w.SoDuVi);
    if (subEl) {
      subEl.innerHTML = `
        <span>Tổng cộng: <strong>${this.formatMoney(w.TongGiaTriGiaoDichCong)}</strong></span>
        <span>Tổng trừ: <strong>${this.formatMoney(w.TongGiaTriGiaoDichTru)}</strong></span>
        <span>Cập nhật: <strong>${Utils.escapeHTML(w.NgayGioCapNhatCuoi || '—')}</strong></span>
      `;
    }
  },

  createTxItemElement(tx) {
    const isAdd = tx.LoaiGiaoDich === 'Cộng số dư';
    const cls = isAdd ? 'add' : 'sub';
    const sign = isAdd ? '+' : '−';

    const el = document.createElement('div');
    el.className = 'tx-item';
    el.dataset.txId = tx.MaGiaoDich || '';

    const metaParts = [];
    if (tx.MaGiaoDich) metaParts.push(`<span>Mã GD: <strong>${Utils.escapeHTML(tx.MaGiaoDich)}</strong></span>`);
    if (tx.HinhThucThanhToan) metaParts.push(`<span>Hình thức: <strong>${Utils.escapeHTML(tx.HinhThucThanhToan)}</strong></span>`);
    if (tx.MaTaiKhoanThanhToan) {
      const accDisplay = tx.TaiKhoanThanhToanLabel || tx.MaTaiKhoanThanhToan;
      metaParts.push(`<span>TK nhận: <strong>${Utils.escapeHTML(accDisplay)}</strong></span>`);
    }
    if (tx.NguoiThucHien) metaParts.push(`<span>Người thực hiện: <strong>${Utils.escapeHTML(tx.NguoiThucHien)}</strong></span>`);
    if (tx.MaNhanDienGiaoDich) metaParts.push(`<span>Nguồn: ${Utils.escapeHTML(tx.MaNhanDienGiaoDich)}</span>`);

    el.innerHTML = `
      <div class="tx-left">
        <div class="tx-icon ${cls}">${sign}</div>
        <div class="tx-main-info">
          <div class="tx-title-row">
            <span class="tx-type-badge ${cls}">${Utils.escapeHTML(tx.LoaiGiaoDich)}</span>
            <span class="tx-content-text">${Utils.escapeHTML(tx.NoiDungGiaoDich || 'Không có nội dung')}</span>
          </div>
          <div class="tx-meta-details">${metaParts.join('')}</div>
        </div>
      </div>
      <div class="tx-right">
        <div class="tx-amount ${cls}">${sign}${this.formatMoney(tx.SoTienGiaoDich)}</div>
        <div class="tx-time">${Utils.escapeHTML(tx.NgayGioGiaoDich || '—')}</div>
      </div>
    `;
    return el;
  },

  async fetchTransactions() {
    const listEl = document.getElementById('wallet-tx-list');
    if (!listEl) return;

    listEl.innerHTML = Students.renderInlineLoaderHtml('Đang tải lịch sử giao dịch ví...');

    try {
      const res = await API.post('listWalletTransactions', {
        maHocVien: this.state.maHocVien,
        page: this.state.page,
        pageSize: this.state.pageSize,
        search: this.state.search,
        type: this.state.type
      });

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải lịch sử giao dịch.', 'error');
        listEl.innerHTML = `<div style="text-align:center;padding:30px;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải dữ liệu.')}</div>`;
        return;
      }

      const { student, wallet, paymentAccounts, items, pagination } = res.data;
      this.studentInfo = student;
      if (Array.isArray(paymentAccounts)) {
        this.paymentAccounts = this.normalizePaymentAccountsList(paymentAccounts);
        this.paymentAccountsLoaded = true;
      }
      this.updateWalletHero(wallet);

      const badgeEl = document.getElementById('wallet-student-badge');
      if (badgeEl && student) {
        badgeEl.innerHTML = `Học viên: <strong>${Utils.escapeHTML(student.TenHocVien)}</strong> <span class="code-badge">${Utils.escapeHTML(student.MaHocVien)}</span>`;
      }

      this.state.page = pagination.page;
      this.state.total = pagination.total;
      this.state.totalPages = pagination.totalPages;

      if (!items.length) {
        listEl.innerHTML = `<div style="text-align:center;padding:38px;color:#64748b;">Chưa có giao dịch ví nào phù hợp.</div>`;
      } else {
        listEl.innerHTML = '';
        items.forEach(tx => listEl.appendChild(this.createTxItemElement(tx)));
      }

      this.renderPagination();
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
    }
  },

  renderPagination() {
    const bar = document.getElementById('wallet-pagination');
    if (!bar) return;
    const { page, totalPages, total, pageSize } = this.state;
    const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const to = Math.min(total, page * pageSize);

    bar.innerHTML = `
      <div>Hiển thị <strong>${from}–${to}</strong> trên tổng <strong>${total}</strong> giao dịch</div>
      <div class="pagination-controls">
        <button type="button" class="btn btn-outline btn-sm" id="wl-pg-prev" ${page <= 1 ? 'disabled' : ''}>← Trước</button>
        <span>Trang <strong>${page}</strong> / ${totalPages}</span>
        <button type="button" class="btn btn-outline btn-sm" id="wl-pg-next" ${page >= totalPages ? 'disabled' : ''}>Sau →</button>
      </div>
    `;

    document.getElementById('wl-pg-prev').addEventListener('click', () => {
      if (this.state.page > 1) { this.state.page--; this.fetchTransactions(); }
    });
    document.getElementById('wl-pg-next').addEventListener('click', () => {
      if (this.state.page < this.state.totalPages) { this.state.page++; this.fetchTransactions(); }
    });
  },

  /* =========================================================
     2. POPUP CỘNG SỐ DƯ VÍ / TRỪ SỐ DƯ VÍ (DÙNG CHUNG MỌI TRANG)
     options: { maHocVien, tenHocVien, currentBalance, onSuccess }
  ========================================================= */
  openTransactionModal(loaiGiaoDich, options = {}) {
    const isAdd = loaiGiaoDich === 'Cộng số dư';
    const targetMaHV = String(options.maHocVien || this.state.maHocVien || '').trim();
    const targetTenHV = String(
      options.tenHocVien || (this.studentInfo && this.studentInfo.MaHocVien === targetMaHV ? this.studentInfo.TenHocVien : '') || ''
    ).trim();
    const hasBalanceProp = options.currentBalance !== undefined && options.currentBalance !== null;
    const targetBalance = hasBalanceProp
      ? options.currentBalance
      : (this.walletInfo && this.state.maHocVien === targetMaHV ? this.walletInfo.SoDuVi : null);

    if (!targetMaHV) {
      Utils.showToast('Không xác định được mã học viên để thực hiện giao dịch.', 'error');
      return;
    }

    let selectedMethod = 'Tiền mặt';
    let selectedAccountId = '';
    let isLoadingAccounts = false;

    let modal = document.getElementById('cas-wallet-tx-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-wallet-tx-modal';
      modal.className = 'modal-overlay hidden';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <h3 style="color:${isAdd ? '#15803d' : '#dc2626'};">
            ${isAdd ? '+ Cộng số dư ví' : '− Trừ số dư ví'}
          </h3>
          <button type="button" class="icon-btn" id="btn-close-wl-modal">✕</button>
        </div>
        <form id="wallet-tx-form" class="modal-body">
          <div class="wl-student-banner">
            <div>
              <div style="font-size:11.5px;color:#64748b;font-weight:600;">HỌC VIÊN</div>
              <div style="font-weight:700;color:#0f172a;font-size:14px;">
                ${Utils.escapeHTML(targetTenHV || targetMaHV)}
                <span class="code-badge" style="margin-left:5px;font-size:11px;">${Utils.escapeHTML(targetMaHV)}</span>
              </div>
            </div>
            ${targetBalance !== null ? `
              <div style="text-align:right;">
                <div style="font-size:11.5px;color:#64748b;font-weight:600;">SỐ DƯ HIỆN TẠI</div>
                <div style="font-weight:800;color:#0052cc;font-size:14.5px;">${Utils.escapeHTML(this.formatMoney(targetBalance))}</div>
              </div>
            ` : ''}
          </div>

          <div class="form-group">
            <label for="wl-amount">Số tiền giao dịch (VNĐ) <span class="req">*</span></label>
            <input type="text" id="wl-amount" class="wallet-amount-input ${isAdd ? 'add' : 'sub'}"
              inputmode="numeric" placeholder="0" required>
          </div>

          <div class="form-group">
            <label for="wl-content">Nội dung giao dịch <span class="req">*</span></label>
            <input type="text" id="wl-content" placeholder="${isAdd ? 'VD: Học viên nạp tiền học phí tháng...' : 'VD: Trừ tiền buổi tập, mua bóng...'}" required>
          </div>

          <div class="form-group">
            <label>Hình thức thanh toán <span class="req">*</span></label>
            <div class="pay-method-group" id="wl-method-group">
              <button type="button" class="pay-method-btn selected" data-method="Tiền mặt">Tiền mặt</button>
              <button type="button" class="pay-method-btn" data-method="Chuyển khoản">Chuyển khoản</button>
            </div>
          </div>

          ${isAdd ? `
            <div class="form-group hidden" id="wl-bank-wrap">
              <label>Tài khoản nhận thanh toán (Đang sử dụng) <span class="req">*</span></label>
              <div id="wl-bank-list" class="wl-bank-list"></div>
            </div>
          ` : ''}

          <div class="modal-actions">
            <button type="button" class="btn btn-outline" id="btn-cancel-wl-modal">Huỷ bỏ</button>
            <button type="submit" class="btn ${isAdd ? 'btn-wallet-add' : 'btn-wallet-sub'}" id="btn-save-wl-tx">
              ${isAdd ? 'Xác nhận cộng tiền' : 'Xác nhận trừ tiền'}
            </button>
          </div>
        </form>
      </div>
    `;

    const closeModal = () => modal.classList.add('hidden');
    document.getElementById('btn-close-wl-modal').onclick = closeModal;
    document.getElementById('btn-cancel-wl-modal').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    const amountInput = document.getElementById('wl-amount');
    amountInput.addEventListener('input', () => {
      amountInput.value = Courts.formatMoneyInput(amountInput.value);
    });

    const bankWrap = document.getElementById('wl-bank-wrap');
    const bankListEl = document.getElementById('wl-bank-list');

    const renderBankAccounts = () => {
      if (!isAdd || !bankListEl) return;

      if (isLoadingAccounts && !this.paymentAccounts.length) {
        bankListEl.innerHTML = `<div class="wl-bank-empty">Đang tải danh sách tài khoản thanh toán...</div>`;
        return;
      }

      if (!this.paymentAccounts.length) {
        bankListEl.innerHTML = `
          <div class="wl-bank-empty error">
            Chưa có tài khoản thanh toán nào đang ở trạng thái <strong>Đang sử dụng</strong>.<br>
            Vui lòng thêm hoặc kích hoạt tài khoản tại mục <strong>Cài đặt → Tài khoản thanh toán</strong>.
          </div>
        `;
        return;
      }

      if (selectedAccountId && !this.paymentAccounts.some(a => a.MaTaiKhoanThanhToan === selectedAccountId)) {
        selectedAccountId = '';
      }

      bankListEl.innerHTML = this.paymentAccounts.map(acc => {
        const isSel = selectedAccountId === acc.MaTaiKhoanThanhToan;
        return `
          <button type="button" class="wl-bank-option ${isSel ? 'selected' : ''}" data-acc-id="${Utils.escapeHTML(acc.MaTaiKhoanThanhToan)}">
            <span class="wl-bank-radio">${isSel ? '●' : ''}</span>
            <div class="wl-bank-info">
              <div class="wl-bank-title">
                <strong>${Utils.escapeHTML(acc.TenNganHang || acc.Label)}</strong>
                <span class="code-badge" style="font-size:10.5px;padding:2px 6px;">${Utils.escapeHTML(acc.MaTaiKhoanThanhToan)}</span>
              </div>
              <div class="wl-bank-sub">
                ${acc.SoTaiKhoan ? `STK: <strong>${Utils.escapeHTML(acc.SoTaiKhoan)}</strong>` : ''}
                ${acc.SoTaiKhoan && acc.ChuTaiKhoan ? ' • ' : ''}
                ${acc.ChuTaiKhoan ? Utils.escapeHTML(acc.ChuTaiKhoan) : ''}
              </div>
            </div>
          </button>
        `;
      }).join('');

      bankListEl.querySelectorAll('.wl-bank-option').forEach(btn => {
        btn.addEventListener('click', () => {
          selectedAccountId = btn.dataset.accId;
          bankListEl.classList.remove('invalid');
          renderBankAccounts();
        });
      });
    };

    const ensureAccountsForPopup = async (forceRefresh = false) => {
      if (!isAdd) return;
      isLoadingAccounts = true;
      renderBankAccounts();
      await this.loadActivePaymentAccounts(forceRefresh);
      isLoadingAccounts = false;
      renderBankAccounts();
    };

    // Tự nạp sẵn tài khoản thanh toán đang sử dụng (nếu mở từ trang Danh sách / Chi tiết học viên)
    if (isAdd) {
      ensureAccountsForPopup(true);
    }

    modal.querySelectorAll('#wl-method-group .pay-method-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        modal.querySelectorAll('#wl-method-group .pay-method-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedMethod = btn.dataset.method;
        if (bankWrap) {
          const isTransfer = selectedMethod === 'Chuyển khoản';
          bankWrap.classList.toggle('hidden', !isTransfer);
          if (isTransfer) {
            renderBankAccounts();
            if (!this.paymentAccounts.length && !isLoadingAccounts) {
              ensureAccountsForPopup(true);
            }
          }
        }
      });
    });

    document.getElementById('wallet-tx-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const amount = Courts.parseMoneyNumber(amountInput.value);
      const noiDung = document.getElementById('wl-content').value.trim();
      const maTKTT = (isAdd && selectedMethod === 'Chuyển khoản') ? selectedAccountId : '';

      if (!amount || amount <= 0) {
        Utils.showToast('Số tiền giao dịch phải lớn hơn 0.', 'error');
        amountInput.focus();
        return;
      }
      if (!noiDung) {
        Utils.showToast('Vui lòng nhập nội dung giao dịch.', 'error');
        document.getElementById('wl-content').focus();
        return;
      }
      if (isAdd && selectedMethod === 'Chuyển khoản' && !maTKTT) {
        if (bankListEl) bankListEl.classList.add('invalid');
        Utils.showToast('Vui lòng chọn 1 tài khoản nhận thanh toán.', 'error');
        return;
      }

      const btn = document.getElementById('btn-save-wl-tx');
      btn.disabled = true;
      btn.textContent = 'Đang xử lý...';

      try {
        const res = await SyncUI.run(isAdd ? 'Đang cộng số dư ví...' : 'Đang trừ số dư ví...', () =>
          API.post('createWalletTransaction', {
            transaction: {
              MaHocVien: targetMaHV,
              LoaiGiaoDich: loaiGiaoDich,
              SoTienGiaoDich: amount,
              NoiDungGiaoDich: noiDung,
              HinhThucThanhToan: selectedMethod,
              MaTaiKhoanThanhToan: maTKTT
            }
          }, { showProgress: false })
        );
        if (!res) return;

        if (res.success) {
          Utils.showToast(res.message, 'success');
          closeModal();

          // Callback cập nhật tại chỗ cho trang gọi (Danh sách học viên / Chi tiết học viên)
          if (typeof options.onSuccess === 'function') {
            options.onSuccess(res.data);
          }

          // Nếu đang đứng ở đúng trang Ví của học viên này -> cập nhật Hero & chèn giao dịch mới lên đầu
          const heroBox = document.getElementById('wallet-hero-box');
          if (heroBox && this.state.maHocVien === targetMaHV) {
            this.updateWalletHero(res.data.wallet);
            SyncUI.flashUpdated(heroBox);

            const listEl = document.getElementById('wallet-tx-list');
            if (listEl) {
              const emptyDiv = listEl.querySelector(':scope > div:not(.tx-item)');
              if (emptyDiv) emptyDiv.remove();
              const newTxEl = this.createTxItemElement(res.data.transaction);
              listEl.prepend(newTxEl);
              this.state.total++;
              this.renderPagination();
              SyncUI.flashAdded(newTxEl);
            }
          }
        } else {
          Utils.showToast(res.message || 'Giao dịch thất bại.', 'error');
        }
      } catch (err) {
        Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = isAdd ? 'Xác nhận cộng tiền' : 'Xác nhận trừ tiền';
      }
    });

    modal.classList.remove('hidden');
    setTimeout(() => amountInput.focus(), 60);
  }
};