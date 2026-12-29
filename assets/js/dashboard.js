/**
 * dashboard.js - Trang Bảng điều khiển:
 * - Banner Chào mừng
 * - 3 Box KPI tổng quan (Công nợ phải thu HV, Công nợ phải trả NCC, TB Doanh thu Phí huấn luyện/tháng năm hiện tại)
 * - Biểu đồ đường 2 trục full chiều ngang: Trục trái = Doanh thu Phí huấn luyện (VNĐ), Trục phải = Số giờ huấn luyện (h), có đổi năm & tooltip chi tiết
 * - Bố cục 2 cột bên dưới:
 *   + Cột trái: Lịch huấn luyện hôm nay + Hoá đơn chờ xem xét
 *   + Cột phải: Quy trình vận hành huấn luyện 6 bước kèm đường kết nối SVG
 */
const Dashboard = {
  lastData: null,
  isLoading: false,
  chartYear: new Date().getFullYear(),
  flowResizeObserver: null,
  flowRafId: null,
  boundWindowResize: null,

  formatMoney(val) {
    const n = Number(String(val || '0').replace(/[^\d.-]/g, '')) || 0;
    return n.toLocaleString('vi-VN') + ' ₫';
  },

  formatHours(val) {
    const n = Number(val) || 0;
    const rounded = Math.round(n * 100) / 100;
    return rounded.toLocaleString('vi-VN') + ' giờ';
  },

  formatHoursShort(val) {
    const n = Number(val) || 0;
    const rounded = Math.round(n * 100) / 100;
    return rounded + 'h';
  },

  formatMoneyShort(v) {
    const n = Number(v) || 0;
    if (n >= 1000000000) return (Math.round((n / 1000000000) * 10) / 10) + 'tỷ';
    if (n >= 1000000) return (Math.round((n / 1000000) * 10) / 10) + 'tr';
    if (n >= 1000) return Math.round(n / 1000) + 'k';
    return String(Math.round(n));
  },

  calcNiceMaxMoney(maxVal) {
    const v = Math.max(0, Number(maxVal) || 0);
    if (v <= 0) return 4000000;
    const steps = [400000, 1000000, 2000000, 4000000, 8000000, 12000000, 20000000, 40000000, 80000000, 120000000, 200000000, 400000000, 1000000000];
    for (let i = 0; i < steps.length; i++) {
      if (v <= steps[i]) return steps[i];
    }
    return Math.ceil(v / 200000000) * 200000000;
  },

  calcNiceMaxHours(maxVal) {
    const v = Math.max(0, Number(maxVal) || 0);
    if (v <= 0) return 20;
    const steps = [4, 8, 12, 16, 20, 28, 40, 60, 80, 100, 120, 160, 200, 280, 400];
    for (let i = 0; i < steps.length; i++) {
      if (v <= steps[i]) return steps[i];
    }
    return Math.ceil(v / 40) * 40;
  },

  getLocalTodayDateStr() {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yy = d.getFullYear();
    return `${dd}/${mm}/${yy}`;
  },

  getLocalTodayLabel() {
    const d = new Date();
    const weekdays = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    return `${weekdays[d.getDay()]}, ${this.getLocalTodayDateStr()}`;
  },

  statusClass(st) {
    switch (st) {
      case 'Chờ xác nhận': return 'st-pending';
      case 'Đã xác nhận': return 'st-confirmed';
      case 'Đang thực hiện': return 'st-ongoing';
      case 'Đã hoàn thành': return 'st-done';
      default: return 'st-pending';
    }
  },

  getChartTooltipEl() {
    let tip = document.getElementById('dash-chart-tooltip');
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'dash-chart-tooltip';
      tip.className = 'dash-chart-tooltip';
      document.body.appendChild(tip);
    }
    return tip;
  },

  hideChartTooltip() {
    const tip = document.getElementById('dash-chart-tooltip');
    if (tip) tip.classList.remove('show');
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

  renderKpiSkeleton() {
    return `
      <div class="dash-skeleton" style="width:55%;height:12px;"></div>
      <div class="dash-skeleton" style="width:74%;height:26px;margin-top:10px;"></div>
      <div class="dash-skeleton sm" style="width:66%;margin-top:8px;"></div>
    `;
  },

  renderTodayListSkeleton(count = 3) {
    return Array.from({ length: count }).map(() => `
      <div class="dash-today-skeleton">
        <div class="dash-skeleton" style="width:48%;height:12px;"></div>
        <div class="dash-skeleton" style="width:78%;height:15px;margin-top:8px;"></div>
        <div class="dash-skeleton sm" style="width:62%;"></div>
      </div>
    `).join('');
  },

  cleanupFlowObserver() {
    this.hideChartTooltip();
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
    this.chartYear = new Date().getFullYear();

    if (typeof Bookings !== 'undefined') {
      Bookings.hideContextMenu();
      Bookings.hideHoverCard();
      Bookings.optionsLoaded = false;
    }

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

      <!-- KHU VỰC TÀI CHÍNH & HIỆU SUẤT HUẤN LUYỆN (FULL CHIỀU NGANG) -->
      <section class="dash-analytics-section" aria-label="Tổng quan công nợ và biểu đồ huấn luyện">
        <!-- 3 BOX THÔNG TIN PHÍA TRÊN BIỂU ĐỒ -->
        <div class="dash-kpi-grid">
          <article class="dash-kpi-card kpi-receivable" id="dash-kpi-receivables" role="button" tabindex="0" title="Bấm để xem báo cáo Nợ phải thu học viên">
            ${this.renderKpiSkeleton()}
          </article>

          <article class="dash-kpi-card kpi-payable" id="dash-kpi-payables" role="button" tabindex="0" title="Bấm để xem báo cáo Nợ phải trả nhà cung cấp">
            ${this.renderKpiSkeleton()}
          </article>

          <article class="dash-kpi-card kpi-avg-fee" id="dash-kpi-avg-fee" role="button" tabindex="0" title="Bấm để xem báo cáo Doanh thu theo kỳ">
            ${this.renderKpiSkeleton()}
          </article>
        </div>

        <!-- BIỂU ĐỒ ĐƯỜNG 2 TRỤC (DOANH THU PHÍ HUẤN LUYỆN & SỐ GIỜ HUẤN LUYỆN) -->
        <section class="dash-chart-card">
          <div class="dash-chart-header">
            <div>
              <h3>Doanh thu Phí huấn luyện &amp; Số giờ huấn luyện theo tháng</h3>
              <div class="dash-chart-legend">
                <span class="dash-legend-item">
                  <span class="dash-legend-swatch rev"></span>
                  <span>Doanh thu Phí huấn luyện (Trục trái • VNĐ)</span>
                </span>
                <span class="dash-legend-item">
                  <span class="dash-legend-swatch hrs"></span>
                  <span>Số giờ huấn luyện hoàn thành (Trục phải • Giờ)</span>
                </span>
              </div>
            </div>

            <div class="dash-chart-year-nav">
              <button type="button" id="dash-chart-prev" class="icon-btn" style="width:32px;height:32px;" title="Năm trước">←</button>
              <strong id="dash-chart-year-label" class="dash-chart-year-label">${this.chartYear}</strong>
              <button type="button" id="dash-chart-next" class="icon-btn" style="width:32px;height:32px;" title="Năm sau">→</button>
              <button type="button" id="dash-chart-now" class="btn btn-outline btn-sm hidden">Năm nay</button>
            </div>
          </div>

          <div class="dash-chart-summary-strip" id="dash-chart-summary-strip">
            <span>Đang tổng hợp dữ liệu doanh thu phí huấn luyện &amp; giờ tập...</span>
          </div>

          <div class="dash-chart-body" id="dash-dual-chart-host">
            ${Students.renderInlineLoaderHtml('Đang tải biểu đồ doanh thu & giờ huấn luyện...', false)}
          </div>
        </section>
      </section>

      <!-- BỐ CỤC 2 CỘT: TRÁI (LỊCH HÔM NAY + HOÁ ĐƠN CHỜ XEM XÉT) | PHẢI (QUY TRÌNH 6 BƯỚC) -->
      <div class="dash-main-split">
        <!-- CỘT TRÁI -->
        <aside class="dash-today-col" aria-label="Lịch hôm nay và Hoá đơn chờ xem xét">
          <!-- KHUNG 1: LỊCH HUẤN LUYỆN HÔM NAY -->
          <div class="dash-today-panel">
            <div class="dash-today-head">
              <div class="dash-today-head-title">
                <div class="dash-today-title-row">
                  <h3>Lịch huấn luyện hôm nay</h3>
                  <span class="dash-today-count-pill" id="dash-today-count-pill">0</span>
                </div>
                <div class="dash-today-subdate" id="dash-today-subdate">${Utils.escapeHTML(this.getLocalTodayLabel())}</div>
              </div>

              <button type="button" id="btn-dash-create-booking" class="btn btn-primary btn-sm dash-create-bk-btn">
                + Tạo lịch tập
              </button>
            </div>

            <div class="dash-today-progress-wrap" id="dash-today-progress-wrap">
              <div class="dash-today-progress-row">
                <span id="dash-today-progress-text">Đang tải lịch hôm nay...</span>
                <button type="button" id="btn-dash-open-calendar" class="dash-link-inline">Xem lịch đầy đủ →</button>
              </div>
              <div class="dash-today-progress-track">
                <div class="dash-today-progress-fill" id="dash-today-progress-fill" style="width:0%;"></div>
              </div>
            </div>

            <div class="dash-today-list" id="dash-today-list">
              ${this.renderTodayListSkeleton(3)}
            </div>

            <div class="dash-today-foot">
              <span>Bấm vào lịch để sửa • Chuột phải đổi trạng thái nhanh</span>
            </div>
          </div>

          <!-- KHUNG 2: HOÁ ĐƠN HUẤN LUYỆN CHỜ XEM XÉT -->
          <div class="dash-inv-panel">
            <div class="dash-inv-head">
              <div class="dash-today-head-title">
                <div class="dash-today-title-row">
                  <h3>Hoá đơn chờ xem xét</h3>
                  <span class="dash-inv-count-pill" id="dash-inv-count-pill">0</span>
                </div>
                <div class="dash-today-subdate" id="dash-inv-total-sub">Đang tải danh sách hoá đơn...</div>
              </div>

              <button type="button" id="btn-dash-open-revenue" class="dash-link-inline">Mở Doanh thu →</button>
            </div>

            <div class="dash-inv-list" id="dash-pending-inv-list">
              ${this.renderTodayListSkeleton(2)}
            </div>

            <div class="dash-today-foot">
              <span>Bấm vào hoá đơn để kiểm tra, chỉnh sửa hoặc xác nhận</span>
            </div>
          </div>
        </aside>

        <!-- CỘT PHẢI: QUY TRÌNH VẬN HÀNH 6 BƯỚC -->
        <div class="dash-workflow-col">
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
        </div>
      </div>
    `;

    this.bindEvents();
    this.setupFlowObserver();
    this.scheduleDrawConnectors();
    this.fetchOverview();
  },

  /* =========================================================
     MỞ POPUP TẠO / SỬA LỊCH TRỰC TIẾP NGAY TẠI BẢNG ĐIỀU KHIỂN
  ========================================================= */
  async openBookingModalFromDashboard(bookingObj = null) {
    if (typeof Bookings === 'undefined') return;
    const todayStr = (this.lastData && this.lastData.todayStr) || this.getLocalTodayDateStr();
    const targetDateStr = (bookingObj && bookingObj.NgayBooking) || todayStr;

    try {
      if (!Bookings.optionsLoaded) {
        const ok = await SyncUI.run('Đang tải dữ liệu học viên & sân tập...', () =>
          Bookings.ensureOptionsLoaded(true, targetDateStr)
        );
        if (!ok) return;
      }
    } catch (err) {
      Utils.showToast(err.message || 'Không thể mở biểu mẫu lịch tập.', 'error');
      return;
    }

    Bookings.openBookingModal({
      bookingObj,
      presetDate: bookingObj ? '' : todayStr,
      onChange: (info) => {
        const flashId = (info && info.maBooking) || '';
        const flashType = (info && info.action === 'added') ? 'added' : ((info && info.action === 'updated') ? 'updated' : '');
        this.fetchOverview(false, flashId, flashType);
      }
    });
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
        pathD += ` L ${b.cx.toFixed(1)} ${b.cy.toFixed(1)}`;
        arrows.push({
          x: (a.right + b.left) / 2,
          y: (a.cy + b.cy) / 2,
          deg: 0,
          segIdx: i + 1,
          color
        });
      } else if (Math.abs(a.cx - b.cx) < 30 && b.top > a.bottom) {
        pathD += ` L ${b.cx.toFixed(1)} ${b.cy.toFixed(1)}`;
        arrows.push({
          x: a.cx,
          y: (a.bottom + b.top) / 2,
          deg: 90,
          segIdx: i + 1,
          color
        });
      } else {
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
    // 3 Box KPI phía trên biểu đồ -> mở báo cáo chi tiết tương ứng
    const bindKpiNav = (id, reportTab) => {
      const el = document.getElementById(id);
      if (!el) return;
      const go = () => {
        Layout.setActiveMenu('reports');
        Reports.renderPage(reportTab);
      };
      el.addEventListener('click', go);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          go();
        }
      });
    };
    bindKpiNav('dash-kpi-receivables', 'summary-receivables');
    bindKpiNav('dash-kpi-payables', 'summary-payables');
    bindKpiNav('dash-kpi-avg-fee', 'revenue-period');

    // Chuyển năm trên biểu đồ 2 trục
    const prevYr = document.getElementById('dash-chart-prev');
    const nextYr = document.getElementById('dash-chart-next');
    const nowYr = document.getElementById('dash-chart-now');
    if (prevYr) {
      prevYr.addEventListener('click', () => {
        this.chartYear--;
        this.renderAnalyticsChart();
      });
    }
    if (nextYr) {
      nextYr.addEventListener('click', () => {
        this.chartYear++;
        this.renderAnalyticsChart();
      });
    }
    if (nowYr) {
      nowYr.addEventListener('click', () => {
        this.chartYear = (this.lastData && this.lastData.currentYear) || new Date().getFullYear();
        this.renderAnalyticsChart();
      });
    }

    // 6 bước quy trình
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

    const createBkBtn = document.getElementById('btn-dash-create-booking');
    if (createBkBtn) {
      createBkBtn.addEventListener('click', () => this.openBookingModalFromDashboard(null));
    }

    const openCalBtn = document.getElementById('btn-dash-open-calendar');
    if (openCalBtn) {
      openCalBtn.addEventListener('click', () => Layout.navigateTo('training-schedule'));
    }

    const openRevBtn = document.getElementById('btn-dash-open-revenue');
    if (openRevBtn) {
      openRevBtn.addEventListener('click', () => Layout.navigateTo('revenue'));
    }

    const reloadBtn = document.getElementById('btn-dash-reload');
    if (reloadBtn) {
      reloadBtn.addEventListener('click', () => {
        if (typeof Bookings !== 'undefined') Bookings.optionsLoaded = false;
        this.fetchOverview(true);
      });
    }
  },

  async fetchOverview(isManual = false, flashId = '', flashType = '') {
    if (this.isLoading) return;
    this.isLoading = true;

    const reloadBtn = document.getElementById('btn-dash-reload');
    if (reloadBtn) {
      reloadBtn.disabled = true;
      reloadBtn.classList.add('spinning');
    }

    if (isManual) {
      ['dash-kpi-receivables', 'dash-kpi-payables', 'dash-kpi-avg-fee'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = this.renderKpiSkeleton();
      });
      ['dash-metric-step1', 'dash-metric-step2', 'dash-metric-step3', 'dash-metric-step4', 'dash-metric-step5'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = this.renderMetricSkeleton();
      });
      const listEl = document.getElementById('dash-today-list');
      if (listEl) listEl.innerHTML = this.renderTodayListSkeleton(3);
      const invEl = document.getElementById('dash-pending-inv-list');
      if (invEl) invEl.innerHTML = this.renderTodayListSkeleton(2);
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
      if (!isManual && res.data.currentYear && !this.chartYear) {
        this.chartYear = res.data.currentYear;
      }
      this.applyOverviewData(res.data, flashId, flashType);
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

  /* =========================================================
     RENDER 3 BOX THÔNG TIN PHÍA TRÊN BIỂU ĐỒ
  ========================================================= */
  renderAnalyticsKpis(d) {
    const an = d.analytics || {};
    const curYear = an.currentYear || d.currentYear || new Date().getFullYear();
    const curMonth = an.currentMonth || d.currentMonth || (new Date().getMonth() + 1);

    const recAmt = Number(an.receivablesAmount) || 0;
    const recCnt = Number(an.receivablesCount) || 0;
    const payAmt = Number(an.payablesAmount) || 0;
    const payCnt = Number(an.payablesCount) || 0;
    const avgFee = Number(an.currentYearTrainingFeeMonthlyAvg) || 0;
    const totalFeeYear = Number(an.currentYearTrainingFeeTotal) || 0;

    const kpi1 = document.getElementById('dash-kpi-receivables');
    if (kpi1) {
      kpi1.innerHTML = `
        <div class="dash-kpi-top">
          <span class="dash-kpi-label">Công nợ còn phải thu học viên</span>
          <span class="dash-kpi-ico red">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="23" y1="11" x2="17" y2="11"/></svg>
          </span>
        </div>
        <div class="dash-kpi-val ${recAmt > 0 ? 'tone-danger' : 'tone-ok'}">${this.formatMoney(recAmt)}</div>
        <div class="dash-kpi-sub">
          ${recCnt > 0
            ? `Tổng số dư âm từ <strong>${recCnt}</strong> ví học viên`
            : 'Không có học viên nào đang âm ví'}
        </div>
      `;
    }

    const kpi2 = document.getElementById('dash-kpi-payables');
    if (kpi2) {
      kpi2.innerHTML = `
        <div class="dash-kpi-top">
          <span class="dash-kpi-label">Công nợ còn phải trả nhà cung cấp</span>
          <span class="dash-kpi-ico amber">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
          </span>
        </div>
        <div class="dash-kpi-val ${payAmt > 0 ? 'tone-warn' : 'tone-ok'}">${this.formatMoney(payAmt)}</div>
        <div class="dash-kpi-sub">
          ${payCnt > 0
            ? `Gồm <strong>${payCnt}</strong> khoản chi phí đang chờ thanh toán`
            : 'Đã thanh toán đủ cho các nhà cung cấp'}
        </div>
      `;
    }

    const kpi3 = document.getElementById('dash-kpi-avg-fee');
    if (kpi3) {
      kpi3.innerHTML = `
        <div class="dash-kpi-top">
          <span class="dash-kpi-label">TB Doanh thu phí huấn luyện / tháng (${curYear})</span>
          <span class="dash-kpi-ico blue">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
          </span>
        </div>
        <div class="dash-kpi-val tone-primary">${this.formatMoney(avgFee)}</div>
        <div class="dash-kpi-sub">
          Tổng phí HL năm ${curYear}: <strong>${this.formatMoney(totalFeeYear)}</strong> (chia ${curMonth} tháng)
        </div>
      `;
    }
  },

  /* =========================================================
     RENDER BIỂU ĐỒ ĐƯỜNG 2 TRỤC (PHÍ HUẤN LUYỆN & SỐ GIỜ HUẤN LUYỆN)
  ========================================================= */
  renderAnalyticsChart() {
    this.hideChartTooltip();
    const yearLabel = document.getElementById('dash-chart-year-label');
    const nowBtn = document.getElementById('dash-chart-now');
    const stripEl = document.getElementById('dash-chart-summary-strip');
    const hostEl = document.getElementById('dash-dual-chart-host');
    if (!hostEl) return;

    const curYear = (this.lastData && this.lastData.currentYear) || new Date().getFullYear();
    if (yearLabel) yearLabel.textContent = String(this.chartYear);
    if (nowBtn) nowBtn.classList.toggle('hidden', this.chartYear === curYear);

    const yearlyStats = (this.lastData && this.lastData.analytics && this.lastData.analytics.yearlyStats) || {};
    const stats = yearlyStats[String(this.chartYear)] || {
      trainingFeeRevenue: new Array(12).fill(0),
      trainingHours: new Array(12).fill(0),
      completedSessions: new Array(12).fill(0)
    };

    const revArr = Array.isArray(stats.trainingFeeRevenue) ? stats.trainingFeeRevenue : new Array(12).fill(0);
    const hrsArr = Array.isArray(stats.trainingHours) ? stats.trainingHours : new Array(12).fill(0);
    const sesArr = Array.isArray(stats.completedSessions) ? stats.completedSessions : new Array(12).fill(0);

    const totalRev = revArr.reduce((s, v) => s + (Number(v) || 0), 0);
    const totalHrs = Math.round(hrsArr.reduce((s, v) => s + (Number(v) || 0), 0) * 100) / 100;
    const totalSes = sesArr.reduce((s, v) => s + (Number(v) || 0), 0);
    const avgPerHour = totalHrs > 0 ? Math.round(totalRev / totalHrs) : 0;

    if (stripEl) {
      stripEl.innerHTML = `
        <div class="dash-strip-item">
          <span>Tổng doanh thu Phí huấn luyện năm <strong>${this.chartYear}</strong>:</span>
          <strong style="color:#0052cc;">${this.formatMoney(totalRev)}</strong>
        </div>
        <div class="dash-strip-item">
          <span>Tổng thời lượng huấn luyện:</span>
          <strong style="color:#d97706;">${this.formatHours(totalHrs)}</strong>
          <small>(${totalSes} buổi hoàn thành)</small>
        </div>
        ${totalHrs > 0 ? `
          <div class="dash-strip-item">
            <span>Bình quân phí HL / giờ:</span>
            <strong style="color:#15803d;">${this.formatMoney(avgPerHour)}/giờ</strong>
          </div>
        ` : ''}
      `;
    }

    const W = 1040;
    const H = 296;
    const padL = 70;
    const padR = 58;
    const padT = 26;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const maxRev = Math.max(0, ...revArr.map(v => Number(v) || 0));
    const maxHrs = Math.max(0, ...hrsArr.map(v => Number(v) || 0));
    const yMaxRev = this.calcNiceMaxMoney(maxRev);
    const yMaxHrs = this.calcNiceMaxHours(maxHrs);

    const pts = [];
    for (let i = 0; i < 12; i++) {
      const rev = Math.max(0, Number(revArr[i]) || 0);
      const hrs = Math.max(0, Math.round((Number(hrsArr[i]) || 0) * 100) / 100);
      const ses = Math.max(0, Number(sesArr[i]) || 0);
      const x = padL + (i * plotW) / 11;
      const yRev = padT + plotH - (rev / yMaxRev) * plotH;
      const yHrs = padT + plotH - (hrs / yMaxHrs) * plotH;
      pts.push({ month: i + 1, label: 'T' + (i + 1), x, rev, hrs, ses, yRev, yHrs });
    }

    const revLinePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yRev.toFixed(1)}`).join(' ');
    const revAreaPath = `${revLinePath} L ${pts[11].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
    const hrsLinePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yHrs.toFixed(1)}`).join(' ');

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map(ratio => {
      const y = padT + plotH * (1 - ratio);
      const revTick = yMaxRev * ratio;
      const hrsTick = Math.round(yMaxHrs * ratio * 10) / 10;
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="4 4" />
        <text x="${padL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" font-weight="600" fill="#1d4ed8">${this.formatMoneyShort(revTick)}</text>
        <text x="${W - padR + 10}" y="${(y + 4).toFixed(1)}" text-anchor="start" font-size="11" font-weight="600" fill="#d97706">${hrsTick}h</text>
      `;
    }).join('');

    const colStep = plotW / 11;
    const hitZonesHtml = pts.map((p, i) => {
      const rectX = i === 0 ? (padL - colStep / 2) : (p.x - colStep / 2);
      const rectW = colStep;
      return `
        <g class="dash-chart-col" data-idx="${i}">
          <line class="dash-chart-vline" x1="${p.x.toFixed(1)}" y1="${padT}" x2="${p.x.toFixed(1)}" y2="${(padT + plotH).toFixed(1)}" />
          <circle class="dash-pt-rev-halo" cx="${p.x.toFixed(1)}" cy="${p.yRev.toFixed(1)}" r="9" />
          <circle class="dash-pt-rev" cx="${p.x.toFixed(1)}" cy="${p.yRev.toFixed(1)}" r="4.8" />
          <circle class="dash-pt-hrs-halo" cx="${p.x.toFixed(1)}" cy="${p.yHrs.toFixed(1)}" r="9" />
          <circle class="dash-pt-hrs" cx="${p.x.toFixed(1)}" cy="${p.yHrs.toFixed(1)}" r="4.8" />
          ${p.rev > 0 ? `<text class="dash-val-rev" x="${p.x.toFixed(1)}" y="${(p.yRev - 10).toFixed(1)}" text-anchor="middle">${this.formatMoneyShort(p.rev)}</text>` : ''}
          ${p.hrs > 0 ? `<text class="dash-val-hrs" x="${p.x.toFixed(1)}" y="${(Math.abs(p.yHrs - p.yRev) < 18 ? p.yHrs + 18 : p.yHrs - 10).toFixed(1)}" text-anchor="middle">${this.formatHoursShort(p.hrs)}</text>` : ''}
          <text class="dash-x-label" x="${p.x.toFixed(1)}" y="${H - 10}" text-anchor="middle">${p.label}</text>
          <rect class="dash-chart-hit" x="${rectX.toFixed(1)}" y="${padT - 10}" width="${rectW.toFixed(1)}" height="${(plotH + 34).toFixed(1)}" fill="transparent" />
        </g>
      `;
    }).join('');

    hostEl.innerHTML = `
      <div class="dash-dual-svg-wrap">
        <svg class="dash-dual-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ Doanh thu Phí huấn luyện và Số giờ huấn luyện năm ${this.chartYear}">
          <defs>
            <linearGradient id="dashRevAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#2563eb" stop-opacity="0.22" />
              <stop offset="100%" stop-color="#2563eb" stop-opacity="0.01" />
            </linearGradient>
          </defs>

          <!-- Trục trái & Trục phải -->
          <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${(padT + plotH).toFixed(1)}" stroke="#bfdbfe" stroke-width="1.5" />
          <line x1="${W - padR}" y1="${padT}" x2="${W - padR}" y2="${(padT + plotH).toFixed(1)}" stroke="#fde68a" stroke-width="1.5" />
          <text x="${padL - 8}" y="${padT - 10}" text-anchor="end" font-size="10.5" font-weight="700" fill="#1d4ed8">VNĐ</text>
          <text x="${W - padR + 8}" y="${padT - 10}" text-anchor="start" font-size="10.5" font-weight="700" fill="#d97706">Giờ</text>

          ${gridLines}
          <path d="${revAreaPath}" fill="url(#dashRevAreaGrad)" />
          <path d="${revLinePath}" fill="none" stroke="#2563eb" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
          <path d="${hrsLinePath}" fill="none" stroke="#f59e0b" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="6 4" />

          ${hitZonesHtml}
        </svg>
      </div>
    `;

    const tip = this.getChartTooltipEl();
    const positionTooltip = (e) => {
      const pad = 16;
      const tipW = tip.offsetWidth || 240;
      const tipH = tip.offsetHeight || 108;
      let left = e.clientX + pad;
      let top = e.clientY - tipH - 12;

      if (left + tipW > window.innerWidth - 10) {
        left = e.clientX - tipW - pad;
      }
      if (top < 10) {
        top = e.clientY + pad;
      }
      tip.style.left = `${Math.max(8, left)}px`;
      tip.style.top = `${Math.max(8, top)}px`;
    };

    hostEl.querySelectorAll('.dash-chart-col').forEach(col => {
      const idx = parseInt(col.dataset.idx, 10);
      const p = pts[idx];
      if (!p) return;

      col.addEventListener('mouseenter', (e) => {
        col.classList.add('is-active');
        const perHr = p.hrs > 0 ? Math.round(p.rev / p.hrs) : 0;
        tip.innerHTML = `
          <div class="dash-ct-head">Tháng ${String(p.month).padStart(2, '0')} / ${this.chartYear}</div>
          <div class="dash-ct-row">
            <span class="dash-ct-label"><i class="dot-rev"></i>Phí huấn luyện</span>
            <strong>${this.formatMoney(p.rev)}</strong>
          </div>
          <div class="dash-ct-row">
            <span class="dash-ct-label"><i class="dot-hrs"></i>Giờ huấn luyện</span>
            <strong>${this.formatHours(p.hrs)}</strong>
          </div>
          <div class="dash-ct-foot">
            <span>Buổi hoàn thành: <strong>${p.ses} buổi</strong></span>
            ${p.hrs > 0 ? `<span>TB: <strong>${this.formatMoney(perHr)}/h</strong></span>` : ''}
          </div>
        `;
        tip.classList.add('show');
        positionTooltip(e);
      });

      col.addEventListener('mousemove', positionTooltip);

      col.addEventListener('mouseleave', () => {
        col.classList.remove('is-active');
        tip.classList.remove('show');
      });
    });
  },

  /* =========================================================
     RENDER CỘT TRÁI (1): LỊCH HUẤN LUYỆN HÔM NAY
  ========================================================= */
  renderTodaySchedule(d, flashId = '', flashType = '') {
    const countEl = document.getElementById('dash-today-count-pill');
    const subdateEl = document.getElementById('dash-today-subdate');
    const progText = document.getElementById('dash-today-progress-text');
    const progFill = document.getElementById('dash-today-progress-fill');
    const listEl = document.getElementById('dash-today-list');
    if (!listEl) return;

    const bkToday = d.bookingsToday || {};
    const items = Array.isArray(bkToday.items) ? bkToday.items : [];
    const total = items.length;
    const completed = items.filter(x => x.TrangThai === 'Đã hoàn thành').length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

    if (countEl) countEl.textContent = `${total} buổi`;
    if (subdateEl && d.todayStr) {
      subdateEl.textContent = `${d.weekday || ''}, ${d.todayStr}`;
    }
    if (progText) {
      progText.innerHTML = total > 0
        ? `Hoàn thành <strong>${completed}/${total}</strong> buổi (${pct}%)`
        : 'Chưa có lịch huấn luyện hôm nay';
    }
    if (progFill) {
      progFill.style.width = `${pct}%`;
    }

    if (!items.length) {
      listEl.innerHTML = `
        <div class="dash-today-empty">
          <div class="dash-today-empty-ico">📅</div>
          <strong>Hôm nay chưa có lịch tập nào</strong>
          <p>Bấm nút bên dưới để xếp lịch huấn luyện cho học viên trong ngày hôm nay.</p>
          <button type="button" class="btn btn-primary btn-sm" id="btn-dash-empty-create-bk">+ Tạo lịch huấn luyện mới</button>
        </div>
      `;
      const emptyBtn = document.getElementById('btn-dash-empty-create-bk');
      if (emptyBtn) {
        emptyBtn.addEventListener('click', () => this.openBookingModalFromDashboard(null));
      }
      return;
    }

    const conflictIds = (typeof Bookings !== 'undefined' && typeof Bookings.findConflictingIds === 'function')
      ? Bookings.findConflictingIds(items)
      : new Set();

    listEl.innerHTML = '';

    items.forEach(bk => {
      const isConflict = conflictIds.has(bk.MaBooking);
      const init = String(bk.TenHocVien || 'HV').trim().charAt(0).toUpperCase();
      const avatarHtml = bk.HinhAnhDaiDien
        ? `<img class="dash-ti-avatar" src="${Utils.escapeHTML(bk.HinhAnhDaiDien)}" alt="">`
        : `<span class="dash-ti-avatar">${Utils.escapeHTML(init)}</span>`;

      const addons = [];
      if (bk['DichVu-NhatBanh'] === 'Có') addons.push('🎾 Nhặt banh');
      if (bk['DichVu-NuocUong'] === 'Có') addons.push('💧 Nước uống');

      const card = document.createElement('article');
      card.className = `dash-today-item ${this.statusClass(bk.TrangThai)} ${isConflict ? 'is-conflict' : ''}`;
      card.dataset.bookingId = bk.MaBooking;
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.title = 'Bấm để chỉnh sửa • Chuột phải để đổi trạng thái nhanh';

      card.innerHTML = `
        <div class="dash-ti-top">
          <div class="dash-ti-time">
            <strong>${Utils.escapeHTML(bk.TuGio || '--:--')} – ${Utils.escapeHTML(bk.DenGio || '--:--')}</strong>
            <span>${Utils.escapeHTML(bk.ThoiLuong || '0')}h</span>
          </div>
          <span class="dash-ti-status">${Utils.escapeHTML(bk.TrangThai)}</span>
        </div>

        <div class="dash-ti-student">
          ${avatarHtml}
          <div class="dash-ti-student-info">
            <div class="dash-ti-name">${Utils.escapeHTML(bk.TenHocVien)}</div>
            ${bk.SoDienThoai ? `<div class="dash-ti-phone">${Utils.escapeHTML(bk.SoDienThoai)}</div>` : ''}
          </div>
        </div>

        <div class="dash-ti-court">
          <span>Sân: <strong>${Utils.escapeHTML(bk.TenSan)}</strong></span>
          ${addons.length ? `<span class="dash-ti-addons">${addons.join(' • ')}</span>` : ''}
        </div>

        ${bk.GhiChu ? `<div class="dash-ti-note">${Utils.escapeHTML(bk.GhiChu)}</div>` : ''}
        ${isConflict ? `<div class="dash-ti-conflict">⚠ Trùng / va chạm giờ với buổi tập khác</div>` : ''}
      `;

      card.addEventListener('click', () => {
        this.openBookingModalFromDashboard(bk);
      });

      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.openBookingModalFromDashboard(bk);
        }
      });

      card.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof Bookings !== 'undefined' && typeof Bookings.showContextMenu === 'function') {
          Bookings.showContextMenu(e.clientX, e.clientY, bk, {
            onEditRequest: (targetBk) => this.openBookingModalFromDashboard(targetBk),
            onChange: (info) => {
              const fId = (info && info.maBooking) || '';
              const fType = (info && info.action === 'updated') ? 'updated' : '';
              this.fetchOverview(false, fId, fType);
            }
          });
        }
      });

      listEl.appendChild(card);

      if (flashId && bk.MaBooking === flashId) {
        if (flashType === 'added') SyncUI.flashAdded(card);
        else if (flashType === 'updated') SyncUI.flashUpdated(card);
      }
    });
  },

  /* =========================================================
     RENDER CỘT TRÁI (2): HOÁ ĐƠN HUẤN LUYỆN CHỜ XEM XÉT
  ========================================================= */
  renderPendingInvoices(d, flashId = '', flashType = '') {
    const countEl = document.getElementById('dash-inv-count-pill');
    const subEl = document.getElementById('dash-inv-total-sub');
    const listEl = document.getElementById('dash-pending-inv-list');
    if (!listEl) return;

    const invData = d.invoices || {};
    const items = Array.isArray(invData.items) ? invData.items : [];
    const totalCount = items.length;
    const totalAmount = Number(invData.pendingAmount) || 0;

    if (countEl) {
      countEl.textContent = `${totalCount} hoá đơn`;
      countEl.classList.toggle('is-empty', totalCount === 0);
    }

    if (subEl) {
      subEl.innerHTML = totalCount > 0
        ? `Tổng giá trị: <strong style="color:#b45309;">${this.formatMoney(totalAmount)}</strong>`
        : 'Tất cả hoá đơn đã được duyệt';
    }

    if (!items.length) {
      listEl.innerHTML = `
        <div class="dash-inv-empty">
          <div class="dash-inv-empty-ico">✓</div>
          <strong>Không có hoá đơn nào chờ xem xét</strong>
          <p>Các hoá đơn mới sinh sau khi hoàn thành buổi tập sẽ tự động xuất hiện tại đây.</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = '';

    items.forEach(inv => {
      const card = document.createElement('article');
      card.className = 'dash-inv-item';
      card.dataset.invId = inv.MaHoaDon;
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.title = 'Bấm để mở tờ hoá đơn kiểm tra & xác nhận';

      const timeRange = (inv.TuGio || inv.DenGio)
        ? ` (${Utils.escapeHTML(inv.TuGio || '--:--')}–${Utils.escapeHTML(inv.DenGio || '--:--')})`
        : '';

      card.innerHTML = `
        <div class="dash-inv-top">
          <span class="code-badge" style="font-size:11px;padding:2px 7px;">${Utils.escapeHTML(inv.MaHoaDon)}</span>
          <span class="rev-pill pending" style="font-size:10.5px;padding:2px 8px;">${Utils.escapeHTML(inv.TrangThaiHoaDon || 'Chờ kiểm tra')}</span>
        </div>

        <div class="dash-inv-student">
          <strong>${Utils.escapeHTML(inv.TenHocVien)}</strong>
          ${inv.SoDienThoai ? `<span> • ${Utils.escapeHTML(inv.SoDienThoai)}</span>` : ''}
        </div>

        <div class="dash-inv-meta">
          <span>Buổi tập: <strong>${Utils.escapeHTML(inv.NgayBooking || '—')}</strong>${timeRange}</span>
          ${inv.TenSan && inv.TenSan !== '—' ? `<span> • Sân: ${Utils.escapeHTML(inv.TenSan)}</span>` : ''}
        </div>

        <div class="dash-inv-money">
          <span class="dash-inv-money-sub">
            ${inv.GiamGia > 0 ? `Giảm: ${this.formatMoney(inv.GiamGia)}` : 'Còn thanh toán:'}
          </span>
          <strong class="dash-inv-money-val">${this.formatMoney(inv.SoTienConThanhToan)}</strong>
        </div>
      `;

      const openInv = () => {
        if (typeof Revenue !== 'undefined' && typeof Revenue.openInvoiceModal === 'function') {
          Revenue.openInvoiceModal(inv.MaHoaDon, {
            onChange: (info) => {
              const fId = (info && info.maHoaDon) || '';
              const fType = (info && info.action === 'saved' && !info.confirmOfficial) ? 'updated' : '';
              this.fetchOverview(false, fId, fType);
            }
          });
        }
      };

      card.addEventListener('click', openInv);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openInv();
        }
      });

      listEl.appendChild(card);

      if (flashId && inv.MaHoaDon === flashId) {
        if (flashType === 'added') SyncUI.flashAdded(card);
        else if (flashType === 'updated') SyncUI.flashUpdated(card);
      }
    });
  },

  applyOverviewData(d, flashId = '', flashType = '') {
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

    // Cập nhật 3 box KPI & Biểu đồ 2 trục
    this.renderAnalyticsKpis(d);
    this.renderAnalyticsChart();

    // Cập nhật 2 khung cột trái
    this.renderTodaySchedule(d, flashId, flashType);
    this.renderPendingInvoices(d, flashId, flashType);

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

    this.scheduleDrawConnectors();
  },

  renderErrorFallback() {
    const focusEl = document.getElementById('dash-focus-pill');
    if (focusEl) focusEl.innerHTML = `<span>Không thể tải số liệu tự động</span>`;

    const kpiFallback = (label) => `
      <div class="dash-kpi-top"><span class="dash-kpi-label">${label}</span></div>
      <div class="dash-kpi-val" style="color:#64748b;">-- ₫</div>
      <div class="dash-kpi-sub">Bấm "Làm mới" để thử tải lại</div>
    `;
    const kpiMap = {
      'dash-kpi-receivables': 'Công nợ còn phải thu học viên',
      'dash-kpi-payables': 'Công nợ còn phải trả nhà cung cấp',
      'dash-kpi-avg-fee': 'TB Doanh thu phí huấn luyện / tháng'
    };
    Object.keys(kpiMap).forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = kpiFallback(kpiMap[id]);
    });

    const chartHost = document.getElementById('dash-dual-chart-host');
    if (chartHost) {
      chartHost.innerHTML = `<div style="text-align:center;padding:32px;color:#64748b;font-size:13px;">Không thể tải dữ liệu biểu đồ. Vui lòng bấm "Làm mới".</div>`;
    }

    const listEl = document.getElementById('dash-today-list');
    if (listEl) {
      listEl.innerHTML = `
        <div class="dash-today-empty">
          <strong>Không thể tải lịch hôm nay</strong>
          <p>Bấm "Làm mới" ở góc trên để thử lại.</p>
        </div>
      `;
    }

    const invEl = document.getElementById('dash-pending-inv-list');
    if (invEl) {
      invEl.innerHTML = `
        <div class="dash-today-empty">
          <strong>Không thể tải hoá đơn chờ xem xét</strong>
          <p>Bấm "Làm mới" ở góc trên để thử lại.</p>
        </div>
      `;
    }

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