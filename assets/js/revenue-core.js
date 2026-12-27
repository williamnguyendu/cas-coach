/**
 * revenue-core.js - Khởi tạo phân hệ Doanh thu, 2 Tab chính (Hoá đơn huấn luyện & Ví điện tử học viên),
 * Biểu đồ doanh thu, Lọc học viên (search + suggestion) & Chọn nhiều hoá đơn để Xuất Hoá đơn tổng hợp
 */
const Revenue = {
  activeMainTab: 'invoices',
  rightSubTab: 'Hoá đơn chính thức',
  chartYear: new Date().getFullYear(),
  rightFilterMonth: new Date().getMonth() + 1,
  rightFilterYear: new Date().getFullYear(),
  selectedStudentId: '',
  selectedStudentLabel: '',
  selectedInvoiceIds: new Set(),
  invoices: [],

  formatMoney(val) {
    const n = Number(String(val || '0').replace(/[^\d.-]/g, '')) || 0;
    return n.toLocaleString('vi-VN') + ' ₫';
  },

  pillClass(st) {
    if (st === 'Hoá đơn chính thức') return 'official';
    if (st === 'Đã huỷ') return 'cancelled';
    return 'pending';
  },

  matchesStudentFilter(inv) {
    if (!this.selectedStudentId) return true;
    return inv && inv.MaHocVien === this.selectedStudentId;
  },

  matchesRightMonthFilter(inv) {
    if (!inv || !inv.NgayBooking) return false;
    const parts = String(inv.NgayBooking).trim().split('/');
    if (parts.length !== 3) return false;
    const mm = parseInt(parts[1], 10);
    const yy = parseInt(parts[2], 10);
    return mm === this.rightFilterMonth && yy === this.rightFilterYear;
  },

  renderPage() {
    Layout.setHash('revenue');
    document.getElementById('page-title').textContent = 'Doanh thu';

    const now = new Date();
    this.activeMainTab = 'invoices';
    this.rightFilterMonth = now.getMonth() + 1;
    this.rightFilterYear = now.getFullYear();
    this.selectedStudentId = '';
    this.selectedStudentLabel = '';
    this.selectedInvoiceIds = new Set();
    this.walletsLoaded = false;

    const container = document.getElementById('main-content');
    container.innerHTML = `
      <div class="st-detail-tabs" id="rev-main-tabs">
        <button type="button" class="st-tab-btn active" data-tab="invoices">Hoá đơn huấn luyện</button>
        <button type="button" class="st-tab-btn" data-tab="wallets">Ví điện tử học viên</button>
      </div>

      <!-- TAB 1: HOÁ ĐƠN HUẤN LUYỆN -->
      <div id="rev-tab-invoices">
        <section class="sth-panel rev-chart-card">
          <div class="sth-panel-header">
            <h3>Doanh thu Hoá đơn chính thức theo tháng</h3>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" id="rev-chart-prev" class="icon-btn" style="width:30px;height:30px;">←</button>
              <strong id="rev-chart-year" style="min-width:52px;text-align:center;font-size:14.5px;"></strong>
              <button type="button" id="rev-chart-next" class="icon-btn" style="width:30px;height:30px;">→</button>
            </div>
          </div>
          <div class="sth-panel-body" id="rev-chart-body">
            ${Students.renderInlineLoaderHtml('Đang tải biểu đồ doanh thu...', false)}
          </div>
        </section>

        <!-- THANH LỌC HỌC VIÊN & XUẤT HOÁ ĐƠN TỔNG HỢP -->
        <div class="rev-filter-bar">
          <div class="rev-student-filter-wrap">
            <div class="search-wrap" style="width:100%;">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="rev-student-search" class="search-input" autocomplete="off"
                placeholder="Lọc theo học viên (gõ tên, SĐT hoặc mã HV)...">
              <button type="button" id="btn-clear-rev-student" class="rev-clear-filter-btn hidden" title="Bỏ lọc học viên">✕</button>
            </div>
            <div id="rev-student-suggest" class="rev-suggest-dropdown hidden"></div>
          </div>

          <div class="rev-batch-bar">
            <span id="rev-selected-count" class="rev-selected-badge">Đã chọn: <strong>0</strong></span>
            <button type="button" id="btn-rev-clear-select" class="btn btn-outline btn-sm hidden">Bỏ chọn</button>
            <button type="button" id="btn-rev-export-batch" class="btn btn-primary btn-sm" disabled>
              Xuất Hoá đơn tổng hợp
            </button>
          </div>
        </div>

        <div class="rev-split-grid">
          <!-- CỘT TRÁI: CHỜ KIỂM TRA (HIỂN THỊ TẤT CẢ) -->
          <section class="rev-list-col">
            <div class="rev-col-header">
              <h3>Chờ kiểm tra <span id="rev-cnt-pending" class="code-badge">0</span></h3>
              <button type="button" id="btn-rev-create-inv" class="btn btn-primary btn-sm">+ Thêm hoá đơn</button>
            </div>
            <div id="rev-list-pending" class="rev-inv-list">
              ${Students.renderInlineLoaderHtml('Đang tải hoá đơn chờ kiểm tra...')}
            </div>
          </section>

          <!-- CỘT PHẢI: CHÍNH THỨC & ĐÃ HUỶ (LỌC THEO THÁNG/NĂM) -->
          <section class="rev-list-col">
            <div class="rev-col-header">
              <div class="rev-subtabs" id="rev-right-subtabs">
                <button type="button" class="rev-subtab-btn active" data-st="Hoá đơn chính thức">
                  Chính thức (<span id="rev-cnt-official">0</span>)
                </button>
                <button type="button" class="rev-subtab-btn" data-st="Đã huỷ">
                  Đã huỷ (<span id="rev-cnt-cancelled">0</span>)
                </button>
              </div>

              <div style="display:flex;align-items:center;gap:6px;">
                <button type="button" id="rev-month-prev" class="icon-btn" style="width:28px;height:28px;" title="Tháng trước">←</button>
                <strong id="rev-month-label" style="min-width:96px;text-align:center;font-size:13px;"></strong>
                <button type="button" id="rev-month-next" class="icon-btn" style="width:28px;height:28px;" title="Tháng sau">→</button>
                <button type="button" id="rev-month-now" class="btn btn-outline btn-sm" style="padding:4px 9px;font-size:11.5px;">Tháng này</button>
              </div>
            </div>
            <div id="rev-list-right" class="rev-inv-list">
              ${Students.renderInlineLoaderHtml('Đang tải danh sách hoá đơn...')}
            </div>
          </section>
        </div>
      </div>

      <!-- TAB 2: VÍ ĐIỆN TỬ HỌC VIÊN -->
      <div id="rev-tab-wallets" class="hidden"></div>
    `;

    // Chuyển 2 Tab chính
    document.querySelectorAll('#rev-main-tabs .st-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#rev-main-tabs .st-tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.activeMainTab = btn.dataset.tab;
        document.getElementById('rev-tab-invoices').classList.toggle('hidden', this.activeMainTab !== 'invoices');
        document.getElementById('rev-tab-wallets').classList.toggle('hidden', this.activeMainTab !== 'wallets');
        if (this.activeMainTab === 'wallets' && typeof this.mountWalletsTab === 'function') {
          this.mountWalletsTab();
        }
      });
    });

    // Chuyển Sub-tab bên phải
    document.querySelectorAll('#rev-right-subtabs .rev-subtab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#rev-right-subtabs .rev-subtab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.rightSubTab = btn.dataset.st;
        this.renderRightList();
      });
    });

    // Chuyển tháng cột phải
    document.getElementById('rev-month-prev').addEventListener('click', () => {
      this.rightFilterMonth--;
      if (this.rightFilterMonth < 1) { this.rightFilterMonth = 12; this.rightFilterYear--; }
      this.renderRightSection();
    });
    document.getElementById('rev-month-next').addEventListener('click', () => {
      this.rightFilterMonth++;
      if (this.rightFilterMonth > 12) { this.rightFilterMonth = 1; this.rightFilterYear++; }
      this.renderRightSection();
    });
    document.getElementById('rev-month-now').addEventListener('click', () => {
      const d = new Date();
      this.rightFilterMonth = d.getMonth() + 1;
      this.rightFilterYear = d.getFullYear();
      this.renderRightSection();
    });

    // Chuyển năm biểu đồ
    document.getElementById('rev-chart-prev').addEventListener('click', () => {
      this.chartYear--;
      this.renderRevenueChart();
    });
    document.getElementById('rev-chart-next').addEventListener('click', () => {
      this.chartYear++;
      this.renderRevenueChart();
    });

    document.getElementById('btn-rev-create-inv').addEventListener('click', () => {
      this.openCreateInvoiceModal();
    });

    // Thanh chọn nhiều & Xuất hoá đơn tổng hợp
    document.getElementById('btn-rev-clear-select').addEventListener('click', () => {
      this.selectedInvoiceIds.clear();
      this.updateBatchToolbar();
      this.renderAllViews();
    });

    document.getElementById('btn-rev-export-batch').addEventListener('click', () => {
      const ids = Array.from(this.selectedInvoiceIds);
      if (!ids.length) return;
      this.openBatchInvoiceExportPreview(ids);
    });

    this.bindStudentFilterEvents();
    this.updateRightMonthLabel();
    this.updateBatchToolbar();
    this.fetchInvoices();
  },

  /* =========================================================
     TÌM KIẾM & GỢI Ý LỌC THEO HỌC VIÊN (MaHocVien)
  ========================================================= */
  getUniqueStudentsFromInvoices() {
    const map = {};
    this.invoices.forEach(inv => {
      if (!inv.MaHocVien || map[inv.MaHocVien]) return;
      map[inv.MaHocVien] = {
        MaHocVien: inv.MaHocVien,
        TenHocVien: inv.TenHocVien || inv.MaHocVien,
        SoDienThoai: inv.SoDienThoai || ''
      };
    });
    return Object.values(map).sort((a, b) => String(a.TenHocVien).localeCompare(String(b.TenHocVien), 'vi'));
  },

  bindStudentFilterEvents() {
    const input = document.getElementById('rev-student-search');
    const dropdown = document.getElementById('rev-student-suggest');
    const clearBtn = document.getElementById('btn-clear-rev-student');
    if (!input || !dropdown || !clearBtn) return;

    const renderSuggestions = (kw = '') => {
      const allStudents = this.getUniqueStudentsFromInvoices();
      const q = Students.normalizeVN(kw);
      const filtered = q
        ? allStudents.filter(s => Students.normalizeVN(`${s.TenHocVien} ${s.SoDienThoai} ${s.MaHocVien}`).includes(q))
        : allStudents;

      if (!filtered.length) {
        dropdown.innerHTML = `<div class="rev-suggest-empty">Không tìm thấy học viên phù hợp</div>`;
        dropdown.classList.remove('hidden');
        return;
      }

      dropdown.innerHTML = filtered.slice(0, 30).map(s => `
        <button type="button" class="rev-suggest-item ${s.MaHocVien === this.selectedStudentId ? 'active' : ''}" data-id="${Utils.escapeHTML(s.MaHocVien)}">
          <div>
            <strong>${Utils.escapeHTML(s.TenHocVien)}</strong>
            <span style="color:#64748b;font-size:12px;"> • ${Utils.escapeHTML(s.SoDienThoai || '—')}</span>
          </div>
          <span class="code-badge">${Utils.escapeHTML(s.MaHocVien)}</span>
        </button>
      `).join('');

      dropdown.querySelectorAll('.rev-suggest-item').forEach(btn => {
        btn.addEventListener('mousedown', (e) => {
          e.preventDefault();
          const st = allStudents.find(x => x.MaHocVien === btn.dataset.id);
          if (!st) return;
          this.selectedStudentId = st.MaHocVien;
          this.selectedStudentLabel = `${st.TenHocVien} (${st.MaHocVien})`;
          input.value = this.selectedStudentLabel;
          clearBtn.classList.remove('hidden');
          dropdown.classList.add('hidden');
          this.renderAllViews();
        });
      });

      dropdown.classList.remove('hidden');
    };

    input.addEventListener('focus', () => renderSuggestions(input.value === this.selectedStudentLabel ? '' : input.value));
    input.addEventListener('click', () => renderSuggestions(input.value === this.selectedStudentLabel ? '' : input.value));
    input.addEventListener('input', () => {
      const val = input.value.trim();
      if (!val && this.selectedStudentId) {
        this.selectedStudentId = '';
        this.selectedStudentLabel = '';
        clearBtn.classList.add('hidden');
        this.renderAllViews();
      }
      renderSuggestions(val);
    });
    input.addEventListener('blur', () => {
      setTimeout(() => dropdown.classList.add('hidden'), 150);
    });

    clearBtn.addEventListener('click', () => {
      this.selectedStudentId = '';
      this.selectedStudentLabel = '';
      input.value = '';
      clearBtn.classList.add('hidden');
      dropdown.classList.add('hidden');
      this.renderAllViews();
    });
  },

  updateBatchToolbar() {
    const count = this.selectedInvoiceIds.size;
    const badge = document.getElementById('rev-selected-count');
    const clearBtn = document.getElementById('btn-rev-clear-select');
    const exportBtn = document.getElementById('btn-rev-export-batch');
    if (badge) badge.innerHTML = `Đã chọn: <strong>${count}</strong>`;
    if (clearBtn) clearBtn.classList.toggle('hidden', count === 0);
    if (exportBtn) exportBtn.disabled = count === 0;
  },

  updateRightMonthLabel() {
    const lbl = document.getElementById('rev-month-label');
    if (lbl) {
      lbl.textContent = `Tháng ${String(this.rightFilterMonth).padStart(2, '0')}/${this.rightFilterYear}`;
    }
  },

  async fetchInvoices(flashId = '', flashType = '') {
    try {
      const res = await API.post('listInvoices', {});
      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải danh sách hoá đơn.', 'error');
        return;
      }

      this.invoices = (res.data && res.data.items) || [];
      this.renderAllViews(flashId, flashType);
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
    }
  },

  renderAllViews(flashId = '', flashType = '') {
    const pending = this.invoices.filter(x => x.TrangThaiHoaDon === 'Chờ kiểm tra' && this.matchesStudentFilter(x));
    const cP = document.getElementById('rev-cnt-pending');
    if (cP) cP.textContent = String(pending.length);
    this.renderListInto('rev-list-pending', pending, 'Không có hoá đơn nào đang chờ kiểm tra.', flashId, flashType);

    this.renderRightSection(flashId, flashType);
    this.renderRevenueChart();
  },

  renderRightSection(flashId = '', flashType = '') {
    this.updateRightMonthLabel();
    const officialInMonth = this.invoices.filter(x =>
      x.TrangThaiHoaDon === 'Hoá đơn chính thức' && this.matchesRightMonthFilter(x) && this.matchesStudentFilter(x)
    );
    const cancelledInMonth = this.invoices.filter(x =>
      x.TrangThaiHoaDon === 'Đã huỷ' && this.matchesRightMonthFilter(x) && this.matchesStudentFilter(x)
    );

    const cO = document.getElementById('rev-cnt-official');
    const cC = document.getElementById('rev-cnt-cancelled');
    if (cO) cO.textContent = String(officialInMonth.length);
    if (cC) cC.textContent = String(cancelledInMonth.length);

    this.renderRightList(flashId, flashType);
  },

  renderRightList(flashId = '', flashType = '') {
    const list = this.invoices.filter(x =>
      x.TrangThaiHoaDon === this.rightSubTab && this.matchesRightMonthFilter(x) && this.matchesStudentFilter(x)
    );
    const mStr = `${String(this.rightFilterMonth).padStart(2, '0')}/${this.rightFilterYear}`;
    const emptyMsg = this.rightSubTab === 'Hoá đơn chính thức'
      ? `Không có hoá đơn chính thức nào trong tháng ${mStr}.`
      : `Không có hoá đơn đã huỷ nào trong tháng ${mStr}.`;
    this.renderListInto('rev-list-right', list, emptyMsg, flashId, flashType);
  },

  renderListInto(containerId, list, emptyMsg, flashId, flashType) {
    const host = document.getElementById(containerId);
    if (!host) return;

    if (!list.length) {
      host.innerHTML = `<div style="text-align:center;padding:36px;color:#64748b;">${Utils.escapeHTML(emptyMsg)}</div>`;
      return;
    }

    host.innerHTML = '';
    list.forEach(inv => {
      const isChecked = this.selectedInvoiceIds.has(inv.MaHoaDon);
      const el = document.createElement('div');
      el.className = `rev-inv-item ${isChecked ? 'is-selected' : ''}`;
      el.dataset.invId = inv.MaHoaDon;
      el.innerHTML = `
        <div class="rev-inv-top">
          <div style="display:flex;align-items:center;gap:10px;">
            <input type="checkbox" class="rev-inv-check" ${isChecked ? 'checked' : ''} title="Chọn để xuất hoá đơn tổng hợp">
            <span class="code-badge">${Utils.escapeHTML(inv.MaHoaDon)}</span>
          </div>
          <span class="rev-pill ${this.pillClass(inv.TrangThaiHoaDon)}">${Utils.escapeHTML(inv.TrangThaiHoaDon)}</span>
        </div>
        <div class="rev-inv-student">
          ${Utils.escapeHTML(inv.TenHocVien)}
          <span style="font-weight:500;color:#64748b;font-size:13px;"> • ${Utils.escapeHTML(inv.SoDienThoai)}</span>
        </div>
        <div class="rev-inv-time">
          Ngày tập: <strong>${Utils.escapeHTML(inv.NgayBooking || '—')}</strong>
          (${Utils.escapeHTML(inv.TuGio || '--:--')} – ${Utils.escapeHTML(inv.DenGio || '--:--')})
        </div>
        <div class="rev-inv-money-row">
          <span>Cần TT: <strong>${this.formatMoney(inv.SoTienCanThanhToan)}</strong> • Giảm: <strong>${this.formatMoney(inv.GiamGia)}</strong></span>
          <span class="rev-inv-final">${this.formatMoney(inv.SoTienConThanhToan)}</span>
        </div>
      `;

      const cb = el.querySelector('.rev-inv-check');
      cb.addEventListener('click', (e) => e.stopPropagation());
      cb.addEventListener('change', () => {
        if (cb.checked) {
          this.selectedInvoiceIds.add(inv.MaHoaDon);
          el.classList.add('is-selected');
        } else {
          this.selectedInvoiceIds.delete(inv.MaHoaDon);
          el.classList.remove('is-selected');
        }
        this.updateBatchToolbar();
      });

      el.addEventListener('click', () => this.openInvoiceModal(inv.MaHoaDon));
      host.appendChild(el);

      if (flashId && inv.MaHoaDon === flashId) {
        if (flashType === 'added') SyncUI.flashAdded(el);
        else if (flashType === 'updated') SyncUI.flashUpdated(el);
      }
    });
  },

  renderRevenueChart() {
    const yearEl = document.getElementById('rev-chart-year');
    const bodyEl = document.getElementById('rev-chart-body');
    if (!yearEl || !bodyEl) return;

    yearEl.textContent = String(this.chartYear);
    const monthly = new Array(12).fill(0);

    this.invoices.forEach(inv => {
      if (inv.TrangThaiHoaDon !== 'Hoá đơn chính thức' || !inv.NgayBooking) return;
      if (!this.matchesStudentFilter(inv)) return;
      const parts = inv.NgayBooking.split('/');
      if (parts.length !== 3) return;
      const mm = parseInt(parts[1], 10);
      const yy = parseInt(parts[2], 10);
      if (yy === this.chartYear && mm >= 1 && mm <= 12) {
        monthly[mm - 1] += Number(inv.SoTienConThanhToan) || 0;
      }
    });

    const totalYear = monthly.reduce((s, v) => s + v, 0);
    const maxVal = Math.max(1000000, ...monthly);
    const yMax = Math.ceil(maxVal / 1000000) * 1000000;

    const W = 760, H = 225;
    const padL = 62, padR = 22, padT = 24, padB = 30;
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
      const v = yMax * ratio;
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="3 3" />
        <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#64748b">${fmtShort(v)}</text>
      `;
    }).join('');

    const pointsHtml = pts.map(p => `
      <g>
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="#ffffff" stroke="#16a34a" stroke-width="2.5">
          <title>Tháng ${p.label.slice(1)}/${this.chartYear}: ${this.formatMoney(p.val)}</title>
        </circle>
        ${p.val > 0 ? `<text x="${p.x.toFixed(1)}" y="${(p.y - 9).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#15803d">${fmtShort(p.val)}</text>` : ''}
        <text x="${p.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#475569">${p.label}</text>
      </g>
    `).join('');

    bodyEl.innerHTML = `
      <div class="sth-chart-summary">
        <span>Tổng doanh thu hoá đơn chính thức năm <strong>${this.chartYear}</strong>${this.selectedStudentLabel ? ' (' + Utils.escapeHTML(this.selectedStudentLabel) + ')' : ''}:</span>
        <strong style="font-size:18px;color:#15803d;">${this.formatMoney(totalYear)}</strong>
      </div>
      <div class="sth-chart-wrap">
        <svg class="sth-chart-svg" viewBox="0 0 ${W} ${H}">
          <defs>
            <linearGradient id="revAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#22c55e" stop-opacity="0.28"/>
              <stop offset="100%" stop-color="#22c55e" stop-opacity="0.02"/>
            </linearGradient>
          </defs>
          ${gridLines}
          <path d="${areaPath}" fill="url(#revAreaGrad)" />
          <path d="${linePath}" fill="none" stroke="#16a34a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
          ${pointsHtml}
        </svg>
      </div>
    `;
  }
};