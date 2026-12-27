/**
 * achievements.js - Quản lý Thành tích học viên (Sheet: HocVien-ThanhTich)
 * - Gắn trực tiếp vào trang Chi tiết học viên
 * - Tìm kiếm, lọc NoiDungThamGia, phân trang 30 dòng, sắp xếp NgayThamGia giảm dần
 * - Hỗ trợ Crop/Thay thế/Xoá ảnh kỷ niệm & Cập nhật tại chỗ với SyncUI
 */
const Achievements = {
  CATEGORIES: [
    'Đôi Nam Nữ',
    'Đôi Nam',
    'Đôi Nữ',
    'Đôi Hổn Hợp',
    'Đơn Nam',
    'Đơn Nữ',
    'Đơn Hồn Hợp'
  ],
  state: {
    maHocVien: '',
    page: 1,
    pageSize: 30,
    search: '',
    category: '',
    total: 0,
    totalPages: 1
  },
  searchTimer: null,
  datePicker: null,
  cropper: null,
  pendingImageBase64: null,
  removeImageFlag: false,

  destroyPicker() {
    if (this.datePicker) {
      this.datePicker.destroy();
      this.datePicker = null;
    }
  },

  /**
   * Gắn khối Thành tích học viên vào cuối trang Chi tiết học viên
   */
  mountSection(maHocVien) {
    this.destroyPicker();
    this.state = {
      maHocVien,
      page: 1,
      pageSize: 30,
      search: '',
      category: '',
      total: 0,
      totalPages: 1
    };

    const host = document.getElementById('student-achievements-host');
    if (!host) return;

    host.innerHTML = `
      <section class="panel-card achievements-section">
        <div class="ach-header-bar">
          <div class="ach-title-wrap">
            <span class="ach-icon-badge">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/>
                <path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/>
                <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/>
                <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>
              </svg>
            </span>
            <div>
              <h3>Thành tích học viên</h3>
            </div>
          </div>
          <button type="button" id="btn-add-achievement" class="btn btn-primary btn-sm">+ Thêm thành tích</button>
        </div>

        <div class="panel-toolbar" style="padding:14px 20px;">
          <div class="toolbar-filters">
            <div class="search-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="ach-search" class="search-input" placeholder="Tìm giải tham gia, thành tích, trình...">
            </div>

            <select id="ach-category-filter" class="filter-select" aria-label="Lọc theo nội dung tham gia">
              <option value="">Tất cả nội dung thi đấu</option>
              ${this.CATEGORIES.map(c => `<option value="${Utils.escapeHTML(c)}">${Utils.escapeHTML(c)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Giải tham gia</th>
                <th>Thành tích</th>
                <th>Ngày tham gia</th>
                <th>Trình</th>
                <th>Nội dung tham gia</th>
                <th style="width:140px;">Thao tác</th>
              </tr>
            </thead>
            <tbody id="ach-tbody">
              <tr class="loading-row"><td colspan="6">${Students.renderInlineLoaderHtml('Đang tải thành tích học viên...')}</td></tr>
            </tbody>
          </table>
        </div>

        <div class="pagination-bar" id="ach-pagination"></div>
      </section>
    `;

    document.getElementById('btn-add-achievement').addEventListener('click', () => {
      this.openAchievementModal(null);
    });

    document.getElementById('ach-search').addEventListener('input', (e) => {
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(() => {
        this.state.search = e.target.value.trim();
        this.state.page = 1;
        this.fetchList();
      }, 350);
    });

    document.getElementById('ach-category-filter').addEventListener('change', (e) => {
      this.state.category = e.target.value;
      this.state.page = 1;
      this.fetchList();
    });

    this.fetchList();
  },

  createRowElement(item) {
    const safeId = Utils.escapeHTML(item.MaThanhTich);
    const safeEvent = Utils.escapeHTML(item.GiaiThamGia);
    const safeAward = Utils.escapeHTML(item.ThanhTich);
    const safeDate = Utils.escapeHTML(item.NgayThamGia || '—');
    const safeLevel = Utils.escapeHTML(item.TrinhThamGia || '—');
    const safeCat = item.NoiDungThamGia
      ? `<span class="ach-cat-pill">${Utils.escapeHTML(item.NoiDungThamGia)}</span>`
      : '—';

    const thumbHtml = item.HinhAnh
      ? `<button type="button" class="ach-thumb-btn" title="Xem ảnh kỷ niệm"><img class="ach-thumb-img" src="${Utils.escapeHTML(item.HinhAnh)}" alt="${safeEvent}" loading="lazy"></button>`
      : '';

    const tr = document.createElement('tr');
    tr.dataset.achId = item.MaThanhTich;
    tr._achData = { ...item };
    tr.style.cursor = 'default';

    tr.innerHTML = `
      <td>
        <div style="display:flex;align-items:center;gap:10px;">
          ${thumbHtml}
          <div>
            <strong>${safeEvent}</strong>
            ${item.GhiChu ? `<div style="font-size:12px;color:#64748b;margin-top:2px;">${Utils.escapeHTML(item.GhiChu)}</div>` : ''}
          </div>
        </div>
      </td>
      <td><span class="ach-badge-trophy">${safeAward}</span></td>
      <td>${safeDate}</td>
      <td>${safeLevel}</td>
      <td>${safeCat}</td>
      <td>
        <div class="row-actions">
          <button type="button" class="btn btn-outline btn-sm btn-edit-ach">Sửa</button>
          <button type="button" class="btn btn-danger-soft btn-sm btn-del-ach">Xoá</button>
        </div>
      </td>
    `;

    const thumbBtn = tr.querySelector('.ach-thumb-btn');
    if (thumbBtn) {
      thumbBtn.addEventListener('click', () => this.openImageLightbox(item.HinhAnh, item.GiaiThamGia));
    }

    tr.querySelector('.btn-edit-ach').addEventListener('click', () => {
      if (SyncUI.isSyncing) return;
      this.openAchievementModal(tr._achData);
    });

    tr.querySelector('.btn-del-ach').addEventListener('click', () => {
      if (SyncUI.isSyncing) return;
      this.confirmDelete(tr._achData);
    });

    return tr;
  },

  async fetchList(flashId = '', flashType = '') {
    const tbody = document.getElementById('ach-tbody');
    if (!tbody) return;

    tbody.innerHTML = `<tr class="loading-row"><td colspan="6">${Students.renderInlineLoaderHtml('Đang tải thành tích học viên...')}</td></tr>`;

    try {
      const res = await API.post('listAchievements', {
        maHocVien: this.state.maHocVien,
        page: this.state.page,
        pageSize: this.state.pageSize,
        search: this.state.search,
        category: this.state.category
      });

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải danh sách thành tích.', 'error');
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:28px;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải dữ liệu.')}</td></tr>`;
        return;
      }

      const { items, pagination } = res.data;
      this.state.page = pagination.page;
      this.state.total = pagination.total;
      this.state.totalPages = pagination.totalPages;

      if (!items.length) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:#64748b;">Chưa có thành tích nào được ghi nhận.</td></tr>`;
      } else {
        tbody.innerHTML = '';
        items.forEach(item => {
          const tr = this.createRowElement(item);
          tbody.appendChild(tr);
          if (flashId && item.MaThanhTich === flashId) {
            if (flashType === 'added') SyncUI.flashAdded(tr);
            else if (flashType === 'updated') SyncUI.flashUpdated(tr);
          }
        });
      }

      this.renderPagination();
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
    }
  },

  renderPagination() {
    const bar = document.getElementById('ach-pagination');
    if (!bar) return;
    const { page, totalPages, total, pageSize } = this.state;
    const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const to = Math.min(total, page * pageSize);

    bar.innerHTML = `
      <div>Hiển thị <strong>${from}–${to}</strong> trên tổng <strong>${total}</strong> thành tích</div>
      <div class="pagination-controls">
        <button type="button" class="btn btn-outline btn-sm" id="ach-pg-prev" ${page <= 1 ? 'disabled' : ''}>← Trước</button>
        <span>Trang <strong>${page}</strong> / ${totalPages}</span>
        <button type="button" class="btn btn-outline btn-sm" id="ach-pg-next" ${page >= totalPages ? 'disabled' : ''}>Sau →</button>
      </div>
    `;

    document.getElementById('ach-pg-prev').addEventListener('click', () => {
      if (this.state.page > 1) { this.state.page--; this.fetchList(); }
    });
    document.getElementById('ach-pg-next').addEventListener('click', () => {
      if (this.state.page < this.state.totalPages) { this.state.page++; this.fetchList(); }
    });
  },

  /* Xem phóng to ảnh kỷ niệm */
  openImageLightbox(url, title) {
    let lb = document.getElementById('cas-img-lightbox');
    if (!lb) {
      lb = document.createElement('div');
      lb.id = 'cas-img-lightbox';
      lb.className = 'modal-overlay hidden';
      document.body.appendChild(lb);
    }
    lb.innerHTML = `
      <div class="modal-card modal-lg">
        <div class="modal-header">
          <h3>${Utils.escapeHTML(title || 'Hình ảnh kỷ niệm')}</h3>
          <button type="button" class="icon-btn" id="btn-close-lb">✕</button>
        </div>
        <div class="modal-body" style="text-align:center;">
          <img src="${Utils.escapeHTML(url)}" alt="${Utils.escapeHTML(title)}" style="max-width:100%;max-height:70vh;border-radius:12px;">
        </div>
      </div>
    `;
    const closeLb = () => lb.classList.add('hidden');
    document.getElementById('btn-close-lb').onclick = closeLb;
    lb.onclick = (e) => { if (e.target === lb) closeLb(); };
    lb.classList.remove('hidden');
  },

  /* =========================================================
     MODAL THÊM / SỬA THÀNH TÍCH (CÓ CROP ẢNH & LỊCH FLATPICKR)
  ========================================================= */
  openAchievementModal(achObj) {
    this.destroyPicker();
    const isEdit = Boolean(achObj && achObj.MaThanhTich);
    this.pendingImageBase64 = null;
    this.removeImageFlag = false;

    let modal = document.getElementById('cas-ach-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-ach-modal';
      modal.className = 'modal-overlay hidden';
      document.body.appendChild(modal);
    }

    const previewHtml = achObj && achObj.HinhAnh
      ? `<img src="${Utils.escapeHTML(achObj.HinhAnh)}" alt="Ảnh kỷ niệm">`
      : `<span>Chưa có ảnh</span>`;

    modal.innerHTML = `
      <div class="modal-card modal-lg">
        <div class="modal-header">
          <h3>${isEdit ? 'Chỉnh sửa thành tích' : 'Thêm thành tích học viên'}</h3>
          <button type="button" class="icon-btn" id="btn-close-ach-modal">✕</button>
        </div>
        <form id="ach-form" class="modal-body">
          <div class="form-grid-2">
            <div class="form-group">
              <label for="ach-giai">Giải tham gia <span class="req">*</span></label>
              <input type="text" id="ach-giai" placeholder="VD: Giải Pickleball Mở rộng TP.HCM"
                value="${Utils.escapeHTML((achObj && achObj.GiaiThamGia) || '')}" required>
            </div>
            <div class="form-group">
              <label for="ach-thanhtich">Thành tích <span class="req">*</span></label>
              <input type="text" id="ach-thanhtich" placeholder="VD: Giải Nhất, Huy chương Bạc..."
                value="${Utils.escapeHTML((achObj && achObj.ThanhTich) || '')}" required>
            </div>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label for="ach-ngay">Ngày tham gia</label>
              <div class="date-input-wrap">
                <input type="text" id="ach-ngay" placeholder="dd/mm/yyyy" value="${Utils.escapeHTML((achObj && achObj.NgayThamGia) || '')}">
                <svg class="date-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              </div>
            </div>
            <div class="form-group">
              <label for="ach-trinh">Trình tham gia</label>
              <input type="text" id="ach-trinh" placeholder="VD: 3.5, 4.0, Newbie..."
                value="${Utils.escapeHTML((achObj && achObj.TrinhThamGia) || '')}">
            </div>
            <div class="form-group">
              <label for="ach-noidung">Nội dung tham gia</label>
              <select id="ach-noidung">
                <option value="">-- Chọn nội dung --</option>
                ${this.CATEGORIES.map(c => `<option value="${Utils.escapeHTML(c)}" ${(achObj && achObj.NoiDungThamGia === c) ? 'selected' : ''}>${Utils.escapeHTML(c)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="form-group">
            <label for="ach-ghichu">Ghi chú</label>
            <input type="text" id="ach-ghichu" placeholder="Ghi chú thêm (không bắt buộc)"
              value="${Utils.escapeHTML((achObj && achObj.GhiChu) || '')}">
          </div>

          <!-- Ảnh kỷ niệm -->
          <div class="form-group">
            <label>Hình ảnh kỷ niệm</label>
            <div class="avatar-upload-box">
              <div class="ach-photo-preview" id="ach-photo-preview">${previewHtml}</div>
              <div class="avatar-controls">
                <input type="file" id="ach-photo-input" accept="image/*" class="hidden">
                <div class="avatar-btn-group">
                  <button type="button" class="btn btn-secondary btn-sm" id="btn-choose-ach-photo">Chọn &amp; Cắt ảnh</button>
                  <button type="button" class="btn btn-danger-soft btn-sm" id="btn-remove-ach-photo">Xoá ảnh</button>
                </div>
              </div>
            </div>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-outline" id="btn-cancel-ach-modal">Huỷ bỏ</button>
            <button type="submit" class="btn btn-primary" id="btn-save-ach">${isEdit ? 'Lưu thay đổi' : 'Thêm thành tích'}</button>
          </div>
        </form>
      </div>
    `;

    const closeModal = () => {
      this.destroyPicker();
      modal.classList.add('hidden');
    };
    document.getElementById('btn-close-ach-modal').onclick = closeModal;
    document.getElementById('btn-cancel-ach-modal').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    if (typeof flatpickr !== 'undefined') {
      this.datePicker = flatpickr('#ach-ngay', {
        locale: 'vn',
        dateFormat: 'd/m/Y',
        allowInput: true,
        disableMobile: true
      });
    }

    this.bindPhotoCropEvents();

    document.getElementById('ach-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const giaiThamGia = document.getElementById('ach-giai').value.trim();
      const thanhTich = document.getElementById('ach-thanhtich').value.trim();

      if (!giaiThamGia || !thanhTich) {
        Utils.showToast('Giải tham gia và Thành tích là thông tin bắt buộc.', 'error');
        return;
      }

      const btn = document.getElementById('btn-save-ach');
      btn.disabled = true;
      btn.textContent = 'Đang lưu...';

      try {
        const achData = {
          MaThanhTich: isEdit ? achObj.MaThanhTich : '',
          MaHocVien: this.state.maHocVien,
          GiaiThamGia: giaiThamGia,
          ThanhTich: thanhTich,
          NgayThamGia: document.getElementById('ach-ngay').value.trim(),
          TrinhThamGia: document.getElementById('ach-trinh').value.trim(),
          NoiDungThamGia: document.getElementById('ach-noidung').value,
          GhiChu: document.getElementById('ach-ghichu').value.trim()
        };

        const res = await SyncUI.run(isEdit ? 'Đang cập nhật thành tích...' : 'Đang thêm thành tích...', () =>
          API.post('saveAchievement', {
            achievement: achData,
            imageBase64: this.pendingImageBase64,
            removeImage: this.removeImageFlag
          }, { showProgress: false })
        );
        if (!res) return;

        if (res.success) {
          Utils.showToast(res.message, 'success');
          closeModal();
          const saved = res.data.item;
          // Tải lại danh sách thành tích đúng thứ tự NgayThamGia giảm dần & flash dòng vừa lưu
          this.fetchList(saved.MaThanhTich, isEdit ? 'updated' : 'added');
        } else {
          Utils.showToast(res.message || 'Lưu thất bại.', 'error');
        }
      } catch (err) {
        Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = isEdit ? 'Lưu thay đổi' : 'Thêm thành tích';
      }
    });

    modal.classList.remove('hidden');
  },

  bindPhotoCropEvents() {
    const fileInput = document.getElementById('ach-photo-input');
    const preview = document.getElementById('ach-photo-preview');
    const cropModal = document.getElementById('crop-modal');
    const cropImg = document.getElementById('crop-image-target');
    const cropTitle = cropModal.querySelector('.modal-header h3');

    document.getElementById('btn-choose-ach-photo').addEventListener('click', () => fileInput.click());

    document.getElementById('btn-remove-ach-photo').addEventListener('click', () => {
      this.pendingImageBase64 = null;
      this.removeImageFlag = true;
      fileInput.value = '';
      preview.innerHTML = '<span>Chưa có ảnh</span>';
      Utils.showToast('Ảnh sẽ được xoá khi bạn bấm Lưu.', 'info');
    });

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (ev) => {
        if (cropTitle) cropTitle.textContent = 'Cắt hình ảnh kỷ niệm';
        cropImg.src = ev.target.result;
        cropModal.classList.remove('hidden');
        if (this.cropper) this.cropper.destroy();
        this.cropper = new Cropper(cropImg, {
          aspectRatio: NaN, // Cho phép cắt tự do phù hợp ảnh giải đấu
          viewMode: 1,
          autoCropArea: 0.9
        });
      };
      reader.readAsDataURL(file);
    });

    const closeCrop = () => {
      cropModal.classList.add('hidden');
      if (cropTitle) cropTitle.textContent = 'Cắt ảnh đại diện (1:1)';
      if (this.cropper) { this.cropper.destroy(); this.cropper = null; }
      fileInput.value = '';
    };

    document.getElementById('btn-close-crop').onclick = closeCrop;
    document.getElementById('btn-cancel-crop').onclick = closeCrop;
    document.getElementById('btn-apply-crop').onclick = () => {
      if (!this.cropper) return;
      const canvas = this.cropper.getCroppedCanvas({ maxWidth: 1000, maxHeight: 1000 });
      this.pendingImageBase64 = canvas.toDataURL('image/jpeg', 0.85);
      this.removeImageFlag = false;
      preview.innerHTML = `<img src="${this.pendingImageBase64}" alt="Ảnh đã cắt">`;
      closeCrop();
    };
  },

  confirmDelete(item) {
    Students.showConfirmModal({
      title: 'Xác nhận xoá thành tích',
      message: `Bạn có chắc muốn xoá thành tích <strong>${Utils.escapeHTML(item.ThanhTich)}</strong> tại giải <strong>${Utils.escapeHTML(item.GiaiThamGia)}</strong>?`,
      confirmText: 'Xoá thành tích',
      variant: 'danger',
      onConfirm: async () => {
        try {
          const res = await SyncUI.run('Đang xoá thành tích...', () =>
            API.post('deleteAchievement', { maThanhTich: item.MaThanhTich }, { showProgress: false })
          );
          if (!res) return;

          if (res.success) {
            Utils.showToast(res.message, 'success');
            const tr = document.querySelector(`#ach-tbody tr[data-ach-id="${item.MaThanhTich}"]`);
            SyncUI.animateDelete(tr, () => {
              this.state.total = Math.max(0, this.state.total - 1);
              this.renderPagination();
              const tbody = document.getElementById('ach-tbody');
              if (tbody && !tbody.querySelector('tr[data-ach-id]')) {
                tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:#64748b;">Chưa có thành tích nào được ghi nhận.</td></tr>`;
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