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
  String get payVnPaySandbox =>
      isVi ? 'Thanh toán VNPay (Sandbox)' : 'Pay with VNPay (Sandbox)';
  String get vnpayReadyTitle =>
      isVi ? 'Liên kết VNPay Sandbox' : 'VNPay Sandbox Checkout';
  String get vnpayFailed => isVi
      ? 'Không tạo được phiên VNPay Sandbox lúc này.'
      : 'Unable to create VNPay Sandbox checkout right now.';
  String get closeLabel => isVi ? 'Đóng' : 'Close';
  String get deliveryHeading =>
      isVi ? 'Giao nhận cuộn phim' : 'Pickup & Delivery';
  String get deliveryEmpty =>
      isVi ? 'Chưa có vận đơn giao nhận nào.' : 'No shipments yet.';
  String get recommendLabsTitle =>
      isVi ? 'Gợi ý Lab phù hợp cuộn phim' : 'Match a Compatible Film Lab';
  String get recommendAction => isVi ? 'Gợi ý ngay' : 'Match Labs';
  String get heroBannerCaption =>
      isVi ? 'Mỗi cuộn phim, một câu chuyện.' : 'Every roll tells a story.';
  String get heroSpecBadge => '35mm · 120 · C-41 · ECN-2';
  String get pipelineHeadline =>
      isVi ? 'Quy trình phòng tối 8 công đoạn' : '8-Stage Darkroom Pipeline';
  String get logisticsReadyBadge =>
      isVi ? 'Giao nhận hai chiều' : 'Pickup & Delivery Ready';
  String get archiveSpotlightTitle =>
      isVi ? 'Kho Ảnh Phim Số Hóa Riêng Tư' : 'Private Digital Film Archive';
  String get archiveSpotlightBody => isVi
      ? 'Bảo quản ảnh scan cùng EXIF, tên cuộn phim, máy ảnh và link tải riêng tư có chữ ký thời hạn.'
      : 'Preserves your scans with EXIF, film stock, camera metadata, and time-limited signed URLs.';
  String get archiveExifPill => 'EXIF · SIGNED URL';
  String get communitySpotlightPill => isVi
      ? 'Workshop · Photowalk · Lab Guide'
      : 'Workshops · Photowalks · Field Guides';
  String get cvConsentBadge => isVi
      ? 'CV Scan · Cần Đồng Ý'
      : 'Scan CV · Consent-Gated';
  String get searchLabsHint => isVi
      ? 'Tìm tên Lab, 35mm/120, C-41/B&W...'
      : 'Search lab, 35mm/120, C-41/B&W...';
  String get bookFilmCta => isVi ? 'Đặt tráng phim' : 'Book Roll';
  String compareCountLabel(int n) =>
      isVi ? 'So sánh $n Lab' : 'Compare $n Labs';
  String get compareRatingLabel => isVi ? 'Đánh giá' : 'Rating';
  String get compareTurnaroundLabel => isVi ? 'Thời gian trả' : 'Turnaround';
  String get compareFormatsLabel => isVi ? 'Khổ phim' : 'Formats';
  String get compareProcessesLabel => isVi ? 'Thuốc tráng' : 'Processes';
  String get comparePriceTierLabel => isVi ? 'Mức giá từ' : 'Starts from';
  String get compareDistanceLabel => isVi ? 'Khoảng cách' : 'Distance';
  String get formatLabel => isVi ? 'Khổ phim' : 'Film Format';
  String get processLabel => isVi ? 'Quy trình tráng' : 'Process';
  String get scanResLabel => isVi ? 'Độ phân giải Scan' : 'Scan Resolution';
  String get scanStandard => isVi ? 'Standard JPG' : 'Standard JPG';
  String get scanHighRes => 'High-Res TIFF';
  String get printOptionLabel =>
      isVi ? 'In ảnh Darkroom (10x15cm)' : 'Print Set (10x15cm)';
  String get rollQtyLabel => isVi ? 'Số lượng cuộn' : 'Rolls';
  String get deliveryModeLabel => isVi ? 'Hình thức giao nhận' : 'Collection';
  String get dropOffLabel => isVi ? 'Tự gửi tại Lab' : 'Lab Drop-off';
  String get doorToDoorLabel => isVi
      ? 'Giao nhận 2 chiều (Ahamove/Lalamove Sandbox)'
      : '2-Way Courier (Ahamove/Lalamove Sandbox)';
  String get pickupAddressLabel =>
      isVi ? 'Địa chỉ lấy & trả phim' : 'Pickup & Return Address';
  String get pickupAddressHint => isVi
      ? 'VD: 120 Pasteur, Quận 1, TP.HCM'
      : 'e.g. 120 Pasteur, District 1, HCMC';
  String get estimatedTotalLabel =>
      isVi ? 'Tạm tính (Sandbox)' : 'Estimated Total';
  String get confirmOrderCta =>
      isVi ? 'Xác nhận đặt tráng' : 'Confirm Roll Order';
  String get openArchiveAction =>
      isVi ? 'Mở Kho Ảnh Số' : 'Open Digital Archive';
  String get advanceStageSim =>
      isVi ? 'Mô phỏng công đoạn tiếp' : 'Advance Stage (Sandbox)';
  String get rateLabTitle => isVi ? 'Đánh giá Film Lab' : 'Rate This Film Lab';
  String get reviewHint => isVi
      ? 'Màu tráng, hạt phim, tốc độ giao trả...'
      : 'Color rendition, grain, turnaround...';
  String get submitReviewCta => isVi ? 'Gửi đánh giá' : 'Submit Review';
  String get reviewSubmitted =>
      isVi ? 'Đã ghi nhận đánh giá Lab.' : 'Review submitted.';
  String get downloadSignedAction =>
      isVi ? 'Tải ảnh (Signed URL)' : 'Download (Signed URL)';
  String signedUrlReady(String file) => isVi
      ? 'Đã tạo URL tải riêng tư tạm thời cho $file.'
      : 'Temporary signed URL generated for $file.';
  String get paidSandboxLabel =>
      isVi ? 'Đã thanh toán (Sandbox)' : 'Paid (Sandbox)';
  String get logisticsCardLabel => isVi
      ? 'Vận đơn Ahamove/Lalamove Sandbox'
      : 'Ahamove/Lalamove Sandbox Tracking';
  String get searchGearHint =>
      isVi ? 'Tìm máy ảnh, lens, film...' : 'Search cameras, lenses, film...';
  String get postGearCta => isVi ? '+ Đăng bán' : '+ Sell Gear';
  String get createListingTitle =>
      isVi ? 'Đăng bán thiết bị phim' : 'List Analog Gear';
  String get listingTitleLabel => isVi ? 'Tên thiết bị / phim' : 'Item Title';
  String get listingPriceLabel => isVi ? 'Giá bán (VND)' : 'Price (VND)';
  String get listingDescLabel =>
      isVi ? 'Tình trạng cơ tốc, thấu kính...' : 'Shutter & optics notes...';
  String get publishListingCta => isVi ? 'Đăng lên Chợ' : 'Publish Listing';
  String get listingCreatedMsg =>
      isVi ? 'Đã đăng thiết bị lên Chợ.' : 'Listing added to Marketplace.';
  String get messageSellerAction =>
      isVi ? 'Nhắn người bán' : 'Message Seller';
  String get messageSellerHint => isVi
      ? 'Hỏi về máy đo sáng, vòng nét...'
      : 'Ask about meter or lens condition...';
  String get messageSentMsg =>
      isVi ? 'Đã gửi tin nhắn tới người bán.' : 'Message sent to seller.';
  String get buyGearSandboxCta =>
      isVi ? 'Đặt mua (Sandbox)' : 'Reserve Gear (Sandbox)';
  String get gearReservedMsg => isVi
      ? 'Đã giữ thiết bị ở chế độ Sandbox (không thu tiền thật).'
      : 'Item reserved in Sandbox Mode (no real charge).';
  String get registerEventAction =>
      isVi ? 'Đăng ký tham gia' : 'Register Spot';
  String get registeredEventAction => isVi ? 'Đã đăng ký' : 'Registered';
  String get readGuideAction => isVi ? 'Đọc bài viết' : 'Read Guide';
  String get aiQuickPrompt1 =>
      isVi ? 'Nhiệt độ tráng C-41' : 'C-41 bath temperature';
  String get aiQuickPrompt2 =>
      isVi ? 'Push Ilford HP5 +2' : 'Push Ilford HP5 +2 stops';
  String get aiQuickPrompt3 =>
      isVi ? 'Chọn phim chụp đêm' : 'Best night film stocks';
  String get kgInspectorTitle =>
      isVi ? 'Liên kết Tri thức Phim' : 'Knowledge Graph Relations';
  String get cvDiagnosticTitle => isVi
      ? 'Kiểm tra Chất lượng Ảnh Scan (CV)'
      : 'CV Scan Quality Diagnostic';
  String get cvConsentCheckbox => isVi
      ? 'Tôi đồng ý phân tích ảnh scan (cần đồng ý rõ ràng)'
      : 'I explicitly consent to analyze my sample scan';
  String get cvRunAction =>
      isVi ? 'Chạy phân tích Scan' : 'Run Scan Diagnostic';
  String get fillDemoAccount =>
      isVi ? 'Điền nhanh Photographer Demo' : 'Fill Demo Photographer';
  String get invalidEmailError =>
      isVi ? 'Vui lòng nhập email hợp lệ.' : 'Please enter a valid email.';
  String get activeOrdersStat => isVi ? 'Đơn đang xử lý' : 'Active Orders';
  String get archivedRollsStat => isVi ? 'Cuộn đã lưu' : 'Archived Rolls';
  String get sandboxBannerNote => isVi
      ? 'Mạng Demo Sandbox (Ngoại tuyến) — mọi thao tác vẫn lưu cục bộ.'
      : 'Offline Sandbox Demo — all interactions work locally.';
  String get bookQuickAction => isVi ? 'Đặt ngay' : 'Book Now';
  List<String> get pipelineStages => isVi
      ? const [
          'Nhận phim',
          'Tráng',
          'Rửa',
          'Sấy',
          'Scan',
          'QC',
          'Trả ảnh',
          'Hoàn tất',
        ]
      : const [
          'Received',
          'Dev',
          'Wash',
          'Dry',
          'Scan',
          'QC',
          'Ready',
          'Done',
        ];
  String get exploreLabsCta => isVi ? 'Khám phá Film Lab' : 'Browse Film Labs';
  String get signInForOrdersCta => isVi ? 'Đăng nhập' : 'Sign In';
  String get gearMintBadge => 'MINT';
  String get gearSandboxBadge => 'Sandbox';
  String get editorialPreviewCaption => isVi
      ? 'Bộ sưu tập thiết bị & cuộn phim chọn lọc'
      : 'Curated Analog Gear & Film Roll Showcase';
  String get aiStudioTitle =>
      isVi ? 'Studio Quang học AI' : 'AI Optical Studio';
  String get aiCitationsBadge => isVi
      ? 'RAG Có Trích Dẫn · Không Tự Đặt Đơn'
      : 'Cited RAG · Advisory Only';
  String get memberPassTitle =>
      isVi ? 'Thẻ Thành Viên Analog' : 'Analog Member Pass';
  String get memberPassGuest => isVi
      ? 'Chế độ Khách · Kết nối hệ sinh thái FilmLab'
      : 'Guest Mode · Connected to FilmLab Services';
  String get memberPassVerified =>
      isVi ? 'Thành viên Đã Xác Thực' : 'Verified Member';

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
