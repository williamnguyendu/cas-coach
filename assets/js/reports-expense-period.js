/**
 * reports-expense-period.js - Báo cáo "Chi phí theo tháng / năm" (Sheet: ThanhToanChiPhiNCC)
 * - Chế độ Theo tháng / Theo năm (mặc định Tháng hiện tại)
 * - Box Tổng chi phí đã thanh toán + Số khoản chi + Hạng mục chi lớn nhất
 * - Biểu đồ tròn tỷ lệ các khoản chi đã thanh toán theo MaLoaiPhiNCC / MaSan / Khác (có toggle Chi tiết / 3 nhóm & floating tooltip)
 * - Biểu đồ đường chi phí đã thanh toán theo ngày (chế độ Tháng) hoặc theo tháng (chế độ Năm, bấm vào tháng để xem chi tiết ngày)
 * - Danh sách tất cả các khoản chi đã thanh toán (chế độ Năm chia nhóm theo tháng)
 */
Object.assign(Reports, {
  expPeriod: {
    mode: 'month', // 'month' | 'year'
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1, // 1..12
    pieView: 'detail', // 'detail' | 'group'
    search: '',
    data: null
  },

  EXP_PIE_COLORS: ['#dc2626', '#2563eb', '#f59e0b', '#7c3aed', '#16a34a', '#0891b2', '#db2777', '#ea580c', '#65a30d', '#4f46e5'],

  renderExpenseByPeriod(host) {
    this.hideTooltip();
    const now = new Date();
    this.expPeriod.mode = 'month';
    this.expPeriod.year = now.getFullYear();
    this.expPeriod.month = now.getMonth() + 1;
    this.expPeriod.pieView = 'detail';
    this.expPeriod.search = '';
    this.expPeriod.data = null;

    const curYear = now.getFullYear();
    const yearOpts = [];
    for (let y = curYear + 1; y >= curYear - 5; y--) {
      yearOpts.push(`<option value="${y}" ${y === this.expPeriod.year ? 'selected' : ''}>Năm ${y}</option>`);
    }
    const monthOpts = [];
    for (let m = 1; m <= 12; m++) {
      monthOpts.push(`<option value="${m}" ${m === this.expPeriod.month ? 'selected' : ''}>Tháng ${String(m).padStart(2, '0')}</option>`);
    }

    host.innerHTML = `
      <!-- THANH CHỌN CHẾ ĐỘ BÁO CÁO & THỜI GIAN -->
      <div class="rpt-filter-bar">
        <div class="rpt-filter-left">
          <div class="rev-subtabs" id="rpt-ep-mode-switch">
            <button type="button" class="rev-subtab-btn active" data-mode="month">Theo tháng</button>
            <button type="button" class="rev-subtab-btn" data-mode="year">Theo năm</button>
          </div>

          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <button type="button" id="rpt-ep-prev" class="icon-btn" style="width:34px;height:34px;" title="Kỳ trước">←</button>
            <select id="rpt-ep-month-sel" class="rpt-period-select">${monthOpts.join('')}</select>
            <select id="rpt-ep-year-sel" class="rpt-period-select">${yearOpts.join('')}</select>
            <button type="button" id="rpt-ep-next" class="icon-btn" style="width:34px;height:34px;" title="Kỳ sau">→</button>
          </div>
        </div>

        <div class="rpt-filter-right">
          <button type="button" id="rpt-ep-today" class="btn btn-outline btn-sm">Tháng hiện tại</button>
          <button type="button" id="rpt-ep-reload" class="btn btn-outline btn-sm">Làm mới</button>
        </div>
      </div>

      <!-- NỘI DUNG BÁO CÁO CHI PHÍ -->
      <div id="rpt-ep-content">
        <div class="panel-card">${Students.renderInlineLoaderHtml('Đang tổng hợp báo cáo chi phí...')}</div>
      </div>
    `;

    this.bindExpPeriodEvents();
    this.fetchExpenseByPeriod();
  },

  syncExpPeriodControls() {
    const mSel = document.getElementById('rpt-ep-month-sel');
    const ySel = document.getElementById('rpt-ep-year-sel');
    const todayBtn = document.getElementById('rpt-ep-today');

    document.querySelectorAll('#rpt-ep-mode-switch .rev-subtab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === this.expPeriod.mode);
    });

    if (mSel) {
      mSel.classList.toggle('hidden', this.expPeriod.mode !== 'month');
      mSel.value = String(this.expPeriod.month);
    }
    if (ySel) {
      if (!Array.from(ySel.options).some(o => Number(o.value) === this.expPeriod.year)) {
        const opt = document.createElement('option');
        opt.value = String(this.expPeriod.year);
        opt.textContent = `Năm ${this.expPeriod.year}`;
        ySel.appendChild(opt);
      }
      ySel.value = String(this.expPeriod.year);
    }
    if (todayBtn) {
      todayBtn.textContent = this.expPeriod.mode === 'month' ? 'Tháng hiện tại' : 'Năm hiện tại';
    }
  },

  bindExpPeriodEvents() {
    document.querySelectorAll('#rpt-ep-mode-switch .rev-subtab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (this.expPeriod.mode === btn.dataset.mode) return;
        this.expPeriod.mode = btn.dataset.mode;
        this.syncExpPeriodControls();
        this.fetchExpenseByPeriod();
      });
    });

    document.getElementById('rpt-ep-month-sel').addEventListener('change', (e) => {
      this.expPeriod.month = parseInt(e.target.value, 10) || 1;
      this.fetchExpenseByPeriod();
    });

    document.getElementById('rpt-ep-year-sel').addEventListener('change', (e) => {
      this.expPeriod.year = parseInt(e.target.value, 10) || new Date().getFullYear();
      this.fetchExpenseByPeriod();
    });

    document.getElementById('rpt-ep-prev').addEventListener('click', () => {
      if (this.expPeriod.mode === 'month') {
        this.expPeriod.month--;
        if (this.expPeriod.month < 1) {
          this.expPeriod.month = 12;
          this.expPeriod.year--;
        }
      } else {
        this.expPeriod.year--;
      }
      this.syncExpPeriodControls();
      this.fetchExpenseByPeriod();
    });

    document.getElementById('rpt-ep-next').addEventListener('click', () => {
      if (this.expPeriod.mode === 'month') {
        this.expPeriod.month++;
        if (this.expPeriod.month > 12) {
          this.expPeriod.month = 1;
          this.expPeriod.year++;
        }
      } else {
        this.expPeriod.year++;
      }
      this.syncExpPeriodControls();
      this.fetchExpenseByPeriod();
    });

    document.getElementById('rpt-ep-today').addEventListener('click', () => {
      const now = new Date();
      this.expPeriod.year = now.getFullYear();
      this.expPeriod.month = now.getMonth() + 1;
      this.syncExpPeriodControls();
      this.fetchExpenseByPeriod();
    });

    document.getElementById('rpt-ep-reload').addEventListener('click', () => {
      this.fetchExpenseByPeriod();
    });

    this.syncExpPeriodControls();
  },

  async fetchExpenseByPeriod() {
    this.hideTooltip();
    const contentEl = document.getElementById('rpt-ep-content');
    if (!contentEl) return;

    contentEl.innerHTML = `<div class="panel-card">${Students.renderInlineLoaderHtml('Đang tổng hợp chi phí đã thanh toán...')}</div>`;

    try {
      const res = await API.post('getReportExpenseByPeriod', {
        mode: this.expPeriod.mode,
        year: this.expPeriod.year,
        month: this.expPeriod.month
      });

      if (!document.getElementById('rpt-ep-content')) return;

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải báo cáo chi phí.', 'error');
        contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải báo cáo.')}</div>`;
        return;
      }

      this.expPeriod.data = res.data;
      this.renderExpenseByPeriodBody(contentEl, res.data);
    } catch (err) {
      if (!document.getElementById('rpt-ep-content')) return;
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
      contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">Lỗi kết nối máy chủ.</div>`;
    }
  },

  renderExpenseByPeriodBody(contentEl, data) {
    const { mode, year, month, summary, series, items } = data;
    const periodLabel = mode === 'month'
      ? `Tháng ${String(month).padStart(2, '0')}/${year}`
      : `Năm ${year}`;

    const topPct = summary.totalPaid > 0 && summary.topCategoryAmount > 0
      ? ((summary.topCategoryAmount / summary.totalPaid) * 100).toFixed(1) + '%'
      : '';

    contentEl.innerHTML = `
      <!-- BOX TỔNG CHI PHÍ ĐÃ THANH TOÁN & CHỈ SỐ TỔNG QUAN -->
      <section class="rpt-kpi-grid">
        <div class="rpt-kpi-card danger">
          <div>
            <div class="rpt-kpi-label">Tổng chi phí đã thanh toán (${Utils.escapeHTML(periodLabel)})</div>
            <div class="rpt-kpi-value">${this.formatMoney(summary.totalPaid)}</div>
            <div class="rpt-kpi-sub">
              Tiền sân: <strong>${this.formatMoney(summary.courtTotal)}</strong> • Phí NCC: <strong>${this.formatMoney(summary.feeTotal)}</strong>${summary.otherTotal > 0 ? ` • Khác: <strong>${this.formatMoney(summary.otherTotal)}</strong>` : ''}
            </div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></svg>
          </div>
        </div>

        <div class="rpt-kpi-card bookings">
          <div>
            <div class="rpt-kpi-label">Số khoản chi đã thanh toán</div>
            <div class="rpt-kpi-value">${Number(summary.paidCount || 0).toLocaleString('vi-VN')}</div>
            <div class="rpt-kpi-sub">
              ${summary.courtCount} tiền sân • ${summary.feeCount} phí NCC • ${summary.otherCount} khác
            </div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
          </div>
        </div>

        <div class="rpt-kpi-card top-cat">
          <div>
            <div class="rpt-kpi-label">Hạng mục chi lớn nhất</div>
            <div class="rpt-kpi-value" style="font-size:20px;">${summary.topCategoryLabel ? Utils.escapeHTML(summary.topCategoryLabel) : '—'}</div>
            <div class="rpt-kpi-sub">
              ${summary.topCategoryAmount > 0 ? `<strong>${this.formatMoney(summary.topCategoryAmount)}</strong> (${topPct} tổng chi)` : 'Chưa phát sinh chi phí đã thanh toán'}
            </div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>
          </div>
        </div>
      </section>

      <!-- BIỂU ĐỒ TRÒN & BIỂU ĐỒ ĐƯỜNG -->
      <div class="rpt-ep-charts-grid">
        <section class="sth-panel">
          <div class="sth-panel-header">
            <h3>Tỷ lệ chi phí đã thanh toán</h3>
            <div class="rev-subtabs" id="rpt-ep-pie-switch">
              <button type="button" class="rev-subtab-btn ${this.expPeriod.pieView === 'detail' ? 'active' : ''}" data-view="detail">Chi tiết</button>
              <button type="button" class="rev-subtab-btn ${this.expPeriod.pieView === 'group' ? 'active' : ''}" data-view="group">3 nhóm</button>
            </div>
          </div>
          <div class="sth-panel-body" id="rpt-ep-pie-host"></div>
        </section>

        <section class="sth-panel">
          <div class="sth-panel-header">
            <h3>Biểu đồ chi phí ${mode === 'month' ? 'theo ngày — ' + periodLabel : 'theo tháng — ' + periodLabel}</h3>
            ${mode === 'year' ? `<span style="font-size:12px;color:#64748b;">Mẹo: Bấm vào 1 điểm tháng để xem theo ngày</span>` : ''}
          </div>
          <div class="sth-panel-body" id="rpt-ep-line-host"></div>
        </section>
      </div>

      <!-- DANH SÁCH TẤT CẢ KHOẢN CHI ĐÃ THANH TOÁN -->
      <section class="sth-panel">
        <div class="sth-panel-header">
          <h3>Danh sách khoản chi cho nhà cung cấp đã thanh toán — ${Utils.escapeHTML(periodLabel)} (${items.length} khoản)</h3>
        </div>
        <div class="rpt-table-toolbar">
          <div class="search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="rpt-ep-search" class="search-input"
              placeholder="Tìm mã chi phí, sân, loại phí, nội dung..." value="${Utils.escapeHTML(this.expPeriod.search)}">
          </div>
          <span id="rpt-ep-filter-hint" style="font-size:12.5px;color:#64748b;"></span>
        </div>
        <div id="rpt-ep-list-host" style="padding:16px;"></div>
      </section>
    `;

    document.querySelectorAll('#rpt-ep-pie-switch .rev-subtab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#rpt-ep-pie-switch .rev-subtab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.expPeriod.pieView = btn.dataset.view;
        this.renderExpPeriodPieChart(data, periodLabel);
      });
    });

    document.getElementById('rpt-ep-search').addEventListener('input', (e) => {
      this.expPeriod.search = e.target.value.trim();
      this.renderExpPeriodList(items, mode, year, month);
    });

    this.renderExpPeriodPieChart(data, periodLabel);
    this.renderExpPeriodLineChart(series, mode, year);
    this.renderExpPeriodList(items, mode, year, month);
  },

  /* =========================================================
     1. BIỂU ĐỒ TRÒN TỶ LỆ CHI PHÍ (CÓ FLOATING TOOLTIP)
  ========================================================= */
  renderExpPeriodPieChart(data, periodLabel) {
    this.hideTooltip();
    const host = document.getElementById('rpt-ep-pie-host');
    if (!host) return;

    const slices = this.expPeriod.pieView === 'group' ? (data.pieByGroup || []) : (data.pieDetail || []);
    const total = slices.reduce((s, x) => s + (Number(x.amount) || 0), 0);

    if (!slices.length || total <= 0) {
      host.innerHTML = `<div style="text-align:center;padding:52px 16px;color:#64748b;font-size:13px;">Chưa có chi phí đã thanh toán trong ${Utils.escapeHTML(periodLabel)}.</div>`;
      return;
    }

    const r = 70;
    const cx = 94, cy = 94;
    const circumference = 2 * Math.PI * r;
    let offset = 0;

    const circlesHtml = slices.map((s, idx) => {
      const pct = s.amount / total;
      const pctStr = (pct * 100).toFixed(1) + '%';
      const dashLen = pct * circumference;
      const color = this.EXP_PIE_COLORS[idx % this.EXP_PIE_COLORS.length];
      const seg = `
        <circle class="rpt-ep-pie-seg" data-idx="${idx}" cx="${cx}" cy="${cy}" r="${r}" fill="transparent"
          stroke="${color}" stroke-width="26"
          stroke-dasharray="${dashLen.toFixed(2)} ${(circumference - dashLen).toFixed(2)}"
          stroke-dashoffset="${(-offset).toFixed(2)}"
          transform="rotate(-90 ${cx} ${cy})">
        </circle>
      `;
      offset += dashLen;
      return seg;
    }).join('');

    const legendHtml = slices.map((s, idx) => {
      const color = this.EXP_PIE_COLORS[idx % this.EXP_PIE_COLORS.length];
      const pctStr = ((s.amount / total) * 100).toFixed(1) + '%';
      return `
        <div class="rpt-ep-legend-item" data-idx="${idx}">
          <div class="rpt-ep-legend-left">
            <span class="rpt-ep-legend-dot" style="background:${color};"></span>
            <span class="rpt-ep-legend-name" title="${Utils.escapeHTML(s.label)}">${Utils.escapeHTML(s.label)}</span>
          </div>
          <div class="rpt-ep-legend-val">
            <strong>${this.formatMoney(s.amount)}</strong>
            <small>(${pctStr})</small>
          </div>
        </div>
      `;
    }).join('');

    host.innerHTML = `
      <div class="rpt-ep-pie-layout">
        <div class="rpt-ep-pie-svg-wrap">
          <svg class="rpt-ep-pie-svg" width="188" height="188" viewBox="0 0 188 188" role="img" aria-label="Biểu đồ tròn cơ cấu chi phí">
            <circle cx="${cx}" cy="${cy}" r="${r}" fill="transparent" stroke="#f1f5f9" stroke-width="26" />
            ${circlesHtml}
            <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#64748b">Tổng chi</text>
            <text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#dc2626">${this.formatShortMoney(total)}</text>
          </svg>
        </div>
        <div class="rpt-ep-legend">${legendHtml}</div>
      </div>
    `;

    const svgEl = host.querySelector('.rpt-ep-pie-svg');
    const tip = this.getTooltipEl();

    const activateSlice = (idx, e) => {
      const s = slices[idx];
      if (!s) return;
      const color = this.EXP_PIE_COLORS[idx % this.EXP_PIE_COLORS.length];
      const pctStr = ((s.amount / total) * 100).toFixed(1) + '%';

      svgEl.classList.add('has-hover');
      svgEl.querySelectorAll('.rpt-ep-pie-seg').forEach(el => {
        el.classList.toggle('is-hovered', Number(el.dataset.idx) === idx);
      });
      host.querySelectorAll('.rpt-ep-legend-item').forEach(el => {
        el.classList.toggle('is-hovered', Number(el.dataset.idx) === idx);
      });

      tip.innerHTML = `
        <div class="rpt-tt-title" style="color:#fca5a5;display:flex;align-items:center;gap:7px;">
          <span style="width:10px;height:10px;border-radius:3px;background:${color};flex-shrink:0;"></span>
          <span>${Utils.escapeHTML(s.label)}</span>
        </div>
        <div class="rpt-tt-row"><span>Nhóm chi phí:</span><strong>${Utils.escapeHTML(s.groupLabel)}</strong></div>
        <div class="rpt-tt-row"><span>Số tiền đã chi:</span><strong style="color:#fca5a5;">${this.formatMoney(s.amount)}</strong></div>
        <div class="rpt-tt-row"><span>Tỷ lệ:</span><strong>${pctStr}</strong></div>
        <div class="rpt-tt-row"><span>Số khoản chi:</span><strong>${s.count} khoản</strong></div>
      `;
      tip.classList.add('show');
      this.positionTooltip(tip, e);
    };

    const clearSlice = () => {
      svgEl.classList.remove('has-hover');
      svgEl.querySelectorAll('.rpt-ep-pie-seg.is-hovered').forEach(el => el.classList.remove('is-hovered'));
      host.querySelectorAll('.rpt-ep-legend-item.is-hovered').forEach(el => el.classList.remove('is-hovered'));
      tip.classList.remove('show');
    };

    svgEl.querySelectorAll('.rpt-ep-pie-seg').forEach(seg => {
      const idx = Number(seg.dataset.idx);
      seg.addEventListener('mouseenter', (e) => activateSlice(idx, e));
      seg.addEventListener('mousemove', (e) => this.positionTooltip(tip, e));
      seg.addEventListener('mouseleave', clearSlice);
    });

    host.querySelectorAll('.rpt-ep-legend-item').forEach(itemEl => {
      const idx = Number(itemEl.dataset.idx);
      itemEl.addEventListener('mouseenter', (e) => activateSlice(idx, e));
      itemEl.addEventListener('mousemove', (e) => this.positionTooltip(tip, e));
      itemEl.addEventListener('mouseleave', clearSlice);
    });
  },

  /* =========================================================
     2. BIỂU ĐỒ ĐƯỜNG CHI PHÍ (THEO NGÀY HOẶC THEO THÁNG)
  ========================================================= */
  renderExpPeriodLineChart(series, mode, year) {
    const host = document.getElementById('rpt-ep-line-host');
    if (!host || !Array.isArray(series) || !series.length) return;

    const maxVal = Math.max(0, ...series.map(s => Number(s.amount) || 0));
    const yMax = this.niceMax(maxVal);

    const W = 720, H = 248;
    const padL = 58, padR = 20, padT = 26, padB = 32;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const stepX = series.length > 1 ? plotW / (series.length - 1) : 0;

    const pts = series.map((item, i) => ({
      x: padL + i * stepX,
      y: padT + plotH - ((Number(item.amount) || 0) / yMax) * plotH,
      ...item
    }));

    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map(ratio => {
      const y = padT + plotH * (1 - ratio);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="3 3" />
        <text x="${padL - 9}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#64748b">${this.formatShortMoney(yMax * ratio)}</text>
      `;
    }).join('');

    const nonZeroCount = pts.filter(p => p.amount > 0).length;
    const showPointLabels = mode === 'year' || nonZeroCount <= 10;

    const pointsHtml = pts.map((p, i) => `
      <g>
        ${showPointLabels && p.amount > 0 ? `<text x="${p.x.toFixed(1)}" y="${(p.y - 9).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#dc2626">${this.formatShortMoney(p.amount)}</text>` : ''}
        <circle class="rpt-point-dot" data-idx="${i}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.amount > 0 ? 4.3 : 2.7}" fill="#ffffff" stroke="${p.amount > 0 ? '#dc2626' : '#94a3b8'}" stroke-width="2.2" />
        <text x="${p.x.toFixed(1)}" y="${H - 9}" text-anchor="middle" font-size="${mode === 'month' ? '10' : '11.5'}" font-weight="600" fill="#475569">${Utils.escapeHTML(p.label)}</text>
        <circle class="rpt-hit-dot" data-idx="${i}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${mode === 'month' ? 11 : 17}" fill="transparent" />
      </g>
    `).join('');

    host.innerHTML = `
      <div class="rpt-chart-wrap">
        <svg class="rpt-chart-svg" id="rpt-ep-line-svg" style="min-width:520px;" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ đường chi phí đã thanh toán">
          <defs>
            <linearGradient id="rptExpAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ef4444" stop-opacity="0.26"/>
              <stop offset="100%" stop-color="#ef4444" stop-opacity="0.02"/>
            </linearGradient>
          </defs>
          ${gridLines}
          <line id="rpt-ep-crosshair" class="rpt-crosshair" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" style="display:none;" />
          <path d="${areaPath}" fill="url(#rptExpAreaGrad)" />
          <path d="${linePath}" fill="none" stroke="#dc2626" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
          ${pointsHtml}
        </svg>
      </div>
    `;

    const svgEl = document.getElementById('rpt-ep-line-svg');
    const crosshair = document.getElementById('rpt-ep-crosshair');
    const tip = this.getTooltipEl();

    svgEl.querySelectorAll('.rpt-hit-dot').forEach(hit => {
      const idx = parseInt(hit.dataset.idx, 10);
      const p = pts[idx];
      const dot = svgEl.querySelector(`.rpt-point-dot[data-idx="${idx}"]`);

      hit.addEventListener('mouseenter', (e) => {
        if (dot) dot.classList.add('is-hovered');
        crosshair.setAttribute('x1', p.x.toFixed(1));
        crosshair.setAttribute('x2', p.x.toFixed(1));
        crosshair.style.display = 'block';

        tip.innerHTML = `
          <div class="rpt-tt-title" style="color:#fca5a5;">${Utils.escapeHTML(p.fullLabel)}</div>
          <div class="rpt-tt-row"><span>Chi phí đã thanh toán:</span><strong style="color:#fca5a5;">${this.formatMoney(p.amount)}</strong></div>
          <div class="rpt-tt-row"><span>Số khoản chi:</span><strong>${p.count} khoản</strong></div>
          ${mode === 'year' ? '<div style="margin-top:4px;font-size:11px;color:#93c5fd;">Bấm để xem chi tiết tháng này →</div>' : ''}
        `;
        tip.classList.add('show');
        this.positionTooltip(tip, e);
      });

      hit.addEventListener('mousemove', (e) => this.positionTooltip(tip, e));

      hit.addEventListener('mouseleave', () => {
        if (dot) dot.classList.remove('is-hovered');
        crosshair.style.display = 'none';
        tip.classList.remove('show');
      });

      if (mode === 'year') {
        hit.addEventListener('click', () => {
          this.hideTooltip();
          this.expPeriod.mode = 'month';
          this.expPeriod.month = p.index;
          this.expPeriod.year = year;
          this.syncExpPeriodControls();
          this.fetchExpenseByPeriod();
        });
      }
    });
  },

  /* =========================================================
     3. DANH SÁCH TẤT CẢ KHOẢN CHI ĐÃ THANH TOÁN
  ========================================================= */
  buildExpenseTableHtml(list) {
    const rowsHtml = list.map((it, idx) => {
      const badgeLabel = it.TargetType === 'court' ? 'Tiền sân' : (it.TargetType === 'fee' ? 'Phí dịch vụ NCC' : 'Khác');
      return `
        <tr>
          <td style="text-align:center;color:#64748b;">${idx + 1}</td>
          <td><span class="code-badge">${Utils.escapeHTML(it.MaChiPhiNCC)}</span></td>
          <td>
            <span class="rpt-ep-badge ${it.TargetType}">${badgeLabel}</span>
            <div style="font-weight:700;color:var(--text);">${Utils.escapeHTML(it.TargetName)}</div>
            ${it.TargetSub ? `<div style="font-size:12px;color:#64748b;">${Utils.escapeHTML(it.TargetSub)}</div>` : ''}
          </td>
          <td style="white-space:nowrap;"><strong>${Utils.escapeHTML(it.NgayGioThanhToan || '—')}</strong></td>
          <td style="max-width:280px;">${Utils.escapeHTML(it.NoiDung || '—')}</td>
          <td style="text-align:right;font-weight:800;color:#dc2626;white-space:nowrap;">${this.formatMoney(it.SoTien)}</td>
        </tr>
      `;
    }).join('');

    return `
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:46px;text-align:center;">STT</th>
              <th>Mã chi phí</th>
              <th>Loại phí / Sân tập</th>
              <th>Ngày giờ thanh toán</th>
              <th>Nội dung</th>
              <th style="text-align:right;">Số tiền</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  },

  renderExpPeriodList(items, mode, year, month) {
    const host = document.getElementById('rpt-ep-list-host');
    const hintEl = document.getElementById('rpt-ep-filter-hint');
    if (!host) return;

    const norm = (str) => (typeof Students !== 'undefined' && typeof Students.normalizeVN === 'function')
      ? Students.normalizeVN(str)
      : String(str || '').toLowerCase();

    const q = norm(this.expPeriod.search);
    const filtered = q
      ? items.filter(it => norm(`${it.MaChiPhiNCC} ${it.TargetName} ${it.TargetSub} ${it.NoiDung} ${it.NgayGioThanhToan}`).includes(q))
      : items;

    if (hintEl) {
      hintEl.innerHTML = `Hiển thị <strong>${filtered.length}</strong> / ${items.length} khoản chi đã thanh toán`;
    }

    if (!filtered.length) {
      const label = mode === 'month' ? `tháng ${String(month).padStart(2, '0')}/${year}` : `năm ${year}`;
      const msg = items.length
        ? 'Không tìm thấy khoản chi phí phù hợp với từ khoá tìm kiếm.'
        : `Chưa có khoản chi phí đã thanh toán nào trong ${label}.`;
      host.innerHTML = `<div style="text-align:center;padding:38px 16px;color:#64748b;">${Utils.escapeHTML(msg)}</div>`;
      return;
    }

    const totalFiltered = filtered.reduce((s, x) => s + (Number(x.SoTien) || 0), 0);

    if (mode === 'month') {
      host.innerHTML = `
        <div style="border:1px solid #dbeafe;border-radius:12px;overflow:hidden;">
          ${this.buildExpenseTableHtml(filtered)}
          <div class="rpt-total-footer">
            <span>Số khoản chi: <strong>${filtered.length}</strong></span>
            <span>Tổng chi phí đã thanh toán: <span class="grand-exp">${this.formatMoney(totalFiltered)}</span></span>
          </div>
        </div>
      `;
    } else {
      // Chế độ Năm: Chia nhóm theo từng tháng
      const groupsMap = {};
      filtered.forEach(it => {
        const m = it.Month || 0;
        if (!groupsMap[m]) groupsMap[m] = { month: m, items: [], total: 0 };
        groupsMap[m].items.push(it);
        groupsMap[m].total += Number(it.SoTien) || 0;
      });

      const groups = Object.values(groupsMap).sort((a, b) => a.month - b.month);

      host.innerHTML = `
        ${groups.map(g => `
          <div class="rpt-month-group">
            <button type="button" class="rpt-month-head">
              <span class="rpt-month-title">
                <svg class="rpt-month-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
                Tháng ${String(g.month).padStart(2, '0')} / ${year}
              </span>
              <div class="rpt-month-stats">
                <span>Số khoản chi: <strong>${g.items.length}</strong></span>
                <span class="exp-sum">${this.formatMoney(g.total)}</span>
              </div>
            </button>
            <div class="rpt-month-body">
              ${this.buildExpenseTableHtml(g.items)}
            </div>
          </div>
        `).join('')}
        <div class="rpt-total-footer" style="border:1px solid #dbeafe;border-radius:12px;margin-top:14px;">
          <span>Tổng cộng năm ${year}: <strong>${filtered.length} khoản</strong></span>
          <span>Tổng chi phí đã thanh toán: <span class="grand-exp">${this.formatMoney(totalFiltered)}</span></span>
        </div>
      `;

      host.querySelectorAll('.rpt-month-head').forEach(btn => {
        btn.addEventListener('click', () => {
          btn.closest('.rpt-month-group').classList.toggle('collapsed');
        });
      });
    }
  }
});