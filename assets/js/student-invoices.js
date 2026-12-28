/**
 * student-invoices.js - Tab "Hoá đơn huấn luyện" trong trang Chi tiết học viên
 * - Biểu đồ doanh thu (Hoá đơn chính thức, theo SoTienConThanhToan) của học viên theo Năm (mặc định năm hiện tại)
 * - Danh sách hoá đơn của học viên theo Tháng (mặc định tháng hiện tại), lọc trạng thái
 * - Thao tác đầy đủ tại chỗ: Thêm mới (chỉ hiện buổi tập của học viên này), Xem/Sửa, Xác nhận, Huỷ, Xuất tổng hợp & Chia sẻ link
 */
const StudentInvoices = {
  maHocVien: '',
  studentInfo: null,
  invoices: [],
  loaded: false,
  filterMonth: new Date().getMonth() + 1,
  filterYear: new Date().getFullYear(),
  statusFilter: '', // '' | 'Chờ kiểm tra' | 'Hoá đơn chính thức' | 'Đã huỷ'
  chartYear: new Date().getFullYear(),
  selectedIds: new Set(),
  onWalletDeducted: null,

  parseDateParts(dateStr) {
    const parts = String(dateStr || '').trim().split('/');
    if (parts.length !== 3) return null;
    const dd = parseInt(parts[0], 10);
    const mm = parseInt(parts[1], 10);
    const yy = parseInt(parts[2], 10);
    if (isNaN(dd) || isNaN(mm) || isNaN(yy)) return null;
    return { dd, mm, yy };
  },

  matchesMonth(inv) {
    const p = this.parseDateParts(inv && inv.NgayBooking);
    if (!p) return false;
    return p.mm === this.filterMonth && p.yy === this.filterYear;
  },

  formatMoney(val) {
    if (typeof Revenue !== 'undefined' && typeof Revenue.formatMoney === 'function') {
      return Revenue.formatMoney(val);
    }
    const n = Number(String(val || '0').replace(/[^\d.-]/g, '')) || 0;
    return n.toLocaleString('vi-VN') + ' ₫';
  },

  pillClass(st) {
    if (typeof Revenue !== 'undefined' && typeof Revenue.pillClass === 'function') {
      return Revenue.pillClass(st);
    }
    if (st === 'Hoá đơn chính thức') return 'official';
    if (st === 'Đã huỷ') return 'cancelled';
    return 'pending';
  },

  /* =========================================================
     1. KHỞI TẠO & TẢI DỮ LIỆU TAB HOÁ ĐƠN HUẤN LUYỆN
  ========================================================= */
  async mountTab(maHocVien, studentInfo = null, callbacks = {}) {
    const host = document.getElementById('student-invoices-host');
    if (!host) return;

    if (studentInfo) this.studentInfo = studentInfo;
    this.onWalletDeducted = (callbacks && typeof callbacks.onWalletDeducted === 'function')
      ? callbacks.onWalletDeducted
      : null;

    if (this.loaded && this.maHocVien === maHocVien) {
      return;
    }

    const now = new Date();
    this.maHocVien = maHocVien;
    this.invoices = [];
    this.loaded = false;
    this.filterMonth = now.getMonth() + 1;
    this.filterYear = now.getFullYear();
    this.statusFilter = '';
    this.chartYear = now.getFullYear();
    this.selectedIds = new Set();

    host.innerHTML = `<div class="panel-card">${Students.renderInlineLoaderHtml('Đang tải danh sách hoá đơn huấn luyện của học viên...')}</div>`;

    await this.fetchInvoices(false);
    this.loaded = true;
    this.renderShell(host);
  },

  async fetchInvoices(shouldRender = true, flashId = '', flashType = '') {
    try {
      const res = await API.post('listInvoices', {}, { showProgress: false });
      if (!res || !res.success) {
        Utils.showToast((res && res.message) || 'Không thể tải danh sách hoá đơn.', 'error');
        return;
      }

      const allItems = (res.data && res.data.items) || [];
      this.invoices = allItems.filter(inv => inv.MaHocVien === this.maHocVien);

      // Giữ lại các checkbox ID vẫn tồn tại
      const validSet = new Set(this.invoices.map(x => x.MaHoaDon));
      Array.from(this.selectedIds).forEach(id => {
        if (!validSet.has(id)) this.selectedIds.delete(id);
      });

      if (shouldRender) {
        this.renderAllViews(flashId, flashType);
      }
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
    }
  },

  /* =========================================================
     2. DỰNG KHUNG GIAO DIỆN TAB HOÁ ĐƠN HUẤN LUYỆN
  ========================================================= */
  renderShell(host) {
    host.innerHTML = `
      <!-- BIỂU ĐỒ DOANH THU HOÁ ĐƠN CHÍNH THỨC THEO NĂM -->
      <section class="sth-panel rev-chart-card">
        <div class="sth-panel-header">
          <h3>Biểu đồ doanh thu (Hoá đơn chính thức) theo năm</h3>
          <div style="display:flex;align-items:center;gap:6px;">
            <button type="button" id="sti-chart-prev" class="icon-btn" style="width:30px;height:30px;" title="Năm trước">←</button>
            <strong id="sti-chart-year" style="min-width:52px;text-align:center;font-size:14.5px;"></strong>
            <button type="button" id="sti-chart-next" class="icon-btn" style="width:30px;height:30px;" title="Năm sau">→</button>
          </div>
        </div>
        <div class="sth-panel-body" id="sti-chart-body"></div>
      </section>

      <!-- DANH SÁCH HOÁ ĐƠN THEO THÁNG -->
      <section class="rev-list-col">
        <div class="rev-col-header">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <h3>Hoá đơn huấn luyện theo tháng</h3>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" id="sti-month-prev" class="icon-btn" style="width:28px;height:28px;" title="Tháng trước">←</button>
              <strong id="sti-month-label" style="min-width:102px;text-align:center;font-size:13.5px;"></strong>
              <button type="button" id="sti-month-next" class="icon-btn" style="width:28px;height:28px;" title="Tháng sau">→</button>
              <button type="button" id="sti-month-now" class="btn btn-outline btn-sm" style="padding:4px 9px;font-size:11.5px;">Tháng này</button>
            </div>
          </div>

          <button type="button" id="btn-sti-create-inv" class="btn btn-primary btn-sm">+ Thêm hoá đơn</button>
        </div>

        <!-- BỘ LỌC TRẠNG THÁI & THANH CHỌN NHIỀU -->
        <div class="sti-toolbar">
          <div class="status-segment" id="sti-status-segment" role="group" aria-label="Lọc trạng thái hoá đơn">
            <button type="button" class="seg-btn active" data-st="">
              <span>Tất cả (<span id="sti-cnt-all">0</span>)</span>
            </button>
            <button type="button" class="seg-btn" data-st="Chờ kiểm tra">
              <span>Chờ kiểm tra (<span id="sti-cnt-pending">0</span>)</span>
            </button>
            <button type="button" class="seg-btn" data-st="Hoá đơn chính thức">
              <span>Chính thức (<span id="sti-cnt-official">0</span>)</span>
            </button>
            <button type="button" class="seg-btn" data-st="Đã huỷ">
              <span>Đã huỷ (<span id="sti-cnt-cancelled">0</span>)</span>
            </button>
          </div>

          <div class="rev-batch-bar">
            <label class="sti-select-all">
              <input type="checkbox" id="sti-check-all" class="rev-inv-check">
              <span>Chọn tất cả</span>
            </label>
            <span id="sti-selected-count" class="rev-selected-badge">Đã chọn: <strong>0</strong></span>
            <button type="button" id="btn-sti-clear-select" class="btn btn-outline btn-sm hidden">Bỏ chọn</button>
            <button type="button" id="btn-sti-share-batch" class="btn btn-outline btn-sm" disabled>Chia sẻ link</button>
            <button type="button" id="btn-sti-export-batch" class="btn btn-primary btn-sm" disabled>Xuất Hoá đơn tổng hợp</button>
          </div>
        </div>

        <!-- TÓM TẮT DOANH THU TRONG THÁNG -->
        <div id="sti-month-summary" class="sti-month-summary"></div>

        <!-- DANH SÁCH HOÁ ĐƠN -->
        <div id="sti-inv-list" class="rev-inv-list"></div>
      </section>
    `;

    // Chuyển năm biểu đồ
    document.getElementById('sti-chart-prev').addEventListener('click', () => {
      this.chartYear--;
      this.renderChart();
    });
    document.getElementById('sti-chart-next').addEventListener('click', () => {
      this.chartYear++;
      this.renderChart();
    });

    // Chuyển tháng danh sách hoá đơn
    document.getElementById('sti-month-prev').addEventListener('click', () => {
      this.filterMonth--;
      if (this.filterMonth < 1) { this.filterMonth = 12; this.filterYear--; }
      this.renderListSection();
    });
    document.getElementById('sti-month-next').addEventListener('click', () => {
      this.filterMonth++;
      if (this.filterMonth > 12) { this.filterMonth = 1; this.filterYear++; }
      this.renderListSection();
    });
    document.getElementById('sti-month-now').addEventListener('click', () => {
      const d = new Date();
      this.filterMonth = d.getMonth() + 1;
      this.filterYear = d.getFullYear();
      this.renderListSection();
    });

    // Lọc trạng thái
    document.querySelectorAll('#sti-status-segment .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#sti-status-segment .seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.statusFilter = btn.dataset.st;
        this.renderListSection();
      });
    });

    // Thêm mới hoá đơn (chỉ lọc buổi tập của học viên hiện tại)
    document.getElementById('btn-sti-create-inv').addEventListener('click', () => {
      if (typeof Revenue === 'undefined' || typeof Revenue.openCreateInvoiceModal !== 'function') return;
      Revenue.openCreateInvoiceModal({
        maHocVien: this.maHocVien,
        tenHocVien: (this.studentInfo && this.studentInfo.TenHocVien) || this.maHocVien,
        onCreated: async (newMaHoaDon) => {
          await this.fetchInvoices(false);
          const created = this.invoices.find(x => x.MaHoaDon === newMaHoaDon);
          if (created) {
            const p = this.parseDateParts(created.NgayBooking);
            if (p) {
              this.filterMonth = p.mm;
              this.filterYear = p.yy;
            }
          }
          // Đặt bộ lọc về Tất cả để thấy ngay hoá đơn vừa tạo
          this.statusFilter = '';
          document.querySelectorAll('#sti-status-segment .seg-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.st === '');
          });
          this.renderAllViews(newMaHoaDon, 'added');
        },
        onInvoiceChange: (info) => this.handleInvoiceChanged(info)
      });
    });

    // Chọn tất cả hoá đơn đang hiển thị trong tháng
    document.getElementById('sti-check-all').addEventListener('change', (e) => {
      const visible = this.getVisibleMonthInvoices();
      if (e.target.checked) {
        visible.forEach(inv => this.selectedIds.add(inv.MaHoaDon));
      } else {
        visible.forEach(inv => this.selectedIds.delete(inv.MaHoaDon));
      }
      this.renderListSection();
    });

    // Bỏ chọn tất cả
    document.getElementById('btn-sti-clear-select').addEventListener('click', () => {
      this.selectedIds.clear();
      this.renderListSection();
    });

    // Chia sẻ link các hoá đơn đã chọn
    document.getElementById('btn-sti-share-batch').addEventListener('click', () => {
      const ids = Array.from(this.selectedIds);
      if (!ids.length) return;
      if (typeof Revenue !== 'undefined' && typeof Revenue.openShareInvoiceModal === 'function') {
        Revenue.openShareInvoiceModal(ids, ids.length > 1 ? 'batch' : 'single', false);
      }
    });

    // Xuất Hoá đơn tổng hợp
    document.getElementById('btn-sti-export-batch').addEventListener('click', () => {
      const ids = Array.from(this.selectedIds);
      if (!ids.length) return;
      if (typeof Revenue !== 'undefined' && typeof Revenue.openBatchInvoiceExportPreview === 'function') {
        Revenue.openBatchInvoiceExportPreview(ids);
      }
    });

    this.renderAllViews();
  },

  /* =========================================================
     3. ĐỒNG BỘ TẠI CHỖ KHI SỬA / XÁC NHẬN / HUỶ HOÁ ĐƠN
  ========================================================= */
  handleInvoiceChanged(info) {
    if (!info || !info.maHoaDon) return;
    const found = this.invoices.find(x => x.MaHoaDon === info.maHoaDon);

    if (info.action === 'cancelled') {
      if (found) found.TrangThaiHoaDon = 'Đã huỷ';
      this.renderAllViews(info.maHoaDon, 'updated');
      return;
    }

    if (info.action === 'saved') {
      if (found && info.data) {
        Object.assign(found, info.data);
      }
      this.renderAllViews(info.maHoaDon, 'updated');

      if (info.confirmOfficial && info.data) {
        const deducted = Number(String(info.data.SoTienConThanhToan || '0').replace(/[^\d.-]/g, '')) || 0;
        if (deducted > 0 && typeof this.onWalletDeducted === 'function') {
          this.onWalletDeducted(deducted);
        }
      }
    }
  },

  renderAllViews(flashId = '', flashType = '') {
    this.renderChart();
    this.renderListSection(flashId, flashType);
  },

  getVisibleMonthInvoices() {
    const inMonth = this.invoices.filter(inv => this.matchesMonth(inv));
    if (!this.statusFilter) return inMonth;
    return inMonth.filter(inv => inv.TrangThaiHoaDon === this.statusFilter);
  },

  /* =========================================================
     4. RENDER DANH SÁCH HOÁ ĐƠN THEO THÁNG & TÓM TẮT
  ========================================================= */
  renderListSection(flashId = '', flashType = '') {
    const mLbl = document.getElementById('sti-month-label');
    if (mLbl) {
      mLbl.textContent = `Tháng ${String(this.filterMonth).padStart(2, '0')}/${this.filterYear}`;
    }

    const inMonth = this.invoices.filter(inv => this.matchesMonth(inv));
    const pendingList = inMonth.filter(x => x.TrangThaiHoaDon === 'Chờ kiểm tra');
    const officialList = inMonth.filter(x => x.TrangThaiHoaDon === 'Hoá đơn chính thức');
    const cancelledList = inMonth.filter(x => x.TrangThaiHoaDon === 'Đã huỷ');

    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = String(val); };
    setTxt('sti-cnt-all', inMonth.length);
    setTxt('sti-cnt-pending', pendingList.length);
    setTxt('sti-cnt-official', officialList.length);
    setTxt('sti-cnt-cancelled', cancelledList.length);

    const officialSum = officialList.reduce((s, x) => s + (Number(x.SoTienConThanhToan) || 0), 0);
    const pendingSum = pendingList.reduce((s, x) => s + (Number(x.SoTienConThanhToan) || 0), 0);

    const sumBar = document.getElementById('sti-month-summary');
    if (sumBar) {
      sumBar.innerHTML = `
        <span>Tổng tháng <strong>${String(this.filterMonth).padStart(2, '0')}/${this.filterYear}</strong>: <strong>${inMonth.length}</strong> hoá đơn</span>
        <span>Chính thức: <strong style="color:#15803d;">${this.formatMoney(officialSum)}</strong> (${officialList.length})</span>
        <span>Chờ kiểm tra: <strong style="color:#b45309;">${this.formatMoney(pendingSum)}</strong> (${pendingList.length})</span>
      `;
    }

    const visible = this.getVisibleMonthInvoices();
    this.updateBatchToolbar(visible);

    const listHost = document.getElementById('sti-inv-list');
    if (!listHost) return;

    if (!visible.length) {
      const mStr = `${String(this.filterMonth).padStart(2, '0')}/${this.filterYear}`;
      const stTxt = this.statusFilter ? ` ở trạng thái "${this.statusFilter}"` : '';
      listHost.innerHTML = `<div style="text-align:center;padding:38px;color:#64748b;">Không có hoá đơn huấn luyện nào${Utils.escapeHTML(stTxt)} trong tháng ${Utils.escapeHTML(mStr)}.</div>`;
      return;
    }

    listHost.innerHTML = '';
    visible.forEach(inv => {
      const isChecked = this.selectedIds.has(inv.MaHoaDon);
      const el = document.createElement('div');
      el.className = `rev-inv-item ${isChecked ? 'is-selected' : ''}`;
      el.dataset.invId = inv.MaHoaDon;
      el.innerHTML = `
        <div class="rev-inv-top">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <input type="checkbox" class="rev-inv-check" ${isChecked ? 'checked' : ''} title="Chọn để xuất hoá đơn tổng hợp hoặc chia sẻ link">
            <span class="code-badge">${Utils.escapeHTML(inv.MaHoaDon)}</span>
            ${inv.MaBooking ? `<span style="font-size:12px;color:#64748b;">Booking: <strong>${Utils.escapeHTML(inv.MaBooking)}</strong></span>` : ''}
          </div>
          <span class="rev-pill ${this.pillClass(inv.TrangThaiHoaDon)}">${Utils.escapeHTML(inv.TrangThaiHoaDon)}</span>
        </div>
        <div class="rev-inv-time">
          Ngày tập: <strong>${Utils.escapeHTML(inv.NgayBooking || '—')}</strong>
          (${Utils.escapeHTML(inv.TuGio || '--:--')} – ${Utils.escapeHTML(inv.DenGio || '--:--')}${inv.ThoiLuong ? ' • ' + Utils.escapeHTML(inv.ThoiLuong) + 'h' : ''})
          ${inv.TenSan && inv.TenSan !== '—' ? ` • Sân: <strong>${Utils.escapeHTML(inv.TenSan)}</strong>` : ''}
        </div>
        <div class="rev-inv-money-row">
          <span>Cần TT: <strong>${this.formatMoney(inv.SoTienCanThanhToan)}</strong> • Giảm giá: <strong>${this.formatMoney(inv.GiamGia)}</strong></span>
          <span class="rev-inv-final">${this.formatMoney(inv.SoTienConThanhToan)}</span>
        </div>
      `;

      const cb = el.querySelector('.rev-inv-check');
      cb.addEventListener('click', (e) => e.stopPropagation());
      cb.addEventListener('change', () => {
        if (cb.checked) {
          this.selectedIds.add(inv.MaHoaDon);
          el.classList.add('is-selected');
        } else {
          this.selectedIds.delete(inv.MaHoaDon);
          el.classList.remove('is-selected');
        }
        this.updateBatchToolbar(visible);
      });

      el.addEventListener('click', () => {
        if (typeof Revenue !== 'undefined' && typeof Revenue.openInvoiceModal === 'function') {
          Revenue.openInvoiceModal(inv.MaHoaDon, {
            onChange: (info) => this.handleInvoiceChanged(info)
          });
        }
      });

      listHost.appendChild(el);

      if (flashId && inv.MaHoaDon === flashId) {
        if (flashType === 'added') SyncUI.flashAdded(el);
        else if (flashType === 'updated') SyncUI.flashUpdated(el);
      }
    });
  },

  updateBatchToolbar(visibleList = null) {
    const count = this.selectedIds.size;
    const badge = document.getElementById('sti-selected-count');
    const clearBtn = document.getElementById('btn-sti-clear-select');
    const shareBtn = document.getElementById('btn-sti-share-batch');
    const exportBtn = document.getElementById('btn-sti-export-batch');
    const checkAll = document.getElementById('sti-check-all');

    if (badge) badge.innerHTML = `Đã chọn: <strong>${count}</strong>`;
    if (clearBtn) clearBtn.classList.toggle('hidden', count === 0);
    if (shareBtn) shareBtn.disabled = count === 0;
    if (exportBtn) exportBtn.disabled = count === 0;

    if (checkAll) {
      const list = visibleList || this.getVisibleMonthInvoices();
      if (!list.length) {
        checkAll.checked = false;
        checkAll.indeterminate = false;
        checkAll.disabled = true;
      } else {
        checkAll.disabled = false;
        const checkedInVisible = list.filter(x => this.selectedIds.has(x.MaHoaDon)).length;
        checkAll.checked = checkedInVisible === list.length;
        checkAll.indeterminate = checkedInVisible > 0 && checkedInVisible < list.length;
      }
    }
  },

  /* =========================================================
     5. BIỂU ĐỒ DOANH THU (HOÁ ĐƠN CHÍNH THỨC) THEO NĂM
  ========================================================= */
  renderChart() {
    const yearEl = document.getElementById('sti-chart-year');
    const bodyEl = document.getElementById('sti-chart-body');
    if (!yearEl || !bodyEl) return;

    yearEl.textContent = String(this.chartYear);
    const monthly = new Array(12).fill(0);
    let officialCountYear = 0;

    this.invoices.forEach(inv => {
      if (inv.TrangThaiHoaDon !== 'Hoá đơn chính thức' || !inv.NgayBooking) return;
      const p = this.parseDateParts(inv.NgayBooking);
      if (!p) return;
      if (p.yy === this.chartYear && p.mm >= 1 && p.mm <= 12) {
        monthly[p.mm - 1] += Number(inv.SoTienConThanhToan) || 0;
        officialCountYear++;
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
      month: i + 1,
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
      <g class="sti-chart-pt" data-month="${p.month}" style="cursor:pointer;">
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.8" fill="#ffffff" stroke="#16a34a" stroke-width="2.5">
          <title>Tháng ${p.month}/${this.chartYear}: ${this.formatMoney(p.val)} (Bấm để xem hoá đơn tháng này)</title>
        </circle>
        ${p.val > 0 ? `<text x="${p.x.toFixed(1)}" y="${(p.y - 9).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#15803d">${fmtShort(p.val)}</text>` : ''}
        <text x="${p.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#475569">${p.label}</text>
      </g>
    `).join('');

    bodyEl.innerHTML = `
      <div class="sth-chart-summary">
        <span>Tổng doanh thu hoá đơn chính thức năm <strong>${this.chartYear}</strong> (${officialCountYear} hoá đơn):</span>
        <strong style="font-size:18px;color:#15803d;">${this.formatMoney(totalYear)}</strong>
      </div>
      <div class="sth-chart-wrap">
        <svg class="sth-chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ doanh thu học viên theo năm">
          <defs>
            <linearGradient id="stiAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#22c55e" stop-opacity="0.28"/>
              <stop offset="100%" stop-color="#22c55e" stop-opacity="0.02"/>
            </linearGradient>
          </defs>
          ${gridLines}
          <path d="${areaPath}" fill="url(#stiAreaGrad)" />
          <path d="${linePath}" fill="none" stroke="#16a34a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
          ${pointsHtml}
        </svg>
      </div>
    `;

    // Bấm vào điểm tháng trên biểu đồ -> nhảy nhanh danh sách hoá đơn bên dưới về tháng đó
    bodyEl.querySelectorAll('.sti-chart-pt').forEach(g => {
      g.addEventListener('click', () => {
        this.filterMonth = parseInt(g.dataset.month, 10);
        this.filterYear = this.chartYear;
        this.renderListSection();
      });
    });
  }
};