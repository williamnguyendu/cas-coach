/**
 * courts.js - Quản lý Sân tập & Bảng giá (2 Box chọn/gõ GioTu - GioDen,
 * Cập nhật DOM tại chỗ không reload trang kèm hiệu ứng SyncUI)
 */
const Courts = {
  state: {
    page: 1,
    pageSize: 30,
    search: '',
    status: '',
    total: 0,
    totalPages: 1
  },
  currentDetailCourt: null,
  currentPricesMap: {},
  searchTimer: null,
  pickers: [],

  formatMoneyInput(raw) {
    const digits = String(raw || '').replace(/[^\d]/g, '');
    if (!digits) return '';
    return Number(digits).toLocaleString('vi-VN');
  },

  parseMoneyNumber(formatted) {
    const digits = String(formatted || '').replace(/[^\d]/g, '');
    return digits === '' ? '' : Number(digits);
  },

  formatMoneyDisplay(val) {
    const num = Number(String(val || '0').replace(/[^\d.-]/g, '')) || 0;
    return num.toLocaleString('vi-VN') + ' ₫';
  },

  todayVN() {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  },

  destroyPickers() {
    this.pickers.forEach(p => { if (p && p.destroy) p.destroy(); });
    this.pickers = [];
  },

  normalizeTimeText(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    let hh = 0;
    let mm = 0;

    if (s.includes(':')) {
      const parts = s.split(':');
      hh = parseInt(parts[0], 10);
      mm = parseInt(parts[1] || '0', 10);
    } else {
      const digits = s.replace(/[^\d]/g, '');
      if (!digits) return '';
      if (digits.length <= 2) {
        hh = parseInt(digits, 10);
        mm = 0;
      } else if (digits.length === 3) {
        hh = parseInt(digits.slice(0, 1), 10);
        mm = parseInt(digits.slice(1), 10);
      } else {
        hh = parseInt(digits.slice(0, 2), 10);
        mm = parseInt(digits.slice(2, 4), 10);
      }
    }

    if (isNaN(hh) || isNaN(mm)) return '';
    if (hh === 24 && mm === 0) return '24:00';
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return '';
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  },

  timeToMinutes(timeStr) {
    const norm = this.normalizeTimeText(timeStr);
    if (!norm) return null;
    const [h, m] = norm.split(':').map(Number);
    return h * 60 + m;
  },

  initTimeBox(containerId, labelText, initialVal, onChange) {
    const host = document.getElementById(containerId);
    if (!host) return null;

    const groups = [
      { title: 'Buổi sáng (05:00 – 11:30)', from: 5, to: 11.5 },
      { title: 'Buổi chiều (12:00 – 17:30)', from: 12, to: 17.5 },
      { title: 'Buổi tối (18:00 – 24:00)', from: 18, to: 24 }
    ];

    const buildGrid = (selected) => {
      return groups.map(g => {
        const chips = [];
        for (let t = g.from; t <= g.to; t += 0.5) {
          const h = Math.floor(t);
          const m = (t % 1) === 0.5 ? 30 : 0;
          const val = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
          chips.push(`<button type="button" class="time-chip ${val === selected ? 'selected' : ''}" data-time="${val}">${val}</button>`);
        }
        return `<div class="time-group-title">${g.title}</div><div class="time-chip-grid">${chips.join('')}</div>`;
      }).join('');
    };

    let currentVal = initialVal || '';

    host.innerHTML = `
      <div class="time-box">
        <div class="time-box-label">
          <span>${Utils.escapeHTML(labelText)} <span class="req">*</span></span>
        </div>
        <div class="time-input-shell">
          <svg class="time-icon-left" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
          </svg>
          <input type="text" class="time-box-input" maxlength="5" inputmode="numeric"
            placeholder="HH:mm" value="${Utils.escapeHTML(currentVal)}" required>
          <button type="button" class="time-toggle-btn" title="Chọn nhanh khung giờ">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
        </div>
        <div class="time-dropdown hidden">${buildGrid(currentVal)}</div>
      </div>
    `;

    const box = host.querySelector('.time-box');
    const input = host.querySelector('.time-box-input');
    const toggleBtn = host.querySelector('.time-toggle-btn');
    const dropdown = host.querySelector('.time-dropdown');

    const syncChips = () => {
      dropdown.querySelectorAll('.time-chip').forEach(ch => {
        ch.classList.toggle('selected', ch.dataset.time === currentVal);
      });
    };

    const openDropdown = () => {
      document.querySelectorAll('.time-box.open').forEach(other => {
        if (other !== box) {
          other.classList.remove('open');
          other.querySelector('.time-dropdown').classList.add('hidden');
        }
      });
      box.classList.add('open');
      dropdown.classList.remove('hidden');
      syncChips();
    };

    const closeDropdown = () => {
      box.classList.remove('open');
      dropdown.classList.add('hidden');
    };

    toggleBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (box.classList.contains('open')) closeDropdown();
      else { input.focus(); openDropdown(); }
    });

    input.addEventListener('focus', openDropdown);

    input.addEventListener('input', () => {
      let val = input.value.replace(/[^\d:]/g, '');
      if (/^\d{4}$/.test(val)) {
        val = val.slice(0, 2) + ':' + val.slice(2);
      }
      input.value = val;
      currentVal = this.normalizeTimeText(val);
      syncChips();
      if (typeof onChange === 'function') onChange();
    });

    input.addEventListener('blur', () => {
      const norm = this.normalizeTimeText(input.value);
      if (norm) {
        input.value = norm;
        currentVal = norm;
      } else if (input.value.trim() !== '') {
        currentVal = '';
      }
      if (typeof onChange === 'function') onChange();
      setTimeout(closeDropdown, 150);
    });

    dropdown.addEventListener('mousedown', (e) => {
      const chip = e.target.closest('.time-chip');
      if (!chip) return;
      e.preventDefault();
      currentVal = chip.dataset.time;
      input.value = currentVal;
      syncChips();
      closeDropdown();
      if (typeof onChange === 'function') onChange();
    });

    return {
      getValue: () => this.normalizeTimeText(input.value)
    };
  },

  /* =========================================================
     1. TRANG DANH SÁCH SÂN TẬP
  ========================================================= */
  createCourtRowElement(c) {
    const safeId = Utils.escapeHTML(c.MaSan);
    const safeName = Utils.escapeHTML(c.TenSan);
    const safeAddr = Utils.escapeHTML(c.DiaChi || '—');
    const safePhone = Utils.escapeHTML(c.SoDienThoai || '—');
    const isActive = c.TrangThai === 'Đang hoạt động';

    const tr = document.createElement('tr');
    tr.dataset.id = c.MaSan;
    tr._courtData = { ...c };
    tr.innerHTML = `
      <td><span class="code-badge">${safeId}</span></td>
      <td><strong>${safeName}</strong></td>
      <td>${safeAddr}</td>
      <td>${safePhone}</td>
      <td><span class="status-pill ${isActive ? 'active' : 'inactive'}">${Utils.escapeHTML(c.TrangThai)}</span></td>
      <td>
        <div class="row-actions">
          <button type="button" class="btn btn-outline btn-sm btn-edit-court">Sửa</button>
          <button type="button" class="btn btn-danger-soft btn-sm btn-del-court">Xoá</button>
        </div>
      </td>
    `;

    tr.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      this.renderDetailPage(tr._courtData.MaSan);
    });
    tr.querySelector('.btn-edit-court').addEventListener('click', (e) => {
      e.stopPropagation();
      this.openCourtModal(tr._courtData);
    });
    tr.querySelector('.btn-del-court').addEventListener('click', (e) => {
      e.stopPropagation();
      this.confirmDeleteCourt(tr._courtData.MaSan, tr._courtData.TenSan, false);
    });

    return tr;
  },

  renderListPage() {
    this.destroyPickers();
    Layout.setHash('settings-courts');
    const container = document.getElementById('main-content');
    document.getElementById('page-title').textContent = 'Cài đặt - Sân tập';

    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-toolbar">
          <div class="toolbar-filters">
            <div class="search-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="court-search" class="search-input"
                placeholder="Tìm tên sân, địa chỉ, số điện thoại..." value="${Utils.escapeHTML(this.state.search)}">
            </div>

            <div class="status-segment" id="court-status-segment" role="group" aria-label="Lọc trạng thái sân">
              <button type="button" class="seg-btn ${this.state.status === '' ? 'active' : ''}" data-status="">
                <span class="seg-dot all"></span><span>Tất cả</span>
              </button>
              <button type="button" class="seg-btn ${this.state.status === 'Đang hoạt động' ? 'active' : ''}" data-status="Đang hoạt động">
                <span class="seg-dot on"></span><span>Đang hoạt động</span>
              </button>
              <button type="button" class="seg-btn ${this.state.status === 'Ngừng hoạt động' ? 'active' : ''}" data-status="Ngừng hoạt động">
                <span class="seg-dot off"></span><span>Ngừng hoạt động</span>
              </button>
            </div>
          </div>
          <button type="button" id="btn-add-court" class="btn btn-primary">+ Thêm sân tập</button>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Mã sân</th>
                <th>Tên sân</th>
                <th>Địa chỉ</th>
                <th>Số điện thoại</th>
                <th>Trạng thái</th>
                <th style="width:140px;">Thao tác</th>
              </tr>
            </thead>
            <tbody id="courts-tbody">
              <tr class="loading-row"><td colspan="6">${Students.renderInlineLoaderHtml('Đang tải danh sách sân tập...')}</td></tr>
            </tbody>
          </table>
        </div>

        <div class="pagination-bar" id="courts-pagination"></div>
      </div>
    `;

    document.getElementById('btn-add-court').addEventListener('click', () => this.openCourtModal(null));

    document.getElementById('court-search').addEventListener('input', (e) => {
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(() => {
        this.state.search = e.target.value.trim();
        this.state.page = 1;
        this.fetchList();
      }, 350);
    });

    document.querySelectorAll('#court-status-segment .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#court-status-segment .seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.state.status = btn.dataset.status;
        this.state.page = 1;
        this.fetchList();
      });
    });

    this.fetchList();
  },

  async fetchList() {
    const tbody = document.getElementById('courts-tbody');
    if (!tbody) return;

    tbody.innerHTML = `<tr class="loading-row"><td colspan="6">${Students.renderInlineLoaderHtml('Đang tải danh sách sân tập...')}</td></tr>`;

    try {
      const res = await API.post('listCourts', {
        page: this.state.page,
        pageSize: this.state.pageSize,
        search: this.state.search,
        status: this.state.status
      });

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải danh sách sân.', 'error');
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:30px;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải dữ liệu.')}</td></tr>`;
        return;
      }

      const { items, pagination } = res.data;
      this.state.page = pagination.page;
      this.state.total = pagination.total;
      this.state.totalPages = pagination.totalPages;

      if (!items.length) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:36px;color:#64748b;">Chưa có sân tập nào phù hợp.</td></tr>`;
      } else {
        tbody.innerHTML = '';
        items.forEach(c => tbody.appendChild(this.createCourtRowElement(c)));
      }

      this.renderPagination();
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi tải dữ liệu.', 'error');
    }
  },

  renderPagination() {
    const bar = document.getElementById('courts-pagination');
    if (!bar) return;
    const { page, totalPages, total, pageSize } = this.state;
    const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const to = Math.min(total, page * pageSize);

    bar.innerHTML = `
      <div>Hiển thị <strong>${from}–${to}</strong> trên tổng <strong>${total}</strong> sân tập</div>
      <div class="pagination-controls">
        <button type="button" class="btn btn-outline btn-sm" id="ct-pg-prev" ${page <= 1 ? 'disabled' : ''}>← Trước</button>
        <span>Trang <strong>${page}</strong> / ${totalPages}</span>
        <button type="button" class="btn btn-outline btn-sm" id="ct-pg-next" ${page >= totalPages ? 'disabled' : ''}>Sau →</button>
      </div>
    `;

    document.getElementById('ct-pg-prev').addEventListener('click', () => {
      if (this.state.page > 1) { this.state.page--; this.fetchList(); }
    });
    document.getElementById('ct-pg-next').addEventListener('click', () => {
      if (this.state.page < this.state.totalPages) { this.state.page++; this.fetchList(); }
    });
  },

  /* =========================================================
     2. MODAL THÊM / SỬA SÂN TẬP (CẬP NHẬT DOM TẠI CHỖ)
  ========================================================= */
  openCourtModal(court) {
    const isEdit = Boolean(court && court.MaSan);
    const isActive = !isEdit || court.TrangThai !== 'Ngừng hoạt động';

    let modal = document.getElementById('cas-court-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-court-modal';
      modal.className = 'modal-overlay hidden';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <h3>${isEdit ? 'Chỉnh sửa sân tập' : 'Thêm mới sân tập'}</h3>
          <button type="button" class="icon-btn" id="btn-close-court-modal">✕</button>
        </div>
        <form id="court-form" class="modal-body">
          <div class="form-group">
            <label for="ct-ten">Tên sân <span class="req">*</span></label>
            <input type="text" id="ct-ten" placeholder="VD: Cụm sân Pickleball Quận 7" value="${Utils.escapeHTML((court && court.TenSan) || '')}" required>
          </div>
          <div class="form-group">
            <label for="ct-diachi">Địa chỉ</label>
            <input type="text" id="ct-diachi" placeholder="Nhập địa chỉ sân" value="${Utils.escapeHTML((court && court.DiaChi) || '')}">
          </div>
          <div class="form-group">
            <label for="ct-sdt">Số điện thoại</label>
            <input type="text" id="ct-sdt" inputmode="tel" placeholder="VD: 0901234567" value="${Utils.escapeHTML((court && court.SoDienThoai) || '')}">
          </div>
          <div class="form-group">
            <label>Trạng thái sân</label>
            <div class="switch-row">
              <label class="switch">
                <input type="checkbox" id="ct-status-toggle" ${isActive ? 'checked' : ''}>
                <span class="slider"></span>
              </label>
              <strong id="ct-status-label">${isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'}</strong>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-outline" id="btn-cancel-court-modal">Huỷ bỏ</button>
            <button type="submit" class="btn btn-primary" id="btn-save-court">${isEdit ? 'Lưu thay đổi' : 'Thêm sân'}</button>
          </div>
        </form>
      </div>
    `;

    const closeModal = () => modal.classList.add('hidden');
    document.getElementById('btn-close-court-modal').onclick = closeModal;
    document.getElementById('btn-cancel-court-modal').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    const toggle = document.getElementById('ct-status-toggle');
    toggle.addEventListener('change', () => {
      document.getElementById('ct-status-label').textContent = toggle.checked ? 'Đang hoạt động' : 'Ngừng hoạt động';
    });

    document.getElementById('court-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btn-save-court');
      btn.disabled = true;
      btn.textContent = 'Đang lưu...';

      try {
        const courtData = {
          MaSan: isEdit ? court.MaSan : '',
          TenSan: document.getElementById('ct-ten').value.trim(),
          DiaChi: document.getElementById('ct-diachi').value.trim(),
          SoDienThoai: document.getElementById('ct-sdt').value.trim(),
          TrangThai: toggle.checked ? 'Đang hoạt động' : 'Ngừng hoạt động'
        };

        const res = await SyncUI.run(isEdit ? 'Đang cập nhật sân...' : 'Đang thêm sân mới...', () =>
          API.post(isEdit ? 'updateCourt' : 'createCourt', { court: courtData }, { showProgress: false })
        );
        if (!res) return;

        if (res.success) {
          Utils.showToast(res.message, 'success');
          closeModal();

          if (isEdit) {
            const tr = document.querySelector(`#courts-tbody tr[data-id="${courtData.MaSan}"]`);
            if (tr) {
              const isAct = courtData.TrangThai === 'Đang hoạt động';
              tr._courtData = { ...courtData };
              tr.children[1].innerHTML = `<strong>${Utils.escapeHTML(courtData.TenSan)}</strong>`;
              tr.children[2].textContent = courtData.DiaChi || '—';
              tr.children[3].textContent = courtData.SoDienThoai || '—';
              tr.children[4].innerHTML = `<span class="status-pill ${isAct ? 'active' : 'inactive'}">${Utils.escapeHTML(courtData.TrangThai)}</span>`;
              SyncUI.flashUpdated(tr);
            }

            const hero = document.querySelector('.court-hero');
            if (hero) {
              this.currentDetailCourt = { ...courtData };
              const isAct = courtData.TrangThai === 'Đang hoạt động';
              hero.querySelector('h2').textContent = courtData.TenSan;
              const pill = hero.querySelector('.status-pill');
              if (pill) {
                pill.className = `status-pill ${isAct ? 'active' : 'inactive'}`;
                pill.textContent = courtData.TrangThai;
              }
              const metaItems = hero.querySelectorAll('.court-meta-item');
              if (metaItems[0]) metaItems[0].innerHTML = `<strong>Địa chỉ:</strong> ${Utils.escapeHTML(courtData.DiaChi || '—')}`;
              if (metaItems[1]) metaItems[1].innerHTML = `<strong>SĐT:</strong> ${Utils.escapeHTML(courtData.SoDienThoai || '—')}`;
              SyncUI.flashUpdated(hero);
            }
          } else {
            const newCourt = { ...courtData, MaSan: res.data.MaSan };
            const tbody = document.getElementById('courts-tbody');
            if (tbody) {
              const emptyRow = tbody.querySelector('tr:not([data-id])');
              if (emptyRow) emptyRow.remove();
              const newTr = this.createCourtRowElement(newCourt);
              tbody.prepend(newTr);
              this.state.total++;
              this.renderPagination();
              SyncUI.flashAdded(newTr);
            }
          }
        } else {
          Utils.showToast(res.message || 'Lưu thất bại.', 'error');
        }
      } catch (err) {
        Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = isEdit ? 'Lưu thay đổi' : 'Thêm sân';
      }
    });

    modal.classList.remove('hidden');
  },

  confirmDeleteCourt(maSan, tenSan, fromDetail) {
    Students.showConfirmModal({
      title: 'Xác nhận xoá sân tập',
      message: `Bạn có chắc muốn xoá sân <strong>${Utils.escapeHTML(tenSan)}</strong> (<span class="code-badge">${Utils.escapeHTML(maSan)}</span>)?`,
      confirmText: 'Xoá sân',
      variant: 'danger',
      onConfirm: async () => {
        try {
          const res = await SyncUI.run('Đang xoá sân...', () =>
            API.post('deleteCourt', { maSan }, { showProgress: false })
          );
          if (!res) return;

          if (res.success) {
            Utils.showToast(res.message, 'success');
            if (fromDetail) {
              this.renderListPage();
            } else {
              const tr = document.querySelector(`#courts-tbody tr[data-id="${maSan}"]`);
              SyncUI.animateDelete(tr, () => {
                this.state.total = Math.max(0, this.state.total - 1);
                this.renderPagination();
              });
            }
          } else {
            Utils.showToast(res.message, 'error');
          }
        } catch (err) {
          Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
        }
      }
    });
  },

  /* =========================================================
     3. TRANG CHI TIẾT SÂN & 2 BOX BẢNG GIÁ
  ========================================================= */
  createPriceCardElement(p) {
    const isSlot = p.LoaiGia === 'Giá theo khung giờ';
    const rangeDate = `${p.ApDungTuNgay || 'Không giới hạn'} → ${p.ApDungDenNgay || 'Không giới hạn'}`;
    this.currentPricesMap[p.MaGiaSan] = { ...p };

    const card = document.createElement('div');
    card.className = 'price-item-card';
    card.dataset.priceId = p.MaGiaSan;
    card.innerHTML = `
      <div>
        <div class="price-item-top">
          <div class="price-court-name">${Utils.escapeHTML(p.TenSan)}</div>
          ${isSlot ? `<span class="time-slot-pill">${Utils.escapeHTML(p.GioTu)} – ${Utils.escapeHTML(p.GioDen)}</span>` : ''}
        </div>
        <div class="price-amount-main" style="margin:10px 0 8px;">
          ${this.formatMoneyDisplay(p.DonGiaThue)} <span>/ giờ</span>
        </div>
        <div class="price-meta-lines">
          <div>Áp dụng: <strong>${Utils.escapeHTML(rangeDate)}</strong></div>
          ${p.GhiChu ? `<div>Ghi chú: ${Utils.escapeHTML(p.GhiChu)}</div>` : ''}
        </div>
      </div>
      <div class="price-item-footer">
        <span class="code-badge">${Utils.escapeHTML(p.MaGiaSan)}</span>
        <div class="row-actions">
          <button type="button" class="btn btn-outline btn-sm btn-edit-price">Sửa</button>
          <button type="button" class="btn btn-danger-soft btn-sm btn-del-price">Xoá</button>
        </div>
      </div>
    `;

    card.querySelector('.btn-edit-price').addEventListener('click', () => {
      const latest = this.currentPricesMap[p.MaGiaSan] || p;
      this.openPriceModal(latest.MaSan, latest.LoaiGia, latest);
    });
    card.querySelector('.btn-del-price').addEventListener('click', () => {
      const latest = this.currentPricesMap[p.MaGiaSan] || p;
      this.confirmDeletePrice(latest.MaSan, latest.MaGiaSan, latest.TenSan, isSlot);
    });

    return card;
  },

  async renderDetailPage(maSan) {
    this.destroyPickers();
    this.currentPricesMap = {};
    Layout.setHash('settings-courts/detail/' + encodeURIComponent(maSan));
    const container = document.getElementById('main-content');
    document.getElementById('page-title').textContent = 'Chi tiết sân tập & Bảng giá';
    container.innerHTML = `<div class="panel-card">${Students.renderInlineLoaderHtml('Đang tải thông tin sân và bảng giá...')}</div>`;

    try {
      const res = await API.post('getCourtDetail', { maSan });
      if (!res.success) {
        Utils.showToast(res.message || 'Không tải được chi tiết sân.', 'error');
        this.renderListPage();
        return;
      }

      const { court, basePrices, slotPrices } = res.data;
      this.currentDetailCourt = { ...court };
      const isActive = court.TrangThai === 'Đang hoạt động';

      container.innerHTML = `
        <div class="form-page-header">
          <button type="button" id="btn-court-back" class="btn btn-outline">← Quay lại danh sách sân</button>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="btn-court-edit-detail" class="btn btn-primary">Chỉnh sửa sân</button>
            <button type="button" id="btn-court-del-detail" class="btn btn-danger-soft">Xoá sân</button>
          </div>
        </div>

        <section class="court-hero">
          <div class="court-hero-info">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
              <span class="code-badge">${Utils.escapeHTML(court.MaSan)}</span>
              <span class="status-pill ${isActive ? 'active' : 'inactive'}">${Utils.escapeHTML(court.TrangThai)}</span>
            </div>
            <h2>${Utils.escapeHTML(court.TenSan)}</h2>
            <div class="court-meta-row">
              <span class="court-meta-item"><strong>Địa chỉ:</strong> ${Utils.escapeHTML(court.DiaChi || '—')}</span>
              <span class="court-meta-item"><strong>SĐT:</strong> ${Utils.escapeHTML(court.SoDienThoai || '—')}</span>
            </div>
          </div>
        </section>

        <div class="pricing-boxes-grid">
          <section class="price-box base-box">
            <div class="price-box-header">
              <div>
                <h3 class="price-box-title">Giá cơ bản</h3>
                <p class="price-box-desc">Là giá sẽ áp dụng cho tất cả các khung giờ, trừ các khung giờ được cài đặt giá riêng.</p>
              </div>
              <button type="button" id="btn-add-base-price" class="btn btn-primary btn-sm">+ Thêm giá cơ bản</button>
            </div>
            <div class="price-box-body" id="base-prices-body"></div>
          </section>

          <section class="price-box slot-box">
            <div class="price-box-header">
              <div>
                <h3 class="price-box-title">Giá theo khung giờ</h3>
                <p class="price-box-desc">Cài đặt mức giá riêng cho từng khung giờ cao điểm hoặc thấp điểm.</p>
              </div>
              <button type="button" id="btn-add-slot-price" class="btn btn-secondary btn-sm">+ Thêm giá theo khung giờ</button>
            </div>
            <div class="price-box-body" id="slot-prices-body"></div>
          </section>
        </div>
      `;

      const mountPriceList = (bodyId, list, emptyText) => {
        const bodyEl = document.getElementById(bodyId);
        if (!list.length) {
          bodyEl.innerHTML = `<div class="price-empty">${emptyText}</div>`;
        } else {
          const grid = document.createElement('div');
          grid.className = 'price-cards-grid';
          list.forEach(p => grid.appendChild(this.createPriceCardElement(p)));
          bodyEl.appendChild(grid);
        }
      };

      mountPriceList('base-prices-body', basePrices, 'Chưa có bảng giá cơ bản nào cho sân này.');
      mountPriceList('slot-prices-body', slotPrices, 'Chưa có bảng giá theo khung giờ nào cho sân này.');

      document.getElementById('btn-court-back').addEventListener('click', () => this.renderListPage());
      document.getElementById('btn-court-edit-detail').addEventListener('click', () => {
        this.openCourtModal(this.currentDetailCourt);
      });
      document.getElementById('btn-court-del-detail').addEventListener('click', () => {
        this.confirmDeleteCourt(this.currentDetailCourt.MaSan, this.currentDetailCourt.TenSan, true);
      });

      document.getElementById('btn-add-base-price').addEventListener('click', () => {
        this.openPriceModal(court.MaSan, 'Giá cơ bản', null);
      });
      document.getElementById('btn-add-slot-price').addEventListener('click', () => {
        this.openPriceModal(court.MaSan, 'Giá theo khung giờ', null);
      });
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi tải chi tiết sân.', 'error');
    }
  },

  /* =========================================================
     4. MODAL THÊM / SỬA BẢNG GIÁ (CẬP NHẬT DOM TẠI CHỖ)
  ========================================================= */
  openPriceModal(maSan, loaiGia, priceObj) {
    this.destroyPickers();
    const isEdit = Boolean(priceObj && priceObj.MaGiaSan);
    const isSlot = loaiGia === 'Giá theo khung giờ';

    let modal = document.getElementById('cas-price-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-price-modal';
      modal.className = 'modal-overlay hidden';
      document.body.appendChild(modal);
    }

    const defaultFromDate = isEdit ? (priceObj.ApDungTuNgay || '') : this.todayVN();
    const defaultToDate = isEdit ? (priceObj.ApDungDenNgay || '') : '';
    const defaultMoney = isEdit ? this.formatMoneyInput(priceObj.DonGiaThue) : '';

    modal.innerHTML = `
      <div class="modal-card modal-lg">
        <div class="modal-header">
          <h3>${isEdit ? 'Chỉnh sửa' : 'Thêm'} ${Utils.escapeHTML(loaiGia)}</h3>
          <button type="button" class="icon-btn" id="btn-close-price-modal">✕</button>
        </div>
        <form id="price-form" class="modal-body">
          <div class="form-grid-2">
            <div class="form-group">
              <label for="pr-tensan">Tên sân / Hạng sân <span class="req">*</span></label>
              <input type="text" id="pr-tensan" placeholder="VD: Sân cơ bản, Sân VIP..." value="${Utils.escapeHTML((priceObj && priceObj.TenSan) || '')}" required>
            </div>
            <div class="form-group">
              <label for="pr-dongia">Đơn giá thuê (VNĐ/giờ) <span class="req">*</span></label>
              <input type="text" id="pr-dongia" class="money-input-highlight" inputmode="numeric" placeholder="VD: 150.000" value="${Utils.escapeHTML(defaultMoney)}" required>
            </div>
          </div>

          ${isSlot ? `
            <div class="time-range-panel">
              <div class="time-range-grid">
                <div id="time-box-from"></div>
                <div class="time-range-arrow">→</div>
                <div id="time-box-to"></div>
              </div>
              <div id="time-range-summary" class="time-summary-bar">
                <span>Nhập hoặc bấm chọn Giờ từ và Giờ đến</span>
              </div>
            </div>
          ` : ''}

          <div class="form-grid-2">
            <div class="form-group">
              <label for="pr-tungay">Áp dụng từ ngày (để trống = không giới hạn)</label>
              <div class="date-clear-wrap">
                <input type="text" id="pr-tungay" placeholder="Chọn ngày hoặc để trống" value="${Utils.escapeHTML(defaultFromDate)}">
                <button type="button" class="btn-clear-date" data-clear="pr-tungay" title="Xoá ngày">✕</button>
              </div>
            </div>
            <div class="form-group">
              <label for="pr-denngay">Áp dụng đến ngày (để trống = không giới hạn)</label>
              <div class="date-clear-wrap">
                <input type="text" id="pr-denngay" placeholder="Chọn ngày hoặc để trống" value="${Utils.escapeHTML(defaultToDate)}">
                <button type="button" class="btn-clear-date" data-clear="pr-denngay" title="Xoá ngày">✕</button>
              </div>
            </div>
          </div>

          <div class="form-group">
            <label for="pr-ghichu">Ghi chú</label>
            <input type="text" id="pr-ghichu" placeholder="Ghi chú thêm (không bắt buộc)" value="${Utils.escapeHTML((priceObj && priceObj.GhiChu) || '')}">
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-outline" id="btn-cancel-price-modal">Huỷ bỏ</button>
            <button type="submit" class="btn btn-primary" id="btn-save-price">${isEdit ? 'Lưu thay đổi' : 'Lưu bảng giá'}</button>
          </div>
        </form>
      </div>
    `;

    const closeModal = () => {
      this.destroyPickers();
      modal.classList.add('hidden');
    };
    document.getElementById('btn-close-price-modal').onclick = closeModal;
    document.getElementById('btn-cancel-price-modal').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    const moneyInput = document.getElementById('pr-dongia');
    moneyInput.addEventListener('input', () => {
      moneyInput.value = this.formatMoneyInput(moneyInput.value);
    });

    let fromBox = null;
    let toBox = null;
    const updateTimeSummary = () => {
      if (!isSlot || !fromBox || !toBox) return;
      const summaryEl = document.getElementById('time-range-summary');
      const fVal = fromBox.getValue();
      const tVal = toBox.getValue();
      if (!fVal || !tVal) {
        summaryEl.className = 'time-summary-bar';
        summaryEl.innerHTML = '<span>Nhập hoặc bấm chọn Giờ từ và Giờ đến (VD: 17:00 → 21:00)</span>';
        return;
      }
      const fMin = this.timeToMinutes(fVal);
      const tMin = this.timeToMinutes(tVal);
      if (fMin >= tMin) {
        summaryEl.className = 'time-summary-bar invalid';
        summaryEl.innerHTML = '<span>Giờ từ phải trước Giờ đến. Vui lòng điều chỉnh lại.</span>';
      } else {
        const diff = tMin - fMin;
        const hrs = Math.floor(diff / 60);
        const mins = diff % 60;
        const durText = (hrs > 0 ? hrs + ' giờ ' : '') + (mins > 0 ? mins + ' phút' : '');
        summaryEl.className = 'time-summary-bar';
        summaryEl.innerHTML = `<span>Khung giờ: <strong>${fVal} → ${tVal}</strong></span><span>Thời lượng: <strong>${durText.trim()}</strong></span>`;
      }
    };

    if (isSlot) {
      fromBox = this.initTimeBox('time-box-from', 'Giờ từ', (priceObj && priceObj.GioTu) || '', updateTimeSummary);
      toBox = this.initTimeBox('time-box-to', 'Giờ đến', (priceObj && priceObj.GioDen) || '', updateTimeSummary);
      updateTimeSummary();
    }

    if (typeof flatpickr !== 'undefined') {
      const fpFrom = flatpickr('#pr-tungay', { locale: 'vn', dateFormat: 'd/m/Y', allowInput: true, disableMobile: true });
      const fpTo = flatpickr('#pr-denngay', { locale: 'vn', dateFormat: 'd/m/Y', allowInput: true, disableMobile: true });
      this.pickers.push(fpFrom, fpTo);

      modal.querySelectorAll('.btn-clear-date').forEach(btn => {
        btn.addEventListener('click', () => {
          const targetId = btn.dataset.clear;
          if (targetId === 'pr-tungay') fpFrom.clear();
          if (targetId === 'pr-denngay') fpTo.clear();
        });
      });
    }

    document.getElementById('price-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const donGia = this.parseMoneyNumber(moneyInput.value);
      if (donGia === '' || donGia < 0) {
        Utils.showToast('Vui lòng nhập đơn giá thuê hợp lệ.', 'error');
        return;
      }

      const gioTu = isSlot ? fromBox.getValue() : '';
      const gioDen = isSlot ? toBox.getValue() : '';
      if (isSlot) {
        const fMin = this.timeToMinutes(gioTu);
        const tMin = this.timeToMinutes(gioDen);
        if (fMin === null || tMin === null) {
          Utils.showToast('Vui lòng nhập hoặc chọn đúng định dạng Giờ từ và Giờ đến (HH:mm).', 'error');
          return;
        }
        if (fMin >= tMin) {
          Utils.showToast('Giờ từ phải trước Giờ đến.', 'error');
          return;
        }
      }

      const btn = document.getElementById('btn-save-price');
      btn.disabled = true;
      btn.textContent = 'Đang lưu...';

      try {
        const priceData = {
          MaGiaSan: isEdit ? priceObj.MaGiaSan : '',
          MaSan: maSan,
          LoaiGia: loaiGia,
          TenSan: document.getElementById('pr-tensan').value.trim(),
          DonGiaThue: donGia,
          GioTu: gioTu,
          GioDen: gioDen,
          ApDungTuNgay: document.getElementById('pr-tungay').value.trim(),
          ApDungDenNgay: document.getElementById('pr-denngay').value.trim(),
          GhiChu: document.getElementById('pr-ghichu').value.trim()
        };

        const res = await SyncUI.run(isEdit ? 'Đang cập nhật bảng giá...' : 'Đang thêm bảng giá...', () =>
          API.post('saveCourtPrice', { price: priceData }, { showProgress: false })
        );
        if (!res) return;

        if (res.success) {
          Utils.showToast(res.message, 'success');
          closeModal();

          if (isEdit) {
            const oldCard = document.querySelector(`.price-item-card[data-price-id="${priceData.MaGiaSan}"]`);
            const newCard = this.createPriceCardElement(priceData);
            if (oldCard) {
              oldCard.replaceWith(newCard);
              SyncUI.flashUpdated(newCard);
            }
          } else {
            const createdPrice = { ...priceData, MaGiaSan: res.data.MaGiaSan };
            const bodyEl = document.getElementById(isSlot ? 'slot-prices-body' : 'base-prices-body');
            if (bodyEl) {
              const emptyEl = bodyEl.querySelector('.price-empty');
              if (emptyEl) emptyEl.remove();
              let grid = bodyEl.querySelector('.price-cards-grid');
              if (!grid) {
                grid = document.createElement('div');
                grid.className = 'price-cards-grid';
                bodyEl.appendChild(grid);
              }
              const newCard = this.createPriceCardElement(createdPrice);
              grid.prepend(newCard);
              SyncUI.flashAdded(newCard);
            }
          }
        } else {
          Utils.showToast(res.message || 'Không thể lưu bảng giá.', 'error');
        }
      } catch (err) {
        Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = isEdit ? 'Lưu thay đổi' : 'Lưu bảng giá';
      }
    });

    modal.classList.remove('hidden');
  },

  confirmDeletePrice(maSan, maGiaSan, tenSan, isSlot) {
    Students.showConfirmModal({
      title: 'Xác nhận xoá bảng giá',
      message: `Bạn có chắc muốn xoá bảng giá <strong>${Utils.escapeHTML(tenSan)}</strong> (<span class="code-badge">${Utils.escapeHTML(maGiaSan)}</span>)?`,
      confirmText: 'Xoá bảng giá',
      variant: 'danger',
      onConfirm: async () => {
        try {
          const res = await SyncUI.run('Đang xoá bảng giá...', () =>
            API.post('deleteCourtPrice', { maGiaSan }, { showProgress: false })
          );
          if (!res) return;

          if (res.success) {
            Utils.showToast(res.message, 'success');
            delete this.currentPricesMap[maGiaSan];
            const card = document.querySelector(`.price-item-card[data-price-id="${maGiaSan}"]`);
            SyncUI.animateDelete(card, () => {
              const bodyEl = document.getElementById(isSlot ? 'slot-prices-body' : 'base-prices-body');
              if (bodyEl && !bodyEl.querySelector('.price-item-card')) {
                bodyEl.innerHTML = `<div class="price-empty">${isSlot ? 'Chưa có bảng giá theo khung giờ nào cho sân này.' : 'Chưa có bảng giá cơ bản nào cho sân này.'}</div>`;
              }
            });
          } else {
            Utils.showToast(res.message || 'Xoá thất bại.', 'error');
          }
        } catch (err) {
          Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
        }
      }
    });
  }
};