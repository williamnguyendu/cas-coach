/**
 * students.js - Quản lý Học viên (Lọc Tạm khoá, Giữ trang khi F5, Số dư ví bấm mở lịch sử giao dịch,
 * Lazy-Loading, Popup xác nhận, Reset số lần sai, Mở khoá, SyncUI, Phí huấn luyện áp dụng & Thành tích học viên)
 */
const Students = {
  state: {
    page: 1,
    pageSize: 30,
    search: '',
    status: '',
    total: 0,
    totalPages: 1
  },
  addressCache: null,
  searchTimer: null,
  cropper: null,
  datePicker: null,
  pendingAvatarBase64: null,
  removeAvatarFlag: false,

  normalizeVN(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim();
  },

  formatMoney(val) {
    const num = Number(String(val || '0').replace(/[^\d.-]/g, '')) || 0;
    return num.toLocaleString('vi-VN') + ' ₫';
  },

  getStatusClass(status) {
    if (status === 'Đang hoạt động') return 'active';
    if (status === 'Tạm khoá') return 'locked';
    return 'inactive';
  },

  renderInlineLoaderHtml(message = 'Đang tải dữ liệu...', showSkeleton = true) {
    const skeletonHtml = showSkeleton
      ? `
        <div class="skeleton-list">
          <div class="skeleton-bar" style="width:100%;"></div>
          <div class="skeleton-bar" style="width:92%;"></div>
          <div class="skeleton-bar" style="width:96%;"></div>
          <div class="skeleton-bar" style="width:85%;"></div>
        </div>
      `
      : '';
    return `
      <div class="inline-loader-box">
        <div class="inline-loader-label">${Utils.escapeHTML(message)}</div>
        <div class="inline-progress-track">
          <div class="inline-progress-fill"></div>
        </div>
        ${skeletonHtml}
      </div>
    `;
  },

  showConfirmModal({ title, message, confirmText = 'Xác nhận', variant = 'danger', onConfirm }) {
    let modal = document.getElementById('cas-confirm-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-confirm-modal';
      modal.className = 'modal-overlay hidden';
      modal.innerHTML = `
        <div class="modal-card">
          <div class="confirm-modal-body">
            <div class="confirm-icon-circle" id="cas-confirm-icon"></div>
            <h3 class="confirm-title" id="cas-confirm-title"></h3>
            <p class="confirm-desc" id="cas-confirm-desc"></p>
            <div class="confirm-actions">
              <button type="button" class="btn btn-outline" id="cas-confirm-cancel">Huỷ bỏ</button>
              <button type="button" class="btn" id="cas-confirm-ok"></button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    const iconEl = document.getElementById('cas-confirm-icon');
    const okBtn = document.getElementById('cas-confirm-ok');
    const cancelBtn = document.getElementById('cas-confirm-cancel');

    if (variant === 'info') {
      iconEl.className = 'confirm-icon-circle info';
      iconEl.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`;
      okBtn.className = 'btn btn-primary';
    } else {
      iconEl.className = 'confirm-icon-circle';
      iconEl.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`;
      okBtn.className = 'btn btn-danger-solid';
    }

    document.getElementById('cas-confirm-title').textContent = title;
    document.getElementById('cas-confirm-desc').innerHTML = message;
    okBtn.textContent = confirmText;
    okBtn.disabled = false;

    const closeModal = () => modal.classList.add('hidden');
    cancelBtn.onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    okBtn.onclick = async () => {
      okBtn.disabled = true;
      okBtn.textContent = 'Đang xử lý...';
      try {
        await onConfirm();
      } finally {
        closeModal();
      }
    };

    modal.classList.remove('hidden');
  },

  /* =========================================================
     1. LAZY-LOAD & CACHE 4 FILE DANH MỤC ĐỊA CHỈ
  ========================================================= */
  async loadAddressData() {
    if (this.addressCache) return this.addressCache;

    const fetchLines = async (path) => {
      try {
        const res = await fetch(path);
        if (!res.ok) return [];
        const text = await res.text();
        return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      } catch (_) {
        return [];
      }
    };

    const [tinhMoi, xaMoiRaw, tinhCu, quanCuRaw] = await Promise.all([
      fetchLines('assets/data/DS_TinhThanh.txt'),
      fetchLines('assets/data/DS_XaPhuong.txt'),
      fetchLines('assets/data/DS_TinhThanhCu.txt'),
      fetchLines('assets/data/DS_QuanHuyenCu.text')
    ]);

    const parsePaired = (lines) => {
      const map = {};
      lines.forEach(line => {
        const parts = line.split('|');
        if (parts.length >= 2) {
          const parent = parts[0].trim();
          const child = parts[1].trim();
          if (!map[parent]) map[parent] = [];
          map[parent].push(child);
        }
      });
      return map;
    };

    this.addressCache = {
      tinhMoi,
      xaMoiMap: parsePaired(xaMoiRaw),
      tinhCu,
      quanCuMap: parsePaired(quanCuRaw)
    };
    return this.addressCache;
  },

  /* =========================================================
     2. COMPONENT TÌM KIẾM & CHỌN ĐỊA CHỈ
  ========================================================= */
  initSearchableCombo(containerId, items, initialValue, placeholder, onChange) {
    const host = document.getElementById(containerId);
    if (!host) return null;

    let currentItems = Array.isArray(items) ? items.slice() : [];
    let selectedValue = initialValue || '';

    host.innerHTML = `
      <div class="combo-box">
        <div class="combo-input-wrap">
          <input type="text" class="combo-input" autocomplete="off"
            placeholder="${Utils.escapeHTML(placeholder)}"
            value="${Utils.escapeHTML(selectedValue)}">
          <svg class="combo-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="6 9 12 15 18 9"/></svg>
        </div>
        <div class="combo-dropdown hidden"></div>
      </div>
    `;

    const box = host.querySelector('.combo-box');
    const input = host.querySelector('.combo-input');
    const dropdown = host.querySelector('.combo-dropdown');

    const renderOptions = (keyword = '') => {
      const q = this.normalizeVN(keyword);
      const filtered = q
        ? currentItems.filter(it => this.normalizeVN(it).includes(q))
        : currentItems;

      if (!filtered.length) {
        dropdown.innerHTML = `<div class="combo-empty">Không tìm thấy địa chỉ phù hợp</div>`;
        return;
      }

      dropdown.innerHTML = filtered.slice(0, 80).map(it => {
        const isSel = it === selectedValue ? 'selected' : '';
        return `<div class="combo-option ${isSel}" data-val="${Utils.escapeHTML(it)}">${Utils.escapeHTML(it)}</div>`;
      }).join('');

      dropdown.querySelectorAll('.combo-option').forEach(opt => {
        opt.addEventListener('mousedown', (e) => {
          e.preventDefault();
          selectedValue = opt.dataset.val;
          input.value = selectedValue;
          closeDropdown();
          if (typeof onChange === 'function') onChange(selectedValue);
        });
      });
    };

    const openDropdown = () => {
      box.classList.add('open');
      dropdown.classList.remove('hidden');
      renderOptions(input.value === selectedValue ? '' : input.value);
    };

    const closeDropdown = () => {
      box.classList.remove('open');
      dropdown.classList.add('hidden');
    };

    input.addEventListener('focus', openDropdown);
    input.addEventListener('click', openDropdown);
    input.addEventListener('input', () => {
      selectedValue = input.value.trim();
      box.classList.add('open');
      dropdown.classList.remove('hidden');
      renderOptions(input.value);
      if (!selectedValue && typeof onChange === 'function') onChange('');
    });
    input.addEventListener('blur', () => {
      setTimeout(closeDropdown, 140);
    });

    return {
      getValue: () => input.value.trim(),
      setOptions: (newItems, newValue = '') => {
        currentItems = Array.isArray(newItems) ? newItems.slice() : [];
        selectedValue = newValue || '';
        input.value = selectedValue;
      }
    };
  },

  /* =========================================================
     3. TRANG DANH SÁCH HỌC VIÊN
  ========================================================= */
  renderListPage() {
    if (this.datePicker) { this.datePicker.destroy(); this.datePicker = null; }
    Layout.setHash('students');
    const container = document.getElementById('main-content');
    document.getElementById('page-title').textContent = 'Quản lý học viên';

    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-toolbar">
          <div class="toolbar-filters">
            <div class="search-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="student-search" class="search-input"
                placeholder="Tìm mã HV, họ tên, biệt danh, SĐT..." value="${Utils.escapeHTML(this.state.search)}">
            </div>

            <div class="status-segment" id="student-status-segment" role="group" aria-label="Lọc trạng thái">
              <button type="button" class="seg-btn ${this.state.status === '' ? 'active' : ''}" data-status="">
                <span class="seg-dot all"></span><span>Tất cả</span>
              </button>
              <button type="button" class="seg-btn ${this.state.status === 'Đang hoạt động' ? 'active' : ''}" data-status="Đang hoạt động">
                <span class="seg-dot on"></span><span>Đang hoạt động</span>
              </button>
              <button type="button" class="seg-btn ${this.state.status === 'Tạm khoá' ? 'active' : ''}" data-status="Tạm khoá">
                <span class="seg-dot locked"></span><span>Tạm khoá</span>
              </button>
              <button type="button" class="seg-btn ${this.state.status === 'Ngừng hoạt động' ? 'active' : ''}" data-status="Ngừng hoạt động">
                <span class="seg-dot off"></span><span>Ngừng hoạt động</span>
              </button>
            </div>
          </div>
          <button type="button" id="btn-add-student" class="btn btn-primary">+ Thêm học viên</button>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Mã học viên</th>
                <th>Ảnh đại diện</th>
                <th>Tên học viên</th>
                <th>Biệt danh</th>
                <th>Số dư ví</th>
                <th>Trạng thái</th>
                <th style="width:140px;">Thao tác</th>
              </tr>
            </thead>
            <tbody id="students-tbody">
              <tr class="loading-row"><td colspan="7">${this.renderInlineLoaderHtml('Đang tải danh sách học viên...')}</td></tr>
            </tbody>
          </table>
        </div>

        <div class="pagination-bar" id="students-pagination"></div>
      </div>
    `;

    document.getElementById('btn-add-student').addEventListener('click', () => this.renderFormPage('create'));

    document.getElementById('student-search').addEventListener('input', (e) => {
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(() => {
        this.state.search = e.target.value.trim();
        this.state.page = 1;
        this.fetchList();
      }, 350);
    });

    document.querySelectorAll('#student-status-segment .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#student-status-segment .seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.state.status = btn.dataset.status;
        this.state.page = 1;
        this.fetchList();
      });
    });

    this.fetchList();
  },

  async fetchList() {
    const tbody = document.getElementById('students-tbody');
    if (!tbody) return;

    tbody.innerHTML = `<tr class="loading-row"><td colspan="7">${this.renderInlineLoaderHtml('Đang tải danh sách học viên...')}</td></tr>`;

    try {
      const res = await API.post('listStudents', {
        page: this.state.page,
        pageSize: this.state.pageSize,
        search: this.state.search,
        status: this.state.status
      });

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải danh sách học viên.', 'error');
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:30px;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải dữ liệu.')}</td></tr>`;
        return;
      }

      const { items, pagination } = res.data;
      this.state.page = pagination.page;
      this.state.total = pagination.total;
      this.state.totalPages = pagination.totalPages;

      if (!items.length) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:36px;color:#64748b;">Chưa có học viên nào phù hợp.</td></tr>`;
      } else {
        tbody.innerHTML = items.map(st => {
          const safeId = Utils.escapeHTML(st.MaHocVien);
          const safeName = Utils.escapeHTML(st.TenHocVien);
          const safeNick = Utils.escapeHTML(st.BietDanh || '—');
          const safeWallet = Utils.escapeHTML(this.formatMoney(st.SoDuVi));
          const statusCls = this.getStatusClass(st.TrangThaiHocVien);
          const initial = (st.TenHocVien || 'HV').trim().charAt(0).toUpperCase();
          const avatarHtml = st.HinhAnhDaiDien
            ? `<img class="student-thumb" src="${Utils.escapeHTML(st.HinhAnhDaiDien)}" alt="${safeName}" loading="lazy">`
            : `<span class="student-thumb">${Utils.escapeHTML(initial)}</span>`;

          return `
            <tr data-id="${safeId}">
              <td><span class="code-badge">${safeId}</span></td>
              <td>${avatarHtml}</td>
              <td><strong>${safeName}</strong></td>
              <td>${safeNick}</td>
              <td><span class="wallet-amount">${safeWallet}</span></td>
              <td><span class="status-pill ${statusCls}">${Utils.escapeHTML(st.TrangThaiHocVien)}</span></td>
              <td>
                <div class="row-actions">
                  <button type="button" class="btn btn-outline btn-sm btn-edit-st" data-id="${safeId}">Sửa</button>
                  <button type="button" class="btn btn-danger-soft btn-sm btn-del-st" data-id="${safeId}" data-name="${safeName}">Xoá</button>
                </div>
              </td>
            </tr>
          `;
        }).join('');

        tbody.querySelectorAll('tr[data-id]').forEach(tr => {
          tr.addEventListener('click', (e) => {
            if (e.target.closest('button')) return;
            this.renderDetailPage(tr.dataset.id);
          });
        });

        tbody.querySelectorAll('.btn-edit-st').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.renderFormPage('edit', btn.dataset.id);
          });
        });

        tbody.querySelectorAll('.btn-del-st').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.confirmDelete(btn.dataset.id, btn.dataset.name);
          });
        });
      }

      this.renderPagination();
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi tải dữ liệu.', 'error');
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:30px;color:#dc2626;">Không thể tải danh sách học viên.</td></tr>`;
    }
  },

  renderPagination() {
    const bar = document.getElementById('students-pagination');
    if (!bar) return;
    const { page, totalPages, total, pageSize } = this.state;
    const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const to = Math.min(total, page * pageSize);

    bar.innerHTML = `
      <div>Hiển thị <strong>${from}–${to}</strong> trên tổng <strong>${total}</strong> học viên</div>
      <div class="pagination-controls">
        <button type="button" class="btn btn-outline btn-sm" id="pg-prev" ${page <= 1 ? 'disabled' : ''}>← Trước</button>
        <span>Trang <strong>${page}</strong> / ${totalPages}</span>
        <button type="button" class="btn btn-outline btn-sm" id="pg-next" ${page >= totalPages ? 'disabled' : ''}>Sau →</button>
      </div>
    `;

    document.getElementById('pg-prev').addEventListener('click', () => {
      if (this.state.page > 1) { this.state.page--; this.fetchList(); }
    });
    document.getElementById('pg-next').addEventListener('click', () => {
      if (this.state.page < this.state.totalPages) { this.state.page++; this.fetchList(); }
    });
  },

  /* =========================================================
     4. TRANG CHI TIẾT HỌC VIÊN (VÍ ĐIỆN TỬ, PHÍ ÁP DỤNG & THÀNH TÍCH)
  ========================================================= */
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
      const w = res.data.wallet;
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
          ${w ? `
            <div class="stat-card wallet-card-clickable" id="btn-open-student-wallet" style="min-width:230px;margin:0;" title="Bấm để xem lịch sử giao dịch và cộng/trừ số dư ví">
              <small>SỐ DƯ VÍ ĐIỆN TỬ</small>
              <strong style="color:var(--primary);">${this.formatMoney(w.SoDuVi)}</strong>
              <div style="font-size:12px;color:#64748b;margin-top:4px;">Cập nhật: ${Utils.escapeHTML(w.NgayGioCapNhatCuoi || '—')}</div>
              <span class="wallet-card-link">Xem giao dịch ví →</span>
            </div>
          ` : ''}
        </section>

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

        <!-- Vùng hiển thị mục Phí huấn luyện áp dụng -->
        <div id="student-fees-host"></div>

        <!-- Vùng hiển thị mục Thành tích học viên -->
        <div id="student-achievements-host"></div>
      `;

      const heroEl = container.querySelector('.detail-hero');
      if (flashMode === 'added') SyncUI.flashAdded(heroEl);
      else if (flashMode === 'updated') SyncUI.flashUpdated(heroEl);

      document.getElementById('btn-back-st-list').addEventListener('click', () => this.renderListPage());
      document.getElementById('btn-detail-edit').addEventListener('click', () => this.renderFormPage('edit', st.MaHocVien));
      document.getElementById('btn-detail-del').addEventListener('click', () => this.confirmDelete(st.MaHocVien, st.TenHocVien));

      const walletBox = document.getElementById('btn-open-student-wallet');
      if (walletBox && typeof Wallet !== 'undefined') {
        walletBox.addEventListener('click', () => Wallet.renderPage(st.MaHocVien));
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

      // Khởi tạo & tải mục Phí huấn luyện áp dụng
      if (typeof StudentFees !== 'undefined') {
        StudentFees.mountSection(st.MaHocVien);
      }

      // Khởi tạo & tải mục Thành tích học viên ngay trong trang chi tiết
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
  },

  /* =========================================================
     5. FORM THÊM MỚI & CHỈNH SỬA HỌC VIÊN
  ========================================================= */
  generateStrongPassword() {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    const digits = '23456789';
    let pass = '';
    for (let i = 0; i < 6; i++) pass += letters[Math.floor(Math.random() * letters.length)];
    for (let i = 0; i < 4; i++) pass += digits[Math.floor(Math.random() * digits.length)];
    return pass.split('').sort(() => Math.random() - 0.5).join('');
  },

  async renderFormPage(mode, maHocVien = '') {
    if (this.datePicker) { this.datePicker.destroy(); this.datePicker = null; }
    const isEdit = mode === 'edit';
    Layout.setHash(isEdit ? 'students/edit/' + encodeURIComponent(maHocVien) : 'students/create');

    const container = document.getElementById('main-content');
    document.getElementById('page-title').textContent = isEdit ? 'Chỉnh sửa học viên' : 'Thêm mới học viên';
    container.innerHTML = `<div class="panel-card">${this.renderInlineLoaderHtml('Đang chuẩn bị biểu mẫu...')}</div>`;

    this.pendingAvatarBase64 = null;
    this.removeAvatarFlag = false;

    const [addrData, detailRes] = await Promise.all([
      this.loadAddressData(),
      isEdit ? API.post('getStudentDetail', { maHocVien }) : Promise.resolve(null)
    ]);

    if (isEdit && (!detailRes || !detailRes.success)) {
      Utils.showToast((detailRes && detailRes.message) || 'Không tải được dữ liệu học viên.', 'error');
      this.renderListPage();
      return;
    }

    const st = isEdit ? detailRes.data.student : {
      GioiTinh: 'Nam',
      TrangThaiHocVien: 'Đang hoạt động'
    };
    const defaultPass = isEdit ? '' : this.generateStrongPassword();
    const isActive = st.TrangThaiHocVien !== 'Ngừng hoạt động';

    const avatarPreviewHtml = st.HinhAnhDaiDien
      ? `<img src="${Utils.escapeHTML(st.HinhAnhDaiDien)}" alt="Avatar">`
      : `<span>HV</span>`;

    container.innerHTML = `
      <div class="form-page-header">
        <button type="button" id="btn-form-back" class="btn btn-outline">← Quay lại</button>
        <h2 style="font-size:19px;">
          ${isEdit ? 'Cập nhật: ' + Utils.escapeHTML(st.MaHocVien) : 'Tạo hồ sơ học viên mới'}
        </h2>
      </div>

      <form id="student-form">
        <div class="form-section">
          <h3 class="form-section-title">Ảnh đại diện &amp; Trạng thái</h3>
          <div class="form-grid-2" style="align-items:center;">
            <div class="avatar-upload-box">
              <div class="avatar-preview-lg" id="st-avatar-preview">${avatarPreviewHtml}</div>
              <div class="avatar-controls">
                <input type="file" id="st-avatar-input" accept="image/*" class="hidden">
                <div class="avatar-btn-group">
                  <button type="button" class="btn btn-secondary btn-sm" id="btn-choose-avatar">Chọn &amp; Cắt ảnh</button>
                  <button type="button" class="btn btn-danger-soft btn-sm" id="btn-remove-avatar">Xoá ảnh</button>
                </div>
              </div>
            </div>

            <div class="form-group">
              <label>Trạng thái học viên</label>
              <div class="switch-row">
                <label class="switch">
                  <input type="checkbox" id="st-status-toggle" ${isActive ? 'checked' : ''}>
                  <span class="slider"></span>
                </label>
                <strong id="st-status-label">${isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'}</strong>
              </div>
            </div>
          </div>
        </div>

        <div class="form-section">
          <h3 class="form-section-title">Thông tin cơ bản</h3>
          <div class="form-grid-3">
            <div class="form-group">
              <label for="st-ten">Tên học viên <span class="req">*</span></label>
              <input type="text" id="st-ten" value="${Utils.escapeHTML(st.TenHocVien || '')}" required>
            </div>
            <div class="form-group">
              <label for="st-bietdanh">Biệt danh</label>
              <input type="text" id="st-bietdanh" value="${Utils.escapeHTML(st.BietDanh || '')}">
            </div>
            <div class="form-group">
              <label for="st-sdt">Số điện thoại <span class="req">*</span></label>
              <input type="text" id="st-sdt" inputmode="tel" placeholder="VD: 0901234567" value="${Utils.escapeHTML(st.SoDienThoai || '')}" required>
            </div>
            <div class="form-group">
              <label for="st-ngaysinh">Ngày sinh</label>
              <div class="date-input-wrap">
                <input type="text" id="st-ngaysinh" placeholder="Chọn hoặc nhập ngày sinh" value="${Utils.escapeHTML(st.NgaySinh || '')}">
                <svg class="date-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              </div>
            </div>
            <div class="form-group">
              <label for="st-gioitinh">Giới tính</label>
              <select id="st-gioitinh">
                <option value="Nam" ${st.GioiTinh !== 'Nữ' ? 'selected' : ''}>Nam</option>
                <option value="Nữ" ${st.GioiTinh === 'Nữ' ? 'selected' : ''}>Nữ</option>
              </select>
            </div>
            <div class="form-group">
              <label for="st-nghenghiep">Nghề nghiệp</label>
              <input type="text" id="st-nghenghiep" value="${Utils.escapeHTML(st.NgheNghiep || '')}">
            </div>
            <div class="form-group">
              <label for="st-email">Email</label>
              <input type="email" id="st-email" placeholder="hocvien@domain.com" value="${Utils.escapeHTML(st.Email || '')}">
            </div>
          </div>
        </div>

        <div class="form-section">
          <h3 class="form-section-title">Thông tin địa chỉ</h3>
          <div class="form-grid-3">
            <div class="form-group">
              <label>Tỉnh / Thành phố (Sau sáp nhập)</label>
              <div id="combo-tinh-moi"></div>
            </div>
            <div class="form-group">
              <label>Phường / Xã (Sau sáp nhập)</label>
              <div id="combo-xa-moi"></div>
            </div>
            <div class="form-group">
              <label for="st-diachi-cuthe">Số nhà, đường, khu dân cư</label>
              <input type="text" id="st-diachi-cuthe" placeholder="Nhập địa chỉ cụ thể" value="${Utils.escapeHTML(st.DiaChiCuThe || '')}">
            </div>
            <div class="form-group">
              <label>Tỉnh / TP (Theo địa giới cũ)</label>
              <div id="combo-tinh-cu"></div>
            </div>
            <div class="form-group">
              <label>Quận / Huyện (Theo địa giới cũ)</label>
              <div id="combo-quan-cu"></div>
            </div>
          </div>
        </div>

        <div class="form-section-account">
          <h3 class="form-section-title">
            <span class="account-title-badge">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </span>
            <span>Tài khoản đăng nhập dành cho học viên</span>
            <span class="account-tag">Bảo mật</span>
          </h3>
          <div class="form-grid-2">
            <div class="form-group">
              <label for="st-username">Tên đăng nhập <span class="req">*</span></label>
              <input type="text" id="st-username" placeholder="VD: nguyenvana" value="${Utils.escapeHTML(st.TenDangNhap || '')}" required>
            </div>
            <div class="form-group">
              <label for="st-password">${isEdit ? 'Mật khẩu mới (để trống nếu không đổi)' : 'Mật khẩu (tự sinh theo quy tắc, có thể sửa)'}</label>
              <div class="input-with-btn">
                <input type="text" id="st-password" value="${Utils.escapeHTML(defaultPass)}" placeholder="Tối thiểu 8 ký tự, gồm chữ và số">
                <button type="button" class="btn btn-outline btn-sm" id="btn-gen-pass">Sinh mã</button>
              </div>
            </div>
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:10px;">
          <button type="button" id="btn-form-cancel" class="btn btn-outline">Huỷ bỏ</button>
          <button type="submit" id="btn-form-save" class="btn btn-primary">
            ${isEdit ? 'Lưu thay đổi' : 'Tạo học viên'}
          </button>
        </div>
      </form>
    `;

    if (typeof flatpickr !== 'undefined') {
      this.datePicker = flatpickr('#st-ngaysinh', {
        locale: 'vn',
        dateFormat: 'd/m/Y',
        allowInput: true,
        disableMobile: true,
        maxDate: 'today'
      });
    }

    const comboXaMoi = this.initSearchableCombo(
      'combo-xa-moi',
      addrData.xaMoiMap[st.DiaChiTinhThanh] || [],
      st.DiaChiXaPhuong || '',
      'Gõ để tìm Phường / Xã...'
    );
    const comboTinhMoi = this.initSearchableCombo(
      'combo-tinh-moi',
      addrData.tinhMoi,
      st.DiaChiTinhThanh || '',
      'Gõ để tìm Tỉnh / Thành phố...',
      (selectedTinh) => {
        comboXaMoi.setOptions(addrData.xaMoiMap[selectedTinh] || [], '');
      }
    );

    const comboQuanCu = this.initSearchableCombo(
      'combo-quan-cu',
      addrData.quanCuMap[st.DiaChiTinhTPCu] || [],
      st.DiaChiQuanHuyenCu || '',
      'Gõ để tìm Quận / Huyện cũ...'
    );
    const comboTinhCu = this.initSearchableCombo(
      'combo-tinh-cu',
      addrData.tinhCu,
      st.DiaChiTinhTPCu || '',
      'Gõ để tìm Tỉnh / TP cũ...',
      (selectedTinhCu) => {
        comboQuanCu.setOptions(addrData.quanCuMap[selectedTinhCu] || [], '');
      }
    );

    const goBack = () => isEdit ? this.renderDetailPage(maHocVien) : this.renderListPage();
    document.getElementById('btn-form-back').addEventListener('click', goBack);
    document.getElementById('btn-form-cancel').addEventListener('click', goBack);

    const toggle = document.getElementById('st-status-toggle');
    toggle.addEventListener('change', () => {
      document.getElementById('st-status-label').textContent = toggle.checked ? 'Đang hoạt động' : 'Ngừng hoạt động';
    });

    document.getElementById('btn-gen-pass').addEventListener('click', () => {
      document.getElementById('st-password').value = this.generateStrongPassword();
    });

    this.bindAvatarCropEvents();

    document.getElementById('student-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await this.submitStudentForm(isEdit, maHocVien, {
        tinhMoi: comboTinhMoi.getValue(),
        xaMoi: comboXaMoi.getValue(),
        tinhCu: comboTinhCu.getValue(),
        quanCu: comboQuanCu.getValue()
      });
    });
  },

  bindAvatarCropEvents() {
    const fileInput = document.getElementById('st-avatar-input');
    const preview = document.getElementById('st-avatar-preview');
    const cropModal = document.getElementById('crop-modal');
    const cropImg = document.getElementById('crop-image-target');

    document.getElementById('btn-choose-avatar').addEventListener('click', () => fileInput.click());

    document.getElementById('btn-remove-avatar').addEventListener('click', () => {
      this.pendingAvatarBase64 = null;
      this.removeAvatarFlag = true;
      fileInput.value = '';
      preview.innerHTML = '<span>HV</span>';
      Utils.showToast('Ảnh sẽ được xoá khi bạn bấm Lưu.', 'info');
    });

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (ev) => {
        cropImg.src = ev.target.result;
        cropModal.classList.remove('hidden');
        if (this.cropper) this.cropper.destroy();
        this.cropper = new Cropper(cropImg, {
          aspectRatio: 1,
          viewMode: 1,
          autoCropArea: 0.9
        });
      };
      reader.readAsDataURL(file);
    });

    const closeCrop = () => {
      cropModal.classList.add('hidden');
      if (this.cropper) { this.cropper.destroy(); this.cropper = null; }
      fileInput.value = '';
    };

    document.getElementById('btn-close-crop').onclick = closeCrop;
    document.getElementById('btn-cancel-crop').onclick = closeCrop;
    document.getElementById('btn-apply-crop').onclick = () => {
      if (!this.cropper) return;
      const canvas = this.cropper.getCroppedCanvas({ width: 400, height: 400 });
      this.pendingAvatarBase64 = canvas.toDataURL('image/jpeg', 0.85);
      this.removeAvatarFlag = false;
      preview.innerHTML = `<img src="${this.pendingAvatarBase64}" alt="Avatar đã cắt">`;
      closeCrop();
    };
  },

  async submitStudentForm(isEdit, maHocVien, addrValues) {
    const email = document.getElementById('st-email').value.trim();
    const username = document.getElementById('st-username').value.trim();
    const pass = document.getElementById('st-password').value;

    if (!username) {
      Utils.showToast('Tên đăng nhập là thông tin bắt buộc.', 'error');
      return;
    }
    if (email && !Utils.isValidEmail(email)) {
      Utils.showToast('Email không đúng định dạng.', 'error');
      return;
    }
    if (pass && !Utils.isValidPassword(pass)) {
      Utils.showToast('Mật khẩu phải tối thiểu 8 ký tự, gồm cả chữ và số.', 'error');
      return;
    }

    const student = {
      MaHocVien: maHocVien,
      TenHocVien: document.getElementById('st-ten').value.trim(),
      BietDanh: document.getElementById('st-bietdanh').value.trim(),
      NgaySinh: document.getElementById('st-ngaysinh').value.trim(),
      NgheNghiep: document.getElementById('st-nghenghiep').value.trim(),
      GioiTinh: document.getElementById('st-gioitinh').value,
      SoDienThoai: document.getElementById('st-sdt').value.trim(),
      DiaChiTinhThanh: addrValues.tinhMoi,
      DiaChiXaPhuong: addrValues.xaMoi,
      DiaChiCuThe: document.getElementById('st-diachi-cuthe').value.trim(),
      DiaChiTinhTPCu: addrValues.tinhCu,
      DiaChiQuanHuyenCu: addrValues.quanCu,
      Email: email,
      TenDangNhap: username,
      MatKhau: pass,
      TrangThaiHocVien: document.getElementById('st-status-toggle').checked ? 'Đang hoạt động' : 'Ngừng hoạt động'
    };

    const btn = document.getElementById('btn-form-save');
    btn.disabled = true;
    btn.textContent = 'Đang lưu...';

    try {
      const action = isEdit ? 'updateStudent' : 'createStudent';
      const res = await SyncUI.run(isEdit ? 'Đang cập nhật học viên...' : 'Đang tạo học viên...', () =>
        API.post(action, {
          student,
          avatarBase64: this.pendingAvatarBase64,
          removeAvatar: this.removeAvatarFlag
        }, { showProgress: false })
      );
      if (!res) return;

      if (res.success) {
        Utils.showToast(res.message, 'success');
        const targetId = isEdit ? maHocVien : res.data.MaHocVien;
        this.renderDetailPage(targetId, isEdit ? 'updated' : 'added');
      } else {
        Utils.showToast(res.message || 'Lưu thất bại.', 'error');
      }
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = isEdit ? 'Lưu thay đổi' : 'Tạo học viên';
    }
  },

  confirmDelete(maHocVien, tenHocVien) {
    this.showConfirmModal({
      title: 'Xác nhận xoá học viên',
      message: `Bạn có chắc muốn xoá học viên <strong>${Utils.escapeHTML(tenHocVien)}</strong> (<span class="code-badge">${Utils.escapeHTML(maHocVien)}</span>)?<br>Thao tác này không thể hoàn tác.`,
      confirmText: 'Xoá học viên',
      variant: 'danger',
      onConfirm: async () => {
        try {
          const res = await SyncUI.run('Đang xoá học viên...', () =>
            API.post('deleteStudent', { maHocVien }, { showProgress: false })
          );
          if (!res) return;

          if (res.success) {
            Utils.showToast(res.message, 'success');
            const tr = document.querySelector(`#students-tbody tr[data-id="${maHocVien}"]`);
            if (tr) {
              SyncUI.animateDelete(tr, () => {
                this.state.total = Math.max(0, this.state.total - 1);
                this.renderPagination();
              });
            } else {
              this.renderListPage();
            }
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