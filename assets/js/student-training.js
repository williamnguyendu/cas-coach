/**
 * student-training.js - Tab "Quá trình huấn luyện" trong trang Chi tiết học viên
 * - Thanh công cụ mở "Báo cáo huấn luyện" (Preview A4 nhiều trang, tải PDF, chia sẻ link)
 * - Nửa trái: Timeline toàn bộ lịch booking (7 ngày gần nhất, load thêm 7 ngày) + Popup Xem/Sửa Nhật ký
 * - Nửa phải: Heatmap (Theo Tháng / Theo Năm) + Biểu đồ đường tổng giờ tập hoàn thành theo tháng trong năm
 */
const StudentTraining = {
  maHocVien: '',
  studentInfo: null,
  bookings: [],
  loaded: false,
  visibleDaysCount: 7,
  heatMode: 'month', // 'month' | 'year'
  heatYear: new Date().getFullYear(),
  heatMonth: new Date().getMonth(), // 0..11
  chartYear: new Date().getFullYear(),

  parseDuration(val) {
    const n = Number(String(val || '0').replace(',', '.').replace(/[^\d.-]/g, ''));
    return isNaN(n) || n < 0 ? 0 : n;
  },

  formatHours(val) {
    const rounded = Math.round(val * 100) / 100;
    return rounded + 'h';
  },

  statusClass(st) {
    switch (st) {
      case 'Chờ xác nhận': return 'st-pending';
      case 'Đã xác nhận': return 'st-confirmed';
      case 'Đang thực hiện': return 'st-ongoing';
      case 'Đã hoàn thành': return 'st-done';
      default: return 'st-cancelled';
    }
  },

  /* =========================================================
     1. KHỞI TẠO & TẢI DỮ LIỆU TAB QUÁ TRÌNH HUẤN LUYỆN
  ========================================================= */
  async mountTab(maHocVien, studentInfo = null) {
    const host = document.getElementById('student-training-host');
    if (!host) return;

    if (studentInfo) {
      this.studentInfo = studentInfo;
    }

    if (this.loaded && this.maHocVien === maHocVien) {
      return;
    }

    const now = new Date();
    this.maHocVien = maHocVien;
    this.bookings = [];
    this.loaded = false;
    this.visibleDaysCount = 7;
    this.heatMode = 'month';
    this.heatYear = now.getFullYear();
    this.heatMonth = now.getMonth();
    this.chartYear = now.getFullYear();

    host.innerHTML = `<div class="panel-card">${Students.renderInlineLoaderHtml('Đang tải quá trình huấn luyện của học viên...')}</div>`;

    try {
      const res = await API.post('getStudentTrainingHistory', { maHocVien });
      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải quá trình huấn luyện.', 'error');
        host.innerHTML = `<div class="panel-card" style="padding:28px;text-align:center;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải dữ liệu.')}</div>`;
        return;
      }

      this.bookings = (res.data && res.data.bookings) || [];
      this.loaded = true;
      this.renderShell(host);
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
    }
  },

  renderShell(host) {
    host.innerHTML = `
      <!-- THANH HÀNH ĐỘNG BÁO CÁO HUẤN LUYỆN -->
      <div class="sth-top-action-bar">
        <div class="sth-top-action-info">
          <strong>Tổng hợp &amp; Chia sẻ tiến trình luyện tập</strong>
          <small>Xuất báo cáo khổ A4 gồm biểu đồ thời lượng hoàn thành và chi tiết nhật ký từng buổi tập.</small>
        </div>
        <button type="button" id="btn-open-training-report" class="btn btn-primary">
          Báo cáo huấn luyện
        </button>
      </div>

      <div class="sth-layout">
        <!-- NỬA BÊN TRÁI: TIMELINE LỊCH BOOKING -->
        <section class="sth-panel">
          <div class="sth-panel-header">
            <h3>Lịch sử huấn luyện (${this.bookings.length} buổi)</h3>
          </div>
          <div class="sth-panel-body">
            <div id="sth-timeline-host"></div>
          </div>
        </section>

        <!-- NỬA BÊN PHẢI: HEATMAP & BIỂU ĐỒ ĐƯỜNG -->
        <div class="sth-right-col">
          <!-- HEATMAP -->
          <section class="sth-panel">
            <div class="sth-panel-header">
              <h3>Bản đồ nhiệt thời lượng tập</h3>
              <div class="bk-view-switch" id="sth-heat-switch">
                <button type="button" class="bk-view-btn active" data-mode="month">Tháng</button>
                <button type="button" class="bk-view-btn" data-mode="year">Năm</button>
              </div>
            </div>
            <div class="sth-panel-body">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
                <button type="button" id="sth-heat-prev" class="icon-btn" title="Trước">←</button>
                <strong id="sth-heat-title" style="font-size:15px;"></strong>
                <button type="button" id="sth-heat-next" class="icon-btn" title="Sau">→</button>
              </div>
              <div id="sth-heatmap-body"></div>
            </div>
          </section>

          <!-- BIỂU ĐỒ ĐƯỜNG -->
          <section class="sth-panel">
            <div class="sth-panel-header">
              <h3>Biểu đồ thời lượng hoàn thành theo năm</h3>
              <div style="display:flex;align-items:center;gap:6px;">
                <button type="button" id="sth-chart-prev" class="icon-btn" style="width:30px;height:30px;" title="Năm trước">←</button>
                <strong id="sth-chart-year-label" style="min-width:52px;text-align:center;font-size:14.5px;"></strong>
                <button type="button" id="sth-chart-next" class="icon-btn" style="width:30px;height:30px;" title="Năm sau">→</button>
              </div>
            </div>
            <div class="sth-panel-body">
              <div id="sth-chart-body"></div>
            </div>
          </section>
        </div>
      </div>
    `;

    const reportBtn = document.getElementById('btn-open-training-report');
    if (reportBtn) {
      reportBtn.addEventListener('click', () => {
        if (typeof StudentTrainingReport !== 'undefined') {
          StudentTrainingReport.openPeriodModal(this.maHocVien, this.studentInfo);
        }
      });
    }

    document.querySelectorAll('#sth-heat-switch .bk-view-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#sth-heat-switch .bk-view-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.heatMode = btn.dataset.mode;
        this.renderHeatmap();
      });
    });

    document.getElementById('sth-heat-prev').addEventListener('click', () => {
      if (this.heatMode === 'month') {
        this.heatMonth--;
        if (this.heatMonth < 0) { this.heatMonth = 11; this.heatYear--; }
      } else {
        this.heatYear--;
      }
      this.renderHeatmap();
    });

    document.getElementById('sth-heat-next').addEventListener('click', () => {
      if (this.heatMode === 'month') {
        this.heatMonth++;
        if (this.heatMonth > 11) { this.heatMonth = 0; this.heatYear++; }
      } else {
        this.heatYear++;
      }
      this.renderHeatmap();
    });

    document.getElementById('sth-chart-prev').addEventListener('click', () => {
      this.chartYear--;
      this.renderLineChart();
    });
    document.getElementById('sth-chart-next').addEventListener('click', () => {
      this.chartYear++;
      this.renderLineChart();
    });

    this.renderTimeline();
    this.renderHeatmap();
    this.renderLineChart();
  },

  /* =========================================================
     2. NỬA TRÁI: TIMELINE BOOKING (7 NGÀY MỖI LẦN LOAD)
  ========================================================= */
  renderTimeline() {
    const host = document.getElementById('sth-timeline-host');
    if (!host) return;

    if (!this.bookings.length) {
      host.innerHTML = `<div style="text-align:center;padding:36px;color:#64748b;">Học viên chưa có lịch huấn luyện nào.</div>`;
      return;
    }

    const grouped = [];
    const map = {};
    this.bookings.forEach(bk => {
      const key = bk.NgayBooking || 'Chưa rõ ngày';
      if (!map[key]) {
        map[key] = { dateStr: key, items: [] };
        grouped.push(map[key]);
      }
      map[key].items.push(bk);
    });

    const visibleGroups = grouped.slice(0, this.visibleDaysCount);
    const remainingDays = grouped.length - visibleGroups.length;

    const timelineEl = document.createElement('div');
    timelineEl.className = 'sth-timeline';

    visibleGroups.forEach(grp => {
      const block = document.createElement('div');
      block.className = 'sth-day-block';
      block.innerHTML = `
        <span class="sth-day-dot"></span>
        <div class="sth-day-title">${Utils.escapeHTML(grp.dateStr)}</div>
        <div class="sth-day-items"></div>
      `;

      const itemsWrap = block.querySelector('.sth-day-items');
      grp.items.forEach(bk => {
        const card = document.createElement('div');
        card.className = `sth-bk-card ${this.statusClass(bk.TrangThai)}`;
        const addons = [];
        if (bk['DichVu-NhatBanh'] === 'Có') addons.push('🎾 Nhặt banh');
        if (bk['DichVu-NuocUong'] === 'Có') addons.push('💧 Nước uống');

        card.innerHTML = `
          <div class="sth-bk-top">
            <span class="sth-bk-time">${Utils.escapeHTML(bk.TuGio)} – ${Utils.escapeHTML(bk.DenGio)} (${Utils.escapeHTML(bk.ThoiLuong)}h)</span>
            <span class="bk-status-tag" style="background:${this.statusBgColor(bk.TrangThai)};color:#fff;">${Utils.escapeHTML(bk.TrangThai)}</span>
          </div>
          <div class="sth-bk-court">Sân: <strong>${Utils.escapeHTML(bk.TenSan)}</strong>${addons.length ? ' • ' + addons.join(' • ') : ''}</div>
          ${bk.GhiChu ? `<div style="font-size:12px;color:#64748b;">Ghi chú: ${Utils.escapeHTML(bk.GhiChu)}</div>` : ''}
          <div class="sth-bk-footer">
            <span class="code-badge">${Utils.escapeHTML(bk.MaBooking)}</span>
            ${bk.MaNhatKy ? `<button type="button" class="btn btn-primary btn-sm btn-view-log" data-log-id="${Utils.escapeHTML(bk.MaNhatKy)}">Xem nhật ký</button>` : ''}
          </div>
        `;

        const logBtn = card.querySelector('.btn-view-log');
        if (logBtn) {
          logBtn.addEventListener('click', () => this.openLogPopup(logBtn.dataset.logId));
        }

        itemsWrap.appendChild(card);
      });

      timelineEl.appendChild(block);
    });

    host.innerHTML = '';
    host.appendChild(timelineEl);

    if (remainingDays > 0) {
      const moreWrap = document.createElement('div');
      moreWrap.style.cssText = 'text-align:center;margin-top:16px;';
      moreWrap.innerHTML = `<button type="button" class="btn btn-outline btn-sm" id="btn-sth-load-more">Tải thêm 7 ngày trước (còn ${remainingDays} ngày)</button>`;
      moreWrap.querySelector('#btn-sth-load-more').addEventListener('click', () => {
        this.visibleDaysCount += 7;
        this.renderTimeline();
      });
      host.appendChild(moreWrap);
    }
  },

  statusBgColor(st) {
    switch (st) {
      case 'Chờ xác nhận': return '#dc2626';
      case 'Đã xác nhận': return '#16a34a';
      case 'Đang thực hiện': return '#2563eb';
      case 'Đã hoàn thành': return '#64748b';
      default: return '#94a3b8';
    }
  },

  /* =========================================================
     3. POPUP XEM & CHỈNH SỬA NHẬT KÝ NGAY TẠI TRANG HỌC VIÊN
  ========================================================= */
  async openLogPopup(maNhatKy) {
    let modal = document.getElementById('cas-sth-log-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-sth-log-modal';
      modal.className = 'modal-overlay hidden';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-card modal-xl">
        <div class="modal-header">
          <h3>Nhật ký huấn luyện</h3>
          <button type="button" class="icon-btn" id="btn-close-sth-log">✕</button>
        </div>
        <div class="modal-body" id="sth-log-modal-body">
          ${Students.renderInlineLoaderHtml('Đang tải nội dung nhật ký...')}
        </div>
      </div>
    `;

    const closeModal = () => modal.classList.add('hidden');
    document.getElementById('btn-close-sth-log').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };
    modal.classList.remove('hidden');

    try {
      const res = await API.post('getTrainingLogDetail', { maNhatKy }, { showProgress: false });
      if (!res.success) {
        document.getElementById('sth-log-modal-body').innerHTML = `<div style="color:#dc2626;text-align:center;padding:24px;">${Utils.escapeHTML(res.message || 'Không tải được nhật ký.')}</div>`;
        return;
      }

      const { log, session } = res.data;
      const bodyEl = document.getElementById('sth-log-modal-body');

      bodyEl.innerHTML = `
        <form id="sth-log-edit-form" style="display:flex;flex-direction:column;gap:14px;">
          <div style="padding:12px 14px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;font-size:13.5px;color:#1e3a8a;">
            Buổi tập: <strong>${Utils.escapeHTML(session.NgayBooking)} • ${Utils.escapeHTML(session.TuGio)}–${Utils.escapeHTML(session.DenGio)} (${Utils.escapeHTML(session.ThoiLuong)}h)</strong>
            • Sân: <strong>${Utils.escapeHTML(session.TenSan)}</strong>
          </div>

          <div class="form-group" style="margin-bottom:0;">
            <label for="pop-tenchude">Tên chủ đề buổi tập</label>
            <input type="text" id="pop-tenchude" class="tl-topic-input" value="${Utils.escapeHTML(log.TenChuDe || '')}" placeholder="Nhập tên chủ đề...">
          </div>

          ${TrainingLog.createWysiwygBlock('pop-ed-kythuat', 'Kỹ thuật', 'Ghi chép kỹ thuật...', log.KyThuat)}
          ${TrainingLog.createWysiwygBlock('pop-ed-nhanxet', 'Nhận xét sau buổi tập', 'Nhận xét tổng quan...', log.NhanXetSauBuoiTap)}
          ${TrainingLog.createWysiwygBlock('pop-ed-yeucau', 'Yêu cầu chính', 'Nhập yêu cầu chính...', log.YeuCauChinh)}
          ${TrainingLog.createWysiwygBlock('pop-ed-loihaygap', 'Lỗi hay gặp', 'Lỗi hay gặp...', log.LoiHayGap)}
          ${TrainingLog.createWysiwygBlock('pop-ed-dieuchinh', 'Điều chỉnh tập thêm', 'Nội dung tập thêm...', log.DieuChinhTapThem)}

          <div class="form-group" style="margin-bottom:0;">
            <label for="pop-linkvideo">Link video YouTube</label>
            <input type="url" id="pop-linkvideo" value="${Utils.escapeHTML(log.LinkVideo || '')}" placeholder="https://www.youtube.com/watch?v=...">
            <div id="pop-video-preview"></div>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-outline" id="btn-cancel-sth-log">Đóng</button>
            <button type="submit" class="btn btn-primary" id="btn-save-sth-log">Lưu nhật ký</button>
          </div>
        </form>
      `;

      document.getElementById('btn-cancel-sth-log').onclick = closeModal;

      bodyEl.querySelectorAll('.tl-ed-btn').forEach(btn => {
        btn.addEventListener('mousedown', (e) => {
          e.preventDefault();
          const area = btn.closest('.tl-editor-wrap').querySelector('.tl-editor-area');
          if (area) { area.focus(); document.execCommand(btn.dataset.cmd, false, null); }
        });
      });

      const vInput = document.getElementById('pop-linkvideo');
      const renderVid = () => {
        const ytId = TrainingLog.extractYouTubeId(vInput.value);
        document.getElementById('pop-video-preview').innerHTML = ytId
          ? `<div class="tl-video-preview"><iframe src="https://www.youtube.com/embed/${ytId}" allowfullscreen></iframe></div>`
          : '';
      };
      vInput.addEventListener('input', renderVid);
      vInput.addEventListener('paste', () => setTimeout(renderVid, 20));
      renderVid();

      document.getElementById('sth-log-edit-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btn-save-sth-log');
        btn.disabled = true;
        btn.textContent = 'Đang lưu...';

        try {
          const saveRes = await SyncUI.run('Đang lưu nhật ký...', () =>
            API.post('saveTrainingLog', {
              log: {
                MaNhatKy: log.MaNhatKy,
                TenChuDe: document.getElementById('pop-tenchude').value.trim(),
                KyThuat: TrainingLog.sanitizeHtml(document.getElementById('pop-ed-kythuat').innerHTML),
                NhanXetSauBuoiTap: TrainingLog.sanitizeHtml(document.getElementById('pop-ed-nhanxet').innerHTML),
                YeuCauChinh: TrainingLog.sanitizeHtml(document.getElementById('pop-ed-yeucau').innerHTML),
                LoiHayGap: TrainingLog.sanitizeHtml(document.getElementById('pop-ed-loihaygap').innerHTML),
                DieuChinhTapThem: TrainingLog.sanitizeHtml(document.getElementById('pop-ed-dieuchinh').innerHTML),
                LinkVideo: vInput.value.trim()
              }
            }, { showProgress: false })
          );
          if (saveRes && saveRes.success) {
            Utils.showToast(saveRes.message, 'success');
            closeModal();
          } else if (saveRes) {
            Utils.showToast(saveRes.message || 'Lưu thất bại.', 'error');
          }
        } catch (err) {
          Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = 'Lưu nhật ký';
        }
      });
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi tải nhật ký.', 'error');
    }
  },

  /* =========================================================
     4. NỬA PHẢI (TRÊN): LỊCH HEATMAP THEO THÁNG & THEO NĂM
  ========================================================= */
  getCompletedHoursByDay() {
    const map = {};
    this.bookings.forEach(bk => {
      if (bk.TrangThai !== 'Đã hoàn thành' || !bk.NgayBooking) return;
      map[bk.NgayBooking] = (map[bk.NgayBooking] || 0) + this.parseDuration(bk.ThoiLuong);
    });
    return map;
  },

  getCompletedHoursByMonth(year) {
    const arr = new Array(12).fill(0);
    this.bookings.forEach(bk => {
      if (bk.TrangThai !== 'Đã hoàn thành' || !bk.NgayBooking) return;
      const parts = bk.NgayBooking.split('/');
      if (parts.length !== 3) return;
      const mm = parseInt(parts[1], 10);
      const yy = parseInt(parts[2], 10);
      if (yy === year && mm >= 1 && mm <= 12) {
        arr[mm - 1] += this.parseDuration(bk.ThoiLuong);
      }
    });
    return arr;
  },

  heatLevelDay(hrs) {
    if (hrs <= 0) return 'heat-0';
    if (hrs <= 1.5) return 'heat-1';
    if (hrs <= 3) return 'heat-2';
    if (hrs <= 5) return 'heat-3';
    return 'heat-4';
  },

  heatLevelMonth(hrs) {
    if (hrs <= 0) return 'heat-0';
    if (hrs <= 5) return 'heat-1';
    if (hrs <= 12) return 'heat-2';
    if (hrs <= 20) return 'heat-3';
    return 'heat-4';
  },

  renderHeatmap() {
    const titleEl = document.getElementById('sth-heat-title');
    const bodyEl = document.getElementById('sth-heatmap-body');
    if (!titleEl || !bodyEl) return;

    const legendHtml = `
      <div class="sth-heat-legend">
        <span>Ít</span>
        <span class="sth-heat-swatch heat-0"></span>
        <span class="sth-heat-swatch heat-1"></span>
        <span class="sth-heat-swatch heat-2"></span>
        <span class="sth-heat-swatch heat-3"></span>
        <span class="sth-heat-swatch heat-4"></span>
        <span>Nhiều</span>
      </div>
    `;

    if (this.heatMode === 'month') {
      const y = this.heatYear;
      const m = this.heatMonth;
      titleEl.textContent = `Tháng ${m + 1} / ${y}`;

      const dayMap = this.getCompletedHoursByDay();
      const todayVN = Courts.todayVN();
      const firstOfMonth = new Date(y, m, 1);
      const firstWeekday = (firstOfMonth.getDay() + 6) % 7;
      const startDate = new Date(y, m, 1 - firstWeekday);

      let cellsHtml = '';
      for (let i = 0; i < 42; i++) {
        const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
        const dVN = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
        const isOther = d.getMonth() !== m;
        const isToday = dVN === todayVN;
        const hrs = dayMap[dVN] || 0;
        const lvl = this.heatLevelDay(hrs);

        cellsHtml += `
          <div class="sth-heat-cell ${lvl} ${isOther ? 'other-month' : ''} ${isToday ? 'is-today' : ''}"
            title="${dVN}: ${this.formatHours(hrs)} đã hoàn thành">
            <span class="sth-heat-day">${d.getDate()}</span>
            <span class="sth-heat-hrs">${hrs > 0 ? this.formatHours(hrs) : '—'}</span>
          </div>
        `;
      }

      bodyEl.innerHTML = `
        <div class="sth-heat-weekdays">
          <div>T2</div><div>T3</div><div>T4</div><div>T5</div><div>T6</div>
          <div class="weekend">T7</div><div class="weekend">CN</div>
        </div>
        <div class="sth-heat-month-grid">${cellsHtml}</div>
        ${legendHtml}
      `;
    } else {
      const y = this.heatYear;
      titleEl.textContent = `Năm ${y}`;
      const monthly = this.getCompletedHoursByMonth(y);

      const tilesHtml = monthly.map((hrs, idx) => `
        <div class="sth-heat-month-tile ${this.heatLevelMonth(hrs)}" data-m="${idx}" title="Bấm để xem chi tiết Tháng ${idx + 1}/${y}">
          <strong>Tháng ${idx + 1}</strong>
          <span>${this.formatHours(hrs)}</span>
        </div>
      `).join('');

      bodyEl.innerHTML = `<div class="sth-heat-year-grid">${tilesHtml}</div>${legendHtml}`;

      bodyEl.querySelectorAll('.sth-heat-month-tile').forEach(tile => {
        tile.addEventListener('click', () => {
          this.heatMonth = parseInt(tile.dataset.m, 10);
          this.heatMode = 'month';
          document.querySelectorAll('#sth-heat-switch .bk-view-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.mode === 'month');
          });
          this.renderHeatmap();
        });
      });
    }
  },

  /* =========================================================
     5. NỬA PHẢI (DƯỚI): BIỂU ĐỒ ĐƯỜNG TỔNG GIỜ HOÀN THÀNH THEO NĂM
  ========================================================= */
  renderLineChart() {
    const yearLabel = document.getElementById('sth-chart-year-label');
    const bodyEl = document.getElementById('sth-chart-body');
    if (!yearLabel || !bodyEl) return;

    yearLabel.textContent = String(this.chartYear);
    const data = this.getCompletedHoursByMonth(this.chartYear);
    const totalYear = data.reduce((sum, v) => sum + v, 0);
    const maxVal = Math.max(4, ...data);
    const yMax = Math.ceil(maxVal / 2) * 2;

    const W = 540, H = 220;
    const padL = 38, padR = 18, padT = 22, padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const pts = data.map((val, i) => {
      const x = padL + (i * plotW) / 11;
      const y = padT + plotH - (val / yMax) * plotH;
      return { x, y, val, label: 'T' + (i + 1) };
    });

    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${pts[11].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map(ratio => {
      const y = padT + plotH * (1 - ratio);
      const val = Math.round(yMax * ratio * 10) / 10;
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="3 3" />
        <text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#64748b">${val}h</text>
      `;
    }).join('');

    const pointsHtml = pts.map(p => `
      <g>
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="#ffffff" stroke="#2563eb" stroke-width="2.5">
          <title>Tháng ${p.label.slice(1)}/${this.chartYear}: ${this.formatHours(p.val)}</title>
        </circle>
        ${p.val > 0 ? `<text x="${p.x.toFixed(1)}" y="${(p.y - 9).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1d4ed8">${this.formatHours(p.val)}</text>` : ''}
        <text x="${p.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="11" font-weight="600" fill="#475569">${p.label}</text>
      </g>
    `).join('');

    bodyEl.innerHTML = `
      <div class="sth-chart-summary">
        <span>Tổng thời lượng đã hoàn thành năm <strong>${this.chartYear}</strong>:</span>
        <strong style="font-size:16px;color:var(--primary);">${this.formatHours(totalYear)}</strong>
      </div>
      <div class="sth-chart-wrap">
        <svg class="sth-chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ thời lượng tập theo tháng">
          <defs>
            <linearGradient id="sthAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.28"/>
              <stop offset="100%" stop-color="#3b82f6" stop-opacity="0.02"/>
            </linearGradient>
          </defs>
          ${gridLines}
          <path d="${areaPath}" fill="url(#sthAreaGrad)" />
          <path d="${linePath}" fill="none" stroke="#2563eb" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
          ${pointsHtml}
        </svg>
      </div>
    `;
  }
};