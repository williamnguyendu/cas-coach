/**
 * reports-summary-receivables.js - Báo cáo "Các khoản nợ phải thu"
 * 1. Tổng số dư ví của các ví có số dư âm + Danh sách (Tên HV, SĐT, Số dư âm) -> bấm mở Ví điện tử
 * 2. Tổng giá trị Hoá đơn huấn luyện Chờ xem xét (Chờ kiểm tra) + Danh sách -> bấm mở Chi tiết hoá đơn
 * 3. Tổng số booking Đã hoàn thành nhưng chưa lập hoá đơn + Danh sách -> nút Lập hoá đơn nhanh
 * 4. Tổng số booking chưa hoàn thành (khác Đã hoàn thành & Đã huỷ) nhưng đã qua ngày + Danh sách
 */
Object.assign(Reports, {
  sumReceivables: {
    search: '',
    data: null
  },

  renderSummaryReceivables(host) {
    this.hideTooltip();
    this.sumReceivables.search = '';
    this.sumReceivables.data = null;

    host.innerHTML = `
      <div id="rpt-sr-content">
        <div class="panel-card">${Students.renderInlineLoaderHtml('Đang tổng hợp các khoản nợ phải thu...')}</div>
      </div>
    `;

    this.fetchSummaryReceivables();
  },

  async fetchSummaryReceivables() {
    this.hideTooltip();
    const contentEl = document.getElementById('rpt-sr-content');
    if (!contentEl) return;

    contentEl.innerHTML = `<div class="panel-card">${Students.renderInlineLoaderHtml('Đang tổng hợp các khoản nợ phải thu...')}</div>`;

    try {
      const res = await API.post('getReportSummaryReceivables', {});
      if (!document.getElementById('rpt-sr-content')) return;

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải báo cáo các khoản nợ phải thu.', 'error');
        contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải dữ liệu.')}</div>`;
        return;
      }

      this.sumReceivables.data = res.data;
      this.renderSummaryReceivablesBody(contentEl, res.data);
    } catch (err) {
      if (!document.getElementById('rpt-sr-content')) return;
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
      contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">Lỗi kết nối máy chủ.</div>`;
    }
  },

  scrollToReceivablesPanel(panelId) {
    const el = document.getElementById(panelId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.classList.remove('is-highlighted');
    void el.offsetWidth;
    el.classList.add('is-highlighted');
  },

  renderSummaryReceivablesBody(contentEl, data) {
    const { asOfDate, summary } = data;

    contentEl.innerHTML = `
      <!-- 4 BOX KPI CÁC KHOẢN NỢ PHẢI THU -->
      <section class="rpt-sr-kpi-grid">
        <div class="rpt-kpi-card danger rpt-sr-kpi-card" data-scroll="rpt-sr-panel-wallets" title="Bấm để xem danh sách ví âm">
          <div>
            <div class="rpt-kpi-label">Tổng số dư ví âm</div>
            <div class="rpt-kpi-value">${this.formatMoney(summary.negativeWalletTotal)}</div>
            <div class="rpt-kpi-sub"><strong>${summary.negativeWalletCount}</strong> học viên đang âm ví</div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>
          </div>
        </div>

        <div class="rpt-kpi-card rpt-sr-kpi-card pending-inv" data-scroll="rpt-sr-panel-invoices" title="Bấm để xem danh sách hoá đơn chờ xem xét">
          <div>
            <div class="rpt-kpi-label">Hoá đơn Chờ xem xét</div>
            <div class="rpt-kpi-value">${this.formatMoney(summary.pendingInvoicesTotal)}</div>
            <div class="rpt-kpi-sub"><strong>${summary.pendingInvoicesCount}</strong> hoá đơn chưa xác nhận</div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
          </div>
        </div>

        <div class="rpt-kpi-card rpt-sr-kpi-card unbilled" data-scroll="rpt-sr-panel-unbilled" title="Bấm để xem booking đã hoàn thành chưa lập hoá đơn">
          <div>
            <div class="rpt-kpi-label">Booking chưa lập hoá đơn</div>
            <div class="rpt-kpi-value">${Number(summary.unbilledBookingsCount || 0).toLocaleString('vi-VN')}</div>
            <div class="rpt-kpi-sub">Booking <strong>Đã hoàn thành</strong> chưa có hoá đơn</div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/></svg>
          </div>
        </div>

        <div class="rpt-kpi-card rpt-sr-kpi-card overdue" data-scroll="rpt-sr-panel-overdue" title="Bấm để xem booking chưa hoàn thành đã qua ngày">
          <div>
            <div class="rpt-kpi-label">Booking chưa hoàn thành quá ngày</div>
            <div class="rpt-kpi-value">${Number(summary.overdueUnfinishedCount || 0).toLocaleString('vi-VN')}</div>
            <div class="rpt-kpi-sub">Trước ngày <strong>${Utils.escapeHTML(asOfDate || '')}</strong> (chưa hoàn thành / huỷ)</div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </div>
        </div>
      </section>

      <!-- THANH TÌM KIẾM NHANH & LÀM MỚI -->
      <div class="rpt-filter-bar">
        <div class="rpt-filter-left" style="flex:1;min-width:240px;">
          <div class="search-wrap" style="width:100%;max-width:440px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="rpt-sr-search" class="search-input"
              placeholder="Tìm tên học viên, SĐT, mã hoá đơn, mã booking, sân..." value="${Utils.escapeHTML(this.sumReceivables.search)}">
          </div>
          <span style="font-size:12.5px;color:#64748b;">Dữ liệu tính đến ngày <strong>${Utils.escapeHTML(asOfDate || '')}</strong></span>
        </div>

        <div class="rpt-filter-right">
          <button type="button" id="btn-rpt-sr-reload" class="btn btn-outline btn-sm">Làm mới</button>
        </div>
      </div>

      <!-- 4 KHỐI DANH SÁCH CHI TIẾT -->
      <div class="rpt-sr-panels-grid">
        <!-- 1. VÍ ĐIỆN TỬ SỐ DƯ ÂM -->
        <section id="rpt-sr-panel-wallets" class="sth-panel rpt-sr-panel wallet-neg">
          <div class="sth-panel-header">
            <h3>1. Ví điện tử số dư âm (<span id="rpt-sr-cnt-wallets">0</span>)</h3>
            <span class="rpt-sr-head-badge neg" id="rpt-sr-sum-wallets">0 ₫</span>
          </div>
          <div id="rpt-sr-list-wallets"></div>
        </section>

        <!-- 2. HOÁ ĐƠN HUẤN LUYỆN CHỜ XEM XÉT -->
        <section id="rpt-sr-panel-invoices" class="sth-panel rpt-sr-panel pending-inv">
          <div class="sth-panel-header">
            <h3>2. Hoá đơn Chờ xem xét (<span id="rpt-sr-cnt-invoices">0</span>)</h3>
            <span class="rpt-sr-head-badge pending" id="rpt-sr-sum-invoices">0 ₫</span>
          </div>
          <div id="rpt-sr-list-invoices"></div>
        </section>

        <!-- 3. BOOKING ĐÃ HOÀN THÀNH CHƯA LẬP HOÁ ĐƠN -->
        <section id="rpt-sr-panel-unbilled" class="sth-panel rpt-sr-panel unbilled">
          <div class="sth-panel-header">
            <h3>3. Booking đã hoàn thành chưa lập hoá đơn (<span id="rpt-sr-cnt-unbilled">0</span>)</h3>
            <span class="rpt-sr-head-badge unbilled" id="rpt-sr-sum-unbilled">0 buổi</span>
          </div>
          <div id="rpt-sr-list-unbilled"></div>
        </section>

        <!-- 4. BOOKING CHƯA HOÀN THÀNH NHƯNG ĐÃ QUA NGÀY -->
        <section id="rpt-sr-panel-overdue" class="sth-panel rpt-sr-panel overdue">
          <div class="sth-panel-header">
            <h3>4. Booking chưa hoàn thành đã qua ngày (<span id="rpt-sr-cnt-overdue">0</span>)</h3>
            <span class="rpt-sr-head-badge overdue" id="rpt-sr-sum-overdue">0 buổi</span>
          </div>
          <div id="rpt-sr-list-overdue"></div>
        </section>
      </div>
    `;

    contentEl.querySelectorAll('.rpt-sr-kpi-card[data-scroll]').forEach(card => {
      card.addEventListener('click', () => this.scrollToReceivablesPanel(card.dataset.scroll));
    });

    document.getElementById('rpt-sr-search').addEventListener('input', (e) => {
      this.sumReceivables.search = e.target.value.trim();
      this.renderReceivablesAllLists();
    });

    document.getElementById('btn-rpt-sr-reload').addEventListener('click', () => {
      this.fetchSummaryReceivables();
    });

    this.renderReceivablesAllLists();
  },

  renderReceivablesAllLists() {
    const data = this.sumReceivables.data;
    if (!data) return;

    const norm = (str) => (typeof Students !== 'undefined' && typeof Students.normalizeVN === 'function')
      ? Students.normalizeVN(str)
      : String(str || '').toLowerCase();
    const q = norm(this.sumReceivables.search);

    this.renderReceivablesWallets(data.negativeWallets || [], q, norm);
    this.renderReceivablesPendingInvoices(data.pendingInvoices || [], q, norm);
    this.renderReceivablesUnbilledBookings(data.unbilledBookings || [], q, norm);
    this.renderReceivablesOverdueBookings(data.overdueUnfinishedBookings || [], q, norm);
  },

  /* =========================================================
     1. DANH SÁCH VÍ ĐIỆN TỬ SỐ DƯ ÂM
  ========================================================= */
  renderReceivablesWallets(items, q, norm) {
    const host = document.getElementById('rpt-sr-list-wallets');
    const cntEl = document.getElementById('rpt-sr-cnt-wallets');
    const sumEl = document.getElementById('rpt-sr-sum-wallets');
    if (!host) return;

    const filtered = q
      ? items.filter(w => norm(`${w.TenHocVien} ${w.SoDienThoai} ${w.MaHocVien}`).includes(q))
      : items;

    const totalSum = filtered.reduce((s, w) => s + (Number(w.SoDuVi) || 0), 0);
    if (cntEl) cntEl.textContent = String(filtered.length);
    if (sumEl) sumEl.textContent = this.formatMoney(totalSum);

    if (!filtered.length) {
      const msg = items.length ? 'Không tìm thấy học viên phù hợp.' : 'Không có học viên nào bị âm số dư ví.';
      host.innerHTML = `<div style="text-align:center;padding:34px 16px;color:#64748b;font-size:13px;">${Utils.escapeHTML(msg)}</div>`;
      return;
    }

    const rowsHtml = filtered.map((w, idx) => `
      <tr class="rpt-sr-row-click" data-wallet-hv="${Utils.escapeHTML(w.MaHocVien)}" title="Bấm để mở Chi tiết giao dịch ví">
        <td style="text-align:center;color:#64748b;">${idx + 1}</td>
        <td>
          <div style="font-weight:700;color:var(--text);">${Utils.escapeHTML(w.TenHocVien)}</div>
          <div style="font-size:11.5px;color:#64748b;"><span class="code-badge" style="font-size:10.5px;padding:1px 6px;">${Utils.escapeHTML(w.MaHocVien)}</span></div>
        </td>
        <td style="white-space:nowrap;">${Utils.escapeHTML(w.SoDienThoai || '—')}</td>
        <td class="rpt-sr-amt-neg">${this.formatMoney(w.SoDuVi)}</td>
      </tr>
    `).join('');

    host.innerHTML = `
      <div class="table-responsive rpt-sr-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:42px;text-align:center;">STT</th>
              <th>Học viên</th>
              <th>Số điện thoại</th>
              <th style="text-align:right;">Số dư ví</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <div class="rpt-total-footer">
        <span>Số ví âm: <strong>${filtered.length}</strong></span>
        <span>Tổng số dư âm: <span class="grand-exp">${this.formatMoney(totalSum)}</span></span>
      </div>
    `;

    host.querySelectorAll('tr[data-wallet-hv]').forEach(tr => {
      tr.addEventListener('click', () => {
        const maHV = tr.dataset.walletHv;
        if (typeof Wallet !== 'undefined' && typeof Wallet.renderPage === 'function') {
          Layout.setActiveMenu('students');
          Wallet.renderPage(maHV);
        } else {
          window.location.hash = 'students/wallet/' + encodeURIComponent(maHV);
        }
      });
    });
  },

  /* =========================================================
     2. DANH SÁCH HOÁ ĐƠN HUẤN LUYỆN CHỜ XEM XÉT
  ========================================================= */
  renderReceivablesPendingInvoices(items, q, norm) {
    const host = document.getElementById('rpt-sr-list-invoices');
    const cntEl = document.getElementById('rpt-sr-cnt-invoices');
    const sumEl = document.getElementById('rpt-sr-sum-invoices');
    if (!host) return;

    const filtered = q
      ? items.filter(inv => norm(`${inv.MaHoaDon} ${inv.MaBooking} ${inv.TenHocVien} ${inv.SoDienThoai} ${inv.TenSan} ${inv.NgayBooking}`).includes(q))
      : items;

    const totalSum = filtered.reduce((s, inv) => s + (Number(inv.SoTienConThanhToan) || 0), 0);
    if (cntEl) cntEl.textContent = String(filtered.length);
    if (sumEl) sumEl.textContent = this.formatMoney(totalSum);

    if (!filtered.length) {
      const msg = items.length ? 'Không tìm thấy hoá đơn phù hợp.' : 'Không có hoá đơn nào đang ở trạng thái Chờ xem xét.';
      host.innerHTML = `<div style="text-align:center;padding:34px 16px;color:#64748b;font-size:13px;">${Utils.escapeHTML(msg)}</div>`;
      return;
    }

    const rowsHtml = filtered.map((inv, idx) => `
      <tr class="rpt-sr-row-click" data-inv-id="${Utils.escapeHTML(inv.MaHoaDon)}" title="Bấm để mở chi tiết & xác nhận hoá đơn">
        <td style="text-align:center;color:#64748b;">${idx + 1}</td>
        <td style="white-space:nowrap;">
          <strong>${Utils.escapeHTML(inv.NgayBooking || '—')}</strong>
          <div style="font-size:11.5px;color:#64748b;">${Utils.escapeHTML(inv.TuGio || '--:--')} – ${Utils.escapeHTML(inv.DenGio || '--:--')}</div>
        </td>
        <td>
          <div style="font-weight:700;color:var(--text);">${Utils.escapeHTML(inv.TenHocVien)}</div>
          <div style="font-size:11.5px;color:#64748b;margin-top:2px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="code-badge" style="font-size:10.5px;padding:1px 6px;">${Utils.escapeHTML(inv.MaHoaDon)}</span>
            <span>${Utils.escapeHTML(inv.SoDienThoai || '')}</span>
          </div>
        </td>
        <td class="rpt-sr-amt-pending">
          ${this.formatMoney(inv.SoTienConThanhToan)}
          ${inv.GiamGia > 0 ? `<div style="font-size:11px;font-weight:500;color:#64748b;">Giảm: ${this.formatMoney(inv.GiamGia)}</div>` : ''}
        </td>
      </tr>
    `).join('');

    host.innerHTML = `
      <div class="table-responsive rpt-sr-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:42px;text-align:center;">STT</th>
              <th>Ngày tập</th>
              <th>Học viên &amp; Hoá đơn</th>
              <th style="text-align:right;">Giá trị</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <div class="rpt-total-footer">
        <span>Số hoá đơn: <strong>${filtered.length}</strong></span>
        <span>Tổng giá trị: <strong style="color:#b45309;font-size:15px;">${this.formatMoney(totalSum)}</strong></span>
      </div>
    `;

    host.querySelectorAll('tr[data-inv-id]').forEach(tr => {
      tr.addEventListener('click', () => {
        if (typeof Revenue !== 'undefined' && typeof Revenue.openInvoiceModal === 'function') {
          Revenue.openInvoiceModal(tr.dataset.invId);
        }
      });
    });
  },

  /* =========================================================
     3. DANH SÁCH BOOKING ĐÃ HOÀN THÀNH CHƯA LẬP HOÁ ĐƠN
  ========================================================= */
  renderReceivablesUnbilledBookings(items, q, norm) {
    const host = document.getElementById('rpt-sr-list-unbilled');
    const cntEl = document.getElementById('rpt-sr-cnt-unbilled');
    const sumEl = document.getElementById('rpt-sr-sum-unbilled');
    if (!host) return;

    const filtered = q
      ? items.filter(b => norm(`${b.MaBooking} ${b.TenHocVien} ${b.SoDienThoai} ${b.TenSan} ${b.NgayBooking}`).includes(q))
      : items;

    const totalHours = filtered.reduce((s, b) => s + (Number(b.ThoiLuong) || 0), 0);
    if (cntEl) cntEl.textContent = String(filtered.length);
    if (sumEl) sumEl.textContent = `${filtered.length} buổi`;

    if (!filtered.length) {
      const msg = items.length ? 'Không tìm thấy booking phù hợp.' : 'Tất cả booking đã hoàn thành đều đã được lập hoá đơn.';
      host.innerHTML = `<div style="text-align:center;padding:34px 16px;color:#64748b;font-size:13px;">${Utils.escapeHTML(msg)}</div>`;
      return;
    }

    const rowsHtml = filtered.map((b, idx) => `
      <tr>
        <td style="text-align:center;color:#64748b;">${idx + 1}</td>
        <td style="white-space:nowrap;">
          <strong>${Utils.escapeHTML(b.NgayBooking)}</strong>
          <div style="font-size:11.5px;color:#64748b;">${Utils.escapeHTML(b.TuGio)} – ${Utils.escapeHTML(b.DenGio)} (${this.formatHours(b.ThoiLuong)})</div>
        </td>
        <td>
          <div style="font-weight:700;color:var(--text);">${Utils.escapeHTML(b.TenHocVien)}</div>
          <div style="font-size:11.5px;color:#64748b;">${Utils.escapeHTML(b.SoDienThoai || '—')} • ${Utils.escapeHTML(b.TenSan)}</div>
        </td>
        <td style="text-align:right;white-space:nowrap;">
          <button type="button" class="btn btn-outline btn-sm btn-sr-create-inv" data-bk-id="${Utils.escapeHTML(b.MaBooking)}">+ Lập HĐ</button>
        </td>
      </tr>
    `).join('');

    host.innerHTML = `
      <div class="table-responsive rpt-sr-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:42px;text-align:center;">STT</th>
              <th>Ngày &amp; Giờ tập</th>
              <th>Học viên &amp; Sân</th>
              <th style="text-align:right;">Thao tác</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <div class="rpt-total-footer">
        <span>Chưa lập hoá đơn: <strong>${filtered.length} buổi</strong></span>
        <span>Tổng thời lượng: <strong>${this.formatHours(totalHours)}</strong></span>
      </div>
    `;

    host.querySelectorAll('.btn-sr-create-inv').forEach(btn => {
      btn.addEventListener('click', async () => {
        const maBooking = btn.dataset.bkId;
        btn.disabled = true;
        btn.textContent = 'Đang tạo...';
        try {
          const res = await SyncUI.run('Đang lập hoá đơn...', () =>
            API.post('createInvoiceManual', { maBooking }, { showProgress: false })
          );
          if (res && res.success) {
            Utils.showToast(res.message || 'Đã lập hoá đơn mới.', 'success');
            await this.fetchSummaryReceivables();
            if (res.data && res.data.MaHoaDon && typeof Revenue !== 'undefined' && typeof Revenue.openInvoiceModal === 'function') {
              Revenue.openInvoiceModal(res.data.MaHoaDon);
            }
          } else if (res) {
            Utils.showToast(res.message || 'Không thể lập hoá đơn.', 'error');
            btn.disabled = false;
            btn.textContent = '+ Lập HĐ';
          }
        } catch (err) {
          Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
          btn.disabled = false;
          btn.textContent = '+ Lập HĐ';
        }
      });
    });
  },

  /* =========================================================
     4. DANH SÁCH BOOKING CHƯA HOÀN THÀNH NHƯNG ĐÃ QUA NGÀY
  ========================================================= */
  renderReceivablesOverdueBookings(items, q, norm) {
    const host = document.getElementById('rpt-sr-list-overdue');
    const cntEl = document.getElementById('rpt-sr-cnt-overdue');
    const sumEl = document.getElementById('rpt-sr-sum-overdue');
    if (!host) return;

    const filtered = q
      ? items.filter(b => norm(`${b.MaBooking} ${b.TenHocVien} ${b.SoDienThoai} ${b.TenSan} ${b.NgayBooking} ${b.TrangThai}`).includes(q))
      : items;

    if (cntEl) cntEl.textContent = String(filtered.length);
    if (sumEl) sumEl.textContent = `${filtered.length} buổi`;

    if (!filtered.length) {
      const msg = items.length ? 'Không tìm thấy booking phù hợp.' : 'Không có booking nào chưa hoàn thành bị quá ngày.';
      host.innerHTML = `<div style="text-align:center;padding:34px 16px;color:#64748b;font-size:13px;">${Utils.escapeHTML(msg)}</div>`;
      return;
    }

    const rowsHtml = filtered.map((b, idx) => `
      <tr>
        <td style="text-align:center;color:#64748b;">${idx + 1}</td>
        <td style="white-space:nowrap;">
          <strong>${Utils.escapeHTML(b.NgayBooking)}</strong>
          <div style="font-size:11.5px;color:#64748b;">${Utils.escapeHTML(b.TuGio)} – ${Utils.escapeHTML(b.DenGio)}</div>
        </td>
        <td>
          <div style="font-weight:700;color:var(--text);">${Utils.escapeHTML(b.TenHocVien)}</div>
          <div style="font-size:11.5px;color:#64748b;">${Utils.escapeHTML(b.SoDienThoai || '—')} • ${Utils.escapeHTML(b.TenSan)}</div>
        </td>
        <td style="text-align:right;white-space:nowrap;">
          <div style="margin-bottom:4px;"><span class="rpt-sr-status-pill">${Utils.escapeHTML(b.TrangThai)}</span></div>
          <span class="rpt-sr-overdue-pill">Quá ${b.SoNgayQuaHan} ngày</span>
        </td>
      </tr>
    `).join('');

    host.innerHTML = `
      <div class="table-responsive rpt-sr-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:42px;text-align:center;">STT</th>
              <th>Ngày &amp; Giờ tập</th>
              <th>Học viên &amp; Sân</th>
              <th style="text-align:right;">Trạng thái / Quá hạn</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <div class="rpt-total-footer">
        <span>Cần rà soát trạng thái: <strong>${filtered.length} buổi</strong></span>
        <button type="button" class="btn btn-outline btn-sm" id="btn-sr-open-schedule">Mở Lịch huấn luyện →</button>
      </div>
    `;

    const openBtn = document.getElementById('btn-sr-open-schedule');
    if (openBtn) {
      openBtn.addEventListener('click', () => Layout.navigateTo('training-schedule'));
    }
  }
});