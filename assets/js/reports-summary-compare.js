/**
 * reports-summary-compare.js - Báo cáo "Tổng hợp so sánh thu chi"
 * - Chế độ Theo tháng / Theo năm (mặc định Tháng hiện tại)
 * - 3 Box KPI: Tổng doanh thu (Hoá đơn chính thức), Tổng chi phí (Đã thanh toán), Doanh thu ròng (Thu - Chi)
 * - Biểu đồ 2 đường so sánh Tổng doanh thu (xanh lá) & Tổng chi phí (đỏ) theo ngày (Tháng) hoặc theo tháng (Năm)
 * - Danh sách doanh thu của Học viên (Hoá đơn chính thức) & Danh sách chi phí (Đã thanh toán)
 */
Object.assign(Reports, {
  sumCompare: {
    mode: 'month', // 'month' | 'year'
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1, // 1..12
    revSearch: '',
    expSearch: '',
    data: null
  },

  renderSummaryCompare(host) {
    this.hideTooltip();
    const now = new Date();
    this.sumCompare.mode = 'month';
    this.sumCompare.year = now.getFullYear();
    this.sumCompare.month = now.getMonth() + 1;
    this.sumCompare.revSearch = '';
    this.sumCompare.expSearch = '';
    this.sumCompare.data = null;

    const curYear = now.getFullYear();
    const yearOpts = [];
    for (let y = curYear + 1; y >= curYear - 5; y--) {
      yearOpts.push(`<option value="${y}" ${y === this.sumCompare.year ? 'selected' : ''}>Năm ${y}</option>`);
    }
    const monthOpts = [];
    for (let m = 1; m <= 12; m++) {
      monthOpts.push(`<option value="${m}" ${m === this.sumCompare.month ? 'selected' : ''}>Tháng ${String(m).padStart(2, '0')}</option>`);
    }

    host.innerHTML = `
      <!-- THANH CHỌN CHẾ ĐỘ BÁO CÁO & THỜI GIAN -->
      <div class="rpt-filter-bar">
        <div class="rpt-filter-left">
          <div class="rev-subtabs" id="rpt-sc-mode-switch">
            <button type="button" class="rev-subtab-btn active" data-mode="month">Theo tháng</button>
            <button type="button" class="rev-subtab-btn" data-mode="year">Theo năm</button>
          </div>

          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <button type="button" id="rpt-sc-prev" class="icon-btn" style="width:34px;height:34px;" title="Kỳ trước">←</button>
            <select id="rpt-sc-month-sel" class="rpt-period-select">${monthOpts.join('')}</select>
            <select id="rpt-sc-year-sel" class="rpt-period-select">${yearOpts.join('')}</select>
            <button type="button" id="rpt-sc-next" class="icon-btn" style="width:34px;height:34px;" title="Kỳ sau">→</button>
          </div>
        </div>

        <div class="rpt-filter-right">
          <button type="button" id="rpt-sc-today" class="btn btn-outline btn-sm">Tháng hiện tại</button>
          <button type="button" id="rpt-sc-reload" class="btn btn-outline btn-sm">Làm mới</button>
        </div>
      </div>

      <!-- KHU VỰC NỘI DUNG BÁO CÁO -->
      <div id="rpt-sc-content">
        <div class="panel-card">${Students.renderInlineLoaderHtml('Đang tổng hợp so sánh thu chi...')}</div>
      </div>
    `;

    this.bindSumCompareEvents();
    this.fetchSummaryCompare();
  },

  syncSumCompareControls() {
    const mSel = document.getElementById('rpt-sc-month-sel');
    const ySel = document.getElementById('rpt-sc-year-sel');
    const todayBtn = document.getElementById('rpt-sc-today');

    document.querySelectorAll('#rpt-sc-mode-switch .rev-subtab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === this.sumCompare.mode);
    });

    if (mSel) {
      mSel.classList.toggle('hidden', this.sumCompare.mode !== 'month');
      mSel.value = String(this.sumCompare.month);
    }
    if (ySel) {
      if (!Array.from(ySel.options).some(o => Number(o.value) === this.sumCompare.year)) {
        const opt = document.createElement('option');
        opt.value = String(this.sumCompare.year);
        opt.textContent = `Năm ${this.sumCompare.year}`;
        ySel.appendChild(opt);
      }
      ySel.value = String(this.sumCompare.year);
    }
    if (todayBtn) {
      todayBtn.textContent = this.sumCompare.mode === 'month' ? 'Tháng hiện tại' : 'Năm hiện tại';
    }
  },

  bindSumCompareEvents() {
    document.querySelectorAll('#rpt-sc-mode-switch .rev-subtab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (this.sumCompare.mode === btn.dataset.mode) return;
        this.sumCompare.mode = btn.dataset.mode;
        this.syncSumCompareControls();
        this.fetchSummaryCompare();
      });
    });

    document.getElementById('rpt-sc-month-sel').addEventListener('change', (e) => {
      this.sumCompare.month = parseInt(e.target.value, 10) || 1;
      this.fetchSummaryCompare();
    });

    document.getElementById('rpt-sc-year-sel').addEventListener('change', (e) => {
      this.sumCompare.year = parseInt(e.target.value, 10) || new Date().getFullYear();
      this.fetchSummaryCompare();
    });

    document.getElementById('rpt-sc-prev').addEventListener('click', () => {
      if (this.sumCompare.mode === 'month') {
        this.sumCompare.month--;
        if (this.sumCompare.month < 1) {
          this.sumCompare.month = 12;
          this.sumCompare.year--;
        }
      } else {
        this.sumCompare.year--;
      }
      this.syncSumCompareControls();
      this.fetchSummaryCompare();
    });

    document.getElementById('rpt-sc-next').addEventListener('click', () => {
      if (this.sumCompare.mode === 'month') {
        this.sumCompare.month++;
        if (this.sumCompare.month > 12) {
          this.sumCompare.month = 1;
          this.sumCompare.year++;
        }
      } else {
        this.sumCompare.year++;
      }
      this.syncSumCompareControls();
      this.fetchSummaryCompare();
    });

    document.getElementById('rpt-sc-today').addEventListener('click', () => {
      const now = new Date();
      this.sumCompare.year = now.getFullYear();
      this.sumCompare.month = now.getMonth() + 1;
      this.syncSumCompareControls();
      this.fetchSummaryCompare();
    });

    document.getElementById('rpt-sc-reload').addEventListener('click', () => {
      this.fetchSummaryCompare();
    });

    this.syncSumCompareControls();
  },

  async fetchSummaryCompare() {
    this.hideTooltip();
    const contentEl = document.getElementById('rpt-sc-content');
    if (!contentEl) return;

    contentEl.innerHTML = `<div class="panel-card">${Students.renderInlineLoaderHtml('Đang tổng hợp so sánh thu chi...')}</div>`;

    try {
      const res = await API.post('getReportSummaryCompare', {
        mode: this.sumCompare.mode,
        year: this.sumCompare.year,
        month: this.sumCompare.month
      });

      if (!document.getElementById('rpt-sc-content')) return;

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải báo cáo tổng hợp thu chi.', 'error');
        contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải báo cáo.')}</div>`;
        return;
      }

      this.sumCompare.data = res.data;
      this.renderSummaryCompareBody(contentEl, res.data);
    } catch (err) {
      if (!document.getElementById('rpt-sc-content')) return;
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
      contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">Lỗi kết nối máy chủ.</div>`;
    }
  },

  renderSummaryCompareBody(contentEl, data) {
    const { mode, year, month, summary, series, revenueItems, expenseItems } = data;
    const periodLabel = mode === 'month'
      ? `Tháng ${String(month).padStart(2, '0')}/${year}`
      : `Năm ${year}`;

    const isNetPositive = (Number(summary.netRevenue) || 0) >= 0;
    const netCardCls = isNetPositive ? 'net-pos' : 'net-neg';
    const marginText = summary.profitMargin !== null && summary.profitMargin !== undefined
      ? `Biên lợi nhuận: <strong>${summary.profitMargin}%</strong>`
      : 'Tổng doanh thu − Tổng chi phí';

    contentEl.innerHTML = `
      <!-- 3 BOX KPI: TỔNG DOANH THU | TỔNG CHI PHÍ | DOANH THU RÒNG -->
      <section class="rpt-kpi-grid">
        <div class="rpt-kpi-card revenue">
          <div>
            <div class="rpt-kpi-label">Tổng doanh thu (${Utils.escapeHTML(periodLabel)})</div>
            <div class="rpt-kpi-value">${this.formatMoney(summary.totalRevenue)}</div>
            <div class="rpt-kpi-sub">Từ <strong>${summary.revenueCount}</strong> hoá đơn chính thức</div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
          </div>
        </div>

        <div class="rpt-kpi-card danger">
          <div>
            <div class="rpt-kpi-label">Tổng chi phí (${Utils.escapeHTML(periodLabel)})</div>
            <div class="rpt-kpi-value">${this.formatMoney(summary.totalExpense)}</div>
            <div class="rpt-kpi-sub">Từ <strong>${summary.expenseCount}</strong> khoản chi đã thanh toán</div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></svg>
          </div>
        </div>

        <div class="rpt-kpi-card ${netCardCls}">
          <div>
            <div class="rpt-kpi-label">Doanh thu ròng (Thu − Chi)</div>
            <div class="rpt-kpi-value">${this.formatMoney(summary.netRevenue)}</div>
            <div class="rpt-kpi-sub">${marginText}</div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          </div>
        </div>
      </section>

      <!-- BIỂU ĐỒ ĐƯỜNG SO SÁNH TỔNG DOANH THU & TỔNG CHI PHÍ -->
      <section class="sth-panel rpt-chart-card">
        <div class="sth-panel-header">
          <h3>So sánh Doanh thu &amp; Chi phí ${mode === 'month' ? 'theo ngày — ' + periodLabel : 'theo tháng — ' + periodLabel}</h3>
          <div class="rpt-sc-legend">
            <span class="rpt-sc-legend-item"><span class="rpt-sc-line-swatch rev"></span>Tổng doanh thu</span>
            <span class="rpt-sc-legend-item"><span class="rpt-sc-line-swatch exp"></span>Tổng chi phí</span>
            ${mode === 'year' ? '<span style="font-weight:500;color:#64748b;font-size:12px;">• Bấm vào tháng để xem theo ngày</span>' : ''}
          </div>
        </div>
        <div class="sth-panel-body" id="rpt-sc-chart-host"></div>
      </section>

      <!-- 2 DANH SÁCH: DOANH THU HỌC VIÊN (HĐ CHÍNH THỨC) & CHI PHÍ (ĐÃ THANH TOÁN) -->
      <div class="rpt-sc-lists-grid">
        <section class="sth-panel rpt-sc-panel-rev">
          <div class="sth-panel-header">
            <h3>Doanh thu học viên — HĐ chính thức (${revenueItems.length})</h3>
            <span class="rpt-sc-head-sum rev">${this.formatMoney(summary.totalRevenue)}</span>
          </div>
          <div class="rpt-table-toolbar">
            <div class="search-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="rpt-sc-rev-search" class="search-input"
                placeholder="Tìm tên học viên, SĐT, mã hoá đơn, sân..." value="${Utils.escapeHTML(this.sumCompare.revSearch)}">
            </div>
            <span id="rpt-sc-rev-hint" style="font-size:12px;color:#64748b;"></span>
          </div>
          <div id="rpt-sc-rev-list"></div>
        </section>

        <section class="sth-panel rpt-sc-panel-exp">
          <div class="sth-panel-header">
            <h3>Chi phí nhà cung cấp — Đã thanh toán (${expenseItems.length})</h3>
            <span class="rpt-sc-head-sum exp">${this.formatMoney(summary.totalExpense)}</span>
          </div>
          <div class="rpt-table-toolbar">
            <div class="search-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="rpt-sc-exp-search" class="search-input"
                placeholder="Tìm mã chi phí, sân, loại phí, nội dung..." value="${Utils.escapeHTML(this.sumCompare.expSearch)}">
            </div>
            <span id="rpt-sc-exp-hint" style="font-size:12px;color:#64748b;"></span>
          </div>
          <div id="rpt-sc-exp-list"></div>
        </section>
      </div>
    `;

    this.renderSummaryDualLineChart(series, mode, year);
    this.renderSummaryRevenueList(revenueItems, periodLabel);
    this.renderSummaryExpenseList(expenseItems, periodLabel);

    document.getElementById('rpt-sc-rev-search').addEventListener('input', (e) => {
      this.sumCompare.revSearch = e.target.value.trim();
      this.renderSummaryRevenueList(revenueItems, periodLabel);
    });

    document.getElementById('rpt-sc-exp-search').addEventListener('input', (e) => {
      this.sumCompare.expSearch = e.target.value.trim();
      this.renderSummaryExpenseList(expenseItems, periodLabel);
    });
  },

  /* =========================================================
     BIỂU ĐỒ 2 ĐƯỜNG SO SÁNH TỔNG DOANH THU & TỔNG CHI PHÍ
  ========================================================= */
  renderSummaryDualLineChart(series, mode, year) {
    const host = document.getElementById('rpt-sc-chart-host');
    if (!host || !Array.isArray(series) || !series.length) return;

    const maxVal = Math.max(0, ...series.map(s => Math.max(Number(s.revenue) || 0, Number(s.expense) || 0)));
    const yMax = this.niceMax(maxVal);

    const W = 960, H = 285;
    const padL = 64, padR = 24, padT = 26, padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const baseY = padT + plotH;
    const stepX = series.length > 1 ? plotW / (series.length - 1) : 0;

    const pts = series.map((item, i) => ({
      x: padL + i * stepX,
      yRev: baseY - ((Number(item.revenue) || 0) / yMax) * plotH,
      yExp: baseY - ((Number(item.expense) || 0) / yMax) * plotH,
      ...item
    }));

    const revLinePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yRev.toFixed(1)}`).join(' ');
    const revAreaPath = `${revLinePath} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`;

    const expLinePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yExp.toFixed(1)}`).join(' ');
    const expAreaPath = `${expLinePath} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`;

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map(ratio => {
      const y = baseY - plotH * ratio;
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="3 3" />
        <text x="${padL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#64748b">${this.formatShortMoney(yMax * ratio)}</text>
      `;
    }).join('');

    const hitW = series.length > 1 ? Math.max(16, stepX) : plotW;

    const pointsHtml = pts.map((p, i) => {
      const hitX = Math.max(padL - 8, p.x - hitW / 2);
      return `
        <g>
          <circle class="rpt-point-dot sc-dot-rev" data-idx="${i}" cx="${p.x.toFixed(1)}" cy="${p.yRev.toFixed(1)}" r="${p.revenue > 0 ? 4.2 : 2.6}" fill="#ffffff" stroke="${p.revenue > 0 ? '#16a34a' : '#94a3b8'}" stroke-width="2.2" />
          <circle class="rpt-point-dot sc-dot-exp" data-idx="${i}" cx="${p.x.toFixed(1)}" cy="${p.yExp.toFixed(1)}" r="${p.expense > 0 ? 4.2 : 2.6}" fill="#ffffff" stroke="${p.expense > 0 ? '#dc2626' : '#cbd5e1'}" stroke-width="2.2" />
          <text x="${p.x.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="${mode === 'month' ? '10.5' : '11.5'}" font-weight="600" fill="#475569">${Utils.escapeHTML(p.label)}</text>
          <rect class="rpt-sc-hit-col" data-idx="${i}" x="${hitX.toFixed(1)}" y="${padT}" width="${hitW.toFixed(1)}" height="${plotH + 22}" fill="transparent" />
        </g>
      `;
    }).join('');

    host.innerHTML = `
      <div class="rpt-chart-wrap">
        <svg class="rpt-chart-svg" id="rpt-sc-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ đường so sánh tổng doanh thu và tổng chi phí">
          <defs>
            <linearGradient id="rptScRevGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#22c55e" stop-opacity="0.20"/>
              <stop offset="100%" stop-color="#22c55e" stop-opacity="0.01"/>
            </linearGradient>
            <linearGradient id="rptScExpGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ef4444" stop-opacity="0.18"/>
              <stop offset="100%" stop-color="#ef4444" stop-opacity="0.01"/>
            </linearGradient>
          </defs>
          ${gridLines}
          <line id="rpt-sc-crosshair" class="rpt-crosshair" x1="0" y1="${padT}" x2="0" y2="${baseY}" style="display:none;" />
          <path d="${revAreaPath}" fill="url(#rptScRevGrad)" />
          <path d="${expAreaPath}" fill="url(#rptScExpGrad)" />
          <path d="${revLinePath}" fill="none" stroke="#16a34a" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
          <path d="${expLinePath}" fill="none" stroke="#dc2626" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
          ${pointsHtml}
        </svg>
      </div>
    `;

    const svgEl = document.getElementById('rpt-sc-svg');
    const crosshair = document.getElementById('rpt-sc-crosshair');
    const tip = this.getTooltipEl();

    svgEl.querySelectorAll('.rpt-sc-hit-col').forEach(hit => {
      const idx = parseInt(hit.dataset.idx, 10);
      const p = pts[idx];
      const dotRev = svgEl.querySelector(`.sc-dot-rev[data-idx="${idx}"]`);
      const dotExp = svgEl.querySelector(`.sc-dot-exp[data-idx="${idx}"]`);

      hit.addEventListener('mouseenter', (e) => {
        if (dotRev) dotRev.classList.add('is-hovered');
        if (dotExp) dotExp.classList.add('is-hovered');
        crosshair.setAttribute('x1', p.x.toFixed(1));
        crosshair.setAttribute('x2', p.x.toFixed(1));
        crosshair.style.display = 'block';

        const netColor = p.net >= 0 ? '#93c5fd' : '#fdba74';
        tip.innerHTML = `
          <div class="rpt-tt-title" style="color:#f8fafc;">${Utils.escapeHTML(p.fullLabel)}</div>
          <div class="rpt-tt-row">
            <span>Doanh thu (${p.revenueCount} HĐ):</span>
            <strong style="color:#86efac;">${this.formatMoney(p.revenue)}</strong>
          </div>
          <div class="rpt-tt-row">
            <span>Chi phí (${p.expenseCount} khoản):</span>
            <strong style="color:#fca5a5;">${this.formatMoney(p.expense)}</strong>
          </div>
          <div class="rpt-tt-divider"></div>
          <div class="rpt-tt-row">
            <span>Doanh thu ròng:</span>
            <strong style="color:${netColor};">${this.formatMoney(p.net)}</strong>
          </div>
          ${mode === 'year' ? '<div style="margin-top:4px;font-size:11px;color:#93c5fd;">Bấm để xem chi tiết tháng này →</div>' : ''}
        `;
        tip.classList.add('show');
        this.positionTooltip(tip, e);
      });

      hit.addEventListener('mousemove', (e) => this.positionTooltip(tip, e));

      hit.addEventListener('mouseleave', () => {
        if (dotRev) dotRev.classList.remove('is-hovered');
        if (dotExp) dotExp.classList.remove('is-hovered');
        crosshair.style.display = 'none';
        tip.classList.remove('show');
      });

      if (mode === 'year') {
        hit.addEventListener('click', () => {
          this.hideTooltip();
          this.sumCompare.mode = 'month';
          this.sumCompare.month = p.index;
          this.sumCompare.year = year;
          this.syncSumCompareControls();
          this.fetchSummaryCompare();
        });
      }
    });
  },

  /* =========================================================
     DANH SÁCH DOANH THU HỌC VIÊN (HOÁ ĐƠN CHÍNH THỨC)
  ========================================================= */
  renderSummaryRevenueList(items, periodLabel) {
    const host = document.getElementById('rpt-sc-rev-list');
    const hintEl = document.getElementById('rpt-sc-rev-hint');
    if (!host) return;

    const norm = (str) => (typeof Students !== 'undefined' && typeof Students.normalizeVN === 'function')
      ? Students.normalizeVN(str)
      : String(str || '').toLowerCase();

    const q = norm(this.sumCompare.revSearch);
    const filtered = q
      ? items.filter(it => norm(`${it.TenHocVien} ${it.SoDienThoai} ${it.MaHocVien} ${it.MaHoaDon} ${it.TenSan} ${it.NgayBooking}`).includes(q))
      : items;

    if (hintEl) {
      hintEl.innerHTML = `Hiển thị <strong>${filtered.length}</strong> / ${items.length} hoá đơn`;
    }

    if (!filtered.length) {
      const msg = items.length
        ? 'Không tìm thấy hoá đơn phù hợp với từ khoá.'
        : `Chưa có hoá đơn chính thức nào trong ${periodLabel}.`;
      host.innerHTML = `<div style="text-align:center;padding:36px 16px;color:#64748b;font-size:13px;">${Utils.escapeHTML(msg)}</div>`;
      return;
    }

    const totalSum = filtered.reduce((s, x) => s + (Number(x.SoTienConThanhToan) || 0), 0);

    const rowsHtml = filtered.map((it, idx) => `
      <tr>
        <td style="text-align:center;color:#64748b;">${idx + 1}</td>
        <td style="white-space:nowrap;">
          <strong>${Utils.escapeHTML(it.NgayBooking)}</strong>
          <div style="font-size:11.5px;color:#64748b;">${Utils.escapeHTML(it.TuGio)} – ${Utils.escapeHTML(it.DenGio)}</div>
        </td>
        <td>
          <div class="rpt-student-link" data-student-id="${Utils.escapeHTML(it.MaHocVien)}" style="font-weight:700;color:var(--text);" title="Bấm xem hồ sơ học viên">
            ${Utils.escapeHTML(it.TenHocVien)}
          </div>
          <div style="font-size:11.5px;color:#64748b;margin-top:2px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="code-badge rpt-inv-link" data-inv-id="${Utils.escapeHTML(it.MaHoaDon)}" style="font-size:10.5px;padding:1px 6px;" title="Bấm xem chi tiết hoá đơn">${Utils.escapeHTML(it.MaHoaDon)}</span>
            <span>${Utils.escapeHTML(it.TenSan)}</span>
          </div>
        </td>
        <td class="rpt-sc-amount-rev">
          ${this.formatMoney(it.SoTienConThanhToan)}
          ${it.GiamGia > 0 ? `<div style="font-size:11px;font-weight:500;color:#64748b;">Giảm: ${this.formatMoney(it.GiamGia)}</div>` : ''}
        </td>
      </tr>
    `).join('');

    host.innerHTML = `
      <div class="table-responsive rpt-sc-table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:42px;text-align:center;">STT</th>
              <th>Ngày tập</th>
              <th>Học viên &amp; Hoá đơn</th>
              <th style="text-align:right;">Thực thu</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <div class="rpt-total-footer">
        <span>Số hoá đơn: <strong>${filtered.length}</strong></span>
        <span>Tổng doanh thu: <span class="grand">${this.formatMoney(totalSum)}</span></span>
      </div>
    `;

    host.querySelectorAll('.rpt-inv-link').forEach(el => {
      el.addEventListener('click', () => {
        if (typeof Revenue !== 'undefined' && typeof Revenue.openInvoiceModal === 'function') {
          Revenue.openInvoiceModal(el.dataset.invId);
        }
      });
    });

    host.querySelectorAll('.rpt-student-link').forEach(el => {
      el.addEventListener('click', () => {
        if (typeof Students !== 'undefined' && typeof Students.renderDetailPage === 'function') {
          Layout.setActiveMenu('students');
          Students.renderDetailPage(el.dataset.studentId);
        }
      });
    });
  },

  /* =========================================================
     DANH SÁCH CHI PHÍ NHÀ CUNG CẤP (ĐÃ THANH TOÁN)
  ========================================================= */
  renderSummaryExpenseList(items, periodLabel) {
    const host = document.getElementById('rpt-sc-exp-list');
    const hintEl = document.getElementById('rpt-sc-exp-hint');
    if (!host) return;

    const norm = (str) => (typeof Students !== 'undefined' && typeof Students.normalizeVN === 'function')
      ? Students.normalizeVN(str)
      : String(str || '').toLowerCase();

    const q = norm(this.sumCompare.expSearch);
    const filtered = q
      ? items.filter(it => norm(`${it.MaChiPhiNCC} ${it.TargetName} ${it.TargetSub} ${it.NoiDung} ${it.NgayGioThanhToan}`).includes(q))
      : items;

    if (hintEl) {
      hintEl.innerHTML = `Hiển thị <strong>${filtered.length}</strong> / ${items.length} khoản chi`;
    }

    if (!filtered.length) {
      const msg = items.length
        ? 'Không tìm thấy khoản chi phí phù hợp với từ khoá.'
        : `Chưa có khoản chi phí đã thanh toán nào trong ${periodLabel}.`;
      host.innerHTML = `<div style="text-align:center;padding:36px 16px;color:#64748b;font-size:13px;">${Utils.escapeHTML(msg)}</div>`;
      return;
    }

    const totalSum = filtered.reduce((s, x) => s + (Number(x.SoTien) || 0), 0);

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
            <span class="rpt-ep-badge ${it.TargetType}">${badgeLabel}</span>
            <div style="font-weight:700;color:var(--text);">${Utils.escapeHTML(it.TargetName)}</div>
            ${it.NoiDung ? `<div style="font-size:12px;color:#64748b;margin-top:2px;">${Utils.escapeHTML(it.NoiDung)}</div>` : ''}
          </td>
          <td class="rpt-sc-amount-exp">${this.formatMoney(it.SoTien)}</td>
        </tr>
      `;
    }).join('');

    host.innerHTML = `
      <div class="table-responsive rpt-sc-table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:42px;text-align:center;">STT</th>
              <th>Ngày thanh toán</th>
              <th>Khoản chi &amp; Nội dung</th>
              <th style="text-align:right;">Số tiền</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <div class="rpt-total-footer">
        <span>Số khoản chi: <strong>${filtered.length}</strong></span>
        <span>Tổng chi phí: <span class="grand-exp">${this.formatMoney(totalSum)}</span></span>
      </div>
    `;
  }
});