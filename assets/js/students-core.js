/**
 * students-core.js - Khởi tạo đối tượng Students, State & các tiện ích dùng chung
 * (Format tiền, Inline Loader, Confirm Modal, Lazy-load danh mục địa chỉ, Searchable Combo)
 */
const Students = {
  state: {
    page: 1,
    pageSize: 30,
    search: '',
    status: '',
    total: 0,
    totalPages: 1
  },
  addressCache: null,
  searchTimer: null,
  cropper: null,
  datePicker: null,
  pendingAvatarBase64: null,
  removeAvatarFlag: false,

  normalizeVN(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim();
  },

  formatMoney(val) {
    const num = Number(String(val || '0').replace(/[^\d.-]/g, '')) || 0;
    return num.toLocaleString('vi-VN') + ' ₫';
  },

  getStatusClass(status) {
    if (status === 'Đang hoạt động') return 'active';
    if (status === 'Tạm khoá') return 'locked';
    return 'inactive';
  },

  generateStrongPassword() {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    const digits = '23456789';
    let pass = '';
    for (let i = 0; i < 6; i++) pass += letters[Math.floor(Math.random() * letters.length)];
    for (let i = 0; i < 4; i++) pass += digits[Math.floor(Math.random() * digits.length)];
    return pass.split('').sort(() => Math.random() - 0.5).join('');
  },

  renderInlineLoaderHtml(message = 'Đang tải dữ liệu...', showSkeleton = true) {
    const skeletonHtml = showSkeleton
      ? `
        <div class="skeleton-list">
          <div class="skeleton-bar" style="width:100%;"></div>
          <div class="skeleton-bar" style="width:92%;"></div>
          <div class="skeleton-bar" style="width:96%;"></div>
          <div class="skeleton-bar" style="width:85%;"></div>
        </div>
      `
      : '';
    return `
      <div class="inline-loader-box">
        <div class="inline-loader-label">${Utils.escapeHTML(message)}</div>
        <div class="inline-progress-track">
          <div class="inline-progress-fill"></div>
        </div>
        ${skeletonHtml}
      </div>
    `;
  },

  showConfirmModal({ title, message, confirmText = 'Xác nhận', variant = 'danger', onConfirm }) {
    let modal = document.getElementById('cas-confirm-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cas-confirm-modal';
      modal.className = 'modal-overlay hidden';
      modal.innerHTML = `
        <div class="modal-card">
          <div class="confirm-modal-body">
            <div class="confirm-icon-circle" id="cas-confirm-icon"></div>
            <h3 class="confirm-title" id="cas-confirm-title"></h3>
            <p class="confirm-desc" id="cas-confirm-desc"></p>
            <div class="confirm-actions">
              <button type="button" class="btn btn-outline" id="cas-confirm-cancel">Huỷ bỏ</button>
              <button type="button" class="btn" id="cas-confirm-ok"></button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    const iconEl = document.getElementById('cas-confirm-icon');
    const okBtn = document.getElementById('cas-confirm-ok');
    const cancelBtn = document.getElementById('cas-confirm-cancel');

    if (variant === 'info') {
      iconEl.className = 'confirm-icon-circle info';
      iconEl.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`;
      okBtn.className = 'btn btn-primary';
    } else {
      iconEl.className = 'confirm-icon-circle';
      iconEl.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`;
      okBtn.className = 'btn btn-danger-solid';
    }

    document.getElementById('cas-confirm-title').textContent = title;
    document.getElementById('cas-confirm-desc').innerHTML = message;
    okBtn.textContent = confirmText;
    okBtn.disabled = false;

    const closeModal = () => modal.classList.add('hidden');
    cancelBtn.onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    okBtn.onclick = async () => {
      okBtn.disabled = true;
      okBtn.textContent = 'Đang xử lý...';
      try {
        await onConfirm();
      } finally {
        closeModal();
      }
    };

    modal.classList.remove('hidden');
  },

  async loadAddressData() {
    if (this.addressCache) return this.addressCache;

    const fetchLines = async (path) => {
      try {
        const res = await fetch(path);
        if (!res.ok) return [];
        const text = await res.text();
        return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      } catch (_) {
        return [];
      }
    };

    const [tinhMoi, xaMoiRaw, tinhCu, quanCuRaw] = await Promise.all([
      fetchLines('assets/data/DS_TinhThanh.txt'),
      fetchLines('assets/data/DS_XaPhuong.txt'),
      fetchLines('assets/data/DS_TinhThanhCu.txt'),
      fetchLines('assets/data/DS_QuanHuyenCu.text')
    ]);

    const parsePaired = (lines) => {
      const map = {};
      lines.forEach(line => {
        const parts = line.split('|');
        if (parts.length >= 2) {
          const parent = parts[0].trim();
          const child = parts[1].trim();
          if (!map[parent]) map[parent] = [];
          map[parent].push(child);
        }
      });
      return map;
    };

    this.addressCache = {
      tinhMoi,
      xaMoiMap: parsePaired(xaMoiRaw),
      tinhCu,
      quanCuMap: parsePaired(quanCuRaw)
    };
    return this.addressCache;
  },

  initSearchableCombo(containerId, items, initialValue, placeholder, onChange) {
    const host = document.getElementById(containerId);
    if (!host) return null;

    let currentItems = Array.isArray(items) ? items.slice() : [];
    let selectedValue = initialValue || '';

    host.innerHTML = `
      <div class="combo-box">
        <div class="combo-input-wrap">
          <input type="text" class="combo-input" autocomplete="off"
            placeholder="${Utils.escapeHTML(placeholder)}"
            value="${Utils.escapeHTML(selectedValue)}">
          <svg class="combo-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="6 9 12 15 18 9"/></svg>
        </div>
        <div class="combo-dropdown hidden"></div>
      </div>
    `;

    const box = host.querySelector('.combo-box');
    const input = host.querySelector('.combo-input');
    const dropdown = host.querySelector('.combo-dropdown');

    const renderOptions = (keyword = '') => {
      const q = this.normalizeVN(keyword);
      const filtered = q
        ? currentItems.filter(it => this.normalizeVN(it).includes(q))
        : currentItems;

      if (!filtered.length) {
        dropdown.innerHTML = `<div class="combo-empty">Không tìm thấy địa chỉ phù hợp</div>`;
        return;
      }

      dropdown.innerHTML = filtered.slice(0, 80).map(it => {
        const isSel = it === selectedValue ? 'selected' : '';
        return `<div class="combo-option ${isSel}" data-val="${Utils.escapeHTML(it)}">${Utils.escapeHTML(it)}</div>`;
      }).join('');

      dropdown.querySelectorAll('.combo-option').forEach(opt => {
        opt.addEventListener('mousedown', (e) => {
          e.preventDefault();
          selectedValue = opt.dataset.val;
          input.value = selectedValue;
          closeDropdown();
          if (typeof onChange === 'function') onChange(selectedValue);
        });
      });
    };

    const openDropdown = () => {
      box.classList.add('open');
      dropdown.classList.remove('hidden');
      renderOptions(input.value === selectedValue ? '' : input.value);
    };

    const closeDropdown = () => {
      box.classList.remove('open');
      dropdown.classList.add('hidden');
    };

    input.addEventListener('focus', openDropdown);
    input.addEventListener('click', openDropdown);
    input.addEventListener('input', () => {
      selectedValue = input.value.trim();
      box.classList.add('open');
      dropdown.classList.remove('hidden');
      renderOptions(input.value);
      if (!selectedValue && typeof onChange === 'function') onChange('');
    });
    input.addEventListener('blur', () => {
      setTimeout(closeDropdown, 140);
    });

    return {
      getValue: () => input.value.trim(),
      setOptions: (newItems, newValue = '') => {
        currentItems = Array.isArray(newItems) ? newItems.slice() : [];
        selectedValue = newValue || '';
        input.value = selectedValue;
      }
    };
  }
};