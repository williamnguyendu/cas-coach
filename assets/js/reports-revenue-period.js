/**
 * reports-revenue-period.js - Báo cáo "Doanh thu theo tháng / năm"
 * - Mặc định mở chế độ Tháng hiện tại
 * - 3 Box KPI: Tổng doanh thu (Hoá đơn chính thức), Tổng booking Đã hoàn thành, Tổng giờ huấn luyện
 * - Biểu đồ đường (SVG) theo ngày (chế độ Tháng) hoặc theo tháng (chế độ Năm), có floating tooltip & bấm vào tháng để xem chi tiết ngày
 * - Danh sách booking Đã hoàn thành (chế độ Năm tự chia nhóm theo tháng)
 */
Object.assign(Reports, {
  revPeriod: {
    mode: 'month', // 'month' | 'year'
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1, // 1..12
    data: null
  },

  renderRevenueByPeriod(host) {
    const now = new Date();
    this.revPeriod.mode = 'month';
    this.revPeriod.year = now.getFullYear();
    this.revPeriod.month = now.getMonth() + 1;
    this.revPeriod.data = null;

    const curYear = now.getFullYear();
    const yearOpts = [];
    for (let y = curYear + 1; y >= curYear - 5; y--) {
      yearOpts.push(`<option value="${y}" ${y === this.revPeriod.year ? 'selected' : ''}>Năm ${y}</option>`);
    }
    const monthOpts = [];
    for (let m = 1; m <= 12; m++) {
      monthOpts.push(`<option value="${m}" ${m === this.revPeriod.month ? 'selected' : ''}>Tháng ${String(m).padStart(2, '0')}</option>`);
    }

    host.innerHTML = `
      <!-- THANH CHỌN CHẾ ĐỘ BÁO CÁO & THỜI GIAN -->
      <div class="rpt-filter-bar">
        <div class="rpt-filter-left">
          <div class="rev-subtabs" id="rpt-rp-mode-switch">
            <button type="button" class="rev-subtab-btn active" data-mode="month">Theo tháng</button>
            <button type="button" class="rev-subtab-btn" data-mode="year">Theo năm</button>
          </div>

          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <button type="button" id="rpt-rp-prev" class="icon-btn" style="width:34px;height:34px;" title="Kỳ trước">←</button>
            <select id="rpt-rp-month-sel" class="rpt-period-select">${monthOpts.join('')}</select>
            <select id="rpt-rp-year-sel" class="rpt-period-select">${yearOpts.join('')}</select>
            <button type="button" id="rpt-rp-next" class="icon-btn" style="width:34px;height:34px;" title="Kỳ sau">→</button>
          </div>
        </div>

        <div class="rpt-filter-right">
          <button type="button" id="rpt-rp-today" class="btn btn-outline btn-sm">Kỳ hiện tại</button>
          <button type="button" id="rpt-rp-reload" class="btn btn-outline btn-sm">Làm mới</button>
        </div>
      </div>

      <!-- KHU VỰC NỘI DUNG BÁO CÁO -->
      <div id="rpt-rp-content">
        <div class="panel-card">${Students.renderInlineLoaderHtml('Đang tổng hợp báo cáo doanh thu...')}</div>
      </div>
    `;

    this.bindRevPeriodEvents();
    this.fetchRevenueByPeriod();
  },

  syncRevPeriodControls() {
    const mSel = document.getElementById('rpt-rp-month-sel');
    const ySel = document.getElementById('rpt-rp-year-sel');
    const todayBtn = document.getElementById('rpt-rp-today');

    document.querySelectorAll('#rpt-rp-mode-switch .rev-subtab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === this.revPeriod.mode);
    });

    if (mSel) {
      mSel.classList.toggle('hidden', this.revPeriod.mode !== 'month');
      mSel.value = String(this.revPeriod.month);
    }
    if (ySel) {
      // Đảm bảo năm chọn luôn có trong dropdown
      if (!Array.from(ySel.options).some(o => Number(o.value) === this.revPeriod.year)) {
        const opt = document.createElement('option');
        opt.value = String(this.revPeriod.year);
        opt.textContent = `Năm ${this.revPeriod.year}`;
        ySel.appendChild(opt);
      }
      ySel.value = String(this.revPeriod.year);
    }
    if (todayBtn) {
      todayBtn.textContent = this.revPeriod.mode === 'month' ? 'Tháng hiện tại' : 'Năm hiện tại';
    }
  },

  bindRevPeriodEvents() {
    document.querySelectorAll('#rpt-rp-mode-switch .rev-subtab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (this.revPeriod.mode === btn.dataset.mode) return;
        this.revPeriod.mode = btn.dataset.mode;
        this.syncRevPeriodControls();
        this.fetchRevenueByPeriod();
      });
    });

    document.getElementById('rpt-rp-month-sel').addEventListener('change', (e) => {
      this.revPeriod.month = parseInt(e.target.value, 10) || 1;
      this.fetchRevenueByPeriod();
    });

    document.getElementById('rpt-rp-year-sel').addEventListener('change', (e) => {
      this.revPeriod.year = parseInt(e.target.value, 10) || new Date().getFullYear();
      this.fetchRevenueByPeriod();
    });

    document.getElementById('rpt-rp-prev').addEventListener('click', () => {
      if (this.revPeriod.mode === 'month') {
        this.revPeriod.month--;
        if (this.revPeriod.month < 1) {
          this.revPeriod.month = 12;
          this.revPeriod.year--;
        }
      } else {
        this.revPeriod.year--;
      }
      this.syncRevPeriodControls();
      this.fetchRevenueByPeriod();
    });

    document.getElementById('rpt-rp-next').addEventListener('click', () => {
      if (this.revPeriod.mode === 'month') {
        this.revPeriod.month++;
        if (this.revPeriod.month > 12) {
          this.revPeriod.month = 1;
          this.revPeriod.year++;
        }
      } else {
        this.revPeriod.year++;
      }
      this.syncRevPeriodControls();
      this.fetchRevenueByPeriod();
    });

    document.getElementById('rpt-rp-today').addEventListener('click', () => {
      const now = new Date();
      this.revPeriod.year = now.getFullYear();
      this.revPeriod.month = now.getMonth() + 1;
      this.syncRevPeriodControls();
      this.fetchRevenueByPeriod();
    });

    document.getElementById('rpt-rp-reload').addEventListener('click', () => {
      this.fetchRevenueByPeriod();
    });

    this.syncRevPeriodControls();
  },

  async fetchRevenueByPeriod() {
    this.hideTooltip();
    const contentEl = document.getElementById('rpt-rp-content');
    if (!contentEl) return;

    contentEl.innerHTML = `<div class="panel-card">${Students.renderInlineLoaderHtml('Đang tổng hợp dữ liệu doanh thu...')}</div>`;

    try {
      const res = await API.post('getReportRevenueByPeriod', {
        mode: this.revPeriod.mode,
        year: this.revPeriod.year,
        month: this.revPeriod.month
      });

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải báo cáo doanh thu.', 'error');
        contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải báo cáo.')}</div>`;
        return;
      }

      this.revPeriod.data = res.data;
      this.renderRevenueByPeriodBody(contentEl, res.data);
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
      contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">Lỗi kết nối máy chủ.</div>`;
    }
  },

  renderRevenueByPeriodBody(contentEl, data) {
    const { mode, year, month, summary, series, bookings } = data;
    const periodLabel = mode === 'month'
      ? `Tháng ${String(month).padStart(2, '0')}/${year}`
      : `Năm ${year}`;

    contentEl.innerHTML = `
      <!-- 3 BOX TỔNG HỢP KPI -->
      <section class="rpt-kpi-grid">
        <div class="rpt-kpi-card revenue">
          <div>
            <div class="rpt-kpi-label">Tổng doanh thu (${Utils.escapeHTML(periodLabel)})</div>
            <div class="rpt-kpi-value">${this.formatMoney(summary.totalRevenue)}</div>
            <div class="rpt-kpi-sub">Tính từ các <strong>Hoá đơn chính thức</strong></div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          </div>
        </div>

        <div class="rpt-kpi-card bookings">
          <div>
            <div class="rpt-kpi-label">Tổng booking đã hoàn thành</div>
            <div class="rpt-kpi-value">${Number(summary.completedBookingsCount || 0).toLocaleString('vi-VN')}</div>
            <div class="rpt-kpi-sub">Buổi tập hoàn thành trong ${Utils.escapeHTML(periodLabel)}</div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/></svg>
          </div>
        </div>

        <div class="rpt-kpi-card hours">
          <div>
            <div class="rpt-kpi-label">Tổng giờ huấn luyện</div>
            <div class="rpt-kpi-value">${this.formatHours(summary.totalHours)}</div>
            <div class="rpt-kpi-sub">Thời lượng các booking đã hoàn thành</div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </div>
        </div>
      </section>

      <!-- BIỂU ĐỒ ĐƯỜNG DOANH THU -->
      <section class="sth-panel rpt-chart-card">
        <div class="sth-panel-header">
          <h3>Biểu đồ doanh thu ${mode === 'month' ? 'theo ngày — ' + periodLabel : 'theo tháng — ' + periodLabel}</h3>
          ${mode === 'year' ? `<span style="font-size:12px;color:#64748b;">Mẹo: Bấm vào 1 điểm tháng để xem chi tiết theo ngày</span>` : ''}
        </div>
        <div class="sth-panel-body" id="rpt-rp-chart-host"></div>
      </section>

      <!-- DANH SÁCH BOOKING ĐÃ HOÀN THÀNH -->
      <section class="sth-panel">
        <div class="sth-panel-header">
          <h3>Danh sách booking đã hoàn thành — ${Utils.escapeHTML(periodLabel)} (${bookings.length} buổi)</h3>
        </div>
        <div class="sth-panel-body" id="rpt-rp-bookings-host" style="padding:16px;"></div>
      </section>
    `;

    this.renderRevPeriodLineChart(series, mode, year, month);
    this.renderRevPeriodBookings(bookings, mode, year, month, summary);
  },

  /* =========================================================
     BIỂU ĐỒ ĐƯỜNG DOANH THU (THEO NGÀY HOẶC THEO THÁNG)
  ========================================================= */
  renderRevPeriodLineChart(series, mode, year, month) {
    const host = document.getElementById('rpt-rp-chart-host');
    if (!host || !Array.isArray(series) || !series.length) return;

    const maxVal = Math.max(0, ...series.map(s => Number(s.revenue) || 0));
    const yMax = this.niceMax(maxVal);

    const W = 940, H = 265;
    const padL = 64, padR = 24, padT = 28, padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const stepX = series.length > 1 ? plotW / (series.length - 1) : 0;

    const pts = series.map((item, i) => ({
      x: padL + i * stepX,
      y: padT + plotH - ((Number(item.revenue) || 0) / yMax) * plotH,
      ...item
    }));

    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map(ratio => {
      const y = padT + plotH * (1 - ratio);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="3 3" />
        <text x="${padL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#64748b">${this.formatShortMoney(yMax * ratio)}</text>
      `;
    }).join('');

    const nonZeroCount = pts.filter(p => p.revenue > 0).length;
    const showPointLabels = mode === 'year' || nonZeroCount <= 12;

    const pointsHtml = pts.map((p, i) => `
      <g>
        ${showPointLabels && p.revenue > 0 ? `<text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#15803d">${this.formatShortMoney(p.revenue)}</text>` : ''}
        <circle class="rpt-point-dot" data-idx="${i}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.revenue > 0 ? 4.3 : 2.8}" fill="#ffffff" stroke="${p.revenue > 0 ? '#16a34a' : '#94a3b8'}" stroke-width="2.2" />
        <text x="${p.x.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="${mode === 'month' ? '10.5' : '11.5'}" font-weight="600" fill="#475569">${Utils.escapeHTML(p.label)}</text>
        <circle class="rpt-hit-dot" data-idx="${i}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${mode === 'month' ? 12 : 18}" fill="transparent" />
      </g>
    `).join('');

    host.innerHTML = `
      <div class="rpt-chart-wrap">
        <svg class="rpt-chart-svg" id="rpt-rp-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ đường doanh thu">
          <defs>
            <linearGradient id="rptRevAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#22c55e" stop-opacity="0.28"/>
              <stop offset="100%" stop-color="#22c55e" stop-opacity="0.02"/>
            </linearGradient>
          </defs>
          ${gridLines}
          <line id="rpt-rp-crosshair" class="rpt-crosshair" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" style="display:none;" />
          <path d="${areaPath}" fill="url(#rptRevAreaGrad)" />
          <path d="${linePath}" fill="none" stroke="#16a34a" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
          ${pointsHtml}
        </svg>
      </div>
    `;

    const svgEl = document.getElementById('rpt-rp-svg');
    const crosshair = document.getElementById('rpt-rp-crosshair');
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
          <div class="rpt-tt-title">${Utils.escapeHTML(p.fullLabel)}</div>
          <div class="rpt-tt-row"><span>Doanh thu chính thức:</span><strong>${this.formatMoney(p.revenue)}</strong></div>
          <div class="rpt-tt-row"><span>Booking hoàn thành:</span><strong>${p.bookingCount} buổi</strong></div>
          <div class="rpt-tt-row"><span>Tổng giờ tập:</span><strong>${this.formatHours(p.hours)}</strong></div>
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
          this.revPeriod.mode = 'month';
          this.revPeriod.month = p.index;
          this.revPeriod.year = year;
          this.syncRevPeriodControls();
          this.fetchRevenueByPeriod();
        });
      }
    });
  },

  /* =========================================================
     DANH SÁCH BOOKING ĐÃ HOÀN THÀNH (THÁNG HOẶC NHÓM THEO THÁNG)
  ========================================================= */
  buildBookingTableHtml(list) {
    const rowsHtml = list.map((b, idx) => {
      let invBadge = `<span class="rev-pill cancelled">Chưa có hoá đơn</span>`;
      let moneyHtml = `<span style="color:#94a3b8;">0 ₫</span>`;

      if (b.TrangThaiHoaDon === 'Hoá đơn chính thức') {
        invBadge = `<span class="rev-pill official">Chính thức</span>`;
        moneyHtml = `<strong style="color:#15803d;">${this.formatMoney(b.SoTienChinhThuc)}</strong>`;
      } else if (b.TrangThaiHoaDon === 'Chờ kiểm tra') {
        invBadge = `<span class="rev-pill pending">Chờ kiểm tra</span>`;
        moneyHtml = `<span style="color:#b45309;font-weight:600;" title="Hoá đơn chờ kiểm tra, chưa tính vào tổng doanh thu">${this.formatMoney(b.SoTienChoKiemTra)}</span>`;
      }

      const invCodeHtml = b.MaHoaDon
        ? `<span class="code-badge rpt-inv-link" data-inv-id="${Utils.escapeHTML(b.MaHoaDon)}" title="Bấm để xem chi tiết hoá đơn">${Utils.escapeHTML(b.MaHoaDon)}</span>`
        : '<span style="color:#94a3b8;">—</span>';

      return `
        <tr>
          <td style="text-align:center;color:#64748b;">${idx + 1}</td>
          <td style="white-space:nowrap;">
            <strong>${Utils.escapeHTML(b.NgayBooking)}</strong>
            <div style="font-size:12px;color:#64748b;">${Utils.escapeHTML(b.TuGio)} – ${Utils.escapeHTML(b.DenGio)}</div>
          </td>
          <td>
            <div style="font-weight:700;color:var(--text);">${Utils.escapeHTML(b.TenHocVien)}</div>
            ${b.SoDienThoai ? `<div style="font-size:12px;color:#64748b;">${Utils.escapeHTML(b.SoDienThoai)}</div>` : ''}
          </td>
          <td>${Utils.escapeHTML(b.TenSan)}</td>
          <td style="text-align:center;font-weight:600;">${this.formatHours(b.ThoiLuong)}</td>
          <td>${invCodeHtml}</td>
          <td>${invBadge}</td>
          <td style="text-align:right;white-space:nowrap;">${moneyHtml}</td>
        </tr>
      `;
    }).join('');

    return `
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:46px;text-align:center;">STT</th>
              <th>Ngày &amp; Giờ tập</th>
              <th>Học viên</th>
              <th>Sân tập</th>
              <th style="text-align:center;">Thời lượng</th>
              <th>Mã hoá đơn</th>
              <th>Trạng thái HĐ</th>
              <th style="text-align:right;">Số tiền</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  },

  renderRevPeriodBookings(bookings, mode, year, month, summary) {
    const host = document.getElementById('rpt-rp-bookings-host');
    if (!host) return;

    if (!bookings.length) {
      const label = mode === 'month' ? `tháng ${String(month).padStart(2, '0')}/${year}` : `năm ${year}`;
      host.innerHTML = `<div style="text-align:center;padding:38px 16px;color:#64748b;">Không có buổi huấn luyện đã hoàn thành nào trong ${label}.</div>`;
      return;
    }

    if (mode === 'month') {
      const officialSum = bookings.reduce((s, b) => s + (Number(b.SoTienChinhThuc) || 0), 0);
      host.innerHTML = `
        <div style="border:1px solid #dbeafe;border-radius:12px;overflow:hidden;">
          ${this.buildBookingTableHtml(bookings)}
          <div class="rpt-total-footer">
            <span>Số booking: <strong>${bookings.length}</strong></span>
            <span>Tổng giờ: <strong>${this.formatHours(summary.totalHours)}</strong></span>
            <span>Doanh thu chính thức: <span class="grand">${this.formatMoney(officialSum)}</span></span>
          </div>
        </div>
      `;
    } else {
      // Chế độ Năm: Chia nhóm theo từng tháng
      const groupsMap = {};
      bookings.forEach(b => {
        const m = b.Month || 0;
        if (!groupsMap[m]) groupsMap[m] = { month: m, items: [], hours: 0, officialRevenue: 0 };
        groupsMap[m].items.push(b);
        groupsMap[m].hours += Number(b.ThoiLuong) || 0;
        groupsMap[m].officialRevenue += Number(b.SoTienChinhThuc) || 0;
      });

      const groups = Object.values(groupsMap).sort((a, b) => a.month - b.month);

      host.innerHTML = groups.map(g => `
        <div class="rpt-month-group">
          <button type="button" class="rpt-month-head">
            <span class="rpt-month-title">
              <svg class="rpt-month-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
              Tháng ${String(g.month).padStart(2, '0')} / ${year}
            </span>
            <div class="rpt-month-stats">
              <span>Booking: <strong>${g.items.length}</strong></span>
              <span>Thời lượng: <strong>${this.formatHours(g.hours)}</strong></span>
              <span class="rev-sum">${this.formatMoney(g.officialRevenue)}</span>
            </div>
          </button>
          <div class="rpt-month-body">
            ${this.buildBookingTableHtml(g.items)}
          </div>
        </div>
      `).join('');

      host.querySelectorAll('.rpt-month-head').forEach(btn => {
        btn.addEventListener('click', () => {
          btn.closest('.rpt-month-group').classList.toggle('collapsed');
        });
      });
    }

    // Cho phép bấm trực tiếp vào Mã hoá đơn để mở popup chi tiết hoá đơn
    host.querySelectorAll('.rpt-inv-link').forEach(el => {
      el.addEventListener('click', () => {
        if (typeof Revenue !== 'undefined' && typeof Revenue.openInvoiceModal === 'function') {
          Revenue.openInvoiceModal(el.dataset.invId);
        }
      });
    });
  }
});