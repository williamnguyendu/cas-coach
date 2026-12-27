/**
 * revenue-invoice-modal.js - Popup Tờ Hoá đơn (Xem / Sửa / Xác nhận / Huỷ / Chia sẻ link online)
 * & Popup Thêm mới Hoá đơn thủ công (chỉ hiện booking chưa có hoá đơn)
 */
Object.assign(Revenue, {
  async openInvoiceModal(maHoaDon) {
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

      const { invoice, chiTiet1, chiTiet2, feeTypes, supplierFeeTypes } = res.data;
      const isEditable = invoice.TrangThaiHoaDon === 'Chờ kiểm tra';
      const safeFeeTypes = Array.isArray(feeTypes) ? feeTypes : [];
      const safeSupplierTypes = Array.isArray(supplierFeeTypes) ? supplierFeeTypes : [];

      let rows1 = chiTiet1.map(r => ({ ...r }));
      let rows2 = chiTiet2.map(r => ({ ...r }));
      let giamGiaVal = Number(invoice.GiamGia) || 0;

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
            <div>Ngày tập: <strong>${Utils.escapeHTML(invoice.NgayBooking)}</strong> (${Utils.escapeHTML(invoice.TuGio)} – ${Utils.escapeHTML(invoice.DenGio)})</div>
            <div>Sân tập: <strong>${Utils.escapeHTML(invoice.TenSan)}</strong></div>
            <div>Mã booking: <span class="code-badge">${Utils.escapeHTML(invoice.MaBooking)}</span></div>
          </div>
        </div>

        <!-- PHẦN 1: PHÍ HUẤN LUYỆN -->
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
                  <th style="width:76px;text-align:center;">SL</th>
                  <th style="width:130px;text-align:right;">Thành tiền</th>
                  ${isEditable ? '<th style="width:44px;"></th>' : ''}
                </tr>
              </thead>
              <tbody id="inv-ct1-tbody"></tbody>
            </table>
          </div>
        </div>

        <!-- PHẦN 2: CHI PHÍ KHÁC & DỊCH VỤ -->
        <div class="inv-section-box">
          <div class="inv-section-head">
            <strong>2. Chi phí khác &amp; Dịch vụ</strong>
            ${isEditable ? `<button type="button" class="btn btn-outline btn-sm" id="btn-add-ct2">+ Thêm dòng</button>` : ''}
          </div>
          <div class="table-responsive">
            <table class="inv-detail-table">
              <thead>
                <tr>
                  <th style="width:190px;">Loại phí</th>
                  <th>Nội dung</th>
                  <th style="width:135px;text-align:right;">Đơn giá (₫)</th>
                  <th style="width:76px;text-align:center;">SL</th>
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
        const sum1 = rows1.reduce((s, r) => s + Math.round((Number(r.DonGia) || 0) * (Number(r.SoLuong) || 0)), 0);
        const sum2 = rows2.reduce((s, r) => s + Math.round((Number(r.DonGia) || 0) * (Number(r.SoLuong) || 0)), 0);
        const canTT = Math.max(0, sum1 + sum2);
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
          const tt = Math.round((Number(r.DonGia) || 0) * (Number(r.SoLuong) || 0));
          if (isEditable) {
            tr.innerHTML = `
              <td>
                <select class="inv-field ct1-type">
                  <option value="">-- Chọn loại phí --</option>
                  ${safeFeeTypes.map(f => `<option value="${Utils.escapeHTML(f.MaLoaiPhi)}" ${f.MaLoaiPhi === r.MaLoaiPhi ? 'selected' : ''}>${Utils.escapeHTML(f.TenPhi)}</option>`).join('')}
                </select>
              </td>
              <td><input type="text" class="inv-field ct1-desc" value="${Utils.escapeHTML(r.NoiDung || '')}" placeholder="Nhập nội dung..."></td>
              <td><input type="text" class="inv-field inv-field-num ct1-price" inputmode="numeric" value="${Utils.escapeHTML(Courts.formatMoneyInput(r.DonGia))}"></td>
              <td><input type="number" class="inv-field inv-field-qty ct1-qty" min="0" step="0.5" value="${r.SoLuong}"></td>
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
              r.DonGia = Courts.parseMoneyNumber(e.target.value) || 0;
              tr.querySelector('.ct1-tt').textContent = this.formatMoney(Math.round(r.DonGia * (Number(r.SoLuong) || 0)));
              recalcTotals();
            });
            tr.querySelector('.ct1-qty').addEventListener('input', (e) => {
              r.SoLuong = Math.max(0, Number(e.target.value) || 0);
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
              <td style="text-align:right;">${this.formatMoney(r.DonGia)}</td>
              <td style="text-align:center;">${r.SoLuong}</td>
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
          const tt = Math.round((Number(r.DonGia) || 0) * (Number(r.SoLuong) || 0));
          if (isEditable) {
            tr.innerHTML = `
              <td>
                <select class="inv-field ct2-type">
                  <option value="">-- Chọn loại phí --</option>
                  ${safeSupplierTypes.map(f => `<option value="${Utils.escapeHTML(f.MaLoaiPhiNCC)}" ${f.MaLoaiPhiNCC === r.MaLoaiPhiNCC ? 'selected' : ''}>${Utils.escapeHTML(f.TenPhi)}</option>`).join('')}
                </select>
              </td>
              <td><input type="text" class="inv-field ct2-desc" value="${Utils.escapeHTML(r.NoiDung || '')}" placeholder="VD: Thuê sân, nước uống, nhặt banh..."></td>
              <td><input type="text" class="inv-field inv-field-num ct2-price" inputmode="numeric" value="${Utils.escapeHTML(Courts.formatMoneyInput(r.DonGia))}"></td>
              <td><input type="number" class="inv-field inv-field-qty ct2-qty" min="0" step="0.5" value="${r.SoLuong}"></td>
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
                r.DonGia = Number(matched.MucPhi) || 0;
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
              r.DonGia = Courts.parseMoneyNumber(e.target.value) || 0;
              ttCell.textContent = this.formatMoney(Math.round(r.DonGia * (Number(r.SoLuong) || 0)));
              recalcTotals();
            });
            qtyInp.addEventListener('input', (e) => {
              r.SoLuong = Math.max(0, Number(e.target.value) || 0);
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
              <td style="text-align:right;">${this.formatMoney(r.DonGia)}</td>
              <td style="text-align:center;">${r.SoLuong}</td>
              <td style="text-align:right;font-weight:700;">${this.formatMoney(tt)}</td>
            `;
          }
          tb.appendChild(tr);
        });
        recalcTotals();
      };

      renderCT1();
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
          })
        });
      });

      if (isEditable) {
        document.getElementById('btn-add-ct1').addEventListener('click', () => {
          rows1.push({ MaHoaDonChiTiet1: '', MaLoaiPhi: '', TenPhi: '', DonGia: 0, SoLuong: 1, NoiDung: '' });
          renderCT1();
        });
        document.getElementById('btn-add-ct2').addEventListener('click', () => {
          rows2.push({ MaHoaDonChiTiet2: '', MaLoaiPhiNCC: '', TenPhiNCC: '', DonGia: 0, SoLuong: 1, NoiDung: '' });
          renderCT2();
        });

        const ggInput = document.getElementById('inv-giamgia-input');
        ggInput.addEventListener('input', () => {
          ggInput.value = Courts.formatMoneyInput(ggInput.value);
          giamGiaVal = Courts.parseMoneyNumber(ggInput.value) || 0;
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
              if (confirmOfficial) {
                this.rightSubTab = 'Hoá đơn chính thức';
                document.querySelectorAll('#rev-right-subtabs .rev-subtab-btn').forEach(b => {
                  b.classList.toggle('active', b.dataset.st === 'Hoá đơn chính thức');
                });
              }
              this.renderAllViews(maHoaDon, 'updated');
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
                this.renderAllViews(maHoaDon, 'updated');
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

  async openCreateInvoiceModal() {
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
          <div class="form-group" style="margin-bottom:8px;">
            <label for="rev-bk-search">Chọn buổi huấn luyện <span class="req">*</span></label>
            <input type="text" id="rev-bk-search" placeholder="Tìm theo tên học viên, SĐT, ngày tập...">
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
        ? availableBookings.filter(b => Students.normalizeVN(`${b.TenHocVien} ${b.SoDienThoai} ${b.NgayBooking} ${b.MaBooking}`).includes(q))
        : availableBookings;

      if (!filtered.length) {
        listEl.innerHTML = `<div style="text-align:center;padding:24px;color:#64748b;">Không có buổi huấn luyện nào chưa có hoá đơn.</div>`;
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
        availableBookings = allBookings.filter(b => !b.HasInvoice);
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
          await this.fetchInvoices(res.data.MaHoaDon, 'added');
          this.openInvoiceModal(res.data.MaHoaDon);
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