/**
 * students-list.js - Trang Danh sách học viên, Tìm kiếm, Lọc trạng thái, Phân trang,
 * Thao tác nhanh Cộng / Trừ số dư ví tại chỗ & Xoá
 */
Object.assign(Students, {
  renderListPage() {
    if (this.datePicker) { this.datePicker.destroy(); this.datePicker = null; }
    Layout.setHash('students');
    const container = document.getElementById('main-content');
    document.getElementById('page-title').textContent = 'Quản lý học viên';

    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-toolbar">
          <div class="toolbar-filters">
            <div class="search-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="student-search" class="search-input"
                placeholder="Tìm mã HV, họ tên, biệt danh, SĐT..." value="${Utils.escapeHTML(this.state.search)}">
            </div>

            <div class="status-segment" id="student-status-segment" role="group" aria-label="Lọc trạng thái">
              <button type="button" class="seg-btn ${this.state.status === '' ? 'active' : ''}" data-status="">
                <span class="seg-dot all"></span><span>Tất cả</span>
              </button>
              <button type="button" class="seg-btn ${this.state.status === 'Đang hoạt động' ? 'active' : ''}" data-status="Đang hoạt động">
                <span class="seg-dot on"></span><span>Đang hoạt động</span>
              </button>
              <button type="button" class="seg-btn ${this.state.status === 'Tạm khoá' ? 'active' : ''}" data-status="Tạm khoá">
                <span class="seg-dot locked"></span><span>Tạm khoá</span>
              </button>
              <button type="button" class="seg-btn ${this.state.status === 'Ngừng hoạt động' ? 'active' : ''}" data-status="Ngừng hoạt động">
                <span class="seg-dot off"></span><span>Ngừng hoạt động</span>
              </button>
            </div>
          </div>
          <button type="button" id="btn-add-student" class="btn btn-primary">+ Thêm học viên</button>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Mã học viên</th>
                <th>Ảnh đại diện</th>
                <th>Tên học viên</th>
                <th>Biệt danh</th>
                <th>Số dư ví</th>
                <th>Trạng thái</th>
                <th style="width:140px;">Thao tác</th>
              </tr>
            </thead>
            <tbody id="students-tbody">
              <tr class="loading-row"><td colspan="7">${this.renderInlineLoaderHtml('Đang tải danh sách học viên...')}</td></tr>
            </tbody>
          </table>
        </div>

        <div class="pagination-bar" id="students-pagination"></div>
      </div>
    `;

    document.getElementById('btn-add-student').addEventListener('click', () => this.renderFormPage('create'));

    document.getElementById('student-search').addEventListener('input', (e) => {
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(() => {
        this.state.search = e.target.value.trim();
        this.state.page = 1;
        this.fetchList();
      }, 350);
    });

    document.querySelectorAll('#student-status-segment .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#student-status-segment .seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.state.status = btn.dataset.status;
        this.state.page = 1;
        this.fetchList();
      });
    });

    this.fetchList();
  },

  async fetchList() {
    const tbody = document.getElementById('students-tbody');
    if (!tbody) return;

    tbody.innerHTML = `<tr class="loading-row"><td colspan="7">${this.renderInlineLoaderHtml('Đang tải danh sách học viên...')}</td></tr>`;

    try {
      const res = await API.post('listStudents', {
        page: this.state.page,
        pageSize: this.state.pageSize,
        search: this.state.search,
        status: this.state.status
      });

      if (!res.success) {
        Utils.showToast(res.message || 'Không thể tải danh sách học viên.', 'error');
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:30px;color:#dc2626;">${Utils.escapeHTML(res.message || 'Lỗi tải dữ liệu.')}</td></tr>`;
        return;
      }

      const { items, pagination } = res.data;
      this.state.page = pagination.page;
      this.state.total = pagination.total;
      this.state.totalPages = pagination.totalPages;

      if (!items.length) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:36px;color:#64748b;">Chưa có học viên nào phù hợp.</td></tr>`;
      } else {
        tbody.innerHTML = items.map(st => {
          const safeId = Utils.escapeHTML(st.MaHocVien);
          const safeName = Utils.escapeHTML(st.TenHocVien);
          const safeNick = Utils.escapeHTML(st.BietDanh || '—');
          const rawBalance = String(st.SoDuVi !== undefined && st.SoDuVi !== null ? st.SoDuVi : '0');
          const safeWallet = Utils.escapeHTML(this.formatMoney(rawBalance));
          const statusCls = this.getStatusClass(st.TrangThaiHocVien);
          const initial = (st.TenHocVien || 'HV').trim().charAt(0).toUpperCase();
          const avatarHtml = st.HinhAnhDaiDien
            ? `<img class="student-thumb" src="${Utils.escapeHTML(st.HinhAnhDaiDien)}" alt="${safeName}" loading="lazy">`
            : `<span class="student-thumb">${Utils.escapeHTML(initial)}</span>`;

          return `
            <tr data-id="${safeId}" data-name="${safeName}" data-balance="${Utils.escapeHTML(rawBalance)}">
              <td><span class="code-badge">${safeId}</span></td>
              <td>${avatarHtml}</td>
              <td><strong>${safeName}</strong></td>
              <td>${safeNick}</td>
              <td>
                <div class="wallet-cell-wrap">
                  <span class="wallet-amount">${safeWallet}</span>
                  <div class="wallet-quick-btns">
                    <button type="button" class="btn-wallet-mini add btn-st-wallet-add" title="Cộng số dư ví">+ Cộng</button>
                    <button type="button" class="btn-wallet-mini sub btn-st-wallet-sub" title="Trừ số dư ví">− Trừ</button>
                  </div>
                </div>
              </td>
              <td><span class="status-pill ${statusCls}">${Utils.escapeHTML(st.TrangThaiHocVien)}</span></td>
              <td>
                <div class="row-actions">
                  <button type="button" class="btn btn-outline btn-sm btn-edit-st" data-id="${safeId}">Sửa</button>
                  <button type="button" class="btn btn-danger-soft btn-sm btn-del-st" data-id="${safeId}" data-name="${safeName}">Xoá</button>
                </div>
              </td>
            </tr>
          `;
        }).join('');

        tbody.querySelectorAll('tr[data-id]').forEach(tr => {
          tr.addEventListener('click', (e) => {
            if (e.target.closest('button')) return;
            this.renderDetailPage(tr.dataset.id);
          });

          const openQuickWallet = (loaiGiaoDich) => {
            if (typeof Wallet === 'undefined') return;
            Wallet.openTransactionModal(loaiGiaoDich, {
              maHocVien: tr.dataset.id,
              tenHocVien: tr.dataset.name,
              currentBalance: tr.dataset.balance,
              onSuccess: (data) => {
                if (data && data.wallet) {
                  tr.dataset.balance = String(data.wallet.SoDuVi || '0');
                  const amtEl = tr.querySelector('.wallet-amount');
                  if (amtEl) amtEl.textContent = this.formatMoney(data.wallet.SoDuVi);
                  SyncUI.flashUpdated(tr);
                }
              }
            });
          };

          const addBtn = tr.querySelector('.btn-st-wallet-add');
          if (addBtn) {
            addBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              openQuickWallet('Cộng số dư');
            });
          }

          const subBtn = tr.querySelector('.btn-st-wallet-sub');
          if (subBtn) {
            subBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              openQuickWallet('Trừ số dư');
            });
          }
        });

        tbody.querySelectorAll('.btn-edit-st').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.renderFormPage('edit', btn.dataset.id);
          });
        });

        tbody.querySelectorAll('.btn-del-st').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.confirmDelete(btn.dataset.id, btn.dataset.name);
          });
        });
      }

      this.renderPagination();
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi tải dữ liệu.', 'error');
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:30px;color:#dc2626;">Không thể tải danh sách học viên.</td></tr>`;
    }
  },

  renderPagination() {
    const bar = document.getElementById('students-pagination');
    if (!bar) return;
    const { page, totalPages, total, pageSize } = this.state;
    const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const to = Math.min(total, page * pageSize);

    bar.innerHTML = `
      <div>Hiển thị <strong>${from}–${to}</strong> trên tổng <strong>${total}</strong> học viên</div>
      <div class="pagination-controls">
        <button type="button" class="btn btn-outline btn-sm" id="pg-prev" ${page <= 1 ? 'disabled' : ''}>← Trước</button>
        <span>Trang <strong>${page}</strong> / ${totalPages}</span>
        <button type="button" class="btn btn-outline btn-sm" id="pg-next" ${page >= totalPages ? 'disabled' : ''}>Sau →</button>
      </div>
    `;

    document.getElementById('pg-prev').addEventListener('click', () => {
      if (this.state.page > 1) { this.state.page--; this.fetchList(); }
    });
    document.getElementById('pg-next').addEventListener('click', () => {
      if (this.state.page < this.state.totalPages) { this.state.page++; this.fetchList(); }
    });
  },

  confirmDelete(maHocVien, tenHocVien) {
    this.showConfirmModal({
      title: 'Xác nhận xoá học viên',
      message: `Bạn có chắc muốn xoá học viên <strong>${Utils.escapeHTML(tenHocVien)}</strong> (<span class="code-badge">${Utils.escapeHTML(maHocVien)}</span>)?<br>Thao tác này không thể hoàn tác.`,
      confirmText: 'Xoá học viên',
      variant: 'danger',
      onConfirm: async () => {
        try {
          const res = await SyncUI.run('Đang xoá học viên...', () =>
            API.post('deleteStudent', { maHocVien }, { showProgress: false })
          );
          if (!res) return;

          if (res.success) {
            Utils.showToast(res.message, 'success');
            const tr = document.querySelector(`#students-tbody tr[data-id="${maHocVien}"]`);
            if (tr) {
              SyncUI.animateDelete(tr, () => {
                this.state.total = Math.max(0, this.state.total - 1);
                this.renderPagination();
              });
            } else {
              this.renderListPage();
            }
          } else {
            Utils.showToast(res.message, 'error');
          }
        } catch (err) {
          Utils.showToast(err.message || 'Lỗi kết nối.', 'error');
        }
      }
    });
  }
});