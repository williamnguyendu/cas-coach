/**
 * training-report-renderer.js - Bộ dựng Báo cáo huấn luyện khổ A4 nhiều trang & Biểu đồ đường SVG
 * Dùng chung cho:
 *  - Admin Preview & Xuất PDF (student-training-report.js)
 *  - Trang xem online công khai không cần đăng nhập (public-training-report.js)
 */
const TrainingReportRenderer = {
  // Chiều cao tối đa vùng nội dung trong 1 trang A4 (1123px - accent 7px - padding 48px - footer 48px)
  MAX_PAGE_CONTENT_HEIGHT: 995,

  escapeHTML(str) {
    return String(str !== undefined && str !== null ? str : '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  formatHours(val) {
    const n = Number(val) || 0;
    const rounded = Math.round(n * 100) / 100;
    return rounded + ' giờ';
  },

  formatHoursShort(val) {
    const n = Number(val) || 0;
    const rounded = Math.round(n * 100) / 100;
    return rounded + 'h';
  },

  stripHtmlText(html) {
    return String(html || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  },

  sanitizeRichHtml(dirtyHtml) {
    const raw = String(dirtyHtml || '');
    if (!raw.trim()) return '';
    const temp = document.createElement('div');
    temp.innerHTML = raw;

    const allowed = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'P', 'BR', 'DIV', 'SPAN']);
    const walk = (node) => {
      const children = Array.from(node.childNodes);
      children.forEach(ch => {
        if (ch.nodeType === 1) {
          if (!allowed.has(ch.tagName)) {
            const text = document.createTextNode(ch.textContent || '');
            node.replaceChild(text, ch);
          } else {
            Array.from(ch.attributes).forEach(attr => ch.removeAttribute(attr.name));
            walk(ch);
          }
        }
      });
    };
    walk(temp);
    return temp.innerHTML.trim();
  },

  getSafeVideoUrl(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    return '';
  },

  /* =========================================================
     BIỂU ĐỒ ĐƯỜNG THỜI LƯỢNG HOÀN THÀNH (THEO NGÀY HOẶC THEO THÁNG)
  ========================================================= */
  buildLineChartSvg(chart) {
    const points = (chart && Array.isArray(chart.points)) ? chart.points : [];
    const W = 678;
    const H = 228;
    const padL = 42;
    const padR = 20;
    const padT = 24;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    if (!points.length) {
      return `<div style="text-align:center;color:#94a3b8;padding:30px;font-size:12.5px;">Không có dữ liệu biểu đồ trong khoảng thời gian này.</div>`;
    }

    const maxVal = Math.max(2, ...points.map(p => Number(p.hours) || 0));
    const yStepBase = maxVal <= 6 ? 1 : (maxVal <= 20 ? 2 : 5);
    const yMax = Math.ceil(maxVal / yStepBase) * yStepBase;

    const n = points.length;
    const pts = points.map((p, idx) => {
      const x = n === 1 ? (padL + plotW / 2) : (padL + (idx * plotW) / (n - 1));
      const val = Math.max(0, Number(p.hours) || 0);
      const y = padT + plotH - (val / yMax) * plotH;
      return { x, y, val, label: p.label, fullLabel: p.fullLabel };
    });

    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath = n > 1
      ? `${linePath} L ${pts[n - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map(ratio => {
      const y = padT + plotH * (1 - ratio);
      const v = Math.round(yMax * ratio * 10) / 10;
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="3 3" />
        <text x="${padL - 7}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="#64748b">${v}h</text>
      `;
    }).join('');

    const labelStep = n > 24 ? 3 : (n > 14 ? 2 : 1);
    const valueLabelCompact = n > 20;

    const pointsHtml = pts.map((p, idx) => {
      const showXLabel = (idx === 0 || idx === n - 1 || idx % labelStep === 0);
      const radius = n > 24 ? 3.2 : 4.2;
      const showValText = p.val > 0 && (!valueLabelCompact || n <= 31);
      return `
        <g>
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${radius}" fill="#ffffff" stroke="#2563eb" stroke-width="2.2">
            <title>${this.escapeHTML(p.fullLabel)}: ${this.formatHours(p.val)}</title>
          </circle>
          ${showValText ? `<text x="${p.x.toFixed(1)}" y="${(p.y - 8).toFixed(1)}" text-anchor="middle" font-size="${n > 22 ? '8.5' : '10'}" font-weight="700" fill="#1d4ed8">${this.formatHoursShort(p.val)}</text>` : ''}
          ${showXLabel ? `<text x="${p.x.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="${n > 20 ? '9.5' : '10.5'}" font-weight="600" fill="#475569">${this.escapeHTML(p.label)}</text>` : ''}
        </g>
      `;
    }).join('');

    const gradId = 'trChartGrad_' + Math.floor(Math.random() * 100000);

    return `
      <svg class="tr-chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${this.escapeHTML(chart.title || 'Biểu đồ thời lượng luyện tập')}">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2563eb" stop-opacity="0.28" />
            <stop offset="100%" stop-color="#2563eb" stop-opacity="0.02" />
          </linearGradient>
        </defs>
        ${gridLines}
        ${areaPath ? `<path d="${areaPath}" fill="url(#${gradId})" />` : ''}
        ${n > 1 ? `<path d="${linePath}" fill="none" stroke="#2563eb" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />` : ''}
        ${pointsHtml}
      </svg>
    `;
  },

  /* =========================================================
     XÂY DỰNG TỪNG KHỐI NỘI DUNG
  ========================================================= */
  buildTopAndPart1Html(data) {
    const { student, reportMeta, summary, chart } = data;
    const granBadge = chart && chart.granularity === 'day' ? 'Hiển thị theo Ngày' : 'Hiển thị theo Tháng';

    return `
      <div class="tr-cover-header">
        <div class="tr-brand-block">
          <div class="tr-logo-badge">CAS</div>
          <div>
            <div class="tr-brand-name">COACH ASSISTANT SYSTEM</div>
            <div class="tr-brand-sub">Hệ thống theo dõi tiến trình huấn luyện</div>
          </div>
        </div>
        <div class="tr-title-block">
          <div class="tr-main-title">BÁO CÁO HUẤN LUYỆN</div>
          <span class="tr-period-pill">Kỳ báo cáo: ${this.escapeHTML(reportMeta.periodLabel)}</span>
        </div>
      </div>

      <div class="tr-meta-grid">
        <div class="tr-meta-card">
          <div class="tr-meta-card-title">Thông tin học viên</div>
          <div class="tr-meta-line">Tên học viên: <strong>${this.escapeHTML(student.TenHocVien)}</strong>${student.BietDanh ? ' (' + this.escapeHTML(student.BietDanh) + ')' : ''}</div>
          <div class="tr-meta-line">Số điện thoại: <strong>${this.escapeHTML(student.SoDienThoai || '—')}</strong></div>
          <div class="tr-meta-line">Mã học viên: <strong>${this.escapeHTML(student.MaHocVien)}</strong></div>
        </div>
        <div class="tr-meta-card">
          <div class="tr-meta-card-title">Thông tin lập báo cáo</div>
          <div class="tr-meta-line">Huấn luyện viên: <strong>${this.escapeHTML(reportMeta.coachName || '—')}</strong></div>
          <div class="tr-meta-line">Thời gian lập: <strong>${this.escapeHTML(reportMeta.createdDate || '—')}</strong></div>
          <div class="tr-meta-line">Phạm vi: <strong>${this.escapeHTML(reportMeta.fromDate)} – ${this.escapeHTML(reportMeta.toDate)}</strong></div>
        </div>
      </div>

      <div class="tr-part-heading">
        <span class="tr-part-num">PHẦN 1</span>
        <h3>Thời lượng luyện tập</h3>
      </div>

      <div class="tr-kpi-grid">
        <div class="tr-kpi-card primary">
          <div class="tr-kpi-label">Tổng thời lượng hoàn thành</div>
          <div class="tr-kpi-value">${this.formatHours(summary.totalHours)}</div>
          <div class="tr-kpi-sub">Tính trên các buổi tập đã hoàn thành trong kỳ</div>
        </div>
        <div class="tr-kpi-card">
          <div class="tr-kpi-label">Số buổi hoàn thành</div>
          <div class="tr-kpi-value">${Number(summary.completedSessions) || 0} buổi</div>
          <div class="tr-kpi-sub">Trung bình ${this.formatHoursShort(summary.avgHoursPerSession)} / buổi</div>
        </div>
        <div class="tr-kpi-card">
          <div class="tr-kpi-label">Nhật ký đã ghi nhận</div>
          <div class="tr-kpi-value">${Number(summary.updatedLogs) || 0} / ${Number(summary.completedSessions) || 0}</div>
          <div class="tr-kpi-sub">Buổi tập có đánh giá chi tiết</div>
        </div>
      </div>

      <div class="tr-chart-box">
        <div class="tr-chart-caption">
          <span>${this.escapeHTML((chart && chart.title) || 'Biểu đồ thời lượng hoàn thành')}</span>
          <span class="tr-chart-badge">${granBadge}</span>
        </div>
        ${this.buildLineChartSvg(chart)}
      </div>
    `;
  },

  buildPart2HeadingHtml(totalSessions, isContinued = false) {
    return `
      <div class="tr-part-heading">
        <span class="tr-part-num">PHẦN 2</span>
        <h3>Nhật ký huấn luyện${isContinued ? ' (tiếp theo)' : ` (${totalSessions} buổi đã hoàn thành)`}</h3>
      </div>
    `;
  },

  buildSessionCardHtml(s, index) {
    const safeVideo = this.getSafeVideoUrl(s.LinkVideo);
    const hasLog = Boolean(s.HasLogContent);

    if (!hasLog) {
      return `
        <article class="tr-session-card no-log">
          <div class="tr-session-head">
            <div class="tr-session-head-left">
              <span class="tr-session-index">#${index + 1}</span>
              <span class="tr-session-date">${this.escapeHTML(s.Weekday ? s.Weekday + ', ' : '')}${this.escapeHTML(s.NgayBooking)}</span>
              <span class="tr-session-time">${this.escapeHTML(s.TuGio)} – ${this.escapeHTML(s.DenGio)} (${this.formatHoursShort(s.ThoiLuong)})</span>
            </div>
            <div class="tr-session-court">Sân: <strong>${this.escapeHTML(s.TenSan)}</strong></div>
          </div>
          <div class="tr-session-body">
            <div class="tr-empty-log-note">Chưa cập nhật nhật ký</div>
          </div>
        </article>
      `;
    }

    const fields = [];
    const addField = (label, rawHtml, tone, full = false) => {
      const clean = this.sanitizeRichHtml(rawHtml);
      if (!this.stripHtmlText(clean)) return;
      fields.push({ label, clean, tone, full });
    };

    addField('Kỹ thuật', s.KyThuat, 'tone-tech', false);
    addField('Nhận xét sau buổi tập', s.NhanXetSauBuoiTap, 'tone-review', false);
    addField('Yêu cầu chính', s.YeuCauChinh, 'tone-fix', false);
    addField('Lỗi hay gặp', s.LoiHayGap, 'tone-err', false);
    addField('Điều chỉnh tập thêm', s.DieuChinhTapThem, 'tone-drill', true);

    const nonFull = fields.filter(f => !f.full);
    if (nonFull.length % 2 === 1) {
      nonFull[nonFull.length - 1].full = true;
    }

    return `
      <article class="tr-session-card">
        <div class="tr-session-head">
          <div class="tr-session-head-left">
            <span class="tr-session-index">#${index + 1}</span>
            <span class="tr-session-date">${this.escapeHTML(s.Weekday ? s.Weekday + ', ' : '')}${this.escapeHTML(s.NgayBooking)}</span>
            <span class="tr-session-time">${this.escapeHTML(s.TuGio)} – ${this.escapeHTML(s.DenGio)} (${this.formatHoursShort(s.ThoiLuong)})</span>
          </div>
          <div class="tr-session-court">Sân: <strong>${this.escapeHTML(s.TenSan)}</strong></div>
        </div>
        <div class="tr-session-body">
          ${s.TenChuDe ? `<div class="tr-session-topic">Chủ đề: ${this.escapeHTML(s.TenChuDe)}</div>` : ''}
          ${fields.length ? `
            <div class="tr-log-grid">
              ${fields.map(f => `
                <div class="tr-log-field ${f.tone} ${f.full ? 'full' : ''}">
                  <div class="tr-log-field-label">${this.escapeHTML(f.label)}</div>
                  <div class="tr-log-field-content">${f.clean}</div>
                </div>
              `).join('')}
            </div>
          ` : ''}
          ${safeVideo ? `
            <div class="tr-video-bar">
              <a href="${this.escapeHTML(safeVideo)}" target="_blank" rel="noopener noreferrer" class="tr-video-link">
                <span>▶ Video buổi tập: ${this.escapeHTML(safeVideo)}</span>
              </a>
              <a href="${this.escapeHTML(safeVideo)}" target="_blank" rel="noopener noreferrer" class="tr-video-cta">
                Xem video ↗
              </a>
            </div>
          ` : ''}
        </div>
      </article>
    `;
  },

  /* =========================================================
     PHÂN TRANG THÔNG MINH KHỔ A4 (KHÔNG CẮT ĐÔI BUỔI TẬP)
  ========================================================= */
  renderPaginatedPages(hostEl, data) {
    if (!hostEl || !data) return 0;

    const sessions = Array.isArray(data.sessions) ? data.sessions : [];
    const maxH = this.MAX_PAGE_CONTENT_HEIGHT;

    const sandbox = document.createElement('div');
    sandbox.className = 'tr-measure-sandbox';
    document.body.appendChild(sandbox);

    const measureHtml = (html) => {
      sandbox.innerHTML = html;
      return sandbox.offsetHeight;
    };

    const pagesHtmlBlocks = [];
    let currentBlocks = [];
    let currentHeight = 0;

    const part1Html = this.buildTopAndPart1Html(data);
    currentBlocks.push(part1Html);
    currentHeight = measureHtml(part1Html);

    const part2HeadHtml = this.buildPart2HeadingHtml(sessions.length, false);
    const part2HeadH = measureHtml(part2HeadHtml);

    if (!sessions.length) {
      const emptyHtml = `<div class="tr-empty-sessions">Không có buổi tập nào ở trạng thái <strong>Đã hoàn thành</strong> trong khoảng thời gian đã chọn.</div>`;
      const emptyH = measureHtml(emptyHtml);
      if (currentHeight + part2HeadH + emptyH > maxH) {
        pagesHtmlBlocks.push(currentBlocks);
        currentBlocks = [part2HeadHtml, emptyHtml];
      } else {
        currentBlocks.push(part2HeadHtml, emptyHtml);
      }
      pagesHtmlBlocks.push(currentBlocks);
    } else {
      const firstCardHtml = this.buildSessionCardHtml(sessions[0], 0);
      const firstCardH = measureHtml(firstCardHtml);

      if (currentHeight + part2HeadH + firstCardH > maxH) {
        pagesHtmlBlocks.push(currentBlocks);
        currentBlocks = [part2HeadHtml, firstCardHtml];
        currentHeight = part2HeadH + firstCardH;
      } else {
        currentBlocks.push(part2HeadHtml, firstCardHtml);
        currentHeight += part2HeadH + firstCardH;
      }

      const contHeadHtml = this.buildPart2HeadingHtml(sessions.length, true);
      const contHeadH = measureHtml(contHeadHtml);

      for (let i = 1; i < sessions.length; i++) {
        const cardHtml = this.buildSessionCardHtml(sessions[i], i);
        const cardH = measureHtml(cardHtml);

        if (currentHeight + cardH > maxH && currentBlocks.length > 0) {
          pagesHtmlBlocks.push(currentBlocks);
          currentBlocks = [contHeadHtml, cardHtml];
          currentHeight = contHeadH + cardH;
        } else {
          currentBlocks.push(cardHtml);
          currentHeight += cardH;
        }
      }

      if (currentBlocks.length > 0) {
        pagesHtmlBlocks.push(currentBlocks);
      }
    }

    sandbox.remove();

    const totalPages = pagesHtmlBlocks.length;
    const studentName = (data.student && data.student.TenHocVien) || '';
    const stack = document.createElement('div');
    stack.className = 'tr-pages-stack';

    pagesHtmlBlocks.forEach((blocks, idx) => {
      const pageEl = document.createElement('section');
      pageEl.className = 'tr-a4-page';
      pageEl.dataset.pageNumber = String(idx + 1);
      pageEl.innerHTML = `
        <div class="tr-page-accent"></div>
        <div class="tr-page-inner">${blocks.join('')}</div>
        <div class="tr-page-footer">
          <span>Báo cáo huấn luyện — ${this.escapeHTML(studentName)}</span>
          <strong>Trang ${idx + 1} / ${totalPages}</strong>
        </div>
      `;
      stack.appendChild(pageEl);
    });

    hostEl.innerHTML = '';
    hostEl.appendChild(stack);
    return totalPages;
  }
};