/**
 * training-log.js - Nhật ký huấn luyện (Sheet: NhatKyTapLuyen)
 * - Chia làm 2 tab:
 *   1. Nhật ký cần cập nhật (toàn bộ nhật ký chưa cập nhật ở mọi thời điểm)
 *   2. Dòng thời gian huấn luyện (mặc định tháng hiện tại, lọc theo học viên & chuyển tháng)
 * - Trang chi tiết dạng tờ nhật ký với WYSIWYG editor & YouTube live preview
 * - Kiểm tra 1 MaBooking = 1 MaNhatKy, hỗ trợ Thêm/Sửa/Xoá với SyncUI
 */
const TrainingLog = {
  activeTab: 'pending', // 'pending' | 'timeline'
  allLogs: [],
  students: [],
  pendingSearch: '',
  filterMonth: new Date().getMonth() + 1,
  filterYear: new Date().getFullYear(),
  selectedStudentId: '',
  selectedStudentLabel: '',
  WEEKDAYS: ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'],

  stripHtml(html) {
    const div = document.createElement('div');
    div.innerHTML = String(html || '');
    return (div.textContent || div.innerText || '').trim();
  },

  sanitizeHtml(html) {
    return String(html || '')
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
      .replace(/\son\w+="[^"]*"/gi, '')
      .replace(/\son\w+='[^']*'/gi, '')
      .replace(/javascript:/gi, '');
  },

  extractYouTubeId(url) {
    const s = String(url || '').trim();
    if (!s) return null;
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/
    ];
    for (let i = 0; i < patterns.length; i++) {
      const m = s.match(patterns[i]);
      if (m && m[1]) return m[1];
    }
    return null;
  },

  parseDateParts(dateStr) {
    const parts = String(dateStr || '').trim().split('/');
    if (parts.length !== 3) return null;
    const dd = parseInt(parts[0], 10);
    const mm = parseInt(parts[1], 10);
    const yy = parseInt(parts[2], 10);
    if (isNaN(dd) || isNaN(mm) || isNaN(yy) || mm < 1 || mm > 12) return null;
    const d = new Date(yy, mm - 1, dd);
    if (d.getFullYear() !== yy || d.getMonth() !== (mm - 1) || d.getDate() !== dd) return null;
    return { dd, mm, yy, dateObj: d };
  },

  todayVN() {
    const now = new Date();
    return `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  },

  groupLogsByDay(logs) {
    const todayStr = this.todayVN();
    const map = {};
    const groups = [];

    logs.forEach(log => {
      const dateStr = String(log.NgayBooking || '').trim() || 'Chưa rõ ngày';
      if (!map[dateStr]) {
        const p = this.parseDateParts(dateStr);
        const dow = p ? p.dateObj.getDay() : -1;
        const grp = {
          dateStr,
          weekday: p ? this.WEEKDAYS[dow] : '',
          isWeekend: dow === 0 || dow === 6,
          isToday: dateStr === todayStr,
          sortInt: p ? (p.yy * 10000 + p.mm * 100 + p.dd) : 0,
          logs: []
        };
        map[dateStr] = grp;
        groups.push(grp);
      }
      map[dateStr].logs.push(log);
    });

    groups.sort((a, b) => b.sortInt - a.sortInt);
    groups.forEach(g => {
      g.logs.sort((a, b) => (Courts.timeToMinutes(a.TuGio) || 0) - (Courts.timeToMinutes(b.TuGio) || 0));
    });

    return groups;
  },

  /* =========================================================
     1. TRANG NHẬT KÝ HUẤN LUYỆN (2 TAB)
  ========================================================= */
  renderListPage(preserveState = false) {
    Layout.setHash('training-log');
    document.getElementById('page-title').textContent = 'Nhật ký huấn luyện';

    if (!preserveState) {
      const now = new Date();
      this.activeTab = 'pending';
      this.pendingSearch = '';
      this.filterMonth = now.getMonth() + 1;
      this.filterYear = now.getFullYear();
      this.selectedStudentId = '';
      this.selectedStudentLabel = '';
    }

    const container = document.getElementById('main-content');
    container.innerHTML = `
      <div class="tl-info-banner">
        <span class="tl-info-icon">i</span>
        <div>
          <strong>Hướng dẫn:</strong> Nhật ký huấn luyện sẽ được tự động tạo ngay sau khi buổi huấn luyện kết thúc.
          Bạn có thể tự tạo thêm nhưng cần phải đi kèm một buổi huấn luyện.
        </div>
      </div>

      <!-- THANH CHUYỂN 2 TAB & NÚT THÊM NHẬT KÝ -->
      <div class="tl-header-tabs-row">
        <div class="st-detail-tabs" id="tl-main-tabs" style="margin-bottom:0;">
          <button type="button" class="st-tab-btn ${this.activeTab === 'pending' ? 'active' : ''}" data-tab="pending">
            Nhật ký cần cập nhật
            <span id="tl-cnt-pending" class="tl-tab-badge">0</span>
          </button>
          <button type="button" class="st-tab-btn ${this.activeTab === 'timeline' ? 'active' : ''}" data-tab="timeline">
            Dòng thời gian huấn luyện
          </button>
        </div>

        <button type="button" id="btn-add-training-log" class="btn btn-primary">+ Thêm nhật ký</button>
      </div>

      <!-- TAB 1: NHẬT KÝ CẦN CẬP NHẬT -->
      <div id="tl-panel-pending" class="${this.activeTab !== 'pending' ? 'hidden' : ''}">
        <div class="tl-tab-toolbar">
          <div class="search-wrap" style="max-width:380px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="tl-pending-search" class="search-input"
              placeholder="Tìm tên học viên, SĐT, sân tập, ngày..." value="${Utils.escapeHTML(this.pendingSearch)}">
          </div>
          <div id="tl-pending-summary" class="tl-summary-inline"></div>
        </div>

        <div id="tl-pending-host">
          ${Students.renderInlineLoaderHtml('Đang tải danh sách nhật ký cần cập nhật...')}
        </div>
      </div>

      <!-- TAB 2: DÒNG THỜI GIAN HUẤN LUYỆN -->
      <div id="tl-panel-timeline" class="${this.activeTab !== 'timeline' ? 'hidden' : ''}">
        <div class="tl-tab-toolbar">
          <!-- LỌC THEO HỌC VIÊN (SEARCH + SUGGESTION) -->
          <div class="rev-student-filter-wrap">
            <div class="search-wrap" style="width:100%;">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="tl-student-search" class="search-input" autocomplete="off"
                placeholder="Lọc theo học viên (gõ tên, SĐT hoặc mã HV)..." value="${Utils.escapeHTML(this.selectedStudentLabel)}">
              <button type="button" id="btn-clear-tl-student" class="rev-clear-filter-btn ${this.selectedStudentId ? '' : 'hidden'}" title="Bỏ lọc học viên">✕</button>
            </div>
            <div id="tl-student-suggest" class="rev-suggest-dropdown hidden"></div>
          </div>

          <!-- BỘ CHUYỂN THÁNG (MẶC ĐỊNH THÁNG HIỆN TẠI) -->
          <div class="tl-month-nav">
            <button type="button" id="tl-month-prev" class="icon-btn" style="width:32px;height:32px;" title="Tháng trước">←</button>
            <strong id="tl-month-label" class="tl-month-label"></strong>
            <button type="button" id="tl-month-next" class="icon-btn" style="width:32px;height:32px;" title="Tháng sau">→</button>
            <button type="button" id="tl-month-now" class="btn btn-outline btn-sm">Tháng này</button>
          </div>
        </div>

        <div id="tl-timeline-summary" class="tl-summary-bar hidden"></div>

        <div id="tl-timeline-host">
          ${Students.renderInlineLoaderHtml('Đang tải dòng thời gian huấn luyện...')}
        </div>
      </div>
    `;

    // Chuyển qua lại giữa 2 tab
    document.querySelectorAll('#tl-main-tabs .st-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#tl-main-tabs .st-tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.activeTab = btn.dataset.tab;
        document.getElementById('tl-panel-pending').classList.toggle('hidden', this.activeTab !== 'pending');
        document.getElementById('tl-panel-timeline').classList.toggle('hidden', this.activeTab !== 'timeline');
      });
    });

    document.getElementById('btn-add-training-log').addEventListener('click', () => {
      this.openCreateModal();
    });

    // Tìm kiếm trong Tab 1 (Nhật ký cần cập nhật)
    document.getElementById('tl-pending-search').addEventListener('input', (e) => {
      this.pendingSearch = e.target.value.trim();
      this.renderPendingTab();
    });

    // Điều hướng tháng trong Tab 2 (Dòng thời gian huấn luyện)
    document.getElementById('tl-month-prev').addEventListener('click', () => {
      this.filterMonth--;
      if (this.filterMonth < 1) { this.filterMonth = 12; this.filterYear--; }
      this.renderTimelineTab();
    });
    document.getElementById('tl-month-next').addEventListener('click', () => {
      this.filterMonth++;
      if (this.filterMonth > 12) { this.filterMonth = 1; this.filterYear++; }
      this.renderTimelineTab();
    });
    document.getElementById('tl-month-now').addEventListener('click', () => {
      const now = new Date();
      this.filterMonth = now.getMonth() + 1;
      this.filterYear = now.getFullYear();
      this.renderTimelineTab();
    });

    this.bindStudentFilterEvents();
    this.updateMonthLabel();
    this.fetchAllLogs();
  },

  updateMonthLabel() {
    const el = document.getElementById('tl-month-label');
    if (el) {
      el.textContent = `Tháng ${String(this.filterMonth).padStart(2, '0')} / ${this.filterYear}`;
    }
  },

  async fetchAllLogs() {
    try {
      const res = await API.post('listTrainingLogsByDateRange', { mode: 'all' }, { showProgress: false });
      if (!res || !res.success) {
        const msg = (res && res.message) || 'Không thể tải nhật ký huấn luyện.';
        Utils.showToast(msg, 'error');
        const errHtml = `<div class="tl-empty-state" style="color:#dc2626;">${Utils.escapeHTML(msg)}</div>`;
        const pHost = document.getElementById('tl-pending-host');
        const tHost = document.getElementById('tl-timeline-host');
        if (pHost) pHost.innerHTML = errHtml;
        if (tHost) tHost.innerHTML = errHtml;
        return;
      }

      this.allLogs = (res.data && res.data.items) || [];
      this.students = (res.data && res.data.students) || [];
      this.renderBothTabs();
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
    }
  },

  renderBothTabs() {
    this.renderPendingTab();
    this.renderTimelineTab();
  },

  /* =========================================================
     TAB 1: NHẬT KÝ CẦN CẬP NHẬT (TOÀN THỜI GIAN)
  ========================================================= */
  renderPendingTab() {
    const host = document.getElementById('tl-pending-host');
    const badge = document.getElementById('tl-cnt-pending');
    const summaryEl = document.getElementById('tl-pending-summary');
    if (!host) return;

    const allPending = this.allLogs.filter(log => !log.IsUpdated);
    if (badge) {
      badge.textContent = String(allPending.length);
      badge.classList.toggle('zero', allPending.length === 0);
    }

    const q = Students.normalizeVN(this.pendingSearch);
    const filtered = q
      ? allPending.filter(l => Students.normalizeVN(`${l.TenHocVien} ${l.SoDienThoai} ${l.MaHocVien} ${l.TenSan} ${l.NgayBooking} ${l.MaNhatKy}`).includes(q))
      : allPending;

    if (summaryEl) {
      if (allPending.length === 0) {
        summaryEl.innerHTML = `<span style="color:#15803d;font-weight:700;">✓ Đã cập nhật đầy đủ tất cả nhật ký</span>`;
      } else if (q) {
        summaryEl.innerHTML = `Tìm thấy <strong>${filtered.length}</strong> / ${allPending.length} nhật ký cần cập nhật`;
      } else {
        summaryEl.innerHTML = `Có <strong style="color:#b45309;">${allPending.length}</strong> nhật ký cần cập nhật nội dung`;
      }
    }

    if (!allPending.length) {
      host.innerHTML = `
        <div class="tl-empty-state success">
          <div class="tl-empty-ico">✓</div>
          <strong>Tuyệt vời! Không còn nhật ký nào cần cập nhật.</strong>
          <p>Tất cả các buổi huấn luyện đã hoàn thành đều đã được ghi chép chủ đề và kỹ thuật đầy đủ.</p>
        </div>
      `;
      return;
    }

    if (!filtered.length) {
      host.innerHTML = `
        <div class="tl-empty-state">
          <strong>Không tìm thấy nhật ký cần cập nhật phù hợp với "${Utils.escapeHTML(this.pendingSearch)}".</strong>
        </div>
      `;
      return;
    }

    const groups = this.groupLogsByDay(filtered);
    const timelineEl = document.createElement('div');
    timelineEl.className = 'tl-timeline';
    groups.forEach(day => timelineEl.appendChild(this.createDayGroupElement(day)));

    host.innerHTML = '';
    host.appendChild(timelineEl);
  },

  /* =========================================================
     TAB 2: DÒNG THỜI GIAN HUẤN LUYỆN (THEO THÁNG & HỌC VIÊN)
  ========================================================= */
  getStudentFilterList() {
    const map = {};
    this.students.forEach(s => {
      if (!s.MaHocVien) return;
      map[s.MaHocVien] = {
        MaHocVien: s.MaHocVien,
        TenHocVien: s.TenHocVien || s.MaHocVien,
        SoDienThoai: s.SoDienThoai || '',
        logCount: 0
      };
    });
    this.allLogs.forEach(l => {
      if (!l.MaHocVien) return;
      if (!map[l.MaHocVien]) {
        map[l.MaHocVien] = {
          MaHocVien: l.MaHocVien,
          TenHocVien: l.TenHocVien || l.MaHocVien,
          SoDienThoai: l.SoDienThoai || '',
          logCount: 0
        };
      }
      map[l.MaHocVien].logCount++;
    });

    return Object.values(map).sort((a, b) => {
      if ((b.logCount > 0) !== (a.logCount > 0)) return b.logCount - a.logCount;
      return String(a.TenHocVien).localeCompare(String(b.TenHocVien), 'vi');
    });
  },

  bindStudentFilterEvents() {
    const input = document.getElementById('tl-student-search');
    const dropdown = document.getElementById('tl-student-suggest');
    const clearBtn = document.getElementById('btn-clear-tl-student');
    if (!input || !dropdown || !clearBtn) return;

    const renderSuggestions = (kw = '') => {
      const list = this.getStudentFilterList();
      const q = Students.normalizeVN(kw);
      const filtered = q
        ? list.filter(s => Students.normalizeVN(`${s.TenHocVien} ${s.SoDienThoai} ${s.MaHocVien}`).includes(q))
        : list;

      if (!filtered.length) {
        dropdown.innerHTML = `<div class="rev-suggest-empty">Không tìm thấy học viên phù hợp</div>`;
        dropdown.classList.remove('hidden');
        return;
      }

      dropdown.innerHTML = filtered.slice(0, 40).map(s => `
        <button type="button" class="rev-suggest-item ${s.MaHocVien === this.selectedStudentId ? 'active' : ''}" data-id="${Utils.escapeHTML(s.MaHocVien)}">
          <div>
            <strong>${Utils.escapeHTML(s.TenHocVien)}</strong>
            <span style="color:#64748b;font-size:12px;"> • ${Utils.escapeHTML(s.SoDienThoai || '—')}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            ${s.logCount > 0 ? `<span style="font-size:11.5px;color:#2563eb;font-weight:700;">${s.logCount} NK</span>` : ''}
            <span class="code-badge">${Utils.escapeHTML(s.MaHocVien)}</span>
          </div>
        </button>
      `).join('');

      dropdown.querySelectorAll('.rev-suggest-item').forEach(btn => {
        btn.addEventListener('mousedown', (e) => {
          e.preventDefault();
          const st = list.find(x => x.MaHocVien === btn.dataset.id);
          if (!st) return;
          this.selectedStudentId = st.MaHocVien;
          this.selectedStudentLabel = `${st.TenHocVien} (${st.MaHocVien})`;
          input.value = this.selectedStudentLabel;
          clearBtn.classList.remove('hidden');
          dropdown.classList.add('hidden');
          this.renderTimelineTab();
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
        this.renderTimelineTab();
      }
      renderSuggestions(val);
    });
    input.addEventListener('blur', () => {
      setTimeout(() => {
        dropdown.classList.add('hidden');
        if (!this.selectedStudentId && input.value.trim()) {
          input.value = '';
        }
      }, 150);
    });

    clearBtn.addEventListener('click', () => {
      this.selectedStudentId = '';
      this.selectedStudentLabel = '';
      input.value = '';
      clearBtn.classList.add('hidden');
      dropdown.classList.add('hidden');
      this.renderTimelineTab();
    });
  },

  renderTimelineTab() {
    this.updateMonthLabel();
    const host = document.getElementById('tl-timeline-host');
    const sumBar = document.getElementById('tl-timeline-summary');
    if (!host) return;

    const monthLogs = this.allLogs.filter(log => {
      if (this.selectedStudentId && log.MaHocVien !== this.selectedStudentId) return false;
      const p = this.parseDateParts(log.NgayBooking);
      if (!p) return false;
      return p.mm === this.filterMonth && p.yy === this.filterYear;
    });

    const doneCount = monthLogs.filter(l => l.IsUpdated).length;
    const pendingCount = monthLogs.length - doneCount;
    const mLabel = `Tháng ${String(this.filterMonth).padStart(2, '0')}/${this.filterYear}`;

    if (sumBar) {
      sumBar.classList.remove('hidden');
      sumBar.innerHTML = `
        <span>
          <strong>${Utils.escapeHTML(mLabel)}</strong>${this.selectedStudentLabel ? ' • Học viên: <strong>' + Utils.escapeHTML(this.selectedStudentLabel) + '</strong>' : ''}
        </span>
        <div class="tl-summary-metrics">
          <span>Tổng: <strong>${monthLogs.length}</strong> buổi</span>
          <span style="color:#15803d;">Đã cập nhật: <strong>${doneCount}</strong></span>
          <span style="color:#b45309;">Cần cập nhật: <strong>${pendingCount}</strong></span>
        </div>
      `;
    }

    if (!monthLogs.length) {
      host.innerHTML = `
        <div class="tl-empty-state">
          <strong>Không có nhật ký huấn luyện nào trong ${Utils.escapeHTML(mLabel)}${this.selectedStudentLabel ? ' cho học viên đã chọn' : ''}.</strong>
          <p>Bạn có thể chuyển sang tháng khác, bỏ lọc học viên hoặc bấm <strong>+ Thêm nhật ký</strong>.</p>
        </div>
      `;
      return;
    }

    const groups = this.groupLogsByDay(monthLogs);
    const timelineEl = document.createElement('div');
    timelineEl.className = 'tl-timeline';
    groups.forEach(day => timelineEl.appendChild(this.createDayGroupElement(day)));

    host.innerHTML = '';
    host.appendChild(timelineEl);
  },

  createDayGroupElement(day) {
    const group = document.createElement('section');
    group.className = `tl-day-group ${day.isToday ? 'is-today' : ''} ${day.isWeekend ? 'is-weekend' : ''}`;

    const dateHeading = day.weekday
      ? `${day.weekday}, ${day.dateStr}`
      : day.dateStr;

    group.innerHTML = `
      <span class="tl-day-dot"></span>
      <div class="tl-day-header">
        <span class="tl-day-date">${Utils.escapeHTML(dateHeading)}</span>
        ${day.isToday ? '<span class="tl-today-chip">Hôm nay</span>' : ''}
        <span class="tl-day-count">${day.logs.length} buổi</span>
      </div>
      <div class="tl-day-content">
        <div class="tl-day-cards"></div>
      </div>
    `;

    const cardsWrap = group.querySelector('.tl-day-cards');

    day.logs.forEach(log => {
      const card = document.createElement('div');
      card.className = `tl-card ${log.IsUpdated ? 'st-done' : 'st-pending'}`;
      card.dataset.logId = log.MaNhatKy;

      card.innerHTML = `
        <div class="tl-card-left">
          <div class="tl-time-box">
            <strong>${Utils.escapeHTML(log.TuGio || '--:--')} – ${Utils.escapeHTML(log.DenGio || '--:--')}</strong>
            <small>${Utils.escapeHTML(log.ThoiLuong || '0')} giờ</small>
          </div>
          <div class="tl-card-meta">
            <div class="tl-card-student">${Utils.escapeHTML(log.TenHocVien)}</div>
            <div class="tl-card-sub">
              <span>Sân: <strong>${Utils.escapeHTML(log.TenSan)}</strong></span>
              <span>Ngày: ${Utils.escapeHTML(log.NgayBooking || '—')}</span>
              ${log.HasVideo ? '<span>🎬 Có video</span>' : ''}
            </div>
            ${log.TenChuDe ? `<div class="tl-card-topic">Chủ đề: ${Utils.escapeHTML(log.TenChuDe)}</div>` : ''}
          </div>
        </div>
        <div class="tl-card-right">
          <span class="tl-status-pill ${log.IsUpdated ? 'done' : 'pending'}">
            ${log.IsUpdated ? '✓ Đã cập nhật' : '● Cần cập nhật'}
          </span>
          <button type="button" class="btn btn-danger-soft btn-sm btn-del-tl" title="Xoá nhật ký">Xoá</button>
        </div>
      `;

      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        this.renderDetailPage(log.MaNhatKy);
      });

      card.querySelector('.btn-del-tl').addEventListener('click', (e) => {
        e.stopPropagation();
        this.confirmDeleteLog(log.MaNhatKy, log.TenHocVien, log.NgayBooking, false);
      });

      cardsWrap.appendChild(card);
    });

    return group;
  },

  /* =========================================================
     2. TRANG CHI TIẾT TỜ NHẬT KÝ HUẤN LUYỆN (WYSIWYG + YOUTUBE)
  ========================================================= */
  createWysiwygBlock(id, label, placeholder, initialHtml) {
    return `
      <div class="form-group" style="margin-bottom:0;">
        <label>${Utils.escapeHTML(label)}</label>
        <div class="tl-editor-wrap" data-editor-id="${id}">
          <div class="tl-editor-toolbar">
            <button type="button" class="tl-ed-btn" data-cmd="bold" title="In đậm"><b>B</b></button>
            <button type="button" class="tl-ed-btn" data-cmd="italic" title="In nghiêng"><i>I</i></button>
            <button type="button" class="tl-ed-btn" data-cmd="underline" title="Gạch chân"><u>U</u></button>
            <span class="tl-ed-sep"></span>
            <button type="button" class="tl-ed-btn" data-cmd="insertUnorderedList" title="Danh sách gạch đầu dòng">• List</button>
            <button type="button" class="tl-ed-btn" data-cmd="insertOrderedList" title="Danh sách đánh số">1. List</button>
            <span class="tl-ed-sep"></span>
            <button type="button" class="tl-ed-btn" data-cmd="removeFormat" title="Xoá định dạng">Tx</button>
          </div>
          <div id="${id}" class="tl-editor-area" contenteditable="true"
            data-placeholder="${Utils.escapeHTML(placeholder)}">${this.sanitizeHtml(initialHtml)}</div>
        </div>
      </div>
    `;
  },

  async renderDetailPage(maNhatKy, isNewlyCreated = false) {
    Layout.setHash('training-log/detail/' + encodeURIComponent(maNhatKy));
    document.getElementById('page-title').textContent = 'Chi tiết nhật ký huấn luyện';

    const container = document.getElementById('main-content');
    container.innerHTML = `<div class="panel-card">${Students.renderInlineLoaderHtml('Đang mở tờ nhật ký huấn luyện...')}</div>`;

    try {
      const res = await API.post('getTrainingLogDetail', { maNhatKy });
      if (!res.success) {
        Utils.showToast(res.message || 'Không tìm thấy nhật ký.', 'error');
        this.renderListPage(true);
        return;
      }

      const { log, student, session } = res.data;
      const init = String(student.TenHocVien || 'HV').trim().charAt(0).toUpperCase();
      const avatarHtml = student.HinhAnhDaiDien
        ? `<img class="tl-cluster-avatar" src="${Utils.escapeHTML(student.HinhAnhDaiDien)}" alt="">`
        : `<span class="tl-cluster-avatar">${Utils.escapeHTML(init)}</span>`;

      const isUpdated = Boolean(String(log.TenChuDe || '').trim() && this.stripHtml(log.KyThuat));

      container.innerHTML = `
        <div class="form-page-header">
          <button type="button" id="btn-tl-back" class="btn btn-outline">← Quay lại danh sách nhật ký</button>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span id="tl-detail-status-pill" class="tl-status-pill ${isUpdated ? 'done' : 'pending'}">
              ${isUpdated ? '✓ Đã cập nhật' : '● Cần cập nhật'}
            </span>
            <button type="button" id="btn-tl-delete-detail" class="btn btn-danger-soft">Xoá nhật ký</button>
            <button type="button" id="btn-tl-save-top" class="btn btn-primary">Lưu nhật ký</button>
          </div>
        </div>

        <form id="training-log-detail-form" class="tl-journal-sheet">
          <!-- CỤM THÔNG TIN HỌC VIÊN & BUỔI TẬP -->
          <div class="tl-journal-banner">
            <div class="tl-cluster-card">
              ${avatarHtml}
              <div>
                <div class="tl-cluster-label">Học viên</div>
                <div class="tl-cluster-title">${Utils.escapeHTML(student.TenHocVien)}</div>
                <div class="tl-cluster-sub">SĐT: <strong>${Utils.escapeHTML(student.SoDienThoai)}</strong> • <span class="code-badge">${Utils.escapeHTML(student.MaHocVien)}</span></div>
              </div>
            </div>

            <div class="tl-cluster-card">
              <div class="tl-cluster-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
              </div>
              <div>
                <div class="tl-cluster-label">Thông tin buổi tập</div>
                <div class="tl-cluster-title">${Utils.escapeHTML(session.NgayBooking)} • ${Utils.escapeHTML(session.TuGio)} – ${Utils.escapeHTML(session.DenGio)} (${Utils.escapeHTML(session.ThoiLuong)}h)</div>
                <div class="tl-cluster-sub">Sân: <strong>${Utils.escapeHTML(session.TenSan)}</strong>${session.DiaChiSan ? ' — ' + Utils.escapeHTML(session.DiaChiSan) : ''}</div>
              </div>
            </div>
          </div>

          <!-- NỘI DUNG TỜ NHẬT KÝ -->
          <div class="tl-journal-body">
            <div class="form-group" style="margin-bottom:0;">
              <label for="tl-tenchude">Tên chủ đề buổi tập</label>
              <input type="text" id="tl-tenchude" class="tl-topic-input"
                placeholder="VD: Cải thiện cú Third Shot Drop & di chuyển lên lưới..."
                value="${Utils.escapeHTML(log.TenChuDe || '')}">
            </div>

            ${this.createWysiwygBlock('ed-kythuat', 'Kỹ thuật', 'Ghi chép các kỹ thuật đã hướng dẫn trong buổi tập...', log.KyThuat)}
            ${this.createWysiwygBlock('ed-nhanxet', 'Nhận xét sau buổi tập', 'Đánh giá tổng quan phong độ, tiến bộ của học viên...', log.NhanXetSauBuoiTap)}
            ${this.createWysiwygBlock('ed-yeucau', 'Yêu cầu chính', 'Nhập các yêu cầu chính trong buổi tập...', log.YeuCauChinh)}
            ${this.createWysiwygBlock('ed-loihaygap', 'Lỗi hay gặp', 'Ghi nhận các lỗi lặp lại của học viên...', log.LoiHayGap)}
            ${this.createWysiwygBlock('ed-dieuchinh', 'Điều chỉnh tập thêm', 'Bài tập về nhà hoặc nội dung cần tập thêm buổi tới...', log.DieuChinhTapThem)}

            <!-- LINK VIDEO YOUTUBE + PREVIEW -->
            <div class="form-group" style="margin-bottom:0;">
              <label for="tl-linkvideo">Link video YouTube (tự động xem trước khi dán link)</label>
              <input type="url" id="tl-linkvideo" placeholder="https://www.youtube.com/watch?v=... hoặc https://youtu.be/..."
                value="${Utils.escapeHTML(log.LinkVideo || '')}">
              <div id="tl-video-preview-host"></div>
            </div>
          </div>

          <div class="tl-journal-footer">
            <span class="code-badge">${Utils.escapeHTML(log.MaNhatKy)}</span>
            <div style="display:flex;gap:10px;">
              <button type="button" id="btn-tl-cancel" class="btn btn-outline">Quay lại</button>
              <button type="submit" id="btn-tl-save-bottom" class="btn btn-primary">Lưu nhật ký huấn luyện</button>
            </div>
          </div>
        </form>
      `;

      const sheetEl = document.getElementById('training-log-detail-form');
      if (isNewlyCreated) SyncUI.flashAdded(sheetEl);

      // Gắn sự kiện thanh công cụ WYSIWYG
      sheetEl.querySelectorAll('.tl-ed-btn').forEach(btn => {
        btn.addEventListener('mousedown', (e) => {
          e.preventDefault();
          const wrap = btn.closest('.tl-editor-wrap');
          const area = wrap ? wrap.querySelector('.tl-editor-area') : null;
          if (!area) return;
          area.focus();
          document.execCommand(btn.dataset.cmd, false, null);
        });
      });

      const updateLiveStatus = () => {
        const pill = document.getElementById('tl-detail-status-pill');
        const hasTopic = Boolean(document.getElementById('tl-tenchude').value.trim());
        const hasTech = Boolean(this.stripHtml(document.getElementById('ed-kythuat').innerHTML));
        const done = hasTopic && hasTech;
        pill.className = `tl-status-pill ${done ? 'done' : 'pending'}`;
        pill.textContent = done ? '✓ Đã cập nhật' : '● Cần cập nhật';
      };

      document.getElementById('tl-tenchude').addEventListener('input', updateLiveStatus);
      document.getElementById('ed-kythuat').addEventListener('input', updateLiveStatus);

      const videoInput = document.getElementById('tl-linkvideo');
      const renderVideoPreview = () => {
        const host = document.getElementById('tl-video-preview-host');
        const ytId = this.extractYouTubeId(videoInput.value);
        if (!ytId) {
          host.innerHTML = videoInput.value.trim()
            ? `<div style="font-size:12.5px;color:#b45309;margin-top:6px;">Link chưa đúng định dạng video YouTube để xem trước.</div>`
            : '';
          return;
        }
        host.innerHTML = `
          <div class="tl-video-preview">
            <iframe src="https://www.youtube.com/embed/${ytId}" title="YouTube video preview"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
          </div>
        `;
      };
      videoInput.addEventListener('input', renderVideoPreview);
      videoInput.addEventListener('paste', () => setTimeout(renderVideoPreview, 20));
      renderVideoPreview();

      const goBack = () => this.renderListPage(true);
      document.getElementById('btn-tl-back').addEventListener('click', goBack);
      document.getElementById('btn-tl-cancel').addEventListener('click', goBack);
      document.getElementById('btn-tl-delete-detail').addEventListener('click', () => {
        this.confirmDeleteLog(log.MaNhatKy, student.TenHocVien, session.NgayBooking, true);
      });

      const saveHandler = async (e) => {
        if (e) e.preventDefault();
        const btnTop = document.getElementById('btn-tl-save-top');
        const btnBot = document.getElementById('btn-tl-save-bottom');
        btnTop.disabled = true;
        btnBot.disabled = true;
        btnBot.textContent = 'Đang lưu...';

        try {
          const res = await SyncUI.run('Đang lưu nhật ký huấn luyện...', () =>
            API.post('saveTrainingLog', {
              log: {
                MaNhatKy: log.MaNhatKy,
                TenChuDe: document.getElementById('tl-tenchude').value.trim(),
                KyThuat: this.sanitizeHtml(document.getElementById('ed-kythuat').innerHTML),
                NhanXetSauBuoiTap: this.sanitizeHtml(document.getElementById('ed-nhanxet').innerHTML),
                YeuCauChinh: this.sanitizeHtml(document.getElementById('ed-yeucau').innerHTML),
                LoiHayGap: this.sanitizeHtml(document.getElementById('ed-loihaygap').innerHTML),
                DieuChinhTapThem: this.sanitizeHtml(document.getElementById('ed-dieuchinh').innerHTML),
                LinkVideo: videoInput.value.trim()
              }
            }, { showProgress: false })
          );
          if (!res) return;

          if (res.success) {
            Utils.showToast(res.message, 'success');
            updateLiveStatus();
            SyncUI.flashUpdated(sheetEl);
          } else {
            Utils.showToast(res.message || 'Lưu thất bại.', 'error');
          }
        } catch (err) {
          Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
        } finally {
          btnTop.disabled = false;
          btnBot.disabled = false;
          btnBot.textContent = 'Lưu nhật ký huấn luyện';
        }
      };

      sheetEl.addEventListener('submit', saveHandler);
      document.getElementById('btn-tl-save-top').addEventListener('click', saveHandler);
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi tải nhật ký.', 'error');
    }
  },

  /* =========================================================
     3. MODAL THÊM MỚI NHẬT KÝ (CHỌN BUỔI TẬP & CHẶN TRÙNG)
  ========================================================= */
  async openCreateModal() {
    let modal = document.getElementById('cas-tl-create-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-tl-create-modal';
      modal.className = 'modal-overlay hidden';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-card modal-lg">
        <div class="modal-header">
          <h3>Thêm mới nhật ký huấn luyện</h3>
          <button type="button" class="icon-btn" id="btn-close-tl-create">✕</button>
        </div>
        <div class="modal-body">
          <div id="tl-create-warning"></div>
          <div class="form-group" style="margin-bottom:8px;">
            <label for="tl-bk-search">Chọn buổi huấn luyện đi kèm <span class="req">*</span></label>
            <input type="text" id="tl-bk-search" placeholder="Tìm theo tên học viên, ngày tập, sân tập...">
          </div>
          <div id="tl-bk-pick-list" class="tl-booking-pick-list">
            ${Students.renderInlineLoaderHtml('Đang tải danh sách buổi huấn luyện...', false)}
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-outline" id="btn-cancel-tl-create">Huỷ bỏ</button>
            <button type="button" class="btn btn-primary" id="btn-confirm-tl-create" disabled>Tạo nhật ký &amp; Mở ghi chép</button>
          </div>
        </div>
      </div>
    `;

    const closeModal = () => modal.classList.add('hidden');
    document.getElementById('btn-close-tl-create').onclick = closeModal;
    document.getElementById('btn-cancel-tl-create').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };
    modal.classList.remove('hidden');

    let allBookings = [];
    let selectedBooking = null;

    const createBtn = document.getElementById('btn-confirm-tl-create');
    const warnEl = document.getElementById('tl-create-warning');
    const listEl = document.getElementById('tl-bk-pick-list');

    const renderPickList = (keyword = '') => {
      const q = Students.normalizeVN(keyword);
      const filtered = q
        ? allBookings.filter(b => Students.normalizeVN(`${b.TenHocVien} ${b.NgayBooking} ${b.TenSan} ${b.MaBooking}`).includes(q))
        : allBookings;

      if (!filtered.length) {
        listEl.innerHTML = `<div style="text-align:center;padding:24px;color:#64748b;">Không tìm thấy buổi huấn luyện phù hợp.</div>`;
        return;
      }

      listEl.innerHTML = '';
      filtered.slice(0, 60).forEach(b => {
        const isSel = selectedBooking && selectedBooking.MaBooking === b.MaBooking;
        const item = document.createElement('button');
        item.type = 'button';
        item.className = `tl-booking-pick-item ${isSel ? 'selected' : ''} ${b.HasLog ? 'has-log' : ''}`;
        item.innerHTML = `
          <div>
            <strong>${Utils.escapeHTML(b.NgayBooking)} (${Utils.escapeHTML(b.TuGio)}–${Utils.escapeHTML(b.DenGio)}) — ${Utils.escapeHTML(b.TenHocVien)}</strong>
            <div style="font-size:12px;color:#64748b;margin-top:2px;">Sân: ${Utils.escapeHTML(b.TenSan)} • Trạng thái: ${Utils.escapeHTML(b.TrangThai)}</div>
          </div>
          <div>
            ${b.HasLog
              ? '<span class="status-pill inactive">Đã có nhật ký</span>'
              : '<span class="status-pill active">Chưa có</span>'}
          </div>
        `;

        item.addEventListener('click', () => {
          selectedBooking = b;
          listEl.querySelectorAll('.tl-booking-pick-item').forEach(el => el.classList.remove('selected'));
          item.classList.add('selected');

          if (b.HasLog) {
            warnEl.innerHTML = `
              <div class="bk-warning-banner overlap-warn">
                ⚠ <span><strong>Không thể tạo trùng:</strong> Buổi huấn luyện của <strong>${Utils.escapeHTML(b.TenHocVien)}</strong> ngày <strong>${Utils.escapeHTML(b.NgayBooking)}</strong> đã có nhật ký. Mỗi buổi tập chỉ được có tối đa 1 nhật ký.</span>
              </div>
            `;
            createBtn.disabled = true;
          } else {
            warnEl.innerHTML = '';
            createBtn.disabled = false;
          }
        });

        listEl.appendChild(item);
      });
    };

    try {
      const res = await API.post('listBookingsForLogModal', {}, { showProgress: false });
      if (!res.success) {
        listEl.innerHTML = `<div style="text-align:center;padding:20px;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải dữ liệu.')}</div>`;
        return;
      }
      allBookings = (res.data && res.data.bookings) || [];
      renderPickList();

      document.getElementById('tl-bk-search').addEventListener('input', (e) => {
        renderPickList(e.target.value);
      });
    } catch (err) {
      listEl.innerHTML = `<div style="text-align:center;padding:20px;color:#dc2626;">Lỗi kết nối máy chủ.</div>`;
    }

    createBtn.onclick = async () => {
      if (!selectedBooking || selectedBooking.HasLog) return;
      createBtn.disabled = true;
      createBtn.textContent = 'Đang tạo...';

      try {
        const res = await SyncUI.run('Đang tạo nhật ký huấn luyện...', () =>
          API.post('createTrainingLog', { maBooking: selectedBooking.MaBooking }, { showProgress: false })
        );
        if (!res) return;

        if (res.success) {
          Utils.showToast(res.message, 'success');
          closeModal();
          this.renderDetailPage(res.data.MaNhatKy, true);
        } else {
          Utils.showToast(res.message || 'Không thể tạo nhật ký.', 'error');
        }
      } catch (err) {
        Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
      } finally {
        createBtn.disabled = false;
        createBtn.textContent = 'Tạo nhật ký & Mở ghi chép';
      }
    };
  },

  confirmDeleteLog(maNhatKy, tenHocVien, ngayBooking, fromDetail) {
    Students.showConfirmModal({
      title: 'Xác nhận xoá nhật ký huấn luyện',
      message: `Bạn có chắc muốn xoá nhật ký của học viên <strong>${Utils.escapeHTML(tenHocVien)}</strong> ngày <strong>${Utils.escapeHTML(ngayBooking)}</strong>?`,
      confirmText: 'Xoá nhật ký',
      variant: 'danger',
      onConfirm: async () => {
        try {
          const res = await SyncUI.run('Đang xoá nhật ký...', () =>
            API.post('deleteTrainingLog', { maNhatKy }, { showProgress: false })
          );
          if (!res) return;

          if (res.success) {
            Utils.showToast(res.message, 'success');
            if (fromDetail) {
              this.renderListPage(true);
            } else {
              const activePanelId = this.activeTab === 'pending' ? '#tl-panel-pending' : '#tl-panel-timeline';
              const card = document.querySelector(`${activePanelId} .tl-card[data-log-id="${maNhatKy}"]`);
              this.allLogs = this.allLogs.filter(x => x.MaNhatKy !== maNhatKy);

              if (card) {
                SyncUI.animateDelete(card, () => {
                  this.renderBothTabs();
                });
              } else {
                this.renderBothTabs();
              }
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