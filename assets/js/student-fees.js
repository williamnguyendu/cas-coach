/**
 * student-fees.js - Mục "Phí huấn luyện áp dụng" trong trang Chi tiết học viên
 * - Sheet: PhiHuanLuyen (chỉ hiển thị của riêng MaHocVien đang xem)
 * - Đơn vị mức phí: đồng/giờ
 * - Tự động kiểm tra trùng thời gian áp dụng cùng MaLoaiPhi & cảnh báo nổi bật
 */
const StudentFees = {
  maHocVien: '',
  items: [],
  feeTypes: [],
  pickers: [],

  destroyPickers() {
    this.pickers.forEach(p => { if (p && p.destroy) p.destroy(); });
    this.pickers = [];
  },

  formatFeePerHour(val) {
    const num = Number(String(val || '0').replace(/[^\d.-]/g, '')) || 0;
    return num.toLocaleString('vi-VN') + ' đồng/giờ';
  },

  parseDateToInt(dateStr) {
    const parts = String(dateStr || '').trim().split('/');
    if (parts.length !== 3) return null;
    const dd = parseInt(parts[0], 10);
    const mm = parseInt(parts[1], 10);
    const yy = parseInt(parts[2], 10);
    if (isNaN(dd) || isNaN(mm) || isNaN(yy)) return null;
    return yy * 10000 + mm * 100 + dd;
  },

  isOverlap(from1, to1, from2, to2) {
    const INF = 99991231;
    const s1 = this.parseDateToInt(from1);
    const e1 = to1 ? this.parseDateToInt(to1) : INF;
    const s2 = this.parseDateToInt(from2);
    const e2 = to2 ? this.parseDateToInt(to2) : INF;
    if (s1 === null || e1 === null || s2 === null || e2 === null) return false;
    return s1 <= e2 && s2 <= e1;
  },

  mountSection(maHocVien) {
    this.destroyPickers();
    this.maHocVien = maHocVien;
    this.items = [];
    this.feeTypes = [];

    const host = document.getElementById('student-fees-host');
    if (!host) return;

    host.innerHTML = `
      <section class="panel-card achievements-section">
        <div class="ach-header-bar">
          <div class="ach-title-wrap">
            <span class="ach-icon-badge" style="background:linear-gradient(135deg,#2563eb 0%,#0ea5e9 100%);box-shadow:0 4px 12px rgba(37,99,235,0.28);">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
              </svg>
            </span>
            <div>
              <h3>Phí huấn luyện áp dụng</h3>
            </div>
          </div>
          <button type="button" id="btn-add-student-fee" class="btn btn-primary btn-sm">+ Thêm phí áp dụng</button>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Loại phí huấn luyện</th>
                <th>Mức phí</th>
                <th>Áp dụng từ</th>
                <th>Áp dụng đến</th>
                <th style="width:140px;">Thao tác</th>
              </tr>
            </thead>
            <tbody id="st-fees-tbody">
              <tr class="loading-row"><td colspan="5">${Students.renderInlineLoaderHtml('Đang tải phí huấn luyện áp dụng...')}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    `;

    document.getElementById('btn-add-student-fee').addEventListener('click', () => {
      this.openFeeModal(null);
    });

    this.fetchList();
  },

  createRowElement(item) {
    const safeName = Utils.escapeHTML(item.TenPhi || item.MaLoaiPhi);
    const safeMoney = Utils.escapeHTML(this.formatFeePerHour(item.MucPhi));
    const safeFrom = Utils.escapeHTML(item.ApDungTu || '—');
    const safeTo = item.ApDungDen
      ? Utils.escapeHTML(item.ApDungDen)
      : '<span style="color:#0369a1;font-weight:600;">Không giới hạn</span>';

    const tr = document.createElement('tr');
    tr.dataset.stFeeId = item.MaPhi;
    tr._stFeeData = { ...item };
    tr.style.cursor = 'default';

    tr.innerHTML = `
      <td>
        <strong>${safeName}</strong>
        ${item.GhiChu ? `<div style="font-size:12px;color:#64748b;margin-top:2px;">${Utils.escapeHTML(item.GhiChu)}</div>` : ''}
      </td>
      <td><span class="wallet-amount">${safeMoney}</span></td>
      <td>${safeFrom}</td>
      <td>${safeTo}</td>
      <td>
        <div class="row-actions">
          <button type="button" class="btn btn-outline btn-sm btn-edit-st-fee">Sửa</button>
          <button type="button" class="btn btn-danger-soft btn-sm btn-del-st-fee">Xoá</button>
        </div>
      </td>
    `;

    tr.querySelector('.btn-edit-st-fee').addEventListener('click', () => {
      if (SyncUI.isSyncing) return;
      this.openFeeModal(tr._stFeeData);
    });

    tr.querySelector('.btn-del-st-fee').addEventListener('click', () => {
      if (SyncUI.isSyncing) return;
      this.confirmDelete(tr._stFeeData);
    });

    return tr;
  },

  async fetchList(flashId = '', flashType = '') {
    const tbody = document.getElementById('st-fees-tbody');
    if (!tbody) return;

    tbody.innerHTML = `<tr class="loading-row"><td colspan="5">${Students.renderInlineLoaderHtml('Đang tải phí huấn luyện áp dụng...')}</td></tr>`;

    try {
      const res = await API.post('listStudentTrainingFees', { maHocVien: this.maHocVien });
      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải phí huấn luyện áp dụng.', 'error');
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:24px;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải dữ liệu.')}</td></tr>`;
        return;
      }

      this.items = res.data.items || [];
      this.feeTypes = res.data.feeTypes || [];
      this.renderTableBody(flashId, flashType);
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
    }
  },

  renderTableBody(flashId = '', flashType = '') {
    const tbody = document.getElementById('st-fees-tbody');
    if (!tbody) return;

    if (!this.items.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:30px;color:#64748b;">Chưa có bảng phí huấn luyện nào áp dụng cho học viên này.</td></tr>`;
      return;
    }

    tbody.innerHTML = '';
    this.items.forEach(item => {
      const tr = this.createRowElement(item);
      tbody.appendChild(tr);
      if (flashId && item.MaPhi === flashId) {
        if (flashType === 'added') SyncUI.flashAdded(tr);
        else if (flashType === 'updated') SyncUI.flashUpdated(tr);
      }
    });
  },

  openFeeModal(feeObj) {
    this.destroyPickers();
    const isEdit = Boolean(feeObj && feeObj.MaPhi);
    const defaultFrom = isEdit ? (feeObj.ApDungTu || '') : Courts.todayVN();
    const defaultTo = isEdit ? (feeObj.ApDungDen || '') : '';
    const defaultMoney = isEdit ? Courts.formatMoneyInput(feeObj.MucPhi) : '';

    const typeOptions = this.feeTypes.slice();
    if (isEdit && feeObj.MaLoaiPhi && !typeOptions.some(t => t.MaLoaiPhi === feeObj.MaLoaiPhi)) {
      typeOptions.unshift({ MaLoaiPhi: feeObj.MaLoaiPhi, TenPhi: feeObj.TenPhi || feeObj.MaLoaiPhi });
    }

    let modal = document.getElementById('cas-student-fee-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-student-fee-modal';
      modal.className = 'modal-overlay hidden';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-card modal-lg">
        <div class="modal-header">
          <h3>${isEdit ? 'Chỉnh sửa phí huấn luyện áp dụng' : 'Thêm phí huấn luyện áp dụng'}</h3>
          <button type="button" class="icon-btn" id="btn-close-stf-modal">✕</button>
        </div>
        <form id="student-fee-form" class="modal-body">
          <div id="stf-overlap-warning"></div>

          <div class="form-grid-2">
            <div class="form-group">
              <label for="stf-loaiphi">Loại phí huấn luyện <span class="req">*</span></label>
              <select id="stf-loaiphi" required>
                <option value="">-- Chọn loại phí --</option>
                ${typeOptions.map(t => `
                  <option value="${Utils.escapeHTML(t.MaLoaiPhi)}" ${(feeObj && feeObj.MaLoaiPhi === t.MaLoaiPhi) ? 'selected' : ''}>
                    ${Utils.escapeHTML(t.TenPhi)}
                  </option>
                `).join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="stf-mucphi">Mức phí (đồng/giờ) <span class="req">*</span></label>
              <input type="text" id="stf-mucphi" class="money-input-highlight" inputmode="numeric"
                placeholder="VD: 500.000" value="${Utils.escapeHTML(defaultMoney)}" required>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label for="stf-tungay">Áp dụng từ ngày <span class="req">*</span></label>
              <div class="date-input-wrap">
                <input type="text" id="stf-tungay" placeholder="dd/mm/yyyy" value="${Utils.escapeHTML(defaultFrom)}" required>
                <svg class="date-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              </div>
            </div>
            <div class="form-group">
              <label for="stf-denngay">Áp dụng đến ngày (để trống = không giới hạn)</label>
              <div class="date-clear-wrap">
                <input type="text" id="stf-denngay" placeholder="Không giới hạn" value="${Utils.escapeHTML(defaultTo)}">
                <button type="button" class="btn-clear-date" id="btn-clear-stf-denngay" title="Xoá ngày (Không giới hạn)">✕</button>
              </div>
            </div>
          </div>

          <div class="form-group">
            <label for="stf-ghichu">Ghi chú</label>
            <input type="text" id="stf-ghichu" placeholder="Ghi chú thêm (không bắt buộc)"
              value="${Utils.escapeHTML((feeObj && feeObj.GhiChu) || '')}">
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-outline" id="btn-cancel-stf-modal">Huỷ bỏ</button>
            <button type="submit" class="btn btn-primary" id="btn-save-stf">${isEdit ? 'Lưu thay đổi' : 'Lưu phí áp dụng'}</button>
          </div>
        </form>
      </div>
    `;

    const closeModal = () => {
      this.destroyPickers();
      modal.classList.add('hidden');
    };
    document.getElementById('btn-close-stf-modal').onclick = closeModal;
    document.getElementById('btn-cancel-stf-modal').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    const moneyInput = document.getElementById('stf-mucphi');
    moneyInput.addEventListener('input', () => {
      moneyInput.value = Courts.formatMoneyInput(moneyInput.value);
    });

    const checkOverlapWarning = () => {
      const warnEl = document.getElementById('stf-overlap-warning');
      const maLP = document.getElementById('stf-loaiphi').value;
      const tu = document.getElementById('stf-tungay').value.trim();
      const den = document.getElementById('stf-denngay').value.trim();

      if (!maLP || !tu) {
        warnEl.innerHTML = '';
        return null;
      }

      const conflict = this.items.find(it => {
        if (it.MaLoaiPhi !== maLP) return false;
        if (isEdit && it.MaPhi === feeObj.MaPhi) return false;
        return this.isOverlap(tu, den, it.ApDungTu, it.ApDungDen);
      });

      if (conflict) {
        const rangeTxt = `${conflict.ApDungTu || '—'} → ${conflict.ApDungDen || 'Không giới hạn'}`;
        warnEl.innerHTML = `
          <div class="bk-warning-banner overlap-warn">
            ⚠ <span><strong>Cảnh báo trùng thời gian áp dụng:</strong> Loại phí <strong>${Utils.escapeHTML(conflict.TenPhi)}</strong> đã được cài đặt mức <strong>${this.formatFeePerHour(conflict.MucPhi)}</strong> trong khoảng <strong>${Utils.escapeHTML(rangeTxt)}</strong>. Vui lòng điều chỉnh lại ngày áp dụng để tránh trùng giá.</span>
          </div>
        `;
        return conflict;
      }

      warnEl.innerHTML = '';
      return null;
    };

    document.getElementById('stf-loaiphi').addEventListener('change', checkOverlapWarning);

    if (typeof flatpickr !== 'undefined') {
      const fpFrom = flatpickr('#stf-tungay', {
        locale: 'vn', dateFormat: 'd/m/Y', allowInput: true, disableMobile: true,
        onChange: checkOverlapWarning
      });
      const fpTo = flatpickr('#stf-denngay', {
        locale: 'vn', dateFormat: 'd/m/Y', allowInput: true, disableMobile: true,
        onChange: checkOverlapWarning
      });
      this.pickers.push(fpFrom, fpTo);

      document.getElementById('btn-clear-stf-denngay').addEventListener('click', () => {
        fpTo.clear();
        checkOverlapWarning();
      });
    }

    checkOverlapWarning();

    document.getElementById('student-fee-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const maLoaiPhi = document.getElementById('stf-loaiphi').value;
      const mucPhi = Courts.parseMoneyNumber(moneyInput.value);
      const apDungTu = document.getElementById('stf-tungay').value.trim();
      const apDungDen = document.getElementById('stf-denngay').value.trim();
      const ghiChu = document.getElementById('stf-ghichu').value.trim();

      if (!maLoaiPhi) { Utils.showToast('Vui lòng chọn loại phí huấn luyện.', 'error'); return; }
      if (mucPhi === '' || mucPhi < 0) { Utils.showToast('Vui lòng nhập mức phí hợp lệ.', 'error'); return; }
      if (!apDungTu) { Utils.showToast('Vui lòng chọn ngày áp dụng từ.', 'error'); return; }

      const fInt = this.parseDateToInt(apDungTu);
      const tInt = apDungDen ? this.parseDateToInt(apDungDen) : null;
      if (tInt !== null && fInt > tInt) {
        Utils.showToast('Ngày áp dụng từ không được sau Ngày áp dụng đến.', 'error');
        return;
      }

      if (checkOverlapWarning()) {
        Utils.showToast('Khoảng thời gian áp dụng bị trùng với mức phí đã tồn tại.', 'error');
        return;
      }

      const btn = document.getElementById('btn-save-stf');
      btn.disabled = true;
      btn.textContent = 'Đang lưu...';

      try {
        const res = await SyncUI.run(isEdit ? 'Đang cập nhật phí áp dụng...' : 'Đang thêm phí áp dụng...', () =>
          API.post('saveStudentTrainingFee', {
            fee: {
              MaPhi: isEdit ? feeObj.MaPhi : '',
              MaHocVien: this.maHocVien,
              MaLoaiPhi: maLoaiPhi,
              MucPhi: mucPhi,
              ApDungTu: apDungTu,
              ApDungDen: apDungDen,
              GhiChu: ghiChu
            }
          }, { showProgress: false })
        );
        if (!res) return;

        if (res.success) {
          Utils.showToast(res.message, 'success');
          closeModal();
          const saved = res.data.item;
          if (isEdit) {
            const idx = this.items.findIndex(x => x.MaPhi === saved.MaPhi);
            if (idx !== -1) this.items[idx] = saved;
            else this.items.unshift(saved);
          } else {
            this.items.unshift(saved);
          }
          this.renderTableBody(saved.MaPhi, isEdit ? 'updated' : 'added');
        } else {
          Utils.showToast(res.message || 'Lưu thất bại.', 'error');
        }
      } catch (err) {
        Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = isEdit ? 'Lưu thay đổi' : 'Lưu phí áp dụng';
      }
    });

    modal.classList.remove('hidden');
  },

  confirmDelete(item) {
    Students.showConfirmModal({
      title: 'Xác nhận xoá phí huấn luyện',
      message: `Bạn có chắc muốn xoá mức phí <strong>${Utils.escapeHTML(item.TenPhi)}</strong> (${this.formatFeePerHour(item.MucPhi)}) áp dụng từ <strong>${Utils.escapeHTML(item.ApDungTu)}</strong>?`,
      confirmText: 'Xoá mức phí',
      variant: 'danger',
      onConfirm: async () => {
        try {
          const res = await SyncUI.run('Đang xoá phí áp dụng...', () =>
            API.post('deleteStudentTrainingFee', { maPhi: item.MaPhi }, { showProgress: false })
          );
          if (!res) return;

          if (res.success) {
            Utils.showToast(res.message, 'success');
            const tr = document.querySelector(`#st-fees-tbody tr[data-st-fee-id="${item.MaPhi}"]`);
            SyncUI.animateDelete(tr, () => {
              this.items = this.items.filter(x => x.MaPhi !== item.MaPhi);
              if (!this.items.length) this.renderTableBody();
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