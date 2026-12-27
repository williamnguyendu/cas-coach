/**
 * payment-accounts.js - Cài đặt Tài khoản thanh toán (Sheet: TaiKhoanThanhToan)
 * - Ô chọn Tên ngân hàng dạng Search & Suggestion hiện đại (đọc từ assets/data/DS_NganHang.txt)
 * - Số tài khoản giữ nguyên chuỗi text (không mất số 0 ở đầu)
 * - Trạng thái dạng nút gạt Bật/Tắt (Đang sử dụng / Ngừng sử dụng) trên cả bảng & modal
 * - Tìm kiếm, lọc trạng thái, phân trang 30 dòng/trang, cập nhật DOM tại chỗ kèm SyncUI
 */
const PaymentAccounts = {
  state: {
    page: 1,
    pageSize: 30,
    search: '',
    status: '',
    total: 0,
    totalPages: 1
  },
  bankList: null,
  searchTimer: null,

  ensureComboboxStyles() {
    if (document.getElementById('pa-bank-combo-styles')) return;
    const style = document.createElement('style');
    style.id = 'pa-bank-combo-styles';
    style.textContent = `
      .pa-combo {
        position: relative;
      }
      .pa-combo-box {
        position: relative;
        display: flex;
        align-items: center;
        background: #ffffff;
        border: 1.5px solid #cbd5e1;
        border-radius: 11px;
        transition: border-color 0.16s ease, box-shadow 0.16s ease;
      }
      .pa-combo-box:hover {
        border-color: #93c5fd;
      }
      .pa-combo.is-open .pa-combo-box,
      .pa-combo-box:focus-within {
        border-color: var(--primary, #2563eb);
        box-shadow: 0 0 0 3.5px rgba(37, 99, 235, 0.14);
      }
      .pa-combo-box.is-invalid {
        border-color: #ef4444;
        box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.14);
      }
      .pa-combo-icon {
        position: absolute;
        left: 12px;
        width: 17px;
        height: 17px;
        color: #64748b;
        pointer-events: none;
        flex-shrink: 0;
      }
      .pa-combo-input {
        width: 100%;
        border: none !important;
        background: transparent !important;
        box-shadow: none !important;
        padding: 10px 64px 10px 38px !important;
        font-size: 13.5px;
        font-weight: 500;
        color: var(--text, #0f172a);
        outline: none;
      }
      .pa-combo-actions {
        position: absolute;
        right: 8px;
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .pa-combo-clear {
        width: 22px;
        height: 22px;
        border: none;
        border-radius: 50%;
        background: #e2e8f0;
        color: #475569;
        font-size: 11px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: background 0.14s ease, color 0.14s ease;
      }
      .pa-combo-clear:hover {
        background: #cbd5e1;
        color: #0f172a;
      }
      .pa-combo-toggle {
        width: 26px;
        height: 26px;
        border: none;
        border-radius: 7px;
        background: transparent;
        color: #64748b;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: background 0.14s ease, transform 0.18s ease, color 0.14s ease;
      }
      .pa-combo-toggle:hover {
        background: #f1f5f9;
        color: var(--primary, #2563eb);
      }
      .pa-combo.is-open .pa-combo-toggle svg {
        transform: rotate(180deg);
      }
      .pa-combo-dropdown {
        position: absolute;
        top: calc(100% + 6px);
        left: 0;
        right: 0;
        background: #ffffff;
        border: 1.5px solid #bfdbfe;
        border-radius: 13px;
        box-shadow: 0 16px 36px rgba(15, 23, 42, 0.16);
        z-index: 120;
        overflow: hidden;
        animation: paComboDrop 0.14s ease-out;
      }
      @keyframes paComboDrop {
        from { opacity: 0; transform: translateY(-4px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .pa-combo-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 7px 12px;
        background: #f8fbff;
        border-bottom: 1px solid #e2e8f0;
        font-size: 11.5px;
        color: #64748b;
      }
      .pa-combo-list {
        max-height: 242px;
        overflow-y: auto;
        padding: 5px;
      }
      .pa-combo-item {
        width: 100%;
        border: none;
        background: transparent;
        padding: 9px 11px;
        border-radius: 9px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        text-align: left;
        cursor: pointer;
        font-family: inherit;
        transition: background 0.12s ease;
      }
      .pa-combo-item:hover,
      .pa-combo-item.is-active {
        background: #eff6ff;
      }
      .pa-combo-item.is-selected {
        background: #dbeafe;
      }
      .pa-combo-item-main {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        flex: 1;
      }
      .pa-combo-bank-icon {
        width: 32px;
        height: 32px;
        border-radius: 9px;
        background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%);
        color: #1d4ed8;
        font-size: 11px;
        font-weight: 800;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        letter-spacing: 0.2px;
      }
      .pa-combo-item.is-selected .pa-combo-bank-icon {
        background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
        color: #ffffff;
      }
      .pa-combo-text {
        min-width: 0;
        flex: 1;
      }
      .pa-combo-short {
        font-size: 13.5px;
        font-weight: 700;
        color: #0f172a;
        line-height: 1.3;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .pa-combo-full {
        font-size: 11.5px;
        color: #64748b;
        margin-top: 1px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .pa-combo-check {
        color: #2563eb;
        flex-shrink: 0;
      }
      .pa-combo-mark {
        background: #fef08a;
        color: #0f172a;
        border-radius: 3px;
        padding: 0 1px;
      }
      .pa-combo-empty {
        padding: 20px 14px;
        text-align: center;
        font-size: 12.5px;
        color: #64748b;
      }
    `;
    document.head.appendChild(style);
  },

  normalizeVN(str) {
    if (typeof Students !== 'undefined' && typeof Students.normalizeVN === 'function') {
      return Students.normalizeVN(str);
    }
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .trim();
  },

  parseBankEntry(raw) {
    const value = String(raw || '').trim();
    const sepIdx = value.indexOf(' - ');
    const shortName = sepIdx !== -1 ? value.slice(0, sepIdx).trim() : value;
    const fullName = sepIdx !== -1 ? value.slice(sepIdx + 3).trim() : '';
    const words = shortName.replace(/[^A-Za-z0-9\s]/g, '').trim().split(/\s+/).filter(Boolean);
    const abbr = words.length >= 2
      ? (words[0][0] + words[1][0]).toUpperCase()
      : shortName.replace(/[^A-Za-z0-9]/g, '').substring(0, 3).toUpperCase() || 'NH';
    return {
      value,
      shortName,
      fullName,
      abbr,
      searchKey: this.normalizeVN(value)
    };
  },

  highlightMatch(text, query) {
    const raw = String(text || '');
    const q = this.normalizeVN(query);
    if (!q || !raw) return Utils.escapeHTML(raw);

    const chars = Array.from(raw);
    let normStr = '';
    const charMap = [];
    chars.forEach((ch, idx) => {
      const n = ch
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');
      for (let i = 0; i < n.length; i++) {
        normStr += n[i];
        charMap.push(idx);
      }
    });

    const matchPos = normStr.indexOf(q);
    if (matchPos === -1) return Utils.escapeHTML(raw);

    const startCharIdx = charMap[matchPos];
    const endCharIdx = charMap[matchPos + q.length - 1] + 1;
    const before = chars.slice(0, startCharIdx).join('');
    const matched = chars.slice(startCharIdx, endCharIdx).join('');
    const after = chars.slice(endCharIdx).join('');

    return `${Utils.escapeHTML(before)}<mark class="pa-combo-mark">${Utils.escapeHTML(matched)}</mark>${Utils.escapeHTML(after)}`;
  },

  async loadBankList() {
    if (Array.isArray(this.bankList) && this.bankList.length) {
      return this.bankList;
    }
    try {
      const resp = await fetch('assets/data/DS_NganHang.txt', { cache: 'no-cache' });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const raw = await resp.text();
      const lines = raw
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(line => line && !line.startsWith('#'));
      this.bankList = lines;
      return this.bankList;
    } catch (err) {
      Utils.showToast('Không thể tải danh sách ngân hàng (assets/data/DS_NganHang.txt).', 'error');
      return [];
    }
  },

  /* =========================================================
     1. RENDER TRANG DANH SÁCH TÀI KHOẢN THANH TOÁN
  ========================================================= */
  renderPage() {
    this.ensureComboboxStyles();
    const st = this.state;
    Layout.setHash('settings-payment-accounts');
    document.getElementById('page-title').textContent = 'Cài đặt - Tài khoản thanh toán';

    const container = document.getElementById('main-content');
    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-toolbar">
          <div class="toolbar-filters">
            <div class="search-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="pa-search" class="search-input"
                placeholder="Tìm mã TK, ngân hàng, số tài khoản, chủ TK..." value="${Utils.escapeHTML(st.search)}">
            </div>

            <div class="status-segment" id="pa-status-segment" role="group" aria-label="Lọc trạng thái">
              <button type="button" class="seg-btn ${st.status === '' ? 'active' : ''}" data-status="">
                <span class="seg-dot all"></span><span>Tất cả</span>
              </button>
              <button type="button" class="seg-btn ${st.status === 'Đang sử dụng' ? 'active' : ''}" data-status="Đang sử dụng">
                <span class="seg-dot on"></span><span>Đang sử dụng</span>
              </button>
              <button type="button" class="seg-btn ${st.status === 'Ngừng sử dụng' ? 'active' : ''}" data-status="Ngừng sử dụng">
                <span class="seg-dot off"></span><span>Ngừng sử dụng</span>
              </button>
            </div>
          </div>
          <button type="button" id="btn-add-pa" class="btn btn-primary">+ Thêm tài khoản</button>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Mã TK thanh toán</th>
                <th>Tên ngân hàng</th>
                <th>Số tài khoản</th>
                <th>Chủ tài khoản</th>
                <th>Trạng thái</th>
                <th style="width:140px;">Thao tác</th>
              </tr>
            </thead>
            <tbody id="pa-tbody">
              <tr class="loading-row">
                <td colspan="6">${Students.renderInlineLoaderHtml('Đang tải danh sách tài khoản thanh toán...')}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="pagination-bar" id="pa-pagination"></div>
      </div>
    `;

    document.getElementById('btn-add-pa').addEventListener('click', () => {
      this.openAccountModal(null);
    });

    document.getElementById('pa-search').addEventListener('input', (e) => {
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(() => {
        st.search = e.target.value.trim();
        st.page = 1;
        this.fetchList();
      }, 350);
    });

    document.querySelectorAll('#pa-status-segment .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#pa-status-segment .seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        st.status = btn.dataset.status;
        st.page = 1;
        this.fetchList();
      });
    });

    this.loadBankList();
    this.fetchList();
  },

  createRowElement(item) {
    const idVal = item.MaTaiKhoanThanhToan;
    const isActive = item.TrangThai !== 'Ngừng sử dụng';

    const tr = document.createElement('tr');
    tr.dataset.id = idVal;
    tr._paData = { ...item };
    tr.style.cursor = 'default';

    tr.innerHTML = `
      <td><span class="code-badge">${Utils.escapeHTML(idVal)}</span></td>
      <td><strong>${Utils.escapeHTML(item.TenNganHang)}</strong></td>
      <td><span class="code-badge" style="letter-spacing:0.4px;font-variant-numeric:tabular-nums;">${Utils.escapeHTML(item.SoTaiKhoan)}</span></td>
      <td><strong>${Utils.escapeHTML(item.ChuTaiKhoan)}</strong></td>
      <td>
        <div class="switch-row" style="gap:8px;">
          <label class="switch" title="Bật / Tắt trạng thái sử dụng">
            <input type="checkbox" class="pa-inline-toggle" ${isActive ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
          <span class="status-pill ${isActive ? 'active' : 'inactive'} pa-inline-pill">${Utils.escapeHTML(item.TrangThai)}</span>
        </div>
      </td>
      <td>
        <div class="row-actions">
          <button type="button" class="btn btn-outline btn-sm btn-edit-pa">Sửa</button>
          <button type="button" class="btn btn-danger-soft btn-sm btn-del-pa">Xoá</button>
        </div>
      </td>
    `;

    const toggleEl = tr.querySelector('.pa-inline-toggle');
    toggleEl.addEventListener('change', async () => {
      if (SyncUI.isSyncing) {
        toggleEl.checked = !toggleEl.checked;
        return;
      }
      const nextStatus = toggleEl.checked ? 'Đang sử dụng' : 'Ngừng sử dụng';
      toggleEl.disabled = true;

      try {
        const res = await SyncUI.run('Đang cập nhật trạng thái tài khoản...', () =>
          API.post('savePaymentAccount', {
            account: {
              ...tr._paData,
              TrangThai: nextStatus
            }
          }, { showProgress: false })
        );

        if (res && res.success && res.data && res.data.item) {
          Utils.showToast('Đã chuyển sang "' + nextStatus + '".', 'success');
          const saved = res.data.item;
          tr._paData = { ...saved };

          if (this.state.status && this.state.status !== saved.TrangThai) {
            SyncUI.animateDelete(tr, () => {
              this.state.total = Math.max(0, this.state.total - 1);
              this.renderPagination();
              const tbody = document.getElementById('pa-tbody');
              if (tbody && !tbody.querySelector('tr[data-id]')) {
                tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:36px;color:#64748b;">Chưa có tài khoản thanh toán nào phù hợp.</td></tr>`;
              }
            });
          } else {
            const pill = tr.querySelector('.pa-inline-pill');
            if (pill) {
              pill.textContent = saved.TrangThai;
              pill.className = `status-pill ${saved.TrangThai === 'Đang sử dụng' ? 'active' : 'inactive'} pa-inline-pill`;
            }
            SyncUI.flashUpdated(tr);
          }
        } else {
          toggleEl.checked = !toggleEl.checked;
          if (res) Utils.showToast(res.message || 'Cập nhật trạng thái thất bại.', 'error');
        }
      } catch (err) {
        toggleEl.checked = !toggleEl.checked;
        Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
      } finally {
        toggleEl.disabled = false;
      }
    });

    tr.querySelector('.btn-edit-pa').addEventListener('click', () => {
      if (SyncUI.isSyncing) return;
      this.openAccountModal(tr._paData);
    });

    tr.querySelector('.btn-del-pa').addEventListener('click', () => {
      if (SyncUI.isSyncing) return;
      this.confirmDeleteAccount(tr._paData);
    });

    return tr;
  },

  async fetchList() {
    const st = this.state;
    const tbody = document.getElementById('pa-tbody');
    if (!tbody) return;

    tbody.innerHTML = `
      <tr class="loading-row">
        <td colspan="6">${Students.renderInlineLoaderHtml('Đang tải danh sách tài khoản thanh toán...')}</td>
      </tr>
    `;

    try {
      const res = await API.post('listPaymentAccounts', {
        page: st.page,
        pageSize: st.pageSize,
        search: st.search,
        status: st.status
      });

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải danh sách tài khoản thanh toán.', 'error');
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:30px;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải dữ liệu.')}</td></tr>`;
        return;
      }

      const { items, pagination } = res.data;
      st.page = pagination.page;
      st.total = pagination.total;
      st.totalPages = pagination.totalPages;

      if (!items.length) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:36px;color:#64748b;">Chưa có tài khoản thanh toán nào phù hợp.</td></tr>`;
      } else {
        tbody.innerHTML = '';
        items.forEach(item => tbody.appendChild(this.createRowElement(item)));
      }

      this.renderPagination();
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
    }
  },

  renderPagination() {
    const st = this.state;
    const bar = document.getElementById('pa-pagination');
    if (!bar) return;

    const from = st.total === 0 ? 0 : (st.page - 1) * st.pageSize + 1;
    const to = Math.min(st.total, st.page * st.pageSize);

    bar.innerHTML = `
      <div>Hiển thị <strong>${from}–${to}</strong> trên tổng <strong>${st.total}</strong> tài khoản thanh toán</div>
      <div class="pagination-controls">
        <button type="button" class="btn btn-outline btn-sm" id="pa-pg-prev" ${st.page <= 1 ? 'disabled' : ''}>← Trước</button>
        <span>Trang <strong>${st.page}</strong> / ${st.totalPages}</span>
        <button type="button" class="btn btn-outline btn-sm" id="pa-pg-next" ${st.page >= st.totalPages ? 'disabled' : ''}>Sau →</button>
      </div>
    `;

    document.getElementById('pa-pg-prev').addEventListener('click', () => {
      if (st.page > 1) { st.page--; this.fetchList(); }
    });
    document.getElementById('pa-pg-next').addEventListener('click', () => {
      if (st.page < st.totalPages) { st.page++; this.fetchList(); }
    });
  },

  /* =========================================================
     2. MODAL THÊM MỚI / CHỈNH SỬA TÀI KHOẢN THANH TOÁN
        (Ô Tên ngân hàng có Search & Suggestion hiện đại)
  ========================================================= */
  async openAccountModal(accObj) {
    this.ensureComboboxStyles();
    const banks = await this.loadBankList();
    const isEdit = Boolean(accObj && accObj.MaTaiKhoanThanhToan);
    const isActive = !isEdit || accObj.TrangThai !== 'Ngừng sử dụng';
    const currentBank = (accObj && accObj.TenNganHang) || '';

    const rawOptions = [...banks];
    if (currentBank && !rawOptions.includes(currentBank)) {
      rawOptions.unshift(currentBank);
    }
    const bankEntries = rawOptions.map(b => this.parseBankEntry(b));

    let modal = document.getElementById('cas-pa-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-pa-modal';
      modal.className = 'modal-overlay hidden';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <h3>${isEdit ? 'Chỉnh sửa' : 'Thêm mới'} tài khoản thanh toán</h3>
          <button type="button" class="icon-btn" id="btn-close-pa-modal">✕</button>
        </div>
        <form id="pa-form" class="modal-body" novalidate>
          ${isEdit ? `<div style="margin-bottom:12px;">Mã tài khoản: <span class="code-badge">${Utils.escapeHTML(accObj.MaTaiKhoanThanhToan)}</span></div>` : ''}

          <div class="form-group">
            <label for="pa-bank-input">Tên ngân hàng <span class="req">*</span></label>
            <div class="pa-combo" id="pa-bank-combo">
              <div class="pa-combo-box" id="pa-bank-box">
                <svg class="pa-combo-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input type="text" id="pa-bank-input" class="pa-combo-input" autocomplete="off"
                  role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="pa-bank-list"
                  placeholder="Gõ tên ngân hàng để tìm (VD: Vietcombank, MB, ACB...)"
                  value="${Utils.escapeHTML(currentBank)}">
                <div class="pa-combo-actions">
                  <button type="button" id="pa-bank-clear" class="pa-combo-clear ${currentBank ? '' : 'hidden'}" title="Xoá lựa chọn" aria-label="Xoá lựa chọn">✕</button>
                  <button type="button" id="pa-bank-toggle" class="pa-combo-toggle" title="Mở danh sách ngân hàng" aria-label="Mở danh sách ngân hàng">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"/></svg>
                  </button>
                </div>
              </div>
              <div id="pa-bank-dropdown" class="pa-combo-dropdown hidden">
                <div class="pa-combo-head">
                  <span id="pa-bank-count">Danh sách ngân hàng</span>
                  <span>↑↓ chọn • Enter xác nhận</span>
                </div>
                <div id="pa-bank-list" class="pa-combo-list" role="listbox"></div>
              </div>
            </div>
          </div>

          <div class="form-group">
            <label for="pa-sotaikhoan">Số tài khoản <span class="req">*</span></label>
            <input type="text" id="pa-sotaikhoan" autocomplete="off"
              placeholder="VD: 001234567890 (giữ nguyên số 0 ở đầu)"
              value="${Utils.escapeHTML((accObj && accObj.SoTaiKhoan) || '')}" required>
          </div>

          <div class="form-group">
            <label for="pa-chutaikhoan">Tên chủ tài khoản <span class="req">*</span></label>
            <input type="text" id="pa-chutaikhoan"
              placeholder="VD: NGUYEN VAN A"
              value="${Utils.escapeHTML((accObj && accObj.ChuTaiKhoan) || '')}" required>
          </div>

          <div class="form-group">
            <label>Trạng thái sử dụng</label>
            <div class="switch-row">
              <label class="switch">
                <input type="checkbox" id="pa-status-toggle" ${isActive ? 'checked' : ''}>
                <span class="slider"></span>
              </label>
              <strong id="pa-status-label">${isActive ? 'Đang sử dụng' : 'Ngừng sử dụng'}</strong>
            </div>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-outline" id="btn-cancel-pa-modal">Huỷ bỏ</button>
            <button type="submit" class="btn btn-primary" id="btn-save-pa">${isEdit ? 'Lưu thay đổi' : 'Thêm mới'}</button>
          </div>
        </form>
      </div>
    `;

    const closeModal = () => modal.classList.add('hidden');
    document.getElementById('btn-close-pa-modal').onclick = closeModal;
    document.getElementById('btn-cancel-pa-modal').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    // Khởi tạo Combobox Search & Suggestion cho Tên ngân hàng
    const comboEl = document.getElementById('pa-bank-combo');
    const boxEl = document.getElementById('pa-bank-box');
    const bankInput = document.getElementById('pa-bank-input');
    const clearBtn = document.getElementById('pa-bank-clear');
    const toggleBtn = document.getElementById('pa-bank-toggle');
    const dropdownEl = document.getElementById('pa-bank-dropdown');
    const countEl = document.getElementById('pa-bank-count');
    const listEl = document.getElementById('pa-bank-list');

    let selectedBank = currentBank;
    let filteredEntries = [...bankEntries];
    let activeIdx = -1;

    const closeDropdown = () => {
      comboEl.classList.remove('is-open');
      dropdownEl.classList.add('hidden');
      bankInput.setAttribute('aria-expanded', 'false');
    };

    const updateActiveHighlight = () => {
      const itemNodes = listEl.querySelectorAll('.pa-combo-item');
      itemNodes.forEach((node, idx) => {
        const isAct = idx === activeIdx;
        node.classList.toggle('is-active', isAct);
        if (isAct) node.scrollIntoView({ block: 'nearest' });
      });
    };

    const selectBank = (entry) => {
      selectedBank = entry.value;
      bankInput.value = entry.value;
      boxEl.classList.remove('is-invalid');
      clearBtn.classList.remove('hidden');
      closeDropdown();
    };

    const renderSuggestions = (keyword = '') => {
      const q = this.normalizeVN(keyword);
      filteredEntries = q
        ? bankEntries.filter(b => b.searchKey.includes(q))
        : [...bankEntries];

      countEl.textContent = q
        ? `Tìm thấy ${filteredEntries.length} ngân hàng`
        : `Tất cả ngân hàng (${filteredEntries.length})`;

      if (!filteredEntries.length) {
        activeIdx = -1;
        listEl.innerHTML = `<div class="pa-combo-empty">Không tìm thấy ngân hàng phù hợp với "<strong>${Utils.escapeHTML(keyword)}</strong>"</div>`;
        return;
      }

      const selIdx = filteredEntries.findIndex(b => b.value === selectedBank);
      activeIdx = q ? 0 : (selIdx !== -1 ? selIdx : 0);

      listEl.innerHTML = filteredEntries.map((entry, idx) => {
        const isSel = entry.value === selectedBank;
        const isAct = idx === activeIdx;
        return `
          <button type="button" class="pa-combo-item ${isSel ? 'is-selected' : ''} ${isAct ? 'is-active' : ''}"
            data-idx="${idx}" role="option" aria-selected="${isSel ? 'true' : 'false'}">
            <div class="pa-combo-item-main">
              <span class="pa-combo-bank-icon">${Utils.escapeHTML(entry.abbr)}</span>
              <div class="pa-combo-text">
                <div class="pa-combo-short">${this.highlightMatch(entry.shortName, keyword)}</div>
                ${entry.fullName ? `<div class="pa-combo-full">${this.highlightMatch(entry.fullName, keyword)}</div>` : ''}
              </div>
            </div>
            ${isSel ? `<svg class="pa-combo-check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><polyline points="20 6 9 17 4 12"/></svg>` : ''}
          </button>
        `;
      }).join('');

      listEl.querySelectorAll('.pa-combo-item').forEach(btn => {
        btn.addEventListener('mousedown', (e) => {
          e.preventDefault();
          const idx = parseInt(btn.dataset.idx, 10);
          if (filteredEntries[idx]) selectBank(filteredEntries[idx]);
        });
      });

      if (selIdx !== -1 && !q) {
        const selNode = listEl.querySelector(`.pa-combo-item[data-idx="${selIdx}"]`);
        if (selNode) selNode.scrollIntoView({ block: 'nearest' });
      }
    };

    const openDropdown = (showAllIfSelected = true) => {
      const val = bankInput.value.trim();
      const kw = (showAllIfSelected && selectedBank && val === selectedBank) ? '' : val;
      renderSuggestions(kw);
      comboEl.classList.add('is-open');
      dropdownEl.classList.remove('hidden');
      bankInput.setAttribute('aria-expanded', 'true');
    };

    bankInput.addEventListener('focus', () => openDropdown(true));
    bankInput.addEventListener('click', () => {
      if (dropdownEl.classList.contains('hidden')) openDropdown(true);
    });

    bankInput.addEventListener('input', () => {
      const val = bankInput.value.trim();
      boxEl.classList.remove('is-invalid');
      clearBtn.classList.toggle('hidden', !val);

      const exact = bankEntries.find(b => b.value.toLowerCase() === val.toLowerCase());
      selectedBank = exact ? exact.value : '';

      renderSuggestions(val);
      comboEl.classList.add('is-open');
      dropdownEl.classList.remove('hidden');
      bankInput.setAttribute('aria-expanded', 'true');
    });

    bankInput.addEventListener('keydown', (e) => {
      const isOpen = !dropdownEl.classList.contains('hidden');
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!isOpen) {
          openDropdown(true);
          return;
        }
        if (filteredEntries.length) {
          activeIdx = (activeIdx + 1) % filteredEntries.length;
          updateActiveHighlight();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!isOpen) {
          openDropdown(true);
          return;
        }
        if (filteredEntries.length) {
          activeIdx = (activeIdx - 1 + filteredEntries.length) % filteredEntries.length;
          updateActiveHighlight();
        }
      } else if (e.key === 'Enter' && isOpen) {
        e.preventDefault();
        if (activeIdx >= 0 && filteredEntries[activeIdx]) {
          selectBank(filteredEntries[activeIdx]);
        }
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        closeDropdown();
      }
    });

    bankInput.addEventListener('blur', () => {
      setTimeout(() => {
        if (!comboEl.contains(document.activeElement)) {
          closeDropdown();
        }
      }, 120);
    });

    clearBtn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      selectedBank = '';
      bankInput.value = '';
      clearBtn.classList.add('hidden');
      boxEl.classList.remove('is-invalid');
      bankInput.focus();
      openDropdown(false);
    });

    toggleBtn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (dropdownEl.classList.contains('hidden')) {
        bankInput.focus();
        openDropdown(true);
      } else {
        closeDropdown();
      }
    });

    const toggle = document.getElementById('pa-status-toggle');
    toggle.addEventListener('change', () => {
      document.getElementById('pa-status-label').textContent = toggle.checked ? 'Đang sử dụng' : 'Ngừng sử dụng';
    });

    document.getElementById('pa-form').addEventListener('submit', async (e) => {
      e.preventDefault();

      const typedBank = bankInput.value.trim();
      if (!selectedBank && typedBank) {
        const exact = bankEntries.find(b =>
          b.value.toLowerCase() === typedBank.toLowerCase() ||
          b.shortName.toLowerCase() === typedBank.toLowerCase()
        );
        if (exact) {
          selectedBank = exact.value;
          bankInput.value = exact.value;
        }
      }

      const tenNganHang = selectedBank;
      const soTaiKhoan = document.getElementById('pa-sotaikhoan').value.trim();
      const chuTaiKhoan = document.getElementById('pa-chutaikhoan').value.trim();
      const trangThai = toggle.checked ? 'Đang sử dụng' : 'Ngừng sử dụng';

      if (!tenNganHang) {
        boxEl.classList.add('is-invalid');
        Utils.showToast('Vui lòng chọn Tên ngân hàng từ danh sách gợi ý.', 'error');
        bankInput.focus();
        openDropdown(false);
        return;
      }
      if (!soTaiKhoan) {
        Utils.showToast('Vui lòng nhập Số tài khoản.', 'error');
        document.getElementById('pa-sotaikhoan').focus();
        return;
      }
      if (!chuTaiKhoan) {
        Utils.showToast('Vui lòng nhập Tên chủ tài khoản.', 'error');
        document.getElementById('pa-chutaikhoan').focus();
        return;
      }

      const btn = document.getElementById('btn-save-pa');
      btn.disabled = true;
      btn.textContent = 'Đang lưu...';

      try {
        const res = await SyncUI.run(
          isEdit ? 'Đang cập nhật tài khoản thanh toán...' : 'Đang thêm tài khoản thanh toán...',
          () => API.post('savePaymentAccount', {
            account: {
              MaTaiKhoanThanhToan: isEdit ? accObj.MaTaiKhoanThanhToan : '',
              TenNganHang: tenNganHang,
              SoTaiKhoan: soTaiKhoan,
              ChuTaiKhoan: chuTaiKhoan,
              TrangThai: trangThai
            }
          }, { showProgress: false })
        );
        if (!res) return;

        if (res.success && res.data && res.data.item) {
          Utils.showToast(res.message, 'success');
          closeModal();

          const saved = res.data.item;
          const tbody = document.getElementById('pa-tbody');
          if (!tbody) return;

          if (isEdit) {
            const oldTr = tbody.querySelector(`tr[data-id="${saved.MaTaiKhoanThanhToan}"]`);
            if (this.state.status && this.state.status !== saved.TrangThai) {
              if (oldTr) {
                SyncUI.animateDelete(oldTr, () => {
                  this.state.total = Math.max(0, this.state.total - 1);
                  this.renderPagination();
                  if (!tbody.querySelector('tr[data-id]')) {
                    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:36px;color:#64748b;">Chưa có tài khoản thanh toán nào phù hợp.</td></tr>`;
                  }
                });
              }
            } else if (oldTr) {
              const newTr = this.createRowElement(saved);
              oldTr.replaceWith(newTr);
              SyncUI.flashUpdated(newTr);
            }
          } else {
            if (!this.state.status || this.state.status === saved.TrangThai) {
              const emptyRow = tbody.querySelector('tr:not([data-id])');
              if (emptyRow) emptyRow.remove();
              const newTr = this.createRowElement(saved);
              tbody.prepend(newTr);
              this.state.total++;
              this.renderPagination();
              SyncUI.flashAdded(newTr);
            }
          }
        } else {
          Utils.showToast(res.message || 'Lưu tài khoản thất bại.', 'error');
        }
      } catch (err) {
        Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = isEdit ? 'Lưu thay đổi' : 'Thêm mới';
      }
    });

    modal.classList.remove('hidden');
  },

  /* =========================================================
     3. XÁC NHẬN XOÁ & HIỆU ỨNG THỤT MẤT
  ========================================================= */
  confirmDeleteAccount(item) {
    const idVal = item.MaTaiKhoanThanhToan;

    Students.showConfirmModal({
      title: 'Xác nhận xoá tài khoản thanh toán',
      message: `Bạn có chắc muốn xoá tài khoản <strong>${Utils.escapeHTML(item.TenNganHang)}</strong> — STK <strong>${Utils.escapeHTML(item.SoTaiKhoan)}</strong> (<span class="code-badge">${Utils.escapeHTML(idVal)}</span>)?`,
      confirmText: 'Xoá ngay',
      variant: 'danger',
      onConfirm: async () => {
        try {
          const res = await SyncUI.run('Đang xoá tài khoản thanh toán...', () =>
            API.post('deletePaymentAccount', { maTaiKhoanThanhToan: idVal }, { showProgress: false })
          );
          if (!res) return;

          if (res.success) {
            Utils.showToast(res.message, 'success');
            const tr = document.querySelector(`#pa-tbody tr[data-id="${idVal}"]`);
            SyncUI.animateDelete(tr, () => {
              this.state.total = Math.max(0, this.state.total - 1);
              this.renderPagination();
              const tbody = document.getElementById('pa-tbody');
              if (tbody && !tbody.querySelector('tr[data-id]')) {
                tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:36px;color:#64748b;">Chưa có tài khoản thanh toán nào phù hợp.</td></tr>`;
              }
            });
          } else {
            Utils.showToast(res.message || 'Không thể xoá tài khoản.', 'error');
          }
        } catch (err) {
          Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
        }
      }
    });
  }
};