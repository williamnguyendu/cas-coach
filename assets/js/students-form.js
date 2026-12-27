/**
 * students-form.js - Biểu mẫu Thêm mới / Chỉnh sửa học viên & Crop ảnh đại diện
 */
Object.assign(Students, {
  async renderFormPage(mode, maHocVien = '') {
    if (this.datePicker) { this.datePicker.destroy(); this.datePicker = null; }
    const isEdit = mode === 'edit';
    Layout.setHash(isEdit ? 'students/edit/' + encodeURIComponent(maHocVien) : 'students/create');

    const container = document.getElementById('main-content');
    document.getElementById('page-title').textContent = isEdit ? 'Chỉnh sửa học viên' : 'Thêm mới học viên';
    container.innerHTML = `<div class="panel-card">${this.renderInlineLoaderHtml('Đang chuẩn bị biểu mẫu...')}</div>`;

    this.pendingAvatarBase64 = null;
    this.removeAvatarFlag = false;

    const [addrData, detailRes] = await Promise.all([
      this.loadAddressData(),
      isEdit ? API.post('getStudentDetail', { maHocVien }) : Promise.resolve(null)
    ]);

    if (isEdit && (!detailRes || !detailRes.success)) {
      Utils.showToast((detailRes && detailRes.message) || 'Không tải được dữ liệu học viên.', 'error');
      this.renderListPage();
      return;
    }

    const st = isEdit ? detailRes.data.student : {
      GioiTinh: 'Nam',
      TrangThaiHocVien: 'Đang hoạt động'
    };
    const defaultPass = isEdit ? '' : this.generateStrongPassword();
    const isActive = st.TrangThaiHocVien !== 'Ngừng hoạt động';

    const avatarPreviewHtml = st.HinhAnhDaiDien
      ? `<img src="${Utils.escapeHTML(st.HinhAnhDaiDien)}" alt="Avatar">`
      : `<span>HV</span>`;

    container.innerHTML = `
      <div class="form-page-header">
        <button type="button" id="btn-form-back" class="btn btn-outline">← Quay lại</button>
        <h2 style="font-size:19px;">
          ${isEdit ? 'Cập nhật: ' + Utils.escapeHTML(st.MaHocVien) : 'Tạo hồ sơ học viên mới'}
        </h2>
      </div>

      <form id="student-form">
        <div class="form-section">
          <h3 class="form-section-title">Ảnh đại diện &amp; Trạng thái</h3>
          <div class="form-grid-2" style="align-items:center;">
            <div class="avatar-upload-box">
              <div class="avatar-preview-lg" id="st-avatar-preview">${avatarPreviewHtml}</div>
              <div class="avatar-controls">
                <input type="file" id="st-avatar-input" accept="image/*" class="hidden">
                <div class="avatar-btn-group">
                  <button type="button" class="btn btn-secondary btn-sm" id="btn-choose-avatar">Chọn &amp; Cắt ảnh</button>
                  <button type="button" class="btn btn-danger-soft btn-sm" id="btn-remove-avatar">Xoá ảnh</button>
                </div>
              </div>
            </div>

            <div class="form-group">
              <label>Trạng thái học viên</label>
              <div class="switch-row">
                <label class="switch">
                  <input type="checkbox" id="st-status-toggle" ${isActive ? 'checked' : ''}>
                  <span class="slider"></span>
                </label>
                <strong id="st-status-label">${isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'}</strong>
              </div>
            </div>
          </div>
        </div>

        <div class="form-section">
          <h3 class="form-section-title">Thông tin cơ bản</h3>
          <div class="form-grid-3">
            <div class="form-group">
              <label for="st-ten">Tên học viên <span class="req">*</span></label>
              <input type="text" id="st-ten" value="${Utils.escapeHTML(st.TenHocVien || '')}" required>
            </div>
            <div class="form-group">
              <label for="st-bietdanh">Biệt danh</label>
              <input type="text" id="st-bietdanh" value="${Utils.escapeHTML(st.BietDanh || '')}">
            </div>
            <div class="form-group">
              <label for="st-sdt">Số điện thoại <span class="req">*</span></label>
              <input type="text" id="st-sdt" inputmode="tel" placeholder="VD: 0901234567" value="${Utils.escapeHTML(st.SoDienThoai || '')}" required>
            </div>
            <div class="form-group">
              <label for="st-ngaysinh">Ngày sinh</label>
              <div class="date-input-wrap">
                <input type="text" id="st-ngaysinh" placeholder="Chọn hoặc nhập ngày sinh" value="${Utils.escapeHTML(st.NgaySinh || '')}">
                <svg class="date-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              </div>
            </div>
            <div class="form-group">
              <label for="st-gioitinh">Giới tính</label>
              <select id="st-gioitinh">
                <option value="Nam" ${st.GioiTinh !== 'Nữ' ? 'selected' : ''}>Nam</option>
                <option value="Nữ" ${st.GioiTinh === 'Nữ' ? 'selected' : ''}>Nữ</option>
              </select>
            </div>
            <div class="form-group">
              <label for="st-nghenghiep">Nghề nghiệp</label>
              <input type="text" id="st-nghenghiep" value="${Utils.escapeHTML(st.NgheNghiep || '')}">
            </div>
            <div class="form-group">
              <label for="st-email">Email</label>
              <input type="email" id="st-email" placeholder="hocvien@domain.com" value="${Utils.escapeHTML(st.Email || '')}">
            </div>
          </div>
        </div>

        <div class="form-section">
          <h3 class="form-section-title">Thông tin địa chỉ</h3>
          <div class="form-grid-3">
            <div class="form-group">
              <label>Tỉnh / Thành phố (Sau sáp nhập)</label>
              <div id="combo-tinh-moi"></div>
            </div>
            <div class="form-group">
              <label>Phường / Xã (Sau sáp nhập)</label>
              <div id="combo-xa-moi"></div>
            </div>
            <div class="form-group">
              <label for="st-diachi-cuthe">Số nhà, đường, khu dân cư</label>
              <input type="text" id="st-diachi-cuthe" placeholder="Nhập địa chỉ cụ thể" value="${Utils.escapeHTML(st.DiaChiCuThe || '')}">
            </div>
            <div class="form-group">
              <label>Tỉnh / TP (Theo địa giới cũ)</label>
              <div id="combo-tinh-cu"></div>
            </div>
            <div class="form-group">
              <label>Quận / Huyện (Theo địa giới cũ)</label>
              <div id="combo-quan-cu"></div>
            </div>
          </div>
        </div>

        <div class="form-section-account">
          <h3 class="form-section-title">
            <span class="account-title-badge">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </span>
            <span>Tài khoản đăng nhập dành cho học viên</span>
            <span class="account-tag">Bảo mật</span>
          </h3>
          <div class="form-grid-2">
            <div class="form-group">
              <label for="st-username">Tên đăng nhập <span class="req">*</span></label>
              <input type="text" id="st-username" placeholder="VD: nguyenvana" value="${Utils.escapeHTML(st.TenDangNhap || '')}" required>
            </div>
            <div class="form-group">
              <label for="st-password">${isEdit ? 'Mật khẩu mới (để trống nếu không đổi)' : 'Mật khẩu (tự sinh theo quy tắc, có thể sửa)'}</label>
              <div class="input-with-btn">
                <input type="text" id="st-password" value="${Utils.escapeHTML(defaultPass)}" placeholder="Tối thiểu 8 ký tự, gồm chữ và số">
                <button type="button" class="btn btn-outline btn-sm" id="btn-gen-pass">Sinh mã</button>
              </div>
            </div>
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:10px;">
          <button type="button" id="btn-form-cancel" class="btn btn-outline">Huỷ bỏ</button>
          <button type="submit" id="btn-form-save" class="btn btn-primary">
            ${isEdit ? 'Lưu thay đổi' : 'Tạo học viên'}
          </button>
        </div>
      </form>
    `;

    if (typeof flatpickr !== 'undefined') {
      this.datePicker = flatpickr('#st-ngaysinh', {
        locale: 'vn',
        dateFormat: 'd/m/Y',
        allowInput: true,
        disableMobile: true,
        maxDate: 'today'
      });
    }

    const comboXaMoi = this.initSearchableCombo(
      'combo-xa-moi',
      addrData.xaMoiMap[st.DiaChiTinhThanh] || [],
      st.DiaChiXaPhuong || '',
      'Gõ để tìm Phường / Xã...'
    );
    const comboTinhMoi = this.initSearchableCombo(
      'combo-tinh-moi',
      addrData.tinhMoi,
      st.DiaChiTinhThanh || '',
      'Gõ để tìm Tỉnh / Thành phố...',
      (selectedTinh) => {
        comboXaMoi.setOptions(addrData.xaMoiMap[selectedTinh] || [], '');
      }
    );

    const comboQuanCu = this.initSearchableCombo(
      'combo-quan-cu',
      addrData.quanCuMap[st.DiaChiTinhTPCu] || [],
      st.DiaChiQuanHuyenCu || '',
      'Gõ để tìm Quận / Huyện cũ...'
    );
    const comboTinhCu = this.initSearchableCombo(
      'combo-tinh-cu',
      addrData.tinhCu,
      st.DiaChiTinhTPCu || '',
      'Gõ để tìm Tỉnh / TP cũ...',
      (selectedTinhCu) => {
        comboQuanCu.setOptions(addrData.quanCuMap[selectedTinhCu] || [], '');
      }
    );

    const goBack = () => isEdit ? this.renderDetailPage(maHocVien) : this.renderListPage();
    document.getElementById('btn-form-back').addEventListener('click', goBack);
    document.getElementById('btn-form-cancel').addEventListener('click', goBack);

    const toggle = document.getElementById('st-status-toggle');
    toggle.addEventListener('change', () => {
      document.getElementById('st-status-label').textContent = toggle.checked ? 'Đang hoạt động' : 'Ngừng hoạt động';
    });

    document.getElementById('btn-gen-pass').addEventListener('click', () => {
      document.getElementById('st-password').value = this.generateStrongPassword();
    });

    this.bindAvatarCropEvents();

    document.getElementById('student-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await this.submitStudentForm(isEdit, maHocVien, {
        tinhMoi: comboTinhMoi.getValue(),
        xaMoi: comboXaMoi.getValue(),
        tinhCu: comboTinhCu.getValue(),
        quanCu: comboQuanCu.getValue()
      });
    });
  },

  bindAvatarCropEvents() {
    const fileInput = document.getElementById('st-avatar-input');
    const preview = document.getElementById('st-avatar-preview');
    const cropModal = document.getElementById('crop-modal');
    const cropImg = document.getElementById('crop-image-target');

    document.getElementById('btn-choose-avatar').addEventListener('click', () => fileInput.click());

    document.getElementById('btn-remove-avatar').addEventListener('click', () => {
      this.pendingAvatarBase64 = null;
      this.removeAvatarFlag = true;
      fileInput.value = '';
      preview.innerHTML = '<span>HV</span>';
      Utils.showToast('Ảnh sẽ được xoá khi bạn bấm Lưu.', 'info');
    });

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (ev) => {
        cropImg.src = ev.target.result;
        cropModal.classList.remove('hidden');
        if (this.cropper) this.cropper.destroy();
        this.cropper = new Cropper(cropImg, {
          aspectRatio: 1,
          viewMode: 1,
          autoCropArea: 0.9
        });
      };
      reader.readAsDataURL(file);
    });

    const closeCrop = () => {
      cropModal.classList.add('hidden');
      if (this.cropper) { this.cropper.destroy(); this.cropper = null; }
      fileInput.value = '';
    };

    document.getElementById('btn-close-crop').onclick = closeCrop;
    document.getElementById('btn-cancel-crop').onclick = closeCrop;
    document.getElementById('btn-apply-crop').onclick = () => {
      if (!this.cropper) return;
      const canvas = this.cropper.getCroppedCanvas({ width: 400, height: 400 });
      this.pendingAvatarBase64 = canvas.toDataURL('image/jpeg', 0.85);
      this.removeAvatarFlag = false;
      preview.innerHTML = `<img src="${this.pendingAvatarBase64}" alt="Avatar đã cắt">`;
      closeCrop();
    };
  },

  async submitStudentForm(isEdit, maHocVien, addrValues) {
    const email = document.getElementById('st-email').value.trim();
    const username = document.getElementById('st-username').value.trim();
    const pass = document.getElementById('st-password').value;

    if (!username) {
      Utils.showToast('Tên đăng nhập là thông tin bắt buộc.', 'error');
      return;
    }
    if (email && !Utils.isValidEmail(email)) {
      Utils.showToast('Email không đúng định dạng.', 'error');
      return;
    }
    if (pass && !Utils.isValidPassword(pass)) {
      Utils.showToast('Mật khẩu phải tối thiểu 8 ký tự, gồm cả chữ và số.', 'error');
      return;
    }

    const student = {
      MaHocVien: maHocVien,
      TenHocVien: document.getElementById('st-ten').value.trim(),
      BietDanh: document.getElementById('st-bietdanh').value.trim(),
      NgaySinh: document.getElementById('st-ngaysinh').value.trim(),
      NgheNghiep: document.getElementById('st-nghenghiep').value.trim(),
      GioiTinh: document.getElementById('st-gioitinh').value,
      SoDienThoai: document.getElementById('st-sdt').value.trim(),
      DiaChiTinhThanh: addrValues.tinhMoi,
      DiaChiXaPhuong: addrValues.xaMoi,
      DiaChiCuThe: document.getElementById('st-diachi-cuthe').value.trim(),
      DiaChiTinhTPCu: addrValues.tinhCu,
      DiaChiQuanHuyenCu: addrValues.quanCu,
      Email: email,
      TenDangNhap: username,
      MatKhau: pass,
      TrangThaiHocVien: document.getElementById('st-status-toggle').checked ? 'Đang hoạt động' : 'Ngừng hoạt động'
    };

    const btn = document.getElementById('btn-form-save');
    btn.disabled = true;
    btn.textContent = 'Đang lưu...';

    try {
      const action = isEdit ? 'updateStudent' : 'createStudent';
      const res = await SyncUI.run(isEdit ? 'Đang cập nhật học viên...' : 'Đang tạo học viên...', () =>
        API.post(action, {
          student,
          avatarBase64: this.pendingAvatarBase64,
          removeAvatar: this.removeAvatarFlag
        }, { showProgress: false })
      );
      if (!res) return;

      if (res.success) {
        Utils.showToast(res.message, 'success');
        const targetId = isEdit ? maHocVien : res.data.MaHocVien;
        this.renderDetailPage(targetId, isEdit ? 'updated' : 'added');
      } else {
        Utils.showToast(res.message || 'Lưu thất bại.', 'error');
      }
    } catch (err) {
      Utils.showToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = isEdit ? 'Lưu thay đổi' : 'Tạo học viên';
    }
  }
});