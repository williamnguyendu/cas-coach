/**
 * student-training-report.js - Báo cáo huấn luyện học viên (Admin)
 * - Popup chọn khoảng thời gian (Theo tháng | Theo năm | Khoảng ngày | Toàn thời gian tối đa 3 năm)
 * - Preview khổ A4 nhiều trang, ngắt trang hợp lý
 * - Tải file PDF A4 nhiều trang & Chia sẻ link công khai (chỉ xem, không có nút download)
 */
const StudentTrainingReport = {
  pickers: [],
  currentStudent: null,
  lastSelection: null,
  lastReportData: null,

  destroyPickers() {
    this.pickers.forEach(p => { if (p && p.destroy) p.destroy(); });
    this.pickers = [];
  },

  formatDateVN(d) {
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  },

  getCoachDisplayName() {
    if (typeof Layout !== 'undefined' && Layout.currentUser && Layout.currentUser.hoTen) {
      return String(Layout.currentUser.hoTen).trim();
    }
    return '';
  },

  /* =========================================================
     1. POPUP CHỌN KHOẢNG THỜI GIAN BÁO CÁO
  ========================================================= */
  openPeriodModal(maHocVien, studentInfo = null) {
    this.destroyPickers();
    this.currentStudent = studentInfo || { MaHocVien: maHocVien, TenHocVien: maHocVien };

    let modal = document.getElementById('cas-tr-period-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-tr-period-modal';
      modal.className = 'modal-overlay hidden';
      document.body.appendChild(modal);
    }

    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1;
    const prev = (this.lastSelection && this.lastSelection.maHocVien === maHocVien)
      ? this.lastSelection
      : {
          mode: 'month',
          month: curMonth,
          year: curYear,
          fromDate: this.formatDateVN(new Date(curYear, curMonth - 1, 1)),
          toDate: this.formatDateVN(now)
        };

    let selectedMode = prev.mode || 'month';
    const yearOptions = [];
    for (let y = curYear + 1; y >= curYear - 5; y--) yearOptions.push(y);

    modal.innerHTML = `
      <div class="modal-card modal-lg">
        <div class="modal-header">
          <h3>Tạo Báo cáo huấn luyện</h3>
          <button type="button" class="icon-btn" id="btn-close-tr-period">✕</button>
        </div>
        <form id="tr-period-form" class="modal-body">
          <div style="margin-bottom:14px;font-size:13.5px;color:#334155;">
            Học viên: <strong>${Utils.escapeHTML(this.currentStudent.TenHocVien || maHocVien)}</strong>
            <span class="code-badge" style="margin-left:6px;">${Utils.escapeHTML(maHocVien)}</span>
          </div>

          <div class="form-group" style="margin-bottom:10px;">
            <label>Chọn kiểu khoảng thời gian báo cáo</label>
            <div class="tr-mode-tabs" id="tr-mode-tabs">
              <button type="button" class="tr-mode-btn ${selectedMode === 'month' ? 'active' : ''}" data-mode="month">Theo tháng</button>
              <button type="button" class="tr-mode-btn ${selectedMode === 'year' ? 'active' : ''}" data-mode="year">Theo năm</button>
              <button type="button" class="tr-mode-btn ${selectedMode === 'custom' ? 'active' : ''}" data-mode="custom">Khoảng ngày</button>
              <button type="button" class="tr-mode-btn ${selectedMode === 'all' ? 'active' : ''}" data-mode="all">Toàn thời gian</button>
            </div>
          </div>

          <div class="tr-period-box" id="tr-period-inputs"></div>

          <div class="tr-period-preview-note" id="tr-period-note"></div>

          <div class="modal-actions" style="margin-top:18px;">
            <button type="button" class="btn btn-outline" id="btn-cancel-tr-period">Huỷ bỏ</button>
            <button type="submit" class="btn btn-primary" id="btn-generate-tr-report">Xem trước báo cáo</button>
          </div>
        </form>
      </div>
    `;

    const closeModal = () => {
      this.destroyPickers();
      modal.classList.add('hidden');
    };
    document.getElementById('btn-close-tr-period').onclick = closeModal;
    document.getElementById('btn-cancel-tr-period').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    const inputsHost = document.getElementById('tr-period-inputs');
    const noteEl = document.getElementById('tr-period-note');

    const renderModeInputs = () => {
      this.destroyPickers();

      if (selectedMode === 'month') {
        inputsHost.innerHTML = `
          <div class="form-grid-2">
            <div class="form-group" style="margin-bottom:0;">
              <label for="tr-sel-month">Tháng</label>
              <select id="tr-sel-month">
                ${Array.from({ length: 12 }, (_, i) => i + 1).map(m =>
                  `<option value="${m}" ${m === (prev.month || curMonth) ? 'selected' : ''}>Tháng ${m}</option>`
                ).join('')}
              </select>
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label for="tr-sel-year">Năm</label>
              <select id="tr-sel-year">
                ${yearOptions.map(y =>
                  `<option value="${y}" ${y === (prev.year || curYear) ? 'selected' : ''}>Năm ${y}</option>`
                ).join('')}
              </select>
            </div>
          </div>
        `;
        noteEl.innerHTML = 'Khoảng thời gian nằm trong <strong>1 tháng</strong> → Biểu đồ Phần 1 sẽ hiển thị chi tiết <strong>theo từng Ngày</strong>.';
      } else if (selectedMode === 'year') {
        inputsHost.innerHTML = `
          <div class="form-group" style="margin-bottom:0;">
            <label for="tr-sel-year-only">Chọn năm báo cáo</label>
            <select id="tr-sel-year-only">
              ${yearOptions.map(y =>
                `<option value="${y}" ${y === (prev.year || curYear) ? 'selected' : ''}>Năm ${y} (01/01/${y} – 31/12/${y})</option>`
              ).join('')}
            </select>
          </div>
        `;
        noteEl.innerHTML = 'Báo cáo tổng hợp trọn năm → Biểu đồ Phần 1 hiển thị <strong>theo từng Tháng (T1 – T12)</strong>.';
      } else if (selectedMode === 'custom') {
        inputsHost.innerHTML = `
          <div class="form-grid-2">
            <div class="form-group" style="margin-bottom:0;">
              <label for="tr-from-date">Từ ngày <span class="req">*</span></label>
              <input type="text" id="tr-from-date" placeholder="dd/MM/yyyy" value="${Utils.escapeHTML(prev.fromDate || '')}" required>
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label for="tr-to-date">Đến ngày <span class="req">*</span></label>
              <input type="text" id="tr-to-date" placeholder="dd/MM/yyyy" value="${Utils.escapeHTML(prev.toDate || '')}" required>
            </div>
          </div>
        `;
        if (typeof flatpickr !== 'undefined') {
          this.pickers.push(
            flatpickr('#tr-from-date', { locale: 'vn', dateFormat: 'd/m/Y', allowInput: true, disableMobile: true }),
            flatpickr('#tr-to-date', { locale: 'vn', dateFormat: 'd/m/Y', allowInput: true, disableMobile: true })
          );
        }
        noteEl.innerHTML = 'Nếu Từ ngày và Đến ngày nằm trong <strong>cùng 1 tháng</strong>, biểu đồ sẽ hiển thị <strong>theo Ngày</strong>; nếu trải dài qua nhiều tháng sẽ hiển thị <strong>theo Tháng</strong> (tối đa 3 năm).';
      } else {
        const threeYearsAgo = new Date(now.getFullYear() - 3, now.getMonth(), now.getDate());
        inputsHost.innerHTML = `
          <div style="font-size:13.5px;color:#0f172a;">
            Tổng hợp toàn bộ quá trình huấn luyện trong <strong>3 năm gần nhất</strong>:
            <strong style="color:#0052cc;">${this.formatDateVN(threeYearsAgo)} – ${this.formatDateVN(now)}</strong>
          </div>
        `;
        noteEl.innerHTML = 'Hiển thị biểu đồ xu hướng <strong>theo từng Tháng</strong> cùng toàn bộ nhật ký các buổi tập đã hoàn thành trong 3 năm gần nhất.';
      }
    };

    modal.querySelectorAll('#tr-mode-tabs .tr-mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedMode = btn.dataset.mode;
        modal.querySelectorAll('#tr-mode-tabs .tr-mode-btn').forEach(b => {
          b.classList.toggle('active', b.dataset.mode === selectedMode);
        });
        renderModeInputs();
      });
    });

    renderModeInputs();

    document.getElementById('tr-period-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        maHocVien,
        periodType: selectedMode,
        coachName: this.getCoachDisplayName()
      };

      if (selectedMode === 'month') {
        payload.month = parseInt(document.getElementById('tr-sel-month').value, 10);
        payload.year = parseInt(document.getElementById('tr-sel-year').value, 10);
      } else if (selectedMode === 'year') {
        payload.year = parseInt(document.getElementById('tr-sel-year-only').value, 10);
      } else if (selectedMode === 'custom') {
        const f = document.getElementById('tr-from-date').value.trim();
        const t = document.getElementById('tr-to-date').value.trim();
        const fInt = Courts.parseDateToInt(f);
        const tInt = Courts.parseDateToInt(t);
        if (!f || !t || fInt === null || tInt === null) {
          Utils.showToast('Vui lòng chọn đầy đủ Từ ngày và Đến ngày đúng định dạng dd/MM/yyyy.', 'error');
          return;
        }
        if (fInt > tInt) {
          Utils.showToast('Từ ngày không được sau Đến ngày.', 'error');
          return;
        }
        payload.fromDate = f;
        payload.toDate = t;
      }

      this.lastSelection = {
        maHocVien,
        mode: selectedMode,
        month: payload.month || curMonth,
        year: payload.year || curYear,
        fromDate: payload.fromDate || prev.fromDate,
        toDate: payload.toDate || prev.toDate
      };

      const btn = document.getElementById('btn-generate-tr-report');
      btn.disabled = true;
      btn.textContent = 'Đang tổng hợp...';

      try {
        const res = await SyncUI.run('Đang tạo báo cáo huấn luyện...', () =>
          API.post('getStudentTrainingReport', payload, { showProgress: false })
        );
        if (!res) return;

        if (!res.success || !res.data) {
          Utils.showToast((res && res.message) || 'Không thể tạo báo cáo huấn luyện.', 'error');
          return;
        }

        this.lastReportData = res.data;
        closeModal();
        this.openPreviewModal(res.data);
      } catch (err) {
        Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Xem trước báo cáo';
      }
    });

    modal.classList.remove('hidden');
  },

  /* =========================================================
     2. POPUP XEM TRƯỚC BÁO CÁO KHỔ A4 (NHIỀU TRANG) + TẢI PDF + SHARE LINK
  ========================================================= */
  openPreviewModal(reportData) {
    let modal = document.getElementById('cas-tr-preview-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-tr-preview-modal';
      modal.className = 'modal-overlay hidden';
      modal.style.zIndex = '24000';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-card a4-preview-modal-card">
        <div class="modal-header">
          <h3>Xem trước Báo cáo huấn luyện — ${Utils.escapeHTML(reportData.student.TenHocVien)}</h3>
          <button type="button" class="icon-btn" id="btn-close-tr-preview">✕</button>
        </div>

        <div class="a4-preview-toolbar">
          <span id="tr-preview-page-info" style="font-size:13px;color:#475569;">Đang phân trang khổ A4...</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" id="btn-tr-change-period">Đổi thời gian</button>
            <button type="button" class="btn btn-outline btn-sm" id="btn-tr-share-link">Chia sẻ link</button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-tr-download-pdf">Tải file PDF (A4)</button>
          </div>
        </div>

        <div class="a4-preview-stage" id="tr-a4-preview-stage"></div>
      </div>
    `;

    const closeModal = () => modal.classList.add('hidden');
    document.getElementById('btn-close-tr-preview').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };
    modal.classList.remove('hidden');

    const stageEl = document.getElementById('tr-a4-preview-stage');
    const totalPages = TrainingReportRenderer.renderPaginatedPages(stageEl, reportData);
    document.getElementById('tr-preview-page-info').innerHTML =
      `Báo cáo khổ <strong>A4 (${totalPages} trang)</strong> • Kỳ: <strong>${Utils.escapeHTML(reportData.reportMeta.periodLabel)}</strong>`;

    document.getElementById('btn-tr-change-period').onclick = () => {
      closeModal();
      this.openPeriodModal(reportData.student.MaHocVien, reportData.student);
    };

    document.getElementById('btn-tr-share-link').onclick = () => {
      this.openShareLinkModal(reportData);
    };

    document.getElementById('btn-tr-download-pdf').onclick = () => {
      this.exportPdfA4(reportData);
    };
  },

  /* =========================================================
     3. XUẤT FILE PDF KHỔ A4 NHIỀU TRANG (KHỚP 1:1 VỚI BẢN PREVIEW)
  ========================================================= */
  async exportPdfA4(reportData) {
    if (typeof html2canvas === 'undefined' || !window.jspdf || !window.jspdf.jsPDF) {
      Utils.showToast('Chưa tải được thư viện xuất PDF. Vui lòng kiểm tra kết nối mạng.', 'error');
      return;
    }

    const pages = Array.from(document.querySelectorAll('#tr-a4-preview-stage .tr-a4-page'));
    if (!pages.length) return;

    const btn = document.getElementById('btn-tr-download-pdf');
    const origTxt = btn ? btn.textContent : 'Tải file PDF (A4)';
    if (btn) {
      btn.disabled = true;
      btn.textContent = `Đang xuất PDF (0/${pages.length})...`;
    }

    try {
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = 210;
      const pageH = 297;
      let isFirstPdfPage = true;

      for (let i = 0; i < pages.length; i++) {
        if (btn) btn.textContent = `Đang xuất PDF (${i + 1}/${pages.length})...`;

        const canvas = await html2canvas(pages[i], {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          windowWidth: 960
        });

        const expectedH = Math.ceil((canvas.width * pageH) / pageW);

        if (canvas.height <= expectedH + 10) {
          if (!isFirstPdfPage) pdf.addPage();
          isFirstPdfPage = false;
          const imgData = canvas.toDataURL('image/jpeg', 0.95);
          const renderH = Math.min(pageH, (canvas.height * pageW) / canvas.width);
          pdf.addImage(imgData, 'JPEG', 0, 0, pageW, renderH);
        } else {
          // Dự phòng trường hợp 1 buổi tập đơn lẻ dài hơn trọn 1 trang A4
          let yOffset = 0;
          while (yOffset < canvas.height) {
            const sliceH = Math.min(expectedH, canvas.height - yOffset);
            const sliceCanvas = document.createElement('canvas');
            sliceCanvas.width = canvas.width;
            sliceCanvas.height = sliceH;
            const ctx = sliceCanvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
            ctx.drawImage(canvas, 0, yOffset, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

            if (!isFirstPdfPage) pdf.addPage();
            isFirstPdfPage = false;
            const sliceImg = sliceCanvas.toDataURL('image/jpeg', 0.95);
            const sliceMmH = (sliceH * pageW) / canvas.width;
            pdf.addImage(sliceImg, 'JPEG', 0, 0, pageW, sliceMmH);

            yOffset += sliceH;
          }
        }
      }

      const cleanFrom = String(reportData.reportMeta.fromDate || '').replace(/\//g, '');
      const cleanTo = String(reportData.reportMeta.toDate || '').replace(/\//g, '');
      const fileName = `BaoCaoHuanLuyen-${reportData.student.MaHocVien}-${cleanFrom}-${cleanTo}.pdf`;
      pdf.save(fileName);
      Utils.showToast('Đã tải xuống file PDF Báo cáo huấn luyện.', 'success');
    } catch (err) {
      Utils.showToast('Không thể xuất file PDF: ' + err.message, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origTxt;
      }
    }
  },

  /* =========================================================
     4. CHIA SẺ LINK CÔNG KHAI (CHỈ XEM, KHÔNG CÓ NÚT DOWNLOAD)
  ========================================================= */
  async openShareLinkModal(reportData) {
    let modal = document.getElementById('cas-tr-share-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-tr-share-modal';
      modal.className = 'modal-overlay hidden';
      modal.style.zIndex = '25000';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <h3>Chia sẻ link Báo cáo huấn luyện</h3>
          <button type="button" class="icon-btn" id="btn-close-tr-share">✕</button>
        </div>
        <div class="modal-body" id="tr-share-modal-body">
          ${Students.renderInlineLoaderHtml('Đang tạo liên kết xem trực tuyến...', false)}
        </div>
      </div>
    `;

    const closeModal = () => modal.classList.add('hidden');
    document.getElementById('btn-close-tr-share').onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };
    modal.classList.remove('hidden');

    const copyUrl = async (url) => {
      let ok = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(url);
          ok = true;
        }
      } catch (_) {}
      if (!ok) {
        const inp = document.getElementById('tr-share-url-input');
        if (inp) {
          inp.focus();
          inp.select();
          try { ok = document.execCommand('copy'); } catch (_) {}
        }
      }
      return ok;
    };

    try {
      const { student, reportMeta } = reportData;
      const res = await API.post('createTrainingReportShareLink', {
        maHocVien: student.MaHocVien,
        fromDate: reportMeta.fromDate,
        toDate: reportMeta.toDate,
        periodLabel: reportMeta.periodLabel,
        coachName: reportMeta.coachName,
        createdDate: reportMeta.createdDate
      }, { showProgress: false });

      if (!res.success || !res.data || !res.data.query) {
        document.getElementById('tr-share-modal-body').innerHTML = `
          <div style="text-align:center;color:#dc2626;padding:20px;">
            ${Utils.escapeHTML(res.message || 'Không thể tạo liên kết chia sẻ.')}
          </div>
        `;
        return;
      }

      const shareUrl = new URL('training-report.html' + res.data.query, window.location.href).href;

      document.getElementById('tr-share-modal-body').innerHTML = `
        <p style="font-size:13.5px;color:#334155;margin-bottom:12px;">
          Người nhận đường dẫn có thể <strong>xem báo cáo huấn luyện trực tuyến không cần đăng nhập</strong> (chế độ <strong>chỉ xem</strong>, không có nút tải xuống; vẫn bấm xem được link video buổi tập).
        </p>

        <div class="form-group" style="margin-bottom:14px;">
          <label for="tr-share-url-input">Đường dẫn báo cáo trực tuyến</label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <input type="text" id="tr-share-url-input" readonly value="${Utils.escapeHTML(shareUrl)}" style="flex:1;min-width:200px;background:#f8fbff;font-size:12.5px;">
            <button type="button" class="btn btn-primary btn-sm" id="btn-copy-tr-share">Sao chép link</button>
          </div>
        </div>

        <div class="modal-actions" style="justify-content:space-between;">
          <a href="${Utils.escapeHTML(shareUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">
            Mở xem trực tuyến ↗
          </a>
          <button type="button" class="btn btn-outline btn-sm" id="btn-done-tr-share">Đóng</button>
        </div>
      `;

      document.getElementById('btn-done-tr-share').onclick = closeModal;
      const inp = document.getElementById('tr-share-url-input');
      inp.addEventListener('click', () => inp.select());

      const copyBtn = document.getElementById('btn-copy-tr-share');
      copyBtn.addEventListener('click', async () => {
        const ok = await copyUrl(shareUrl);
        if (ok) {
          Utils.showToast('Đã sao chép đường dẫn báo cáo.', 'success');
          copyBtn.textContent = 'Đã sao chép ✓';
          setTimeout(() => { copyBtn.textContent = 'Sao chép link'; }, 1800);
        } else {
          Utils.showToast('Vui lòng chọn và sao chép đường dẫn thủ công.', 'error');
        }
      });

      const autoCopied = await copyUrl(shareUrl);
      if (autoCopied) {
        Utils.showToast('Đã tạo & sao chép link báo cáo huấn luyện.', 'success');
        copyBtn.textContent = 'Đã sao chép ✓';
        setTimeout(() => { if (copyBtn) copyBtn.textContent = 'Sao chép link'; }, 2000);
      }
    } catch (err) {
      document.getElementById('tr-share-modal-body').innerHTML = `
        <div style="text-align:center;color:#dc2626;padding:20px;">
          ${Utils.escapeHTML(err.message || 'Lỗi kết nối máy chủ.')}
        </div>
      `;
    }
  }
};