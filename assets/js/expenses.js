/**
 * expenses.js - Phân hệ Chi phí (Sheet: ThanhToanChiPhiNCC)
 * - Biểu đồ đường tổng SoTien (Đã thanh toán) theo tháng trong năm
 * - Biểu đồ tròn (Donut) tỷ lệ & số tiền theo từng MaLoaiPhiNCC / MaSan (có floating tooltip khi hover)
 * - Danh sách phân trang 30 dòng/trang, sắp theo NgayGioThanhToan mới nhất trên cùng
 * - Bấm trực tiếp vào dòng chi phí để mở popup chỉnh sửa ngay
 */
const Expenses = {
  items: [],
  options: { courts: [], supplierFees: [] },
  page: 1,
  pageSize: 30,
  search: '',
  statusFilter: '',
  lineYear: new Date().getFullYear(),
  pieMode: 'month', // 'month' | 'year'
  pieMonth: new Date().getMonth() + 1, // 1..12
  pieYear: new Date().getFullYear(),
  dtPicker: null,

  PIE_COLORS: ['#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#65a30d', '#ea580c', '#4f46e5'],

  formatMoney(val) {
    const n = Number(String(val || '0').replace(/[^\d.-]/g, '')) || 0;
    return n.toLocaleString('vi-VN') + ' ₫';
  },

  nowDateTimeVN() {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yy} ${hh}:${mi}`;
  },

  parseDateParts(dtStr) {
    const s = String(dtStr || '').trim().split(/\s+/)[0] || '';
    const parts = s.split('/');
    if (parts.length !== 3) return null;
    const mm = parseInt(parts[1], 10);
    const yy = parseInt(parts[2], 10);
    if (isNaN(mm) || isNaN(yy)) return null;
    return { month: mm, year: yy };
  },

  parseDateTimeInt(str) {
    const s = String(str || '').trim();
    if (!s) return 0;
    const parts = s.split(/\s+/);
    const dParts = (parts[0] || '').split('/');
    if (dParts.length !== 3) return 0;
    const dd = dParts[0].padStart(2, '0');
    const mm = dParts[1].padStart(2, '0');
    const yy = dParts[2].trim();
    let hh = '00', mi = '00', ss = '00';
    if (parts[1]) {
      const t = parts[1].split(':');
      hh = (t[0] || '00').padStart(2, '0');
      mi = (t[1] || '00').padStart(2, '0');
      ss = (t[2] || '00').padStart(2, '0');
    }
    return Number(yy + mm + dd + hh + mi + ss) || 0;
  },

  getPieTooltipEl() {
    let tip = document.getElementById('exp-pie-tooltip');
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'exp-pie-tooltip';
      tip.className = 'exp-pie-tooltip';
      document.body.appendChild(tip);
    }
    return tip;
  },

  hidePieTooltip() {
    const tip = document.getElementById('exp-pie-tooltip');
    if (tip) tip.classList.remove('show');
  },

  /* =========================================================
     1. KHỞI TẠO TRANG CHI PHÍ
  ========================================================= */
  renderPage() {
    this.hidePieTooltip();
    Layout.setHash('expenses');
    document.getElementById('page-title').textContent = 'Chi phí';

    const now = new Date();
    this.page = 1;
    this.search = '';
    this.statusFilter = '';
    this.lineYear = now.getFullYear();
    this.pieMode = 'month';
    this.pieMonth = now.getMonth() + 1;
    this.pieYear = now.getFullYear();

    const container = document.getElementById('main-content');
    container.innerHTML = `
      <!-- PHẦN 1: BIỂU ĐỒ ĐƯỜNG & BIỂU ĐỒ TRÒN -->
      <div class="exp-charts-grid">
        <section class="sth-panel">
          <div class="sth-panel-header">
            <h3>Tổng chi phí đã thanh toán theo tháng</h3>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" id="exp-line-prev" class="icon-btn" style="width:30px;height:30px;">←</button>
              <strong id="exp-line-year" style="min-width:52px;text-align:center;font-size:14.5px;"></strong>
              <button type="button" id="exp-line-next" class="icon-btn" style="width:30px;height:30px;">→</button>
            </div>
          </div>
          <div class="sth-panel-body" id="exp-line-chart-body">
            ${Students.renderInlineLoaderHtml('Đang tải biểu đồ chi phí...', false)}
          </div>
        </section>

        <section class="sth-panel">
          <div class="sth-panel-header">
            <h3>Cơ cấu chi phí</h3>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <div class="rev-subtabs" id="exp-pie-mode-switch">
                <button type="button" class="rev-subtab-btn active" data-mode="month">Tháng</button>
                <button type="button" class="rev-subtab-btn" data-mode="year">Năm</button>
              </div>
              <div style="display:flex;align-items:center;gap:4px;">
                <button type="button" id="exp-pie-prev" class="icon-btn" style="width:28px;height:28px;">←</button>
                <strong id="exp-pie-label" style="min-width:74px;text-align:center;font-size:12.5px;"></strong>
                <button type="button" id="exp-pie-next" class="icon-btn" style="width:28px;height:28px;">→</button>
              </div>
            </div>
          </div>
          <div class="sth-panel-body" id="exp-pie-chart-body">
            ${Students.renderInlineLoaderHtml('Đang tải cơ cấu chi phí...', false)}
          </div>
        </section>
      </div>

      <!-- PHẦN 2: DANH SÁCH CHI PHÍ NHÀ CUNG CẤP -->
      <section class="panel-card">
        <div class="exp-toolbar">
          <div class="exp-toolbar-left">
            <div class="search-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="exp-search-input" class="search-input" placeholder="Tìm mã chi phí, sân, loại phí, nội dung...">
            </div>
            <select id="exp-status-filter" class="exp-filter-select">
              <option value="">Tất cả trạng thái</option>
              <option value="Chờ thanh toán">Chờ thanh toán</option>
              <option value="Đã thanh toán">Đã thanh toán</option>
            </select>
          </div>
          <button type="button" id="btn-add-expense" class="btn btn-primary">+ Thêm chi phí</button>
        </div>

        <div id="exp-table-host">
          ${Students.renderInlineLoaderHtml('Đang tải danh sách chi phí nhà cung cấp...')}
        </div>
        <div id="exp-pagination" class="pagination-bar"></div>
      </section>
    `;

    // Biểu đồ đường: đổi năm
    document.getElementById('exp-line-prev').addEventListener('click', () => {
      this.lineYear--;
      this.renderLineChart();
    });
    document.getElementById('exp-line-next').addEventListener('click', () => {
      this.lineYear++;
      this.renderLineChart();
    });

    // Biểu đồ tròn: đổi chế độ Tháng / Năm
    document.querySelectorAll('#exp-pie-mode-switch .rev-subtab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#exp-pie-mode-switch .rev-subtab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.pieMode = btn.dataset.mode;
        this.renderPieChart();
      });
    });

    document.getElementById('exp-pie-prev').addEventListener('click', () => {
      if (this.pieMode === 'month') {
        this.pieMonth--;
        if (this.pieMonth < 1) { this.pieMonth = 12; this.pieYear--; }
      } else {
        this.pieYear--;
      }
      this.renderPieChart();
    });

    document.getElementById('exp-pie-next').addEventListener('click', () => {
      if (this.pieMode === 'month') {
        this.pieMonth++;
        if (this.pieMonth > 12) { this.pieMonth = 1; this.pieYear++; }
      } else {
        this.pieYear++;
      }
      this.renderPieChart();
    });

    // Tìm kiếm & lọc bảng
    document.getElementById('exp-search-input').addEventListener('input', (e) => {
      this.search = e.target.value.trim();
      this.page = 1;
      this.renderTable();
    });

    document.getElementById('exp-status-filter').addEventListener('change', (e) => {
      this.statusFilter = e.target.value;
      this.page = 1;
      this.renderTable();
    });

    document.getElementById('btn-add-expense').addEventListener('click', () => {
      this.openExpenseModal(null);
    });

    this.fetchExpenses();
  },

  async fetchExpenses(flashId = '', flashType = '') {
    try {
      const res = await API.post('listExpenses', {});
      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải danh sách chi phí.', 'error');
        return;
      }

      this.items = (res.data && res.data.items) || [];
      if (res.data && res.data.options) {
        this.options = res.data.options;
      }

      this.renderAllViews(flashId, flashType);
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
    }
  },

  sortItems() {
    this.items.sort((a, b) => {
      const tA = this.parseDateTimeInt(a.NgayGioThanhToan);
      const tB = this.parseDateTimeInt(b.NgayGioThanhToan);
      if (tB !== tA) return tB - tA;
      return String(b.MaChiPhiNCC).localeCompare(String(a.MaChiPhiNCC));
    });
  },

  renderAllViews(flashId = '', flashType = '') {
    this.sortItems();
    this.renderLineChart();
    this.renderPieChart();
    this.renderTable(flashId, flashType);
  },

  /* =========================================================
     2. BIỂU ĐỒ ĐƯỜNG TỔNG CHI PHÍ ĐÃ THANH TOÁN THEO THÁNG
  ========================================================= */
  renderLineChart() {
    const yearEl = document.getElementById('exp-line-year');
    const bodyEl = document.getElementById('exp-line-chart-body');
    if (!yearEl || !bodyEl) return;

    yearEl.textContent = String(this.lineYear);
    const monthly = new Array(12).fill(0);

    this.items.forEach(it => {
      if (it.TrangThaiThanhToan !== 'Đã thanh toán') return;
      const p = this.parseDateParts(it.NgayGioThanhToan);
      if (p && p.year === this.lineYear && p.month >= 1 && p.month <= 12) {
        monthly[p.month - 1] += Number(it.SoTien) || 0;
      }
    });

    const totalYear = monthly.reduce((s, v) => s + v, 0);
    const maxVal = Math.max(1000000, ...monthly);
    const yMax = Math.ceil(maxVal / 1000000) * 1000000;

    const W = 560, H = 215;
    const padL = 56, padR = 18, padT = 22, padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const fmtShort = (v) => {
      if (v >= 1000000) return (Math.round((v / 1000000) * 10) / 10) + 'tr';
      if (v >= 1000) return Math.round(v / 1000) + 'k';
      return String(v);
    };

    const pts = monthly.map((val, i) => ({
      x: padL + (i * plotW) / 11,
      y: padT + plotH - (val / yMax) * plotH,
      val,
      label: 'T' + (i + 1)
    }));

    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${pts[11].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map(ratio => {
      const y = padT + plotH * (1 - ratio);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="3 3" />
        <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#64748b">${fmtShort(yMax * ratio)}</text>
      `;
    }).join('');

    const pointsHtml = pts.map(p => `
      <g>
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.2" fill="#ffffff" stroke="#dc2626" stroke-width="2.4">
          <title>Tháng ${p.label.slice(1)}/${this.lineYear}: ${this.formatMoney(p.val)}</title>
        </circle>
        ${p.val > 0 ? `<text x="${p.x.toFixed(1)}" y="${(p.y - 8).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#dc2626">${fmtShort(p.val)}</text>` : ''}
        <text x="${p.x.toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="11" font-weight="600" fill="#475569">${p.label}</text>
      </g>
    `).join('');

    bodyEl.innerHTML = `
      <div class="sth-chart-summary">
        <span>Tổng chi phí đã thanh toán năm <strong>${this.lineYear}</strong>:</span>
        <strong style="font-size:17px;color:#dc2626;">${this.formatMoney(totalYear)}</strong>
      </div>
      <div class="sth-chart-wrap">
        <svg class="sth-chart-svg" style="min-width:420px;" viewBox="0 0 ${W} ${H}">
          <defs>
            <linearGradient id="expAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ef4444" stop-opacity="0.26"/>
              <stop offset="100%" stop-color="#ef4444" stop-opacity="0.02"/>
            </linearGradient>
          </defs>
          ${gridLines}
          <path d="${areaPath}" fill="url(#expAreaGrad)" />
          <path d="${linePath}" fill="none" stroke="#dc2626" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
          ${pointsHtml}
        </svg>
      </div>
    `;
  },

  /* =========================================================
     3. BIỂU ĐỒ TRÒN (DONUT) + FLOATING TOOLTIP KHI RÊ CHUỘT
  ========================================================= */
  renderPieChart() {
    this.hidePieTooltip();
    const lblEl = document.getElementById('exp-pie-label');
    const bodyEl = document.getElementById('exp-pie-chart-body');
    if (!lblEl || !bodyEl) return;

    lblEl.textContent = this.pieMode === 'month'
      ? `T${String(this.pieMonth).padStart(2, '0')}/${this.pieYear}`
      : `Năm ${this.pieYear}`;

    const groupMap = {};
    let total = 0;

    this.items.forEach(it => {
      if (it.TrangThaiThanhToan !== 'Đã thanh toán') return;
      const p = this.parseDateParts(it.NgayGioThanhToan);
      if (!p || p.year !== this.pieYear) return;
      if (this.pieMode === 'month' && p.month !== this.pieMonth) return;

      const amt = Number(it.SoTien) || 0;
      if (amt <= 0) return;

      const key = it.MaSan ? ('SAN:' + it.MaSan) : (it.MaLoaiPhiNCC ? ('FEE:' + it.MaLoaiPhiNCC) : 'OTHER');
      const label = it.MaSan
        ? `Sân: ${it.TargetName}`
        : (it.MaLoaiPhiNCC ? it.TargetName : 'Chi phí khác');

      if (!groupMap[key]) groupMap[key] = { key, label, amount: 0 };
      groupMap[key].amount += amt;
      total += amt;
    });

    const slices = Object.values(groupMap).sort((a, b) => b.amount - a.amount);

    if (!slices.length || total <= 0) {
      bodyEl.innerHTML = `<div style="text-align:center;padding:52px 16px;color:#64748b;font-size:13px;">Chưa có chi phí đã thanh toán trong ${Utils.escapeHTML(lblEl.textContent)}.</div>`;
      return;
    }

    const r = 68;
    const cx = 92, cy = 92;
    const circumference = 2 * Math.PI * r;
    let offset = 0;

    const circlesHtml = slices.map((s, idx) => {
      const pct = s.amount / total;
      const pctStr = (pct * 100).toFixed(1) + '%';
      const dashLen = pct * circumference;
      const color = this.PIE_COLORS[idx % this.PIE_COLORS.length];
      const seg = `
        <circle class="exp-pie-seg" cx="${cx}" cy="${cy}" r="${r}" fill="transparent"
          stroke="${color}" stroke-width="26"
          stroke-dasharray="${dashLen.toFixed(2)} ${(circumference - dashLen).toFixed(2)}"
          stroke-dashoffset="${(-offset).toFixed(2)}"
          transform="rotate(-90 ${cx} ${cy})"
          data-label="${Utils.escapeHTML(s.label)}"
          data-amount="${Utils.escapeHTML(this.formatMoney(s.amount))}"
          data-pct="${pctStr}"
          data-color="${color}">
        </circle>
      `;
      offset += dashLen;
      return seg;
    }).join('');

    const legendHtml = slices.map((s, idx) => {
      const color = this.PIE_COLORS[idx % this.PIE_COLORS.length];
      const pctStr = ((s.amount / total) * 100).toFixed(1) + '%';
      return `
        <div class="exp-legend-item">
          <div class="exp-legend-left">
            <span class="exp-legend-dot" style="background:${color};"></span>
            <span class="exp-legend-name" title="${Utils.escapeHTML(s.label)}">${Utils.escapeHTML(s.label)}</span>
          </div>
          <div class="exp-legend-val">
            <strong>${this.formatMoney(s.amount)}</strong>
            <small>(${pctStr})</small>
          </div>
        </div>
      `;
    }).join('');

    bodyEl.innerHTML = `
      <div class="exp-pie-layout">
        <div class="exp-pie-svg-wrap">
          <svg class="exp-pie-svg" width="184" height="184" viewBox="0 0 184 184">
            <circle cx="${cx}" cy="${cy}" r="${r}" fill="transparent" stroke="#f1f5f9" stroke-width="26" />
            ${circlesHtml}
            <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#64748b">Tổng chi</text>
            <text x="${cx}" y="${cy + 13}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#0f172a">${this.formatMoney(total)}</text>
          </svg>
        </div>
        <div class="exp-pie-legend">${legendHtml}</div>
      </div>
    `;

    // Gắn sự kiện Floating Tooltip khi rê chuột vào từng cung của biểu đồ tròn
    const svgEl = bodyEl.querySelector('.exp-pie-svg');
    const tip = this.getPieTooltipEl();

    const positionTooltip = (e) => {
      const pad = 14;
      const tipW = tip.offsetWidth || 200;
      const tipH = tip.offsetHeight || 76;
      let left = e.clientX + pad;
      let top = e.clientY - tipH - 10;

      if (left + tipW > window.innerWidth - 10) {
        left = e.clientX - tipW - pad;
      }
      if (top < 10) {
        top = e.clientY + pad;
      }
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    };

    svgEl.querySelectorAll('.exp-pie-seg').forEach(seg => {
      seg.addEventListener('mouseenter', (e) => {
        svgEl.classList.add('has-hover');
        seg.classList.add('is-hovered');
        tip.innerHTML = `
          <div class="exp-tt-head">
            <span class="exp-tt-dot" style="background:${seg.dataset.color};"></span>
            <span>${seg.dataset.label}</span>
          </div>
          <div class="exp-tt-row">
            <span>Số tiền:</span>
            <strong>${seg.dataset.amount}</strong>
          </div>
          <div class="exp-tt-row">
            <span>Tỷ lệ:</span>
            <strong>${seg.dataset.pct}</strong>
          </div>
        `;
        tip.classList.add('show');
        positionTooltip(e);
      });

      seg.addEventListener('mousemove', positionTooltip);

      seg.addEventListener('mouseleave', () => {
        svgEl.classList.remove('has-hover');
        seg.classList.remove('is-hovered');
        tip.classList.remove('show');
      });
    });
  },

  /* =========================================================
     4. DANH SÁCH CHI PHÍ & PHÂN TRANG 30 DÒNG / TRANG
  ========================================================= */
  renderTable(flashId = '', flashType = '') {
    const host = document.getElementById('exp-table-host');
    const pagEl = document.getElementById('exp-pagination');
    if (!host || !pagEl) return;

    const q = Students.normalizeVN(this.search);
    const filtered = this.items.filter(it => {
      if (this.statusFilter && it.TrangThaiThanhToan !== this.statusFilter) return false;
      if (q) {
        const hay = Students.normalizeVN(`${it.MaChiPhiNCC} ${it.TargetName} ${it.TargetSub} ${it.NoiDung} ${it.NgayGioThanhToan}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / this.pageSize));
    if (this.page > totalPages) this.page = totalPages;
    const startIdx = (this.page - 1) * this.pageSize;
    const paged = filtered.slice(startIdx, startIdx + this.pageSize);

    if (!paged.length) {
      host.innerHTML = `<div style="text-align:center;padding:42px;color:#64748b;">Chưa có khoản chi phí nào phù hợp.</div>`;
      pagEl.innerHTML = '';
      return;
    }

    host.innerHTML = `
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>Mã chi phí</th>
              <th>Loại phí / Sân tập</th>
              <th>Ngày giờ thanh toán</th>
              <th style="text-align:right;">Số tiền</th>
              <th>Nội dung</th>
              <th>Trạng thái</th>
              <th style="text-align:right;">Thao tác</th>
            </tr>
          </thead>
          <tbody id="exp-tbody"></tbody>
        </table>
      </div>
    `;

    const tbody = document.getElementById('exp-tbody');
    paged.forEach(it => {
      const tr = document.createElement('tr');
      tr.className = 'exp-row-clickable';
      tr.dataset.expId = it.MaChiPhiNCC;
      tr.title = 'Bấm vào dòng để chỉnh sửa chi phí';

      const isPaid = it.TrangThaiThanhToan === 'Đã thanh toán';
      const badgeLabel = it.TargetType === 'court' ? 'Tiền sân' : (it.TargetType === 'fee' ? 'Phí dịch vụ' : 'Khác');

      tr.innerHTML = `
        <td><span class="code-badge">${Utils.escapeHTML(it.MaChiPhiNCC)}</span></td>
        <td>
          <span class="exp-target-badge ${it.TargetType}">${badgeLabel}</span>
          <div style="font-weight:700;color:var(--text);">${Utils.escapeHTML(it.TargetName)}</div>
          ${it.TargetSub ? `<div style="font-size:12px;color:#64748b;">${Utils.escapeHTML(it.TargetSub)}</div>` : ''}
        </td>
        <td><strong>${Utils.escapeHTML(it.NgayGioThanhToan || '—')}</strong></td>
        <td style="text-align:right;font-weight:800;color:#dc2626;white-space:nowrap;">${this.formatMoney(it.SoTien)}</td>
        <td style="max-width:260px;">${Utils.escapeHTML(it.NoiDung || '—')}</td>
        <td>
          <span class="rev-pill ${isPaid ? 'official' : 'pending'}">${Utils.escapeHTML(it.TrangThaiThanhToan)}</span>
        </td>
        <td style="text-align:right;white-space:nowrap;">
          <button type="button" class="btn btn-outline btn-sm btn-edit-exp">Sửa</button>
          <button type="button" class="btn btn-danger-soft btn-sm btn-del-exp">Xoá</button>
        </td>
      `;

      tr.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        this.openExpenseModal(it);
      });

      tr.querySelector('.btn-edit-exp').addEventListener('click', (e) => {
        e.stopPropagation();
        this.openExpenseModal(it);
      });

      tr.querySelector('.btn-del-exp').addEventListener('click', (e) => {
        e.stopPropagation();
        this.confirmDeleteExpense(it);
      });

      tbody.appendChild(tr);

      if (flashId && it.MaChiPhiNCC === flashId) {
        if (flashType === 'added') SyncUI.flashAdded(tr);
        else if (flashType === 'updated') SyncUI.flashUpdated(tr);
      }
    });

    pagEl.innerHTML = `
      <span>Hiển thị <strong>${startIdx + 1}–${Math.min(startIdx + this.pageSize, total)}</strong> / <strong>${total}</strong> khoản chi phí</span>
      <div class="pagination-btns">
        <button type="button" class="btn btn-outline btn-sm" id="exp-pg-prev" ${this.page <= 1 ? 'disabled' : ''}>← Trước</button>
        <span style="padding:0 8px;font-weight:600;">Trang ${this.page} / ${totalPages}</span>
        <button type="button" class="btn btn-outline btn-sm" id="exp-pg-next" ${this.page >= totalPages ? 'disabled' : ''}>Sau →</button>
      </div>
    `;

    document.getElementById('exp-pg-prev').addEventListener('click', () => {
      if (this.page > 1) { this.page--; this.renderTable(); }
    });
    document.getElementById('exp-pg-next').addEventListener('click', () => {
      if (this.page < totalPages) { this.page++; this.renderTable(); }
    });
  },

  /* =========================================================
     5. MODAL THÊM MỚI / CHỈNH SỬA CHI PHÍ
  ========================================================= */
  openExpenseModal(item) {
    const isEdit = Boolean(item);
    let modal = document.getElementById('cas-expense-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-expense-modal';
      modal.className = 'modal-overlay hidden';
      document.body.appendChild(modal);
    }

    let currentType = isEdit ? item.TargetType : 'court';
    let currentStatus = isEdit ? item.TrangThaiThanhToan : 'Chờ thanh toán';

    const courts = this.options.courts || [];
    const fees = this.options.supplierFees || [];

    modal.innerHTML = `
      <div class="modal-card modal-lg">
        <div class="modal-header">
          <h3>${isEdit ? 'Chỉnh sửa chi phí nhà cung cấp' : 'Thêm mới chi phí nhà cung cấp'}</h3>
          <button type="button" class="icon-btn" id="btn-close-exp-modal">✕</button>
        </div>
        <form id="expense-form" class="modal-body">
          ${isEdit ? `<div style="margin-bottom:12px;">Mã chi phí: <span class="code-badge">${Utils.escapeHTML(item.MaChiPhiNCC)}</span></div>` : ''}

          <div class="form-group">
            <label>Loại khoản chi</label>
            <div class="exp-toggle-group cols-3" id="exp-type-toggle">
              <button type="button" class="exp-toggle-btn ${currentType === 'court' ? 'active' : ''}" data-type="court">Thanh toán tiền sân</button>
              <button type="button" class="exp-toggle-btn ${currentType === 'fee' ? 'active' : ''}" data-type="fee">Phí dịch vụ khác</button>
              <button type="button" class="exp-toggle-btn ${currentType === 'other' ? 'active' : ''}" data-type="other">Để trống / Khác</button>
            </div>
          </div>

          <div class="form-group ${currentType !== 'court' ? 'hidden' : ''}" id="exp-court-group">
            <label for="exp-masan">Chọn sân tập (Tên sân - Địa chỉ)</label>
            <select id="exp-masan">
              <option value="">-- Để trống / Chọn sân tập --</option>
              ${courts.map(c => `<option value="${Utils.escapeHTML(c.MaSan)}" ${isEdit && item.MaSan === c.MaSan ? 'selected' : ''}>${Utils.escapeHTML(c.Label)}</option>`).join('')}
            </select>
          </div>

          <div class="form-group ${currentType !== 'fee' ? 'hidden' : ''}" id="exp-fee-group">
            <label for="exp-maloaiphincc">Chọn loại phí dịch vụ (tự điền mức phí vào Số tiền)</label>
            <select id="exp-maloaiphincc">
              <option value="">-- Chọn loại phí nhà cung cấp --</option>
              ${fees.map(f => `<option value="${Utils.escapeHTML(f.MaLoaiPhiNCC)}" data-fee="${f.MucPhi}" ${isEdit && item.MaLoaiPhiNCC === f.MaLoaiPhiNCC ? 'selected' : ''}>${Utils.escapeHTML(f.TenPhi)} (${this.formatMoney(f.MucPhi)})</option>`).join('')}
            </select>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label for="exp-sotien">Số tiền (VNĐ) <span class="req">*</span></label>
              <input type="text" id="exp-sotien" inputmode="numeric" required placeholder="0"
                value="${isEdit ? Utils.escapeHTML(Courts.formatMoneyInput(item.SoTien)) : ''}">
            </div>
            <div class="form-group">
              <label for="exp-ngaygio">Ngày giờ thanh toán</label>
              <input type="text" id="exp-ngaygio" placeholder="dd/MM/yyyy HH:mm"
                value="${Utils.escapeHTML(isEdit ? (item.NgayGioThanhToan || '') : this.nowDateTimeVN())}">
            </div>
          </div>

          <div class="form-group">
            <label for="exp-noidung">Nội dung thanh toán <span class="req">*</span></label>
            <textarea id="exp-noidung" rows="3" required placeholder="Nhập nội dung chi tiết khoản chi...">${Utils.escapeHTML(isEdit ? (item.NoiDung || '') : '')}</textarea>
          </div>

          <div class="form-group">
            <label>Trạng thái thanh toán</label>
            <div class="exp-toggle-group" id="exp-status-toggle">
              <button type="button" class="exp-toggle-btn st-pending ${currentStatus === 'Chờ thanh toán' ? 'active' : ''}" data-st="Chờ thanh toán">Chờ thanh toán</button>
              <button type="button" class="exp-toggle-btn st-paid ${currentStatus === 'Đã thanh toán' ? 'active' : ''}" data-st="Đã thanh toán">Đã thanh toán</button>
            </div>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-outline" id="btn-cancel-exp-modal">Huỷ bỏ</button>
            <button type="submit" class="btn btn-primary" id="btn-submit-exp">${isEdit ? 'Lưu thay đổi' : 'Thêm mới chi phí'}</button>
          </div>
        </form>
      </div>
    `;

    const closeModal = () => {
      if (this.dtPicker) { this.dtPicker.destroy(); this.dtPicker = null; }
      modal.classList.add('hidden');
    };
    document.getElementById('btn-close-exp-modal').onclick = closeModal;
    document.getElementById('btn-cancel-exp-modal').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };
    modal.classList.remove('hidden');

    if (typeof flatpickr !== 'undefined') {
      this.dtPicker = flatpickr('#exp-ngaygio', {
        locale: 'vn',
        enableTime: true,
        time_24hr: true,
        dateFormat: 'd/m/Y H:i',
        allowInput: true
      });
    }

    const courtGroup = document.getElementById('exp-court-group');
    const feeGroup = document.getElementById('exp-fee-group');
    const courtSel = document.getElementById('exp-masan');
    const feeSel = document.getElementById('exp-maloaiphincc');
    const amountInp = document.getElementById('exp-sotien');
    const descInp = document.getElementById('exp-noidung');

    document.querySelectorAll('#exp-type-toggle .exp-toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#exp-type-toggle .exp-toggle-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentType = btn.dataset.type;
        courtGroup.classList.toggle('hidden', currentType !== 'court');
        feeGroup.classList.toggle('hidden', currentType !== 'fee');
        if (currentType !== 'court') courtSel.value = '';
        if (currentType !== 'fee') feeSel.value = '';
      });
    });

    feeSel.addEventListener('change', () => {
      const matched = fees.find(f => f.MaLoaiPhiNCC === feeSel.value);
      if (matched) {
        amountInp.value = Courts.formatMoneyInput(matched.MucPhi);
        if (!descInp.value.trim()) descInp.value = matched.TenPhi;
      }
    });

    amountInp.addEventListener('input', () => {
      amountInp.value = Courts.formatMoneyInput(amountInp.value);
    });

    document.querySelectorAll('#exp-status-toggle .exp-toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#exp-status-toggle .exp-toggle-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentStatus = btn.dataset.st;
      });
    });

    document.getElementById('expense-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const soTien = Courts.parseMoneyNumber(amountInp.value);
      const noiDung = descInp.value.trim();

      if (soTien === null || soTien < 0) {
        Utils.showToast('Vui lòng nhập Số tiền hợp lệ.', 'error');
        return;
      }
      if (!noiDung) {
        Utils.showToast('Vui lòng nhập Nội dung thanh toán.', 'error');
        return;
      }

      const submitBtn = document.getElementById('btn-submit-exp');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Đang lưu...';

      try {
        const res = await SyncUI.run(isEdit ? 'Đang cập nhật chi phí...' : 'Đang thêm chi phí...', () =>
          API.post('saveExpense', {
            expense: {
              MaChiPhiNCC: isEdit ? item.MaChiPhiNCC : '',
              MaSan: currentType === 'court' ? courtSel.value : '',
              MaLoaiPhiNCC: currentType === 'fee' ? feeSel.value : '',
              NgayGioThanhToan: document.getElementById('exp-ngaygio').value.trim() || this.nowDateTimeVN(),
              SoTien: soTien,
              NoiDung: noiDung,
              TrangThaiThanhToan: currentStatus
            }
          }, { showProgress: false })
        );

        if (!res) return;
        if (res.success && res.data && res.data.item) {
          Utils.showToast(res.message, 'success');
          closeModal();
          const saved = res.data.item;
          if (isEdit) {
            const idx = this.items.findIndex(x => x.MaChiPhiNCC === saved.MaChiPhiNCC);
            if (idx !== -1) this.items[idx] = saved;
            this.renderAllViews(saved.MaChiPhiNCC, 'updated');
          } else {
            this.items.unshift(saved);
            this.page = 1;
            this.renderAllViews(saved.MaChiPhiNCC, 'added');
          }
        } else {
          Utils.showToast(res.message || 'Lưu chi phí thất bại.', 'error');
        }
      } catch (err) {
        Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? 'Lưu thay đổi' : 'Thêm mới chi phí';
      }
    });
  },

  confirmDeleteExpense(item) {
    Students.showConfirmModal({
      title: 'Xác nhận xoá khoản chi phí',
      message: `Bạn có chắc muốn xoá khoản chi phí <strong>${Utils.escapeHTML(item.MaChiPhiNCC)}</strong> (${this.formatMoney(item.SoTien)})?`,
      confirmText: 'Xoá chi phí',
      variant: 'danger',
      onConfirm: async () => {
        try {
          const res = await SyncUI.run('Đang xoá chi phí...', () =>
            API.post('deleteExpense', { maChiPhiNCC: item.MaChiPhiNCC }, { showProgress: false })
          );
          if (!res) return;
          if (res.success) {
            Utils.showToast(res.message, 'success');
            const row = document.querySelector(`tr[data-exp-id="${item.MaChiPhiNCC}"]`);
            SyncUI.animateDelete(row, () => {
              this.items = this.items.filter(x => x.MaChiPhiNCC !== item.MaChiPhiNCC);
              this.renderAllViews();
            });
          } else {
            Utils.showToast(res.message || 'Xoá thất bại.', 'error');
          }
        } catch (err) {
          Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
        }
      }
    });
  }
};