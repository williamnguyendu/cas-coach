/**
 * dashboard.js - Trang Bảng điều khiển theo quy trình 6 bước trực quan
 * + Tự động vẽ đường kết nối SVG & hiệu ứng năng lượng chạy liền mạch từ Bước 1 → Bước 6
 * Bước 1: Học viên mới (-> Quản lý học viên + nút phụ Thêm học viên)
 * Bước 2: Đặt lịch huấn luyện (-> Lịch huấn luyện + số lịch hôm nay không tính Đã huỷ)
 * Bước 3: Đánh giá nhận xét buổi tập (-> Nhật ký huấn luyện + số nhật ký cần cập nhật)
 * Bước 4: Thu phí huấn luyện (-> Doanh thu + số hoá đơn Chờ xem xét)
 * Bước 5: Thanh toán cho nhà cung cấp (-> Chi phí + số khoản Chờ thanh toán)
 * Bước 6: Xem báo cáo (-> Báo cáo + lối tắt các báo cáo chính)
 */
const Dashboard = {
  lastData: null,
  isLoading: false,
  flowResizeObserver: null,
  flowRafId: null,
  boundWindowResize: null,

  formatMoney(val) {
    const n = Number(String(val || '0').replace(/[^\d.-]/g, '')) || 0;
    return n.toLocaleString('vi-VN') + ' ₫';
  },

  getLocalTodayLabel() {
    const d = new Date();
    const weekdays = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yy = d.getFullYear();
    return `${weekdays[d.getDay()]}, ${dd}/${mm}/${yy}`;
  },

  renderMetricSkeleton() {
    return `
      <div class="dash-metric-main">
        <div class="dash-skeleton" style="width:82%;"></div>
        <div class="dash-skeleton sm"></div>
      </div>
      <div class="dash-skeleton num"></div>
    `;
  },

  cleanupFlowObserver() {
    if (this.flowRafId) {
      cancelAnimationFrame(this.flowRafId);
      this.flowRafId = null;
    }
    if (this.flowResizeObserver) {
      this.flowResizeObserver.disconnect();
      this.flowResizeObserver = null;
    }
    if (this.boundWindowResize) {
      window.removeEventListener('resize', this.boundWindowResize);
      this.boundWindowResize = null;
    }
  },

  scheduleDrawConnectors() {
    if (this.flowRafId) cancelAnimationFrame(this.flowRafId);
    this.flowRafId = requestAnimationFrame(() => {
      this.flowRafId = null;
      this.drawWorkflowConnectors();
    });
  },

  renderPage(user) {
    this.cleanupFlowObserver();
    const container = document.getElementById('main-content');
    if (!container) return;

    const safeName = Utils.escapeHTML((user && user.hoTen) || 'Huấn luyện viên');
    const safeCode = Utils.escapeHTML((user && user.maTaiKhoan) || '—');
    const safeLastLogin = Utils.escapeHTML((user && user.dangNhapLanCuoi) || 'Vừa xong');
    const arrowSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M13 5l7 7-7 7"/></svg>`;

    container.innerHTML = `
      <!-- BANNER CHÀO MỪNG & TÓM TẮT NGÀY -->
      <section class="dash-hero">
        <div class="dash-hero-left">
          <div class="dash-hero-date" id="dash-today-label">
            <span class="dash-hero-dot"></span>
            <span>${Utils.escapeHTML(this.getLocalTodayLabel())}</span>
          </div>
          <h2>Chào mừng trở lại, ${safeName}!</h2>
          <p>Mã tài khoản: <strong>${safeCode}</strong> • Đăng nhập lần cuối: <strong>${safeLastLogin} (GMT+7)</strong></p>
        </div>

        <div class="dash-hero-right">
          <div class="dash-focus-pill" id="dash-focus-pill">
            <span>Đang đồng bộ tổng quan...</span>
          </div>
          <button type="button" id="btn-dash-reload" class="dash-reload-btn" title="Tải lại số liệu mới nhất">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
            <span>Làm mới</span>
          </button>
        </div>
      </section>

      <!-- TIÊU ĐỀ QUY TRÌNH -->
      <div class="dash-section-head">
        <div>
          <h3>Quy trình vận hành huấn luyện</h3>
          <p>Thực hiện lần lượt từ Bước 1 đến Bước 6 — bấm trực tiếp vào từng bước để mở phân hệ tương ứng.</p>
        </div>
        <span class="dash-flow-hint">
          <span class="dash-flow-hint-dot"></span>
          <span>6 bước khép kín • Tự động cập nhật số liệu</span>
        </span>
      </div>

      <!-- KHUNG QUY TRÌNH 6 BƯỚC KÈM ĐƯỜNG KẾT NỐI SVG CHẠY TỪ BƯỚC 1 → 6 -->
      <div class="dash-workflow-wrap" id="dash-workflow-wrap">
        <svg class="dash-flow-svg" id="dash-flow-svg" aria-hidden="true"></svg>

        <section class="dash-workflow-grid" id="dash-workflow-grid">
          <!-- BƯỚC 1: HỌC VIÊN MỚI -->
          <article class="dash-step-card step-1" role="button" tabindex="0" data-nav="students">
            <div>
              <div class="dash-step-top">
                <span class="dash-step-badge">Bước 01</span>
                <span class="dash-step-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>
                </span>
              </div>
              <div style="margin-top:14px;">
                <h4 class="dash-step-title">Học viên mới</h4>
                <p class="dash-step-desc">Tiếp nhận hồ sơ học viên, cấu hình mức phí huấn luyện áp dụng và quản lý ví điện tử.</p>
              </div>
            </div>

            <div class="dash-metric-box tone-info" id="dash-metric-step1">
              ${this.renderMetricSkeleton()}
            </div>

            <div class="dash-step-footer">
              <span class="dash-step-cta">Quản lý học viên ${arrowSvg}</span>
              <button type="button" class="dash-sub-action-btn" id="btn-dash-add-student">+ Thêm học viên</button>
            </div>
          </article>

          <!-- BƯỚC 2: ĐẶT LỊCH HUẤN LUYỆN -->
          <article class="dash-step-card step-2" role="button" tabindex="0" data-nav="training-schedule">
            <div>
              <div class="dash-step-top">
                <span class="dash-step-badge">Bước 02</span>
                <span class="dash-step-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/></svg>
                </span>
              </div>
              <div style="margin-top:14px;">
                <h4 class="dash-step-title">Đặt lịch huấn luyện</h4>
                <p class="dash-step-desc">Sắp xếp lịch tập trên sân, theo dõi giờ tập và cập nhật trạng thái hoàn thành buổi tập.</p>
              </div>
            </div>

            <div class="dash-metric-box tone-info" id="dash-metric-step2">
              ${this.renderMetricSkeleton()}
            </div>

            <div class="dash-step-footer">
              <span class="dash-step-cta">Mở Lịch huấn luyện ${arrowSvg}</span>
            </div>
          </article>

          <!-- BƯỚC 3: ĐÁNH GIÁ NHẬN XÉT BUỔI TẬP -->
          <article class="dash-step-card step-3" role="button" tabindex="0" data-nav="training-log">
            <div>
              <div class="dash-step-top">
                <span class="dash-step-badge">Bước 03</span>
                <span class="dash-step-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                </span>
              </div>
              <div style="margin-top:14px;">
                <h4 class="dash-step-title">Đánh giá nhận xét buổi tập</h4>
                <p class="dash-step-desc">Ghi chú chủ đề, kỹ thuật, lỗi hay gặp, bài tập về nhà và video phân tích cho học viên.</p>
              </div>
            </div>

            <div class="dash-metric-box" id="dash-metric-step3">
              ${this.renderMetricSkeleton()}
            </div>

            <div class="dash-step-footer">
              <span class="dash-step-cta">Mở Nhật ký huấn luyện ${arrowSvg}</span>
            </div>
          </article>

          <!-- BƯỚC 4: THU PHÍ HUẤN LUYỆN -->
          <article class="dash-step-card step-4" role="button" tabindex="0" data-nav="revenue">
            <div>
              <div class="dash-step-top">
                <span class="dash-step-badge">Bước 04</span>
                <span class="dash-step-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                </span>
              </div>
              <div style="margin-top:14px;">
                <h4 class="dash-step-title">Thu phí huấn luyện</h4>
                <p class="dash-step-desc">Kiểm tra, xác nhận hoá đơn chính thức, chia sẻ link thanh toán VietQR và đối soát ví học viên.</p>
              </div>
            </div>

            <div class="dash-metric-box" id="dash-metric-step4">
              ${this.renderMetricSkeleton()}
            </div>

            <div class="dash-step-footer">
              <span class="dash-step-cta">Mở mục Doanh thu ${arrowSvg}</span>
            </div>
          </article>

          <!-- BƯỚC 5: THANH TOÁN CHO NHÀ CUNG CẤP -->
          <article class="dash-step-card step-5" role="button" tabindex="0" data-nav="expenses">
            <div>
              <div class="dash-step-top">
                <span class="dash-step-badge">Bước 05</span>
                <span class="dash-step-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
                </span>
              </div>
              <div style="margin-top:14px;">
                <h4 class="dash-step-title">Thanh toán cho nhà cung cấp</h4>
                <p class="dash-step-desc">Ghi nhận tiền thuê sân, chi phí dịch vụ nhà cung cấp và theo dõi các khoản chờ thanh toán.</p>
              </div>
            </div>

            <div class="dash-metric-box" id="dash-metric-step5">
              ${this.renderMetricSkeleton()}
            </div>

            <div class="dash-step-footer">
              <span class="dash-step-cta">Mở mục Chi phí ${arrowSvg}</span>
            </div>
          </article>

          <!-- BƯỚC 6: XEM BÁO CÁO -->
          <article class="dash-step-card step-6" role="button" tabindex="0" data-nav="reports">
            <div>
              <div class="dash-step-top">
                <span class="dash-step-badge">Bước 06</span>
                <span class="dash-step-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
                </span>
              </div>
              <div style="margin-top:14px;">
                <h4 class="dash-step-title">Xem báo cáo</h4>
                <p class="dash-step-desc">Theo dõi doanh thu, cơ cấu chi phí, so sánh thu chi ròng cùng các khoản nợ phải thu và phải trả.</p>
              </div>
            </div>

            <div class="dash-quick-chips" id="dash-report-shortcuts">
              <button type="button" class="dash-chip-btn" data-report="revenue-period">Doanh thu kỳ</button>
              <button type="button" class="dash-chip-btn" data-report="summary-compare">So sánh thu chi</button>
              <button type="button" class="dash-chip-btn" data-report="summary-receivables">Nợ phải thu</button>
              <button type="button" class="dash-chip-btn" data-report="summary-payables">Nợ phải trả</button>
            </div>

            <div class="dash-step-footer">
              <span class="dash-step-cta">Mở hệ thống Báo cáo ${arrowSvg}</span>
            </div>
          </article>
        </section>
      </div>
    `;

    this.bindEvents();
    this.setupFlowObserver();
    this.scheduleDrawConnectors();
    this.fetchOverview();
  },

  setupFlowObserver() {
    const grid = document.getElementById('dash-workflow-grid');
    if (!grid) return;

    if (typeof ResizeObserver !== 'undefined') {
      this.flowResizeObserver = new ResizeObserver(() => {
        if (!document.body.contains(grid)) {
          this.cleanupFlowObserver();
          return;
        }
        this.scheduleDrawConnectors();
      });
      this.flowResizeObserver.observe(grid);
    }

    this.boundWindowResize = () => {
      if (!document.getElementById('dash-workflow-grid')) {
        this.cleanupFlowObserver();
        return;
      }
      this.scheduleDrawConnectors();
    };
    window.addEventListener('resize', this.boundWindowResize, { passive: true });
  },

  /* =========================================================
     VẼ ĐƯỜNG KẾT NỐI SVG & HIỆU ỨNG CHẠY TỪ BƯỚC 1 → BƯỚC 6
     (Tự động thích ứng PC 3 cột, Tablet 2 cột & Mobile 1 cột)
  ========================================================= */
  drawWorkflowConnectors() {
    const grid = document.getElementById('dash-workflow-grid');
    const svg = document.getElementById('dash-flow-svg');
    if (!grid || !svg) return;

    const cards = Array.from(grid.querySelectorAll('.dash-step-card'));
    const w = grid.offsetWidth;
    const h = grid.offsetHeight;
    if (!w || !h || cards.length < 2) return;

    const boxes = cards.map(el => ({
      left: el.offsetLeft,
      top: el.offsetTop,
      right: el.offsetLeft + el.offsetWidth,
      bottom: el.offsetTop + el.offsetHeight,
      cx: el.offsetLeft + el.offsetWidth / 2,
      cy: el.offsetTop + el.offsetHeight / 2
    }));

    const segColors = ['#0284c7', '#2563eb', '#7c3aed', '#16a34a', '#ea580c'];
    let pathD = `M ${boxes[0].cx.toFixed(1)} ${boxes[0].cy.toFixed(1)}`;
    const arrows = [];
    const entryTips = [];

    for (let i = 0; i < boxes.length - 1; i++) {
      const a = boxes[i];
      const b = boxes[i + 1];
      const color = segColors[i % segColors.length];

      if (Math.abs(a.cy - b.cy) < 30 && b.cx > a.cx) {
        // Cùng 1 hàng (Trái → Phải: 1→2, 2→3, 4→5, 5→6)
        pathD += ` L ${b.cx.toFixed(1)} ${b.cy.toFixed(1)}`;
        arrows.push({
          x: (a.right + b.left) / 2,
          y: (a.cy + b.cy) / 2,
          deg: 0,
          segIdx: i + 1,
          color
        });
      } else if (Math.abs(a.cx - b.cx) < 30 && b.top > a.bottom) {
        // Xếp dọc 1 cột (Mobile: 1→2→3→4→5→6)
        pathD += ` L ${b.cx.toFixed(1)} ${b.cy.toFixed(1)}`;
        arrows.push({
          x: a.cx,
          y: (a.bottom + b.top) / 2,
          deg: 90,
          segIdx: i + 1,
          color
        });
      } else {
        // Chuyển hàng (Cuối hàng trên → Đầu hàng dưới: 3→4 trên PC, 2→3 & 4→5 trên Tablet)
        const midY = (a.bottom + b.top) / 2;
        const halfGap = Math.max(8, (b.top - a.bottom) / 2);
        const dx = b.cx - a.cx;
        const dirX = dx >= 0 ? 1 : -1;
        const r = Math.min(14, Math.max(4, halfGap - 4), Math.abs(dx) / 4);

        pathD += ` L ${a.cx.toFixed(1)} ${(midY - r).toFixed(1)}`;
        pathD += ` Q ${a.cx.toFixed(1)} ${midY.toFixed(1)} ${(a.cx + dirX * r).toFixed(1)} ${midY.toFixed(1)}`;
        pathD += ` L ${(b.cx - dirX * r).toFixed(1)} ${midY.toFixed(1)}`;
        pathD += ` Q ${b.cx.toFixed(1)} ${midY.toFixed(1)} ${b.cx.toFixed(1)} ${(midY + r).toFixed(1)}`;
        pathD += ` L ${b.cx.toFixed(1)} ${b.cy.toFixed(1)}`;

        arrows.push({
          x: (a.cx + b.cx) / 2,
          y: midY,
          deg: dirX > 0 ? 0 : 180,
          segIdx: i + 1,
          color
        });

        // Đầu mũi tên nhỏ đi vào cạnh trên của bước đầu hàng mới
        entryTips.push({
          x: b.cx,
          y: b.top - 1,
          color
        });
      }
    }

    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const arrowsHtml = arrows.map(ar => `
      <g class="dash-flow-node-pulse seg-${ar.segIdx}">
        <circle cx="${ar.x.toFixed(1)}" cy="${ar.y.toFixed(1)}" r="12.5" class="dash-flow-node-ring" style="stroke:${ar.color};" />
        <g transform="translate(${ar.x.toFixed(1)}, ${ar.y.toFixed(1)}) rotate(${ar.deg})">
          <polyline points="-2.5,-4.5 2.8,0 -2.5,4.5" class="dash-flow-chevron" style="stroke:${ar.color};" />
        </g>
      </g>
    `).join('');

    const tipsHtml = entryTips.map(t => `
      <polygon points="${(t.x - 5.5).toFixed(1)},${(t.y - 8).toFixed(1)} ${(t.x + 5.5).toFixed(1)},${(t.y - 8).toFixed(1)} ${t.x.toFixed(1)},${t.y.toFixed(1)}"
        class="dash-flow-entry-tip" style="fill:${t.color};" />
    `).join('');

    // 2 hạt ánh sáng năng lượng chạy tuần tự từ Bước 1 → Bước 6 dọc theo path
    const orbsHtml = reduceMotion ? '' : `
      <g filter="url(#dashOrbGlow)">
        <circle r="10" fill="#38bdf8" opacity="0.28">
          <animateMotion dur="6s" repeatCount="indefinite" begin="0s">
            <mpath href="#dash-flow-main-path" xlink:href="#dash-flow-main-path"></mpath>
          </animateMotion>
        </circle>
        <circle r="5.2" fill="#2563eb" stroke="#ffffff" stroke-width="1.6">
          <animateMotion dur="6s" repeatCount="indefinite" begin="0s">
            <mpath href="#dash-flow-main-path" xlink:href="#dash-flow-main-path"></mpath>
          </animateMotion>
        </circle>

        <circle r="9.5" fill="#22c55e" opacity="0.24">
          <animateMotion dur="6s" repeatCount="indefinite" begin="-3s">
            <mpath href="#dash-flow-main-path" xlink:href="#dash-flow-main-path"></mpath>
          </animateMotion>
        </circle>
        <circle r="4.8" fill="#0ea5e9" stroke="#ffffff" stroke-width="1.5">
          <animateMotion dur="6s" repeatCount="indefinite" begin="-3s">
            <mpath href="#dash-flow-main-path" xlink:href="#dash-flow-main-path"></mpath>
          </animateMotion>
        </circle>
      </g>
    `;

    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
    svg.innerHTML = `
      <defs>
        <linearGradient id="dashFlowGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0284c7" />
          <stop offset="22%" stop-color="#2563eb" />
          <stop offset="48%" stop-color="#7c3aed" />
          <stop offset="72%" stop-color="#16a34a" />
          <stop offset="88%" stop-color="#ea580c" />
          <stop offset="100%" stop-color="#0f766e" />
        </linearGradient>
        <filter id="dashOrbGlow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <path id="dash-flow-main-path" class="dash-flow-track" d="${pathD}" />
      <path class="dash-flow-stream" d="${pathD}" />
      ${tipsHtml}
      ${orbsHtml}
      ${arrowsHtml}
    `;
  },

  bindEvents() {
    document.querySelectorAll('#dash-workflow-grid .dash-step-card[data-nav]').forEach(card => {
      const go = () => Layout.navigateTo(card.dataset.nav);
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        go();
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          go();
        }
      });
    });

    const addStudentBtn = document.getElementById('btn-dash-add-student');
    if (addStudentBtn) {
      addStudentBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        Layout.setActiveMenu('students');
        Students.renderFormPage('create');
      });
    }

    document.querySelectorAll('#dash-report-shortcuts .dash-chip-btn[data-report]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        Layout.setActiveMenu('reports');
        Reports.renderPage(btn.dataset.report);
      });
    });

    const reloadBtn = document.getElementById('btn-dash-reload');
    if (reloadBtn) {
      reloadBtn.addEventListener('click', () => this.fetchOverview(true));
    }
  },

  async fetchOverview(isManual = false) {
    if (this.isLoading) return;
    this.isLoading = true;

    const reloadBtn = document.getElementById('btn-dash-reload');
    if (reloadBtn) {
      reloadBtn.disabled = true;
      reloadBtn.classList.add('spinning');
    }

    if (isManual) {
      ['dash-metric-step1', 'dash-metric-step2', 'dash-metric-step3', 'dash-metric-step4', 'dash-metric-step5'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = this.renderMetricSkeleton();
      });
    }

    try {
      const res = await API.post('getDashboardOverview', {}, { showProgress: false });
      if (!document.getElementById('dash-workflow-grid')) return;

      if (!res || !res.success || !res.data) {
        Utils.showToast((res && res.message) || 'Không thể tải số liệu Bảng điều khiển.', 'error');
        this.renderErrorFallback();
        return;
      }

      this.lastData = res.data;
      this.applyOverviewData(res.data);
      if (isManual) Utils.showToast('Đã cập nhật số liệu mới nhất.', 'success');
    } catch (err) {
      if (!document.getElementById('dash-workflow-grid')) return;
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
      this.renderErrorFallback();
    } finally {
      this.isLoading = false;
      if (reloadBtn) {
        reloadBtn.disabled = false;
        reloadBtn.classList.remove('spinning');
      }
    }
  },

  applyOverviewData(d) {
    const dateEl = document.getElementById('dash-today-label');
    if (dateEl && d.todayStr) {
      dateEl.innerHTML = `<span class="dash-hero-dot"></span><span>${Utils.escapeHTML(d.weekday || '')}, ${Utils.escapeHTML(d.todayStr)}</span>`;
    }

    const pendingTasks = (Number(d.trainingLogs.pending) || 0)
      + (Number(d.invoices.pendingCount) || 0)
      + (Number(d.expenses.pendingCount) || 0);
    const focusEl = document.getElementById('dash-focus-pill');
    if (focusEl) {
      focusEl.innerHTML = pendingTasks > 0
        ? `<span>Hôm nay: <strong>${d.bookingsToday.total} lịch tập</strong> • Cần xử lý: <strong>${pendingTasks} mục</strong></span>`
        : `<span>Hôm nay: <strong>${d.bookingsToday.total} lịch tập</strong> • <strong>Mọi mục đã hoàn tất!</strong></span>`;
    }

    // Bước 1: Học viên mới
    const m1 = document.getElementById('dash-metric-step1');
    if (m1) {
      m1.className = 'dash-metric-box tone-info';
      m1.innerHTML = `
        <div class="dash-metric-main">
          <div class="dash-metric-label">Học viên đang hoạt động</div>
          <div class="dash-metric-sub">Tổng cộng ${Number(d.students.total || 0).toLocaleString('vi-VN')} hồ sơ học viên</div>
        </div>
        <div class="dash-metric-num">${Number(d.students.active || 0).toLocaleString('vi-VN')}</div>
      `;
    }

    // Bước 2: Đặt lịch huấn luyện (hôm nay, không tính Đã huỷ)
    const m2 = document.getElementById('dash-metric-step2');
    if (m2) {
      const bkTotal = Number(d.bookingsToday.total) || 0;
      const bkDone = Number(d.bookingsToday.completed) || 0;
      const nextTime = d.bookingsToday.nextTime;
      const subText = bkTotal === 0
        ? 'Hôm nay chưa có lịch tập nào'
        : (nextTime
          ? `Đã hoàn thành ${bkDone}/${bkTotal} • Ca tiếp: ${Utils.escapeHTML(nextTime)}`
          : `Đã hoàn thành ${bkDone}/${bkTotal} buổi hôm nay`);

      m2.className = `dash-metric-box ${bkTotal > 0 ? 'tone-info' : 'tone-ok'}`;
      m2.innerHTML = `
        <div class="dash-metric-main">
          <div class="dash-metric-label">Lịch huấn luyện hôm nay</div>
          <div class="dash-metric-sub">${subText}</div>
        </div>
        <div class="dash-metric-num">${bkTotal}</div>
      `;
    }

    // Bước 3: Nhật ký huấn luyện cần cập nhật
    const m3 = document.getElementById('dash-metric-step3');
    if (m3) {
      const pendLogs = Number(d.trainingLogs.pending) || 0;
      m3.className = `dash-metric-box ${pendLogs > 0 ? 'tone-warn' : 'tone-ok'}`;
      m3.innerHTML = `
        <div class="dash-metric-main">
          <div class="dash-metric-label">${pendLogs > 0 ? 'Nhật ký cần cập nhật' : 'Nhật ký đã cập nhật đủ'}</div>
          <div class="dash-metric-sub">${pendLogs > 0 ? 'Chưa điền đủ chủ đề hoặc nội dung kỹ thuật' : `Tổng ${d.trainingLogs.total} nhật ký đã hoàn chỉnh`}</div>
        </div>
        <div class="dash-metric-num">${pendLogs}</div>
      `;
    }

    // Bước 4: Hoá đơn Chờ xem xét
    const m4 = document.getElementById('dash-metric-step4');
    if (m4) {
      const pendInv = Number(d.invoices.pendingCount) || 0;
      const pendInvAmt = Number(d.invoices.pendingAmount) || 0;
      m4.className = `dash-metric-box ${pendInv > 0 ? 'tone-warn' : 'tone-ok'}`;
      m4.innerHTML = `
        <div class="dash-metric-main">
          <div class="dash-metric-label">${pendInv > 0 ? 'Hoá đơn Chờ xem xét' : 'Không còn hoá đơn chờ duyệt'}</div>
          <div class="dash-metric-sub">${pendInv > 0 ? `Tổng giá trị: ${this.formatMoney(pendInvAmt)}` : 'Tất cả hoá đơn đã được xử lý'}</div>
        </div>
        <div class="dash-metric-num">${pendInv}</div>
      `;
    }

    // Bước 5: Chi phí nhà cung cấp Chờ thanh toán
    const m5 = document.getElementById('dash-metric-step5');
    if (m5) {
      const pendExp = Number(d.expenses.pendingCount) || 0;
      const pendExpAmt = Number(d.expenses.pendingAmount) || 0;
      m5.className = `dash-metric-box ${pendExp > 0 ? 'tone-danger' : 'tone-ok'}`;
      m5.innerHTML = `
        <div class="dash-metric-main">
          <div class="dash-metric-label">${pendExp > 0 ? 'Khoản Chờ thanh toán' : 'Đã thanh toán đủ chi phí'}</div>
          <div class="dash-metric-sub">${pendExp > 0 ? `Tổng cần trả: ${this.formatMoney(pendExpAmt)}` : 'Không có khoản chi NCC tồn đọng'}</div>
        </div>
        <div class="dash-metric-num">${pendExp}</div>
      `;
    }

    // Vẽ lại đường nối SVG sau khi số liệu cập nhật chiều cao thẻ
    this.scheduleDrawConnectors();
  },

  renderErrorFallback() {
    const focusEl = document.getElementById('dash-focus-pill');
    if (focusEl) focusEl.innerHTML = `<span>Không thể tải số liệu tự động</span>`;

    const fallbackHtml = (label) => `
      <div class="dash-metric-main">
        <div class="dash-metric-label">${label}</div>
        <div class="dash-metric-sub">Bấm "Làm mới" để thử tải lại</div>
      </div>
      <div class="dash-metric-num">--</div>
    `;

    const map = {
      'dash-metric-step1': 'Học viên đang hoạt động',
      'dash-metric-step2': 'Lịch huấn luyện hôm nay',
      'dash-metric-step3': 'Nhật ký cần cập nhật',
      'dash-metric-step4': 'Hoá đơn Chờ xem xét',
      'dash-metric-step5': 'Khoản Chờ thanh toán'
    };
    Object.keys(map).forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = fallbackHtml(map[id]);
    });

    this.scheduleDrawConnectors();
  }
};