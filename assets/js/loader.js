/**
 * loader.js - Thanh trượt tiến độ Loading & Bộ điều khiển Đồng bộ tại chỗ (SyncUI)
 */
const ProgressLoader = {
  timer: null,
  current: 0,
  activeCount: 0,

  start() {
    this.activeCount++;
    const wrap = document.getElementById('top-progress-wrap');
    const bar = document.getElementById('top-progress-bar');
    if (!wrap || !bar) return;

    if (this.activeCount === 1) {
      this.current = 12;
      wrap.classList.add('active');
      bar.style.width = this.current + '%';

      clearInterval(this.timer);
      this.timer = setInterval(() => {
        if (this.current < 88) {
          this.current += Math.max(1.5, (90 - this.current) * 0.12);
          bar.style.width = this.current.toFixed(1) + '%';
        }
      }, 180);
    }
  },

  done() {
    this.activeCount = Math.max(0, this.activeCount - 1);
    if (this.activeCount > 0) return;

    const wrap = document.getElementById('top-progress-wrap');
    const bar = document.getElementById('top-progress-bar');
    clearInterval(this.timer);

    if (bar && wrap) {
      bar.style.width = '100%';
      setTimeout(() => {
        wrap.classList.remove('active');
        setTimeout(() => { bar.style.width = '0%'; }, 200);
      }, 220);
    }
  },

  setInitProgress(percent, text) {
    const fill = document.getElementById('init-progress-fill');
    const label = document.getElementById('app-loader-text');
    if (fill) fill.style.width = percent + '%';
    if (label && text) label.textContent = text;
  }
};

/**
 * SyncUI - Quản lý trạng thái Đồng bộ ở Top bar, chặn thao tác trùng & 3 hiệu ứng Thêm/Sửa/Xoá
 */
const SyncUI = {
  isSyncing: false,
  hideTimer: null,

  /**
   * Bọc mọi thao tác Thêm / Sửa / Xoá để hiện trạng thái đồng bộ & chặn thao tác liên tiếp
   */
  async run(label, asyncFn) {
    if (this.isSyncing) {
      Utils.showToast('Hệ thống đang đồng bộ dữ liệu, vui lòng chờ giây lát...', 'info');
      return null;
    }

    this.begin(label);
    try {
      const result = await asyncFn();
      this.end(true);
      return result;
    } catch (err) {
      this.end(false);
      throw err;
    }
  },

  begin(label = 'Đang đồng bộ dữ liệu...') {
    this.isSyncing = true;
    clearTimeout(this.hideTimer);
    document.body.classList.add('sync-busy');

    const pill = document.getElementById('sync-status-pill');
    const textEl = document.getElementById('sync-status-text');
    if (pill && textEl) {
      pill.classList.remove('hidden', 'synced', 'error');
      textEl.textContent = label;
    }
  },

  end(isSuccess = true) {
    this.isSyncing = false;
    document.body.classList.remove('sync-busy');

    const pill = document.getElementById('sync-status-pill');
    const textEl = document.getElementById('sync-status-text');
    if (!pill || !textEl) return;

    pill.classList.remove('synced', 'error');
    if (isSuccess) {
      pill.classList.add('synced');
      textEl.textContent = '✓ Đã đồng bộ';
    } else {
      pill.classList.add('error');
      textEl.textContent = 'Lỗi đồng bộ';
    }

    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => {
      pill.classList.add('hidden');
    }, 2200);
  },

  /* Hiệu ứng toả sáng xanh lá cho phần tử vừa Thêm */
  flashAdded(el) {
    if (!el) return;
    el.classList.remove('fx-added', 'fx-updated');
    void el.offsetWidth; // Force reflow để chạy lại animation
    el.classList.add('fx-added');
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    setTimeout(() => el.classList.remove('fx-added'), 1900);
  },

  /* Hiệu ứng toả sáng vàng cho phần tử vừa Sửa */
  flashUpdated(el) {
    if (!el) return;
    el.classList.remove('fx-added', 'fx-updated');
    void el.offsetWidth;
    el.classList.add('fx-updated');
    setTimeout(() => el.classList.remove('fx-updated'), 1900);
  },

  /* Hiệu ứng toả sáng đỏ rồi thụt mất khi Xoá */
  animateDelete(el, onDone) {
    if (!el) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    el.classList.add('fx-deleting');
    setTimeout(() => {
      el.remove();
      if (typeof onDone === 'function') onDone();
    }, 480);
  }
};