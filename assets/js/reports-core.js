/**
 * reports-core.js - Khung trung tâm phân hệ Báo cáo
 * - Top menu riêng gồm 3 nhóm (Báo cáo doanh thu, Báo cáo chi phí, Báo cáo tổng hợp thu chi)
 * - Mở mặc định "Doanh thu theo tháng / năm", giữ nguyên báo cáo khi F5 qua URL Hash (#reports/<key>)
 */
const Reports = {
  activeKey: 'revenue-period',
  outsideClickBound: false,

  MENU_CONFIG: [
    {
      groupKey: 'revenue',
      label: 'Báo cáo doanh thu',
      items: [
        { key: 'revenue-period', label: 'Doanh thu theo tháng / năm', ready: true },
        { key: 'revenue-student', label: 'Doanh thu theo học viên', ready: true },
        { key: 'revenue-wallet', label: 'Số dư ví điện tử', ready: true }
      ]
    },
    {
      groupKey: 'expense',
      label: 'Báo cáo chi phí',
      items: [
        { key: 'expense-period', label: 'Chi phí theo tháng / năm', ready: true },
        { key: 'expense-supplier', label: 'Chi phí theo nhà cung cấp', ready: true }
      ]
    },
    {
      groupKey: 'summary',
      label: 'Báo cáo tổng hợp thu chi',
      items: [
        { key: 'summary-compare', label: 'Tổng hợp so sánh thu chi', ready: true },
        { key: 'summary-receivables', label: 'Các khoản nợ phải thu', ready: true },
        { key: 'summary-payables', label: 'Các khoản nợ phải trả', ready: true }
      ]
    }
  ],

  formatMoney(val) {
    const n = Number(String(val || '0').replace(/[^\d.-]/g, '')) || 0;
    return n.toLocaleString('vi-VN') + ' ₫';
  },

  formatHours(val) {
    const n = Math.round((Number(val) || 0) * 100) / 100;
    return n.toLocaleString('vi-VN') + 'h';
  },

  formatShortMoney(v) {
    if (v >= 1000000) return (Math.round((v / 1000000) * 10) / 10) + 'tr';
    if (v >= 1000) return Math.round(v / 1000) + 'k';
    return String(Math.round(v));
  },

  niceMax(val) {
    if (val <= 0) return 1000000;
    if (val <= 500000) return Math.ceil(val / 100000) * 100000;
    if (val <= 2000000) return Math.ceil(val / 500000) * 500000;
    if (val <= 10000000) return Math.ceil(val / 1000000) * 1000000;
    if (val <= 50000000) return Math.ceil(val / 5000000) * 5000000;
    return Math.ceil(val / 10000000) * 10000000;
  },

  getTooltipEl() {
    let tip = document.getElementById('rpt-floating-tooltip');
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'rpt-floating-tooltip';
      tip.className = 'rpt-tooltip';
      document.body.appendChild(tip);
    }
    return tip;
  },

  hideTooltip() {
    const tip = document.getElementById('rpt-floating-tooltip');
    if (tip) tip.classList.remove('show');
  },

  positionTooltip(tip, e) {
    const pad = 14;
    const tipW = tip.offsetWidth || 225;
    const tipH = tip.offsetHeight || 110;
    let left = e.clientX + pad;
    let top = e.clientY - tipH - 12;

    if (left + tipW > window.innerWidth - 10) {
      left = e.clientX - tipW - pad;
    }
    if (top < 10) {
      top = e.clientY + pad;
    }
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  },

  findItemMeta(key) {
    for (let i = 0; i < this.MENU_CONFIG.length; i++) {
      const grp = this.MENU_CONFIG[i];
      const found = grp.items.find(it => it.key === key);
      if (found) return { group: grp, item: found };
    }
    return { group: this.MENU_CONFIG[0], item: this.MENU_CONFIG[0].items[0] };
  },

  renderPage(initialKey = '') {
    this.hideTooltip();
    const meta = this.findItemMeta(initialKey || 'revenue-period');
    this.activeKey = meta.item.key;

    document.getElementById('page-title').textContent = 'Báo cáo';
    Layout.setHash('reports/' + this.activeKey);

    const container = document.getElementById('main-content');
    container.innerHTML = `
      <nav class="rpt-top-nav" id="rpt-top-nav" aria-label="Menu các loại báo cáo">
        <div class="rpt-menu-groups" id="rpt-menu-groups">
          ${this.MENU_CONFIG.map(grp => `
            <div class="rpt-menu-group" data-group="${grp.groupKey}">
              <button type="button" class="rpt-group-btn ${grp.groupKey === meta.group.groupKey ? 'active' : ''}" data-group-toggle="${grp.groupKey}">
                <span>${Utils.escapeHTML(grp.label)}</span>
                <svg class="rpt-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
              </button>
              <div class="rpt-dropdown">
                ${grp.items.map(it => `
                  <button type="button" class="rpt-sub-item ${it.key === this.activeKey ? 'active' : ''}" data-report-key="${it.key}">
                    <span>${Utils.escapeHTML(it.label)}</span>
                    ${!it.ready ? '<span class="rpt-sub-tag">Sắp có</span>' : ''}
                  </button>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>

        <div class="rpt-breadcrumb" id="rpt-breadcrumb">
          <span>${Utils.escapeHTML(meta.group.label)}</span>
          <span>›</span>
          <strong>${Utils.escapeHTML(meta.item.label)}</strong>
        </div>
      </nav>

      <div id="rpt-view-host"></div>
    `;

    this.bindTopMenuEvents();
    this.renderActiveReport();
  },

  closeAllDropdowns() {
    document.querySelectorAll('#rpt-menu-groups .rpt-menu-group.open').forEach(el => {
      el.classList.remove('open');
    });
  },

  bindTopMenuEvents() {
    const groupsWrap = document.getElementById('rpt-menu-groups');
    if (!groupsWrap) return;

    groupsWrap.querySelectorAll('[data-group-toggle]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const grpEl = btn.closest('.rpt-menu-group');
        const wasOpen = grpEl.classList.contains('open');
        this.closeAllDropdowns();
        if (!wasOpen) grpEl.classList.add('open');
      });
    });

    groupsWrap.querySelectorAll('[data-report-key]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.closeAllDropdowns();
        this.openReport(btn.dataset.reportKey);
      });
    });

    if (!this.outsideClickBound) {
      this.outsideClickBound = true;
      document.addEventListener('click', () => this.closeAllDropdowns());
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') this.closeAllDropdowns();
      });
    }
  },

  openReport(reportKey) {
    this.hideTooltip();
    const meta = this.findItemMeta(reportKey);
    this.activeKey = meta.item.key;
    Layout.setHash('reports/' + this.activeKey);

    document.querySelectorAll('#rpt-menu-groups .rpt-group-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.groupToggle === meta.group.groupKey);
    });
    document.querySelectorAll('#rpt-menu-groups .rpt-sub-item').forEach(b => {
      b.classList.toggle('active', b.dataset.reportKey === this.activeKey);
    });

    const bc = document.getElementById('rpt-breadcrumb');
    if (bc) {
      bc.innerHTML = `
        <span>${Utils.escapeHTML(meta.group.label)}</span>
        <span>›</span>
        <strong>${Utils.escapeHTML(meta.item.label)}</strong>
      `;
    }

    this.renderActiveReport();
  },

  renderActiveReport() {
    const host = document.getElementById('rpt-view-host');
    if (!host) return;

    switch (this.activeKey) {
      case 'revenue-period':
        if (typeof this.renderRevenueByPeriod === 'function') {
          this.renderRevenueByPeriod(host);
          return;
        }
        break;
      case 'revenue-student':
        if (typeof this.renderRevenueByStudent === 'function') {
          this.renderRevenueByStudent(host);
          return;
        }
        break;
      case 'revenue-wallet':
        if (typeof this.renderRevenueWallet === 'function') {
          this.renderRevenueWallet(host);
          return;
        }
        break;
      case 'expense-period':
        if (typeof this.renderExpenseByPeriod === 'function') {
          this.renderExpenseByPeriod(host);
          return;
        }
        break;
      case 'expense-supplier':
        if (typeof this.renderExpenseBySupplier === 'function') {
          this.renderExpenseBySupplier(host);
          return;
        }
        break;
      case 'summary-compare':
        if (typeof this.renderSummaryCompare === 'function') {
          this.renderSummaryCompare(host);
          return;
        }
        break;
      case 'summary-receivables':
        if (typeof this.renderSummaryReceivables === 'function') {
          this.renderSummaryReceivables(host);
          return;
        }
        break;
      case 'summary-payables':
        if (typeof this.renderSummaryPayables === 'function') {
          this.renderSummaryPayables(host);
          return;
        }
        break;
      default: {
        const meta = this.findItemMeta(this.activeKey);
        host.innerHTML = `
          <section class="module-placeholder">
            <h3>${Utils.escapeHTML(meta.item.label)}</h3>
            <p>Báo cáo <strong>${Utils.escapeHTML(meta.item.label)}</strong> (${Utils.escapeHTML(meta.group.label)}) đang sẵn sàng triển khai.</p>
          </section>
        `;
      }
    }
  }
};