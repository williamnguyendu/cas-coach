/**
 * reports-summary-payables.js - Báo cáo "Các khoản nợ phải trả"
 * 1. Tổng số tiền từ sheet ThanhToanChiPhiNCC có trạng thái Chờ thanh toán + Danh sách chi tiết
 *    (có nút xác nhận "Đã thanh toán" nhanh ngay trên dòng)
 * 2. Tổng số dư của các ví có số dư > 0 + Danh sách Tên học viên, Số điện thoại, Số dư ví
 *    (bấm vào dòng mở ngay trang Chi tiết giao dịch ví của học viên)
 */
Object.assign(Reports, {
  sumPayables: {
    search: '',
    data: null
  },

  renderSummaryPayables(host) {
    this.hideTooltip();
    this.sumPayables.search = '';
    this.sumPayables.data = null;

    host.innerHTML = `
      <div id="rpt-sp-content">
        <div class="panel-card">${Students.renderInlineLoaderHtml('Đang tổng hợp các khoản nợ phải trả...')}</div>
      </div>
    `;

    this.fetchSummaryPayables();
  },

  async fetchSummaryPayables() {
    this.hideTooltip();
    const contentEl = document.getElementById('rpt-sp-content');
    if (!contentEl) return;

    contentEl.innerHTML = `<div class="panel-card">${Students.renderInlineLoaderHtml('Đang tổng hợp các khoản nợ phải trả...')}</div>`;

    try {
      const res = await API.post('getReportSummaryPayables', {});
      if (!document.getElementById('rpt-sp-content')) return;

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải báo cáo các khoản nợ phải trả.', 'error');
        contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải dữ liệu.')}</div>`;
        return;
      }

      this.sumPayables.data = res.data;
      this.renderSummaryPayablesBody(contentEl, res.data);
    } catch (err) {
      if (!document.getElementById('rpt-sp-content')) return;
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
      contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">Lỗi kết nối máy chủ.</div>`;
    }
  },

  scrollToPayablesPanel(panelId) {
    const el = document.getElementById(panelId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.classList.remove('is-highlighted');
    void el.offsetWidth;
    el.classList.add('is-highlighted');
  },

  renderSummaryPayablesBody(contentEl, data) {
    const { asOfDate, summary } = data;

    contentEl.innerHTML = `
      <!-- 2 BOX KPI CÁC KHOẢN NỢ PHẢI TRẢ -->
      <section class="rpt-kpi-grid cols-2">
        <div class="rpt-kpi-card rpt-sp-kpi-card pending-exp" data-scroll="rpt-sp-panel-expenses" title="Bấm để xem danh sách chi phí chờ thanh toán">
          <div>
            <div class="rpt-kpi-label">Chi phí nhà cung cấp Chờ thanh toán</div>
            <div class="rpt-kpi-value">${this.formatMoney(summary.pendingExpensesTotal)}</div>
            <div class="rpt-kpi-sub">
              <strong>${summary.pendingExpensesCount}</strong> khoản chi đang ở trạng thái <strong>Chờ thanh toán</strong>
            </div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></svg>
          </div>
        </div>

        <div class="rpt-kpi-card rpt-sp-kpi-card wallet-pos" data-scroll="rpt-sp-panel-wallets" title="Bấm để xem danh sách ví số dư dương">
          <div>
            <div class="rpt-kpi-label">Tổng số dư các ví dương (&gt; 0)</div>
            <div class="rpt-kpi-value">${this.formatMoney(summary.positiveWalletTotal)}</div>
            <div class="rpt-kpi-sub">
              <strong>${summary.positiveWalletCount}</strong> học viên còn số dư trả trước trong ví
            </div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>
          </div>
        </div>
      </section>

      <!-- THANH TÌM KIẾM NHANH, TỔNG NGHĨA VỤ & LÀM MỚI -->
      <div class="rpt-filter-bar">
        <div class="rpt-filter-left" style="flex:1;min-width:240px;">
          <div class="search-wrap" style="width:100%;max-width:440px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="rpt-sp-search" class="search-input"
              placeholder="Tìm mã chi phí, sân, loại phí, tên học viên, SĐT..." value="${Utils.escapeHTML(this.sumPayables.search)}">
          </div>
          <span class="rpt-sp-total-pill">
            Tổng phải trả (${Utils.escapeHTML(asOfDate || '')}):
            <strong>${this.formatMoney(summary.totalPayables)}</strong>
          </span>
        </div>

        <div class="rpt-filter-right">
          <button type="button" id="btn-rpt-sp-reload" class="btn btn-outline btn-sm">Làm mới</button>
        </div>
      </div>

      <!-- 2 KHỐI DANH SÁCH CHI TIẾT -->
      <div class="rpt-sp-panels-grid">
        <!-- 1. CHI PHÍ NHÀ CUNG CẤP CHỜ THANH TOÁN -->
        <section id="rpt-sp-panel-expenses" class="sth-panel rpt-sp-panel pending-exp">
          <div class="sth-panel-header">
            <h3>1. Chi phí Chờ thanh toán (<span id="rpt-sp-cnt-expenses">0</span>)</h3>
            <span class="rpt-sp-head-badge exp" id="rpt-sp-sum-expenses">0 ₫</span>
          </div>
          <div id="rpt-sp-list-expenses"></div>
        </section>

        <!-- 2. VÍ ĐIỆN TỬ CÓ SỐ DƯ > 0 -->
        <section id="rpt-sp-panel-wallets" class="sth-panel rpt-sp-panel wallet-pos">
          <div class="sth-panel-header">
            <h3>2. Ví điện tử số dư dương &gt; 0 (<span id="rpt-sp-cnt-wallets">0</span>)</h3>
            <span class="rpt-sp-head-badge pos" id="rpt-sp-sum-wallets">0 ₫</span>
          </div>
          <div id="rpt-sp-list-wallets"></div>
        </section>
      </div>
    `;

    contentEl.querySelectorAll('.rpt-sp-kpi-card[data-scroll]').forEach(card => {
      card.addEventListener('click', () => this.scrollToPayablesPanel(card.dataset.scroll));
    });

    document.getElementById('rpt-sp-search').addEventListener('input', (e) => {
      this.sumPayables.search = e.target.value.trim();
      this.renderPayablesAllLists();
    });

    document.getElementById('btn-rpt-sp-reload').addEventListener('click', () => {
      this.fetchSummaryPayables();
    });

    this.renderPayablesAllLists();
  },

  renderPayablesAllLists() {
    const data = this.sumPayables.data;
    if (!data) return;

    const norm = (str) => (typeof Students !== 'undefined' && typeof Students.normalizeVN === 'function')
      ? Students.normalizeVN(str)
      : String(str || '').toLowerCase();
    const q = norm(this.sumPayables.search);

    this.renderPayablesPendingExpenses(data.pendingExpenses || [], q, norm);
    this.renderPayablesPositiveWallets(data.positiveWallets || [], q, norm);
  },

  /* =========================================================
     1. DANH SÁCH CHI PHÍ NHÀ CUNG CẤP CHỜ THANH TOÁN
  ========================================================= */
  renderPayablesPendingExpenses(items, q, norm) {
    const host = document.getElementById('rpt-sp-list-expenses');
    const cntEl = document.getElementById('rpt-sp-cnt-expenses');
    const sumEl = document.getElementById('rpt-sp-sum-expenses');
    if (!host) return;

    const filtered = q
      ? items.filter(it => norm(`${it.MaChiPhiNCC} ${it.TargetName} ${it.TargetSub} ${it.NoiDung} ${it.NgayGioThanhToan}`).includes(q))
      : items;

    const totalSum = filtered.reduce((s, it) => s + (Number(it.SoTien) || 0), 0);
    if (cntEl) cntEl.textContent = String(filtered.length);
    if (sumEl) sumEl.textContent = this.formatMoney(totalSum);

    if (!filtered.length) {
      const msg = items.length ? 'Không tìm thấy khoản chi phí phù hợp.' : 'Không có khoản chi phí nào đang Chờ thanh toán.';
      host.innerHTML = `<div style="text-align:center;padding:36px 16px;color:#64748b;font-size:13px;">${Utils.escapeHTML(msg)}</div>`;
      return;
    }

    const rowsHtml = filtered.map((it, idx) => {
      const badgeLabel = it.TargetType === 'court' ? 'Tiền sân' : (it.TargetType === 'fee' ? 'Phí dịch vụ' : 'Khác');
      return `
        <tr>
          <td style="text-align:center;color:#64748b;">${idx + 1}</td>
          <td style="white-space:nowrap;">
            <strong>${Utils.escapeHTML(it.NgayGioThanhToan || '—')}</strong>
            <div style="margin-top:2px;"><span class="code-badge" style="font-size:10.5px;padding:1px 6px;">${Utils.escapeHTML(it.MaChiPhiNCC)}</span></div>
          </td>
          <td>
            <span class="rpt-sp-badge ${it.TargetType}">${badgeLabel}</span>
            <div style="font-weight:700;color:var(--text);">${Utils.escapeHTML(it.TargetName)}</div>
            ${it.TargetSub ? `<div style="font-size:11.5px;color:#64748b;">${Utils.escapeHTML(it.TargetSub)}</div>` : ''}
            ${it.NoiDung ? `<div style="font-size:12px;color:#475569;margin-top:2px;">${Utils.escapeHTML(it.NoiDung)}</div>` : ''}
          </td>
          <td class="rpt-sp-amt-exp">${this.formatMoney(it.SoTien)}</td>
          <td style="text-align:right;white-space:nowrap;">
            <button type="button" class="btn btn-outline btn-sm btn-sp-mark-paid" data-exp-id="${Utils.escapeHTML(it.MaChiPhiNCC)}">Thanh toán</button>
          </td>
        </tr>
      `;
    }).join('');

    host.innerHTML = `
      <div class="table-responsive rpt-sp-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:42px;text-align:center;">STT</th>
              <th>Ngày thanh toán</th>
              <th>Khoản chi &amp; Nội dung</th>
              <th style="text-align:right;">Số tiền</th>
              <th style="text-align:right;">Thao tác</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <div class="rpt-total-footer">
        <span>Chờ thanh toán: <strong>${filtered.length} khoản</strong></span>
        <span>Tổng cộng: <span class="grand-exp">${this.formatMoney(totalSum)}</span></span>
        <button type="button" class="btn btn-outline btn-sm" id="btn-sp-open-expenses">Mở trang Chi phí →</button>
      </div>
    `;

    const openExpBtn = document.getElementById('btn-sp-open-expenses');
    if (openExpBtn) {
      openExpBtn.addEventListener('click', () => Layout.navigateTo('expenses'));
    }

    host.querySelectorAll('.btn-sp-mark-paid').forEach(btn => {
      btn.addEventListener('click', () => {
        const expId = btn.dataset.expId;
        const item = items.find(x => x.MaChiPhiNCC === expId);
        if (!item) return;

        Students.showConfirmModal({
          title: 'Xác nhận đã thanh toán chi phí',
          message: `Chuyển khoản chi <strong>${Utils.escapeHTML(item.MaChiPhiNCC)}</strong> (${Utils.escapeHTML(item.TargetName)} — <strong>${this.formatMoney(item.SoTien)}</strong>) sang trạng thái <strong>Đã thanh toán</strong>?`,
          confirmText: 'Xác nhận đã thanh toán',
          variant: 'info',
          onConfirm: async () => {
            try {
              const res = await SyncUI.run('Đang cập nhật trạng thái chi phí...', () =>
                API.post('saveExpense', {
                  expense: {
                    MaChiPhiNCC: item.MaChiPhiNCC,
                    MaSan: item.MaSan || '',
                    MaLoaiPhiNCC: item.MaLoaiPhiNCC || '',
                    NgayGioThanhToan: item.NgayGioThanhToan || '',
                    SoTien: item.SoTien,
                    NoiDung: item.NoiDung || item.TargetName,
                    TrangThaiThanhToan: 'Đã thanh toán'
                  }
                }, { showProgress: false })
              );
              if (res && res.success) {
                Utils.showToast('Đã chuyển khoản chi sang trạng thái Đã thanh toán.', 'success');
                await this.fetchSummaryPayables();
              } else if (res) {
                Utils.showToast(res.message || 'Cập nhật thất bại.', 'error');
              }
            } catch (err) {
              Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
            }
          }
        });
      });
    });
  },

  /* =========================================================
     2. DANH SÁCH VÍ ĐIỆN TỬ SỐ DƯ DƯƠNG (> 0)
  ========================================================= */
  renderPayablesPositiveWallets(items, q, norm) {
    const host = document.getElementById('rpt-sp-list-wallets');
    const cntEl = document.getElementById('rpt-sp-cnt-wallets');
    const sumEl = document.getElementById('rpt-sp-sum-wallets');
    if (!host) return;

    const filtered = q
      ? items.filter(w => norm(`${w.TenHocVien} ${w.SoDienThoai} ${w.MaHocVien}`).includes(q))
      : items;

    const totalSum = filtered.reduce((s, w) => s + (Number(w.SoDuVi) || 0), 0);
    if (cntEl) cntEl.textContent = String(filtered.length);
    if (sumEl) sumEl.textContent = this.formatMoney(totalSum);

    if (!filtered.length) {
      const msg = items.length ? 'Không tìm thấy học viên phù hợp.' : 'Không có tài khoản ví nào có số dư dương.';
      host.innerHTML = `<div style="text-align:center;padding:36px 16px;color:#64748b;font-size:13px;">${Utils.escapeHTML(msg)}</div>`;
      return;
    }

    const rowsHtml = filtered.map((w, idx) => `
      <tr class="rpt-sp-row-click" data-wallet-hv="${Utils.escapeHTML(w.MaHocVien)}" title="Bấm để mở Chi tiết giao dịch ví">
        <td style="text-align:center;color:#64748b;">${idx + 1}</td>
        <td>
          <div style="font-weight:700;color:var(--text);">${Utils.escapeHTML(w.TenHocVien)}</div>
          <div style="font-size:11.5px;color:#64748b;"><span class="code-badge" style="font-size:10.5px;padding:1px 6px;">${Utils.escapeHTML(w.MaHocVien)}</span></div>
        </td>
        <td style="white-space:nowrap;">${Utils.escapeHTML(w.SoDienThoai || '—')}</td>
        <td class="rpt-sp-amt-pos">${this.formatMoney(w.SoDuVi)}</td>
      </tr>
    `).join('');

    host.innerHTML = `
      <div class="table-responsive rpt-sp-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:42px;text-align:center;">STT</th>
              <th>Tên học viên</th>
              <th>Số điện thoại</th>
              <th style="text-align:right;">Số dư ví</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <div class="rpt-total-footer">
        <span>Số ví dương: <strong>${filtered.length}</strong></span>
        <span>Tổng số dư dương: <span class="grand">${this.formatMoney(totalSum)}</span></span>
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
  }
});