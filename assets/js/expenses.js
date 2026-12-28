/**
 * expenses.js - Phân hệ Chi phí (Sheet: ThanhToanChiPhiNCC)
 * - Biểu đồ đường tổng SoTien (Đã thanh toán) theo tháng trong năm
 * - Biểu đồ tròn (Donut) tỷ lệ & số tiền theo từng MaLoaiPhiNCC / MaSan (có floating tooltip khi hover)
 * - Danh sách chi phí tự động gom nhóm theo Tháng (tháng lớn nhất lên trên cùng, thu gọn/mở rộng)
 * - Form Thêm/Sửa chi phí hiện đại: Combobox tìm kiếm & gợi ý Sân tập / Phí dịch vụ + Upload/Preview/Thay đổi/Xoá File đính kèm
 */
const Expenses = {
  items: [],
  options: { courts: [], supplierFees: [] },
  search: '',
  statusFilter: '',
  lineYear: new Date().getFullYear(),
  pieMode: 'month', // 'month' | 'year'
  pieMonth: new Date().getMonth() + 1, // 1..12
  pieYear: new Date().getFullYear(),
  collapsedMonths: new Set(),
  dtPicker: null,
  activePasteHandler: null,
  MAX_FILE_SIZE_BYTES: 5 * 1024 * 1024, // 5MB

  PIE_COLORS: ['#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#65a30d', '#ea580c', '#4f46e5'],

  formatMoney(val) {
    const n = Number(String(val || '0').replace(/[^\d.-]/g, '')) || 0;
    return n.toLocaleString('vi-VN') + ' ₫';
  },

  formatFileSize(bytes) {
    const b = Number(bytes) || 0;
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / (1024 * 1024)).toFixed(2) + ' MB';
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
    if (isNaN(mm) || isNaN(yy) || mm < 1 || mm > 12) return null;
    return { month: mm, year: yy };
  },

  getMonthKey(dtStr) {
    const p = this.parseDateParts(dtStr);
    if (!p) return '0000-00';
    return `${p.year}-${String(p.month).padStart(2, '0')}`;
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

  extractDriveFileId(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    const m1 = s.match(/\/d\/([a-zA-Z0-9_-]{20,})/);
    if (m1 && m1[1]) return m1[1];
    const m2 = s.match(/[?&]id=([a-zA-Z0-9_-]{20,})/);
    if (m2 && m2[1]) return m2[1];
    return '';
  },

  isDirectImageUrl(url) {
    return /\.(png|jpe?g|gif|webp|bmp)(\?.*)?$/i.test(String(url || '').trim());
  },

  readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Không thể đọc file đã chọn.'));
      reader.readAsDataURL(file);
    });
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
    this.search = '';
    this.statusFilter = '';
    this.lineYear = now.getFullYear();
    this.pieMode = 'month';
    this.pieMonth = now.getMonth() + 1;
    this.pieYear = now.getFullYear();
    this.collapsedMonths = new Set();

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

      <!-- PHẦN 2: DANH SÁCH CHI PHÍ NHÀ CUNG CẤP GOM NHÓM THEO THÁNG -->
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
          <div class="exp-toolbar-right">
            <button type="button" id="btn-exp-toggle-all" class="btn btn-outline btn-sm">Thu gọn tất cả</button>
            <button type="button" id="btn-add-expense" class="btn btn-primary">+ Thêm chi phí</button>
          </div>
        </div>

        <div id="exp-table-host" class="exp-groups-host">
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
      this.renderTable();
    });

    document.getElementById('exp-status-filter').addEventListener('change', (e) => {
      this.statusFilter = e.target.value;
      this.renderTable();
    });

    // Thu gọn / Mở rộng tất cả nhóm tháng
    document.getElementById('btn-exp-toggle-all').addEventListener('click', () => {
      const monthKeys = this.getFilteredMonthKeys();
      if (!monthKeys.length) return;
      const allCollapsed = monthKeys.every(k => this.collapsedMonths.has(k));
      if (allCollapsed) {
        this.collapsedMonths.clear();
      } else {
        monthKeys.forEach(k => this.collapsedMonths.add(k));
      }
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

  getFilteredItems() {
    const q = Students.normalizeVN(this.search);
    return this.items.filter(it => {
      if (this.statusFilter && it.TrangThaiThanhToan !== this.statusFilter) return false;
      if (q) {
        const hay = Students.normalizeVN(`${it.MaChiPhiNCC} ${it.TargetName} ${it.TargetSub} ${it.NoiDung} ${it.NgayGioThanhToan}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  },

  getFilteredMonthKeys() {
    const keys = new Set();
    this.getFilteredItems().forEach(it => keys.add(this.getMonthKey(it.NgayGioThanhToan)));
    return Array.from(keys);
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
     4. DANH SÁCH CHI PHÍ TỰ ĐỘNG GOM NHÓM THEO THÁNG (MỚI NHẤT TRÊN CÙNG)
  ========================================================= */
  renderTable(flashId = '', flashType = '') {
    const host = document.getElementById('exp-table-host');
    const summaryBar = document.getElementById('exp-pagination');
    const toggleAllBtn = document.getElementById('btn-exp-toggle-all');
    if (!host || !summaryBar) return;

    const filtered = this.getFilteredItems();

    if (!filtered.length) {
      host.innerHTML = `<div style="text-align:center;padding:42px;color:#64748b;">Chưa có khoản chi phí nào phù hợp.</div>`;
      summaryBar.innerHTML = '';
      if (toggleAllBtn) toggleAllBtn.classList.add('hidden');
      return;
    }

    if (toggleAllBtn) toggleAllBtn.classList.remove('hidden');

    // Gom nhóm theo Tháng/Năm (key YYYY-MM, sắp xếp giảm dần -> tháng lớn nhất trên cùng)
    const groupMap = {};
    let grandTotal = 0;
    let grandPaid = 0;
    let grandPending = 0;

    filtered.forEach(it => {
      const p = this.parseDateParts(it.NgayGioThanhToan);
      const key = p ? `${p.year}-${String(p.month).padStart(2, '0')}` : '0000-00';
      const sortNum = p ? (p.year * 100 + p.month) : 0;
      const label = p ? `Tháng ${String(p.month).padStart(2, '0')} / ${p.year}` : 'Chưa xác định thời gian';

      if (!groupMap[key]) {
        groupMap[key] = {
          key,
          sortNum,
          label,
          items: [],
          totalAmount: 0,
          paidAmount: 0,
          pendingAmount: 0
        };
      }

      const amt = Number(it.SoTien) || 0;
      groupMap[key].items.push(it);
      groupMap[key].totalAmount += amt;
      grandTotal += amt;

      if (it.TrangThaiThanhToan === 'Đã thanh toán') {
        groupMap[key].paidAmount += amt;
        grandPaid += amt;
      } else {
        groupMap[key].pendingAmount += amt;
        grandPending += amt;
      }

      // Nếu vừa thêm/sửa 1 khoản chi thuộc tháng đang thu gọn -> tự động mở rộng tháng đó
      if (flashId && it.MaChiPhiNCC === flashId) {
        this.collapsedMonths.delete(key);
      }
    });

    const groups = Object.values(groupMap).sort((a, b) => b.sortNum - a.sortNum);

    if (toggleAllBtn) {
      const allCollapsed = groups.every(g => this.collapsedMonths.has(g.key));
      toggleAllBtn.textContent = allCollapsed ? 'Mở rộng tất cả' : 'Thu gọn tất cả';
    }

    host.innerHTML = '';

    groups.forEach(grp => {
      const isCollapsed = this.collapsedMonths.has(grp.key);
      const section = document.createElement('div');
      section.className = `exp-month-group ${isCollapsed ? 'is-collapsed' : ''}`;
      section.dataset.monthKey = grp.key;

      section.innerHTML = `
        <button type="button" class="exp-month-header" aria-expanded="${!isCollapsed}">
          <div class="exp-month-title-wrap">
            <span class="exp-month-chevron" aria-hidden="true">▾</span>
            <strong class="exp-month-title">${Utils.escapeHTML(grp.label)}</strong>
            <span class="exp-month-count">${grp.items.length} khoản chi</span>
          </div>
          <div class="exp-month-stats">
            <span class="exp-month-stat paid">Đã TT: <strong>${this.formatMoney(grp.paidAmount)}</strong></span>
            ${grp.pendingAmount > 0 ? `<span class="exp-month-stat pending">Chờ TT: <strong>${this.formatMoney(grp.pendingAmount)}</strong></span>` : ''}
            <span class="exp-month-stat total">Tổng tháng: <strong>${this.formatMoney(grp.totalAmount)}</strong></span>
          </div>
        </button>

        <div class="exp-month-body ${isCollapsed ? 'hidden' : ''}">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Mã chi phí</th>
                  <th>Loại phí / Sân tập</th>
                  <th>Ngày giờ thanh toán</th>
                  <th style="text-align:right;">Số tiền</th>
                  <th>Nội dung</th>
                  <th style="text-align:center;">Đính kèm</th>
                  <th>Trạng thái</th>
                  <th style="text-align:right;">Thao tác</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
        </div>
      `;

      const headBtn = section.querySelector('.exp-month-header');
      const bodyWrap = section.querySelector('.exp-month-body');
      headBtn.addEventListener('click', () => {
        const nowCollapsed = !this.collapsedMonths.has(grp.key);
        if (nowCollapsed) this.collapsedMonths.add(grp.key);
        else this.collapsedMonths.delete(grp.key);

        section.classList.toggle('is-collapsed', nowCollapsed);
        bodyWrap.classList.toggle('hidden', nowCollapsed);
        headBtn.setAttribute('aria-expanded', String(!nowCollapsed));

        if (toggleAllBtn) {
          const allCol = groups.every(g => this.collapsedMonths.has(g.key));
          toggleAllBtn.textContent = allCol ? 'Mở rộng tất cả' : 'Thu gọn tất cả';
        }
      });

      const tbody = section.querySelector('tbody');
      grp.items.forEach(it => {
        const tr = document.createElement('tr');
        tr.className = 'exp-row-clickable';
        tr.dataset.expId = it.MaChiPhiNCC;
        tr.title = 'Bấm vào dòng để chỉnh sửa chi phí';

        const isPaid = it.TrangThaiThanhToan === 'Đã thanh toán';
        const badgeLabel = it.TargetType === 'court' ? 'Tiền sân' : (it.TargetType === 'fee' ? 'Phí dịch vụ' : 'Khác');
        const hasFile = Boolean(it.FileDinhKem);

        tr.innerHTML = `
          <td><span class="code-badge">${Utils.escapeHTML(it.MaChiPhiNCC)}</span></td>
          <td>
            <span class="exp-target-badge ${it.TargetType}">${badgeLabel}</span>
            <div style="font-weight:700;color:var(--text);">${Utils.escapeHTML(it.TargetName)}</div>
            ${it.TargetSub ? `<div style="font-size:12px;color:#64748b;">${Utils.escapeHTML(it.TargetSub)}</div>` : ''}
          </td>
          <td><strong>${Utils.escapeHTML(it.NgayGioThanhToan || '—')}</strong></td>
          <td style="text-align:right;font-weight:800;color:#dc2626;white-space:nowrap;">${this.formatMoney(it.SoTien)}</td>
          <td style="max-width:250px;">${Utils.escapeHTML(it.NoiDung || '—')}</td>
          <td style="text-align:center;white-space:nowrap;">
            ${hasFile
              ? `<button type="button" class="exp-attach-pill btn-preview-exp-file" title="Xem file đính kèm">📎 Xem file</button>`
              : `<span style="color:#94a3b8;font-size:12px;">—</span>`}
          </td>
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

        const previewBtn = tr.querySelector('.btn-preview-exp-file');
        if (previewBtn) {
          previewBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.openAttachmentPreviewModal(it);
          });
        }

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

      host.appendChild(section);
    });

    summaryBar.innerHTML = `
      <span>Tổng cộng: <strong>${filtered.length}</strong> khoản chi phí trong <strong>${groups.length}</strong> tháng</span>
      <div style="display:flex;gap:14px;flex-wrap:wrap;font-size:13px;">
        <span>Đã thanh toán: <strong style="color:#dc2626;">${this.formatMoney(grandPaid)}</strong></span>
        ${grandPending > 0 ? `<span>Chờ thanh toán: <strong style="color:#b45309;">${this.formatMoney(grandPending)}</strong></span>` : ''}
        <span>Tổng giá trị: <strong style="color:var(--text);">${this.formatMoney(grandTotal)}</strong></span>
      </div>
    `;
  },

  /* =========================================================
     5. POPUP XEM NHANH FILE ĐÍNH KÈM TỪ BẢNG DANH SÁCH
  ========================================================= */
  buildRemotePreviewHtml(url) {
    const cleanUrl = String(url || '').trim();
    const driveId = this.extractDriveFileId(cleanUrl);
    if (driveId) {
      return `
        <iframe
          class="exp-preview-iframe"
          src="https://drive.google.com/file/d/${encodeURIComponent(driveId)}/preview"
          allow="autoplay"
          loading="lazy"
          title="Xem trước file đính kèm">
        </iframe>
      `;
    }
    if (this.isDirectImageUrl(cleanUrl)) {
      return `<img class="exp-preview-img" src="${Utils.escapeHTML(cleanUrl)}" alt="File đính kèm">`;
    }
    return `
      <div class="exp-preview-generic">
        <div class="exp-preview-doc-icon">📄</div>
        <div style="font-weight:700;color:#0f172a;margin-bottom:4px;">Tệp đính kèm</div>
        <a href="${Utils.escapeHTML(cleanUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">Mở tệp trong tab mới ↗</a>
      </div>
    `;
  },

  openAttachmentPreviewModal(item) {
    if (!item || !item.FileDinhKem) return;
    let modal = document.getElementById('cas-exp-file-preview-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-exp-file-preview-modal';
      modal.className = 'modal-overlay hidden';
      modal.style.zIndex = '24800';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-card modal-xl" style="max-width:860px;">
        <div class="modal-header">
          <div>
            <h3>Chứng từ đính kèm — ${Utils.escapeHTML(item.MaChiPhiNCC)}</h3>
            <div style="font-size:12.5px;color:#64748b;margin-top:2px;">
              ${Utils.escapeHTML(item.TargetName)} • <strong>${this.formatMoney(item.SoTien)}</strong> • ${Utils.escapeHTML(item.NgayGioThanhToan || '')}
            </div>
          </div>
          <button type="button" class="icon-btn" id="btn-close-exp-file-preview">✕</button>
        </div>
        <div class="modal-body">
          <div class="exp-quick-preview-stage">
            ${this.buildRemotePreviewHtml(item.FileDinhKem)}
          </div>
          <div class="modal-actions" style="justify-content:space-between;margin-top:16px;">
            <a href="${Utils.escapeHTML(item.FileDinhKem)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">
              Mở file ở tab mới ↗
            </a>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-secondary btn-sm" id="btn-edit-from-file-preview">Chỉnh sửa khoản chi</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-done-exp-file-preview">Đóng</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const closeModal = () => modal.classList.add('hidden');
    document.getElementById('btn-close-exp-file-preview').onclick = closeModal;
    document.getElementById('btn-done-exp-file-preview').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };
    document.getElementById('btn-edit-from-file-preview').onclick = () => {
      closeModal();
      this.openExpenseModal(item);
    };

    modal.classList.remove('hidden');
  },

  /* =========================================================
     6. SEARCHABLE COMBOBOX CHO SÂN TẬP & LOẠI PHÍ DỊCH VỤ
  ========================================================= */
  initExpenseCombo({ containerId, list, initialId, initialFallbackLabel, placeholder, idKey, displayFn, searchFn, renderOptionHtml, onSelect }) {
    const host = document.getElementById(containerId);
    if (!host) return null;

    let selectedId = initialId || '';
    const foundInit = list.find(x => x[idKey] === selectedId);
    let displayVal = foundInit ? displayFn(foundInit) : (initialFallbackLabel || '');

    host.innerHTML = `
      <div class="combo-box exp-combo-box">
        <div class="combo-input-wrap">
          <svg class="exp-combo-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input type="text" class="combo-input exp-combo-input" autocomplete="off"
            placeholder="${Utils.escapeHTML(placeholder)}" value="${Utils.escapeHTML(displayVal)}">
          <button type="button" class="exp-combo-clear ${selectedId ? '' : 'hidden'}" title="Xoá lựa chọn">✕</button>
          <svg class="combo-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="6 9 12 15 18 9"/></svg>
        </div>
        <div class="combo-dropdown hidden"></div>
      </div>
    `;

    const box = host.querySelector('.combo-box');
    const input = host.querySelector('.combo-input');
    const clearBtn = host.querySelector('.exp-combo-clear');
    const dropdown = host.querySelector('.combo-dropdown');

    const updateClearVis = () => {
      clearBtn.classList.toggle('hidden', !selectedId && !input.value.trim());
    };

    const renderOpts = (kw = '') => {
      const q = Students.normalizeVN(kw);
      const filtered = q ? list.filter(it => Students.normalizeVN(searchFn(it)).includes(q)) : list;

      if (!filtered.length) {
        dropdown.innerHTML = `<div class="combo-empty">Không tìm thấy kết quả phù hợp</div>`;
        return;
      }

      dropdown.innerHTML = filtered.slice(0, 60).map(it => {
        const sel = it[idKey] === selectedId ? 'selected' : '';
        return `<div class="combo-option exp-combo-opt ${sel}" data-id="${Utils.escapeHTML(it[idKey])}">${renderOptionHtml(it)}</div>`;
      }).join('');

      dropdown.querySelectorAll('.combo-option').forEach(opt => {
        opt.addEventListener('mousedown', (e) => {
          e.preventDefault();
          selectedId = opt.dataset.id;
          const obj = list.find(x => x[idKey] === selectedId);
          displayVal = obj ? displayFn(obj) : selectedId;
          input.value = displayVal;
          updateClearVis();
          box.classList.remove('open');
          dropdown.classList.add('hidden');
          if (typeof onSelect === 'function') onSelect(selectedId, obj);
        });
      });
    };

    const open = () => {
      box.classList.add('open');
      dropdown.classList.remove('hidden');
      renderOpts(input.value === displayVal ? '' : input.value);
    };

    input.addEventListener('focus', open);
    input.addEventListener('click', open);
    input.addEventListener('input', () => {
      selectedId = '';
      updateClearVis();
      box.classList.add('open');
      dropdown.classList.remove('hidden');
      renderOpts(input.value);
      if (typeof onSelect === 'function') onSelect('', null);
    });
    input.addEventListener('blur', () => {
      setTimeout(() => {
        box.classList.remove('open');
        dropdown.classList.add('hidden');
        if (!selectedId && input.value.trim()) {
          // Nếu gõ dở chưa chọn item nào -> giữ lại text rỗng để tránh hiểu nhầm đã chọn
          input.value = '';
          displayVal = '';
          updateClearVis();
        }
      }, 150);
    });

    clearBtn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      selectedId = '';
      displayVal = '';
      input.value = '';
      updateClearVis();
      if (typeof onSelect === 'function') onSelect('', null);
      input.focus();
      open();
    });

    return {
      getId: () => selectedId,
      clear: () => {
        selectedId = '';
        displayVal = '';
        input.value = '';
        updateClearVis();
      }
    };
  },

  /* =========================================================
     7. MODAL THÊM MỚI / CHỈNH SỬA CHI PHÍ HIỆN ĐẠI + FILE ĐÍNH KÈM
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

    // Trạng thái file đính kèm
    const existingFileUrl = isEdit ? String(item.FileDinhKem || '').trim() : '';
    let pendingFile = null; // { fileName, mimeType, size, dataBase64, objectUrl }
    let removeExistingFile = false;

    const courts = this.options.courts || [];
    const fees = this.options.supplierFees || [];

    modal.innerHTML = `
      <div class="modal-card modal-lg exp-modal-modern">
        <div class="modal-header exp-modal-head">
          <div class="exp-modal-title-wrap">
            <span class="exp-modal-icon">₫</span>
            <div>
              <h3>${isEdit ? 'Chỉnh sửa chi phí nhà cung cấp' : 'Thêm mới chi phí nhà cung cấp'}</h3>
              <div class="exp-modal-sub">
                ${isEdit
                  ? `Mã chứng từ: <span class="code-badge">${Utils.escapeHTML(item.MaChiPhiNCC)}</span>`
                  : 'Ghi nhận chi phí thuê sân, dịch vụ nhà cung cấp kèm chứng từ đính kèm'}
              </div>
            </div>
          </div>
          <button type="button" class="icon-btn" id="btn-close-exp-modal">✕</button>
        </div>

        <form id="expense-form" class="modal-body exp-modal-body">
          <!-- NHÓM 1: PHÂN LOẠI & CHỌN ĐỐI TƯỢNG -->
          <div class="exp-form-card">
            <div class="exp-form-card-title">1. Phân loại khoản chi</div>

            <div class="exp-type-cards" id="exp-type-toggle">
              <button type="button" class="exp-type-card ${currentType === 'court' ? 'active' : ''}" data-type="court">
                <span class="exp-type-ico">🏟️</span>
                <strong>Tiền thuê sân</strong>
                <small>Chọn từ danh sách sân tập</small>
              </button>
              <button type="button" class="exp-type-card ${currentType === 'fee' ? 'active' : ''}" data-type="fee">
                <span class="exp-type-ico">🧾</span>
                <strong>Phí dịch vụ khác</strong>
                <small>Tự gợi ý mức phí NCC</small>
              </button>
              <button type="button" class="exp-type-card ${currentType === 'other' ? 'active' : ''}" data-type="other">
                <span class="exp-type-ico">📝</span>
                <strong>Chi phí khác</strong>
                <small>Không gắn sân / loại phí</small>
              </button>
            </div>

            <div class="form-group ${currentType !== 'court' ? 'hidden' : ''}" id="exp-court-group" style="margin-top:14px;margin-bottom:0;">
              <label>Chọn sân tập (gõ tên sân, địa chỉ hoặc chọn từ danh sách)</label>
              <div id="exp-combo-court"></div>
            </div>

            <div class="form-group ${currentType !== 'fee' ? 'hidden' : ''}" id="exp-fee-group" style="margin-top:14px;margin-bottom:0;">
              <label>Chọn loại phí dịch vụ (tự điền mức phí vào Số tiền)</label>
              <div id="exp-combo-fee"></div>
            </div>
          </div>

          <!-- NHÓM 2: SỐ TIỀN, THỜI GIAN & NỘI DUNG -->
          <div class="exp-form-card">
            <div class="exp-form-card-title">2. Thông tin thanh toán</div>

            <div class="form-grid-2">
              <div class="form-group">
                <label for="exp-sotien">Số tiền (VNĐ) <span class="req">*</span></label>
                <div class="exp-money-wrap">
                  <input type="text" id="exp-sotien" class="exp-money-input" inputmode="numeric" required placeholder="0"
                    value="${isEdit ? Utils.escapeHTML(Courts.formatMoneyInput(item.SoTien)) : ''}">
                  <span class="exp-money-unit">₫</span>
                </div>
              </div>

              <div class="form-group">
                <label for="exp-ngaygio">Ngày giờ thanh toán</label>
                <div class="date-input-wrap">
                  <input type="text" id="exp-ngaygio" placeholder="dd/MM/yyyy HH:mm"
                    value="${Utils.escapeHTML(isEdit ? (item.NgayGioThanhToan || '') : this.nowDateTimeVN())}">
                  <svg class="date-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                </div>
              </div>
            </div>

            <div class="form-group">
              <label for="exp-noidung">Nội dung thanh toán <span class="req">*</span></label>
              <textarea id="exp-noidung" rows="2" required placeholder="VD: Thanh toán tiền sân tháng 12, mua bóng thi đấu...">${Utils.escapeHTML(isEdit ? (item.NoiDung || '') : '')}</textarea>
            </div>

            <div class="form-group" style="margin-bottom:0;">
              <label>Trạng thái thanh toán</label>
              <div class="exp-toggle-group" id="exp-status-toggle">
                <button type="button" class="exp-toggle-btn st-pending ${currentStatus === 'Chờ thanh toán' ? 'active' : ''}" data-st="Chờ thanh toán">Chờ thanh toán</button>
                <button type="button" class="exp-toggle-btn st-paid ${currentStatus === 'Đã thanh toán' ? 'active' : ''}" data-st="Đã thanh toán">Đã thanh toán</button>
              </div>
            </div>
          </div>

          <!-- NHÓM 3: FILE ĐÍNH KÈM (UPLOAD / PREVIEW / THAY ĐỔI / XOÁ) -->
          <div class="exp-form-card">
            <div class="exp-form-card-head">
              <div class="exp-form-card-title" style="margin-bottom:0;">3. File đính kèm (Hoá đơn, ảnh chuyển khoản, chứng từ)</div>
              <span style="font-size:11.5px;color:#64748b;">Tối đa 5MB • Hỗ trợ dán ảnh Ctrl+V</span>
            </div>

            <input type="file" id="exp-file-input" class="hidden" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt">
            <div id="exp-file-zone-host"></div>
          </div>

          <div class="modal-actions" style="justify-content:space-between;margin-top:4px;">
            <div>
              ${isEdit ? `<button type="button" class="btn btn-danger-soft" id="btn-exp-del-in-modal">Xoá khoản chi</button>` : ''}
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-outline" id="btn-cancel-exp-modal">Huỷ bỏ</button>
              <button type="submit" class="btn btn-primary" id="btn-submit-exp">${isEdit ? 'Lưu thay đổi' : 'Thêm mới chi phí'}</button>
            </div>
          </div>
        </form>
      </div>
    `;

    const cleanupModalResources = () => {
      if (this.dtPicker) { this.dtPicker.destroy(); this.dtPicker = null; }
      if (pendingFile && pendingFile.objectUrl) {
        URL.revokeObjectURL(pendingFile.objectUrl);
      }
      if (this.activePasteHandler) {
        document.removeEventListener('paste', this.activePasteHandler);
        this.activePasteHandler = null;
      }
    };

    const closeModal = () => {
      cleanupModalResources();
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
        allowInput: true,
        disableMobile: true
      });
    }

    const courtGroup = document.getElementById('exp-court-group');
    const feeGroup = document.getElementById('exp-fee-group');
    const amountInp = document.getElementById('exp-sotien');
    const descInp = document.getElementById('exp-noidung');
    const fileInput = document.getElementById('exp-file-input');
    const fileZoneHost = document.getElementById('exp-file-zone-host');

    // Khởi tạo Search + Suggestion Combobox cho Sân tập
    const courtCombo = this.initExpenseCombo({
      containerId: 'exp-combo-court',
      list: courts,
      initialId: isEdit ? (item.MaSan || '') : '',
      initialFallbackLabel: (isEdit && item.MaSan) ? (item.TargetSub ? `${item.TargetName} - ${item.TargetSub}` : item.TargetName) : '',
      placeholder: 'Gõ tên sân, địa chỉ hoặc bấm để chọn sân...',
      idKey: 'MaSan',
      displayFn: (c) => c.Label,
      searchFn: (c) => `${c.TenSan} ${c.DiaChi} ${c.MaSan}`,
      renderOptionHtml: (c) => `
        <div class="exp-opt-row">
          <div class="exp-opt-main">
            <div class="exp-opt-title">${Utils.escapeHTML(c.TenSan)}</div>
            <div class="exp-opt-sub">${Utils.escapeHTML(c.DiaChi || 'Chưa cập nhật địa chỉ')}</div>
          </div>
          <span class="code-badge" style="font-size:10.5px;">${Utils.escapeHTML(c.MaSan)}</span>
        </div>
      `
    });

    // Khởi tạo Search + Suggestion Combobox cho Loại phí dịch vụ NCC
    const feeCombo = this.initExpenseCombo({
      containerId: 'exp-combo-fee',
      list: fees,
      initialId: isEdit ? (item.MaLoaiPhiNCC || '') : '',
      initialFallbackLabel: (isEdit && item.MaLoaiPhiNCC) ? item.TargetName : '',
      placeholder: 'Gõ tên loại phí dịch vụ hoặc bấm để chọn...',
      idKey: 'MaLoaiPhiNCC',
      displayFn: (f) => `${f.TenPhi} (${this.formatMoney(f.MucPhi)})`,
      searchFn: (f) => `${f.TenPhi} ${f.MaLoaiPhiNCC} ${f.MucPhi}`,
      renderOptionHtml: (f) => `
        <div class="exp-opt-row">
          <div class="exp-opt-main">
            <div class="exp-opt-title">${Utils.escapeHTML(f.TenPhi)}</div>
            <div class="exp-opt-sub">Mã: ${Utils.escapeHTML(f.MaLoaiPhiNCC)}</div>
          </div>
          <strong style="color:#0052cc;font-size:13px;white-space:nowrap;">${this.formatMoney(f.MucPhi)}</strong>
        </div>
      `,
      onSelect: (id, feeObj) => {
        if (feeObj) {
          amountInp.value = Courts.formatMoneyInput(feeObj.MucPhi);
          if (!descInp.value.trim()) descInp.value = feeObj.TenPhi;
        }
      }
    });

    // Chuyển đổi 3 loại khoản chi
    document.querySelectorAll('#exp-type-toggle .exp-type-card').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#exp-type-toggle .exp-type-card').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentType = btn.dataset.type;
        courtGroup.classList.toggle('hidden', currentType !== 'court');
        feeGroup.classList.toggle('hidden', currentType !== 'fee');
      });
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

    /* =========================================================
       XỬ LÝ UPLOAD, KÉO-THẢ, DÁN ẢNH & PREVIEW FILE ĐÍNH KÈM
    ========================================================= */
    const handlePickedFile = async (file) => {
      if (!file) return;
      if (file.size > this.MAX_FILE_SIZE_BYTES) {
        Utils.showToast('File đính kèm vượt quá 5MB. Vui lòng chọn file nhỏ hơn.', 'error');
        return;
      }

      try {
        const dataBase64 = await this.readFileAsDataURL(file);
        if (pendingFile && pendingFile.objectUrl) {
          URL.revokeObjectURL(pendingFile.objectUrl);
        }
        pendingFile = {
          fileName: file.name || ('anh-dinh-kem-' + Date.now() + '.png'),
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          dataBase64,
          objectUrl: URL.createObjectURL(file)
        };
        removeExistingFile = false;
        renderFileZone();
      } catch (err) {
        Utils.showToast(err.message || 'Không thể đọc file.', 'error');
      }
    };

    const renderFileZone = () => {
      // Trường hợp 1: Có file mới vừa chọn từ máy (preview trực tiếp từ Blob/DataURL)
      if (pendingFile) {
        const isImg = pendingFile.mimeType.startsWith('image/');
        const isPdf = pendingFile.mimeType === 'application/pdf' || /\.pdf$/i.test(pendingFile.fileName);

        let previewHtml = '';
        if (isImg) {
          previewHtml = `<img class="exp-preview-img" src="${pendingFile.objectUrl}" alt="${Utils.escapeHTML(pendingFile.fileName)}">`;
        } else if (isPdf) {
          previewHtml = `<iframe class="exp-preview-iframe" src="${pendingFile.objectUrl}" title="Xem trước PDF"></iframe>`;
        } else {
          previewHtml = `
            <div class="exp-preview-generic">
              <div class="exp-preview-doc-icon">📄</div>
              <div style="font-weight:700;color:#0f172a;">${Utils.escapeHTML(pendingFile.fileName)}</div>
              <div style="font-size:12px;color:#64748b;margin-top:3px;">${this.formatFileSize(pendingFile.size)} • Sẵn sàng tải lên Google Drive</div>
            </div>
          `;
        }

        fileZoneHost.innerHTML = `
          <div class="exp-file-preview-card">
            <div class="exp-file-preview-bar">
              <div class="exp-file-meta">
                <span class="exp-file-badge new">File mới</span>
                <strong class="exp-file-name" title="${Utils.escapeHTML(pendingFile.fileName)}">${Utils.escapeHTML(pendingFile.fileName)}</strong>
                <span class="exp-file-size">${this.formatFileSize(pendingFile.size)}</span>
              </div>
              <div class="exp-file-actions">
                <button type="button" class="btn btn-outline btn-sm" id="btn-exp-change-file">Thay đổi</button>
                <button type="button" class="btn btn-danger-soft btn-sm" id="btn-exp-remove-file">Xoá file</button>
              </div>
            </div>
            <div class="exp-file-preview-stage">${previewHtml}</div>
            ${existingFileUrl ? `<div class="exp-file-hint-note">File cũ trên Drive sẽ tự động được xoá sau khi bấm <strong>Lưu thay đổi</strong>.</div>` : ''}
          </div>
        `;

        document.getElementById('btn-exp-change-file').onclick = () => fileInput.click();
        document.getElementById('btn-exp-remove-file').onclick = () => {
          if (pendingFile && pendingFile.objectUrl) URL.revokeObjectURL(pendingFile.objectUrl);
          pendingFile = null;
          fileInput.value = '';
          if (existingFileUrl) removeExistingFile = true;
          renderFileZone();
        };
        return;
      }

      // Trường hợp 2: Đang sửa bản ghi đã có sẵn FileDinhKem trên Google Drive
      if (existingFileUrl && !removeExistingFile) {
        fileZoneHost.innerHTML = `
          <div class="exp-file-preview-card">
            <div class="exp-file-preview-bar">
              <div class="exp-file-meta">
                <span class="exp-file-badge saved">Đã lưu trên Drive</span>
                <strong class="exp-file-name">Chứng từ đính kèm hiện tại</strong>
              </div>
              <div class="exp-file-actions">
                <a href="${Utils.escapeHTML(existingFileUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Mở tab mới ↗</a>
                <button type="button" class="btn btn-outline btn-sm" id="btn-exp-change-file">Thay đổi</button>
                <button type="button" class="btn btn-danger-soft btn-sm" id="btn-exp-remove-file">Xoá file</button>
              </div>
            </div>
            <div class="exp-file-preview-stage">
              ${this.buildRemotePreviewHtml(existingFileUrl)}
            </div>
          </div>
        `;

        document.getElementById('btn-exp-change-file').onclick = () => fileInput.click();
        document.getElementById('btn-exp-remove-file').onclick = () => {
          removeExistingFile = true;
          renderFileZone();
        };
        return;
      }

      // Trường hợp 3: Chưa có file đính kèm (hoặc vừa bấm xoá file cũ)
      fileZoneHost.innerHTML = `
        <div class="exp-dropzone" id="exp-file-dropzone" role="button" tabindex="0">
          <div class="exp-dropzone-icon">📎</div>
          <div class="exp-dropzone-title">Bấm chọn file / ảnh hoặc kéo thả vào đây</div>
          <div class="exp-dropzone-sub">Hỗ trợ Ảnh (JPG, PNG, WEBP), PDF, Word, Excel • Tối đa 5MB</div>
          <div class="exp-dropzone-btns">
            <button type="button" class="btn btn-outline btn-sm" id="btn-exp-pick-file">Chọn file từ máy</button>
            ${existingFileUrl && removeExistingFile ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-exp-restore-file">Khôi phục file cũ</button>` : ''}
          </div>
        </div>
        ${existingFileUrl && removeExistingFile ? `<div class="exp-file-hint-note warn">Đã đánh dấu xoá file đính kèm cũ. File trên Drive sẽ bị xoá sau khi bạn bấm <strong>Lưu thay đổi</strong>.</div>` : ''}
      `;

      const dz = document.getElementById('exp-file-dropzone');
      const pickBtn = document.getElementById('btn-exp-pick-file');
      const restoreBtn = document.getElementById('btn-exp-restore-file');

      dz.addEventListener('click', (e) => {
        if (e.target.closest('#btn-exp-restore-file')) return;
        fileInput.click();
      });
      pickBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        fileInput.click();
      });
      if (restoreBtn) {
        restoreBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          removeExistingFile = false;
          renderFileZone();
        });
      }

      dz.addEventListener('dragover', (e) => {
        e.preventDefault();
        dz.classList.add('is-dragover');
      });
      dz.addEventListener('dragleave', () => dz.classList.remove('is-dragover'));
      dz.addEventListener('drop', (e) => {
        e.preventDefault();
        dz.classList.remove('is-dragover');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
          handlePickedFile(e.dataTransfer.files[0]);
        }
      });
    };

    fileInput.addEventListener('change', () => {
      if (fileInput.files && fileInput.files[0]) {
        handlePickedFile(fileInput.files[0]);
      }
    });

    // Cho phép dán ảnh trực tiếp bằng Ctrl+V / Cmd+V khi popup đang mở
    this.activePasteHandler = (e) => {
      if (modal.classList.contains('hidden')) return;
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) {
            e.preventDefault();
            handlePickedFile(blob);
            Utils.showToast('Đã dán hình ảnh từ clipboard.', 'info');
            break;
          }
        }
      }
    };
    document.addEventListener('paste', this.activePasteHandler);

    renderFileZone();

    const delInModalBtn = document.getElementById('btn-exp-del-in-modal');
    if (delInModalBtn && isEdit) {
      delInModalBtn.addEventListener('click', () => {
        closeModal();
        this.confirmDeleteExpense(item);
      });
    }

    document.getElementById('expense-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const soTien = Courts.parseMoneyNumber(amountInp.value);
      const noiDung = descInp.value.trim();

      if (soTien === '' || soTien === null || isNaN(soTien) || soTien < 0) {
        Utils.showToast('Vui lòng nhập Số tiền hợp lệ.', 'error');
        amountInp.focus();
        return;
      }
      if (!noiDung) {
        Utils.showToast('Vui lòng nhập Nội dung thanh toán.', 'error');
        descInp.focus();
        return;
      }

      const submitBtn = document.getElementById('btn-submit-exp');
      submitBtn.disabled = true;
      submitBtn.textContent = pendingFile ? 'Đang tải file & lưu...' : 'Đang lưu...';

      try {
        const expensePayload = {
          MaChiPhiNCC: isEdit ? item.MaChiPhiNCC : '',
          MaSan: currentType === 'court' ? (courtCombo ? courtCombo.getId() : '') : '',
          MaLoaiPhiNCC: currentType === 'fee' ? (feeCombo ? feeCombo.getId() : '') : '',
          NgayGioThanhToan: document.getElementById('exp-ngaygio').value.trim() || this.nowDateTimeVN(),
          SoTien: soTien,
          NoiDung: noiDung,
          TrangThaiThanhToan: currentStatus,
          removeAttachment: removeExistingFile
        };

        if (pendingFile) {
          expensePayload.attachment = {
            fileName: pendingFile.fileName,
            mimeType: pendingFile.mimeType,
            dataBase64: pendingFile.dataBase64
          };
        }

        const res = await SyncUI.run(
          pendingFile ? 'Đang tải file đính kèm & lưu chi phí...' : (isEdit ? 'Đang cập nhật chi phí...' : 'Đang thêm chi phí...'),
          () => API.post('saveExpense', { expense: expensePayload }, { showProgress: false })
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
    const fileNotice = item.FileDinhKem
      ? '<br><span style="color:#64748b;font-size:13px;">File đính kèm trên Google Drive cũng sẽ được xoá tự động.</span>'
      : '';
    Students.showConfirmModal({
      title: 'Xác nhận xoá khoản chi phí',
      message: `Bạn có chắc muốn xoá khoản chi phí <strong>${Utils.escapeHTML(item.MaChiPhiNCC)}</strong> (${this.formatMoney(item.SoTien)})?${fileNotice}`,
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