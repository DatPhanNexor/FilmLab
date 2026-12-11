import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../config/app_config.dart';

class FilmLabApiClient {
  FilmLabApiClient({Dio? dio, FlutterSecureStorage? storage})
      : _dio = dio ??
            Dio(
              BaseOptions(
                baseUrl: AppConfig.apiBaseUrl,
                connectTimeout: const Duration(seconds: 15),
                receiveTimeout: const Duration(seconds: 25),
                headers: const {'content-type': 'application/json'},
              ),
            ),
        _storage = storage ?? const FlutterSecureStorage();

  final Dio _dio;
  final FlutterSecureStorage _storage;
  static const _tokenKey = 'filmlab_jwt_token';

  Future<String?> readToken() async {
    try {
      return await _storage.read(key: _tokenKey);
    } catch (_) {
      return null;
    }
  }

  Future<void> saveToken(String? token) async {
    try {
      if (token == null) {
        await _storage.delete(key: _tokenKey);
      } else {
        await _storage.write(key: _tokenKey, value: token);
      }
    } catch (_) {
      // Ignore secure storage platform errors in headless unit tests
    }
  }

  Future<Options> _authOptions() async {
    final token = await readToken();
    return Options(
      headers: token != null ? {'authorization': 'Bearer $token'} : null,
    );
  }

  Future<Map<String, dynamic>> signInDev(String email) async {
    final res = await _dio.post<Map<String, dynamic>>(
      '/auth/dev-token',
      data: {'email': email},
    );
    final data = res.data ?? <String, dynamic>{};
    final token = data['accessToken'] as String?;
    if (token != null) {
      await saveToken(token);
    }
    return data;
  }

  Future<Map<String, dynamic>> signInWithSupabasePassword(
      String email, String password) async {
    if (!AppConfig.isSupabaseConfigured) {
      throw StateError(
          'Supabase URL or Publishable Key missing (--dart-define=SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY).');
    }
    final base = AppConfig.supabaseUrl.replaceAll(RegExp(r'/+$'), '');
    final res = await _dio.post<Map<String, dynamic>>(
      '$base/auth/v1/token?grant_type=password',
      data: {'email': email.trim(), 'password': password},
      options: Options(headers: {
        'apikey': AppConfig.supabasePublishableKey,
        'content-type': 'application/json',
      }),
    );
    final data = res.data ?? <String, dynamic>{};
    final token = data['access_token'] as String?;
    if (token == null || token.isEmpty) {
      throw StateError('Supabase Auth response missing access_token');
    }
    await saveToken(token);
    return await fetchMyProfile();
  }

  Future<Map<String, dynamic>> fetchMyProfile() async {
    final res = await _dio.get<Map<String, dynamic>>(
      '/profiles/me',
      options: await _authOptions(),
    );
    return res.data ?? <String, dynamic>{};
  }

  /// Validates a `filmlab://auth-callback` URI, persists its Bearer token, and hydrates profile.
  Future<Map<String, dynamic>?> completeAuthCallbackUri(Uri uri) async {
    if (!AppConfig.isValidAuthCallbackUri(uri)) {
      throw ArgumentError(
          'Untrusted auth callback URI: ${uri.scheme}://${uri.host}');
    }
    final params = <String, String>{...uri.queryParameters};
    if (uri.fragment.isNotEmpty) {
      params.addAll(Uri.splitQueryString(uri.fragment));
    }
    final err = params['error_description'] ?? params['error'];
    if (err != null && err.isNotEmpty) {
      throw StateError(err);
    }
    final token = params['access_token'];
    if (token == null || token.isEmpty) {
      return null;
    }
    await saveToken(token);
    return await fetchMyProfile();
  }

  List<Map<String, dynamic>> _extractList(dynamic body) {
    final List<dynamic> items;
    if (body is List<dynamic>) {
      items = body;
    } else if (body is Map<dynamic, dynamic>) {
      final nested = body['data'] ?? body['items'];
      items = nested is List<dynamic> ? nested : const [];
    } else {
      items = const [];
    }
    return items
        .whereType<Map<dynamic, dynamic>>()
        .map((item) => Map<String, dynamic>.from(item))
        .toList();
  }

  Future<List<Map<String, dynamic>>> fetchApprovedLabs({
    String? city,
    String? sortBy,
  }) async {
    final res = await _dio.get<dynamic>(
      '/labs',
      queryParameters: {
        if (city != null && city.isNotEmpty) 'city': city,
        if (sortBy != null && sortBy.isNotEmpty) 'sortBy': sortBy,
        'limit': 30,
      },
    );
    return _extractList(res.data);
  }

  Future<List<Map<String, dynamic>>> fetchMyOrders() async {
    final res = await _dio.get<dynamic>(
      '/orders/my',
      options: await _authOptions(),
    );
    return _extractList(res.data);
  }

  Future<List<Map<String, dynamic>>> fetchMyArchive() async {
    final res = await _dio.get<dynamic>(
      '/media/archive',
      options: await _authOptions(),
    );
    return _extractList(res.data);
  }

  Future<List<Map<String, dynamic>>> fetchMyNotifications() async {
    final res = await _dio.get<dynamic>(
      '/notifications',
      options: await _authOptions(),
    );
    return _extractList(res.data);
  }

  Future<Map<String, dynamic>> fetchLabById(String labId) async {
    final res = await _dio.get<Map<String, dynamic>>('/labs/$labId');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> createOrder({
    required String labId,
    required String labServiceId,
    required String filmStock,
    int quantity = 1,
    String deliveryMethod = 'DROP_OFF',
    String? pickupAddress,
    String? notes,
  }) async {
    final res = await _dio.post<Map<String, dynamic>>(
      '/orders',
      data: {
        'labId': labId,
        'deliveryMethod': deliveryMethod,
        if (pickupAddress != null && pickupAddress.isNotEmpty)
          'pickupAddress': pickupAddress,
        if (notes != null && notes.isNotEmpty) 'notes': notes,
        'items': [
          {
            'labServiceId': labServiceId,
            'filmStock': filmStock,
            'quantity': quantity,
          },
        ],
      },
      options: await _authOptions(),
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> createReview({
    required String labId,
    required String orderId,
    required int rating,
    required String comment,
  }) async {
    final res = await _dio.post<Map<String, dynamic>>(
      '/reviews',
      data: {
        'targetType': 'LAB',
        'targetId': labId,
        'orderId': orderId,
        'rating': rating,
        if (comment.isNotEmpty) 'comment': comment,
      },
      options: await _authOptions(),
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> cancelOrder(String orderId) async {
    final res = await _dio.patch<Map<String, dynamic>>(
      '/orders/$orderId/cancel',
      data: const {'reason': 'Cancelled from mobile app'},
      options: await _authOptions(),
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<List<Map<String, dynamic>>> fetchMyPayments() async {
    final res = await _dio.get<dynamic>(
      '/payments/my',
      options: await _authOptions(),
    );
    return _extractList(res.data);
  }

  Future<Map<String, dynamic>> createVnPayCheckoutUrl({
    required String orderId,
    required String labId,
    required int amountVnd,
    String locale = 'vn',
    String? orderInfo,
  }) async {
    final res = await _dio.post<Map<String, dynamic>>(
      '/payments/vnpay/create-url',
      data: {
        'orderId': orderId,
        'labId': labId,
        'amountVnd': amountVnd,
        'locale': locale == 'en' ? 'en' : 'vn',
        if (orderInfo != null && orderInfo.isNotEmpty) 'orderInfo': orderInfo,
      },
      options: await _authOptions(),
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> verifyVnPayReturn(
    Map<String, dynamic> queryParams,
  ) async {
    final res = await _dio.get<Map<String, dynamic>>(
      '/payments/vnpay/return',
      queryParameters: queryParams,
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<List<Map<String, dynamic>>> fetchMyShipments() async {
    final res = await _dio.get<dynamic>(
      '/logistics/shipments',
      options: await _authOptions(),
    );
    return _extractList(res.data);
  }

  Future<Map<String, dynamic>> recommendLabs({
    required String filmFormat,
    required String processType,
    required List<Map<String, dynamic>> candidates,
  }) async {
    final res = await _dio.post<Map<String, dynamic>>(
      '/ai/recommendations/labs',
      data: {
        'filmFormat': filmFormat,
        'processType': processType,
        'strategy': 'hybrid',
        'candidates': candidates,
      },
      options: await _authOptions(),
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> semanticSearch(String query) async {
    final res = await _dio.post<Map<String, dynamic>>(
      '/ai/semantic-search',
      data: {'query': query},
      options: await _authOptions(),
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<List<Map<String, dynamic>>> fetchOrderWorkflow(String orderId) async {
    final res = await _dio.get<dynamic>(
      '/workflows/orders/$orderId',
      options: await _authOptions(),
    );
    return _extractList(res.data);
  }

  Future<Map<String, dynamic>> askAiAssistant(
    String question, {
    String? lang,
  }) async {
    final res = await _dio.post<Map<String, dynamic>>(
      '/ai/assistant/ask',
      data: {
        'question': question,
        if (lang != null) 'lang': lang,
      },
      options: await _authOptions(),
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> fetchKnowledgeGraph() async {
    final res =
        await _dio.get<Map<String, dynamic>>('/ai/knowledge-graph/graph');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> fetchKnowledgeNeighbors(String entity) async {
    final res = await _dio.get<Map<String, dynamic>>(
      '/ai/knowledge-graph/neighbors',
      queryParameters: {'entity': entity},
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> assessScanQuality({
    required String assetId,
    required bool aiConsent,
    required List<double> sampleLuminanceValues,
  }) async {
    final res = await _dio.post<Map<String, dynamic>>(
      '/ai/cv/scan-quality',
      data: {
        'assetId': assetId,
        'aiConsent': aiConsent,
        'sampleLuminanceValues': sampleLuminanceValues,
      },
      options: await _authOptions(),
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<List<Map<String, dynamic>>> fetchMarketplaceListings() async {
    final res = await _dio.get<dynamic>('/marketplace/listings');
    return _extractList(res.data);
  }

  Future<Map<String, dynamic>> createMarketplaceListing({
    required String title,
    required String category,
    required int priceVnd,
    String condition = 'MINT',
    String? description,
  }) async {
    final res = await _dio.post<Map<String, dynamic>>(
      '/marketplace/listings',
      data: {
        'title': title,
        'category': category,
        'priceVnd': priceVnd,
        'condition': condition,
        'listingType': 'SALE',
        if (description != null && description.isNotEmpty)
          'description': description,
      },
      options: await _authOptions(),
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<List<Map<String, dynamic>>> fetchCommunityArticles() async {
    final res = await _dio.get<dynamic>('/community/articles');
    return _extractList(res.data);
  }

  Future<Map<String, dynamic>> registerCommunityEvent(String articleId) async {
    final res = await _dio.post<Map<String, dynamic>>(
      '/community/articles/$articleId/register',
      options: await _authOptions(),
    );
    return res.data ?? <String, dynamic>{};
  }
}
