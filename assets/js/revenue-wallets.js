/**
 * revenue-wallets.js - Tab 2 "Ví điện tử học viên" trong phân hệ Doanh thu
 * - Biểu đồ cột đôi so sánh Tổng SoDuVi >= 0 (xanh lá) và Tổng SoDuVi < 0 (đỏ), kèm tổng giá trị & số tài khoản
 * - Chia 3 cột: Số dư > 0 (cao nhất trên) | Số dư = 0 | Số dư < 0 (âm nhiều nhất trên)
 * - Tìm kiếm học viên theo tên, SĐT, mã HV; bấm vào ví mở trang chi tiết giao dịch ví của học viên
 */
Object.assign(Revenue, {
  wallets: [],
  walletsLoaded: false,
  walletSearch: '',

  async mountWalletsTab(forceReload = false) {
    const host = document.getElementById('rev-tab-wallets');
    if (!host) return;

    if (this.walletsLoaded && !forceReload) {
      this.renderWalletsView();
      return;
    }

    host.innerHTML = `<div class="panel-card">${Students.renderInlineLoaderHtml('Đang tải dữ liệu ví điện tử học viên...')}</div>`;

    try {
      const res = await API.post('listAllWallets', {});
      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải danh sách ví điện tử.', 'error');
        host.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải dữ liệu.')}</div>`;
        return;
      }

      this.wallets = (res.data && res.data.items) || [];
      this.walletsLoaded = true;
      this.renderWalletsShell(host);
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
    }
  },

  renderWalletsShell(host) {
    host.innerHTML = `
      <!-- BIỂU ĐỒ CỘT ĐÔI SO SÁNH SỐ DƯ >= 0 VÀ SỐ DƯ < 0 -->
      <section class="sth-panel rev-chart-card">
        <div class="sth-panel-header">
          <h3>So sánh tổng số dư ví điện tử</h3>
          <button type="button" id="btn-rev-reload-wallets" class="btn btn-outline btn-sm">Làm mới</button>
        </div>
        <div class="sth-panel-body" id="rev-wallet-chart-body"></div>
      </section>

      <!-- THANH TÌM KIẾM HỌC VIÊN -->
      <div class="rev-wallet-toolbar">
        <div class="search-wrap" style="max-width:420px;width:100%;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" id="rev-wallet-search" class="search-input"
            placeholder="Tìm tên học viên, số điện thoại, mã HV..." value="${Utils.escapeHTML(this.walletSearch)}">
        </div>
        <div id="rev-wallet-total-hint" style="font-size:13px;color:#64748b;"></div>
      </div>

      <!-- CHIA 3 CỘT: DƯƠNG | BẰNG 0 | ÂM -->
      <div class="rev-wallet-grid">
        <section class="rev-list-col rev-wallet-col-pos">
          <div class="rev-col-header">
            <h3 style="color:#15803d;">Số dư dương (&gt; 0) <span id="rw-cnt-pos" class="code-badge">0</span></h3>
          </div>
          <div id="rw-list-pos" class="rev-inv-list"></div>
        </section>

        <section class="rev-list-col rev-wallet-col-zero">
          <div class="rev-col-header">
            <h3 style="color:#475569;">Số dư bằng 0 <span id="rw-cnt-zero" class="code-badge">0</span></h3>
          </div>
          <div id="rw-list-zero" class="rev-inv-list"></div>
        </section>

        <section class="rev-list-col rev-wallet-col-neg">
          <div class="rev-col-header">
            <h3 style="color:#dc2626;">Số dư âm (&lt; 0) <span id="rw-cnt-neg" class="code-badge">0</span></h3>
          </div>
          <div id="rw-list-neg" class="rev-inv-list"></div>
        </section>
      </div>
    `;

    document.getElementById('btn-rev-reload-wallets').addEventListener('click', () => {
      this.mountWalletsTab(true);
    });

    document.getElementById('rev-wallet-search').addEventListener('input', (e) => {
      this.walletSearch = e.target.value.trim();
      this.renderWalletsColumns();
    });

    this.renderWalletsView();
  },

  renderWalletsView() {
    this.renderWalletDoubleBarChart();
    this.renderWalletsColumns();
  },

  /* =========================================================
     BIỂU ĐỒ CỘT ĐÔI: TỔNG SoDuVi >= 0 (XANH LÁ) vs SoDuVi < 0 (ĐỎ)
  ========================================================= */
  renderWalletDoubleBarChart() {
    const bodyEl = document.getElementById('rev-wallet-chart-body');
    if (!bodyEl) return;

    let nonNegSum = 0;
    let nonNegCount = 0;
    let negSum = 0;
    let negCount = 0;

    this.wallets.forEach(w => {
      const bal = Number(w.SoDuVi) || 0;
      if (bal >= 0) {
        nonNegSum += bal;
        nonNegCount++;
      } else {
        negSum += bal; // giá trị âm
        negCount++;
      }
    });

    const absPos = Math.max(0, nonNegSum);
    const absNeg = Math.abs(negSum);
    const rawMax = Math.max(1000000, absPos, absNeg);
    const yMax = Math.ceil(rawMax / 1000000) * 1000000;

    const W = 560, H = 230;
    const padL = 68, padR = 30, padT = 36, padB = 34;
    const plotH = H - padT - padB;
    const baseY = padT + plotH;

    const fmtAxis = (v) => {
      if (v >= 1000000) return (Math.round((v / 1000000) * 10) / 10) + 'tr';
      if (v >= 1000) return Math.round(v / 1000) + 'k';
      return String(v);
    };

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map(ratio => {
      const y = baseY - plotH * ratio;
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="3 3" />
        <text x="${padL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#64748b">${fmtAxis(yMax * ratio)}</text>
      `;
    }).join('');

    const barW = 112;
    const posX = padL + 75;
    const negX = padL + 265;
    const posH = Math.max(absPos > 0 ? 4 : 0, (absPos / yMax) * plotH);
    const negH = Math.max(absNeg > 0 ? 4 : 0, (absNeg / yMax) * plotH);
    const posY = baseY - posH;
    const negY = baseY - negH;

    bodyEl.innerHTML = `
      <div class="rw-chart-layout">
        <div class="rw-chart-svg-wrap">
          <svg class="sth-chart-svg" style="min-width:360px;" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ cột đôi so sánh tổng số dư ví">
            <defs>
              <linearGradient id="rwBarGreen" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#22c55e"/>
                <stop offset="100%" stop-color="#15803d"/>
              </linearGradient>
              <linearGradient id="rwBarRed" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#f87171"/>
                <stop offset="100%" stop-color="#dc2626"/>
              </linearGradient>
            </defs>
            ${gridLines}
            <line x1="${padL}" y1="${baseY}" x2="${W - padR}" y2="${baseY}" stroke="#94a3b8" stroke-width="1.5" />

            <!-- Cột 1: Số dư >= 0 (Xanh lá) -->
            <rect x="${posX}" y="${posY.toFixed(1)}" width="${barW}" height="${posH.toFixed(1)}" rx="8" fill="url(#rwBarGreen)">
              <title>Số dư >= 0: ${this.formatMoney(nonNegSum)} (${nonNegCount} tài khoản)</title>
            </rect>
            <text x="${posX + barW / 2}" y="${(posY - 16).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#15803d">${this.formatMoney(nonNegSum)}</text>
            <text x="${posX + barW / 2}" y="${(posY - 3).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="600" fill="#475569">${nonNegCount} tài khoản</text>
            <text x="${posX + barW / 2}" y="${baseY + 20}" text-anchor="middle" font-size="12" font-weight="700" fill="#15803d">Số dư ≥ 0</text>

            <!-- Cột 2: Số dư < 0 (Đỏ) -->
            <rect x="${negX}" y="${negY.toFixed(1)}" width="${barW}" height="${negH.toFixed(1)}" rx="8" fill="url(#rwBarRed)">
              <title>Số dư < 0: ${this.formatMoney(negSum)} (${negCount} tài khoản)</title>
            </rect>
            <text x="${negX + barW / 2}" y="${(negY - 16).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#dc2626">${this.formatMoney(negSum)}</text>
            <text x="${negX + barW / 2}" y="${(negY - 3).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="600" fill="#475569">${negCount} tài khoản</text>
            <text x="${negX + barW / 2}" y="${baseY + 20}" text-anchor="middle" font-size="12" font-weight="700" fill="#dc2626">Số dư &lt; 0</text>
          </svg>
        </div>

        <div class="rw-summary-cards">
          <div class="rw-stat-box pos">
            <span class="rw-stat-label">Tổng số dư ví ≥ 0</span>
            <strong class="rw-stat-value">${this.formatMoney(nonNegSum)}</strong>
            <span class="rw-stat-sub">Số lượng: <strong>${nonNegCount}</strong> tài khoản</span>
          </div>
          <div class="rw-stat-box neg">
            <span class="rw-stat-label">Tổng số dư ví &lt; 0 (Công nợ)</span>
            <strong class="rw-stat-value">${this.formatMoney(negSum)}</strong>
            <span class="rw-stat-sub">Số lượng: <strong>${negCount}</strong> tài khoản</span>
          </div>
        </div>
      </div>
    `;
  },

  /* =========================================================
     3 CỘT DANH SÁCH VÍ: > 0 | = 0 | < 0
  ========================================================= */
  renderWalletsColumns() {
    const q = Students.normalizeVN(this.walletSearch);
    const filtered = q
      ? this.wallets.filter(w => Students.normalizeVN(`${w.TenHocVien} ${w.SoDienThoai} ${w.MaHocVien}`).includes(q))
      : this.wallets;

    const posList = filtered
      .filter(w => (Number(w.SoDuVi) || 0) > 0)
      .sort((a, b) => (Number(b.SoDuVi) || 0) - (Number(a.SoDuVi) || 0));

    const zeroList = filtered
      .filter(w => (Number(w.SoDuVi) || 0) === 0)
      .sort((a, b) => String(a.TenHocVien).localeCompare(String(b.TenHocVien), 'vi'));

    const negList = filtered
      .filter(w => (Number(w.SoDuVi) || 0) < 0)
      .sort((a, b) => (Number(a.SoDuVi) || 0) - (Number(b.SoDuVi) || 0)); // âm nhiều nhất lên trên

    const hintEl = document.getElementById('rev-wallet-total-hint');
    if (hintEl) {
      hintEl.innerHTML = `Hiển thị <strong>${filtered.length}</strong> / ${this.wallets.length} ví học viên`;
    }

    const cPos = document.getElementById('rw-cnt-pos');
    const cZero = document.getElementById('rw-cnt-zero');
    const cNeg = document.getElementById('rw-cnt-neg');
    if (cPos) cPos.textContent = String(posList.length);
    if (cZero) cZero.textContent = String(zeroList.length);
    if (cNeg) cNeg.textContent = String(negList.length);

    this.renderWalletColumnList('rw-list-pos', posList, 'pos', 'Không có tài khoản có số dư dương.');
    this.renderWalletColumnList('rw-list-zero', zeroList, 'zero', 'Không có tài khoản có số dư bằng 0.');
    this.renderWalletColumnList('rw-list-neg', negList, 'neg', 'Không có tài khoản bị âm số dư.');
  },

  renderWalletColumnList(containerId, list, tone, emptyMsg) {
    const host = document.getElementById(containerId);
    if (!host) return;

    if (!list.length) {
      host.innerHTML = `<div style="text-align:center;padding:30px 16px;color:#64748b;font-size:13px;">${Utils.escapeHTML(emptyMsg)}</div>`;
      return;
    }

    host.innerHTML = '';
    list.forEach(w => {
      const card = document.createElement('div');
      card.className = `rw-wallet-item tone-${tone}`;
      card.title = 'Bấm để xem chi tiết giao dịch Ví điện tử của học viên';

      const balText = this.formatMoney(w.SoDuVi);
      card.innerHTML = `
        <div class="rw-item-info">
          <div class="rw-item-name">${Utils.escapeHTML(w.TenHocVien)}</div>
          <div class="rw-item-phone">${Utils.escapeHTML(w.SoDienThoai || '—')}</div>
        </div>
        <div class="rw-item-right">
          <span class="rw-item-bal tone-${tone}">${Utils.escapeHTML(balText)}</span>
          <span class="rw-item-arrow">Chi tiết ví →</span>
        </div>
      `;

      card.addEventListener('click', () => {
        if (typeof Wallet !== 'undefined') {
          Layout.setActiveMenu('students');
          Wallet.renderPage(w.MaHocVien);
        }
      });

      host.appendChild(card);
    });
  }
});