/**
 * fees.js - Quản lý Cài đặt Phí huấn luyện (LoaiPhiHuanLuyen)
 * & Phí nhà cung cấp (LoaiPhiNhaCungCap)
 * - Tìm kiếm, lọc trạng thái, phân trang 30 dòng/trang
 * - Cập nhật DOM tại chỗ kèm hiệu ứng SyncUI (không reload trang)
 */
const Fees = {
  // Lưu trạng thái phân trang & bộ lọc riêng cho từng tiểu mục
  states: {
    training: { page: 1, pageSize: 30, search: '', status: '', total: 0, totalPages: 1 },
    supplier: { page: 1, pageSize: 30, search: '', status: '', total: 0, totalPages: 1 }
  },
  searchTimer: null,

  getConfig(type) {
    if (type === 'supplier') {
      return {
        type: 'supplier',
        hash: 'settings-supplier-fees',
        pageTitle: 'Cài đặt - Phí nhà cung cấp',
        addBtnText: '+ Thêm phí NCC',
        searchPlaceholder: 'Tìm mã phí NCC, tên phí, mô tả...',
        idKey: 'MaLoaiPhiNCC',
        idLabel: 'Mã phí NCC',
        listAction: 'listSupplierFeeTypes',
        saveAction: 'saveSupplierFeeType',
        deleteAction: 'deleteSupplierFeeType',
        hasAmount: true,
        colSpan: 6,
        entityName: 'loại phí nhà cung cấp'
      };
    }
    return {
      type: 'training',
      hash: 'settings-training-fees',
      pageTitle: 'Cài đặt - Phí huấn luyện',
      addBtnText: '+ Thêm phí huấn luyện',
      searchPlaceholder: 'Tìm mã loại phí, tên phí, mô tả...',
      idKey: 'MaLoaiPhi',
      idLabel: 'Mã loại phí',
      listAction: 'listTrainingFeeTypes',
      saveAction: 'saveTrainingFeeType',
      deleteAction: 'deleteTrainingFeeType',
      hasAmount: false,
      colSpan: 5,
      entityName: 'loại phí huấn luyện'
    };
  },

  /* =========================================================
     1. RENDER TRANG DANH SÁCH (DÙNG CHUNG CHO CẢ 2 TIỂU MỤC)
  ========================================================= */
  renderTrainingFeesPage() {
    this.renderPage('training');
  },

  renderSupplierFeesPage() {
    this.renderPage('supplier');
  },

  renderPage(type) {
    const cfg = this.getConfig(type);
    const st = this.states[type];
    Layout.setHash(cfg.hash);
    document.getElementById('page-title').textContent = cfg.pageTitle;

    const container = document.getElementById('main-content');
    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-toolbar">
          <div class="toolbar-filters">
            <div class="search-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="fee-search" class="search-input"
                placeholder="${Utils.escapeHTML(cfg.searchPlaceholder)}" value="${Utils.escapeHTML(st.search)}">
            </div>

            <div class="status-segment" id="fee-status-segment" role="group" aria-label="Lọc trạng thái">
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
          <button type="button" id="btn-add-fee" class="btn btn-primary">${Utils.escapeHTML(cfg.addBtnText)}</button>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>${Utils.escapeHTML(cfg.idLabel)}</th>
                <th>Tên phí</th>
                <th>Mô tả</th>
                ${cfg.hasAmount ? '<th>Mức phí</th>' : ''}
                <th>Trạng thái</th>
                <th style="width:140px;">Thao tác</th>
              </tr>
            </thead>
            <tbody id="fees-tbody">
              <tr class="loading-row">
                <td colspan="${cfg.colSpan}">${Students.renderInlineLoaderHtml('Đang tải danh sách ' + cfg.entityName + '...')}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="pagination-bar" id="fees-pagination"></div>
      </div>
    `;

    document.getElementById('btn-add-fee').addEventListener('click', () => {
      this.openFeeModal(type, null);
    });

    document.getElementById('fee-search').addEventListener('input', (e) => {
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(() => {
        st.search = e.target.value.trim();
        st.page = 1;
        this.fetchList(type);
      }, 350);
    });

    document.querySelectorAll('#fee-status-segment .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#fee-status-segment .seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        st.status = btn.dataset.status;
        st.page = 1;
        this.fetchList(type);
      });
    });

    this.fetchList(type);
  },

  createRowElement(type, item) {
    const cfg = this.getConfig(type);
    const idVal = item[cfg.idKey];
    const safeId = Utils.escapeHTML(idVal);
    const safeName = Utils.escapeHTML(item.TenPhi);
    const safeDesc = Utils.escapeHTML(item.MoTa || '—');
    const isActive = item.TrangThai === 'Đang sử dụng';

    const tr = document.createElement('tr');
    tr.dataset.id = idVal;
    tr._feeData = { ...item };
    tr.style.cursor = 'default';

    tr.innerHTML = `
      <td><span class="code-badge">${safeId}</span></td>
      <td><strong>${safeName}</strong></td>
      <td>${safeDesc}</td>
      ${cfg.hasAmount ? `<td><span class="wallet-amount">${Utils.escapeHTML(Courts.formatMoneyDisplay(item.MucPhi))}</span></td>` : ''}
      <td><span class="status-pill ${isActive ? 'active' : 'inactive'}">${Utils.escapeHTML(item.TrangThai)}</span></td>
      <td>
        <div class="row-actions">
          <button type="button" class="btn btn-outline btn-sm btn-edit-fee">Sửa</button>
          <button type="button" class="btn btn-danger-soft btn-sm btn-del-fee">Xoá</button>
        </div>
      </td>
    `;

    tr.querySelector('.btn-edit-fee').addEventListener('click', () => {
      if (SyncUI.isSyncing) return;
      this.openFeeModal(type, tr._feeData);
    });
    tr.querySelector('.btn-del-fee').addEventListener('click', () => {
      if (SyncUI.isSyncing) return;
      this.confirmDeleteFee(type, tr._feeData);
    });

    return tr;
  },

  async fetchList(type) {
    const cfg = this.getConfig(type);
    const st = this.states[type];
    const tbody = document.getElementById('fees-tbody');
    if (!tbody) return;

    tbody.innerHTML = `
      <tr class="loading-row">
        <td colspan="${cfg.colSpan}">${Students.renderInlineLoaderHtml('Đang tải danh sách ' + cfg.entityName + '...')}</td>
      </tr>
    `;

    try {
      const res = await API.post(cfg.listAction, {
        page: st.page,
        pageSize: st.pageSize,
        search: st.search,
        status: st.status
      });

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải dữ liệu.', 'error');
        tbody.innerHTML = `<tr><td colspan="${cfg.colSpan}" style="text-align:center;padding:30px;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải dữ liệu.')}</td></tr>`;
        return;
      }

      const { items, pagination } = res.data;
      st.page = pagination.page;
      st.total = pagination.total;
      st.totalPages = pagination.totalPages;

      if (!items.length) {
        tbody.innerHTML = `<tr><td colspan="${cfg.colSpan}" style="text-align:center;padding:36px;color:#64748b;">Chưa có ${cfg.entityName} nào phù hợp.</td></tr>`;
      } else {
        tbody.innerHTML = '';
        items.forEach(item => tbody.appendChild(this.createRowElement(type, item)));
      }

      this.renderPagination(type);
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
    }
  },

  renderPagination(type) {
    const cfg = this.getConfig(type);
    const st = this.states[type];
    const bar = document.getElementById('fees-pagination');
    if (!bar) return;

    const from = st.total === 0 ? 0 : (st.page - 1) * st.pageSize + 1;
    const to = Math.min(st.total, st.page * st.pageSize);

    bar.innerHTML = `
      <div>Hiển thị <strong>${from}–${to}</strong> trên tổng <strong>${st.total}</strong> ${cfg.entityName}</div>
      <div class="pagination-controls">
        <button type="button" class="btn btn-outline btn-sm" id="fee-pg-prev" ${st.page <= 1 ? 'disabled' : ''}>← Trước</button>
        <span>Trang <strong>${st.page}</strong> / ${st.totalPages}</span>
        <button type="button" class="btn btn-outline btn-sm" id="fee-pg-next" ${st.page >= st.totalPages ? 'disabled' : ''}>Sau →</button>
      </div>
    `;

    document.getElementById('fee-pg-prev').addEventListener('click', () => {
      if (st.page > 1) { st.page--; this.fetchList(type); }
    });
    document.getElementById('fee-pg-next').addEventListener('click', () => {
      if (st.page < st.totalPages) { st.page++; this.fetchList(type); }
    });
  },

  /* =========================================================
     2. MODAL THÊM / SỬA LOẠI PHÍ (CẬP NHẬT DOM TẠI CHỖ)
  ========================================================= */
  openFeeModal(type, feeObj) {
    const cfg = this.getConfig(type);
    const st = this.states[type];
    const isEdit = Boolean(feeObj && feeObj[cfg.idKey]);
    const isActive = !isEdit || feeObj.TrangThai !== 'Ngừng sử dụng';
    const defaultMoney = isEdit && cfg.hasAmount ? Courts.formatMoneyInput(feeObj.MucPhi) : '';

    let modal = document.getElementById('cas-fee-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-fee-modal';
      modal.className = 'modal-overlay hidden';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <h3>${isEdit ? 'Chỉnh sửa' : 'Thêm mới'} ${Utils.escapeHTML(cfg.entityName)}</h3>
          <button type="button" class="icon-btn" id="btn-close-fee-modal">✕</button>
        </div>
        <form id="fee-form" class="modal-body">
          <div class="form-group">
            <label for="fee-ten">Tên phí <span class="req">*</span></label>
            <input type="text" id="fee-ten" placeholder="${cfg.hasAmount ? 'VD: Nhặt banh, Nước uống...' : 'VD: Huấn luyện 1 kèm 1, Nhóm 4 người...'}"
              value="${Utils.escapeHTML((feeObj && feeObj.TenPhi) || '')}" required>
          </div>

          ${cfg.hasAmount ? `
            <div class="form-group">
              <label for="fee-mucphi">Mức phí thu học viên (VNĐ) <span class="req">*</span></label>
              <input type="text" id="fee-mucphi" class="money-input-highlight" inputmode="numeric"
                placeholder="VD: 50.000" value="${Utils.escapeHTML(defaultMoney)}" required>
            </div>
          ` : ''}

          <div class="form-group">
            <label for="fee-mota">Mô tả</label>
            <textarea id="fee-mota" rows="3" placeholder="Mô tả chi tiết (không bắt buộc)">${Utils.escapeHTML((feeObj && feeObj.MoTa) || '')}</textarea>
          </div>

          <div class="form-group">
            <label>Trạng thái sử dụng</label>
            <div class="switch-row">
              <label class="switch">
                <input type="checkbox" id="fee-status-toggle" ${isActive ? 'checked' : ''}>
                <span class="slider"></span>
              </label>
              <strong id="fee-status-label">${isActive ? 'Đang sử dụng' : 'Ngừng sử dụng'}</strong>
            </div>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-outline" id="btn-cancel-fee-modal">Huỷ bỏ</button>
            <button type="submit" class="btn btn-primary" id="btn-save-fee">${isEdit ? 'Lưu thay đổi' : 'Thêm mới'}</button>
          </div>
        </form>
      </div>
    `;

    const closeModal = () => modal.classList.add('hidden');
    document.getElementById('btn-close-fee-modal').onclick = closeModal;
    document.getElementById('btn-cancel-fee-modal').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    const toggle = document.getElementById('fee-status-toggle');
    toggle.addEventListener('change', () => {
      document.getElementById('fee-status-label').textContent = toggle.checked ? 'Đang sử dụng' : 'Ngừng sử dụng';
    });

    const moneyInput = document.getElementById('fee-mucphi');
    if (moneyInput) {
      moneyInput.addEventListener('input', () => {
        moneyInput.value = Courts.formatMoneyInput(moneyInput.value);
      });
    }

    document.getElementById('fee-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const tenPhi = document.getElementById('fee-ten').value.trim();
      const moTa = document.getElementById('fee-mota').value.trim();
      const trangThai = toggle.checked ? 'Đang sử dụng' : 'Ngừng sử dụng';

      if (!tenPhi) {
        Utils.showToast('Tên phí là thông tin bắt buộc.', 'error');
        return;
      }

      const feeData = {
        [cfg.idKey]: isEdit ? feeObj[cfg.idKey] : '',
        TenPhi: tenPhi,
        MoTa: moTa,
        TrangThai: trangThai
      };

      if (cfg.hasAmount) {
        const mucPhi = Courts.parseMoneyNumber(moneyInput.value);
        if (mucPhi === '' || mucPhi < 0) {
          Utils.showToast('Vui lòng nhập mức phí hợp lệ (>= 0).', 'error');
          return;
        }
        feeData.MucPhi = mucPhi;
      }

      const btn = document.getElementById('btn-save-fee');
      btn.disabled = true;
      btn.textContent = 'Đang lưu...';

      try {
        const res = await SyncUI.run(isEdit ? 'Đang cập nhật loại phí...' : 'Đang thêm loại phí...', () =>
          API.post(cfg.saveAction, { fee: feeData }, { showProgress: false })
        );
        if (!res) return;

        if (res.success) {
          Utils.showToast(res.message, 'success');
          closeModal();

          const saved = res.data.item;
          const tbody = document.getElementById('fees-tbody');
          if (!tbody) return;

          if (isEdit) {
            const oldTr = tbody.querySelector(`tr[data-id="${saved[cfg.idKey]}"]`);
            const newTr = this.createRowElement(type, saved);
            if (oldTr) {
              oldTr.replaceWith(newTr);
              SyncUI.flashUpdated(newTr);
            }
          } else {
            const emptyRow = tbody.querySelector('tr:not([data-id])');
            if (emptyRow) emptyRow.remove();
            const newTr = this.createRowElement(type, saved);
            tbody.prepend(newTr);
            st.total++;
            this.renderPagination(type);
            SyncUI.flashAdded(newTr);
          }
        } else {
          Utils.showToast(res.message || 'Lưu thất bại.', 'error');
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
  confirmDeleteFee(type, item) {
    const cfg = this.getConfig(type);
    const st = this.states[type];
    const idVal = item[cfg.idKey];

    Students.showConfirmModal({
      title: 'Xác nhận xoá ' + cfg.entityName,
      message: `Bạn có chắc muốn xoá <strong>${Utils.escapeHTML(item.TenPhi)}</strong> (<span class="code-badge">${Utils.escapeHTML(idVal)}</span>)?`,
      confirmText: 'Xoá ngay',
      variant: 'danger',
      onConfirm: async () => {
        try {
          const payload = cfg.type === 'supplier'
            ? { maLoaiPhiNCC: idVal }
            : { maLoaiPhi: idVal };

          const res = await SyncUI.run('Đang xoá loại phí...', () =>
            API.post(cfg.deleteAction, payload, { showProgress: false })
          );
          if (!res) return;

          if (res.success) {
            Utils.showToast(res.message, 'success');
            const tr = document.querySelector(`#fees-tbody tr[data-id="${idVal}"]`);
            SyncUI.animateDelete(tr, () => {
              st.total = Math.max(0, st.total - 1);
              this.renderPagination(type);
              const tbody = document.getElementById('fees-tbody');
              if (tbody && !tbody.querySelector('tr[data-id]')) {
                tbody.innerHTML = `<tr><td colspan="${cfg.colSpan}" style="text-align:center;padding:36px;color:#64748b;">Chưa có ${cfg.entityName} nào phù hợp.</td></tr>`;
              }
            });
          } else {
            Utils.showToast(res.message, 'error');
          }
        } catch (err) {
          Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
        }
      }
    });
  }
};