import 'package:filmlab_mobile/core/config/mobile_assets.dart';

/// Offline Sandbox Fallback Catalog (only used when backend is unreachable;
/// explicitly badged Sandbox Demo so metrics/transactions stay honest).
class FilmLabSandboxData {
  static List<Map<String, dynamic>> sampleLabs() => [
        {
          'id': '11111111-1111-4111-8111-111111111101',
          'name': 'Saigon Silver Darkroom',
          'city': 'Ho Chi Minh City',
          'address': '42 Nguyen Hue, District 1, HCMC',
          'ratingAvg': 4.9,
          'avgTurnaroundHours': 24,
          'distanceKm': 1.4,
          'minPriceVnd': 85000,
          'supportedFormats': const ['35mm', '120'],
          'supportedProcesses': const ['C-41', 'B&W', 'ECN-2'],
          'reviewCount': 142,
          'services': [
            {
              'id': '22222222-2222-4222-8222-222222222201',
              'name': 'C-41 Color Negative + Frontier Scan',
              'filmFormat': '35mm',
              'processType': 'C-41',
              'priceVnd': 85000,
            },
            {
              'id': '22222222-2222-4222-8222-222222222202',
              'name': 'Medium Format 120 Pro Noritsu',
              'filmFormat': '120',
              'processType': 'C-41',
              'priceVnd': 125000,
            },
          ],
        },
        {
          'id': '11111111-1111-4111-8111-111111111102',
          'name': 'Hanoi Grain Studio',
          'city': 'Hanoi',
          'address': '18 Nha Chung, Hoan Kiem, Hanoi',
          'ratingAvg': 4.8,
          'avgTurnaroundHours': 36,
          'distanceKm': 2.8,
          'minPriceVnd': 75000,
          'supportedFormats': const ['35mm', '120'],
          'supportedProcesses': const ['B&W', 'C-41'],
          'reviewCount': 98,
          'services': [
            {
              'id': '22222222-2222-4222-8222-222222222203',
              'name': 'Hand-Rolled Kodak D-76 B&W',
              'filmFormat': '35mm',
              'processType': 'B&W',
              'priceVnd': 95000,
            },
          ],
        },
        {
          'id': '11111111-1111-4111-8111-111111111103',
          'name': 'Cholon CineLab ECN-2',
          'city': 'Ho Chi Minh City',
          'address': '210 Tran Hung Dao, District 5, HCMC',
          'ratingAvg': 4.7,
          'avgTurnaroundHours': 48,
          'distanceKm': 3.6,
          'minPriceVnd': 110000,
          'supportedFormats': const ['35mm'],
          'supportedProcesses': const ['ECN-2', 'C-41'],
          'reviewCount': 64,
          'services': [
            {
              'id': '22222222-2222-4222-8222-222222222204',
              'name': 'Remjet Removal + ECN-2 Cinema Scan',
              'filmFormat': '35mm',
              'processType': 'ECN-2',
              'priceVnd': 110000,
            },
          ],
        },
      ];

  static List<Map<String, dynamic>> sampleListings() => [
        {
          'id': '33333333-3333-4333-8333-333333333301',
          'title': 'Leica M6 TTL 0.72 Silver Chrome + 35mm Summicron',
          'category': 'CAMERA',
          'condition': 'MINT',
          'priceVnd': 64500000,
          'sellerName': 'Minh Khoa Analog',
          'sellerRating': 4.9,
          'description':
              'Shutter speeds accurate across 1s-1/1000s, bright clear rangefinder patch, CLA completed.',
        },
        {
          'id': '33333333-3333-4333-8333-333333333302',
          'title': 'Nikon FM2n Black Body + Nikkor 50mm f/1.4 AIS',
          'category': 'CAMERA',
          'condition': 'LIKE NEW',
          'priceVnd': 11800000,
          'sellerName': 'Tuan Anh Darkroom',
          'sellerRating': 4.8,
          'description':
              'Clean titanium honeycomb shutter, responsive LED meter, dust-free 50mm f/1.4 multi-coated optics.',
        },
        {
          'id': '33333333-3333-4333-8333-333333333303',
          'title': 'Kodak Portra 400 (5-Roll Pro Pack · 135-36)',
          'category': 'FILM_ROLL',
          'condition': 'FRESH 2027',
          'priceVnd': 1950000,
          'sellerName': 'Saigon Film Supply',
          'sellerRating': 5.0,
          'description':
              'Cold-stored batch, ideal skin tones and wide exposure latitude for sunlit & indoor portraits.',
        },
      ];

  static List<Map<String, dynamic>> sampleArticles() => [
        {
          'id': '44444444-4444-4444-8444-444444444401',
          'title':
              'C-41 vs ECN-2: Khi nào nên chọn phim điện ảnh CineStill 800T?',
          'category': 'TUTORIAL',
          'summary':
              'So sánh độ nhạy màu tungsten, lớp halation đỏ và bước tẩy remjet an toàn cho máy tráng mini.',
          'body':
              'ECN-2 mang lại độ chuyển vùng sáng mượt và kiểm soát tương phản rạp chiếu phim. Luôn thông báo rõ cho Lab nếu cuộn Vision3 còn lớp remjet để tránh nhiễm hóa chất C-41.',
          'isEvent': false,
        },
        {
          'id': '44444444-4444-4444-8444-444444444402',
          'title': 'Photowalk Bình Minh Bến Bạch Đằng · Street 35mm',
          'category': 'PHOTOWALK',
          'summary':
              'Thứ Bảy 06:15 AM · Tối đa 20 nhiếp ảnh gia · Tặng voucher scan thử.',
          'body':
              'Hẹn gặp tại công viên Bến Bạch Đằng để thực hành đo sáng Sunny 16 và zone focusing trên ống kính 35mm/50mm.',
          'isEvent': true,
        },
        {
          'id': '44444444-4444-4444-8444-444444444403',
          'title': 'Workshop Tự Tráng Đen Trắng Ilford HP5 bằng D-76 (1+1)',
          'category': 'WORKSHOP',
          'summary':
              'Chủ Nhật 14:00 · Thực hành pha hóa chất, kiểm soát nhiệt 20°C và push +2 stops.',
          'body':
              'Học cách kiểm tra thời gian đảo thuốc, rửa sạch hypo và sấy không đọng vết nước với Photo-Flo.',
          'isEvent': true,
        },
      ];

  static List<Map<String, dynamic>> sampleArchiveRolls() => [
        {
          'id': 'scan-001',
          'fileName': 'Saigon_Sunrise_014.tif',
          'filmStock': 'Kodak Portra 400',
          'camera': 'Leica M6 TTL',
          'lens': 'Summicron 35mm f/2 ASPH',
          'process': 'C-41',
          'scanSpec': 'High-Res Noritsu 16-bit TIFF',
          'date': '2026-12-08',
          'asset': MobileAssets.heroCinema,
        },
        {
          'id': 'scan-002',
          'fileName': 'BuiVien_Neon_029.jpg',
          'filmStock': 'CineStill 800T',
          'camera': 'Nikon FM2n',
          'lens': 'Nikkor 50mm f/1.4 AIS',
          'process': 'ECN-2 / C-41',
          'scanSpec': 'Frontier SP-3000 36MP',
          'date': '2026-12-05',
          'asset': MobileAssets.labDarkroom,
        },
        {
          'id': 'scan-003',
          'fileName': 'OldQuarter_Grain_007.jpg',
          'filmStock': 'Ilford HP5 Plus 400',
          'camera': 'Pentax K1000',
          'lens': 'SMC 50mm f/1.7',
          'process': 'B&W Push +2 (D-76)',
          'scanSpec': 'Dry Silver-Gelatin Scan',
          'date': '2026-11-29',
          'asset': MobileAssets.labNegatives,
        },
      ];

  static List<Map<String, dynamic>> sampleKnowledgeEntities() => const [
        {
          'name': 'Kodak D-76',
          'type': 'Developer',
          'relatedStocks': 'Ilford HP5+, Kodak Tri-X 400',
          'labs': 'Hanoi Grain Studio · Saigon Silver Darkroom',
          'note': 'Classic fine-grain MQ developer (20°C, 1+1 dilution).',
        },
        {
          'name': 'CineStill 800T',
          'type': 'Color Tungsten Film',
          'relatedStocks': 'Kodak Vision3 500T (remjet removed)',
          'labs': 'Saigon Silver Darkroom · Cholon CineLab',
          'note': 'Balanced at 3200K with signature red halation highlights.',
        },
        {
          'name': 'C-41',
          'type': 'Standard Color Process',
          'relatedStocks': 'Portra 400 · Gold 200 · UltraMax 400',
          'labs': 'All Approved FilmLab Studios',
          'note': 'Developer bath stabilized cleanly at 38.0°C ± 0.15°C.',
        },
        {
          'name': 'Push/Pull',
          'type': 'Exposure & Time Calibration',
          'relatedStocks': 'Ilford HP5+ · Cinestill 800T · Portra 800',
          'labs': 'Saigon Silver Darkroom · Hanoi Grain Studio',
          'note': 'Push +1/+2 raises midtone contrast when shooting low light.',
        },
        {
          'name': '120 Medium Format',
          'type': '6x6 / 6x7 Roll Film',
          'relatedStocks': 'Portra 400 (120) · Ektar 100 · Delta 400',
          'labs': 'Saigon Silver Darkroom · Hanoi Grain Studio',
          'note': 'Higher tonal resolution and shallower depth of field.',
        },
      ];

  static String offlineRagReply(String question, bool isVi) {
    final q = question.toLowerCase();
    if (q.contains('c-41') || q.contains('nhiệt') || q.contains('temp')) {
      return isVi
          ? '[FilmLab KB · C-41 Guide] Nhiệt độ chuẩn bể hiện hình C-41 là 38.0°C (±0.15°C) trong 3 phút 15 giây. Sai lệch >0.3°C dễ gây lệch ám màu lục/tím ở vùng tối. (Tư vấn tham khảo — không tự đặt đơn).'
          : '[FilmLab KB · C-41 Guide] Standard C-41 developer temperature is 38.0°C (±0.15°C) for 3m15s to keep shadow crossover minimal. (Curated advisory — never executes orders).';
    }
    if (q.contains('hp5') || q.contains('push') || q.contains('d-76')) {
      return isVi
          ? '[FilmLab KB · B&W Guide] Push Ilford HP5 Plus 400 lên EI 1600 (+2 stops) trong D-76 (stock) ở 20°C khoảng 11–13 phút cho hạt chắc và tương phản tốt trong ánh sáng yếu.'
          : '[FilmLab KB · B&W Guide] Push Ilford HP5 Plus 400 to EI 1600 (+2 stops) in stock D-76 at 20°C for ~11–13m for punchy contrast in low light.';
    }
    if (q.contains('đêm') || q.contains('night') || q.contains('800')) {
      return isVi
          ? '[FilmLab KB · Film Selection] Chụp đêm đèn neon ưu tiên CineStill 800T hoặc Kodak Vision3 500T (ECN-2); chụp phố tự nhiên chọn Kodak Portra 800 push +1.'
          : '[FilmLab KB · Film Selection] For night neon scenes pick CineStill 800T or Vision3 500T (ECN-2); for flexible street scenes pick Portra 800.';
    }
    return isVi
        ? '[FilmLab Curated KB] Với nhu cầu của bạn, nên ghi chú rõ tên cuộn phim và yêu cầu EI/Push khi tạo đơn ở tab Film Lab để kỹ thuật viên cân chỉnh bể hóa chất chính xác.'
        : '[FilmLab Curated KB] Note your film stock and push/pull EI clearly when booking in the Film Lab tab so technicians calibrate the bath accurately.';
  }
}
