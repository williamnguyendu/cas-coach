/**
 * public-invoice.js - Trang xem Hoá đơn trực tuyến công khai (không cần đăng nhập)
 * - Thứ tự hiển thị: 1. Phí huấn luyện -> 2. Phí thuê sân -> 3. Chi phí khác & Dịch vụ
 * - Chọn phương thức thanh toán từ TaiKhoanThanhToan (Đang sử dụng) -> tự tạo mã VietQR (EMVCo NAPAS 247)
 * - Nội dung chuyển khoản: [SoDienThoai của học viên] - [Mã học viên] (hoá đơn tổng hợp nhiều HV lấy học viên đầu tiên)
 * - Copy từng trường thông tin, tải ảnh thẻ QR sắc nét (vẽ trực tiếp bằng Canvas 2D) và tải file PDF khổ A4
 */
const PublicInvoiceApp = {
  data: null,
  selectedAccountId: '',

  BANK_BIN_ENTRIES: [
    { keys: ['vietcombank', 'ngoai thuong', 'vcb'], bin: '970436' },
    { keys: ['vietinbank', 'cong thuong', 'icb'], bin: '970415' },
    { keys: ['bidv', 'dau tu va phat trien'], bin: '970418' },
    { keys: ['agribank', 'nong nghiep', 'vba'], bin: '970405' },
    { keys: ['techcombank', 'ky thuong', 'tcb'], bin: '970407' },
    { keys: ['mb bank', 'mbbank', 'quan doi'], bin: '970422' },
    { keys: ['acb', 'a chau'], bin: '970416' },
    { keys: ['cake by vpbank', 'cake'], bin: '546034' },
    { keys: ['vpbank', 'viet nam thinh vuong', 'vpb'], bin: '970432' },
    { keys: ['tpbank', 'tien phong', 'tpb'], bin: '970423' },
    { keys: ['sacombank', 'sai gon thuong tin', 'stb'], bin: '970403' },
    { keys: ['hdbank', 'phat trien tp'], bin: '970437' },
    { keys: ['vib', 'quoc te viet nam'], bin: '970441' },
    { keys: ['shb', 'sai gon - ha noi', 'sai gon ha noi'], bin: '970443' },
    { keys: ['msb', 'hang hai'], bin: '970426' },
    { keys: ['ocb', 'phuong dong'], bin: '970448' },
    { keys: ['lpbank', 'loc phat', 'lienviet'], bin: '970449' },
    { keys: ['seabank', 'dong nam a'], bin: '970440' },
    { keys: ['eximbank', 'xuat nhap khau', 'eib'], bin: '970431' },
    { keys: ['nam a bank', 'nam a', 'nab'], bin: '970428' },
    { keys: ['bac a bank', 'bac a', 'bab'], bin: '970409' },
    { keys: ['abbank', 'an binh', 'abb'], bin: '970425' },
    { keys: ['pvcombank', 'dai chung'], bin: '970412' },
    { keys: ['vietabank', 'viet a', 'vab'], bin: '970427' },
    { keys: ['vietbank', 'viet nam thuong tin'], bin: '970433' },
    { keys: ['baoviet bank', 'bao viet', 'bvb'], bin: '970438' },
    { keys: ['kienlongbank', 'kien long', 'klb'], bin: '970452' },
    { keys: ['timo by bvbank', 'timo'], bin: '963388' },
    { keys: ['bvbank', 'ban viet', 'vietcapital'], bin: '970454' },
    { keys: ['ncb', 'quoc dan'], bin: '970419' },
    { keys: ['pgbank', 'thinh vuong va phat trien'], bin: '970430' },
    { keys: ['saigonbank', 'sai gon cong thuong', 'sgb'], bin: '970400' },
    { keys: ['vikki bank', 'vikki', 'donga', 'dong a'], bin: '970406' },
    { keys: ['shinhan'], bin: '970424' },
    { keys: ['hsbc'], bin: '458761' },
    { keys: ['standard chartered'], bin: '970410' },
    { keys: ['uob'], bin: '970458' },
    { keys: ['woori'], bin: '970457' },
    { keys: ['public bank'], bin: '970439' },
    { keys: ['cimb'], bin: '422589' }
  ],

  escapeHTML(str) {
    return String(str !== undefined && str !== null ? str : '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  normalizeVN(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .trim();
  },

  toSafeAscii(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .replace(/[^A-Za-z0-9 \-_.]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  },

  formatMoney(val) {
    const n = Number(String(val || '0').replace(/[^\d.-]/g, '')) || 0;
    return n.toLocaleString('vi-VN') + ' ₫';
  },

  pillClass(st) {
    if (st === 'Hoá đơn chính thức') return 'official';
    if (st === 'Đã huỷ') return 'cancelled';
    return 'pending';
  },

  showToast(msg, type = 'info') {
    const wrap = document.getElementById('pub-toast-wrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = `pub-toast ${type}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2600);
  },

  async copyText(text, btnEl) {
    const val = String(text || '');
    if (!val) return;
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(val);
        ok = true;
      }
    } catch (_) {}

    if (!ok) {
      const ta = document.createElement('textarea');
      ta.value = val;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch (_) {}
      ta.remove();
    }

    if (ok) {
      this.showToast('Đã sao chép: ' + val, 'success');
      if (btnEl) {
        const orig = btnEl.textContent;
        btnEl.textContent = 'Đã chép ✓';
        btnEl.classList.add('copied');
        setTimeout(() => {
          btnEl.textContent = orig;
          btnEl.classList.remove('copied');
        }, 1600);
      }
    } else {
      this.showToast('Không thể tự động sao chép, vui lòng chọn tay.', 'error');
    }
  },

  parseBankShort(tenNganHang) {
    const raw = String(tenNganHang || '').trim();
    const idx = raw.indexOf(' - ');
    const shortName = idx !== -1 ? raw.slice(0, idx).trim() : raw;
    const words = shortName.replace(/[^A-Za-z0-9\s]/g, '').trim().split(/\s+/).filter(Boolean);
    const abbr = words.length >= 2
      ? (words[0][0] + words[1][0]).toUpperCase()
      : shortName.replace(/[^A-Za-z0-9]/g, '').substring(0, 3).toUpperCase() || 'NH';
    return { shortName, abbr };
  },

  resolveBankBin(tenNganHang) {
    const norm = this.normalizeVN(tenNganHang);
    if (!norm) return '';
    for (let i = 0; i < this.BANK_BIN_ENTRIES.length; i++) {
      const entry = this.BANK_BIN_ENTRIES[i];
      if (entry.keys.some(k => norm.includes(k))) {
        return entry.bin;
      }
    }
    return '';
  },

  tlv(id, val) {
    const s = String(val || '');
    return id + String(s.length).padStart(2, '0') + s;
  },

  crc16ccitt(str) {
    let crc = 0xFFFF;
    for (let i = 0; i < str.length; i++) {
      crc ^= (str.charCodeAt(i) << 8);
      for (let j = 0; j < 8; j++) {
        crc = (crc & 0x8000) ? (((crc << 1) ^ 0x1021) & 0xFFFF) : ((crc << 1) & 0xFFFF);
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  },

  buildVietQRPayload({ bankBin, accountNo, amount, content }) {
    const cleanBin = String(bankBin || '').replace(/\D/g, '');
    const cleanAcc = String(accountNo || '').replace(/\s+/g, '');
    if (!cleanBin || !cleanAcc) return '';

    const numAmount = Math.max(0, Math.round(Number(amount) || 0));
    const cleanNote = this.toSafeAscii(content).substring(0, 50);

    const beneficiary = this.tlv('00', cleanBin) + this.tlv('01', cleanAcc);
    const merchantInfo = this.tlv('00', 'A000000727')
      + this.tlv('01', beneficiary)
      + this.tlv('02', 'QRIBFTTA');

    let payload = '';
    payload += this.tlv('00', '01');
    payload += this.tlv('01', numAmount > 0 ? '12' : '11');
    payload += this.tlv('38', merchantInfo);
    payload += this.tlv('53', '704');
    if (numAmount > 0) {
      payload += this.tlv('54', String(numAmount));
    }
    payload += this.tlv('58', 'VN');
    if (cleanNote) {
      payload += this.tlv('62', this.tlv('08', cleanNote));
    }
    payload += '6304';
    payload += this.crc16ccitt(payload);
    return payload;
  },

  generateQRDataUrl(payload, pixelSize = 512) {
    if (!payload || typeof qrcode === 'undefined') return '';
    const qr = qrcode(0, 'M');
    qr.addData(payload, 'Byte');
    qr.make();

    const count = qr.getModuleCount();
    const quiet = 4;
    const totalModules = count + quiet * 2;
    const cell = pixelSize / totalModules;

    const canvas = document.createElement('canvas');
    canvas.width = pixelSize;
    canvas.height = pixelSize;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pixelSize, pixelSize);

    ctx.fillStyle = '#0f172a';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          const x = Math.floor((c + quiet) * cell);
          const y = Math.floor((r + quiet) * cell);
          const w = Math.ceil((c + quiet + 1) * cell) - x;
          const h = Math.ceil((r + quiet + 1) * cell) - y;
          ctx.fillRect(x, y, w, h);
        }
      }
    }
    return canvas.toDataURL('image/png');
  },

  drawRoundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  },

  wrapCanvasText(ctx, text, maxWidth) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    if (!words.length) return [''];
    const lines = [];
    let current = '';

    words.forEach(word => {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = '';
          for (let i = 0; i < word.length; i++) {
            const chTest = chunk + word[i];
            if (ctx.measureText(chTest).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = word[i];
            } else {
              chunk = chTest;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    });
    if (current) lines.push(current);
    return lines;
  },

  async init() {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode') === 'batch' ? 'batch' : 'single';
    const ids = (params.get('ids') || '').trim();
    const sig = (params.get('sig') || '').trim();

    if (!ids || !sig) {
      this.renderError('Liên kết hoá đơn không hợp lệ', 'Vui lòng kiểm tra lại đường dẫn hoá đơn đã được chia sẻ.');
      return;
    }

    try {
      const resp = await fetch(APP_CONFIG.API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'getPublicInvoice',
          mode,
          ids,
          sig
        })
      });

      const res = await resp.json();
      if (!res || !res.success || !res.data || !res.data.invoices || !res.data.invoices.length) {
        this.renderError('Không thể hiển thị hoá đơn', (res && res.message) || 'Liên kết không tồn tại hoặc đã bị chỉnh sửa.');
        return;
      }

      this.data = res.data;
      this.renderInvoicePage();
    } catch (err) {
      this.renderError('Lỗi kết nối máy chủ', 'Không thể tải dữ liệu hoá đơn lúc này. Vui lòng thử tải lại trang.');
    }
  },

  renderError(title, desc) {
    const main = document.getElementById('pub-main');
    main.innerHTML = `
      <section class="pub-state-card error">
        <h2>${this.escapeHTML(title)}</h2>
        <p>${this.escapeHTML(desc)}</p>
      </section>
    `;
  },

  getTransferContent() {
    const first = (this.data && this.data.invoices && this.data.invoices[0]) || {};
    const phone = String(first.SoDienThoai || '').trim();
    const cleanPhone = (phone && phone !== '—') ? phone : '';
    const code = String(first.MaHocVien || '').trim();

    if (cleanPhone && code) return `${cleanPhone} - ${code}`;
    if (cleanPhone) return cleanPhone;
    if (code) return code;
    return String(first.MaHoaDon || 'THANH TOAN');
  },

  getExportFileName() {
    const { mode, invoices } = this.data;
    if (mode !== 'batch' && invoices.length === 1) {
      return invoices[0].MaHoaDon || 'HoaDon';
    }
    const uniqueSt = new Set(invoices.map(i => i.MaHocVien).filter(Boolean));
    if (uniqueSt.size === 1) {
      return `HD-TONGHOP-${invoices[0].MaHocVien}`;
    }
    return `HD-TONGHOP-${invoices.length}HD`;
  },

  buildInvoiceInnerHtml() {
    const { mode, invoices, totals, fetchedAt } = this.data;
    const isBatch = mode === 'batch' || invoices.length > 1;
    const nowStr = fetchedAt || new Date().toLocaleString('vi-VN');

    const renderRows = (list, typeKey) => {
      if (!list || !list.length) {
        return `<tr><td colspan="5" style="text-align:center;color:#94a3b8;font-style:italic;padding:12px;">Không phát sinh khoản phí này</td></tr>`;
      }
      return list.map((r, idx) => {
        const dg = Math.max(0, Number(r.DonGia) || 0);
        const sl = Math.round(Math.max(0, Number(r.SoLuong) || 0) * 100) / 100;
        const tt = Math.round(dg * sl);
        return `
          <tr>
            <td class="ctr">${idx + 1}</td>
            <td>
              <strong>${this.escapeHTML(r[typeKey] || '—')}</strong>
              ${r.NoiDung ? `<div class="pub-item-note">${this.escapeHTML(r.NoiDung)}</div>` : ''}
            </td>
            <td class="num">${this.formatMoney(dg)}</td>
            <td class="ctr">${sl}</td>
            <td class="num"><strong>${this.formatMoney(tt)}</strong></td>
          </tr>
        `;
      }).join('');
    };

    const renderCourtRows = (list) => {
      if (!list || !list.length) {
        return `<tr><td colspan="5" style="text-align:center;color:#94a3b8;font-style:italic;padding:12px;">Không phát sinh khoản phí này</td></tr>`;
      }
      return list.map((r, idx) => {
        const dg = Math.max(0, Number(r.DonGia) || 0);
        const sl = Math.round(Math.max(0, Number(r.SoLuong) || 0) * 100) / 100;
        const tt = Math.round(dg * sl);
        const title = r.TenSan
          ? `${r.TenSan}${r.DiaChiSan ? ' — ' + r.DiaChiSan : ''}`
          : (r.MaSan || 'Phí thuê sân');
        const subParts = [];
        if (r.TenGiaSan) subParts.push('Hạng sân: ' + r.TenGiaSan);
        if (r.NoiDung) subParts.push(r.NoiDung);

        return `
          <tr>
            <td class="ctr">${idx + 1}</td>
            <td>
              <strong>${this.escapeHTML(title)}</strong>
              ${subParts.length ? `<div class="pub-item-note">${this.escapeHTML(subParts.join(' • '))}</div>` : ''}
            </td>
            <td class="num">${this.formatMoney(dg)}</td>
            <td class="ctr">${sl}</td>
            <td class="num"><strong>${this.formatMoney(tt)}</strong></td>
          </tr>
        `;
      }).join('');
    };

    if (!isBatch) {
      const inv = invoices[0];
      return `
        <div class="pub-accent-bar"></div>
        <div class="pub-inv-body">
          <div class="pub-inv-header">
            <div>
              <div class="pub-inv-title">HOÁ ĐƠN HUẤN LUYỆN</div>
              <div class="pub-inv-code">Số hoá đơn: ${this.escapeHTML(inv.MaHoaDon)}</div>
            </div>
            <span class="pub-status-pill ${this.pillClass(inv.TrangThaiHoaDon)}">${this.escapeHTML(inv.TrangThaiHoaDon)}</span>
          </div>

          <div class="pub-info-grid">
            <div class="pub-info-box">
              <div class="pub-info-box-title">Thông tin học viên</div>
              <div class="pub-info-line">Họ và tên: <strong>${this.escapeHTML(inv.TenHocVien)}</strong></div>
              <div class="pub-info-line">Số điện thoại: <strong>${this.escapeHTML(inv.SoDienThoai)}</strong></div>
              <div class="pub-info-line">Mã học viên: <strong>${this.escapeHTML(inv.MaHocVien)}</strong></div>
            </div>
            <div class="pub-info-box">
              <div class="pub-info-box-title">Thông tin buổi huấn luyện</div>
              <div class="pub-info-line">Ngày tập: <strong>${this.escapeHTML(inv.NgayBooking)}</strong> (${this.escapeHTML(inv.TuGio)} – ${this.escapeHTML(inv.DenGio)})</div>
              <div class="pub-info-line">Sân tập: <strong>${this.escapeHTML(inv.TenSan)}</strong></div>
              <div class="pub-info-line">Mã booking: <strong>${this.escapeHTML(inv.MaBooking)}</strong></div>
            </div>
          </div>

          <div class="pub-sec-title">1. Phí huấn luyện</div>
          <div class="pub-table-wrap">
            <table class="pub-table">
              <thead>
                <tr>
                  <th style="width:44px;text-align:center;">STT</th>
                  <th>Loại phí &amp; Nội dung</th>
                  <th style="width:120px;text-align:right;">Đơn giá</th>
                  <th style="width:54px;text-align:center;">SL</th>
                  <th style="width:130px;text-align:right;">Thành tiền</th>
                </tr>
              </thead>
              <tbody>${renderRows(inv.chiTiet1, 'TenPhi')}</tbody>
            </table>
          </div>

          <div class="pub-sec-title">2. Phí thuê sân</div>
          <div class="pub-table-wrap">
            <table class="pub-table">
              <thead>
                <tr>
                  <th style="width:44px;text-align:center;">STT</th>
                  <th>Sân tập &amp; Nội dung</th>
                  <th style="width:120px;text-align:right;">Đơn giá</th>
                  <th style="width:54px;text-align:center;">SL</th>
                  <th style="width:130px;text-align:right;">Thành tiền</th>
                </tr>
              </thead>
              <tbody>${renderCourtRows(inv.chiTiet3)}</tbody>
            </table>
          </div>

          <div class="pub-sec-title">3. Chi phí khác &amp; Dịch vụ</div>
          <div class="pub-table-wrap">
            <table class="pub-table">
              <thead>
                <tr>
                  <th style="width:44px;text-align:center;">STT</th>
                  <th>Loại phí &amp; Nội dung</th>
                  <th style="width:120px;text-align:right;">Đơn giá</th>
                  <th style="width:54px;text-align:center;">SL</th>
                  <th style="width:130px;text-align:right;">Thành tiền</th>
                </tr>
              </thead>
              <tbody>${renderRows(inv.chiTiet2, 'TenPhiNCC')}</tbody>
            </table>
          </div>

          <div class="pub-summary-wrap">
            <div class="pub-summary-box">
              <div class="pub-sum-row">
                <span>Số tiền cần thanh toán:</span>
                <strong>${this.formatMoney(inv.SoTienCanThanhToan)}</strong>
              </div>
              <div class="pub-sum-row">
                <span>Giảm giá:</span>
                <strong>- ${this.formatMoney(inv.GiamGia)}</strong>
              </div>
              <div class="pub-sum-row total">
                <span>CÒN LẠI THANH TOÁN:</span>
                <span>${this.formatMoney(inv.SoTienConThanhToan)}</span>
              </div>
            </div>
          </div>

          <div class="pub-inv-footer">
            <span>Hoá đơn điện tử xuất từ hệ thống Coach Assistant System.</span>
            <span>Cập nhật: ${this.escapeHTML(nowStr)}</span>
          </div>
        </div>
      `;
    }

    // HOÁ ĐƠN TỔNG HỢP
    const uniqueStudents = [];
    const seenSt = {};
    invoices.forEach(inv => {
      if (inv.MaHocVien && !seenSt[inv.MaHocVien]) {
        seenSt[inv.MaHocVien] = true;
        uniqueStudents.push(inv);
      }
    });
    const isSingleStudent = uniqueStudents.length === 1;

    const blocksHtml = invoices.map((inv, idx) => {
      const allLines = [
        ...(inv.chiTiet1 || []).map(r => ({
          name: r.TenPhi || r.MaLoaiPhi || '—',
          desc: r.NoiDung || '',
          dg: Math.max(0, Number(r.DonGia) || 0),
          sl: Math.round(Math.max(0, Number(r.SoLuong) || 0) * 100) / 100
        })),
        ...(inv.chiTiet3 || []).map(r => ({
          name: `Phí thuê sân: ${r.TenSan || r.MaSan || '—'}${r.TenGiaSan ? ' (' + r.TenGiaSan + ')' : ''}`,
          desc: r.NoiDung || '',
          dg: Math.max(0, Number(r.DonGia) || 0),
          sl: Math.round(Math.max(0, Number(r.SoLuong) || 0) * 100) / 100
        })),
        ...(inv.chiTiet2 || []).map(r => ({
          name: r.TenPhiNCC || r.MaLoaiPhiNCC || '—',
          desc: r.NoiDung || '',
          dg: Math.max(0, Number(r.DonGia) || 0),
          sl: Math.round(Math.max(0, Number(r.SoLuong) || 0) * 100) / 100
        }))
      ];

      const linesHtml = allLines.length
        ? allLines.map((l, i) => `
            <tr>
              <td class="ctr">${i + 1}</td>
              <td>
                <strong>${this.escapeHTML(l.name)}</strong>
                ${l.desc ? `<div class="pub-item-note">${this.escapeHTML(l.desc)}</div>` : ''}
              </td>
              <td class="num">${this.formatMoney(l.dg)}</td>
              <td class="ctr">${l.sl}</td>
              <td class="num"><strong>${this.formatMoney(Math.round(l.dg * l.sl))}</strong></td>
            </tr>
          `).join('')
        : `<tr><td colspan="5" style="text-align:center;color:#94a3b8;font-style:italic;padding:10px;">Không có chi tiết khoản phí</td></tr>`;

      return `
        <div class="pub-batch-block">
          <div class="pub-batch-head">
            <div>
              <strong>#${idx + 1}. Ngày ${this.escapeHTML(inv.NgayBooking)} (${this.escapeHTML(inv.TuGio)} – ${this.escapeHTML(inv.DenGio)})</strong>
              <div style="font-size:12px;color:#475569;margin-top:2px;">
                Sân: <strong>${this.escapeHTML(inv.TenSan)}</strong>
                ${!isSingleStudent ? ` • HV: <strong>${this.escapeHTML(inv.TenHocVien)}</strong>` : ''}
                • Hoá đơn: <strong>${this.escapeHTML(inv.MaHoaDon)}</strong>
              </div>
            </div>
            <span class="pub-status-pill ${this.pillClass(inv.TrangThaiHoaDon)}">${this.escapeHTML(inv.TrangThaiHoaDon)}</span>
          </div>

          <div class="pub-table-wrap" style="margin-bottom:8px;">
            <table class="pub-table">
              <thead>
                <tr>
                  <th style="width:42px;text-align:center;">STT</th>
                  <th>Khoản phí &amp; Nội dung</th>
                  <th style="width:115px;text-align:right;">Đơn giá</th>
                  <th style="width:52px;text-align:center;">SL</th>
                  <th style="width:125px;text-align:right;">Thành tiền</th>
                </tr>
              </thead>
              <tbody>${linesHtml}</tbody>
            </table>
          </div>

          <div class="pub-batch-sub">
            <span>Cần TT: <strong>${this.formatMoney(inv.SoTienCanThanhToan)}</strong></span>
            <span>Giảm giá: <strong>- ${this.formatMoney(inv.GiamGia)}</strong></span>
            <span style="color:#0052cc;">Còn lại: <strong>${this.formatMoney(inv.SoTienConThanhToan)}</strong></span>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="pub-accent-bar"></div>
      <div class="pub-inv-body">
        <div class="pub-inv-header">
          <div>
            <div class="pub-inv-title">HOÁ ĐƠN TỔNG HỢP</div>
            <div class="pub-inv-code">Tổng hợp ${invoices.length} hoá đơn huấn luyện</div>
          </div>
        </div>

        <div class="pub-info-grid">
          <div class="pub-info-box">
            <div class="pub-info-box-title">Thông tin học viên</div>
            ${isSingleStudent ? `
              <div class="pub-info-line">Họ và tên: <strong>${this.escapeHTML(uniqueStudents[0].TenHocVien)}</strong></div>
              <div class="pub-info-line">Số điện thoại: <strong>${this.escapeHTML(uniqueStudents[0].SoDienThoai)}</strong></div>
              <div class="pub-info-line">Mã học viên: <strong>${this.escapeHTML(uniqueStudents[0].MaHocVien)}</strong></div>
            ` : `
              <div class="pub-info-line">Đối tượng: <strong>Nhiều học viên (${uniqueStudents.length} học viên)</strong></div>
              <div class="pub-info-line">Học viên đại diện: <strong>${this.escapeHTML(invoices[0].TenHocVien)}</strong> (${this.escapeHTML(invoices[0].MaHocVien)})</div>
            `}
          </div>
          <div class="pub-info-box">
            <div class="pub-info-box-title">Tóm tắt kỳ tổng hợp</div>
            <div class="pub-info-line">Từ ngày: <strong>${this.escapeHTML(invoices[0].NgayBooking)}</strong></div>
            <div class="pub-info-line">Đến ngày: <strong>${this.escapeHTML(invoices[invoices.length - 1].NgayBooking)}</strong></div>
            <div class="pub-info-line">Số buổi tập: <strong>${invoices.length} buổi</strong></div>
          </div>
        </div>

        ${blocksHtml}

        <div class="pub-summary-wrap">
          <div class="pub-summary-box" style="min-width:410px;">
            <div class="pub-sum-row">
              <span>Tổng số tiền cần thanh toán:</span>
              <strong>${this.formatMoney(totals.SoTienCanThanhToan)}</strong>
            </div>
            <div class="pub-sum-row">
              <span>Tổng giảm giá:</span>
              <strong>- ${this.formatMoney(totals.GiamGia)}</strong>
            </div>
            <div class="pub-sum-row total">
              <span>TỔNG CÒN LẠI THANH TOÁN:</span>
              <span>${this.formatMoney(totals.SoTienConThanhToan)}</span>
            </div>
          </div>
        </div>

        <div class="pub-inv-footer">
          <span>Hoá đơn điện tử xuất từ hệ thống Coach Assistant System.</span>
          <span>Cập nhật: ${this.escapeHTML(nowStr)}</span>
        </div>
      </div>
    `;
  },

  renderInvoicePage() {
    const { mode, invoices, paymentAccounts } = this.data;
    const isBatch = mode === 'batch' || invoices.length > 1;
    document.title = isBatch
      ? `Hoá đơn tổng hợp (${invoices.length} buổi) — CAS`
      : `Hoá đơn ${invoices[0].MaHoaDon} — CAS`;

    document.getElementById('pub-top-actions').classList.remove('hidden');

    const main = document.getElementById('pub-main');
    main.innerHTML = `
      <!-- PHẦN 1: TỜ HOÁ ĐƠN TRỰC TUYẾN -->
      <article class="pub-invoice-card" id="pub-invoice-card">
        ${this.buildInvoiceInnerHtml()}
      </article>

      <!-- PHẦN 2: CHỌN PHƯƠNG THỨC THANH TOÁN & TẠO MÃ QR CHUYỂN KHOẢN -->
      <section class="pub-pay-card" id="pub-payment-section">
        <div class="pub-pay-head">
          <div>
            <h2>Phương thức thanh toán chuyển khoản</h2>
            <small>Chọn 1 tài khoản ngân hàng dưới đây để tạo mã QR chuyển khoản tự động</small>
          </div>
        </div>

        <div class="pub-pay-body" id="pub-pay-body">
          ${this.buildPaymentAccountsSelectorHtml(paymentAccounts || [])}
          <div id="pub-qr-detail-host">
            <div class="pub-pay-placeholder">
              Vui lòng chọn <strong>1 tài khoản ngân hàng</strong> ở phía trên để hiển thị mã QR và thông tin chuyển khoản.
            </div>
          </div>
        </div>
      </section>
    `;

    document.getElementById('btn-pub-jump-pay').onclick = () => {
      const sec = document.getElementById('pub-payment-section');
      if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    document.getElementById('btn-pub-download-pdf').onclick = () => this.exportPdfA4();

    document.querySelectorAll('.pub-method-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const accId = btn.dataset.accId;
        this.selectedAccountId = accId;
        document.querySelectorAll('.pub-method-btn').forEach(b => {
          b.classList.toggle('active', b.dataset.accId === accId);
        });
        const acc = (paymentAccounts || []).find(a => a.MaTaiKhoanThanhToan === accId);
        if (acc) this.renderPaymentQRSection(acc);
      });
    });

    if (!paymentAccounts || !paymentAccounts.length) {
      document.getElementById('pub-qr-detail-host').innerHTML = `
        <div class="pub-pay-placeholder">
          Hiện chưa có tài khoản thanh toán nào được kích hoạt. Vui lòng liên hệ huấn luyện viên để nhận thông tin chuyển khoản.
        </div>
      `;
    }
  },

  buildPaymentAccountsSelectorHtml(accounts) {
    if (!accounts.length) return '';
    return `
      <div class="pub-pay-methods-grid">
        ${accounts.map(acc => {
          const { shortName, abbr } = this.parseBankShort(acc.TenNganHang);
          return `
            <button type="button" class="pub-method-btn" data-acc-id="${this.escapeHTML(acc.MaTaiKhoanThanhToan)}">
              <span class="pub-method-badge">${this.escapeHTML(abbr)}</span>
              <div class="pub-method-info">
                <div class="pub-method-bank" title="${this.escapeHTML(acc.TenNganHang)}">${this.escapeHTML(shortName)}</div>
                <div class="pub-method-stk">${this.escapeHTML(acc.SoTaiKhoan)}</div>
                <div class="pub-method-owner">${this.escapeHTML(acc.ChuTaiKhoan)}</div>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `;
  },

  renderPaymentQRSection(acc) {
    const host = document.getElementById('pub-qr-detail-host');
    if (!host) return;

    const amount = Math.max(0, Math.round(Number(this.data.totals.SoTienConThanhToan) || 0));
    const transferContent = this.getTransferContent();
    const { shortName } = this.parseBankShort(acc.TenNganHang);
    const bankBin = this.resolveBankBin(acc.TenNganHang);
    const qrPayload = bankBin
      ? this.buildVietQRPayload({
          bankBin,
          accountNo: acc.SoTaiKhoan,
          amount,
          content: transferContent
        })
      : '';
    const qrDataUrl = qrPayload ? this.generateQRDataUrl(qrPayload, 512) : '';

    host.innerHTML = `
      <div class="pub-qr-grid">
        <div class="pub-qr-col">
          <div id="pub-qr-capture-card" class="pub-qr-capture-card">
            <div class="pub-qr-card-top">
              <div class="pub-qr-bank-tag">${this.escapeHTML(shortName)}</div>
              <span class="pub-vietqr-pill">VietQR • NAPAS 247</span>
            </div>

            ${qrDataUrl ? `
              <div class="pub-qr-canvas-box">
                <img id="pub-vietqr-img" src="${qrDataUrl}" alt="Mã VietQR chuyển khoản" style="display:block;width:224px;height:224px;image-rendering:pixelated;">
              </div>
            ` : `
              <div class="pub-qr-fallback">
                Ngân hàng <strong>${this.escapeHTML(shortName)}</strong> chưa hỗ trợ mã BIN VietQR tự động. Vui lòng sao chép thông tin chuyển khoản bên cạnh.
              </div>
            `}

            <div class="pub-qr-card-amount">${this.formatMoney(amount)}</div>
            <div class="pub-qr-card-meta">
              <div><strong>${this.escapeHTML(acc.ChuTaiKhoan)}</strong></div>
              <div>STK: <strong>${this.escapeHTML(acc.SoTaiKhoan)}</strong></div>
              <div>Nội dung: <strong>${this.escapeHTML(transferContent)}</strong></div>
            </div>
          </div>

          ${qrDataUrl ? `
            <button type="button" id="btn-pub-download-qr" class="pub-btn pub-btn-success" style="width:100%;max-width:320px;">
              Tải ảnh mã QR về máy
            </button>
          ` : ''}
        </div>

        <div>
          <div class="pub-transfer-list">
            <div class="pub-copy-row">
              <div class="pub-copy-meta">
                <div class="pub-copy-label">Ngân hàng</div>
                <div class="pub-copy-value">${this.escapeHTML(acc.TenNganHang)}</div>
              </div>
              <button type="button" class="pub-copy-btn" data-copy="${this.escapeHTML(acc.TenNganHang)}">Sao chép</button>
            </div>

            <div class="pub-copy-row highlight">
              <div class="pub-copy-meta">
                <div class="pub-copy-label">Số tài khoản</div>
                <div class="pub-copy-value">${this.escapeHTML(acc.SoTaiKhoan)}</div>
              </div>
              <button type="button" class="pub-copy-btn" data-copy="${this.escapeHTML(acc.SoTaiKhoan)}">Sao chép</button>
            </div>

            <div class="pub-copy-row">
              <div class="pub-copy-meta">
                <div class="pub-copy-label">Chủ tài khoản</div>
                <div class="pub-copy-value">${this.escapeHTML(acc.ChuTaiKhoan)}</div>
              </div>
              <button type="button" class="pub-copy-btn" data-copy="${this.escapeHTML(acc.ChuTaiKhoan)}">Sao chép</button>
            </div>

            <div class="pub-copy-row highlight">
              <div class="pub-copy-meta">
                <div class="pub-copy-label">Số tiền thanh toán</div>
                <div class="pub-copy-value">${this.formatMoney(amount)}</div>
              </div>
              <button type="button" class="pub-copy-btn" data-copy="${String(amount)}">Sao chép</button>
            </div>

            <div class="pub-copy-row highlight">
              <div class="pub-copy-meta">
                <div class="pub-copy-label">Nội dung chuyển khoản</div>
                <div class="pub-copy-value">${this.escapeHTML(transferContent)}</div>
              </div>
              <button type="button" class="pub-copy-btn" data-copy="${this.escapeHTML(transferContent)}">Sao chép</button>
            </div>
          </div>

          <div class="pub-pay-note">
            Mở ứng dụng ngân hàng trên điện thoại và quét mã QR (hoặc tải ảnh mã QR về thư viện ảnh rồi tải lên trong app ngân hàng). Hệ thống tự điền sẵn số tiền và nội dung chuyển khoản.
          </div>
        </div>
      </div>
    `;

    if (qrDataUrl) {
      const dlBtn = document.getElementById('btn-pub-download-qr');
      if (dlBtn) {
        dlBtn.addEventListener('click', () => this.downloadQRCardImage(acc, qrDataUrl, amount, transferContent));
      }
    }

    host.querySelectorAll('.pub-copy-btn').forEach(btn => {
      btn.addEventListener('click', () => this.copyText(btn.dataset.copy, btn));
    });
  },

  async downloadQRCardImage(acc, qrDataUrl, amount, transferContent) {
    const btn = document.getElementById('btn-pub-download-qr');
    if (!qrDataUrl || !btn) return;

    const origTxt = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Đang tạo ảnh QR...';

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready.catch(() => {});
      }

      const qrImg = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Không thể đọc dữ liệu hình ảnh QR.'));
        img.src = qrDataUrl;
      });

      const fontStack = '"Be Vietnam Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      const W = 760;
      const cardPad = 24;
      const innerX = cardPad + 36;
      const innerW = W - innerX * 2;
      const { shortName } = this.parseBankShort(acc.TenNganHang);

      const measureCanvas = document.createElement('canvas');
      const mCtx = measureCanvas.getContext('2d');

      mCtx.font = `700 26px ${fontStack}`;
      const ownerLines = this.wrapCanvasText(mCtx, acc.ChuTaiKhoan || '', innerW);

      mCtx.font = `700 25px ${fontStack}`;
      const stkLines = this.wrapCanvasText(mCtx, `STK: ${acc.SoTaiKhoan || ''}`, innerW);

      mCtx.font = `600 23px ${fontStack}`;
      const noteLines = this.wrapCanvasText(mCtx, `Nội dung: ${transferContent || ''}`, innerW);

      const qrSize = 460;
      const qrBoxPad = 20;
      const qrBoxSize = qrSize + qrBoxPad * 2;
      const qrBoxY = 156;
      const amountY = qrBoxY + qrBoxSize + 58;
      let cursorY = amountY + 46;
      cursorY += ownerLines.length * 36 + 6;
      cursorY += stkLines.length * 36 + 6;
      cursorY += noteLines.length * 34 + 34;
      const footerY = cursorY;
      const totalH = footerY + 56;

      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = totalH;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, totalH);

      this.drawRoundRect(ctx, cardPad, cardPad, W - cardPad * 2, totalH - cardPad * 2, 28);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#bfdbfe';
      ctx.stroke();

      const badgeText = 'VietQR • NAPAS 247';
      ctx.font = `800 19px ${fontStack}`;
      const badgeW = Math.ceil(ctx.measureText(badgeText).width) + 34;
      const badgeH = 40;
      const badgeX = W - innerX - badgeW;
      const badgeY = 58;

      this.drawRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, 20);
      ctx.fillStyle = '#fee2e2';
      ctx.fill();
      ctx.fillStyle = '#b91c1c';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + badgeH / 2 + 1);

      ctx.font = `800 28px ${fontStack}`;
      ctx.fillStyle = '#0052cc';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const maxBankW = badgeX - innerX - 18;
      let bankTitle = shortName;
      while (ctx.measureText(bankTitle).width > maxBankW && bankTitle.length > 3) {
        bankTitle = bankTitle.slice(0, -2) + '…';
      }
      ctx.fillText(bankTitle, innerX, badgeY + badgeH / 2 + 1);

      ctx.beginPath();
      ctx.moveTo(innerX, 124);
      ctx.lineTo(W - innerX, 124);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#e2e8f0';
      ctx.stroke();

      const qrBoxX = (W - qrBoxSize) / 2;
      this.drawRoundRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 22);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#e2e8f0';
      ctx.stroke();

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qrImg, qrBoxX + qrBoxPad, qrBoxY + qrBoxPad, qrSize, qrSize);
      ctx.imageSmoothingEnabled = true;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = `800 44px ${fontStack}`;
      ctx.fillStyle = '#0052cc';
      ctx.fillText(this.formatMoney(amount), W / 2, amountY);

      let drawY = amountY + 46;
      ctx.font = `700 26px ${fontStack}`;
      ctx.fillStyle = '#0f172a';
      ownerLines.forEach(line => {
        ctx.fillText(line, W / 2, drawY);
        drawY += 36;
      });

      drawY += 6;
      ctx.font = `700 25px ${fontStack}`;
      ctx.fillStyle = '#1e293b';
      stkLines.forEach(line => {
        ctx.fillText(line, W / 2, drawY);
        drawY += 36;
      });

      drawY += 6;
      ctx.font = `600 23px ${fontStack}`;
      ctx.fillStyle = '#334155';
      noteLines.forEach(line => {
        ctx.fillText(line, W / 2, drawY);
        drawY += 34;
      });

      ctx.font = `500 18px ${fontStack}`;
      ctx.fillStyle = '#64748b';
      ctx.fillText('Quét mã bằng ứng dụng ngân hàng hỗ trợ VietQR / NAPAS 247', W / 2, footerY);

      const safeBank = this.toSafeAscii(shortName).replace(/\s+/g, '') || 'Bank';
      const fileName = `QR-${safeBank}-${this.getExportFileName()}.png`;

      const triggerDownload = (href, revokeAfter = false) => {
        const link = document.createElement('a');
        link.download = fileName;
        link.href = href;
        document.body.appendChild(link);
        link.click();
        link.remove();
        if (revokeAfter) {
          setTimeout(() => URL.revokeObjectURL(href), 5000);
        }
      };

      if (canvas.toBlob) {
        await new Promise((resolve) => {
          canvas.toBlob((blob) => {
            if (blob) {
              triggerDownload(URL.createObjectURL(blob), true);
            } else {
              triggerDownload(canvas.toDataURL('image/png'), false);
            }
            resolve();
          }, 'image/png');
        });
      } else {
        triggerDownload(canvas.toDataURL('image/png'), false);
      }

      this.showToast('Đã tải xuống ảnh mã QR thanh toán.', 'success');
    } catch (err) {
      this.showToast('Không thể tạo ảnh mã QR: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = origTxt;
    }
  },

  async exportPdfA4() {
    if (typeof html2canvas === 'undefined' || !window.jspdf || !window.jspdf.jsPDF) {
      this.showToast('Chưa tải được thư viện xuất PDF. Vui lòng kiểm tra kết nối mạng.', 'error');
      return;
    }

    const btn = document.getElementById('btn-pub-download-pdf');
    const origTxt = btn ? btn.textContent : 'Tải file PDF';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Đang tạo PDF...';
    }

    const offscreen = document.createElement('div');
    offscreen.className = 'pub-pdf-offscreen';
    offscreen.innerHTML = `<div class="pub-invoice-card" style="box-shadow:none;border:none;border-radius:0;">${this.buildInvoiceInnerHtml()}</div>`;
    document.body.appendChild(offscreen);

    try {
      const canvas = await html2canvas(offscreen, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        windowWidth: 960
      });

      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = 210;
      const pageH = 297;
      const pageHeightPx = Math.floor((canvas.width * pageH) / pageW);

      let yOffset = 0;
      let pageIndex = 0;

      while (yOffset < canvas.height) {
        const sliceH = Math.min(pageHeightPx, canvas.height - yOffset);
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = sliceH;
        const ctx = pageCanvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(canvas, 0, yOffset, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

        if (pageIndex > 0) pdf.addPage();
        const sliceImg = pageCanvas.toDataURL('image/jpeg', 0.95);
        const sliceHeightMm = (sliceH * pageW) / canvas.width;
        pdf.addImage(sliceImg, 'JPEG', 0, 0, pageW, sliceHeightMm);

        yOffset += sliceH;
        pageIndex++;
      }

      pdf.save(`${this.getExportFileName()}.pdf`);
      this.showToast('Đã tải xuống file PDF khổ A4.', 'success');
    } catch (err) {
      this.showToast('Không thể xuất file PDF: ' + err.message, 'error');
    } finally {
      offscreen.remove();
      if (btn) {
        btn.disabled = false;
        btn.textContent = origTxt;
      }
    }
  }
};

document.addEventListener('DOMContentLoaded', () => PublicInvoiceApp.init());