/**
 * revenue-invoice-modal.js - Popup Tờ Hoá đơn (Xem / Sửa / Xác nhận / Huỷ / Chia sẻ link online)
 * + Hỗ trợ mở dùng chung từ cả tiểu mục Doanh thu lẫn tab Hoá đơn huấn luyện của Chi tiết học viên
 * Thứ tự hiển thị:
 *  1. Phí huấn luyện (CT1, SoLuong tự động lấy theo ThoiLuong, có thể sửa)
 *  2. Phí thuê sân (CT3, SoLuong tự động lấy theo ThoiLuong, có thể sửa)
 *  3. Chi phí khác & Dịch vụ (CT2)
 */
Object.assign(Revenue, {
  /**
   * Popup chọn Sân tập & Bảng giá thuê sân thuộc sân đó (dùng cho Phí thuê sân - ChiTiet3)
   */
  openCourtPricePickerModal({ courts, courtPrices, currentMaSan, currentMaGiaSan, onSelect }) {
    let modal = document.getElementById('cas-inv-court-picker-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-inv-court-picker-modal';
      modal.className = 'modal-overlay hidden';
      modal.style.zIndex = '24500';
      document.body.appendChild(modal);
    }

    const safeCourts = Array.isArray(courts) ? courts : [];
    const safePrices = Array.isArray(courtPrices) ? courtPrices : [];

    const sortedCourts = [...safeCourts].sort((a, b) => {
      const aAct = a.TrangThai === 'Đang hoạt động' ? 0 : 1;
      const bAct = b.TrangThai === 'Đang hoạt động' ? 0 : 1;
      if (aAct !== bAct) return aAct - bAct;
      return String(a.TenSan || '').localeCompare(String(b.TenSan || ''), 'vi');
    });

    let selectedMaSan = currentMaSan || (sortedCourts[0] ? sortedCourts[0].MaSan : '');
    let selectedMaGiaSan = currentMaGiaSan || '';
    let courtKeyword = '';

    modal.innerHTML = `
      <div class="modal-card modal-xl" style="max-width:860px;">
        <div class="modal-header">
          <h3>Chọn Sân tập &amp; Bảng giá thuê sân</h3>
          <button type="button" class="icon-btn" id="btn-close-cp-picker">✕</button>
        </div>
        <div class="modal-body">
          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(290px, 1fr));gap:16px;align-items:start;">
            <div style="border:1px solid #dbeafe;border-radius:12px;overflow:hidden;background:#ffffff;">
              <div style="padding:10px 12px;background:#f8fbff;border-bottom:1px solid #dbeafe;">
                <div style="font-size:12.5px;font-weight:800;color:#1e3a8a;margin-bottom:6px;">1. Chọn Sân tập</div>
                <input type="text" id="cp-court-search" class="inv-field" placeholder="Tìm tên sân, địa chỉ..." style="width:100%;">
              </div>
              <div id="cp-court-list" style="max-height:330px;overflow-y:auto;padding:8px;display:flex;flex-direction:column;gap:6px;"></div>
            </div>

            <div style="border:1px solid #dbeafe;border-radius:12px;overflow:hidden;background:#ffffff;">
              <div style="padding:10px 12px;background:#f8fbff;border-bottom:1px solid #dbeafe;">
                <div style="font-size:12.5px;font-weight:800;color:#1e3a8a;">2. Chọn Bảng giá trong sân</div>
                <div id="cp-selected-court-label" style="font-size:12px;color:#475569;margin-top:2px;">—</div>
              </div>
              <div id="cp-price-list" style="max-height:366px;overflow-y:auto;padding:8px;display:flex;flex-direction:column;gap:6px;"></div>
            </div>
          </div>

          <div class="modal-actions" style="margin-top:16px;justify-content:space-between;">
            <div id="cp-selection-summary" style="font-size:12.5px;color:#475569;"></div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-outline" id="btn-cancel-cp-picker">Huỷ bỏ</button>
              <button type="button" class="btn btn-primary" id="btn-apply-cp-picker" disabled>Áp dụng lựa chọn</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const closePicker = () => modal.classList.add('hidden');
    document.getElementById('btn-close-cp-picker').onclick = closePicker;
    document.getElementById('btn-cancel-cp-picker').onclick = closePicker;
    modal.onclick = (e) => { if (e.target === modal) closePicker(); };

    const courtListEl = document.getElementById('cp-court-list');
    const priceListEl = document.getElementById('cp-price-list');
    const courtLabelEl = document.getElementById('cp-selected-court-label');
    const summaryEl = document.getElementById('cp-selection-summary');
    const applyBtn = document.getElementById('btn-apply-cp-picker');

    const updateSummary = () => {
      const cObj = safeCourts.find(c => c.MaSan === selectedMaSan);
      const pObj = safePrices.find(p => p.MaGiaSan === selectedMaGiaSan && p.MaSan === selectedMaSan);
      applyBtn.disabled = !cObj;

      if (!cObj) {
        summaryEl.innerHTML = 'Chưa chọn sân tập.';
        return;
      }
      if (pObj) {
        summaryEl.innerHTML = `Đã chọn: <strong>${Utils.escapeHTML(cObj.TenSan)}</strong> • ${Utils.escapeHTML(pObj.TenGiaSan || pObj.LoaiGia)} (<strong>${this.formatMoney(pObj.DonGiaThue)}</strong>)`;
      } else {
        summaryEl.innerHTML = `Đã chọn sân: <strong>${Utils.escapeHTML(cObj.TenSan)}</strong> • <em>Đơn giá tuỳ chỉnh</em>`;
      }
    };

    const renderPrices = () => {
      const cObj = safeCourts.find(c => c.MaSan === selectedMaSan);
      courtLabelEl.innerHTML = cObj
        ? `<strong>${Utils.escapeHTML(cObj.TenSan)}</strong>${cObj.DiaChi ? ' — ' + Utils.escapeHTML(cObj.DiaChi) : ''}`
        : 'Vui lòng chọn 1 sân bên trái';

      if (!cObj) {
        priceListEl.innerHTML = `<div style="text-align:center;color:#94a3b8;padding:24px;font-size:13px;">Chưa chọn sân tập.</div>`;
        updateSummary();
        return;
      }

      const list = safePrices.filter(p => p.MaSan === selectedMaSan);
      if (selectedMaGiaSan && !list.some(p => p.MaGiaSan === selectedMaGiaSan)) {
        selectedMaGiaSan = '';
      }

      priceListEl.innerHTML = '';

      list.forEach(p => {
        const isSel = selectedMaGiaSan === p.MaGiaSan;
        const timeRange = p.LoaiGia === 'Giá theo khung giờ' && (p.GioTu || p.GioDen)
          ? `${p.GioTu || '--:--'} – ${p.GioDen || '--:--'}`
          : 'Cả ngày';
        const dateRange = (p.ApDungTuNgay || p.ApDungDenNgay)
          ? `${p.ApDungTuNgay || '...'} → ${p.ApDungDenNgay || '...'}`
          : 'Không giới hạn ngày';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `tl-booking-pick-item ${isSel ? 'selected' : ''}`;
        btn.style.width = '100%';
        btn.innerHTML = `
          <div style="text-align:left;min-width:0;flex:1;">
            <div style="font-weight:700;color:#0f172a;">
              ${Utils.escapeHTML(p.TenGiaSan || p.LoaiGia || 'Bảng giá sân')}
              <span class="code-badge" style="font-size:10.5px;padding:1px 6px;margin-left:4px;">${Utils.escapeHTML(p.LoaiGia)}</span>
            </div>
            <div style="font-size:12px;color:#475569;margin-top:2px;">
              Khung giờ: <strong>${Utils.escapeHTML(timeRange)}</strong> • ${Utils.escapeHTML(dateRange)}
            </div>
            ${p.GhiChu ? `<div style="font-size:11.5px;color:#64748b;margin-top:2px;">${Utils.escapeHTML(p.GhiChu)}</div>` : ''}
          </div>
          <div style="text-align:right;white-space:nowrap;font-weight:800;color:#0052cc;font-size:14px;">
            ${this.formatMoney(p.DonGiaThue)}
          </div>
        `;
        btn.addEventListener('click', () => {
          selectedMaGiaSan = p.MaGiaSan;
          renderPrices();
        });
        priceListEl.appendChild(btn);
      });

      const customBtn = document.createElement('button');
      customBtn.type = 'button';
      customBtn.className = `tl-booking-pick-item ${selectedMaGiaSan === '' ? 'selected' : ''}`;
      customBtn.style.width = '100%';
      customBtn.innerHTML = `
        <div style="text-align:left;">
          <div style="font-weight:700;color:#475569;">Không chọn bảng giá (Nhập đơn giá thủ công)</div>
          <div style="font-size:11.5px;color:#64748b;">Chỉ gắn sân ${Utils.escapeHTML(cObj.TenSan)}, giữ hoặc tự nhập đơn giá thuê</div>
        </div>
        <span style="font-size:12px;color:#64748b;white-space:nowrap;">Tuỳ chỉnh</span>
      `;
      customBtn.addEventListener('click', () => {
        selectedMaGiaSan = '';
        renderPrices();
      });
      priceListEl.appendChild(customBtn);

      updateSummary();
    };

    const renderCourts = () => {
      const q = Students.normalizeVN(courtKeyword);
      const filtered = q
        ? sortedCourts.filter(c => Students.normalizeVN(`${c.TenSan} ${c.DiaChi} ${c.MaSan}`).includes(q))
        : sortedCourts;

      if (!filtered.length) {
        courtListEl.innerHTML = `<div style="text-align:center;color:#94a3b8;padding:24px;font-size:13px;">Không tìm thấy sân tập phù hợp.</div>`;
        return;
      }

      courtListEl.innerHTML = '';
      filtered.forEach(c => {
        const isSel = c.MaSan === selectedMaSan;
        const priceCount = safePrices.filter(p => p.MaSan === c.MaSan).length;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `tl-booking-pick-item ${isSel ? 'selected' : ''}`;
        btn.style.width = '100%';
        btn.innerHTML = `
          <div style="text-align:left;min-width:0;flex:1;">
            <div style="font-weight:700;color:#0f172a;">
              ${Utils.escapeHTML(c.TenSan)}
              ${c.TrangThai !== 'Đang hoạt động' ? '<span style="font-size:10.5px;color:#dc2626;margin-left:4px;">(Ngừng HĐ)</span>' : ''}
            </div>
            <div style="font-size:12px;color:#64748b;margin-top:2px;">${Utils.escapeHTML(c.DiaChi || 'Chưa có địa chỉ')}</div>
          </div>
          <span class="code-badge" style="font-size:10.5px;white-space:nowrap;">${priceCount} giá</span>
        `;
        btn.addEventListener('click', () => {
          if (selectedMaSan !== c.MaSan) {
            selectedMaSan = c.MaSan;
            const firstPrice = safePrices.find(p => p.MaSan === c.MaSan);
            selectedMaGiaSan = firstPrice ? firstPrice.MaGiaSan : '';
          }
          renderCourts();
          renderPrices();
        });
        courtListEl.appendChild(btn);
      });
    };

    document.getElementById('cp-court-search').addEventListener('input', (e) => {
      courtKeyword = e.target.value.trim();
      renderCourts();
    });

    applyBtn.addEventListener('click', () => {
      const cObj = safeCourts.find(c => c.MaSan === selectedMaSan);
      if (!cObj) return;
      const pObj = safePrices.find(p => p.MaGiaSan === selectedMaGiaSan && p.MaSan === selectedMaSan) || null;
      closePicker();
      if (typeof onSelect === 'function') {
        onSelect({ court: cObj, price: pObj });
      }
    });

    renderCourts();
    renderPrices();
    modal.classList.remove('hidden');
  },

  async openInvoiceModal(maHoaDon, options = {}) {
    let modal = document.getElementById('cas-invoice-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-invoice-modal';
      modal.className = 'modal-overlay hidden';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-card modal-xl inv-modal-wide">
        <div class="modal-header">
          <h3>Chi tiết hoá đơn huấn luyện</h3>
          <button type="button" class="icon-btn" id="btn-close-inv-modal">✕</button>
        </div>
        <div class="modal-body" id="inv-modal-body">
          ${Students.renderInlineLoaderHtml('Đang tải tờ hoá đơn...')}
        </div>
      </div>
    `;

    const closeModal = () => modal.classList.add('hidden');
    document.getElementById('btn-close-inv-modal').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };
    modal.classList.remove('hidden');

    try {
      const res = await API.post('getInvoiceDetail', { maHoaDon }, { showProgress: false });
      if (!res.success) {
        document.getElementById('inv-modal-body').innerHTML = `<div style="color:#dc2626;text-align:center;padding:24px;">${Utils.escapeHTML(res.message || 'Lỗi tải hoá đơn.')}</div>`;
        return;
      }

      const { invoice, chiTiet1, chiTiet2, chiTiet3, feeTypes, supplierFeeTypes, courts, courtPrices } = res.data;
      const isEditable = invoice.TrangThaiHoaDon === 'Chờ kiểm tra';
      const safeFeeTypes = Array.isArray(feeTypes) ? feeTypes : [];
      const safeSupplierTypes = Array.isArray(supplierFeeTypes) ? supplierFeeTypes : [];
      const safeCourts = Array.isArray(courts) ? courts : [];
      const safeCourtPrices = Array.isArray(courtPrices) ? courtPrices : [];

      let rows1 = (chiTiet1 || []).map(r => ({ ...r }));
      let rows2 = (chiTiet2 || []).map(r => ({ ...r }));
      let rows3 = (chiTiet3 || []).map(r => ({ ...r }));
      let giamGiaVal = Number(invoice.GiamGia) || 0;

      const parseDecimalQty = (val, fallback = 0) => {
        if (val === undefined || val === null || String(val).trim() === '') return fallback;
        const n = Number(String(val).replace(',', '.').replace(/[^\d.-]/g, ''));
        return isNaN(n) || n < 0 ? fallback : Math.round(n * 100) / 100;
      };

      const defaultSessionQty = (() => {
        const q = parseDecimalQty(invoice.ThoiLuong, 0);
        return q > 0 ? q : 1;
      })();

      const buildDefaultTrainingNote = () => {
        if (!invoice.NgayBooking || invoice.NgayBooking === '—') return '';
        return `Phí huấn luyện cho ngày ${invoice.NgayBooking} - ${invoice.TuGio || ''} - ${invoice.DenGio || ''}`.trim();
      };

      const buildDefaultCourtNote = (tenSan) => {
        const name = tenSan || invoice.TenSan || '';
        return `Phí thuê sân ${name} ngày ${invoice.NgayBooking || ''} - ${invoice.TuGio || ''}-${invoice.DenGio || ''}`.trim();
      };

      const bodyEl = document.getElementById('inv-modal-body');
      bodyEl.innerHTML = `
        <div class="inv-paper-header">
          <div>
            <div class="inv-paper-brand">HOÁ ĐƠN HUẤN LUYỆN</div>
            <div style="font-size:13px;color:#475569;margin-top:4px;">Mã hoá đơn: <span class="code-badge">${Utils.escapeHTML(invoice.MaHoaDon)}</span></div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="rev-pill ${this.pillClass(invoice.TrangThaiHoaDon)}" style="font-size:13px;padding:6px 14px;">
              ${Utils.escapeHTML(invoice.TrangThaiHoaDon)}
            </span>
            <button type="button" class="btn btn-outline btn-sm" id="btn-inv-share-link">
              Chia sẻ link
            </button>
            <button type="button" class="btn btn-outline btn-sm" id="btn-inv-open-preview">
              Xuất PDF / Ảnh
            </button>
          </div>
        </div>

        <div class="inv-paper-meta">
          <div>
            <div>Học viên: <strong>${Utils.escapeHTML(invoice.TenHocVien)}</strong></div>
            <div>Số điện thoại: <strong>${Utils.escapeHTML(invoice.SoDienThoai)}</strong></div>
            <div>Mã học viên: <span class="code-badge">${Utils.escapeHTML(invoice.MaHocVien)}</span></div>
          </div>
          <div>
            <div>Ngày tập: <strong>${Utils.escapeHTML(invoice.NgayBooking)}</strong> (${Utils.escapeHTML(invoice.TuGio)} – ${Utils.escapeHTML(invoice.DenGio)} • <strong>${defaultSessionQty}h</strong>)</div>
            <div>Sân tập: <strong>${Utils.escapeHTML(invoice.TenSan)}</strong></div>
            <div>Mã booking: <span class="code-badge">${Utils.escapeHTML(invoice.MaBooking)}</span></div>
          </div>
        </div>

        <!-- PHẦN 1: PHÍ HUẤN LUYỆN (ChiTiet1) -->
        <div class="inv-section-box">
          <div class="inv-section-head">
            <strong>1. Phí huấn luyện</strong>
            ${isEditable ? `<button type="button" class="btn btn-outline btn-sm" id="btn-add-ct1">+ Thêm dòng</button>` : ''}
          </div>
          <div class="table-responsive">
            <table class="inv-detail-table">
              <thead>
                <tr>
                  <th style="width:190px;">Loại phí</th>
                  <th>Nội dung</th>
                  <th style="width:135px;text-align:right;">Đơn giá (₫)</th>
                  <th style="width:82px;text-align:center;">SL (giờ)</th>
                  <th style="width:130px;text-align:right;">Thành tiền</th>
                  ${isEditable ? '<th style="width:44px;"></th>' : ''}
                </tr>
              </thead>
              <tbody id="inv-ct1-tbody"></tbody>
            </table>
          </div>
        </div>

        <!-- PHẦN 2: PHÍ THUÊ SÂN (ChiTiet3) -->
        <div class="inv-section-box">
          <div class="inv-section-head">
            <strong>2. Phí thuê sân</strong>
            ${isEditable ? `<button type="button" class="btn btn-outline btn-sm" id="btn-add-ct3">+ Thêm dòng</button>` : ''}
          </div>
          <div class="table-responsive">
            <table class="inv-detail-table">
              <thead>
                <tr>
                  <th style="width:240px;">Sân tập &amp; Bảng giá</th>
                  <th>Nội dung</th>
                  <th style="width:135px;text-align:right;">Đơn giá (₫)</th>
                  <th style="width:82px;text-align:center;">SL (giờ)</th>
                  <th style="width:130px;text-align:right;">Thành tiền</th>
                  ${isEditable ? '<th style="width:44px;"></th>' : ''}
                </tr>
              </thead>
              <tbody id="inv-ct3-tbody"></tbody>
            </table>
          </div>
        </div>

        <!-- PHẦN 3: CHI PHÍ KHÁC & DỊCH VỤ (ChiTiet2) -->
        <div class="inv-section-box">
          <div class="inv-section-head">
            <strong>3. Chi phí khác &amp; Dịch vụ</strong>
            ${isEditable ? `<button type="button" class="btn btn-outline btn-sm" id="btn-add-ct2">+ Thêm dòng</button>` : ''}
          </div>
          <div class="table-responsive">
            <table class="inv-detail-table">
              <thead>
                <tr>
                  <th style="width:190px;">Loại phí</th>
                  <th>Nội dung</th>
                  <th style="width:135px;text-align:right;">Đơn giá (₫)</th>
                  <th style="width:82px;text-align:center;">SL</th>
                  <th style="width:130px;text-align:right;">Thành tiền</th>
                  ${isEditable ? '<th style="width:44px;"></th>' : ''}
                </tr>
              </thead>
              <tbody id="inv-ct2-tbody"></tbody>
            </table>
          </div>
        </div>

        <!-- TỔNG TIỀN, GIẢM GIÁ & CÒN THANH TOÁN -->
        <div class="inv-totals-box">
          <div class="inv-total-row">
            <span>Số tiền cần thanh toán:</span>
            <strong id="inv-sum-can-tt">0 ₫</strong>
          </div>
          <div class="inv-total-row">
            <span>Giảm giá (VNĐ):</span>
            ${isEditable
              ? `<input type="text" id="inv-giamgia-input" class="inv-field inv-field-num" inputmode="numeric" style="width:165px;" value="${Utils.escapeHTML(Courts.formatMoneyInput(giamGiaVal))}">`
              : `<strong>${this.formatMoney(giamGiaVal)}</strong>`}
          </div>
          <div class="inv-total-row grand">
            <span>Còn lại thanh toán:</span>
            <span id="inv-sum-con-tt">0 ₫</span>
          </div>
        </div>

        <div class="modal-actions" style="justify-content:space-between;margin-top:20px;">
          <div>
            ${isEditable ? `<button type="button" class="btn btn-danger-soft" id="btn-inv-cancel-status">Huỷ hoá đơn</button>` : ''}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline" id="btn-inv-close-bottom">Đóng</button>
            ${isEditable ? `
              <button type="button" class="btn btn-secondary" id="btn-inv-save-draft">Lưu thay đổi</button>
              <button type="button" class="btn btn-primary" id="btn-inv-confirm-official">Xác nhận hoá đơn</button>
            ` : ''}
          </div>
        </div>
      `;

      document.getElementById('btn-inv-close-bottom').onclick = closeModal;

      document.getElementById('btn-inv-share-link').addEventListener('click', () => {
        if (typeof this.openShareInvoiceModal === 'function') {
          this.openShareInvoiceModal([invoice.MaHoaDon], 'single', isEditable);
        }
      });

      const recalcTotals = () => {
        const sum1 = rows1.reduce((s, r) => s + Math.round(Math.max(0, Number(r.DonGia) || 0) * parseDecimalQty(r.SoLuong, 0)), 0);
        const sum2 = rows2.reduce((s, r) => s + Math.round(Math.max(0, Number(r.DonGia) || 0) * parseDecimalQty(r.SoLuong, 0)), 0);
        const sum3 = rows3.reduce((s, r) => s + Math.round(Math.max(0, Number(r.DonGia) || 0) * parseDecimalQty(r.SoLuong, 0)), 0);
        const canTT = Math.max(0, sum1 + sum2 + sum3);
        const conTT = Math.max(0, canTT - Math.max(0, giamGiaVal));
        document.getElementById('inv-sum-can-tt').textContent = this.formatMoney(canTT);
        document.getElementById('inv-sum-con-tt').textContent = this.formatMoney(conTT);
        return { canTT, conTT };
      };

      const renderCT1 = () => {
        const tb = document.getElementById('inv-ct1-tbody');
        if (!rows1.length) {
          tb.innerHTML = `<tr><td colspan="${isEditable ? 6 : 5}" style="text-align:center;color:#94a3b8;padding:18px;">Chưa có mục phí huấn luyện.</td></tr>`;
          recalcTotals();
          return;
        }
        tb.innerHTML = '';
        rows1.forEach((r, idx) => {
          const tr = document.createElement('tr');
          const dg = Math.max(0, Number(r.DonGia) || 0);
          const sl = Math.max(0, parseDecimalQty(r.SoLuong, 0));
          const tt = Math.round(dg * sl);
          if (isEditable) {
            tr.innerHTML = `
              <td>
                <select class="inv-field ct1-type">
                  <option value="">-- Chọn loại phí --</option>
                  ${safeFeeTypes.map(f => `<option value="${Utils.escapeHTML(f.MaLoaiPhi)}" ${f.MaLoaiPhi === r.MaLoaiPhi ? 'selected' : ''}>${Utils.escapeHTML(f.TenPhi)}</option>`).join('')}
                </select>
              </td>
              <td><input type="text" class="inv-field ct1-desc" value="${Utils.escapeHTML(r.NoiDung || '')}" placeholder="Nhập nội dung..."></td>
              <td><input type="text" class="inv-field inv-field-num ct1-price" inputmode="numeric" value="${Utils.escapeHTML(Courts.formatMoneyInput(dg))}"></td>
              <td><input type="number" class="inv-field inv-field-qty ct1-qty" min="0" step="any" inputmode="decimal" value="${sl}"></td>
              <td class="ct1-tt" style="text-align:right;font-weight:700;color:#0f172a;">${this.formatMoney(tt)}</td>
              <td style="text-align:center;"><button type="button" class="inv-row-del-btn ct1-del" title="Xoá dòng">✕</button></td>
            `;
            tr.querySelector('.ct1-type').addEventListener('change', (e) => {
              r.MaLoaiPhi = e.target.value;
              const matched = safeFeeTypes.find(f => f.MaLoaiPhi === r.MaLoaiPhi);
              r.TenPhi = matched ? matched.TenPhi : '';
            });
            tr.querySelector('.ct1-desc').addEventListener('input', (e) => { r.NoiDung = e.target.value; });
            tr.querySelector('.ct1-price').addEventListener('input', (e) => {
              e.target.value = Courts.formatMoneyInput(e.target.value);
              r.DonGia = Math.max(0, Courts.parseMoneyNumber(e.target.value) || 0);
              tr.querySelector('.ct1-tt').textContent = this.formatMoney(Math.round(r.DonGia * parseDecimalQty(r.SoLuong, 0)));
              recalcTotals();
            });
            tr.querySelector('.ct1-qty').addEventListener('input', (e) => {
              r.SoLuong = parseDecimalQty(e.target.value, 0);
              tr.querySelector('.ct1-tt').textContent = this.formatMoney(Math.round((Number(r.DonGia) || 0) * r.SoLuong));
              recalcTotals();
            });
            tr.querySelector('.ct1-del').addEventListener('click', () => {
              rows1.splice(idx, 1);
              renderCT1();
            });
          } else {
            tr.innerHTML = `
              <td><strong>${Utils.escapeHTML(r.TenPhi || r.MaLoaiPhi || '—')}</strong></td>
              <td>${Utils.escapeHTML(r.NoiDung || '—')}</td>
              <td style="text-align:right;">${this.formatMoney(dg)}</td>
              <td style="text-align:center;">${sl}</td>
              <td style="text-align:right;font-weight:700;">${this.formatMoney(tt)}</td>
            `;
          }
          tb.appendChild(tr);
        });
        recalcTotals();
      };

      const renderCT3 = () => {
        const tb = document.getElementById('inv-ct3-tbody');
        if (!rows3.length) {
          tb.innerHTML = `<tr><td colspan="${isEditable ? 6 : 5}" style="text-align:center;color:#94a3b8;padding:18px;">Chưa có mục phí thuê sân.</td></tr>`;
          recalcTotals();
          return;
        }
        tb.innerHTML = '';
        rows3.forEach((r, idx) => {
          const tr = document.createElement('tr');
          const dg = Math.max(0, Number(r.DonGia) || 0);
          const sl = Math.max(0, parseDecimalQty(r.SoLuong, 0));
          const tt = Math.round(dg * sl);

          const cMatched = safeCourts.find(c => c.MaSan === r.MaSan);
          const pMatched = safeCourtPrices.find(p => p.MaGiaSan === r.MaGiaSan);
          const tenSan = r.TenSan || (cMatched ? cMatched.TenSan : r.MaSan) || '';
          const diaChi = r.DiaChiSan || (cMatched ? cMatched.DiaChi : '') || '';
          const tenGiaSan = r.TenGiaSan || (pMatched ? pMatched.TenGiaSan : '') || '';
          const giaGoc = pMatched ? pMatched.DonGiaThue : (r.DonGiaThueGoc || 0);
          const slotInfo = (pMatched && pMatched.LoaiGia === 'Giá theo khung giờ' && pMatched.GioTu)
            ? ` (${pMatched.GioTu}–${pMatched.GioDen})`
            : '';

          const courtSummaryHtml = `
            <div style="font-weight:700;color:#0f172a;line-height:1.35;">${Utils.escapeHTML(tenSan || 'Chưa chọn sân')}</div>
            ${diaChi ? `<div style="font-size:11.5px;color:#64748b;margin-top:2px;">${Utils.escapeHTML(diaChi)}</div>` : ''}
            ${r.MaGiaSan ? `
              <div style="font-size:11.5px;color:#1d4ed8;margin-top:3px;">
                Giá: <strong>${Utils.escapeHTML(tenGiaSan || r.MaGiaSan)}</strong>${Utils.escapeHTML(slotInfo)} — ${this.formatMoney(giaGoc)}
              </div>
            ` : `<div style="font-size:11px;color:#94a3b8;margin-top:2px;">Chưa chọn bảng giá sân</div>`}
          `;

          if (isEditable) {
            tr.innerHTML = `
              <td>
                ${courtSummaryHtml}
                <button type="button" class="btn btn-outline btn-sm ct3-pick-btn" style="margin-top:6px;padding:3px 9px;font-size:11.5px;">
                  Chọn sân / bảng giá
                </button>
              </td>
              <td><input type="text" class="inv-field ct3-desc" value="${Utils.escapeHTML(r.NoiDung || '')}" placeholder="Phí thuê sân..."></td>
              <td><input type="text" class="inv-field inv-field-num ct3-price" inputmode="numeric" value="${Utils.escapeHTML(Courts.formatMoneyInput(dg))}"></td>
              <td><input type="number" class="inv-field inv-field-qty ct3-qty" min="0" step="any" inputmode="decimal" value="${sl}"></td>
              <td class="ct3-tt" style="text-align:right;font-weight:700;color:#0f172a;">${this.formatMoney(tt)}</td>
              <td style="text-align:center;"><button type="button" class="inv-row-del-btn ct3-del" title="Xoá dòng">✕</button></td>
            `;

            const descInp = tr.querySelector('.ct3-desc');
            const priceInp = tr.querySelector('.ct3-price');
            const qtyInp = tr.querySelector('.ct3-qty');
            const ttCell = tr.querySelector('.ct3-tt');

            tr.querySelector('.ct3-pick-btn').addEventListener('click', () => {
              this.openCourtPricePickerModal({
                courts: safeCourts,
                courtPrices: safeCourtPrices,
                currentMaSan: r.MaSan || invoice.MaSan || '',
                currentMaGiaSan: r.MaGiaSan || '',
                onSelect: ({ court, price }) => {
                  const prevDefault = buildDefaultCourtNote(r.TenSan);
                  r.MaSan = court.MaSan;
                  r.TenSan = court.TenSan;
                  r.DiaChiSan = court.DiaChi || '';
                  if (price) {
                    r.MaGiaSan = price.MaGiaSan;
                    r.TenGiaSan = price.TenGiaSan || '';
                    r.DonGiaThueGoc = Number(price.DonGiaThue) || 0;
                    r.LoaiGia = price.LoaiGia || '';
                    r.GioTu = price.GioTu || '';
                    r.GioDen = price.GioDen || '';
                    r.DonGia = Math.max(0, Number(price.DonGiaThue) || 0);
                  } else {
                    r.MaGiaSan = '';
                    r.TenGiaSan = '';
                    r.DonGiaThueGoc = 0;
                    r.LoaiGia = '';
                    r.GioTu = '';
                    r.GioDen = '';
                  }
                  if (!r.NoiDung || r.NoiDung === prevDefault || r.NoiDung.startsWith('Phí thuê sân ')) {
                    r.NoiDung = buildDefaultCourtNote(court.TenSan);
                  }
                  renderCT3();
                }
              });
            });

            descInp.addEventListener('input', (e) => { r.NoiDung = e.target.value; });
            priceInp.addEventListener('input', (e) => {
              e.target.value = Courts.formatMoneyInput(e.target.value);
              r.DonGia = Math.max(0, Courts.parseMoneyNumber(e.target.value) || 0);
              ttCell.textContent = this.formatMoney(Math.round(r.DonGia * parseDecimalQty(r.SoLuong, 0)));
              recalcTotals();
            });
            qtyInp.addEventListener('input', (e) => {
              r.SoLuong = parseDecimalQty(e.target.value, 0);
              ttCell.textContent = this.formatMoney(Math.round((Number(r.DonGia) || 0) * r.SoLuong));
              recalcTotals();
            });
            tr.querySelector('.ct3-del').addEventListener('click', () => {
              rows3.splice(idx, 1);
              renderCT3();
            });
          } else {
            tr.innerHTML = `
              <td>${courtSummaryHtml}</td>
              <td>${Utils.escapeHTML(r.NoiDung || '—')}</td>
              <td style="text-align:right;">${this.formatMoney(dg)}</td>
              <td style="text-align:center;">${sl}</td>
              <td style="text-align:right;font-weight:700;">${this.formatMoney(tt)}</td>
            `;
          }
          tb.appendChild(tr);
        });
        recalcTotals();
      };

      const renderCT2 = () => {
        const tb = document.getElementById('inv-ct2-tbody');
        if (!rows2.length) {
          tb.innerHTML = `<tr><td colspan="${isEditable ? 6 : 5}" style="text-align:center;color:#94a3b8;padding:18px;">Chưa có mục chi phí khác &amp; dịch vụ.</td></tr>`;
          recalcTotals();
          return;
        }
        tb.innerHTML = '';
        rows2.forEach((r, idx) => {
          const tr = document.createElement('tr');
          const dg = Math.max(0, Number(r.DonGia) || 0);
          const sl = Math.max(0, parseDecimalQty(r.SoLuong, 0));
          const tt = Math.round(dg * sl);
          if (isEditable) {
            tr.innerHTML = `
              <td>
                <select class="inv-field ct2-type">
                  <option value="">-- Chọn loại phí --</option>
                  ${safeSupplierTypes.map(f => `<option value="${Utils.escapeHTML(f.MaLoaiPhiNCC)}" ${f.MaLoaiPhiNCC === r.MaLoaiPhiNCC ? 'selected' : ''}>${Utils.escapeHTML(f.TenPhi)}</option>`).join('')}
                </select>
              </td>
              <td><input type="text" class="inv-field ct2-desc" value="${Utils.escapeHTML(r.NoiDung || '')}" placeholder="VD: Nước uống, nhặt banh..."></td>
              <td><input type="text" class="inv-field inv-field-num ct2-price" inputmode="numeric" value="${Utils.escapeHTML(Courts.formatMoneyInput(dg))}"></td>
              <td><input type="number" class="inv-field inv-field-qty ct2-qty" min="0" step="any" inputmode="decimal" value="${sl}"></td>
              <td class="ct2-tt" style="text-align:right;font-weight:700;color:#0f172a;">${this.formatMoney(tt)}</td>
              <td style="text-align:center;"><button type="button" class="inv-row-del-btn ct2-del" title="Xoá dòng">✕</button></td>
            `;

            const typeSel = tr.querySelector('.ct2-type');
            const descInp = tr.querySelector('.ct2-desc');
            const priceInp = tr.querySelector('.ct2-price');
            const qtyInp = tr.querySelector('.ct2-qty');
            const ttCell = tr.querySelector('.ct2-tt');

            typeSel.addEventListener('change', (e) => {
              r.MaLoaiPhiNCC = e.target.value;
              const matched = safeSupplierTypes.find(f => f.MaLoaiPhiNCC === r.MaLoaiPhiNCC);
              if (matched) {
                r.TenPhiNCC = matched.TenPhi;
                r.DonGia = Math.max(0, Number(matched.MucPhi) || 0);
                r.SoLuong = 1;
                priceInp.value = Courts.formatMoneyInput(r.DonGia);
                qtyInp.value = 1;
                if (!r.NoiDung) {
                  r.NoiDung = matched.TenPhi;
                  descInp.value = matched.TenPhi;
                }
                ttCell.textContent = this.formatMoney(Math.round(r.DonGia * r.SoLuong));
                recalcTotals();
              } else {
                r.TenPhiNCC = '';
              }
            });

            descInp.addEventListener('input', (e) => { r.NoiDung = e.target.value; });
            priceInp.addEventListener('input', (e) => {
              e.target.value = Courts.formatMoneyInput(e.target.value);
              r.DonGia = Math.max(0, Courts.parseMoneyNumber(e.target.value) || 0);
              ttCell.textContent = this.formatMoney(Math.round(r.DonGia * parseDecimalQty(r.SoLuong, 0)));
              recalcTotals();
            });
            qtyInp.addEventListener('input', (e) => {
              r.SoLuong = parseDecimalQty(e.target.value, 0);
              ttCell.textContent = this.formatMoney(Math.round((Number(r.DonGia) || 0) * r.SoLuong));
              recalcTotals();
            });
            tr.querySelector('.ct2-del').addEventListener('click', () => {
              rows2.splice(idx, 1);
              renderCT2();
            });
          } else {
            tr.innerHTML = `
              <td><strong>${Utils.escapeHTML(r.TenPhiNCC || r.MaLoaiPhiNCC || '—')}</strong></td>
              <td>${Utils.escapeHTML(r.NoiDung || '—')}</td>
              <td style="text-align:right;">${this.formatMoney(dg)}</td>
              <td style="text-align:center;">${sl}</td>
              <td style="text-align:right;font-weight:700;">${this.formatMoney(tt)}</td>
            `;
          }
          tb.appendChild(tr);
        });
        recalcTotals();
      };

      renderCT1();
      renderCT3();
      renderCT2();

      document.getElementById('btn-inv-open-preview').addEventListener('click', () => {
        const totals = recalcTotals();
        this.openInvoiceExportPreview({
          invoice: {
            ...invoice,
            SoTienCanThanhToan: totals.canTT,
            GiamGia: giamGiaVal,
            SoTienConThanhToan: totals.conTT
          },
          chiTiet1: rows1.map(r => {
            const matched = safeFeeTypes.find(f => f.MaLoaiPhi === r.MaLoaiPhi);
            return { ...r, TenPhi: r.TenPhi || (matched ? matched.TenPhi : r.MaLoaiPhi) };
          }),
          chiTiet2: rows2.map(r => {
            const matched = safeSupplierTypes.find(f => f.MaLoaiPhiNCC === r.MaLoaiPhiNCC);
            return { ...r, TenPhiNCC: r.TenPhiNCC || (matched ? matched.TenPhi : r.MaLoaiPhiNCC) };
          }),
          chiTiet3: rows3.map(r => {
            const cM = safeCourts.find(c => c.MaSan === r.MaSan);
            const pM = safeCourtPrices.find(p => p.MaGiaSan === r.MaGiaSan);
            return {
              ...r,
              TenSan: r.TenSan || (cM ? cM.TenSan : r.MaSan),
              DiaChiSan: r.DiaChiSan || (cM ? cM.DiaChi : ''),
              TenGiaSan: r.TenGiaSan || (pM ? pM.TenGiaSan : '')
            };
          })
        });
      });

      if (isEditable) {
        document.getElementById('btn-add-ct1').addEventListener('click', () => {
          rows1.push({
            MaHoaDonChiTiet1: '',
            MaLoaiPhi: '',
            TenPhi: '',
            DonGia: 0,
            SoLuong: defaultSessionQty,
            NoiDung: buildDefaultTrainingNote()
          });
          renderCT1();
        });
        document.getElementById('btn-add-ct2').addEventListener('click', () => {
          rows2.push({ MaHoaDonChiTiet2: '', MaLoaiPhiNCC: '', TenPhiNCC: '', DonGia: 0, SoLuong: 1, NoiDung: '' });
          renderCT2();
        });
        document.getElementById('btn-add-ct3').addEventListener('click', () => {
          this.openCourtPricePickerModal({
            courts: safeCourts,
            courtPrices: safeCourtPrices,
            currentMaSan: invoice.MaSan || '',
            currentMaGiaSan: '',
            onSelect: ({ court, price }) => {
              rows3.push({
                MaHoaDonChiTiet3: '',
                MaSan: court.MaSan,
                TenSan: court.TenSan,
                DiaChiSan: court.DiaChi || '',
                MaGiaSan: price ? price.MaGiaSan : '',
                TenGiaSan: price ? (price.TenGiaSan || '') : '',
                DonGiaThueGoc: price ? (Number(price.DonGiaThue) || 0) : 0,
                LoaiGia: price ? (price.LoaiGia || '') : '',
                GioTu: price ? (price.GioTu || '') : '',
                GioDen: price ? (price.GioDen || '') : '',
                DonGia: price ? Math.max(0, Number(price.DonGiaThue) || 0) : 0,
                SoLuong: defaultSessionQty,
                NoiDung: buildDefaultCourtNote(court.TenSan)
              });
              renderCT3();
            }
          });
        });

        const ggInput = document.getElementById('inv-giamgia-input');
        ggInput.addEventListener('input', () => {
          ggInput.value = Courts.formatMoneyInput(ggInput.value);
          giamGiaVal = Math.max(0, Courts.parseMoneyNumber(ggInput.value) || 0);
          recalcTotals();
        });

        const submitSave = async (confirmOfficial) => {
          try {
            const saveRes = await SyncUI.run(confirmOfficial ? 'Đang xác nhận hoá đơn & trừ ví...' : 'Đang lưu hoá đơn...', () =>
              API.post('saveInvoiceDraftOrConfirm', {
                maHoaDon,
                giamGia: giamGiaVal,
                chiTiet1: rows1,
                chiTiet2: rows2,
                chiTiet3: rows3,
                confirm: confirmOfficial
              }, { showProgress: false })
            );
            if (!saveRes) return;
            if (saveRes.success) {
              Utils.showToast(saveRes.message, 'success');
              closeModal();

              const found = this.invoices.find(x => x.MaHoaDon === maHoaDon);
              if (found && saveRes.data) {
                Object.assign(found, saveRes.data);
              }
              if (document.getElementById('rev-list-pending')) {
                if (confirmOfficial) {
                  this.rightSubTab = 'Hoá đơn chính thức';
                  document.querySelectorAll('#rev-right-subtabs .rev-subtab-btn').forEach(b => {
                    b.classList.toggle('active', b.dataset.st === 'Hoá đơn chính thức');
                  });
                }
                this.renderAllViews(maHoaDon, 'updated');
              }

              if (typeof options.onChange === 'function') {
                options.onChange({
                  action: 'saved',
                  confirmOfficial: Boolean(confirmOfficial),
                  maHoaDon,
                  data: saveRes.data
                });
              }
            } else {
              Utils.showToast(saveRes.message || 'Thao tác thất bại.', 'error');
            }
          } catch (err) {
            Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
          }
        };

        document.getElementById('btn-inv-save-draft').addEventListener('click', () => submitSave(false));

        document.getElementById('btn-inv-confirm-official').addEventListener('click', () => {
          const { conTT } = recalcTotals();
          Students.showConfirmModal({
            title: 'Xác nhận hoá đơn chính thức',
            message: `Xác nhận hoá đơn <strong>${Utils.escapeHTML(maHoaDon)}</strong> với số tiền <strong>${this.formatMoney(conTT)}</strong>?<br><br><strong>Lưu ý:</strong> Hoá đơn được xác nhận sẽ <strong>trừ trực tiếp vào Ví điện tử</strong> của học viên <strong>${Utils.escapeHTML(invoice.TenHocVien)}</strong> và không thể chỉnh sửa sau đó.`,
            confirmText: 'Xác nhận & Trừ ví',
            variant: 'info',
            onConfirm: () => submitSave(true)
          });
        });

        document.getElementById('btn-inv-cancel-status').addEventListener('click', () => {
          Students.showConfirmModal({
            title: 'Xác nhận huỷ hoá đơn',
            message: `Chuyển hoá đơn <strong>${Utils.escapeHTML(maHoaDon)}</strong> sang trạng thái <strong>Đã huỷ</strong>?<br>Sau khi huỷ sẽ không thể chỉnh sửa lại.`,
            confirmText: 'Huỷ hoá đơn',
            variant: 'danger',
            onConfirm: async () => {
              const cancelRes = await SyncUI.run('Đang huỷ hoá đơn...', () =>
                API.post('cancelInvoice', { maHoaDon }, { showProgress: false })
              );
              if (cancelRes && cancelRes.success) {
                Utils.showToast(cancelRes.message, 'success');
                closeModal();

                const found = this.invoices.find(x => x.MaHoaDon === maHoaDon);
                if (found) found.TrangThaiHoaDon = 'Đã huỷ';
                if (document.getElementById('rev-list-pending')) {
                  this.renderAllViews(maHoaDon, 'updated');
                }

                if (typeof options.onChange === 'function') {
                  options.onChange({
                    action: 'cancelled',
                    maHoaDon
                  });
                }
              } else if (cancelRes) {
                Utils.showToast(cancelRes.message || 'Huỷ thất bại.', 'error');
              }
            }
          });
        });
      }
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
    }
  },

  async openCreateInvoiceModal(options = {}) {
    const filterMaHV = String(options.maHocVien || '').trim();
    const filterTenHV = String(options.tenHocVien || '').trim();

    let modal = document.getElementById('cas-rev-create-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-rev-create-modal';
      modal.className = 'modal-overlay hidden';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-card modal-lg">
        <div class="modal-header">
          <h3>Thêm mới hoá đơn huấn luyện</h3>
          <button type="button" class="icon-btn" id="btn-close-rev-create">✕</button>
        </div>
        <div class="modal-body">
          ${filterMaHV ? `
            <div style="margin-bottom:12px;padding:9px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;font-size:13px;color:#1e3a8a;">
              Đang lọc buổi tập chưa có hoá đơn của học viên: <strong>${Utils.escapeHTML(filterTenHV || filterMaHV)}</strong>
              <span class="code-badge" style="margin-left:6px;font-size:11px;">${Utils.escapeHTML(filterMaHV)}</span>
            </div>
          ` : ''}
          <div class="form-group" style="margin-bottom:8px;">
            <label for="rev-bk-search">Chọn buổi huấn luyện <span class="req">*</span></label>
            <input type="text" id="rev-bk-search" placeholder="${filterMaHV ? 'Tìm theo ngày tập, sân tập, mã booking...' : 'Tìm theo tên học viên, SĐT, ngày tập...'}">
          </div>
          <div id="rev-bk-pick-list" class="tl-booking-pick-list">
            ${Students.renderInlineLoaderHtml('Đang tải danh sách buổi huấn luyện...', false)}
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-outline" id="btn-cancel-rev-create">Huỷ bỏ</button>
            <button type="button" class="btn btn-primary" id="btn-confirm-rev-create" disabled>Tạo hoá đơn</button>
          </div>
        </div>
      </div>
    `;

    const closeModal = () => modal.classList.add('hidden');
    document.getElementById('btn-close-rev-create').onclick = closeModal;
    document.getElementById('btn-cancel-rev-create').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };
    modal.classList.remove('hidden');

    let availableBookings = [];
    let selectedBk = null;
    const listEl = document.getElementById('rev-bk-pick-list');
    const createBtn = document.getElementById('btn-confirm-rev-create');

    const renderList = (kw = '') => {
      const q = Students.normalizeVN(kw);
      const filtered = q
        ? availableBookings.filter(b => Students.normalizeVN(`${b.TenHocVien} ${b.SoDienThoai} ${b.NgayBooking} ${b.TenSan} ${b.MaBooking}`).includes(q))
        : availableBookings;

      if (!filtered.length) {
        listEl.innerHTML = `<div style="text-align:center;padding:24px;color:#64748b;">${filterMaHV ? 'Học viên này không còn buổi huấn luyện nào chưa có hoá đơn.' : 'Không có buổi huấn luyện nào chưa có hoá đơn.'}</div>`;
        return;
      }

      listEl.innerHTML = '';
      filtered.slice(0, 60).forEach(b => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = `tl-booking-pick-item ${selectedBk && selectedBk.MaBooking === b.MaBooking ? 'selected' : ''}`;
        item.innerHTML = `
          <div>
            <strong>${Utils.escapeHTML(b.NgayBooking)} (${Utils.escapeHTML(b.TuGio)}–${Utils.escapeHTML(b.DenGio)}) — ${Utils.escapeHTML(b.TenHocVien)}</strong>
            <div style="font-size:12px;color:#64748b;">Sân: ${Utils.escapeHTML(b.TenSan)} • ${Utils.escapeHTML(b.TrangThai)}</div>
          </div>
          <div>
            <span class="status-pill active">Chưa có hoá đơn</span>
          </div>
        `;

        item.addEventListener('click', () => {
          selectedBk = b;
          listEl.querySelectorAll('.tl-booking-pick-item').forEach(x => x.classList.remove('selected'));
          item.classList.add('selected');
          createBtn.disabled = false;
        });
        listEl.appendChild(item);
      });
    };

    try {
      const res = await API.post('listBookingsForInvoiceModal', {}, { showProgress: false });
      if (res.success) {
        const allBookings = (res.data && res.data.bookings) || [];
        availableBookings = allBookings.filter(b => !b.HasInvoice && (!filterMaHV || b.MaHocVien === filterMaHV));
        renderList();
        document.getElementById('rev-bk-search').addEventListener('input', (e) => renderList(e.target.value));
      }
    } catch (_) {}

    createBtn.onclick = async () => {
      if (!selectedBk) return;
      createBtn.disabled = true;
      createBtn.textContent = 'Đang tạo...';
      try {
        const res = await SyncUI.run('Đang tạo hoá đơn...', () =>
          API.post('createInvoiceManual', { maBooking: selectedBk.MaBooking }, { showProgress: false })
        );
        if (res && res.success) {
          Utils.showToast(res.message, 'success');
          closeModal();

          if (typeof options.onCreated === 'function') {
            await options.onCreated(res.data.MaHoaDon);
            this.openInvoiceModal(res.data.MaHoaDon, {
              onChange: options.onInvoiceChange
            });
          } else {
            await this.fetchInvoices(res.data.MaHoaDon, 'added');
            this.openInvoiceModal(res.data.MaHoaDon);
          }
        } else if (res) {
          Utils.showToast(res.message || 'Không thể tạo hoá đơn.', 'error');
        }
      } finally {
        createBtn.disabled = false;
        createBtn.textContent = 'Tạo hoá đơn';
      }
    };
  }
});