/**
 * reports-revenue-student.js - Báo cáo "Doanh thu theo học viên"
 * - Chế độ Theo tháng / Theo năm (mặc định Tháng hiện tại)
 * - 3 Box KPI: Tổng học viên phát sinh doanh thu (HĐ chính thức), Tổng booking Đã hoàn thành, Tổng giờ huấn luyện
 * - Biểu đồ cột ngang đối xứng (Butterfly chart): Phí huấn luyện (trái) vs Phí khác (phải), tổng 2 khoản cao nhất đứng trên
 * - Bảng danh sách học viên: Tổng số booking, Tổng thời lượng, Doanh thu Phí huấn luyện, Doanh thu Phí khác (+ Tổng, Giảm giá, Thực thu)
 */
Object.assign(Reports, {
  revStudent: {
    mode: 'month', // 'month' | 'year'
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1, // 1..12
    search: '',
    data: null
  },

  renderRevenueByStudent(host) {
    const now = new Date();
    this.revStudent.mode = 'month';
    this.revStudent.year = now.getFullYear();
    this.revStudent.month = now.getMonth() + 1;
    this.revStudent.search = '';
    this.revStudent.data = null;

    const curYear = now.getFullYear();
    const yearOpts = [];
    for (let y = curYear + 1; y >= curYear - 5; y--) {
      yearOpts.push(`<option value="${y}" ${y === this.revStudent.year ? 'selected' : ''}>Năm ${y}</option>`);
    }
    const monthOpts = [];
    for (let m = 1; m <= 12; m++) {
      monthOpts.push(`<option value="${m}" ${m === this.revStudent.month ? 'selected' : ''}>Tháng ${String(m).padStart(2, '0')}</option>`);
    }

    host.innerHTML = `
      <!-- THANH CHỌN CHẾ ĐỘ BÁO CÁO & THỜI GIAN -->
      <div class="rpt-filter-bar">
        <div class="rpt-filter-left">
          <div class="rev-subtabs" id="rpt-rs-mode-switch">
            <button type="button" class="rev-subtab-btn active" data-mode="month">Theo tháng</button>
            <button type="button" class="rev-subtab-btn" data-mode="year">Theo năm</button>
          </div>

          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <button type="button" id="rpt-rs-prev" class="icon-btn" style="width:34px;height:34px;" title="Kỳ trước">←</button>
            <select id="rpt-rs-month-sel" class="rpt-period-select">${monthOpts.join('')}</select>
            <select id="rpt-rs-year-sel" class="rpt-period-select">${yearOpts.join('')}</select>
            <button type="button" id="rpt-rs-next" class="icon-btn" style="width:34px;height:34px;" title="Kỳ sau">→</button>
          </div>
        </div>

        <div class="rpt-filter-right">
          <button type="button" id="rpt-rs-today" class="btn btn-outline btn-sm">Tháng hiện tại</button>
          <button type="button" id="rpt-rs-reload" class="btn btn-outline btn-sm">Làm mới</button>
        </div>
      </div>

      <!-- KHU VỰC NỘI DUNG BÁO CÁO -->
      <div id="rpt-rs-content">
        <div class="panel-card">${Students.renderInlineLoaderHtml('Đang tổng hợp doanh thu theo học viên...')}</div>
      </div>
    `;

    this.bindRevStudentEvents();
    this.fetchRevenueByStudent();
  },

  syncRevStudentControls() {
    const mSel = document.getElementById('rpt-rs-month-sel');
    const ySel = document.getElementById('rpt-rs-year-sel');
    const todayBtn = document.getElementById('rpt-rs-today');

    document.querySelectorAll('#rpt-rs-mode-switch .rev-subtab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === this.revStudent.mode);
    });

    if (mSel) {
      mSel.classList.toggle('hidden', this.revStudent.mode !== 'month');
      mSel.value = String(this.revStudent.month);
    }
    if (ySel) {
      if (!Array.from(ySel.options).some(o => Number(o.value) === this.revStudent.year)) {
        const opt = document.createElement('option');
        opt.value = String(this.revStudent.year);
        opt.textContent = `Năm ${this.revStudent.year}`;
        ySel.appendChild(opt);
      }
      ySel.value = String(this.revStudent.year);
    }
    if (todayBtn) {
      todayBtn.textContent = this.revStudent.mode === 'month' ? 'Tháng hiện tại' : 'Năm hiện tại';
    }
  },

  bindRevStudentEvents() {
    document.querySelectorAll('#rpt-rs-mode-switch .rev-subtab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (this.revStudent.mode === btn.dataset.mode) return;
        this.revStudent.mode = btn.dataset.mode;
        this.syncRevStudentControls();
        this.fetchRevenueByStudent();
      });
    });

    document.getElementById('rpt-rs-month-sel').addEventListener('change', (e) => {
      this.revStudent.month = parseInt(e.target.value, 10) || 1;
      this.fetchRevenueByStudent();
    });

    document.getElementById('rpt-rs-year-sel').addEventListener('change', (e) => {
      this.revStudent.year = parseInt(e.target.value, 10) || new Date().getFullYear();
      this.fetchRevenueByStudent();
    });

    document.getElementById('rpt-rs-prev').addEventListener('click', () => {
      if (this.revStudent.mode === 'month') {
        this.revStudent.month--;
        if (this.revStudent.month < 1) {
          this.revStudent.month = 12;
          this.revStudent.year--;
        }
      } else {
        this.revStudent.year--;
      }
      this.syncRevStudentControls();
      this.fetchRevenueByStudent();
    });

    document.getElementById('rpt-rs-next').addEventListener('click', () => {
      if (this.revStudent.mode === 'month') {
        this.revStudent.month++;
        if (this.revStudent.month > 12) {
          this.revStudent.month = 1;
          this.revStudent.year++;
        }
      } else {
        this.revStudent.year++;
      }
      this.syncRevStudentControls();
      this.fetchRevenueByStudent();
    });

    document.getElementById('rpt-rs-today').addEventListener('click', () => {
      const now = new Date();
      this.revStudent.year = now.getFullYear();
      this.revStudent.month = now.getMonth() + 1;
      this.syncRevStudentControls();
      this.fetchRevenueByStudent();
    });

    document.getElementById('rpt-rs-reload').addEventListener('click', () => {
      this.fetchRevenueByStudent();
    });

    this.syncRevStudentControls();
  },

  async fetchRevenueByStudent() {
    this.hideTooltip();
    const contentEl = document.getElementById('rpt-rs-content');
    if (!contentEl) return;

    contentEl.innerHTML = `<div class="panel-card">${Students.renderInlineLoaderHtml('Đang tổng hợp doanh thu theo học viên...')}</div>`;

    try {
      const res = await API.post('getReportRevenueByStudent', {
        mode: this.revStudent.mode,
        year: this.revStudent.year,
        month: this.revStudent.month
      });

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải báo cáo doanh thu theo học viên.', 'error');
        contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải báo cáo.')}</div>`;
        return;
      }

      this.revStudent.data = res.data;
      this.renderRevenueByStudentBody(contentEl, res.data);
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
      contentEl.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">Lỗi kết nối máy chủ.</div>`;
    }
  },

  openStudentDetailFromReport(maHocVien) {
    if (!maHocVien) return;
    this.hideTooltip();
    if (typeof Students !== 'undefined' && typeof Students.renderDetailPage === 'function') {
      Layout.setActiveMenu('students');
      Students.renderDetailPage(maHocVien);
    }
  },

  renderRevenueByStudentBody(contentEl, data) {
    const { mode, year, month, summary, students } = data;
    const periodLabel = mode === 'month'
      ? `Tháng ${String(month).padStart(2, '0')}/${year}`
      : `Năm ${year}`;

    contentEl.innerHTML = `
      <!-- 3 BOX TỔNG HỢP KPI -->
      <section class="rpt-kpi-grid">
        <div class="rpt-kpi-card students">
          <div>
            <div class="rpt-kpi-label">Học viên phát sinh doanh thu</div>
            <div class="rpt-kpi-value">${Number(summary.studentsWithRevenueCount || 0).toLocaleString('vi-VN')}</div>
            <div class="rpt-kpi-sub">Có <strong>Hoá đơn chính thức</strong> trong ${Utils.escapeHTML(periodLabel)}</div>
          </div>
          <div class="rpt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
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

      <!-- BIỂU ĐỒ CỘT NGANG ĐỐI XỨNG: PHÍ HUẤN LUYỆN (TRÁI) | PHÍ KHÁC (PHẢI) -->
      <section class="sth-panel rpt-chart-card">
        <div class="sth-panel-header">
          <h3>So sánh doanh thu Phí huấn luyện &amp; Phí khác theo học viên — ${Utils.escapeHTML(periodLabel)}</h3>
          <div class="rpt-bf-legend">
            <span class="rpt-bf-legend-item"><span class="rpt-bf-dot training"></span>Phí huấn luyện (trái)</span>
            <span class="rpt-bf-legend-item"><span class="rpt-bf-dot other"></span>Phí khác (phải)</span>
          </div>
        </div>
        <div class="sth-panel-body" id="rpt-rs-chart-host"></div>
      </section>

      <!-- BẢNG DANH SÁCH HỌC VIÊN CÓ PHÁT SINH DOANH THU -->
      <section class="sth-panel">
        <div class="sth-panel-header">
          <h3>Danh sách học viên có phát sinh doanh thu — ${Utils.escapeHTML(periodLabel)} (${students.length} học viên)</h3>
        </div>
        <div class="rpt-table-toolbar">
          <div class="search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="rpt-rs-search" class="search-input"
              placeholder="Tìm tên học viên, SĐT, mã HV..." value="${Utils.escapeHTML(this.revStudent.search)}">
          </div>
          <span id="rpt-rs-filter-hint" style="font-size:12.5px;color:#64748b;"></span>
        </div>
        <div id="rpt-rs-table-host"></div>
      </section>
    `;

    this.renderStudentButterflyChart(students, summary);
    this.renderStudentRevenueTable(students, periodLabel);

    const searchInp = document.getElementById('rpt-rs-search');
    if (searchInp) {
      searchInp.addEventListener('input', (e) => {
        this.revStudent.search = e.target.value.trim();
        this.renderStudentRevenueTable(students, periodLabel);
      });
    }
  },

  /* =========================================================
     BIỂU ĐỒ CỘT NGANG ĐỐI XỨNG (TỔNG 2 KHOẢN CAO NHẤT ĐỨNG TRÊN)
  ========================================================= */
  renderStudentButterflyChart(students, summary) {
    const host = document.getElementById('rpt-rs-chart-host');
    if (!host) return;

    if (!students.length) {
      host.innerHTML = `<div style="text-align:center;padding:42px 16px;color:#64748b;">Chưa có học viên nào phát sinh hoá đơn chính thức trong kỳ này.</div>`;
      return;
    }

    const rawMax = Math.max(0, ...students.map(s => Math.max(Number(s.trainingFee) || 0, Number(s.otherFee) || 0)));
    const scaleMax = this.niceMax(rawMax);
    const halfMax = scaleMax / 2;

    const rowsHtml = students.map((s, idx) => {
      const tf = Number(s.trainingFee) || 0;
      const of = Number(s.otherFee) || 0;
      const leftPct = tf > 0 ? Math.max(1.5, Math.min(100, (tf / scaleMax) * 100)) : 0;
      const rightPct = of > 0 ? Math.max(1.5, Math.min(100, (of / scaleMax) * 100)) : 0;
      const rank = idx + 1;
      const rankCls = rank <= 3 ? `top-${rank}` : '';

      return `
        <div class="rpt-bf-row" data-idx="${idx}">
          <div class="rpt-bf-side left">
            <span class="rpt-bf-val ${tf <= 0 ? 'zero' : ''}">${tf > 0 ? this.formatShortMoney(tf) : '0'}</span>
            <div class="rpt-bf-track left">
              <div class="rpt-bf-bar training" style="width:${leftPct.toFixed(2)}%;"></div>
            </div>
          </div>

          <div class="rpt-bf-center">
            <span class="rpt-bf-rank ${rankCls}">#${rank}</span>
            <div class="rpt-bf-name-wrap">
              <div class="rpt-bf-name" title="${Utils.escapeHTML(s.TenHocVien)}">${Utils.escapeHTML(s.TenHocVien)}</div>
              <div class="rpt-bf-total">Tổng: ${this.formatMoney(s.grossRevenue)}</div>
            </div>
          </div>

          <div class="rpt-bf-side right">
            <div class="rpt-bf-track right">
              <div class="rpt-bf-bar other" style="width:${rightPct.toFixed(2)}%;"></div>
            </div>
            <span class="rpt-bf-val ${of <= 0 ? 'zero' : ''}">${of > 0 ? this.formatShortMoney(of) : '0'}</span>
          </div>
        </div>
      `;
    }).join('');

    host.innerHTML = `
      <div class="rpt-bf-scroll">
        <div class="rpt-bf-inner">
          <div class="rpt-bf-axis-row">
            <div class="rpt-bf-axis-side">
              <span class="rpt-bf-axis-spacer"></span>
              <div class="rpt-bf-axis-ticks">
                <span>${this.formatShortMoney(scaleMax)}</span>
                <span>${this.formatShortMoney(halfMax)}</span>
                <span>0</span>
              </div>
            </div>
            <div class="rpt-bf-axis-center">Học viên (Tổng giảm dần)</div>
            <div class="rpt-bf-axis-side">
              <div class="rpt-bf-axis-ticks">
                <span>0</span>
                <span>${this.formatShortMoney(halfMax)}</span>
                <span>${this.formatShortMoney(scaleMax)}</span>
              </div>
              <span class="rpt-bf-axis-spacer"></span>
            </div>
          </div>

          <div id="rpt-rs-bf-rows">${rowsHtml}</div>
        </div>
      </div>

      <div class="rpt-bf-note">
        <span>Mẹo: Rê chuột vào từng học viên để xem chi tiết tỷ trọng • Bấm vào học viên để mở hồ sơ.</span>
        <span>
          Tổng Phí HL: <strong style="color:#1d4ed8;">${this.formatMoney(summary.totalTrainingFee)}</strong>
          • Tổng Phí khác: <strong style="color:#b45309;">${this.formatMoney(summary.totalOtherFee)}</strong>
        </span>
      </div>
    `;

    const tip = this.getTooltipEl();
    host.querySelectorAll('.rpt-bf-row').forEach(rowEl => {
      const s = students[parseInt(rowEl.dataset.idx, 10)];
      if (!s) return;

      const gross = s.grossRevenue || 0;
      const pctTrain = gross > 0 ? ((s.trainingFee / gross) * 100).toFixed(1) + '%' : '0.0%';
      const pctOther = gross > 0 ? ((s.otherFee / gross) * 100).toFixed(1) + '%' : '0.0%';

      rowEl.addEventListener('mouseenter', (e) => {
        tip.innerHTML = `
          <div class="rpt-tt-title">${Utils.escapeHTML(s.TenHocVien)}</div>
          <div class="rpt-tt-row"><span>Mã học viên:</span><strong>${Utils.escapeHTML(s.MaHocVien)}</strong></div>
          <div class="rpt-tt-row"><span>Phí huấn luyện:</span><strong style="color:#93c5fd;">${this.formatMoney(s.trainingFee)} (${pctTrain})</strong></div>
          <div class="rpt-tt-row"><span>Phí khác:</span><strong style="color:#fcd34d;">${this.formatMoney(s.otherFee)} (${pctOther})</strong></div>
          <div class="rpt-tt-row"><span>Tổng 2 khoản:</span><strong>${this.formatMoney(gross)}</strong></div>
          ${s.discount > 0 ? `<div class="rpt-tt-row"><span>Giảm giá:</span><strong>- ${this.formatMoney(s.discount)}</strong></div>` : ''}
          <div class="rpt-tt-row"><span>Thực thu (HĐ CT):</span><strong style="color:#86efac;">${this.formatMoney(s.netRevenue)}</strong></div>
          <div class="rpt-tt-divider"></div>
          <div class="rpt-tt-row"><span>Booking hoàn thành:</span><strong>${s.completedBookings} buổi</strong></div>
          <div class="rpt-tt-row"><span>Tổng thời lượng:</span><strong>${this.formatHours(s.totalHours)}</strong></div>
        `;
        tip.classList.add('show');
        this.positionTooltip(tip, e);
      });

      rowEl.addEventListener('mousemove', (e) => this.positionTooltip(tip, e));
      rowEl.addEventListener('mouseleave', () => tip.classList.remove('show'));
      rowEl.addEventListener('click', () => this.openStudentDetailFromReport(s.MaHocVien));
    });
  },

  /* =========================================================
     BẢNG DANH SÁCH HỌC VIÊN CÓ PHÁT SINH DOANH THU
  ========================================================= */
  renderStudentRevenueTable(students, periodLabel) {
    const host = document.getElementById('rpt-rs-table-host');
    const hintEl = document.getElementById('rpt-rs-filter-hint');
    if (!host) return;

    const norm = (str) => (typeof Students !== 'undefined' && typeof Students.normalizeVN === 'function')
      ? Students.normalizeVN(str)
      : String(str || '').toLowerCase();

    const q = norm(this.revStudent.search);
    const filtered = q
      ? students.filter(s => norm(`${s.TenHocVien} ${s.SoDienThoai} ${s.MaHocVien}`).includes(q))
      : students;

    if (hintEl) {
      hintEl.innerHTML = `Hiển thị <strong>${filtered.length}</strong> / ${students.length} học viên`;
    }

    if (!filtered.length) {
      const msg = students.length
        ? 'Không tìm thấy học viên phù hợp với từ khoá tìm kiếm.'
        : `Chưa có học viên nào có hoá đơn chính thức trong ${Utils.escapeHTML(periodLabel)}.`;
      host.innerHTML = `<div style="text-align:center;padding:38px 16px;color:#64748b;">${msg}</div>`;
      return;
    }

    let sumBk = 0, sumHrs = 0, sumTF = 0, sumOF = 0, sumGross = 0, sumDisc = 0, sumNet = 0;

    const rowsHtml = filtered.map((s, idx) => {
      sumBk += s.completedBookings;
      sumHrs += s.totalHours;
      sumTF += s.trainingFee;
      sumOF += s.otherFee;
      sumGross += s.grossRevenue;
      sumDisc += s.discount;
      sumNet += s.netRevenue;

      return `
        <tr>
          <td style="text-align:center;color:#64748b;">${idx + 1}</td>
          <td>
            <div class="rpt-student-link" data-student-id="${Utils.escapeHTML(s.MaHocVien)}" style="font-weight:700;color:var(--text);" title="Bấm để xem hồ sơ học viên">
              ${Utils.escapeHTML(s.TenHocVien)}
            </div>
            <div style="font-size:12px;color:#64748b;">
              <span class="code-badge">${Utils.escapeHTML(s.MaHocVien)}</span>
              ${s.SoDienThoai ? ` • ${Utils.escapeHTML(s.SoDienThoai)}` : ''}
            </div>
          </td>
          <td style="text-align:center;font-weight:700;">${s.completedBookings}</td>
          <td style="text-align:center;font-weight:700;color:#6d28d9;">${this.formatHours(s.totalHours)}</td>
          <td style="text-align:right;font-weight:700;color:#1d4ed8;white-space:nowrap;">${this.formatMoney(s.trainingFee)}</td>
          <td style="text-align:right;font-weight:700;color:#b45309;white-space:nowrap;">${this.formatMoney(s.otherFee)}</td>
          <td style="text-align:right;font-weight:700;white-space:nowrap;">${this.formatMoney(s.grossRevenue)}</td>
          <td style="text-align:right;color:#64748b;white-space:nowrap;">${s.discount > 0 ? '- ' + this.formatMoney(s.discount) : '0 ₫'}</td>
          <td style="text-align:right;font-weight:800;color:#15803d;white-space:nowrap;">${this.formatMoney(s.netRevenue)}</td>
        </tr>
      `;
    }).join('');

    host.innerHTML = `
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:46px;text-align:center;">STT</th>
              <th>Học viên</th>
              <th style="text-align:center;">Tổng số booking</th>
              <th style="text-align:center;">Tổng thời lượng</th>
              <th style="text-align:right;">Phí huấn luyện</th>
              <th style="text-align:right;">Phí khác</th>
              <th style="text-align:right;">Tổng 2 khoản</th>
              <th style="text-align:right;">Giảm giá</th>
              <th style="text-align:right;">Thực thu</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot>
            <tr class="rpt-tfoot-row">
              <td colspan="2" style="text-align:right;">Tổng cộng (${filtered.length} học viên):</td>
              <td style="text-align:center;">${sumBk}</td>
              <td style="text-align:center;color:#6d28d9;">${this.formatHours(sumHrs)}</td>
              <td style="text-align:right;color:#1d4ed8;white-space:nowrap;">${this.formatMoney(sumTF)}</td>
              <td style="text-align:right;color:#b45309;white-space:nowrap;">${this.formatMoney(sumOF)}</td>
              <td style="text-align:right;white-space:nowrap;">${this.formatMoney(sumGross)}</td>
              <td style="text-align:right;color:#64748b;white-space:nowrap;">${sumDisc > 0 ? '- ' + this.formatMoney(sumDisc) : '0 ₫'}</td>
              <td style="text-align:right;color:#15803d;white-space:nowrap;">${this.formatMoney(sumNet)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;

    host.querySelectorAll('.rpt-student-link').forEach(el => {
      el.addEventListener('click', () => this.openStudentDetailFromReport(el.dataset.studentId));
    });
  }
});