/**
 * reports-expense-supplier.js - Báo cáo "Chi phí theo nhà cung cấp" (Sheet: ThanhToanChiPhiNCC)
 * - Chế độ Theo tháng / Theo năm (mặc định Tháng hiện tại)
 * - Biểu đồ tròn tỷ lệ chi phí thuê sân đã thanh toán theo Tên sân - Địa chỉ (MaSan) + floating tooltip
 * - Biểu đồ tròn tỷ lệ chi phí khác đã thanh toán (MaLoaiPhiNCC hoặc trống) + floating tooltip
 * - Danh sách các sân & số tiền đã thanh toán
 * - Danh sách các chi phí khác & số tiền đã thanh toán
 */
Object.assign(Reports, {
  expSupplier: {
    mode: 'month', // 'month' | 'year'
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1, // 1..12
    courtSearch: '',
    otherSearch: '',
    data: null
  },

  ES_COURT_COLORS: ['#2563eb', '#0891b2', '#16a34a', '#4f46e5', '#0284c7', '#0d9488', '#65a30d', '#1d4ed8', '#0e7490', '#15803d'],
  ES_OTHER_COLORS: ['#7c3aed', '#f59e0b', '#dc2626', '#db2777', '#ea580c', '#9333ea', '#d97706', '#e11d48', '#c026d3', '#b45309'],

  renderExpenseBySupplier(host) {
    this.hideTooltip();
    const now = new Date();
    this.expSupplier.mode = 'month';
    this.expSupplier.year = now.getFullYear();
    this.expSupplier.month = now.getMonth() + 1;
    this.expSupplier.courtSearch = '';
    this.expSupplier.otherSearch = '';
    this.expSupplier.data = null;

    const curYear = now.getFullYear();
    const yearOpts = [];
    for (let y = curYear + 1; y >= curYear - 5; y--) {
      yearOpts.push(`<option value="${y}" ${y === this.expSupplier.year ? 'selected' : ''}>Năm ${y}</option>`);
    }
    const monthOpts = [];
    for (let m = 1; m <= 12; m++) {
      monthOpts.push(`<option value="${m}" ${m === this.expSupplier.month ? 'selected' : ''}>Tháng ${String(m).padStart(2, '0')}</option>`);
    }

    host.innerHTML = `
      <!-- THANH CHỌN CHẾ ĐỘ BÁO CÁO & THỜI GIAN -->
      <div class="rpt-filter-bar">
        <div class="rpt-filter-left">
          <div class="rev-subtabs" id="rpt-es-mode-switch">
            <button type="button" class="rev-subtab-btn active" data-mode="month">Theo tháng</button>
            <button type="button" class="rev-subtab-btn" data-mode="year">Theo năm</button>
          </div>

          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <button type="button" id="rpt-es-prev" class="icon-btn" style="width:34px;height:34px;" title="Kỳ trước">←</button>
            <select id="rpt-es-month-sel" class="rpt-period-select">${monthOpts.join('')}</select>
            <select id="rpt-es-year-sel" class="rpt-period-select">${yearOpts.join('')}</select>
            <button type="button" id="rpt-es-next" class="icon-btn" style="width:34px;height:34px;" title="Kỳ sau">→</button>
          </div>
        </div>

        <div class="rpt-filter-right">
          <button type="button" id="rpt-es-today" class="btn btn-outline btn-sm">Tháng hiện tại</button>
          <button type="button" id="rpt-es-reload" class="btn btn-outline btn-sm">Làm mới</button>
        </div>
      </div>

      <!-- NỘI DUNG BÁO CÁO CHI PHÍ THEO NHÀ CUNG CẤP -->
      <div id="rpt-es-content">
        <div class="panel-card">${Students.renderInlineLoaderHtml('Đang tổng hợp chi phí theo nhà cung cấp...')}</div>
      </div>
    `;

    this.bindExpSupplierEvents();
    this.fetchExpenseBySupplier();
  },

  syncExpSupplierControls() {
    const mSel = document.getElementById('rpt-es-month-sel');
    const ySel = document.getElementById('rpt-es-year-sel');
    const todayBtn = document.getElementById('rpt-es-today');

    document.querySelectorAll('#rpt-es-mode-switch .rev-subtab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === this.expSupplier.mode);
    });

    if (mSel) {
      mSel.classList.toggle('hidden', this.expSupplier.mode !== 'month');
      mSel.value = String(this.expSupplier.month);
    }
    if (ySel) {
      if (!Array.from(ySel.options).some(o => Number(o.value) === this.expSupplier.year)) {
        const opt = document.createElement('option');
        opt.value = String(this.expSupplier.year);
        opt.textContent = `Năm ${this.expSupplier.year}`;
        ySel.appendChild(opt);
      }
      ySel.value = String(this.expSupplier.year);
    }
    if (todayBtn) {
      todayBtn.textContent = this.expSupplier.mode === 'month' ? 'Tháng hiện tại' : 'Năm hiện tại';
    }
  },

  bindExpSupplierEvents() {
    document.querySelectorAll('#rpt-es-mode-switch .rev-subtab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (this.expSupplier.mode === btn.dataset.mode) return;
        this.expSupplier.mode = btn.dataset.mode;
        this.syncExpSupplierControls();
        this.fetchExpenseBySupplier();
      });
    });

    document.getElementById('rpt-es-month-sel').addEventListener('change', (e) => {
      this.expSupplier.month = parseInt(e.target.value, 10) || 1;
      this.fetchExpenseBySupplier();
    });

    document.getElementById('rpt-es-year-sel').addEventListener('change', (e) => {
      this.expSupplier.year = parseInt(e.target.value, 10) || new Date().getFullYear();
      this.fetchExpenseBySupplier();
    });

    document.getElementById('rpt-es-prev').addEventListener('click', () => {
      if (this.expSupplier.mode === 'month') {
        this.expSupplier.month--;
        if (this.expSupplier.month < 1) {
          this.expSupplier.month = 12;
          this.expSupplier.year--;
        }
      } else {
        this.expSupplier.year--;
      }
      this.syncExpSupplierControls();
      this.fetchExpenseBySupplier();
    });

    document.getElementById('rpt-es-next').addEventListener('click', () => {
      if (this.expSupplier.mode === 'month') {
        this.expSupplier.month++;
        if (this.expSupplier.month > 12) {
          this.expSupplier.month = 1;
          this.expSupplier.year++;
        }
      } else {
        this.expSupplier.year++;
      }
      this.syncExpSupplierControls();
      this.fetchExpenseBySupplier();
    });

    document.getElementById('rpt-es-today').addEventListener('click', () => {
      const now = new Date();
      this.expSupplier.year = now.getFullYear();
      this.expSupplier.month = now.getMonth() + 1;
      this.syncExpSupplierControls();
      this.fetchExpenseBySupplier();
    });

    document.getElementById('rpt-es-reload').addEventListener('click', () => {
      this.fetchExpenseBySupplier();
    });

    this.syncExpSupplierControls();
  },

  async fetchExpenseBySupplier() {
    this.hideTooltip();
    const contentEl = document.getElementById('rpt-es-content');
    if (!contentEl) return;

    contentEl.innerHTML = `<div class="panel-card">${Students.renderInlineLoaderHtml('Đang tổng hợp chi phí theo nhà cung cấp...')}</div>`;

    try {
      const res = await API.post('getReportExpenseBySupplier', {
        mode: this.expSupplier.mode,
        year: this.expSupplier.year,
        month: this.expSupplier.month
      });

      if (!document.getElementById('rpt-es-content')) return;

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải báo cáo chi phí theo nhà cung cấp.', 'error');
        contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải báo cáo.')}</div>`;
        return;
      }

      this.expSupplier.data = res.data;
      this.renderExpenseBySupplierBody(contentEl, res.data);
    } catch (err) {
      if (!document.getElementById('rpt-es-content')) return;
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
      contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">Lỗi kết nối máy chủ.</div>`;
    }
  },

  renderExpenseBySupplierBody(contentEl, data) {
    const { mode, year, month, summary, courts, others } = data;
    const periodLabel = mode === 'month'
      ? `Tháng ${String(month).padStart(2, '0')}/${year}`
      : `Năm ${year}`;

    const courtPctTotal = summary.totalPaid > 0
      ? ((summary.courtTotal / summary.totalPaid) * 100).toFixed(1) + '%'
      : '0.0%';
    const otherPctTotal = summary.totalPaid > 0
      ? ((summary.otherTotal / summary.totalPaid) * 100).toFixed(1) + '%'
      : '0.0%';

    contentEl.innerHTML = `
      <!-- 3 BOX KPI TỔNG QUAN -->
      <section class="rpt-kpi-grid">
        <div class="rpt-kpi-card bookings">
          <div>
            <div class="rpt-kpi-label">Chi phí thuê sân đã thanh toán</div>
            <div class="rpt-kpi-value">${this.formatMoney(summary.courtTotal)}</div>
            <div class="rpt-kpi-sub">
              <strong>${summary.courtCount}</strong> sân • <strong>${summary.courtTxCount}</strong> khoản chi (${courtPctTotal} tổng chi)
            </div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="2" y="4" width="20" height="16" rx="2"/><line x1="12" y1="4" x2="12" y2="20"/><circle cx="12" cy="12" r="3"/></svg>
          </div>
        </div>

        <div class="rpt-kpi-card hours">
          <div>
            <div class="rpt-kpi-label">Chi phí khác đã thanh toán</div>
            <div class="rpt-kpi-value">${this.formatMoney(summary.otherTotal)}</div>
            <div class="rpt-kpi-sub">
              <strong>${summary.otherCount}</strong> loại phí • <strong>${summary.otherTxCount}</strong> khoản chi (${otherPctTotal} tổng chi)
            </div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
          </div>
        </div>

        <div class="rpt-kpi-card danger">
          <div>
            <div class="rpt-kpi-label">Tổng chi nhà cung cấp (${Utils.escapeHTML(periodLabel)})</div>
            <div class="rpt-kpi-value">${this.formatMoney(summary.totalPaid)}</div>
            <div class="rpt-kpi-sub">
              Tổng cộng <strong>${summary.totalCount}</strong> khoản đã thanh toán
            </div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></svg>
          </div>
        </div>
      </section>

      <!-- 2 BIỂU ĐỒ TRÒN: THUÊ SÂN (MaSan) & CHI PHÍ KHÁC (MaLoaiPhiNCC / Trống) -->
      <div class="rpt-es-grid-2">
        <section class="sth-panel rpt-es-panel-court">
          <div class="sth-panel-header">
            <h3>Tỷ lệ chi phí thuê sân (Đã thanh toán)</h3>
            <span class="rpt-es-head-sum court">${this.formatMoney(summary.courtTotal)}</span>
          </div>
          <div class="sth-panel-body" id="rpt-es-court-pie"></div>
        </section>

        <section class="sth-panel rpt-es-panel-other">
          <div class="sth-panel-header">
            <h3>Tỷ lệ chi phí khác (Đã thanh toán)</h3>
            <span class="rpt-es-head-sum other">${this.formatMoney(summary.otherTotal)}</span>
          </div>
          <div class="sth-panel-body" id="rpt-es-other-pie"></div>
        </section>
      </div>

      <!-- 2 DANH SÁCH: CÁC SÂN ĐÃ THANH TOÁN & CÁC CHI PHÍ KHÁC ĐÃ THANH TOÁN -->
      <div class="rpt-es-grid-2 lists">
        <section class="sth-panel rpt-es-panel-court">
          <div class="sth-panel-header">
            <h3>Danh sách sân đã thanh toán (${courts.length} sân)</h3>
          </div>
          <div class="rpt-table-toolbar">
            <div class="search-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="rpt-es-court-search" class="search-input"
                placeholder="Tìm tên sân, địa chỉ, mã sân..." value="${Utils.escapeHTML(this.expSupplier.courtSearch)}">
            </div>
            <span id="rpt-es-court-hint" style="font-size:12px;color:#64748b;"></span>
          </div>
          <div id="rpt-es-court-list"></div>
        </section>

        <section class="sth-panel rpt-es-panel-other">
          <div class="sth-panel-header">
            <h3>Danh sách chi phí khác đã thanh toán (${others.length} loại)</h3>
          </div>
          <div class="rpt-table-toolbar">
            <div class="search-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="rpt-es-other-search" class="search-input"
                placeholder="Tìm tên loại phí, mã phí..." value="${Utils.escapeHTML(this.expSupplier.otherSearch)}">
            </div>
            <span id="rpt-es-other-hint" style="font-size:12px;color:#64748b;"></span>
          </div>
          <div id="rpt-es-other-list"></div>
        </section>
      </div>
    `;

    // Vẽ 2 biểu đồ tròn
    this.renderSupplierDonutChart({
      hostId: 'rpt-es-court-pie',
      items: courts,
      colors: this.ES_COURT_COLORS,
      centerColor: '#1d4ed8',
      emptyMsg: `Chưa có chi phí thuê sân đã thanh toán trong ${periodLabel}.`,
      tooltipKind: 'court'
    });

    this.renderSupplierDonutChart({
      hostId: 'rpt-es-other-pie',
      items: others,
      colors: this.ES_OTHER_COLORS,
      centerColor: '#6d28d9',
      emptyMsg: `Chưa có chi phí khác đã thanh toán trong ${periodLabel}.`,
      tooltipKind: 'other'
    });

    // Render 2 bảng danh sách
    this.renderSupplierCourtsList(courts, periodLabel);
    this.renderSupplierOthersList(others, periodLabel);

    document.getElementById('rpt-es-court-search').addEventListener('input', (e) => {
      this.expSupplier.courtSearch = e.target.value.trim();
      this.renderSupplierCourtsList(courts, periodLabel);
    });

    document.getElementById('rpt-es-other-search').addEventListener('input', (e) => {
      this.expSupplier.otherSearch = e.target.value.trim();
      this.renderSupplierOthersList(others, periodLabel);
    });
  },

  /* =========================================================
     BIỂU ĐỒ TRÒN DÙNG CHUNG CHO THUÊ SÂN & CHI PHÍ KHÁC
  ========================================================= */
  renderSupplierDonutChart({ hostId, items, colors, centerColor, emptyMsg, tooltipKind }) {
    const host = document.getElementById(hostId);
    if (!host) return;

    const slices = (items || []).filter(x => (Number(x.amount) || 0) > 0);
    const total = slices.reduce((s, x) => s + (Number(x.amount) || 0), 0);

    if (!slices.length || total <= 0) {
      host.innerHTML = `<div style="text-align:center;padding:52px 16px;color:#64748b;font-size:13px;">${Utils.escapeHTML(emptyMsg)}</div>`;
      return;
    }

    const r = 70;
    const cx = 94, cy = 94;
    const circumference = 2 * Math.PI * r;
    let offset = 0;

    const circlesHtml = slices.map((s, idx) => {
      const pct = s.amount / total;
      const dashLen = pct * circumference;
      const color = colors[idx % colors.length];
      const seg = `
        <circle class="rpt-es-pie-seg" data-idx="${idx}" cx="${cx}" cy="${cy}" r="${r}" fill="transparent"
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
      const color = colors[idx % colors.length];
      const pctStr = ((s.amount / total) * 100).toFixed(1) + '%';
      return `
        <div class="rpt-es-legend-item" data-idx="${idx}">
          <div class="rpt-es-legend-left">
            <span class="rpt-es-legend-dot" style="background:${color};"></span>
            <span class="rpt-es-legend-name" title="${Utils.escapeHTML(s.label)}">${Utils.escapeHTML(s.label)}</span>
          </div>
          <div class="rpt-es-legend-val">
            <strong>${this.formatMoney(s.amount)}</strong>
            <small>(${pctStr})</small>
          </div>
        </div>
      `;
    }).join('');

    host.innerHTML = `
      <div class="rpt-es-pie-layout">
        <div class="rpt-es-pie-svg-wrap">
          <svg class="rpt-es-pie-svg" width="188" height="188" viewBox="0 0 188 188" role="img" aria-label="Biểu đồ tròn chi phí">
            <circle cx="${cx}" cy="${cy}" r="${r}" fill="transparent" stroke="#f1f5f9" stroke-width="26" />
            ${circlesHtml}
            <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#64748b">Tổng đã chi</text>
            <text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="12.5" font-weight="800" fill="${centerColor}">${this.formatShortMoney(total)}</text>
          </svg>
        </div>
        <div class="rpt-es-legend">${legendHtml}</div>
      </div>
    `;

    const svgEl = host.querySelector('.rpt-es-pie-svg');
    const tip = this.getTooltipEl();

    const activateSlice = (idx, e) => {
      const s = slices[idx];
      if (!s) return;
      const color = colors[idx % colors.length];
      const pctStr = ((s.amount / total) * 100).toFixed(1) + '%';

      svgEl.classList.add('has-hover');
      svgEl.querySelectorAll('.rpt-es-pie-seg').forEach(el => {
        el.classList.toggle('is-hovered', Number(el.dataset.idx) === idx);
      });
      host.querySelectorAll('.rpt-es-legend-item').forEach(el => {
        el.classList.toggle('is-hovered', Number(el.dataset.idx) === idx);
      });

      if (tooltipKind === 'court') {
        tip.innerHTML = `
          <div class="rpt-tt-title" style="color:#93c5fd;display:flex;align-items:center;gap:7px;">
            <span style="width:10px;height:10px;border-radius:3px;background:${color};flex-shrink:0;"></span>
            <span>${Utils.escapeHTML(s.TenSan || s.label)}</span>
          </div>
          ${s.DiaChi ? `<div class="rpt-tt-row"><span>Địa chỉ:</span><strong style="text-align:right;">${Utils.escapeHTML(s.DiaChi)}</strong></div>` : ''}
          <div class="rpt-tt-row"><span>Mã sân:</span><strong>${Utils.escapeHTML(s.MaSan)}</strong></div>
          <div class="rpt-tt-divider"></div>
          <div class="rpt-tt-row"><span>Đã thanh toán:</span><strong style="color:#93c5fd;">${this.formatMoney(s.amount)}</strong></div>
          <div class="rpt-tt-row"><span>Tỷ lệ tiền sân:</span><strong>${pctStr}</strong></div>
          <div class="rpt-tt-row"><span>Số lần thanh toán:</span><strong>${s.count} khoản</strong></div>
        `;
      } else {
        tip.innerHTML = `
          <div class="rpt-tt-title" style="color:#d8b4fe;display:flex;align-items:center;gap:7px;">
            <span style="width:10px;height:10px;border-radius:3px;background:${color};flex-shrink:0;"></span>
            <span>${Utils.escapeHTML(s.label)}</span>
          </div>
          <div class="rpt-tt-row"><span>Phân loại:</span><strong>${Utils.escapeHTML(s.categoryLabel)}</strong></div>
          ${s.MaLoaiPhiNCC ? `<div class="rpt-tt-row"><span>Mã loại phí:</span><strong>${Utils.escapeHTML(s.MaLoaiPhiNCC)}</strong></div>` : ''}
          <div class="rpt-tt-divider"></div>
          <div class="rpt-tt-row"><span>Đã thanh toán:</span><strong style="color:#d8b4fe;">${this.formatMoney(s.amount)}</strong></div>
          <div class="rpt-tt-row"><span>Tỷ lệ chi phí khác:</span><strong>${pctStr}</strong></div>
          <div class="rpt-tt-row"><span>Số lần thanh toán:</span><strong>${s.count} khoản</strong></div>
        `;
      }

      tip.classList.add('show');
      this.positionTooltip(tip, e);
    };

    const clearSlice = () => {
      svgEl.classList.remove('has-hover');
      svgEl.querySelectorAll('.rpt-es-pie-seg.is-hovered').forEach(el => el.classList.remove('is-hovered'));
      host.querySelectorAll('.rpt-es-legend-item.is-hovered').forEach(el => el.classList.remove('is-hovered'));
      tip.classList.remove('show');
    };

    svgEl.querySelectorAll('.rpt-es-pie-seg').forEach(seg => {
      const idx = Number(seg.dataset.idx);
      seg.addEventListener('mouseenter', (e) => activateSlice(idx, e));
      seg.addEventListener('mousemove', (e) => this.positionTooltip(tip, e));
      seg.addEventListener('mouseleave', clearSlice);
    });

    host.querySelectorAll('.rpt-es-legend-item').forEach(itemEl => {
      const idx = Number(itemEl.dataset.idx);
      itemEl.addEventListener('mouseenter', (e) => activateSlice(idx, e));
      itemEl.addEventListener('mousemove', (e) => this.positionTooltip(tip, e));
      itemEl.addEventListener('mouseleave', clearSlice);
    });
  },

  /* =========================================================
     DANH SÁCH CÁC SÂN ĐÃ THANH TOÁN
  ========================================================= */
  renderSupplierCourtsList(courts, periodLabel) {
    const host = document.getElementById('rpt-es-court-list');
    const hintEl = document.getElementById('rpt-es-court-hint');
    if (!host) return;

    const norm = (str) => (typeof Students !== 'undefined' && typeof Students.normalizeVN === 'function')
      ? Students.normalizeVN(str)
      : String(str || '').toLowerCase();

    const q = norm(this.expSupplier.courtSearch);
    const filtered = q
      ? courts.filter(c => norm(`${c.TenSan} ${c.DiaChi} ${c.MaSan}`).includes(q))
      : courts;

    if (hintEl) {
      hintEl.innerHTML = `Hiển thị <strong>${filtered.length}</strong> / ${courts.length} sân`;
    }

    if (!filtered.length) {
      const msg = courts.length
        ? 'Không tìm thấy sân phù hợp với từ khoá.'
        : `Chưa có khoản thanh toán tiền sân nào trong ${periodLabel}.`;
      host.innerHTML = `<div style="text-align:center;padding:34px 16px;color:#64748b;font-size:13px;">${Utils.escapeHTML(msg)}</div>`;
      return;
    }

    const totalAll = courts.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    let sumCount = 0;
    let sumAmt = 0;

    const rowsHtml = filtered.map((c, idx) => {
      sumCount += c.count;
      sumAmt += c.amount;
      const pct = totalAll > 0 ? (c.amount / totalAll) * 100 : 0;

      return `
        <tr>
          <td style="text-align:center;color:#64748b;">${idx + 1}</td>
          <td>
            <div style="font-weight:700;color:var(--text);">${Utils.escapeHTML(c.TenSan)}</div>
            ${c.DiaChi ? `<div style="font-size:12px;color:#64748b;margin-top:2px;">${Utils.escapeHTML(c.DiaChi)}</div>` : ''}
            <div style="margin-top:3px;"><span class="code-badge" style="font-size:10.5px;padding:1px 6px;">${Utils.escapeHTML(c.MaSan)}</span></div>
          </td>
          <td style="text-align:center;font-weight:700;">${c.count}</td>
          <td class="rpt-es-pct-cell">
            <div class="rpt-es-pct-text">${pct.toFixed(1)}%</div>
            <div class="rpt-es-pct-bar"><div class="rpt-es-pct-fill court" style="width:${Math.min(100, pct).toFixed(1)}%;"></div></div>
          </td>
          <td style="text-align:right;" class="rpt-es-amount-court">${this.formatMoney(c.amount)}</td>
        </tr>
      `;
    }).join('');

    host.innerHTML = `
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:42px;text-align:center;">STT</th>
              <th>Sân tập (Tên sân - Địa chỉ)</th>
              <th style="text-align:center;width:78px;">Số khoản</th>
              <th style="width:96px;">Tỷ lệ</th>
              <th style="text-align:right;">Đã thanh toán</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot>
            <tr class="rpt-tfoot-row">
              <td colspan="2" style="text-align:right;">Tổng cộng (${filtered.length} sân):</td>
              <td style="text-align:center;">${sumCount}</td>
              <td>${totalAll > 0 ? ((sumAmt / totalAll) * 100).toFixed(1) + '%' : '0.0%'}</td>
              <td style="text-align:right;color:#1d4ed8;white-space:nowrap;">${this.formatMoney(sumAmt)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;
  },

  /* =========================================================
     DANH SÁCH CÁC CHI PHÍ KHÁC ĐÃ THANH TOÁN
  ========================================================= */
  renderSupplierOthersList(others, periodLabel) {
    const host = document.getElementById('rpt-es-other-list');
    const hintEl = document.getElementById('rpt-es-other-hint');
    if (!host) return;

    const norm = (str) => (typeof Students !== 'undefined' && typeof Students.normalizeVN === 'function')
      ? Students.normalizeVN(str)
      : String(str || '').toLowerCase();

    const q = norm(this.expSupplier.otherSearch);
    const filtered = q
      ? others.filter(o => norm(`${o.label} ${o.MaLoaiPhiNCC} ${o.categoryLabel}`).includes(q))
      : others;

    if (hintEl) {
      hintEl.innerHTML = `Hiển thị <strong>${filtered.length}</strong> / ${others.length} loại`;
    }

    if (!filtered.length) {
      const msg = others.length
        ? 'Không tìm thấy khoản chi phí khác phù hợp với từ khoá.'
        : `Chưa có khoản chi phí khác đã thanh toán nào trong ${periodLabel}.`;
      host.innerHTML = `<div style="text-align:center;padding:34px 16px;color:#64748b;font-size:13px;">${Utils.escapeHTML(msg)}</div>`;
      return;
    }

    const totalAll = others.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    let sumCount = 0;
    let sumAmt = 0;

    const rowsHtml = filtered.map((o, idx) => {
      sumCount += o.count;
      sumAmt += o.amount;
      const pct = totalAll > 0 ? (o.amount / totalAll) * 100 : 0;

      return `
        <tr>
          <td style="text-align:center;color:#64748b;">${idx + 1}</td>
          <td>
            <span class="rpt-ep-badge ${o.categoryType}">${Utils.escapeHTML(o.categoryLabel)}</span>
            <div style="font-weight:700;color:var(--text);">${Utils.escapeHTML(o.label)}</div>
            ${o.MaLoaiPhiNCC ? `<div style="margin-top:3px;"><span class="code-badge" style="font-size:10.5px;padding:1px 6px;">${Utils.escapeHTML(o.MaLoaiPhiNCC)}</span></div>` : ''}
          </td>
          <td style="text-align:center;font-weight:700;">${o.count}</td>
          <td class="rpt-es-pct-cell">
            <div class="rpt-es-pct-text">${pct.toFixed(1)}%</div>
            <div class="rpt-es-pct-bar"><div class="rpt-es-pct-fill other" style="width:${Math.min(100, pct).toFixed(1)}%;"></div></div>
          </td>
          <td style="text-align:right;" class="rpt-es-amount-other">${this.formatMoney(o.amount)}</td>
        </tr>
      `;
    }).join('');

    host.innerHTML = `
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:42px;text-align:center;">STT</th>
              <th>Loại chi phí khác</th>
              <th style="text-align:center;width:78px;">Số khoản</th>
              <th style="width:96px;">Tỷ lệ</th>
              <th style="text-align:right;">Đã thanh toán</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot>
            <tr class="rpt-tfoot-row">
              <td colspan="2" style="text-align:right;">Tổng cộng (${filtered.length} loại):</td>
              <td style="text-align:center;">${sumCount}</td>
              <td>${totalAll > 0 ? ((sumAmt / totalAll) * 100).toFixed(1) + '%' : '0.0%'}</td>
              <td style="text-align:right;color:#6d28d9;white-space:nowrap;">${this.formatMoney(sumAmt)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;
  }
});