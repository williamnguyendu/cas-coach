/**
 * booking-autosync.js - Chạy ngầm đồng bộ trạng thái Booking mỗi 30 phút
 * - Không hiện loading, không khoá thao tác người dùng
 * - Nếu có thay đổi sẽ cập nhật ngay trên giao diện Lịch huấn luyện không cần F5
 */
const BookingAutoSync = {
  INTERVAL_MS: 30 * 60 * 1000, // 30 phút
  timerId: null,
  lastRunTs: 0,
  isRunning: false,
  visibilityBound: false,

  start() {
    this.stop();

    // Chạy 1 lượt kiểm tra ngầm sau khi đăng nhập 3 giây để đồng bộ ngay trạng thái hiện tại
    setTimeout(() => this.runSilent(), 3000);

    // Lặp lại mỗi 30 phút
    this.timerId = setInterval(() => this.runSilent(), this.INTERVAL_MS);

    // Khi người dùng quay lại tab sau khi máy ngủ / ẩn tab quá 30 phút -> đồng bộ ngay
    if (!this.visibilityBound) {
      this.visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && this.timerId && (Date.now() - this.lastRunTs >= this.INTERVAL_MS)) {
          this.runSilent();
        }
      });
    }
  },

  stop() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  },

  async runSilent() {
    if (this.isRunning || document.hidden) return;
    if (typeof SyncUI !== 'undefined' && SyncUI.isSyncing) return;

    this.isRunning = true;
    this.lastRunTs = Date.now();

    try {
      const res = await API.post('syncBookingStatuses', {}, { showProgress: false });
      if (!res || !res.success || !res.data || !res.data.changes || !res.data.changes.length) {
        return;
      }

      const changes = res.data.changes;
      this.applyChangesToUI(changes);
    } catch (_) {
      // Chạy ngầm nên không hiện lỗi làm phiền người dùng
    } finally {
      this.isRunning = false;
    }
  },

  applyChangesToUI(changes) {
    if (typeof Bookings === 'undefined' || !Array.isArray(Bookings.items)) return;

    const changedIds = [];
    changes.forEach(ch => {
      const found = Bookings.items.find(it => it.MaBooking === ch.MaBooking);
      if (found && found.TrangThai !== ch.newStatus) {
        found.TrangThai = ch.newStatus;
        changedIds.push(ch.MaBooking);
      }
    });

    if (!changedIds.length) return;

    // Nếu người dùng đang mở trang Lịch huấn luyện -> vẽ lại tại chỗ & toả sáng vàng các item vừa đổi
    const isOnSchedulePage = (window.location.hash || '').replace(/^#/, '') === 'training-schedule'
      && Boolean(document.getElementById('bk-calendar-host'));

    if (isOnSchedulePage) {
      Bookings.renderCalendar();
      changedIds.forEach(id => {
        const el = document.querySelector(`.bk-item[data-booking-id="${id}"]`);
        if (el && typeof SyncUI !== 'undefined') {
          SyncUI.flashUpdated(el);
        }
      });
      Utils.showToast(`Đã tự động cập nhật trạng thái ${changedIds.length} lịch huấn luyện.`, 'info');
    }
  }
};