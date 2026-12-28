/**
 * public-training-report.js - Tải và hiển thị Báo cáo huấn luyện công khai (chỉ xem, không tải xuống)
 */
const PublicTrainingReportApp = {
  renderError(title, desc) {
    const main = document.getElementById('tr-pub-main');
    if (!main) return;
    main.innerHTML = `
      <section class="tr-pub-state-card error">
        <h2>${TrainingReportRenderer.escapeHTML(title)}</h2>
        <p>${TrainingReportRenderer.escapeHTML(desc)}</p>
      </section>
    `;
  },

  async init() {
    const params = new URLSearchParams(window.location.search);
    const hv = (params.get('hv') || '').trim();
    const from = (params.get('from') || '').trim();
    const to = (params.get('to') || '').trim();
    const label = (params.get('label') || '').trim();
    const coach = (params.get('coach') || '').trim();
    const created = (params.get('created') || '').trim();
    const sig = (params.get('sig') || '').trim();

    if (!hv || !from || !to || !sig) {
      this.renderError('Liên kết báo cáo không hợp lệ', 'Vui lòng kiểm tra lại đường dẫn báo cáo huấn luyện đã được chia sẻ.');
      return;
    }

    try {
      const resp = await fetch(APP_CONFIG.API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'getPublicTrainingReport',
          hv,
          from,
          to,
          label,
          coach,
          created,
          sig
        })
      });

      const res = await resp.json();
      if (!res || !res.success || !res.data) {
        this.renderError('Không thể hiển thị báo cáo', (res && res.message) || 'Liên kết không tồn tại hoặc đã bị chỉnh sửa.');
        return;
      }

      const data = res.data;
      document.title = `Báo cáo huấn luyện — ${data.student.TenHocVien} — CAS`;

      const main = document.getElementById('tr-pub-main');
      TrainingReportRenderer.renderPaginatedPages(main, data);
    } catch (err) {
      this.renderError('Lỗi kết nối máy chủ', 'Không thể tải dữ liệu báo cáo lúc này. Vui lòng thử tải lại trang.');
    }
  }
};

document.addEventListener('DOMContentLoaded', () => PublicTrainingReportApp.init());