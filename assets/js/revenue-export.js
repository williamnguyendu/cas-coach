/**
 * revenue-export.js - Xem trước, Chia sẻ link công khai & Xuất Hoá đơn đơn lẻ (A4) / Hoá đơn tổng hợp (PDF A4 / 1 Ảnh PNG)
 * Thứ tự hiển thị: 1. Phí huấn luyện (CT1) -> 2. Phí thuê sân (CT3) -> 3. Chi phí khác & Dịch vụ (CT2)
 */
Object.assign(Revenue, {
  /* =========================================================
     0. CHIA SẺ LINK HOÁ ĐƠN ONLINE (KHÔNG CẦN ĐĂNG NHẬP)
  ========================================================= */
  async openShareInvoiceModal(maHoaDons, mode = 'single', isDraftHint = false) {
    const ids = Array.isArray(maHoaDons) ? maHoaDons.filter(Boolean) : [];
    if (!ids.length) {
      Utils.showToast('Chưa có hoá đơn để chia sẻ.', 'error');
      return;
    }

    let modal = document.getElementById('cas-inv-share-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-inv-share-modal';
      modal.className = 'modal-overlay hidden';
      modal.style.zIndex = '25000';
      document.body.appendChild(modal);
    }

    const titleText = (mode === 'batch' || ids.length > 1)
      ? `Chia sẻ link Hoá đơn tổng hợp (${ids.length} hoá đơn)`
      : `Chia sẻ link Hoá đơn ${ids[0]}`;

    modal.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <h3>${Utils.escapeHTML(titleText)}</h3>
          <button type="button" class="icon-btn" id="btn-close-share-modal">✕</button>
        </div>
        <div class="modal-body" id="inv-share-modal-body">
          ${Students.renderInlineLoaderHtml('Đang tạo liên kết hoá đơn trực tuyến...', false)}
        </div>
      </div>
    `;

    const closeModal = () => modal.classList.add('hidden');
    document.getElementById('btn-close-share-modal').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };
    modal.classList.remove('hidden');

    const copyLinkToClipboard = async (url) => {
      let ok = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(url);
          ok = true;
        }
      } catch (_) {}
      if (!ok) {
        const inp = document.getElementById('inv-share-url-input');
        if (inp) {
          inp.focus();
          inp.select();
          try { ok = document.execCommand('copy'); } catch (_) {}
        }
      }
      return ok;
    };

    try {
      const res = await API.post('createInvoiceShareLink', {
        maHoaDons: ids,
        mode: (mode === 'batch' || ids.length > 1) ? 'batch' : 'single'
      }, { showProgress: false });

      if (!res.success || !res.data || !res.data.query) {
        document.getElementById('inv-share-modal-body').innerHTML = `
          <div style="text-align:center;color:#dc2626;padding:20px;">
            ${Utils.escapeHTML(res.message || 'Không thể tạo liên kết chia sẻ.')}
          </div>
        `;
        return;
      }

      const shareUrl = new URL('invoice.html' + res.data.query, window.location.href).href;

      document.getElementById('inv-share-modal-body').innerHTML = `
        <p style="font-size:13.5px;color:#334155;margin-bottom:12px;">
          Bất kỳ ai có đường dẫn này đều có thể <strong>xem hoá đơn trực tuyến (chỉ xem, không cần đăng nhập)</strong>, tải file PDF và chọn tài khoản để tạo mã <strong>VietQR chuyển khoản</strong>.
        </p>

        ${isDraftHint ? `
          <div style="font-size:12.5px;color:#92400e;background:#fef3c7;border:1px solid #fcd34d;border-radius:10px;padding:9px 12px;margin-bottom:12px;">
            Lưu ý: Nếu bạn vừa chỉnh sửa số liệu trên hoá đơn chưa lưu, hãy bấm <strong>Lưu thay đổi</strong> để link hiển thị số liệu mới nhất.
          </div>
        ` : ''}

        <div class="form-group" style="margin-bottom:14px;">
          <label for="inv-share-url-input">Đường dẫn hoá đơn trực tuyến</label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <input type="text" id="inv-share-url-input" readonly value="${Utils.escapeHTML(shareUrl)}" style="flex:1;min-width:200px;background:#f8fbff;font-size:12.5px;">
            <button type="button" class="btn btn-primary btn-sm" id="btn-copy-share-url">Sao chép link</button>
          </div>
        </div>

        <div class="modal-actions" style="justify-content:space-between;">
          <a href="${Utils.escapeHTML(shareUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">
            Mở xem trực tuyến ↗
          </a>
          <button type="button" class="btn btn-outline btn-sm" id="btn-done-share-modal">Đóng</button>
        </div>
      `;

      document.getElementById('btn-done-share-modal').onclick = closeModal;

      const urlInput = document.getElementById('inv-share-url-input');
      urlInput.addEventListener('click', () => urlInput.select());

      const copyBtn = document.getElementById('btn-copy-share-url');
      copyBtn.addEventListener('click', async () => {
        const copied = await copyLinkToClipboard(shareUrl);
        if (copied) {
          Utils.showToast('Đã sao chép đường dẫn hoá đơn.', 'success');
          copyBtn.textContent = 'Đã sao chép ✓';
          setTimeout(() => { copyBtn.textContent = 'Sao chép link'; }, 1800);
        } else {
          Utils.showToast('Vui lòng chọn và sao chép đường dẫn thủ công.', 'error');
        }
      });

      const autoCopied = await copyLinkToClipboard(shareUrl);
      if (autoCopied) {
        Utils.showToast('Đã tạo & sao chép link hoá đơn.', 'success');
        copyBtn.textContent = 'Đã sao chép ✓';
        setTimeout(() => {
          if (copyBtn) copyBtn.textContent = 'Sao chép link';
        }, 2000);
      }
    } catch (err) {
      document.getElementById('inv-share-modal-body').innerHTML = `
        <div style="text-align:center;color:#dc2626;padding:20px;">
          ${Utils.escapeHTML(err.message || 'Lỗi kết nối máy chủ.')}
        </div>
      `;
    }
  },

  /* =========================================================
     1. XUẤT HOÁ ĐƠN ĐƠN LẺ (1 TRANG A4)
  ========================================================= */
  openInvoiceExportPreview({ invoice, chiTiet1, chiTiet2, chiTiet3 }) {
    let modal = document.getElementById('cas-inv-export-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-inv-export-modal';
      modal.className = 'modal-overlay hidden';
      modal.style.zIndex = '24000';
      document.body.appendChild(modal);
    }

    const stCls = this.pillClass(invoice.TrangThaiHoaDon);
    const nowStr = new Date().toLocaleString('vi-VN');
    const safeCT1 = Array.isArray(chiTiet1) ? chiTiet1 : [];
    const safeCT2 = Array.isArray(chiTiet2) ? chiTiet2 : [];
    const safeCT3 = Array.isArray(chiTiet3) ? chiTiet3 : [];

    const renderTableRows = (list, typeKey) => {
      if (!list.length) {
        return `<tr><td colspan="5" style="text-align:center;color:#94a3b8;font-style:italic;padding:12px;">Không phát sinh khoản phí này</td></tr>`;
      }
      return list.map((r, idx) => {
        const dg = Math.max(0, Number(r.DonGia) || 0);
        const sl = Math.round(Math.max(0, Number(r.SoLuong) || 0) * 100) / 100;
        const tt = Math.round(dg * sl);
        return `
          <tr>
            <td class="ctr">${idx + 1}</td>
            <td>
              <strong>${Utils.escapeHTML(r[typeKey] || '—')}</strong>
              ${r.NoiDung ? `<div style="font-size:11.5px;color:#475569;margin-top:2px;">${Utils.escapeHTML(r.NoiDung)}</div>` : ''}
            </td>
            <td class="num">${this.formatMoney(dg)}</td>
            <td class="ctr">${sl}</td>
            <td class="num"><strong>${this.formatMoney(tt)}</strong></td>
          </tr>
        `;
      }).join('');
    };

    const renderCourtRows = (list) => {
      if (!list.length) {
        return `<tr><td colspan="5" style="text-align:center;color:#94a3b8;font-style:italic;padding:12px;">Không phát sinh khoản phí này</td></tr>`;
      }
      return list.map((r, idx) => {
        const dg = Math.max(0, Number(r.DonGia) || 0);
        const sl = Math.round(Math.max(0, Number(r.SoLuong) || 0) * 100) / 100;
        const tt = Math.round(dg * sl);
        const title = r.TenSan
          ? `${r.TenSan}${r.DiaChiSan ? ' — ' + r.DiaChiSan : ''}`
          : (r.MaSan || 'Phí thuê sân');
        const subParts = [];
        if (r.TenGiaSan) subParts.push('Hạng sân: ' + r.TenGiaSan);
        if (r.NoiDung) subParts.push(r.NoiDung);

        return `
          <tr>
            <td class="ctr">${idx + 1}</td>
            <td>
              <strong>${Utils.escapeHTML(title)}</strong>
              ${subParts.length ? `<div style="font-size:11.5px;color:#475569;margin-top:2px;">${Utils.escapeHTML(subParts.join(' • '))}</div>` : ''}
            </td>
            <td class="num">${this.formatMoney(dg)}</td>
            <td class="ctr">${sl}</td>
            <td class="num"><strong>${this.formatMoney(tt)}</strong></td>
          </tr>
        `;
      }).join('');
    };

    modal.innerHTML = `
      <div class="modal-card a4-preview-modal-card">
        <div class="modal-header">
          <h3>Xem trước bản in hoá đơn (Khổ A4)</h3>
          <button type="button" class="icon-btn" id="btn-close-a4-preview">✕</button>
        </div>

        <div class="a4-preview-toolbar">
          <span style="font-size:13px;color:#475569;">Hoá đơn được căn chỉnh trọn trong <strong>1 trang khổ A4</strong></span>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" id="btn-share-single-inv">Chia sẻ link</button>
            <button type="button" class="btn btn-outline btn-sm" id="btn-export-inv-png">Tải file ảnh (PNG)</button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-export-inv-pdf">Tải file PDF (A4)</button>
          </div>
        </div>

        <div class="a4-preview-stage">
          <div id="a4-invoice-sheet" class="a4-invoice-sheet">
            <div>
              <div class="a4-top-accent"></div>

              <div class="a4-header">
                <div class="a4-brand-wrap">
                  <div class="a4-logo-badge">CAS</div>
                </div>

                <div class="a4-title-col">
                  <div class="a4-doc-title">HOÁ ĐƠN HUẤN LUYỆN</div>
                  <div class="a4-doc-code">Số: ${Utils.escapeHTML(invoice.MaHoaDon)}</div>
                  <span class="a4-status-badge ${stCls}">${Utils.escapeHTML(invoice.TrangThaiHoaDon)}</span>
                </div>
              </div>

              <div class="a4-info-grid">
                <div class="a4-info-card">
                  <div class="a4-info-card-title">Thông tin học viên</div>
                  <div class="a4-info-line">Họ và tên: <strong>${Utils.escapeHTML(invoice.TenHocVien)}</strong></div>
                  <div class="a4-info-line">Số điện thoại: <strong>${Utils.escapeHTML(invoice.SoDienThoai)}</strong></div>
                  <div class="a4-info-line">Mã học viên: <strong>${Utils.escapeHTML(invoice.MaHocVien)}</strong></div>
                </div>

                <div class="a4-info-card">
                  <div class="a4-info-card-title">Thông tin buổi huấn luyện</div>
                  <div class="a4-info-line">Ngày tập: <strong>${Utils.escapeHTML(invoice.NgayBooking)}</strong> (${Utils.escapeHTML(invoice.TuGio)} – ${Utils.escapeHTML(invoice.DenGio)})</div>
                  <div class="a4-info-line">Sân tập: <strong>${Utils.escapeHTML(invoice.TenSan)}</strong></div>
                  <div class="a4-info-line">Mã booking: <strong>${Utils.escapeHTML(invoice.MaBooking)}</strong></div>
                </div>
              </div>

              <div class="a4-sec-heading">1. Phí huấn luyện</div>
              <table class="a4-table">
                <thead>
                  <tr>
                    <th style="width:40px;text-align:center;">STT</th>
                    <th>Loại phí &amp; Nội dung</th>
                    <th style="width:120px;text-align:right;">Đơn giá</th>
                    <th style="width:55px;text-align:center;">SL</th>
                    <th style="width:130px;text-align:right;">Thành tiền</th>
                  </tr>
                </thead>
                <tbody>${renderTableRows(safeCT1, 'TenPhi')}</tbody>
              </table>

              <div class="a4-sec-heading">2. Phí thuê sân</div>
              <table class="a4-table">
                <thead>
                  <tr>
                    <th style="width:40px;text-align:center;">STT</th>
                    <th>Sân tập &amp; Nội dung</th>
                    <th style="width:120px;text-align:right;">Đơn giá</th>
                    <th style="width:55px;text-align:center;">SL</th>
                    <th style="width:130px;text-align:right;">Thành tiền</th>
                  </tr>
                </thead>
                <tbody>${renderCourtRows(safeCT3)}</tbody>
              </table>

              <div class="a4-sec-heading">3. Chi phí khác &amp; Dịch vụ</div>
              <table class="a4-table">
                <thead>
                  <tr>
                    <th style="width:40px;text-align:center;">STT</th>
                    <th>Loại phí &amp; Nội dung</th>
                    <th style="width:120px;text-align:right;">Đơn giá</th>
                    <th style="width:55px;text-align:center;">SL</th>
                    <th style="width:130px;text-align:right;">Thành tiền</th>
                  </tr>
                </thead>
                <tbody>${renderTableRows(safeCT2, 'TenPhiNCC')}</tbody>
              </table>

              <div class="a4-summary-wrap">
                <div class="a4-summary-box" style="width:auto;min-width:360px;max-width:100%;">
                  <div class="a4-sum-row" style="gap:20px;white-space:nowrap;">
                    <span>Số tiền cần thanh toán:</span>
                    <strong>${this.formatMoney(invoice.SoTienCanThanhToan)}</strong>
                  </div>
                  <div class="a4-sum-row" style="gap:20px;white-space:nowrap;">
                    <span>Giảm giá:</span>
                    <strong>- ${this.formatMoney(invoice.GiamGia)}</strong>
                  </div>
                  <div class="a4-sum-row total" style="gap:20px;white-space:nowrap;align-items:baseline;">
                    <span>CÒN LẠI THANH TOÁN:</span>
                    <span>${this.formatMoney(invoice.SoTienConThanhToan)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="a4-footer">
              <div>Hoá đơn điện tử xuất từ hệ thống Coach Assistant System.</div>
              <div style="text-align:right;">Thời gian xuất: ${Utils.escapeHTML(nowStr)}</div>
            </div>
          </div>
        </div>
      </div>
    `;

    const closePreview = () => modal.classList.add('hidden');
    document.getElementById('btn-close-a4-preview').onclick = closePreview;
    modal.onclick = (e) => { if (e.target === modal) closePreview(); };

    document.getElementById('btn-share-single-inv').onclick = () => {
      this.openShareInvoiceModal([invoice.MaHoaDon], 'single', invoice.TrangThaiHoaDon === 'Chờ kiểm tra');
    };

    this.bindExportButtons({
      sheetId: 'a4-invoice-sheet',
      pngBtnId: 'btn-export-inv-png',
      pdfBtnId: 'btn-export-inv-pdf',
      fileName: invoice.MaHoaDon,
      multiPagePdf: false
    });

    modal.classList.remove('hidden');
  },

  /* =========================================================
     2. XUẤT HOÁ ĐƠN TỔNG HỢP (NHIỀU HOÁ ĐƠN -> PDF NHIỀU TRANG A4 / 1 ẢNH PNG / CHIA SẺ LINK)
  ========================================================= */
  async openBatchInvoiceExportPreview(maHoaDons) {
    let modal = document.getElementById('cas-inv-export-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-inv-export-modal';
      modal.className = 'modal-overlay hidden';
      modal.style.zIndex = '24000';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-card a4-preview-modal-card">
        <div class="modal-header">
          <h3>Xem trước Hoá đơn tổng hợp (${maHoaDons.length} hoá đơn)</h3>
          <button type="button" class="icon-btn" id="btn-close-a4-preview">✕</button>
        </div>
        <div class="modal-body" style="padding:32px;">
          ${Students.renderInlineLoaderHtml('Đang tổng hợp dữ liệu các hoá đơn đã chọn...')}
        </div>
      </div>
    `;

    const closePreview = () => modal.classList.add('hidden');
    document.getElementById('btn-close-a4-preview').onclick = closePreview;
    modal.onclick = (e) => { if (e.target === modal) closePreview(); };
    modal.classList.remove('hidden');

    try {
      const res = await API.post('getInvoicesDetailsBatch', { maHoaDons }, { showProgress: false });
      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tổng hợp hoá đơn.', 'error');
        closePreview();
        return;
      }

      const { invoices, totals } = res.data;
      const nowStr = new Date().toLocaleString('vi-VN');
      const uniqueStudents = [];
      const seenSt = {};
      invoices.forEach(inv => {
        if (inv.MaHocVien && !seenSt[inv.MaHocVien]) {
          seenSt[inv.MaHocVien] = true;
          uniqueStudents.push(inv);
        }
      });

      const isSingleStudent = uniqueStudents.length === 1;
      const fileTag = isSingleStudent
        ? `HD-TONGHOP-${uniqueStudents[0].MaHocVien}`
        : `HD-TONGHOP-${invoices.length}HD`;

      const orderedIds = invoices.map(inv => inv.MaHoaDon);

      const bookingBlocksHtml = invoices.map((inv, idx) => {
        const stCls = this.pillClass(inv.TrangThaiHoaDon);
        const allLines = [
          ...(inv.chiTiet1 || []).map(r => ({
            name: r.TenPhi || r.MaLoaiPhi || '—',
            desc: r.NoiDung || '',
            dg: Math.max(0, Number(r.DonGia) || 0),
            sl: Math.round(Math.max(0, Number(r.SoLuong) || 0) * 100) / 100
          })),
          ...(inv.chiTiet3 || []).map(r => ({
            name: `Phí thuê sân: ${r.TenSan || r.MaSan || '—'}${r.TenGiaSan ? ' (' + r.TenGiaSan + ')' : ''}`,
            desc: r.NoiDung || '',
            dg: Math.max(0, Number(r.DonGia) || 0),
            sl: Math.round(Math.max(0, Number(r.SoLuong) || 0) * 100) / 100
          })),
          ...(inv.chiTiet2 || []).map(r => ({
            name: r.TenPhiNCC || r.MaLoaiPhiNCC || '—',
            desc: r.NoiDung || '',
            dg: Math.max(0, Number(r.DonGia) || 0),
            sl: Math.round(Math.max(0, Number(r.SoLuong) || 0) * 100) / 100
          }))
        ];

        const rowsHtml = allLines.length
          ? allLines.map((l, i) => `
              <tr>
                <td class="ctr">${i + 1}</td>
                <td>
                  <strong>${Utils.escapeHTML(l.name)}</strong>
                  ${l.desc ? `<div style="font-size:11px;color:#475569;">${Utils.escapeHTML(l.desc)}</div>` : ''}
                </td>
                <td class="num">${this.formatMoney(l.dg)}</td>
                <td class="ctr">${l.sl}</td>
                <td class="num"><strong>${this.formatMoney(Math.round(l.dg * l.sl))}</strong></td>
              </tr>
            `).join('')
          : `<tr><td colspan="5" style="text-align:center;color:#94a3b8;font-style:italic;padding:10px;">Không có chi tiết khoản phí</td></tr>`;

        return `
          <div class="a4-batch-booking-block">
            <div class="a4-batch-bk-head">
              <div>
                <strong>#${idx + 1}. Ngày ${Utils.escapeHTML(inv.NgayBooking)} (${Utils.escapeHTML(inv.TuGio)} – ${Utils.escapeHTML(inv.DenGio)})</strong>
                <div style="font-size:11.5px;color:#475569;margin-top:2px;">
                  Sân: <strong>${Utils.escapeHTML(inv.TenSan)}</strong>
                  ${!isSingleStudent ? ` • HV: <strong>${Utils.escapeHTML(inv.TenHocVien)}</strong>` : ''}
                  • Hoá đơn: <strong>${Utils.escapeHTML(inv.MaHoaDon)}</strong>
                </div>
              </div>
              <span class="a4-status-badge ${stCls}" style="font-size:10.5px;padding:3px 10px;">${Utils.escapeHTML(inv.TrangThaiHoaDon)}</span>
            </div>

            <table class="a4-table" style="margin-bottom:8px;">
              <thead>
                <tr>
                  <th style="width:36px;text-align:center;">STT</th>
                  <th>Khoản phí &amp; Nội dung</th>
                  <th style="width:110px;text-align:right;">Đơn giá</th>
                  <th style="width:50px;text-align:center;">SL</th>
                  <th style="width:120px;text-align:right;">Thành tiền</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>

            <div class="a4-batch-bk-sub">
              <span>Cần TT: <strong>${this.formatMoney(inv.SoTienCanThanhToan)}</strong></span>
              <span>Giảm giá: <strong>- ${this.formatMoney(inv.GiamGia)}</strong></span>
              <span style="color:#0052cc;">Còn lại: <strong>${this.formatMoney(inv.SoTienConThanhToan)}</strong></span>
            </div>
          </div>
        `;
      }).join('');

      modal.innerHTML = `
        <div class="modal-card a4-preview-modal-card">
          <div class="modal-header">
            <h3>Xem trước Hoá đơn tổng hợp (${invoices.length} buổi tập)</h3>
            <button type="button" class="icon-btn" id="btn-close-a4-preview">✕</button>
          </div>

          <div class="a4-preview-toolbar">
            <span style="font-size:13px;color:#475569;">PDF tự động chia trang <strong>A4</strong> • Ảnh PNG gom thành <strong>1 ảnh duy nhất</strong></span>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" id="btn-share-batch-inv">Chia sẻ link</button>
              <button type="button" class="btn btn-outline btn-sm" id="btn-export-batch-png">Tải 1 file ảnh (PNG)</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-export-batch-pdf">Tải file PDF (A4)</button>
            </div>
          </div>

          <div class="a4-preview-stage">
            <div id="a4-batch-invoice-sheet" class="a4-invoice-sheet a4-batch-sheet">
              <div>
                <div class="a4-top-accent"></div>

                <div class="a4-header">
                  <div class="a4-brand-wrap">
                    <div class="a4-logo-badge">CAS</div>
                  </div>
                  <div class="a4-title-col">
                    <div class="a4-doc-title">HOÁ ĐƠN TỔNG HỢP</div>
                    <div class="a4-doc-code">Tổng hợp ${invoices.length} hoá đơn huấn luyện</div>
                  </div>
                </div>

                <div class="a4-info-grid">
                  <div class="a4-info-card">
                    <div class="a4-info-card-title">Thông tin học viên</div>
                    ${isSingleStudent ? `
                      <div class="a4-info-line">Họ và tên: <strong>${Utils.escapeHTML(uniqueStudents[0].TenHocVien)}</strong></div>
                      <div class="a4-info-line">Số điện thoại: <strong>${Utils.escapeHTML(uniqueStudents[0].SoDienThoai)}</strong></div>
                      <div class="a4-info-line">Mã học viên: <strong>${Utils.escapeHTML(uniqueStudents[0].MaHocVien)}</strong></div>
                    ` : `
                      <div class="a4-info-line">Đối tượng: <strong>Nhiều học viên (${uniqueStudents.length} học viên)</strong></div>
                      <div class="a4-info-line">Số hoá đơn tổng hợp: <strong>${invoices.length} hoá đơn</strong></div>
                    `}
                  </div>
                  <div class="a4-info-card">
                    <div class="a4-info-card-title">Tóm tắt kỳ tổng hợp</div>
                    <div class="a4-info-line">Từ ngày: <strong>${Utils.escapeHTML(invoices[0].NgayBooking)}</strong></div>
                    <div class="a4-info-line">Đến ngày: <strong>${Utils.escapeHTML(invoices[invoices.length - 1].NgayBooking)}</strong></div>
                    <div class="a4-info-line">Số buổi tập: <strong>${invoices.length} buổi</strong></div>
                  </div>
                </div>

                ${bookingBlocksHtml}

                <div class="a4-summary-wrap">
                  <div class="a4-summary-box" style="width:auto;min-width:420px;max-width:100%;">
                    <div class="a4-sum-row" style="gap:20px;white-space:nowrap;">
                      <span>Tổng số tiền cần thanh toán:</span>
                      <strong>${this.formatMoney(totals.SoTienCanThanhToan)}</strong>
                    </div>
                    <div class="a4-sum-row" style="gap:20px;white-space:nowrap;">
                      <span>Tổng giảm giá:</span>
                      <strong>- ${this.formatMoney(totals.GiamGia)}</strong>
                    </div>
                    <div class="a4-sum-row total" style="gap:20px;white-space:nowrap;align-items:baseline;">
                      <span style="white-space:nowrap;">TỔNG CÒN LẠI THANH TOÁN:</span>
                      <span style="white-space:nowrap;">${this.formatMoney(totals.SoTienConThanhToan)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="a4-footer">
                <div>Hoá đơn điện tử xuất từ hệ thống Coach Assistant System.</div>
                <div style="text-align:right;">Thời gian xuất: ${Utils.escapeHTML(nowStr)}</div>
              </div>
            </div>
          </div>
        </div>
      `;

      document.getElementById('btn-close-a4-preview').onclick = closePreview;

      document.getElementById('btn-share-batch-inv').onclick = () => {
        this.openShareInvoiceModal(orderedIds, 'batch', false);
      };

      this.bindExportButtons({
        sheetId: 'a4-batch-invoice-sheet',
        pngBtnId: 'btn-export-batch-png',
        pdfBtnId: 'btn-export-batch-pdf',
        fileName: fileTag,
        multiPagePdf: true
      });
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
      closePreview();
    }
  },

  /* =========================================================
     3. HÀM DÙNG CHUNG XUẤT 1 ẢNH PNG & PDF (1 HOẶC NHIỀU TRANG A4)
  ========================================================= */
  bindExportButtons({ sheetId, pngBtnId, pdfBtnId, fileName, multiPagePdf }) {
    const captureSheet = async () => {
      if (typeof html2canvas === 'undefined') {
        Utils.showToast('Chưa tải được thư viện xuất ảnh. Vui lòng kiểm tra kết nối mạng.', 'error');
        return null;
      }
      const el = document.getElementById(sheetId);
      return html2canvas(el, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
    };

    const pngBtn = document.getElementById(pngBtnId);
    if (pngBtn) {
      const origTxt = pngBtn.textContent;
      pngBtn.addEventListener('click', async () => {
        pngBtn.disabled = true;
        pngBtn.textContent = 'Đang tạo ảnh...';
        try {
          const canvas = await captureSheet();
          if (!canvas) return;
          const link = document.createElement('a');
          link.download = `${fileName}.png`;
          link.href = canvas.toDataURL('image/png');
          link.click();
          Utils.showToast('Đã tải xuống file ảnh hoá đơn.', 'success');
        } catch (err) {
          Utils.showToast('Không thể xuất file ảnh: ' + err.message, 'error');
        } finally {
          pngBtn.disabled = false;
          pngBtn.textContent = origTxt;
        }
      });
    }

    const pdfBtn = document.getElementById(pdfBtnId);
    if (pdfBtn) {
      const origTxt = pdfBtn.textContent;
      pdfBtn.addEventListener('click', async () => {
        if (!window.jspdf || !window.jspdf.jsPDF) {
          Utils.showToast('Chưa tải được thư viện xuất PDF.', 'error');
          return;
        }
        pdfBtn.disabled = true;
        pdfBtn.textContent = 'Đang tạo PDF...';
        try {
          const canvas = await captureSheet();
          if (!canvas) return;

          const { jsPDF } = window.jspdf;
          const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
          const pageW = 210;
          const pageH = 297;

          if (!multiPagePdf) {
            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            const ratio = Math.min(pageW / canvas.width, pageH / canvas.height);
            const renderW = canvas.width * ratio;
            const renderH = canvas.height * ratio;
            pdf.addImage(imgData, 'JPEG', (pageW - renderW) / 2, 0, renderW, renderH);
          } else {
            const pageHeightPx = Math.floor((canvas.width * pageH) / pageW);
            let yOffset = 0;
            let pageIndex = 0;

            while (yOffset < canvas.height) {
              const sliceH = Math.min(pageHeightPx, canvas.height - yOffset);
              const pageCanvas = document.createElement('canvas');
              pageCanvas.width = canvas.width;
              pageCanvas.height = sliceH;
              const ctx = pageCanvas.getContext('2d');
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
              ctx.drawImage(canvas, 0, yOffset, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

              if (pageIndex > 0) pdf.addPage();
              const sliceImg = pageCanvas.toDataURL('image/jpeg', 0.95);
              const sliceHeightMm = (sliceH * pageW) / canvas.width;
              pdf.addImage(sliceImg, 'JPEG', 0, 0, pageW, sliceHeightMm);

              yOffset += sliceH;
              pageIndex++;
            }
          }

          pdf.save(`${fileName}.pdf`);
          Utils.showToast('Đã tải xuống file PDF khổ A4.', 'success');
        } catch (err) {
          Utils.showToast('Không thể xuất file PDF: ' + err.message, 'error');
        } finally {
          pdfBtn.disabled = false;
          pdfBtn.textContent = origTxt;
        }
      });
    }
  }
});