/**
 * training-log.js - Nhật ký huấn luyện (Sheet: NhatKyTapLuyen)
 * - Timeline theo ngày, tải 7 ngày/lần khi cuộn xuống
 * - Trang chi tiết dạng tờ nhật ký với WYSIWYG editor & YouTube live preview
 * - Kiểm tra 1 MaBooking = 1 MaNhatKy, hỗ trợ Thêm/Sửa/Xoá với SyncUI
 */
const TrainingLog = {
  nextEndDate: '',
  isLoadingMore: false,
  observer: null,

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

  disconnectObserver() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  },

  /* =========================================================
     1. TRANG TIMELINE NHẬT KÝ HUẤN LUYỆN (INFINITE SCROLL 7 NGÀY)
  ========================================================= */
  renderListPage() {
    this.disconnectObserver();
    Layout.setHash('training-log');
    document.getElementById('page-title').textContent = 'Nhật ký huấn luyện';

    this.nextEndDate = '';
    this.isLoadingMore = false;

    const container = document.getElementById('main-content');
    container.innerHTML = `
      <div class="tl-info-banner">
        <span class="tl-info-icon">i</span>
        <div>
          <strong>Hướng dẫn:</strong> Nhật ký huấn luyện sẽ được tự động tạo ngay sau khi buổi huấn luyện kết thúc.
          Bạn có thể tự tạo thêm nhưng cần phải đi kèm một buổi huấn luyện.
        </div>
      </div>

      <div class="tl-top-bar">
        <h2>Dòng thời gian huấn luyện</h2>
        <button type="button" id="btn-add-training-log" class="btn btn-primary">+ Thêm nhật ký</button>
      </div>

      <div id="tl-timeline" class="tl-timeline"></div>

      <div class="tl-load-more-wrap" id="tl-load-more-wrap">
        <div id="tl-loader-slot"></div>
        <button type="button" id="btn-tl-load-more" class="btn btn-outline btn-sm hidden">Tải thêm 7 ngày trước</button>
      </div>
    `;

    document.getElementById('btn-add-training-log').addEventListener('click', () => {
      this.openCreateModal();
    });

    document.getElementById('btn-tl-load-more').addEventListener('click', () => {
      this.loadNextBatch();
    });

    this.setupInfiniteScroll();
    this.loadNextBatch();
  },

  setupInfiniteScroll() {
    this.disconnectObserver();
    const sentinel = document.getElementById('tl-load-more-wrap');
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    this.observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !this.isLoadingMore && this.nextEndDate) {
        this.loadNextBatch();
      }
    }, { rootMargin: '120px' });

    this.observer.observe(sentinel);
  },

  async loadNextBatch() {
    if (this.isLoadingMore) return;
    this.isLoadingMore = true;

    const loaderSlot = document.getElementById('tl-loader-slot');
    const loadMoreBtn = document.getElementById('btn-tl-load-more');
    if (loadMoreBtn) loadMoreBtn.classList.add('hidden');
    if (loaderSlot) {
      loaderSlot.innerHTML = Students.renderInlineLoaderHtml('Đang tải 7 ngày nhật ký huấn luyện...', false);
    }

    try {
      const res = await API.post('listTrainingLogsByDateRange', {
        endDate: this.nextEndDate,
        days: 7
      }, { showProgress: false });

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải nhật ký huấn luyện.', 'error');
        return;
      }

      const { days, nextEndDate } = res.data;
      this.nextEndDate = nextEndDate;

      const timeline = document.getElementById('tl-timeline');
      if (timeline && Array.isArray(days)) {
        days.forEach(day => timeline.appendChild(this.createDayGroupElement(day)));
      }
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
    } finally {
      this.isLoadingMore = false;
      if (loaderSlot) loaderSlot.innerHTML = '';
      if (loadMoreBtn) loadMoreBtn.classList.remove('hidden');
    }
  },

  createDayGroupElement(day) {
    const hasLogs = Array.isArray(day.logs) && day.logs.length > 0;
    const group = document.createElement('section');
    group.className = `tl-day-group ${day.isToday ? 'is-today' : ''} ${day.isWeekend ? 'is-weekend' : ''} ${!hasLogs ? 'is-empty' : ''}`;

    group.innerHTML = `
      <span class="tl-day-dot"></span>
      <div class="tl-day-header">
        <span class="tl-day-date">${Utils.escapeHTML(day.weekday)}, ${Utils.escapeHTML(day.dateStr)}</span>
        ${day.isToday ? '<span class="tl-today-chip">Hôm nay</span>' : ''}
      </div>
      <div class="tl-day-content"></div>
    `;

    const content = group.querySelector('.tl-day-content');
    if (!hasLogs) {
      content.innerHTML = `<div class="tl-empty-day">Không có buổi huấn luyện vào ngày này.</div>`;
    } else {
      const cardsWrap = document.createElement('div');
      cardsWrap.className = 'tl-day-cards';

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
                <span>Ngày: ${Utils.escapeHTML(log.NgayBooking)}</span>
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

      content.appendChild(cardsWrap);
    }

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
    this.disconnectObserver();
    Layout.setHash('training-log/detail/' + encodeURIComponent(maNhatKy));
    document.getElementById('page-title').textContent = 'Chi tiết nhật ký huấn luyện';

    const container = document.getElementById('main-content');
    container.innerHTML = `<div class="panel-card">${Students.renderInlineLoaderHtml('Đang mở tờ nhật ký huấn luyện...')}</div>`;

    try {
      const res = await API.post('getTrainingLogDetail', { maNhatKy });
      if (!res.success) {
        Utils.showToast(res.message || 'Không tìm thấy nhật ký.', 'error');
        this.renderListPage();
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
          <button type="button" id="btn-tl-back" class="btn btn-outline">← Quay lại dòng thời gian</button>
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
            ${this.createWysiwygBlock('ed-yeucau', 'Yêu cầu chỉnh', 'Những điểm kỹ thuật cần điều chỉnh ngay...', log.YeuCauChinh)}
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
          e.preventDefault(); // Giữ nguyên vùng bôi đen trong editor
          const wrap = btn.closest('.tl-editor-wrap');
          const area = wrap ? wrap.querySelector('.tl-editor-area') : null;
          if (!area) return;
          area.focus();
          document.execCommand(btn.dataset.cmd, false, null);
        });
      });

      // Tự cập nhật trạng thái Cần cập nhật / Đã cập nhật khi gõ TenChuDe hoặc KyThuat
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

      // Preview YouTube ngay khi dán link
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

      // Điều hướng & Xoá
      const goBack = () => this.renderListPage();
      document.getElementById('btn-tl-back').addEventListener('click', goBack);
      document.getElementById('btn-tl-cancel').addEventListener('click', goBack);
      document.getElementById('btn-tl-delete-detail').addEventListener('click', () => {
        this.confirmDeleteLog(log.MaNhatKy, student.TenHocVien, session.NgayBooking, true);
      });

      // Lưu nhật ký (cả nút trên và nút dưới)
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
              this.renderListPage();
            } else {
              const card = document.querySelector(`.tl-card[data-log-id="${maNhatKy}"]`);
              const dayGroup = card ? card.closest('.tl-day-group') : null;
              SyncUI.animateDelete(card, () => {
                if (dayGroup && !dayGroup.querySelector('.tl-card')) {
                  dayGroup.classList.add('is-empty');
                  const content = dayGroup.querySelector('.tl-day-content');
                  if (content) content.innerHTML = `<div class="tl-empty-day">Không có buổi huấn luyện vào ngày này.</div>`;
                }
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