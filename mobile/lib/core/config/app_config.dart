import 'package:flutter/foundation.dart';

/// Environment-driven API configuration.
/// Pass `--dart-define=API_BASE_URL=http://<LAN_IP>:3000/api/v1` for physical devices.
/// Android Emulator defaults to `http://10.0.2.2:3000/api/v1` (host loopback).
class AppConfig {
  static const String _definedBaseUrl = String.fromEnvironment('API_BASE_URL');
  static const String supabaseUrl = String.fromEnvironment('SUPABASE_URL');
  static const String supabasePublishableKey =
      String.fromEnvironment('SUPABASE_PUBLISHABLE_KEY');
  static const String authCallbackScheme = 'filmlab';
  static const String authCallbackHost = 'auth-callback';
  static const String authRedirectUri =
      '$authCallbackScheme://$authCallbackHost';

  static bool get isSupabaseConfigured =>
      supabaseUrl.startsWith('https://') &&
      !supabaseUrl.contains('YOUR_PROJECT_REF') &&
      supabasePublishableKey.isNotEmpty &&
      !supabasePublishableKey.contains('YOUR_');

  static bool isValidAuthCallbackUri(Uri uri) =>
      uri.scheme == authCallbackScheme && uri.host == authCallbackHost;

  static String get apiBaseUrl {
    if (_definedBaseUrl.isNotEmpty) {
      final normalized = _definedBaseUrl.trim().replaceAll(RegExp(r'/+$'), '');
      if (normalized.endsWith('/api/v1')) {
        return normalized;
      }
      return '$normalized/api/v1';
    }
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:3000/api/v1';
    }
    return 'http://127.0.0.1:3000/api/v1';
  }
}
