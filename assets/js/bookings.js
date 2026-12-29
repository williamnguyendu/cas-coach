/**
 * bookings.js - Lịch huấn luyện
 * - Tự động làm mới danh sách Học viên, Sân tập, Bảng giá & Khoá lịch mỗi khi mở trang
 * - Hỗ trợ ensureOptionsLoaded() & callback onChange để tạo/sửa/đổi trạng thái/xoá lịch ngay từ Bảng điều khiển
 * - Cập nhật ngay tiêu đề Tháng / Tuần khi bấm chuyển kỳ + chống ghi đè dữ liệu khi chuyển qua lại lúc đang tải
 * - Giao diện Tháng: Nút mở tuần nằm cột riêng ngoài lịch, T7/CN màu đỏ, tô vàng hôm nay
 * - Giao diện Tuần: T7/CN màu đỏ, rê chuột vào bất kỳ ô giờ nào (kể cả vùng khoá) đều thêm được lịch
 * - Item booking: Label trạng thái 1 dòng riêng + Floating box chi tiết khi rê chuột
 * - Popup: Loại sân đặt dưới Khung giờ & tự lọc theo Ngày booking + Thứ trong tuần + Khung giờ tập
 */
const Bookings = {
  viewMode: 'month',
  anchorDate: new Date(),
  loadedMonthKey: '',
  loadSeq: 0,
  items: [],
  options: { students: [], courts: [], prices: [], locks: [] },
  optionsLoaded: false,
  pickers: [],
  contextMenuBound: false,
  WEEK_START_HOUR: 5,
  WEEK_END_HOUR: 23,
  HOUR_HEIGHT: 54,

  getMonthKey(y, m) {
    return `${y}-${String(m).padStart(2, '0')}`;
  },

  formatDateVN(d) {
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  },

  parseDateVN(str) {
    const parts = String(str || '').trim().split('/');
    if (parts.length !== 3) return null;
    const dd = parseInt(parts[0], 10);
    const mm = parseInt(parts[1], 10) - 1;
    const yy = parseInt(parts[2], 10);
    if (isNaN(dd) || isNaN(mm) || isNaN(yy)) return null;
    const d = new Date(yy, mm, dd);
    if (d.getFullYear() !== yy || d.getMonth() !== mm || d.getDate() !== dd) return null;
    return d;
  },

  dateToInt(d) {
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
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

  destroyPickers() {
    this.pickers.forEach(p => { if (p && p.destroy) p.destroy(); });
    this.pickers = [];
  },

  ensureContextMenuCloseBound() {
    if (this.contextMenuBound) return;
    this.contextMenuBound = true;
    document.addEventListener('click', () => {
      this.hideContextMenu();
      this.hideHoverCard();
    });
    window.addEventListener('scroll', () => {
      this.hideContextMenu();
      this.hideHoverCard();
    }, true);
  },

  /**
   * Nạp sẵn options (học viên, sân, bảng giá, khoá lịch) & items tháng hiện tại
   * dùng khi mở popup tạo/sửa lịch trực tiếp từ Bảng điều khiển
   */
  async ensureOptionsLoaded(force = false, targetDateStr = '') {
    const refDate = this.parseDateVN(targetDateStr) || new Date();
    const y = refDate.getFullYear();
    const m = refDate.getMonth() + 1;
    const key = this.getMonthKey(y, m);

    if (!force && this.optionsLoaded && this.loadedMonthKey === key) {
      return true;
    }

    const res = await API.post('listBookingsByMonth', {
      year: y,
      month: m,
      includeOptions: true
    }, { showProgress: false });

    if (!res || !res.success) {
      Utils.showToast((res && res.message) || 'Không thể tải danh sách học viên & sân tập.', 'error');
      return false;
    }

    this.loadedMonthKey = key;
    this.items = (res.data && res.data.items) || [];
    if (res.data && res.data.options) {
      this.options = res.data.options;
      this.optionsLoaded = true;
    }
    return true;
  },

  /**
   * Cập nhật ngay tiêu đề Tháng / Tuần trên thanh điều hướng
   */
  updatePeriodTitle() {
    const titleEl = document.getElementById('bk-period-title');
    if (!titleEl) return;

    const y = this.anchorDate.getFullYear();
    const m = this.anchorDate.getMonth();

    if (this.viewMode === 'week') {
      const weekday = (this.anchorDate.getDay() + 6) % 7;
      const monday = new Date(y, m, this.anchorDate.getDate() - weekday);
      const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
      titleEl.textContent = `${this.formatDateVN(monday)} – ${this.formatDateVN(sunday)}`;
    } else {
      titleEl.textContent = `Tháng ${m + 1} / ${y}`;
    }
  },

  /* =========================================================
     1. KHỞI TẠO TRANG LỊCH HUẤN LUYỆN
  ========================================================= */
  renderPage() {
    this.destroyPickers();
    this.hideContextMenu();
    this.hideHoverCard();
    Layout.setHash('training-schedule');
    document.getElementById('page-title').textContent = 'Lịch huấn luyện';

    this.anchorDate = new Date();
    this.viewMode = 'month';
    this.loadedMonthKey = '';
    this.loadSeq++;
    this.optionsLoaded = false;

    const container = document.getElementById('main-content');
    container.innerHTML = `
      <div class="panel-card">
        <div class="bk-toolbar">
          <div class="bk-nav-group">
            <button type="button" id="bk-prev" class="icon-btn" title="Trước">←</button>
            <div id="bk-period-title" class="bk-period-title"></div>
            <button type="button" id="bk-next" class="icon-btn" title="Sau">→</button>
            <button type="button" id="bk-today" class="btn btn-outline btn-sm">Hôm nay</button>
          </div>

          <div class="bk-nav-group">
            <div class="bk-view-switch" id="bk-view-switch">
              <button type="button" class="bk-view-btn active" data-view="month">Tháng</button>
              <button type="button" class="bk-view-btn" data-view="week">Tuần</button>
            </div>
            <button type="button" id="bk-add-top" class="btn btn-primary btn-sm">+ Thêm lịch tập</button>
          </div>
        </div>

        <div class="bk-legend-bar">
          <div class="bk-legend-list">
            <span class="bk-legend-item"><span class="bk-dot pending"></span>Chờ xác nhận</span>
            <span class="bk-legend-item"><span class="bk-dot confirmed"></span>Đã xác nhận</span>
            <span class="bk-legend-item"><span class="bk-dot ongoing"></span>Đang thực hiện</span>
            <span class="bk-legend-item"><span class="bk-dot done"></span>Đã hoàn thành</span>
            <span class="bk-legend-item"><span class="bk-dot lock"></span>Vùng khoá lịch</span>
          </div>
          <span style="font-size:12px;">Rê chuột vào lịch xem chi tiết • Chuột phải để đổi trạng thái nhanh</span>
        </div>

        <div id="bk-calendar-host">
          ${Students.renderInlineLoaderHtml('Đang tải lịch huấn luyện...')}
        </div>
      </div>
    `;

    document.getElementById('bk-prev').addEventListener('click', () => this.stepPeriod(-1));
    document.getElementById('bk-next').addEventListener('click', () => this.stepPeriod(1));
    document.getElementById('bk-today').addEventListener('click', () => {
      this.anchorDate = new Date();
      this.ensureMonthLoadedAndRender();
    });
    document.getElementById('bk-add-top').addEventListener('click', () => {
      this.openBookingModal({ presetDate: this.formatDateVN(new Date()) });
    });

    document.querySelectorAll('#bk-view-switch .bk-view-btn').forEach(btn => {
      btn.addEventListener('click', () => this.switchViewMode(btn.dataset.view));
    });

    this.ensureContextMenuCloseBound();
    this.ensureMonthLoadedAndRender(true);
  },

  switchViewMode(mode, targetDate = null) {
    this.hideHoverCard();
    this.viewMode = mode;
    if (targetDate) {
      this.anchorDate = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
    }
    document.querySelectorAll('#bk-view-switch .bk-view-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.view === mode);
    });
    this.ensureMonthLoadedAndRender();
  },

  stepPeriod(delta) {
    this.hideHoverCard();
    if (this.viewMode === 'month') {
      this.anchorDate = new Date(this.anchorDate.getFullYear(), this.anchorDate.getMonth() + delta, 1);
    } else {
      this.anchorDate = new Date(this.anchorDate.getFullYear(), this.anchorDate.getMonth(), this.anchorDate.getDate() + delta * 7);
    }
    this.ensureMonthLoadedAndRender();
  },

  async ensureMonthLoadedAndRender(force = false) {
    this.updatePeriodTitle();

    // Luôn tăng loadSeq trước cả nhánh dùng cache để vô hiệu hoá mọi request cũ đang tải dở
    const reqSeq = ++this.loadSeq;
    const y = this.anchorDate.getFullYear();
    const m = this.anchorDate.getMonth() + 1;
    const key = this.getMonthKey(y, m);

    if (!force && this.loadedMonthKey === key && this.optionsLoaded) {
      this.renderCalendar();
      return;
    }

    const host = document.getElementById('bk-calendar-host');
    if (host) {
      host.innerHTML = Students.renderInlineLoaderHtml(`Đang tải lịch huấn luyện tháng ${m}/${y}...`);
    }

    try {
      const res = await API.post('listBookingsByMonth', {
        year: y,
        month: m,
        includeOptions: !this.optionsLoaded
      });

      const currentKey = this.getMonthKey(this.anchorDate.getFullYear(), this.anchorDate.getMonth() + 1);
      if (reqSeq !== this.loadSeq || currentKey !== key || !document.getElementById('bk-calendar-host')) {
        return;
      }

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải lịch huấn luyện.', 'error');
        const curHost = document.getElementById('bk-calendar-host');
        if (curHost) {
          curHost.innerHTML = `
            <div style="text-align:center;padding:36px 16px;color:#dc2626;">
              <div style="margin-bottom:10px;">${Utils.escapeHTML(res.message || 'Không thể tải lịch huấn luyện.')}</div>
              <button type="button" class="btn btn-outline btn-sm" id="btn-bk-retry-load">Thử tải lại</button>
            </div>
          `;
          const retryBtn = document.getElementById('btn-bk-retry-load');
          if (retryBtn) retryBtn.addEventListener('click', () => this.ensureMonthLoadedAndRender(true));
        }
        return;
      }

      this.loadedMonthKey = key;
      this.items = res.data.items || [];
      if (res.data.options) {
        this.options = res.data.options;
        this.optionsLoaded = true;
      }
      this.renderCalendar();
    } catch (err) {
      const currentKey = this.getMonthKey(this.anchorDate.getFullYear(), this.anchorDate.getMonth() + 1);
      if (reqSeq !== this.loadSeq || currentKey !== key || !document.getElementById('bk-calendar-host')) {
        return;
      }
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
      const curHost = document.getElementById('bk-calendar-host');
      if (curHost) {
        curHost.innerHTML = `
          <div style="text-align:center;padding:36px 16px;color:#dc2626;">
            <div style="margin-bottom:10px;">Lỗi kết nối máy chủ khi tải lịch tháng ${m}/${y}.</div>
            <button type="button" class="btn btn-outline btn-sm" id="btn-bk-retry-load">Thử tải lại</button>
          </div>
        `;
        const retryBtn = document.getElementById('btn-bk-retry-load');
        if (retryBtn) retryBtn.addEventListener('click', () => this.ensureMonthLoadedAndRender(true));
      }
    }
  },

  findConflictingIds(dayBookings) {
    const conflictIds = new Set();
    for (let i = 0; i < dayBookings.length; i++) {
      const a = dayBookings[i];
      const aS = Courts.timeToMinutes(a.TuGio);
      const aE = Courts.timeToMinutes(a.DenGio);
      if (aS === null || aE === null) continue;

      for (let j = i + 1; j < dayBookings.length; j++) {
        const b = dayBookings[j];
        const bS = Courts.timeToMinutes(b.TuGio);
        const bE = Courts.timeToMinutes(b.DenGio);
        if (bS === null || bE === null) continue;

        if (aS < bE && bS < aE) {
          conflictIds.add(a.MaBooking);
          conflictIds.add(b.MaBooking);
        }
      }
    }
    return conflictIds;
  },

  getLocksForDate(dateObj) {
    const targetInt = this.dateToInt(dateObj);
    return (this.options.locks || []).filter(lk => {
      if (lk.TanSuat === 'Một lần') {
        const d1 = this.parseDateVN(lk.TuNgay);
        const d2 = this.parseDateVN(lk.DenNgay);
        if (!d1 || !d2) return false;
        return targetInt >= this.dateToInt(d1) && targetInt <= this.dateToInt(d2);
      }
      return true;
    });
  },

  findMatchingLocks(dateStr, tuGio, denGio) {
    const fMin = Courts.timeToMinutes(tuGio);
    const tMin = Courts.timeToMinutes(denGio);
    const targetDate = this.parseDateVN(dateStr);
    if (fMin === null || tMin === null || !targetDate) return [];

    return this.getLocksForDate(targetDate).filter(lk => {
      const lS = Courts.timeToMinutes(lk.TuGio);
      const lE = Courts.timeToMinutes(lk.DenGio);
      return lS !== null && lE !== null && fMin < lE && lS < tMin;
    });
  },

  /* =========================================================
     2. FLOATING BOX CHI TIẾT KHI RÊ CHUỘT VÀO ITEM BOOKING
  ========================================================= */
  showHoverCard(e, bk) {
    const student = (this.options.students || []).find(s => s.MaHocVien === bk.MaHocVien) || {};
    const court = (this.options.courts || []).find(c => c.MaSan === bk.MaSan) || {};

    const tenHV = bk.TenHocVien || student.TenHocVien || bk.MaHocVien;
    const sdt = bk.SoDienThoai || student.SoDienThoai || 'Chưa có SĐT';
    const avatar = bk.HinhAnhDaiDien || student.HinhAnhDaiDien || '';
    const init = String(tenHV || 'HV').trim().charAt(0).toUpperCase();
    const avatarHtml = avatar
      ? `<img class="bk-hc-avatar" src="${Utils.escapeHTML(avatar)}" alt="">`
      : `<span class="bk-hc-avatar">${Utils.escapeHTML(init)}</span>`;

    const tenSan = bk.TenSan || court.TenSan || bk.MaSan;
    const diaChiSan = bk.DiaChiSan || court.DiaChi || 'Chưa cập nhật địa chỉ';

    const addons = [];
    if (bk['DichVu-NhatBanh'] === 'Có') addons.push('🎾 Nhặt banh');
    if (bk['DichVu-NuocUong'] === 'Có') addons.push('💧 Nước uống');

    let card = document.getElementById('bk-hover-card');
    if (!card) {
      card = document.createElement('div');
      card.id = 'bk-hover-card';
      card.className = 'bk-hover-card';
      document.body.appendChild(card);
    }

    card.innerHTML = `
      <div class="bk-hc-time-banner">
        <div class="bk-hc-time-main">
          <span>${Utils.escapeHTML(bk.TuGio)} – ${Utils.escapeHTML(bk.DenGio)}</span>
          <span style="font-size:12.5px;background:rgba(255,255,255,0.22);padding:2px 8px;border-radius:999px;">${Utils.escapeHTML(bk.ThoiLuong)} giờ</span>
        </div>
        <div class="bk-hc-time-sub">${Utils.escapeHTML(bk.NgayBooking)} • ${Utils.escapeHTML(bk.TrangThai)}</div>
      </div>

      <div class="bk-hc-body">
        <div class="bk-hc-student">
          ${avatarHtml}
          <div>
            <div class="bk-hc-student-name">${Utils.escapeHTML(tenHV)}</div>
            <div class="bk-hc-student-phone">${Utils.escapeHTML(sdt)}</div>
          </div>
        </div>

        <div class="bk-hc-block">
          <strong>${Utils.escapeHTML(tenSan)}</strong>
          <span>${Utils.escapeHTML(diaChiSan)}</span>
        </div>

        ${addons.length ? `
          <div class="bk-hc-block">
            <strong>Dịch vụ cộng thêm</strong>
            <div class="bk-hc-addons">
              ${addons.map(a => `<span class="bk-hc-addon-pill">${a}</span>`).join('')}
            </div>
          </div>
        ` : ''}

        ${bk.GhiChu ? `
          <div class="bk-hc-note"><strong>Ghi chú:</strong> ${Utils.escapeHTML(bk.GhiChu)}</div>
        ` : ''}
      </div>
    `;

    card.classList.remove('hidden');
    this.positionHoverCard(e, card);
  },

  positionHoverCard(e, card) {
    if (!card) card = document.getElementById('bk-hover-card');
    if (!card || card.classList.contains('hidden')) return;

    const pad = 14;
    const rect = card.getBoundingClientRect();
    let left = e.clientX + 16;
    let top = e.clientY + 14;

    if (left + rect.width > window.innerWidth - pad) {
      left = e.clientX - rect.width - 16;
    }
    if (top + rect.height > window.innerHeight - pad) {
      top = window.innerHeight - rect.height - pad;
    }

    card.style.left = Math.max(pad, left) + 'px';
    card.style.top = Math.max(pad, top) + 'px';
  },

  hideHoverCard() {
    const card = document.getElementById('bk-hover-card');
    if (card) card.classList.add('hidden');
  },

  /* =========================================================
     3. RENDER LỊCH THÁNG HOẶC LỊCH TUẦN
  ========================================================= */
  renderCalendar(flashId = '', flashType = '') {
    this.hideHoverCard();
    if (!document.getElementById('bk-calendar-host')) return;
    this.updatePeriodTitle();
    if (this.viewMode === 'week') {
      this.renderWeekView(flashId, flashType);
    } else {
      this.renderMonthView(flashId, flashType);
    }
  },

  createBookingItemElement(bk, isConflict) {
    const itemEl = document.createElement('div');
    itemEl.className = `bk-item ${this.statusClass(bk.TrangThai)} ${isConflict ? 'is-conflict' : ''}`;
    itemEl.dataset.bookingId = bk.MaBooking;
    itemEl.innerHTML = `
      <div class="bk-item-time">${Utils.escapeHTML(bk.TuGio)}–${Utils.escapeHTML(bk.DenGio)} (${Utils.escapeHTML(bk.ThoiLuong)}h)</div>
      <div class="bk-item-status-row">
        <span class="bk-status-tag">${Utils.escapeHTML(bk.TrangThai)}</span>
      </div>
      <div class="bk-item-student">${Utils.escapeHTML(bk.TenHocVien)}</div>
      <div class="bk-item-court">${Utils.escapeHTML(bk.TenSan)}</div>
      ${isConflict ? `<div class="bk-conflict-note">⚠ Trùng / va chạm giờ</div>` : ''}
    `;

    itemEl.addEventListener('mouseenter', (e) => this.showHoverCard(e, bk));
    itemEl.addEventListener('mousemove', (e) => this.positionHoverCard(e));
    itemEl.addEventListener('mouseleave', () => this.hideHoverCard());

    itemEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hideHoverCard();
      this.openBookingModal({ bookingObj: bk });
    });

    itemEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.hideHoverCard();
      this.showContextMenu(e.clientX, e.clientY, bk);
    });

    return itemEl;
  },

  renderMonthView(flashId = '', flashType = '') {
    const hostEl = document.getElementById('bk-calendar-host');
    if (!hostEl) return;

    this.updatePeriodTitle();
    const y = this.anchorDate.getFullYear();
    const m = this.anchorDate.getMonth();
    const todayInt = this.dateToInt(new Date());

    const byDate = {};
    this.items.forEach(it => {
      if (it.TrangThai === 'Đã huỷ') return;
      if (!byDate[it.NgayBooking]) byDate[it.NgayBooking] = [];
      byDate[it.NgayBooking].push(it);
    });

    const firstOfMonth = new Date(y, m, 1);
    const firstWeekday = (firstOfMonth.getDay() + 6) % 7;
    const startDate = new Date(y, m, 1 - firstWeekday);

    hostEl.innerHTML = `
      <div class="bk-month-weekdays">
        <div class="bk-week-col-head">Tuần</div>
        <div class="sl-cal-weekday">Thứ 2</div>
        <div class="sl-cal-weekday">Thứ 3</div>
        <div class="sl-cal-weekday">Thứ 4</div>
        <div class="sl-cal-weekday">Thứ 5</div>
        <div class="sl-cal-weekday">Thứ 6</div>
        <div class="sl-cal-weekday weekend">Thứ 7</div>
        <div class="sl-cal-weekday weekend">Chủ nhật</div>
      </div>
      <div class="bk-month-wrap" id="bk-month-wrap"></div>
    `;

    const monthWrap = document.getElementById('bk-month-wrap');

    for (let row = 0; row < 6; row++) {
      const rowEl = document.createElement('div');
      rowEl.className = 'bk-month-row';
      const mondayOfRow = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + row * 7);

      const gutter = document.createElement('div');
      gutter.className = 'bk-week-gutter';
      gutter.innerHTML = `<button type="button" class="bk-expand-week-btn" title="Mở rộng xem giao diện Tuần này">⤢</button>`;
      gutter.querySelector('.bk-expand-week-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        this.switchViewMode('week', mondayOfRow);
      });
      rowEl.appendChild(gutter);

      for (let col = 0; col < 7; col++) {
        const cellDate = new Date(mondayOfRow.getFullYear(), mondayOfRow.getMonth(), mondayOfRow.getDate() + col);
        const cellVN = this.formatDateVN(cellDate);
        const cellInt = this.dateToInt(cellDate);
        const isOtherMonth = cellDate.getMonth() !== m;
        const isToday = cellInt === todayInt;

        const cell = document.createElement('div');
        cell.className = `bk-cal-cell ${isOtherMonth ? 'other-month' : ''} ${isToday ? 'is-today' : ''}`;
        cell.innerHTML = `
          <div class="sl-cell-top">
            <span class="sl-day-num">${cellDate.getDate()}</span>
            <button type="button" class="sl-cell-add-btn" title="Thêm lịch ngày ${cellVN}">+ Thêm</button>
          </div>
          <div class="bk-events-col"></div>
        `;

        cell.querySelector('.sl-cell-add-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          this.openBookingModal({ presetDate: cellVN });
        });

        const eventsCol = cell.querySelector('.bk-events-col');
        const dayItems = (byDate[cellVN] || []).slice().sort((a, b) =>
          (Courts.timeToMinutes(a.TuGio) || 0) - (Courts.timeToMinutes(b.TuGio) || 0)
        );
        const conflictIds = this.findConflictingIds(dayItems);

        dayItems.forEach(bk => {
          const itemEl = this.createBookingItemElement(bk, conflictIds.has(bk.MaBooking));
          eventsCol.appendChild(itemEl);
          if (flashId && bk.MaBooking === flashId) {
            if (flashType === 'added') SyncUI.flashAdded(itemEl);
            else if (flashType === 'updated') SyncUI.flashUpdated(itemEl);
          }
        });

        rowEl.appendChild(cell);
      }

      monthWrap.appendChild(rowEl);
    }
  },

  renderWeekView(flashId = '', flashType = '') {
    const hostEl = document.getElementById('bk-calendar-host');
    if (!hostEl) return;

    this.updatePeriodTitle();
    const y = this.anchorDate.getFullYear();
    const m = this.anchorDate.getMonth();
    const todayInt = this.dateToInt(new Date());
    const weekday = (this.anchorDate.getDay() + 6) % 7;
    const monday = new Date(y, m, this.anchorDate.getDate() - weekday);

    const dayNames = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
    const weekDays = [];
    for (let i = 0; i < 7; i++) {
      weekDays.push(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
    }

    const totalHours = this.WEEK_END_HOUR - this.WEEK_START_HOUR + 1;
    const totalHeight = totalHours * this.HOUR_HEIGHT;
    const startMinBase = this.WEEK_START_HOUR * 60;

    let axisHtml = '';
    for (let h = this.WEEK_START_HOUR; h <= this.WEEK_END_HOUR; h++) {
      axisHtml += `<div class="bk-time-axis-slot">${String(h).padStart(2, '0')}:00</div>`;
    }

    hostEl.innerHTML = `
      <div class="bk-week-container">
        <div class="bk-week-header">
          <div class="bk-week-corner">Giờ</div>
          ${weekDays.map((d, idx) => {
            const isToday = this.dateToInt(d) === todayInt;
            const isWeekend = idx >= 5;
            const dVN = this.formatDateVN(d);
            return `
              <div class="bk-week-day-head ${isToday ? 'is-today' : ''} ${isWeekend ? 'weekend' : ''}">
                <span class="bk-week-day-name">${dayNames[idx]}</span>
                <span class="bk-week-day-date">${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}</span>
                <button type="button" class="btn btn-outline btn-sm bk-week-add-btn" data-date="${dVN}" style="padding:2px 8px;font-size:11px;">+ Thêm</button>
              </div>
            `;
          }).join('')}
        </div>
        <div class="bk-week-body" id="bk-week-body">
          <div class="bk-time-axis">${axisHtml}</div>
        </div>
      </div>
    `;

    hostEl.querySelectorAll('.bk-week-add-btn').forEach(btn => {
      btn.addEventListener('click', () => this.openBookingModal({ presetDate: btn.dataset.date }));
    });

    const weekBody = document.getElementById('bk-week-body');
    const byDate = {};
    this.items.forEach(it => {
      if (it.TrangThai === 'Đã huỷ') return;
      if (!byDate[it.NgayBooking]) byDate[it.NgayBooking] = [];
      byDate[it.NgayBooking].push(it);
    });

    weekDays.forEach(d => {
      const dVN = this.formatDateVN(d);
      const isToday = this.dateToInt(d) === todayInt;
      const colEl = document.createElement('div');
      colEl.className = `bk-week-col ${isToday ? 'is-today' : ''}`;
      colEl.style.height = totalHeight + 'px';

      for (let h = this.WEEK_START_HOUR; h <= this.WEEK_END_HOUR; h++) {
        const slot = document.createElement('div');
        slot.className = 'bk-week-slot';
        const fromStr = `${String(h).padStart(2, '0')}:00`;
        const toStr = `${String(Math.min(24, h + 1)).padStart(2, '0')}:00`;
        slot.innerHTML = `<span class="bk-slot-add-hint">+ Thêm ${fromStr}</span>`;
        slot.addEventListener('click', () => {
          this.openBookingModal({ presetDate: dVN, presetTuGio: fromStr, presetDenGio: toStr });
        });
        colEl.appendChild(slot);
      }

      const dayLocks = this.getLocksForDate(d);
      dayLocks.forEach(lk => {
        const sMin = Courts.timeToMinutes(lk.TuGio);
        const eMin = Courts.timeToMinutes(lk.DenGio);
        if (sMin === null || eMin === null || eMin <= sMin) return;

        const topPx = Math.max(0, ((sMin - startMinBase) / 60) * this.HOUR_HEIGHT);
        const heightPx = Math.max(20, ((eMin - sMin) / 60) * this.HOUR_HEIGHT);
        const lockEl = document.createElement('div');
        lockEl.className = 'bk-lock-zone';
        lockEl.style.top = topPx + 'px';
        lockEl.style.height = Math.min(heightPx, totalHeight - topPx) + 'px';
        lockEl.textContent = `🔒 ${lk.TuGio}–${lk.DenGio} ${lk.MoTa || lk.TanSuat}`;
        colEl.appendChild(lockEl);
      });

      const dayItems = (byDate[dVN] || []).slice().sort((a, b) =>
        (Courts.timeToMinutes(a.TuGio) || 0) - (Courts.timeToMinutes(b.TuGio) || 0)
      );
      const conflictIds = this.findConflictingIds(dayItems);

      dayItems.forEach((bk, idx) => {
        const sMin = Courts.timeToMinutes(bk.TuGio);
        const eMin = Courts.timeToMinutes(bk.DenGio);
        if (sMin === null || eMin === null) return;

        const topPx = Math.max(0, ((sMin - startMinBase) / 60) * this.HOUR_HEIGHT);
        const heightPx = Math.max(58, ((eMin - sMin) / 60) * this.HOUR_HEIGHT);
        const isConflict = conflictIds.has(bk.MaBooking);
        const itemEl = this.createBookingItemElement(bk, isConflict);

        itemEl.style.top = topPx + 'px';
        itemEl.style.height = heightPx + 'px';
        const offset = isConflict ? (idx % 2) * 8 : 0;
        itemEl.style.left = (3 + offset) + 'px';
        itemEl.style.right = '3px';
        itemEl.style.width = 'auto';

        colEl.appendChild(itemEl);
        if (flashId && bk.MaBooking === flashId) {
          if (flashType === 'added') SyncUI.flashAdded(itemEl);
          else if (flashType === 'updated') SyncUI.flashUpdated(itemEl);
        }
      });

      weekBody.appendChild(colEl);
    });
  },

  /* =========================================================
     4. MENU CHUỘT PHẢI ĐỔI TRẠNG THÁI THEO LUỒNG
  ========================================================= */
  showContextMenu(x, y, bk, opts = {}) {
    this.ensureContextMenuCloseBound();
    this.hideContextMenu();
    const menu = document.createElement('div');
    menu.id = 'bk-context-menu';
    menu.className = 'bk-context-menu';

    const statuses = [
      { name: 'Chờ xác nhận', dot: 'pending' },
      { name: 'Đã xác nhận', dot: 'confirmed' },
      { name: 'Đang thực hiện', dot: 'ongoing' },
      { name: 'Đã hoàn thành', dot: 'done' }
    ];

    menu.innerHTML = `
      <div class="bk-ctx-title">Chuyển trạng thái lịch</div>
      ${statuses.map(s => `
        <button type="button" class="bk-ctx-item ${bk.TrangThai === s.name ? 'active-st' : ''}" data-new-st="${s.name}">
          <span class="bk-dot ${s.dot}"></span>
          <span>${s.name}${bk.TrangThai === s.name ? ' (Hiện tại)' : ''}</span>
        </button>
      `).join('')}
      <div class="bk-ctx-divider"></div>
      <button type="button" class="bk-ctx-item danger" data-new-st="Đã huỷ">✕ Đã huỷ (Ẩn khỏi lịch)</button>
      <div class="bk-ctx-divider"></div>
      <button type="button" class="bk-ctx-item" data-act="edit">✎ Chỉnh sửa chi tiết</button>
      <button type="button" class="bk-ctx-item danger" data-act="delete">🗑 Xoá lịch tập</button>
    `;

    document.body.appendChild(menu);
    const rect = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(x, window.innerWidth - rect.width - 12)) + 'px';
    menu.style.top = Math.max(8, Math.min(y, window.innerHeight - rect.height - 12)) + 'px';

    menu.querySelectorAll('[data-new-st]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.hideContextMenu();
        this.quickChangeStatus(bk, btn.dataset.newSt, opts);
      });
    });

    menu.querySelector('[data-act="edit"]').addEventListener('click', (e) => {
      e.stopPropagation();
      this.hideContextMenu();
      if (typeof opts.onEditRequest === 'function') {
        opts.onEditRequest(bk);
      } else {
        this.openBookingModal({ bookingObj: bk, onChange: opts.onChange });
      }
    });

    menu.querySelector('[data-act="delete"]').addEventListener('click', (e) => {
      e.stopPropagation();
      this.hideContextMenu();
      this.confirmDeleteBooking(bk, opts);
    });
  },

  hideContextMenu() {
    const old = document.getElementById('bk-context-menu');
    if (old) old.remove();
  },

  async quickChangeStatus(bk, newStatus, opts = {}) {
    try {
      const res = await SyncUI.run('Đang cập nhật trạng thái...', () =>
        API.post('updateBookingStatus', { maBooking: bk.MaBooking, trangThai: newStatus }, { showProgress: false })
      );
      if (!res) return;

      if (res.success) {
        Utils.showToast(res.message, 'success');
        if (newStatus === 'Đã huỷ') {
          const el = document.querySelector(`.bk-item[data-booking-id="${bk.MaBooking}"]`);
          if (el && document.getElementById('bk-calendar-host')) {
            SyncUI.animateDelete(el, () => {
              this.items = this.items.filter(x => x.MaBooking !== bk.MaBooking);
              this.renderCalendar();
            });
          } else {
            this.items = this.items.filter(x => x.MaBooking !== bk.MaBooking);
          }
        } else {
          const found = this.items.find(x => x.MaBooking === bk.MaBooking);
          if (found) found.TrangThai = newStatus;
          if (document.getElementById('bk-calendar-host')) {
            this.renderCalendar(bk.MaBooking, 'updated');
          }
        }

        if (typeof opts.onChange === 'function') {
          opts.onChange({
            action: newStatus === 'Đã huỷ' ? 'cancelled' : 'updated',
            maBooking: bk.MaBooking,
            newStatus
          });
        }
      } else {
        Utils.showToast(res.message || 'Cập nhật thất bại.', 'error');
      }
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
    }
  },

  /* =========================================================
     5. RICH SUGGESTION COMBOBOX & TÍNH GIÁ THUÊ SÂN ƯỚC TÍNH (CÓ XÉT THỨ)
  ========================================================= */
  initRichCombo({ containerId, list, initialId, placeholder, idKey, displayFn, searchFn, renderOptionHtml, onSelect }) {
    const host = document.getElementById(containerId);
    if (!host) return null;

    let selectedId = initialId || '';
    const foundInit = list.find(x => x[idKey] === selectedId);
    let displayVal = foundInit ? displayFn(foundInit) : (selectedId || '');

    host.innerHTML = `
      <div class="combo-box">
        <div class="combo-input-wrap">
          <input type="text" class="combo-input" autocomplete="off"
            placeholder="${Utils.escapeHTML(placeholder)}" value="${Utils.escapeHTML(displayVal)}" required>
          <svg class="combo-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="6 9 12 15 18 9"/></svg>
        </div>
        <div class="combo-dropdown hidden"></div>
      </div>
    `;

    const box = host.querySelector('.combo-box');
    const input = host.querySelector('.combo-input');
    const dropdown = host.querySelector('.combo-dropdown');

    const renderOpts = (kw = '') => {
      const q = Students.normalizeVN(kw);
      const filtered = q ? list.filter(it => Students.normalizeVN(searchFn(it)).includes(q)) : list;
      if (!filtered.length) {
        dropdown.innerHTML = `<div class="combo-empty">Không tìm thấy kết quả phù hợp</div>`;
        return;
      }
      dropdown.innerHTML = filtered.slice(0, 60).map(it => {
        const sel = it[idKey] === selectedId ? 'selected' : '';
        return `<div class="combo-option ${sel}" data-id="${Utils.escapeHTML(it[idKey])}">${renderOptionHtml(it)}</div>`;
      }).join('');

      dropdown.querySelectorAll('.combo-option').forEach(opt => {
        opt.addEventListener('mousedown', (e) => {
          e.preventDefault();
          selectedId = opt.dataset.id;
          const obj = list.find(x => x[idKey] === selectedId);
          displayVal = obj ? displayFn(obj) : selectedId;
          input.value = displayVal;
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
      box.classList.add('open');
      dropdown.classList.remove('hidden');
      renderOpts(input.value);
      if (typeof onSelect === 'function') onSelect('', null);
    });
    input.addEventListener('blur', () => {
      setTimeout(() => {
        box.classList.remove('open');
        dropdown.classList.add('hidden');
      }, 150);
    });

    return { getId: () => selectedId };
  },

  calculateEstimatedCourtFee(maSan, selectedPriceObj, dateStr, tuGio, denGio) {
    const fMin = Courts.timeToMinutes(tuGio);
    const tMin = Courts.timeToMinutes(denGio);
    if (!maSan || !selectedPriceObj || fMin === null || tMin === null || fMin >= tMin) return null;

    const targetDate = this.parseDateVN(dateStr);
    const targetInt = targetDate ? this.dateToInt(targetDate) : null;
    const courtTypeName = String(selectedPriceObj.TenSan || '').trim().toLowerCase();

    const validPrices = (this.options.prices || []).filter(p => {
      if (p.MaSan !== maSan) return false;
      if (String(p.TenSan || '').trim().toLowerCase() !== courtTypeName) return false;
      if (targetInt !== null) {
        const dFrom = this.parseDateVN(p.ApDungTuNgay);
        const dTo = this.parseDateVN(p.ApDungDenNgay);
        if (dFrom && targetInt < this.dateToInt(dFrom)) return false;
        if (dTo && targetInt > this.dateToInt(dTo)) return false;
      }
      if (!Courts.doesThuMatchDate(p.Thu, dateStr)) return false;
      return true;
    });

    const bySpecificWeekdayFirst = (a, b) => {
      const aSpec = Courts.parseThuList(a.Thu).length > 0 ? 0 : 1;
      const bSpec = Courts.parseThuList(b.Thu).length > 0 ? 0 : 1;
      return aSpec - bSpec;
    };

    const baseRows = validPrices.filter(p => p.LoaiGia === 'Giá cơ bản').sort(bySpecificWeekdayFirst);
    const baseRow = baseRows[0] || selectedPriceObj;
    const baseRate = Number(String(baseRow.DonGiaThue || '0').replace(/[^\d.-]/g, '')) || 0;
    const slotRows = validPrices.filter(p => p.LoaiGia === 'Giá theo khung giờ').sort(bySpecificWeekdayFirst);

    let totalCost = 0;
    for (let m = fMin; m < tMin; m++) {
      let rate = baseRate;
      for (let i = 0; i < slotRows.length; i++) {
        const s = Courts.timeToMinutes(slotRows[i].GioTu);
        const e = Courts.timeToMinutes(slotRows[i].GioDen);
        if (s !== null && e !== null && m >= s && m < e) {
          rate = Number(String(slotRows[i].DonGiaThue || '0').replace(/[^\d.-]/g, '')) || 0;
          break;
        }
      }
      totalCost += rate / 60;
    }

    return Math.round(totalCost);
  },

  /* =========================================================
     6. MODAL THÊM / SỬA BOOKING
        (LOẠI SÂN NẰM DƯỚI KHUNG GIỜ & LỌC THEO NGÀY + THỨ + GIỜ)
  ========================================================= */
  openBookingModal({ bookingObj = null, presetDate = '', presetTuGio = '', presetDenGio = '', onChange = null } = {}) {
    this.destroyPickers();
    this.hideHoverCard();
    const isEdit = Boolean(bookingObj && bookingObj.MaBooking);
    let selectedStatus = isEdit ? bookingObj.TrangThai : 'Chờ xác nhận';
    let selectedMaSan = isEdit ? (bookingObj.MaSan || '') : '';
    let selectedMaGiaSan = isEdit ? (bookingObj.MaGiaSan || '') : '';
    let userManuallyPickedPrice = isEdit && Boolean(selectedMaGiaSan);

    const defaultDate = isEdit ? bookingObj.NgayBooking : (presetDate || this.formatDateVN(new Date()));
    const defaultTuGio = isEdit ? (bookingObj.TuGio || '') : presetTuGio;
    const defaultDenGio = isEdit ? (bookingObj.DenGio || '') : presetDenGio;
    const hasNhatBanh = isEdit && bookingObj['DichVu-NhatBanh'] === 'Có';
    const hasNuocUong = isEdit && bookingObj['DichVu-NuocUong'] === 'Có';

    let modal = document.getElementById('cas-booking-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-booking-modal';
      modal.className = 'modal-overlay hidden';
      document.body.appendChild(modal);
    }

    const statusList = isEdit
      ? ['Chờ xác nhận', 'Đã xác nhận', 'Đang thực hiện', 'Đã hoàn thành', 'Đã huỷ']
      : ['Chờ xác nhận', 'Đã xác nhận'];

    modal.innerHTML = `
      <div class="modal-card modal-lg">
        <div class="modal-header">
          <h3>${isEdit ? 'Chỉnh sửa lịch huấn luyện' : 'Thêm lịch huấn luyện mới'}</h3>
          <button type="button" class="icon-btn" id="btn-close-bk-modal">✕</button>
        </div>
        <form id="booking-form" class="modal-body">
          <div id="bk-warnings-host"></div>

          <div class="form-grid-2">
            <div class="form-group">
              <label>Học viên <span class="req">*</span></label>
              <div id="bk-combo-student"></div>
            </div>
            <div class="form-group">
              <label>Sân tập <span class="req">*</span></label>
              <div id="bk-combo-court"></div>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label for="bk-ngay">Ngày booking <span class="req">*</span></label>
              <div class="date-input-wrap">
                <input type="text" id="bk-ngay" value="${Utils.escapeHTML(defaultDate)}" required>
                <svg class="date-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              </div>
            </div>
            <div class="form-group">
              <label for="bk-thoiluong">Thời lượng (giờ - tự động tính)</label>
              <input type="text" id="bk-thoiluong" readonly style="background:#f1f5f9;font-weight:700;color:var(--primary);"
                value="${isEdit ? Utils.escapeHTML(bookingObj.ThoiLuong + ' giờ') : '—'}">
            </div>
          </div>

          <!-- 2 Box Chọn / Gõ Khung giờ tập -->
          <div class="time-range-panel">
            <div class="time-range-grid">
              <div id="bk-time-from"></div>
              <div class="time-range-arrow">→</div>
              <div id="bk-time-to"></div>
            </div>
            <div id="bk-time-summary" class="time-summary-bar">
              <span>Chọn hoặc gõ Giờ từ và Giờ đến</span>
            </div>
          </div>

          <!-- Cụm Loại sân (dời xuống dưới Khung giờ & tự lọc theo Ngày, Thứ + Khung giờ tập) -->
          <div class="form-group">
            <label id="bk-price-picker-label">Loại sân (Lọc theo Ngày, Thứ &amp; Khung giờ tập)</label>
            <div id="bk-price-picker-host"></div>
            <div id="bk-estimate-host"></div>
          </div>

          <div class="form-group">
            <label>Dịch vụ cộng thêm</label>
            <div class="bk-addon-grid">
              <label class="bk-addon-card ${hasNhatBanh ? 'checked' : ''}">
                <input type="checkbox" id="bk-nhatbanh" ${hasNhatBanh ? 'checked' : ''}>
                <div><strong>Nhặt banh</strong><div style="font-size:12px;color:#64748b;">Hỗ trợ nhặt bóng trong buổi tập</div></div>
              </label>
              <label class="bk-addon-card ${hasNuocUong ? 'checked' : ''}">
                <input type="checkbox" id="bk-nuocuong" ${hasNuocUong ? 'checked' : ''}>
                <div><strong>Nước uống</strong><div style="font-size:12px;color:#64748b;">Chuẩn bị nước uống cho học viên</div></div>
              </label>
            </div>
          </div>

          <div class="form-group">
            <label>Trạng thái lịch tập</label>
            <div class="bk-status-pills" id="bk-status-pills">
              ${statusList.map(st => `
                <button type="button" class="bk-st-btn ${st === selectedStatus ? 'selected' : ''}" data-st="${st}">${st}</button>
              `).join('')}
            </div>
          </div>

          <div class="form-group">
            <label for="bk-ghichu">Ghi chú</label>
            <input type="text" id="bk-ghichu" placeholder="Ghi chú thêm cho buổi tập (không bắt buộc)"
              value="${Utils.escapeHTML((bookingObj && bookingObj.GhiChu) || '')}">
          </div>

          <div class="modal-actions" style="justify-content:space-between;">
            <div>
              ${isEdit ? `<button type="button" class="btn btn-danger-soft" id="btn-bk-del-modal">Xoá lịch này</button>` : ''}
            </div>
            <div style="display:flex;gap:10px;">
              <button type="button" class="btn btn-outline" id="btn-cancel-bk-modal">Huỷ bỏ</button>
              <button type="submit" class="btn btn-primary" id="btn-save-bk">${isEdit ? 'Lưu thay đổi' : 'Tạo lịch tập'}</button>
            </div>
          </div>
        </form>
      </div>
    `;

    const closeModal = () => {
      this.destroyPickers();
      modal.classList.add('hidden');
    };
    document.getElementById('btn-close-bk-modal').onclick = closeModal;
    document.getElementById('btn-cancel-bk-modal').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    let fromBox = null;
    let toBox = null;

    const updateEstimatedFee = () => {
      const estHost = document.getElementById('bk-estimate-host');
      if (!estHost) return;
      const priceObj = (this.options.prices || []).find(p => p.MaGiaSan === selectedMaGiaSan);
      const dateVal = document.getElementById('bk-ngay').value.trim();
      const fVal = fromBox ? fromBox.getValue() : '';
      const tVal = toBox ? toBox.getValue() : '';

      const est = this.calculateEstimatedCourtFee(selectedMaSan, priceObj, dateVal, fVal, tVal);
      if (est === null) {
        estHost.innerHTML = '';
        return;
      }
      const weekday = Courts.getWeekdayFromDateVN(dateVal);
      estHost.innerHTML = `
        <div class="bk-estimate-box">
          <div class="bk-estimate-label">Giá thuê sân ước tính (${Utils.escapeHTML(priceObj.TenSan)}${weekday ? ' • ' + Utils.escapeHTML(weekday) : ''} • ${fVal}–${tVal}):</div>
          <div class="bk-estimate-val">${Courts.formatMoneyDisplay(est)}</div>
        </div>
      `;
    };

    const renderPricePicker = () => {
      const host = document.getElementById('bk-price-picker-host');
      const estHost = document.getElementById('bk-estimate-host');
      const labelEl = document.getElementById('bk-price-picker-label');
      const dateVal = document.getElementById('bk-ngay').value.trim();
      const weekday = Courts.getWeekdayFromDateVN(dateVal);

      if (labelEl) {
        labelEl.innerHTML = weekday
          ? `Loại sân (Đang lọc theo <strong>${Utils.escapeHTML(weekday)}</strong>, Ngày ${Utils.escapeHTML(dateVal)} &amp; Khung giờ)`
          : 'Loại sân (Lọc theo Ngày, Thứ &amp; Khung giờ tập)';
      }

      if (!selectedMaSan) {
        host.innerHTML = `<div style="font-size:13px;color:#64748b;padding:8px 12px;background:#f8fafc;border-radius:9px;">Vui lòng chọn Sân tập để xem các loại sân &amp; bảng giá tương ứng.</div>`;
        estHost.innerHTML = '';
        return;
      }

      const targetDate = this.parseDateVN(dateVal);
      const targetInt = targetDate ? this.dateToInt(targetDate) : null;
      const fVal = fromBox ? fromBox.getValue() : '';
      const tVal = toBox ? toBox.getValue() : '';
      const fMin = Courts.timeToMinutes(fVal);
      const tMin = Courts.timeToMinutes(tVal);
      const hasValidTime = fMin !== null && tMin !== null && fMin < tMin;

      const filteredPrices = (this.options.prices || []).filter(p => {
        if (p.MaSan !== selectedMaSan) return false;

        if (targetInt !== null) {
          const dFrom = this.parseDateVN(p.ApDungTuNgay);
          const dTo = this.parseDateVN(p.ApDungDenNgay);
          if (dFrom && targetInt < this.dateToInt(dFrom)) return false;
          if (dTo && targetInt > this.dateToInt(dTo)) return false;
        }

        if (!Courts.doesThuMatchDate(p.Thu, dateVal)) return false;

        if (hasValidTime && p.LoaiGia === 'Giá theo khung giờ') {
          const pS = Courts.timeToMinutes(p.GioTu);
          const pE = Courts.timeToMinutes(p.GioDen);
          if (pS !== null && pE !== null) {
            return fMin < pE && pS < tMin;
          }
        }
        return true;
      }).sort((a, b) => {
        const aType = a.LoaiGia === 'Giá theo khung giờ' ? 0 : 1;
        const bType = b.LoaiGia === 'Giá theo khung giờ' ? 0 : 1;
        if (aType !== bType) return aType - bType;

        const aSpec = Courts.parseThuList(a.Thu).length > 0 ? 0 : 1;
        const bSpec = Courts.parseThuList(b.Thu).length > 0 ? 0 : 1;
        return aSpec - bSpec;
      });

      if (!filteredPrices.length) {
        selectedMaGiaSan = '';
        userManuallyPickedPrice = false;
        host.innerHTML = `<div style="font-size:13px;color:#b45309;padding:8px 12px;background:#fffbeb;border:1px solid #fde68a;border-radius:9px;">Không có bảng giá nào áp dụng cho sân này vào ${Utils.escapeHTML(weekday ? weekday + ' (' + dateVal + ')' : 'ngày/khung giờ đã chọn')}.</div>`;
        estHost.innerHTML = '';
        return;
      }

      if (!selectedMaGiaSan || !filteredPrices.some(p => p.MaGiaSan === selectedMaGiaSan)) {
        userManuallyPickedPrice = false;
        selectedMaGiaSan = filteredPrices[0].MaGiaSan;
      } else if (!userManuallyPickedPrice) {
        selectedMaGiaSan = filteredPrices[0].MaGiaSan;
      }

      host.innerHTML = `
        <div class="bk-price-picker-grid">
          ${filteredPrices.map(p => {
            const isSel = p.MaGiaSan === selectedMaGiaSan;
            const timeTxt = p.LoaiGia === 'Giá theo khung giờ' ? `Khung ${p.GioTu}–${p.GioDen}` : 'Giá cơ bản';
            const thuTxt = Courts.formatThuCompact(p.Thu);
            return `
              <button type="button" class="bk-price-card ${isSel ? 'selected' : ''}" data-price-id="${Utils.escapeHTML(p.MaGiaSan)}">
                <div class="bk-price-card-name">${Utils.escapeHTML(p.TenSan)}</div>
                <div class="bk-price-card-rate">${Courts.formatMoneyDisplay(p.DonGiaThue)}/giờ</div>
                <div class="bk-price-card-sub">${Utils.escapeHTML(timeTxt)} • ${Utils.escapeHTML(thuTxt)}</div>
              </button>
            `;
          }).join('')}
        </div>
      `;

      host.querySelectorAll('.bk-price-card').forEach(btn => {
        btn.addEventListener('click', () => {
          selectedMaGiaSan = btn.dataset.priceId;
          userManuallyPickedPrice = true;
          host.querySelectorAll('.bk-price-card').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          updateEstimatedFee();
        });
      });

      updateEstimatedFee();
    };

    const studentCombo = this.initRichCombo({
      containerId: 'bk-combo-student',
      list: this.options.students || [],
      initialId: isEdit ? bookingObj.MaHocVien : '',
      placeholder: 'Gõ tên hoặc số điện thoại học viên...',
      idKey: 'MaHocVien',
      displayFn: (s) => `${s.TenHocVien}${s.SoDienThoai ? ' - ' + s.SoDienThoai : ''}`,
      searchFn: (s) => `${s.TenHocVien} ${s.BietDanh} ${s.SoDienThoai} ${s.MaHocVien}`,
      renderOptionHtml: (s) => {
        const init = (s.TenHocVien || 'HV').trim().charAt(0).toUpperCase();
        const av = s.HinhAnhDaiDien
          ? `<img class="bk-opt-avatar" src="${Utils.escapeHTML(s.HinhAnhDaiDien)}" alt="">`
          : `<span class="bk-opt-avatar">${Utils.escapeHTML(init)}</span>`;
        return `
          <div class="bk-opt-row">
            ${av}
            <div class="bk-opt-info">
              <div class="bk-opt-title">${Utils.escapeHTML(s.TenHocVien)}</div>
              <div class="bk-opt-sub">${Utils.escapeHTML(s.SoDienThoai || 'Chưa có SĐT')}</div>
            </div>
          </div>
        `;
      }
    });

    const courtCombo = this.initRichCombo({
      containerId: 'bk-combo-court',
      list: this.options.courts || [],
      initialId: selectedMaSan,
      placeholder: 'Gõ tên sân hoặc địa chỉ...',
      idKey: 'MaSan',
      displayFn: (c) => c.TenSan,
      searchFn: (c) => `${c.TenSan} ${c.DiaChi} ${c.MaSan}`,
      renderOptionHtml: (c) => `
        <div class="bk-opt-info">
          <div class="bk-opt-title">${Utils.escapeHTML(c.TenSan)}</div>
          <div class="bk-opt-sub">${Utils.escapeHTML(c.DiaChi || 'Chưa cập nhật địa chỉ')}</div>
        </div>
      `,
      onSelect: (newMaSan) => {
        selectedMaSan = newMaSan;
        userManuallyPickedPrice = false;
        renderPricePicker();
      }
    });

    ['bk-nhatbanh', 'bk-nuocuong'].forEach(id => {
      const cb = document.getElementById(id);
      cb.addEventListener('change', () => {
        cb.closest('.bk-addon-card').classList.toggle('checked', cb.checked);
      });
    });

    modal.querySelectorAll('#bk-status-pills .bk-st-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        modal.querySelectorAll('#bk-status-pills .bk-st-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedStatus = btn.dataset.st;
      });
    });

    const checkTimeAndWarnings = () => {
      const sumEl = document.getElementById('bk-time-summary');
      const durEl = document.getElementById('bk-thoiluong');
      const warnHost = document.getElementById('bk-warnings-host');
      const fVal = fromBox ? fromBox.getValue() : '';
      const tVal = toBox ? toBox.getValue() : '';
      const dateVal = document.getElementById('bk-ngay').value.trim();

      renderPricePicker();

      if (!fVal || !tVal) {
        durEl.value = '—';
        sumEl.className = 'time-summary-bar';
        sumEl.innerHTML = '<span>Chọn hoặc gõ Giờ từ và Giờ đến (VD: 17:00 → 19:00)</span>';
        warnHost.innerHTML = '';
        return;
      }

      const fMin = Courts.timeToMinutes(fVal);
      const tMin = Courts.timeToMinutes(tVal);
      if (fMin >= tMin) {
        durEl.value = 'Không hợp lệ';
        sumEl.className = 'time-summary-bar invalid';
        sumEl.innerHTML = '<span>Giờ từ phải trước Giờ đến.</span>';
        warnHost.innerHTML = '';
        return;
      }

      const hrs = Math.round(((tMin - fMin) / 60) * 100) / 100;
      durEl.value = `${hrs} giờ`;
      sumEl.className = 'time-summary-bar';
      sumEl.innerHTML = `<span>Khung giờ: <strong>${fVal} → ${tVal}</strong></span><span>Thời lượng: <strong>${hrs} giờ</strong></span>`;

      const warnings = [];
      const matchedLocks = this.findMatchingLocks(dateVal, fVal, tVal);
      if (matchedLocks.length) {
        const lockText = matchedLocks.map(l => `${l.TanSuat} (${l.TuGio}–${l.DenGio}${l.MoTa ? ': ' + l.MoTa : ''})`).join('; ');
        warnings.push(`<div class="bk-warning-banner lock-warn">⚠ <span><strong>Cảnh báo trùng lịch khoá:</strong> Khung giờ này đang bị khoá (${Utils.escapeHTML(lockText)}). Bạn vẫn có thể tiếp tục đặt lịch nếu cần.</span></div>`);
      }

      const overlapped = this.items.filter(it => {
        if (it.TrangThai === 'Đã huỷ') return false;
        if (isEdit && it.MaBooking === bookingObj.MaBooking) return false;
        if (it.NgayBooking !== dateVal) return false;
        const s = Courts.timeToMinutes(it.TuGio);
        const e = Courts.timeToMinutes(it.DenGio);
        return s !== null && e !== null && fMin < e && s < tMin;
      });
      if (overlapped.length) {
        const names = overlapped.map(o => `${o.TenHocVien} (${o.TuGio}–${o.DenGio})`).join(', ');
        warnings.push(`<div class="bk-warning-banner overlap-warn">⚠ <span><strong>Cảnh báo trùng lịch tập:</strong> Va chạm thời gian với ${Utils.escapeHTML(names)}. Bạn vẫn có thể lưu và hệ thống sẽ đánh dấu cảnh báo đỏ trên lịch.</span></div>`);
      }

      warnHost.innerHTML = warnings.join('');
    };

    if (typeof flatpickr !== 'undefined') {
      const fp = flatpickr('#bk-ngay', {
        locale: 'vn',
        dateFormat: 'd/m/Y',
        allowInput: true,
        disableMobile: true,
        onChange: checkTimeAndWarnings
      });
      this.pickers.push(fp);
    }

    fromBox = Courts.initTimeBox('bk-time-from', 'Giờ từ', defaultTuGio, checkTimeAndWarnings);
    toBox = Courts.initTimeBox('bk-time-to', 'Giờ đến', defaultDenGio, checkTimeAndWarnings);
    checkTimeAndWarnings();

    const delBtn = document.getElementById('btn-bk-del-modal');
    if (delBtn && isEdit) {
      delBtn.addEventListener('click', () => {
        closeModal();
        this.confirmDeleteBooking(bookingObj, { onChange });
      });
    }

    document.getElementById('booking-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const maHV = studentCombo.getId();
      const maSan = courtCombo.getId();
      const ngay = document.getElementById('bk-ngay').value.trim();
      const tuGio = fromBox.getValue();
      const denGio = toBox.getValue();

      if (!maHV) { Utils.showToast('Vui lòng chọn học viên từ danh sách gợi ý.', 'error'); return; }
      if (!maSan) { Utils.showToast('Vui lòng chọn sân tập từ danh sách gợi ý.', 'error'); return; }
      if (!ngay) { Utils.showToast('Vui lòng chọn ngày booking.', 'error'); return; }

      const fMin = Courts.timeToMinutes(tuGio);
      const tMin = Courts.timeToMinutes(denGio);
      if (fMin === null || tMin === null || fMin >= tMin) {
        Utils.showToast('Giờ từ phải trước Giờ đến.', 'error');
        return;
      }

      const btn = document.getElementById('btn-save-bk');
      btn.disabled = true;
      btn.textContent = 'Đang lưu...';

      try {
        const res = await SyncUI.run(isEdit ? 'Đang cập nhật lịch tập...' : 'Đang tạo lịch tập...', () =>
          API.post('saveBooking', {
            booking: {
              MaBooking: isEdit ? bookingObj.MaBooking : '',
              MaHocVien: maHV,
              MaSan: maSan,
              MaGiaSan: selectedMaGiaSan,
              NgayBooking: ngay,
              TuGio: tuGio,
              DenGio: denGio,
              'DichVu-NhatBanh': document.getElementById('bk-nhatbanh').checked ? 'Có' : '',
              'DichVu-NuocUong': document.getElementById('bk-nuocuong').checked ? 'Có' : '',
              GhiChu: document.getElementById('bk-ghichu').value.trim(),
              TrangThai: selectedStatus
            }
          }, { showProgress: false })
        );
        if (!res) return;

        if (res.success) {
          Utils.showToast(res.message, 'success');
          closeModal();

          const saved = res.data.item;
          const idx = this.items.findIndex(x => x.MaBooking === saved.MaBooking);
          if (saved.TrangThai === 'Đã huỷ') {
            this.items = this.items.filter(x => x.MaBooking !== saved.MaBooking);
            if (document.getElementById('bk-calendar-host')) {
              this.renderCalendar();
            }
          } else {
            if (idx !== -1) this.items[idx] = saved;
            else this.items.push(saved);
            if (document.getElementById('bk-calendar-host')) {
              this.renderCalendar(saved.MaBooking, isEdit ? 'updated' : 'added');
            }
          }

          if (typeof onChange === 'function') {
            onChange({
              action: saved.TrangThai === 'Đã huỷ' ? 'cancelled' : (isEdit ? 'updated' : 'added'),
              maBooking: saved.MaBooking,
              item: saved
            });
          }
        } else {
          Utils.showToast(res.message || 'Lưu thất bại.', 'error');
        }
      } catch (err) {
        Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = isEdit ? 'Lưu thay đổi' : 'Tạo lịch tập';
      }
    });

    modal.classList.remove('hidden');
  },

  confirmDeleteBooking(bk, opts = {}) {
    Students.showConfirmModal({
      title: 'Xác nhận xoá lịch huấn luyện',
      message: `Xoá lịch của <strong>${Utils.escapeHTML(bk.TenHocVien)}</strong> ngày <strong>${Utils.escapeHTML(bk.NgayBooking)}</strong> (${Utils.escapeHTML(bk.TuGio)}–${Utils.escapeHTML(bk.DenGio)})?`,
      confirmText: 'Xoá lịch tập',
      variant: 'danger',
      onConfirm: async () => {
        try {
          const res = await SyncUI.run('Đang xoá lịch tập...', () =>
            API.post('deleteBooking', { maBooking: bk.MaBooking }, { showProgress: false })
          );
          if (!res) return;

          if (res.success) {
            Utils.showToast(res.message, 'success');
            const el = document.querySelector(`.bk-item[data-booking-id="${bk.MaBooking}"]`);
            if (el && document.getElementById('bk-calendar-host')) {
              SyncUI.animateDelete(el, () => {
                this.items = this.items.filter(x => x.MaBooking !== bk.MaBooking);
                this.renderCalendar();
              });
            } else {
              this.items = this.items.filter(x => x.MaBooking !== bk.MaBooking);
            }

            if (typeof opts.onChange === 'function') {
              opts.onChange({
                action: 'deleted',
                maBooking: bk.MaBooking
              });
            }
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