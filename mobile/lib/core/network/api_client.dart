import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../config/app_config.dart';

class FilmLabApiClient {
  FilmLabApiClient({Dio? dio, FlutterSecureStorage? storage})
      : _dio = dio ??
            Dio(
              BaseOptions(
                baseUrl: AppConfig.apiBaseUrl,
                connectTimeout: const Duration(seconds: 6),
                receiveTimeout: const Duration(seconds: 8),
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

  Future<List<Map<String, dynamic>>> fetchApprovedLabs({
    String? city,
    String? sortBy,
  }) async {
    final res = await _dio.get<Map<String, dynamic>>(
      '/labs',
      queryParameters: {
        if (city != null && city.isNotEmpty) 'city': city,
        if (sortBy != null && sortBy.isNotEmpty) 'sortBy': sortBy,
        'limit': 30,
      },
    );
    final raw = (res.data?['data'] as List<dynamic>?) ?? const [];
    return raw.cast<Map<String, dynamic>>();
  }

  Future<List<Map<String, dynamic>>> fetchMyOrders() async {
    final res = await _dio.get<Map<String, dynamic>>(
      '/orders/my',
      options: await _authOptions(),
    );
    final raw = (res.data?['data'] as List<dynamic>?) ?? const [];
    return raw.cast<Map<String, dynamic>>();
  }

  Future<List<Map<String, dynamic>>> fetchMyArchive() async {
    final res = await _dio.get<List<dynamic>>(
      '/media/archive',
      options: await _authOptions(),
    );
    return (res.data ?? const []).cast<Map<String, dynamic>>();
  }

  Future<List<Map<String, dynamic>>> fetchMyNotifications() async {
    final res = await _dio.get<List<dynamic>>(
      '/notifications',
      options: await _authOptions(),
    );
    return (res.data ?? const []).cast<Map<String, dynamic>>();
  }

  Future<Map<String, dynamic>> fetchLabById(String labId) async {
    final res = await _dio.get<Map<String, dynamic>>('/labs/$labId');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> createOrder({
    required String labId,
    required String labServiceId,
    required String filmStock,
    String deliveryMethod = 'DROP_OFF',
  }) async {
    final res = await _dio.post<Map<String, dynamic>>(
      '/orders',
      data: {
        'labId': labId,
        'deliveryMethod': deliveryMethod,
        'items': [
          {
            'labServiceId': labServiceId,
            'filmStock': filmStock,
            'quantity': 1,
          },
        ],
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
    final res = await _dio.get<List<dynamic>>(
      '/payments/my',
      options: await _authOptions(),
    );
    return (res.data ?? const []).cast<Map<String, dynamic>>();
  }

  Future<List<Map<String, dynamic>>> fetchMyShipments() async {
    final res = await _dio.get<List<dynamic>>(
      '/logistics/shipments',
      options: await _authOptions(),
    );
    return (res.data ?? const []).cast<Map<String, dynamic>>();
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
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<List<Map<String, dynamic>>> fetchOrderWorkflow(String orderId) async {
    final res = await _dio.get<List<dynamic>>(
      '/workflows/orders/$orderId',
      options: await _authOptions(),
    );
    return (res.data ?? const []).cast<Map<String, dynamic>>();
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

  Future<List<Map<String, dynamic>>> fetchMarketplaceListings() async {
    final res = await _dio.get<List<dynamic>>('/marketplace/listings');
    return (res.data ?? const []).cast<Map<String, dynamic>>();
  }

  Future<List<Map<String, dynamic>>> fetchCommunityArticles() async {
    final res = await _dio.get<List<dynamic>>('/community/articles');
    return (res.data ?? const []).cast<Map<String, dynamic>>();
  }
}
