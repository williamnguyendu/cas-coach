/**
 * reports-revenue-wallet.js - Báo cáo "Số dư ví điện tử" (Báo cáo doanh thu)
 * - Tái sử dụng API listAllWallets (WalletOverviewService.gs)
 * - 2 Box KPI: Tổng số tiền trong các ví > 0 (số dương) & Tổng số tiền trong các ví < 0 (số âm)
 * - Danh sách 2 cột:
 *   + Bên trái: Số dư > 0 và = 0 (sắp xếp dương nhiều nhất lên đầu)
 *   + Bên phải: Số dư < 0 (sắp xếp âm nhiều nhất lên đầu)
 *   + Hiển thị Tên học viên, Số điện thoại, Số dư ví; bấm vào mở trang Chi tiết giao dịch Ví của học viên đó
 */
Object.assign(Reports, {
  revWallet: {
    items: [],
    search: ''
  },

  renderRevenueWallet(host) {
    this.hideTooltip();
    this.revWallet.items = [];
    this.revWallet.search = '';

    host.innerHTML = `
      <div id="rpt-rw-content">
        <div class="panel-card">${Students.renderInlineLoaderHtml('Đang tải báo cáo số dư ví điện tử...')}</div>
      </div>
    `;

    this.fetchRevenueWallets();
  },

  async fetchRevenueWallets() {
    this.hideTooltip();
    const contentEl = document.getElementById('rpt-rw-content');
    if (!contentEl) return;

    contentEl.innerHTML = `<div class="panel-card">${Students.renderInlineLoaderHtml('Đang tải báo cáo số dư ví điện tử...')}</div>`;

    try {
      const res = await API.post('listAllWallets', {});
      if (!document.getElementById('rpt-rw-content')) return;

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải báo cáo số dư ví điện tử.', 'error');
        contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải dữ liệu.')}</div>`;
        return;
      }

      this.revWallet.items = (res.data && Array.isArray(res.data.items)) ? res.data.items : [];
      this.renderRevenueWalletBody(contentEl);
    } catch (err) {
      if (!document.getElementById('rpt-rw-content')) return;
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
      contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">Lỗi kết nối máy chủ.</div>`;
    }
  },

  renderRevenueWalletBody(contentEl) {
    const items = this.revWallet.items || [];

    let posSum = 0;
    let posCount = 0;
    let zeroCount = 0;
    let negSum = 0;
    let negCount = 0;

    items.forEach(w => {
      const bal = Number(w.SoDuVi) || 0;
      if (bal > 0) {
        posSum += bal;
        posCount++;
      } else if (bal < 0) {
        negSum += bal;
        negCount++;
      } else {
        zeroCount++;
      }
    });

    posSum = Math.round(posSum);
    negSum = Math.round(negSum);

    contentEl.innerHTML = `
      <!-- 2 BOX TỔNG SỐ TIỀN VÍ DƯƠNG & VÍ ÂM -->
      <section class="rpt-kpi-grid cols-2">
        <div class="rpt-kpi-card revenue">
          <div>
            <div class="rpt-kpi-label">Tổng số tiền trong các ví &gt; 0 (Số dương)</div>
            <div class="rpt-kpi-value">${this.formatMoney(posSum)}</div>
            <div class="rpt-kpi-sub">
              <strong>${posCount}</strong> tài khoản có số dư dương${zeroCount > 0 ? ` • <strong>${zeroCount}</strong> tài khoản bằng 0 ₫` : ''}
            </div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>
          </div>
        </div>

        <div class="rpt-kpi-card danger">
          <div>
            <div class="rpt-kpi-label">Tổng số tiền trong các ví &lt; 0 (Số âm)</div>
            <div class="rpt-kpi-value">${this.formatMoney(negSum)}</div>
            <div class="rpt-kpi-sub">
              <strong>${negCount}</strong> tài khoản đang có số dư âm (công nợ học viên)
            </div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
        </div>
      </section>

      <!-- THANH TÌM KIẾM & LÀM MỚI -->
      <div class="rpt-filter-bar">
        <div class="rpt-filter-left" style="flex:1;min-width:240px;">
          <div class="search-wrap" style="width:100%;max-width:420px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="rpt-rw-search" class="search-input"
              placeholder="Tìm tên học viên, số điện thoại, mã HV..." value="${Utils.escapeHTML(this.revWallet.search)}">
          </div>
          <span id="rpt-rw-hint" style="font-size:12.5px;color:#64748b;"></span>
        </div>

        <div class="rpt-filter-right">
          <button type="button" id="btn-rpt-rw-reload" class="btn btn-outline btn-sm">Làm mới</button>
        </div>
      </div>

      <!-- DANH SÁCH 2 BÊN: (DƯƠNG & = 0) | (ÂM) -->
      <div class="rpt-wallet-grid-2">
        <section class="rpt-wallet-col pos">
          <div class="rpt-wallet-col-head">
            <div>
              <h3 style="color:#15803d;">Số dư dương &amp; bằng 0 <span id="rpt-rw-cnt-nonneg" class="code-badge">0</span></h3>
              <small>Sắp xếp số dư dương cao nhất lên đầu</small>
            </div>
            <strong id="rpt-rw-sum-nonneg" class="rpt-wallet-col-sum pos">0 ₫</strong>
          </div>
          <div id="rpt-rw-list-nonneg" class="rpt-wallet-list"></div>
        </section>

        <section class="rpt-wallet-col neg">
          <div class="rpt-wallet-col-head">
            <div>
              <h3 style="color:#dc2626;">Số dư âm <span id="rpt-rw-cnt-neg" class="code-badge">0</span></h3>
              <small>Sắp xếp số dư âm nhiều nhất lên đầu</small>
            </div>
            <strong id="rpt-rw-sum-neg" class="rpt-wallet-col-sum neg">0 ₫</strong>
          </div>
          <div id="rpt-rw-list-neg" class="rpt-wallet-list"></div>
        </section>
      </div>
    `;

    document.getElementById('rpt-rw-search').addEventListener('input', (e) => {
      this.revWallet.search = e.target.value.trim();
      this.renderRevenueWalletColumns();
    });

    document.getElementById('btn-rpt-rw-reload').addEventListener('click', () => {
      this.fetchRevenueWallets();
    });

    this.renderRevenueWalletColumns();
  },

  renderRevenueWalletColumns() {
    const items = this.revWallet.items || [];
    const norm = (str) => (typeof Students !== 'undefined' && typeof Students.normalizeVN === 'function')
      ? Students.normalizeVN(str)
      : String(str || '').toLowerCase();

    const q = norm(this.revWallet.search);
    const filtered = q
      ? items.filter(w => norm(`${w.TenHocVien} ${w.SoDienThoai} ${w.MaHocVien}`).includes(q))
      : items;

    // Cột trái: Số dư dương & = 0 (dương nhiều nhất lên đầu)
    const nonNegList = filtered
      .filter(w => (Number(w.SoDuVi) || 0) >= 0)
      .sort((a, b) => {
        const diff = (Number(b.SoDuVi) || 0) - (Number(a.SoDuVi) || 0);
        if (diff !== 0) return diff;
        return String(a.TenHocVien || '').localeCompare(String(b.TenHocVien || ''), 'vi');
      });

    // Cột phải: Số dư âm (âm nhiều nhất lên đầu)
    const negList = filtered
      .filter(w => (Number(w.SoDuVi) || 0) < 0)
      .sort((a, b) => {
        const diff = (Number(a.SoDuVi) || 0) - (Number(b.SoDuVi) || 0);
        if (diff !== 0) return diff;
        return String(a.TenHocVien || '').localeCompare(String(b.TenHocVien || ''), 'vi');
      });

    const nonNegSum = Math.round(nonNegList.reduce((s, w) => s + (Number(w.SoDuVi) || 0), 0));
    const negSum = Math.round(negList.reduce((s, w) => s + (Number(w.SoDuVi) || 0), 0));

    const hintEl = document.getElementById('rpt-rw-hint');
    if (hintEl) {
      hintEl.innerHTML = `Hiển thị <strong>${filtered.length}</strong> / ${items.length} ví học viên`;
    }

    const cNonNeg = document.getElementById('rpt-rw-cnt-nonneg');
    const cNeg = document.getElementById('rpt-rw-cnt-neg');
    const sNonNeg = document.getElementById('rpt-rw-sum-nonneg');
    const sNeg = document.getElementById('rpt-rw-sum-neg');

    if (cNonNeg) cNonNeg.textContent = String(nonNegList.length);
    if (cNeg) cNeg.textContent = String(negList.length);
    if (sNonNeg) sNonNeg.textContent = this.formatMoney(nonNegSum);
    if (sNeg) sNeg.textContent = this.formatMoney(negSum);

    this.renderRevenueWalletList('rpt-rw-list-nonneg', nonNegList, 'Không có tài khoản có số dư dương hoặc bằng 0.');
    this.renderRevenueWalletList('rpt-rw-list-neg', negList, 'Không có tài khoản đang bị âm số dư.');
  },

  renderRevenueWalletList(containerId, list, emptyMsg) {
    const host = document.getElementById(containerId);
    if (!host) return;

    if (!list.length) {
      host.innerHTML = `<div style="text-align:center;padding:38px 18px;color:#64748b;font-size:13px;">${Utils.escapeHTML(emptyMsg)}</div>`;
      return;
    }

    host.innerHTML = '';
    list.forEach((w, idx) => {
      const bal = Number(w.SoDuVi) || 0;
      const tone = bal > 0 ? 'pos' : (bal < 0 ? 'neg' : 'zero');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `rpt-wallet-item tone-${tone}`;
      btn.title = 'Bấm để xem Chi tiết giao dịch Ví điện tử của học viên';

      btn.innerHTML = `
        <div class="rpt-wallet-left">
          <span class="rpt-wallet-rank">#${idx + 1}</span>
          <div class="rpt-wallet-info">
            <div class="rpt-wallet-name">${Utils.escapeHTML(w.TenHocVien || w.MaHocVien || '—')}</div>
            <div class="rpt-wallet-phone">
              ${Utils.escapeHTML(w.SoDienThoai || '—')}
              ${w.MaHocVien ? ` • <span class="code-badge" style="font-size:10.5px;padding:1px 6px;">${Utils.escapeHTML(w.MaHocVien)}</span>` : ''}
            </div>
          </div>
        </div>
        <div class="rpt-wallet-right">
          <span class="rpt-wallet-bal tone-${tone}">${this.formatMoney(bal)}</span>
          <span class="rpt-wallet-link">Chi tiết ví →</span>
        </div>
      `;

      btn.addEventListener('click', () => {
        this.hideTooltip();
        if (typeof Wallet !== 'undefined' && typeof Wallet.renderPage === 'function') {
          Layout.setActiveMenu('students');
          Wallet.renderPage(w.MaHocVien);
        } else {
          window.location.hash = 'students/wallet/' + encodeURIComponent(w.MaHocVien);
        }
      });

      host.appendChild(btn);
    });
  }
});