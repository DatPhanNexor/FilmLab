import 'package:intl/intl.dart';

class AppStrings {
  const AppStrings(this.lang);
  final String lang;
  bool get isVi => lang == 'vi';

  String get appTitle => 'FilmLab';
  String get navLabs => isVi ? 'Film Lab' : 'Labs';
  String get navOrders => isVi ? 'Đơn hàng' : 'Orders';
  String get navExplore => isVi ? 'Khám phá' : 'Explore';
  String get navAi => isVi ? 'Trợ lý' : 'Assistant';
  String get navAccount => isVi ? 'Tài khoản' : 'Account';

  String get discoverHeadline => isVi
      ? 'Tìm Film Lab uy tín cho từng cuộn phim'
      : 'Find a trusted Film Lab for every roll';
  String get discoverSubtitle => isVi
      ? 'Lọc theo TP.HCM, Hà Nội, khổ phim 35mm/120 và thời gian trả ảnh.'
      : 'Filter across HCMC, Hanoi, 35mm/120 formats, and turnaround time.';
  String get allCities => isVi ? 'Tất cả' : 'All';
  String get cityHcmc => isVi ? 'TP.HCM' : 'HCMC';
  String get cityHanoi => isVi ? 'Hà Nội' : 'Hanoi';
  String get straightLineDisclaimer => isVi
      ? 'Khoảng cách hiển thị là đường chim bay (km).'
      : 'Displayed distances are straight-line estimates (km).';
  String get refresh => isVi ? 'Làm mới' : 'Refresh';
  String get labsEmpty => isVi
      ? 'Hiện chưa có phòng lab nào để hiển thị.'
      : 'No film labs available right now.';
  String get serviceUnavailable => isVi
      ? 'Không thể kết nối tới dịch vụ FilmLab. Vui lòng kiểm tra kết nối mạng và thử lại.'
      : 'Unable to connect to FilmLab services. Check your network and try again.';

  String get signInTitle => isVi ? 'Đăng nhập FilmLab' : 'Sign in to FilmLab';
  String get signInAction => isVi ? 'Đăng nhập' : 'Sign in';
  String get signInPreviewAction =>
      isVi ? 'Đăng nhập trải nghiệm' : 'Preview Sign-in';
  String get emailLabel => isVi ? 'Địa chỉ email' : 'Email address';
  String get passwordLabel => isVi ? 'Mật khẩu' : 'Password';
  String get signOutAction => isVi ? 'Đăng xuất' : 'Sign out';
  String get authFailed => isVi
      ? 'Không thể đăng nhập lúc này. Vui lòng kiểm tra lại thông tin.'
      : 'Unable to sign in right now. Please check your credentials.';
  String get authCallbackError => isVi
      ? 'Liên kết xác thực không hợp lệ hoặc đã hết hạn.'
      : 'Verification link is invalid or has expired.';

  String get aiPromptHint => isVi
      ? 'Hỏi về nhiệt độ tráng C-41, đẩy sáng Ilford HP5...'
      : 'Ask about C-41 temperature, pushing Ilford HP5...';
  String get sendQuestion => isVi ? 'Gửi câu hỏi' : 'Ask Assistant';
  String get aiFailed => isVi
      ? 'Trợ lý hiện chưa khả dụng. Vui lòng đăng nhập hoặc thử lại sau.'
      : 'Assistant is unavailable right now. Please sign in or try again later.';
  String get knowledgeGraphTitle =>
      isVi ? 'Đồ thị tri thức phim' : 'Film Knowledge Graph';
  String get aiHonestyNote => isVi
      ? 'Trợ lý trả lời theo nguồn đã kiểm duyệt và không tự thực hiện đơn hàng.'
      : 'Assistant answers from approved sources and never executes orders.';

  String get ordersEmpty => isVi
      ? 'Chưa có đơn tráng phim. Đăng nhập để theo dõi tiến độ 8 công đoạn.'
      : 'No processing orders yet. Sign in to follow the 8-stage timeline.';
  String get archiveHeading =>
      isVi ? 'Kho lưu trữ ảnh phim riêng tư' : 'Private Digital Film Archive';
  String get archiveEmpty => isVi
      ? 'Chưa có ảnh scan riêng tư trong tài khoản.'
      : 'No private film scans in your archive yet.';
  String get notificationsHeading => isVi ? 'Thông báo' : 'Notifications';
  String get notificationsEmpty =>
      isVi ? 'Chưa có thông báo mới.' : 'No new notifications.';

  String get marketplaceHeading => isVi ? 'Chợ thiết bị phim' : 'Gear & Film';
  String get sandboxNotice => isVi
      ? 'Chế độ mô phỏng (Sandbox): không thu tiền thật.'
      : 'Sandbox Mode: no real payment charges.';
  String get communityHeading =>
      isVi ? 'Cộng đồng & Hướng dẫn' : 'Community & Guides';
  String get exploreEmpty => isVi
      ? 'Chưa có nội dung cộng đồng hoặc vật tư nào.'
      : 'No community or marketplace items yet.';

  String get hoursShort => isVi ? 'giờ' : 'h';
  String get themeLight => isVi ? 'Sáng' : 'Light';
  String get themeDark => isVi ? 'Tối' : 'Dark';
  String get themeSystem => isVi ? 'Hệ thống' : 'System';
  String get switchLanguageHint =>
      isVi ? 'Chuyển sang tiếng Anh' : 'Switch to Vietnamese';
  String get fallbackLabTitle => isVi ? 'Phòng Lab Phim' : 'Film Lab';
  String get brandNotice =>
      isVi ? 'FilmLab. Bảo lưu mọi quyền.' : 'FilmLab. All rights reserved.';
  String get compareAction => isVi ? 'So sánh' : 'Compare';
  String get compareSelected => isVi ? 'Đã chọn so sánh' : 'Selected';
  String get compareNow => isVi ? 'So sánh 2 Lab' : 'Compare 2 Labs';
  String get bookAtLab => isVi ? 'Đặt tráng nhanh' : 'Quick Book';
  String get bookSuccess =>
      isVi ? 'Đã tạo đơn tráng phim thành công.' : 'Order booked successfully.';
  String get bookSignInHint => isVi
      ? 'Đăng nhập ở tab Tài khoản để đặt tráng phim.'
      : 'Sign in on the Account tab to book processing.';
  String get cancelOrderAction => isVi ? 'Hủy đơn' : 'Cancel Order';
  String get orderCancelled => isVi ? 'Đã hủy đơn hàng.' : 'Order cancelled.';
  String get workflowStagesTitle =>
      isVi ? 'Tiến độ xử lý cuộn phim' : 'Film Processing Stages';
  String get paymentsHeading =>
      isVi ? 'Thanh toán (Sandbox)' : 'Payments (Sandbox)';
  String get paymentsEmpty =>
      isVi ? 'Chưa có giao dịch thanh toán nào.' : 'No payment records yet.';
  String get deliveryHeading =>
      isVi ? 'Giao nhận cuộn phim' : 'Pickup & Delivery';
  String get deliveryEmpty =>
      isVi ? 'Chưa có vận đơn giao nhận nào.' : 'No shipments yet.';
  String get recommendLabsTitle =>
      isVi ? 'Gợi ý Lab phù hợp cuộn phim' : 'Match a Compatible Film Lab';
  String get recommendAction => isVi ? 'Gợi ý ngay' : 'Match Labs';
  String get heroBannerCaption =>
      isVi ? 'Mỗi cuộn phim, một câu chuyện.' : 'Every roll tells a story.';

  String orderStatus(Object? raw) {
    final code = raw?.toString() ?? '';
    const viMap = {
      'PENDING': 'Chờ xác nhận',
      'CONFIRMED': 'Đã xác nhận',
      'REJECTED': 'Đã từ chối',
      'CANCELLED': 'Đã hủy',
      'COMPLETED': 'Hoàn tất',
    };
    const enMap = {
      'PENDING': 'Pending',
      'CONFIRMED': 'Confirmed',
      'REJECTED': 'Rejected',
      'CANCELLED': 'Cancelled',
      'COMPLETED': 'Completed',
    };
    return (isVi ? viMap[code] : enMap[code]) ?? code;
  }

  String categoryLabel(Object? raw) {
    final code = raw?.toString() ?? '';
    const viMap = {
      'TUTORIAL': 'Hướng dẫn',
      'REVIEW': 'Đánh giá',
      'QA': 'Hỏi đáp',
      'WORKSHOP': 'Workshop',
      'PHOTOWALK': 'Photowalk',
      'FILM_ROLL': 'Cuộn phim',
      'FILM_STOCK': 'Cuộn phim',
      'DARKROOM': 'Phòng tối',
      'ACCESSORY': 'Phụ kiện',
      'CAMERA': 'Máy ảnh',
      'LENS': 'Ống kính',
    };
    const enMap = {
      'TUTORIAL': 'Tutorial',
      'REVIEW': 'Review',
      'QA': 'Q&A',
      'WORKSHOP': 'Workshop',
      'PHOTOWALK': 'Photowalk',
      'FILM_ROLL': 'Film Roll',
      'FILM_STOCK': 'Film Stock',
      'DARKROOM': 'Darkroom',
      'ACCESSORY': 'Accessory',
      'CAMERA': 'Camera',
      'LENS': 'Lens',
    };
    return (isVi ? viMap[code] : enMap[code]) ?? code;
  }

  String formatVnd(Object? raw) {
    final amount = raw is num ? raw.toInt() : int.tryParse('$raw') ?? 0;
    return NumberFormat.currency(
      locale: isVi ? 'vi_VN' : 'en_US',
      symbol: '₫',
      decimalDigits: 0,
    ).format(amount);
  }
}
