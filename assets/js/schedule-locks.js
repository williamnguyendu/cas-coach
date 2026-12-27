/**
 * schedule-locks.js - Cài đặt Khoá lịch huấn luyện
 * - Bên trái: Danh sách khoá định kỳ (Hằng ngày, Hằng tuần, Hằng tháng, Hằng năm)
 * - Bên phải: Lịch tháng tương tác (rê chuột hiện nút + Thêm cho Một lần, hiển thị tất cả tần suất)
 * - Tích hợp SyncUI cập nhật tại chỗ không reload trang
 */
const ScheduleLocks = {
  items: [],
  filterFreq: '',
  viewYear: new Date().getFullYear(),
  viewMonth: new Date().getMonth(), // 0-11
  pickers: [],

  freqClass(tanSuat) {
    switch (tanSuat) {
      case 'Một lần': return 'freq-once';
      case 'Hằng ngày': return 'freq-daily';
      case 'Hằng tuần': return 'freq-weekly';
      case 'Hằng tháng': return 'freq-monthly';
      case 'Hằng năm': return 'freq-yearly';
      default: return 'freq-daily';
    }
  },

  parseDateVN(dateStr) {
    const s = String(dateStr || '').trim();
    if (!s) return null;
    const parts = s.split('/');
    if (parts.length !== 3) return null;
    const dd = parseInt(parts[0], 10);
    const mm = parseInt(parts[1], 10);
    const yyyy = parseInt(parts[2], 10);
    if (isNaN(dd) || isNaN(mm) || isNaN(yyyy)) return null;
    return new Date(yyyy, mm - 1, dd);
  },

  dateToInt(d) {
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  },

  formatDateVN(d) {
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  },

  destroyPickers() {
    this.pickers.forEach(p => { if (p && p.destroy) p.destroy(); });
    this.pickers = [];
  },

  /* =========================================================
     1. KHỞI TẠO TRANG 2 CỘT
  ========================================================= */
  renderPage() {
    this.destroyPickers();
    Layout.setHash('settings-schedule');
    const now = new Date();
    this.viewYear = now.getFullYear();
    this.viewMonth = now.getMonth();

    const container = document.getElementById('main-content');
    document.getElementById('page-title').textContent = 'Cài đặt - Lịch huấn luyện';

    container.innerHTML = `
      <div class="sl-layout">
        <!-- BÊN TRÁI: DANH SÁCH KHOÁ ĐỊNH KỲ -->
        <section class="sl-panel">
          <div class="sl-panel-header">
            <div>
              <h3>Khoá lịch định kỳ</h3>
              <p>Thời gian không nhận book lịch (Hằng ngày / tuần / tháng / năm)</p>
            </div>
            <button type="button" id="btn-add-recurring-lock" class="btn btn-primary btn-sm">+ Thêm lịch khoá</button>
          </div>

          <div class="sl-filter-chips" id="sl-freq-filters">
            <button type="button" class="sl-chip-filter active" data-freq="">Tất cả</button>
            <button type="button" class="sl-chip-filter" data-freq="Hằng ngày">Hằng ngày</button>
            <button type="button" class="sl-chip-filter" data-freq="Hằng tuần">Hằng tuần</button>
            <button type="button" class="sl-chip-filter" data-freq="Hằng tháng">Hằng tháng</button>
            <button type="button" class="sl-chip-filter" data-freq="Hằng năm">Hằng năm</button>
          </div>

          <div id="sl-recurring-list" class="sl-recurring-list">
            ${Students.renderInlineLoaderHtml('Đang tải lịch khoá định kỳ...')}
          </div>
        </section>

        <!-- BÊN PHẢI: GIAO DIỆN LỊCH THÁNG -->
        <section class="sl-panel">
          <div class="sl-calendar-header">
            <div class="sl-cal-nav">
              <button type="button" id="sl-prev-month" class="icon-btn" title="Tháng trước">←</button>
              <div id="sl-month-title" class="sl-cal-month-title"></div>
              <button type="button" id="sl-next-month" class="icon-btn" title="Tháng sau">→</button>
              <button type="button" id="sl-today-btn" class="btn btn-outline btn-sm">Hôm nay</button>
            </div>

            <div class="sl-legend">
              <span class="sl-legend-item"><span class="sl-dot once"></span>Một lần</span>
              <span class="sl-legend-item"><span class="sl-dot daily"></span>Hằng ngày</span>
              <span class="sl-legend-item"><span class="sl-dot weekly"></span>Hằng tuần</span>
              <span class="sl-legend-item"><span class="sl-dot monthly"></span>Hằng tháng</span>
              <span class="sl-legend-item"><span class="sl-dot yearly"></span>Hằng năm</span>
            </div>
          </div>

          <!-- Dải lịch định kỳ áp dụng trên tháng -->
          <div id="sl-recurring-strip" class="sl-recurring-strip hidden"></div>

          <div class="sl-cal-weekdays">
            <div class="sl-cal-weekday">T2</div>
            <div class="sl-cal-weekday">T3</div>
            <div class="sl-cal-weekday">T4</div>
            <div class="sl-cal-weekday">T5</div>
            <div class="sl-cal-weekday">T6</div>
            <div class="sl-cal-weekday weekend">T7</div>
            <div class="sl-cal-weekday weekend">CN</div>
          </div>

          <div id="sl-calendar-grid" class="sl-cal-grid">
            <div style="grid-column:1/-1;background:#fff;">
              ${Students.renderInlineLoaderHtml('Đang tải lịch huấn luyện...')}
            </div>
          </div>
        </section>
      </div>
    `;

    document.getElementById('btn-add-recurring-lock').addEventListener('click', () => {
      this.openLockModal({ defaultFreq: 'Hằng ngày' });
    });

    document.querySelectorAll('#sl-freq-filters .sl-chip-filter').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#sl-freq-filters .sl-chip-filter').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.filterFreq = btn.dataset.freq;
        this.renderRecurringList();
      });
    });

    document.getElementById('sl-prev-month').addEventListener('click', () => {
      this.viewMonth--;
      if (this.viewMonth < 0) { this.viewMonth = 11; this.viewYear--; }
      this.renderCalendar();
    });
    document.getElementById('sl-next-month').addEventListener('click', () => {
      this.viewMonth++;
      if (this.viewMonth > 11) { this.viewMonth = 0; this.viewYear++; }
      this.renderCalendar();
    });
    document.getElementById('sl-today-btn').addEventListener('click', () => {
      const today = new Date();
      this.viewYear = today.getFullYear();
      this.viewMonth = today.getMonth();
      this.renderCalendar();
    });

    this.fetchLocks();
  },

  async fetchLocks() {
    try {
      const res = await API.post('listScheduleLocks');
      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải danh sách khoá lịch.', 'error');
        return;
      }
      this.items = (res.data && res.data.items) || [];
      this.renderRecurringList();
      this.renderCalendar();
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
    }
  },

  /* =========================================================
     2. RENDER CỘT TRÁI: DANH SÁCH KHOÁ ĐỊNH KỲ
  ========================================================= */
  renderRecurringList(flashId = '', flashType = '') {
    const listEl = document.getElementById('sl-recurring-list');
    if (!listEl) return;

    let recurring = this.items.filter(it => it.TanSuat !== 'Một lần');
    if (this.filterFreq) {
      recurring = recurring.filter(it => it.TanSuat === this.filterFreq);
    }

    if (!recurring.length) {
      listEl.innerHTML = `<div class="price-empty">Chưa có lịch khoá định kỳ nào.</div>`;
      return;
    }

    listEl.innerHTML = '';
    recurring.forEach(item => {
      const fCls = this.freqClass(item.TanSuat);
      const isOff = item.TrangThai === 'Không sử dụng';
      const card = document.createElement('div');
      card.className = `sl-item-card ${fCls} ${isOff ? 'is-off' : ''}`;
      card.dataset.lockId = item.MaKhoaLichHuanLuyen;

      card.innerHTML = `
        <div class="sl-item-top">
          <span class="sl-time-range">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            ${Utils.escapeHTML(item.TuGio)} – ${Utils.escapeHTML(item.DenGio)}
          </span>
          <span class="sl-freq-badge ${fCls}">${Utils.escapeHTML(item.TanSuat)}</span>
        </div>
        <div class="sl-item-desc">${Utils.escapeHTML(item.MoTa || 'Không có mô tả')}</div>
        <div class="sl-item-footer">
          <span class="status-pill ${isOff ? 'inactive' : 'active'}">${Utils.escapeHTML(item.TrangThai)}</span>
          <div class="row-actions">
            <button type="button" class="btn btn-outline btn-sm btn-edit-lock">Sửa</button>
            <button type="button" class="btn btn-danger-soft btn-sm btn-del-lock">Xoá</button>
          </div>
        </div>
      `;

      card.querySelector('.btn-edit-lock').addEventListener('click', () => {
        this.openLockModal({ lockObj: item });
      });
      card.querySelector('.btn-del-lock').addEventListener('click', () => {
        this.confirmDeleteLock(item);
      });

      listEl.appendChild(card);

      if (flashId && item.MaKhoaLichHuanLuyen === flashId) {
        if (flashType === 'added') SyncUI.flashAdded(card);
        else if (flashType === 'updated') SyncUI.flashUpdated(card);
      }
    });
  },

  /* =========================================================
     3. RENDER CỘT PHẢI: LỊCH THÁNG TƯƠNG TÁC
  ========================================================= */
  renderCalendar(flashId = '', flashType = '') {
    const titleEl = document.getElementById('sl-month-title');
    const gridEl = document.getElementById('sl-calendar-grid');
    const stripEl = document.getElementById('sl-recurring-strip');
    if (!titleEl || !gridEl) return;

    titleEl.textContent = `Tháng ${this.viewMonth + 1} / ${this.viewYear}`;

    // Dải lịch định kỳ (Hằng ngày / tuần / tháng / năm) ngay phía trên lưới lịch để bấm sửa/xoá nhanh
    const recurringAll = this.items.filter(it => it.TanSuat !== 'Một lần');
    if (stripEl) {
      if (recurringAll.length) {
        stripEl.classList.remove('hidden');
        stripEl.innerHTML = `<span class="sl-strip-label">Định kỳ:</span>`;
        recurringAll.forEach(r => {
          const fCls = this.freqClass(r.TanSuat);
          const isOff = r.TrangThai === 'Không sử dụng';
          const pill = document.createElement('button');
          pill.type = 'button';
          pill.className = `sl-strip-pill sl-freq-badge ${fCls} ${isOff ? 'is-off' : ''}`;
          pill.dataset.lockId = r.MaKhoaLichHuanLuyen;
          pill.title = `${r.TanSuat} (${r.TuGio} - ${r.DenGio}): ${r.MoTa || 'Bấm để sửa/xoá'}`;
          pill.textContent = `${r.TanSuat} • ${r.TuGio}–${r.DenGio}${r.MoTa ? ' (' + r.MoTa + ')' : ''}`;
          pill.addEventListener('click', () => this.openLockModal({ lockObj: r }));
          stripEl.appendChild(pill);
        });
      } else {
        stripEl.classList.add('hidden');
      }
    }

    // Chuẩn bị danh sách sự kiện "Một lần" & "Hằng ngày" để hiển thị lên ô ngày
    const onceLocks = this.items
      .filter(it => it.TanSuat === 'Một lần')
      .map(it => {
        const s = this.parseDateVN(it.TuNgay);
        const e = this.parseDateVN(it.DenNgay);
        return {
          item: it,
          startInt: s ? this.dateToInt(s) : null,
          endInt: e ? this.dateToInt(e) : null
        };
      });

    const dailyLocks = this.items.filter(it => it.TanSuat === 'Hằng ngày' && it.TrangThai === 'Đang sử dụng');

    // Tính ngày bắt đầu lưới lịch (Thứ 2 đầu tiên)
    const firstOfMonth = new Date(this.viewYear, this.viewMonth, 1);
    const firstWeekday = (firstOfMonth.getDay() + 6) % 7; // 0 = T2 ... 6 = CN
    const startDate = new Date(this.viewYear, this.viewMonth, 1 - firstWeekday);
    const todayInt = this.dateToInt(new Date());

    gridEl.innerHTML = '';

    // 42 ô (6 hàng x 7 ngày)
    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      const cellInt = this.dateToInt(cellDate);
      const cellVN = this.formatDateVN(cellDate);
      const isOtherMonth = cellDate.getMonth() !== this.viewMonth;
      const isToday = cellInt === todayInt;

      const cell = document.createElement('div');
      cell.className = `sl-cal-cell ${isOtherMonth ? 'other-month' : ''} ${isToday ? 'is-today' : ''}`;
      cell.dataset.date = cellVN;

      cell.innerHTML = `
        <div class="sl-cell-top">
          <span class="sl-day-num">${cellDate.getDate()}</span>
          <button type="button" class="sl-cell-add-btn" title="Thêm khoá lịch Một lần ngày ${cellVN}">+ Thêm</button>
        </div>
        <div class="sl-cell-events"></div>
      `;

      // Bấm nút + Thêm trên ô ngày -> Mở form thêm lịch "Một lần" điền sẵn ngày ô đó
      cell.querySelector('.sl-cell-add-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        this.openLockModal({ defaultFreq: 'Một lần', presetDate: cellVN });
      });

      const eventsWrap = cell.querySelector('.sl-cell-events');

      // 1. Hiển thị các khoá lịch "Một lần" rơi vào ngày này
      onceLocks.forEach(o => {
        if (o.startInt !== null && o.endInt !== null && cellInt >= o.startInt && cellInt <= o.endInt) {
          const it = o.item;
          const isOff = it.TrangThai === 'Không sử dụng';
          const pill = document.createElement('button');
          pill.type = 'button';
          pill.className = `sl-event-pill freq-once ${isOff ? 'is-off' : ''}`;
          pill.dataset.lockId = it.MaKhoaLichHuanLuyen;
          pill.title = `[Một lần] ${it.TuGio} - ${it.DenGio}${it.MoTa ? ' • ' + it.MoTa : ''}`;
          pill.textContent = `${it.TuGio}–${it.DenGio} ${it.MoTa || 'Khoá lịch'}`;
          pill.addEventListener('click', (e) => {
            e.stopPropagation();
            this.openLockModal({ lockObj: it });
          });
          eventsWrap.appendChild(pill);

          if (flashId && it.MaKhoaLichHuanLuyen === flashId) {
            if (flashType === 'added') SyncUI.flashAdded(pill);
            else if (flashType === 'updated') SyncUI.flashUpdated(pill);
          }
        }
      });

      // 2. Hiển thị gọn các khoá lịch "Hằng ngày" đang sử dụng lên ô trong tháng hiện tại
      if (!isOtherMonth && dailyLocks.length) {
        dailyLocks.slice(0, 2).forEach(it => {
          const pill = document.createElement('button');
          pill.type = 'button';
          pill.className = 'sl-event-pill freq-daily';
          pill.dataset.lockId = it.MaKhoaLichHuanLuyen;
          pill.title = `[Hằng ngày] ${it.TuGio} - ${it.DenGio}${it.MoTa ? ' • ' + it.MoTa : ''}`;
          pill.textContent = `↻ ${it.TuGio}–${it.DenGio} ${it.MoTa || ''}`;
          pill.addEventListener('click', (e) => {
            e.stopPropagation();
            this.openLockModal({ lockObj: it });
          });
          eventsWrap.appendChild(pill);
        });
      }

      gridEl.appendChild(cell);
    }
  },

  /* =========================================================
     4. MODAL THÊM / SỬA KHOÁ LỊCH HUẤN LUYỆN
  ========================================================= */
  openLockModal({ lockObj = null, defaultFreq = 'Hằng ngày', presetDate = '' } = {}) {
    this.destroyPickers();
    const isEdit = Boolean(lockObj && lockObj.MaKhoaLichHuanLuyen);
    let selectedFreq = isEdit ? lockObj.TanSuat : defaultFreq;
    const isActive = !isEdit || lockObj.TrangThai !== 'Không sử dụng';

    const defaultTuNgay = isEdit ? (lockObj.TuNgay || '') : (presetDate || Courts.todayVN());
    const defaultDenNgay = isEdit ? (lockObj.DenNgay || '') : (presetDate || Courts.todayVN());

    let modal = document.getElementById('cas-lock-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-lock-modal';
      modal.className = 'modal-overlay hidden';
      document.body.appendChild(modal);
    }

    const freqList = ['Một lần', 'Hằng ngày', 'Hằng tuần', 'Hằng tháng', 'Hằng năm'];

    modal.innerHTML = `
      <div class="modal-card modal-lg">
        <div class="modal-header">
          <h3>${isEdit ? 'Chỉnh sửa khoá lịch huấn luyện' : 'Thêm thời gian khoá lịch'}</h3>
          <button type="button" class="icon-btn" id="btn-close-lock-modal">✕</button>
        </div>
        <form id="schedule-lock-form" class="modal-body">
          <!-- Chọn Tần suất -->
          <div class="form-group">
            <label>Tần suất áp dụng <span class="req">*</span></label>
            <div class="freq-selector" id="sl-freq-selector">
              ${freqList.map(f => `
                <button type="button" class="freq-opt-btn ${f === selectedFreq ? 'selected' : ''}" data-freq="${f}">${f}</button>
              `).join('')}
            </div>
          </div>

          <!-- Khối Từ ngày / Đến ngày (Chỉ hiện và bắt buộc khi chọn "Một lần") -->
          <div id="sl-date-range-box" class="date-range-box ${selectedFreq === 'Một lần' ? '' : 'hidden'}">
            <div class="form-grid-2">
              <div class="form-group">
                <label for="sl-tungay">Từ ngày <span class="req">*</span></label>
                <div class="date-input-wrap">
                  <input type="text" id="sl-tungay" placeholder="dd/mm/yyyy" value="${Utils.escapeHTML(defaultTuNgay)}">
                  <svg class="date-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                </div>
              </div>
              <div class="form-group">
                <label for="sl-denngay">Đến ngày <span class="req">*</span></label>
                <div class="date-input-wrap">
                  <input type="text" id="sl-denngay" placeholder="dd/mm/yyyy" value="${Utils.escapeHTML(defaultDenNgay)}">
                  <svg class="date-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                </div>
              </div>
            </div>
          </div>

          <!-- 2 Box Chọn / Gõ Giờ từ - Giờ đến (Tái sử dụng component sinh động của Courts) -->
          <div class="time-range-panel">
            <div class="time-range-grid">
              <div id="sl-time-from"></div>
              <div class="time-range-arrow">→</div>
              <div id="sl-time-to"></div>
            </div>
            <div id="sl-time-summary" class="time-summary-bar">
              <span>Nhập hoặc bấm chọn Giờ từ và Giờ đến</span>
            </div>
          </div>

          <div class="form-group">
            <label for="sl-mota">Mô tả lý do khoá lịch</label>
            <input type="text" id="sl-mota" placeholder="VD: Nghỉ trưa, Bảo trì sân, Giải đấu nội bộ..." value="${Utils.escapeHTML((lockObj && lockObj.MoTa) || '')}">
          </div>

          <div class="form-group">
            <label>Trạng thái sử dụng</label>
            <div class="switch-row">
              <label class="switch">
                <input type="checkbox" id="sl-status-toggle" ${isActive ? 'checked' : ''}>
                <span class="slider"></span>
              </label>
              <strong id="sl-status-label">${isActive ? 'Đang sử dụng' : 'Không sử dụng'}</strong>
            </div>
          </div>

          <div class="modal-actions" style="justify-content:space-between;">
            <div>
              ${isEdit ? `<button type="button" class="btn btn-danger-soft" id="btn-delete-in-modal">Xoá lịch này</button>` : ''}
            </div>
            <div style="display:flex;gap:10px;">
              <button type="button" class="btn btn-outline" id="btn-cancel-lock-modal">Huỷ bỏ</button>
              <button type="submit" class="btn btn-primary" id="btn-save-lock">${isEdit ? 'Lưu thay đổi' : 'Lưu khoá lịch'}</button>
            </div>
          </div>
        </form>
      </div>
    `;

    const closeModal = () => {
      this.destroyPickers();
      modal.classList.add('hidden');
    };
    document.getElementById('btn-close-lock-modal').onclick = closeModal;
    document.getElementById('btn-cancel-lock-modal').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    // Chọn Tần suất -> tự động ẩn/hiện khối Từ ngày - Đến ngày
    const dateBox = document.getElementById('sl-date-range-box');
    modal.querySelectorAll('#sl-freq-selector .freq-opt-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        modal.querySelectorAll('#sl-freq-selector .freq-opt-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedFreq = btn.dataset.freq;
        if (selectedFreq === 'Một lần') {
          dateBox.classList.remove('hidden');
        } else {
          dateBox.classList.add('hidden');
        }
      });
    });

    // Switch trạng thái
    const toggle = document.getElementById('sl-status-toggle');
    toggle.addEventListener('change', () => {
      document.getElementById('sl-status-label').textContent = toggle.checked ? 'Đang sử dụng' : 'Không sử dụng';
    });

    // Khởi tạo Flatpickr cho Từ ngày / Đến ngày
    if (typeof flatpickr !== 'undefined') {
      const fp1 = flatpickr('#sl-tungay', { locale: 'vn', dateFormat: 'd/m/Y', allowInput: true, disableMobile: true });
      const fp2 = flatpickr('#sl-denngay', { locale: 'vn', dateFormat: 'd/m/Y', allowInput: true, disableMobile: true });
      this.pickers.push(fp1, fp2);
    }

    // Khởi tạo 2 box chọn/gõ giờ sinh động
    let fromBox = null;
    let toBox = null;
    const updateSummary = () => {
      const sumEl = document.getElementById('sl-time-summary');
      const f = fromBox.getValue();
      const t = toBox.getValue();
      if (!f || !t) {
        sumEl.className = 'time-summary-bar';
        sumEl.innerHTML = '<span>Nhập hoặc bấm chọn Giờ từ và Giờ đến (VD: 12:00 → 14:00)</span>';
        return;
      }
      const fMin = Courts.timeToMinutes(f);
      const tMin = Courts.timeToMinutes(t);
      if (fMin >= tMin) {
        sumEl.className = 'time-summary-bar invalid';
        sumEl.innerHTML = '<span>Giờ từ phải trước Giờ đến. Vui lòng kiểm tra lại.</span>';
      } else {
        const diff = tMin - fMin;
        const hrs = Math.floor(diff / 60);
        const mins = diff % 60;
        const dur = (hrs > 0 ? hrs + ' giờ ' : '') + (mins > 0 ? mins + ' phút' : '');
        sumEl.className = 'time-summary-bar';
        sumEl.innerHTML = `<span>Khoá lịch: <strong>${f} → ${t}</strong></span><span>Thời lượng: <strong>${dur.trim()}</strong></span>`;
      }
    };

    fromBox = Courts.initTimeBox('sl-time-from', 'Giờ từ', (lockObj && lockObj.TuGio) || '', updateSummary);
    toBox = Courts.initTimeBox('sl-time-to', 'Giờ đến', (lockObj && lockObj.DenGio) || '', updateSummary);
    updateSummary();

    // Nút xoá ngay trong Modal khi đang sửa
    const delInModal = document.getElementById('btn-delete-in-modal');
    if (delInModal && isEdit) {
      delInModal.addEventListener('click', () => {
        closeModal();
        this.confirmDeleteLock(lockObj);
      });
    }

    // Submit Lưu khoá lịch
    document.getElementById('schedule-lock-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const tuGio = fromBox.getValue();
      const denGio = toBox.getValue();
      const fMin = Courts.timeToMinutes(tuGio);
      const tMin = Courts.timeToMinutes(denGio);

      if (fMin === null || tMin === null) {
        Utils.showToast('Vui lòng nhập hoặc chọn đúng Giờ từ và Giờ đến (HH:mm).', 'error');
        return;
      }
      if (fMin >= tMin) {
        Utils.showToast('Giờ từ phải trước Giờ đến.', 'error');
        return;
      }

      let tuNgay = '';
      let denNgay = '';
      if (selectedFreq === 'Một lần') {
        tuNgay = document.getElementById('sl-tungay').value.trim();
        denNgay = document.getElementById('sl-denngay').value.trim();
        const d1 = this.parseDateVN(tuNgay);
        const d2 = this.parseDateVN(denNgay);
        if (!d1 || !d2) {
          Utils.showToast('Vui lòng chọn đầy đủ Từ ngày và Đến ngày.', 'error');
          return;
        }
        if (this.dateToInt(d1) > this.dateToInt(d2)) {
          Utils.showToast('Từ ngày không được sau Đến ngày.', 'error');
          return;
        }
      }

      const btn = document.getElementById('btn-save-lock');
      btn.disabled = true;
      btn.textContent = 'Đang lưu...';

      try {
        const lockData = {
          MaKhoaLichHuanLuyen: isEdit ? lockObj.MaKhoaLichHuanLuyen : '',
          MoTa: document.getElementById('sl-mota').value.trim(),
          TuNgay: tuNgay,
          DenNgay: denNgay,
          TuGio: tuGio,
          DenGio: denGio,
          TanSuat: selectedFreq,
          TrangThai: toggle.checked ? 'Đang sử dụng' : 'Không sử dụng'
        };

        const res = await SyncUI.run(isEdit ? 'Đang cập nhật lịch khoá...' : 'Đang thêm lịch khoá...', () =>
          API.post('saveScheduleLock', { lock: lockData }, { showProgress: false })
        );
        if (!res) return;

        if (res.success) {
          Utils.showToast(res.message, 'success');
          closeModal();

          const savedItem = res.data.item;
          if (isEdit) {
            const idx = this.items.findIndex(x => x.MaKhoaLichHuanLuyen === savedItem.MaKhoaLichHuanLuyen);
            if (idx !== -1) this.items[idx] = savedItem;
            else this.items.unshift(savedItem);
          } else {
            this.items.unshift(savedItem);
          }

          const flashType = isEdit ? 'updated' : 'added';
          this.renderRecurringList(savedItem.MaKhoaLichHuanLuyen, flashType);
          this.renderCalendar(savedItem.MaKhoaLichHuanLuyen, flashType);
        } else {
          Utils.showToast(res.message || 'Lưu thất bại.', 'error');
        }
      } catch (err) {
        Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = isEdit ? 'Lưu thay đổi' : 'Lưu khoá lịch';
      }
    });

    modal.classList.remove('hidden');
  },

  confirmDeleteLock(item) {
    const desc = item.MoTa ? ` ("${Utils.escapeHTML(item.MoTa)}")` : '';
    Students.showConfirmModal({
      title: 'Xác nhận xoá khoá lịch',
      message: `Bạn có chắc muốn xoá lịch khoá <strong>${Utils.escapeHTML(item.TanSuat)}</strong> (${Utils.escapeHTML(item.TuGio)} – ${Utils.escapeHTML(item.DenGio)})${desc}?`,
      confirmText: 'Xoá lịch khoá',
      variant: 'danger',
      onConfirm: async () => {
        try {
          const res = await SyncUI.run('Đang xoá khoá lịch...', () =>
            API.post('deleteScheduleLock', { maKhoa: item.MaKhoaLichHuanLuyen }, { showProgress: false })
          );
          if (!res) return;

          if (res.success) {
            Utils.showToast(res.message, 'success');
            const id = item.MaKhoaLichHuanLuyen;
            const els = document.querySelectorAll(`[data-lock-id="${id}"]`);

            // Chạy hiệu ứng toả sáng đỏ thụt mất trước khi cập nhật lại mảng
            if (els.length) {
              els.forEach(el => el.classList.add('fx-deleting'));
              setTimeout(() => {
                this.items = this.items.filter(x => x.MaKhoaLichHuanLuyen !== id);
                this.renderRecurringList();
                this.renderCalendar();
              }, 480);
            } else {
              this.items = this.items.filter(x => x.MaKhoaLichHuanLuyen !== id);
              this.renderRecurringList();
              this.renderCalendar();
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