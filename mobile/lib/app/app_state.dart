import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../core/network/api_client.dart';
import '../l10n/app_strings.dart';

const _prefStorage = FlutterSecureStorage();
const _localePrefKey = 'filmlab_locale_pref';
const _themePrefKey = 'filmlab_theme_pref';

class LocaleNotifier extends StateNotifier<String> {
  LocaleNotifier() : super('vi') {
    _restore();
  }

  Future<void> _restore() async {
    try {
      final saved = await _prefStorage.read(key: _localePrefKey);
      if (saved == 'vi' || saved == 'en') {
        state = saved!;
      }
    } catch (_) {
      // Ignore secure storage platform errors in headless tests
    }
  }

  Future<void> setLocale(String code) async {
    if (code != 'vi' && code != 'en') return;
    state = code;
    try {
      await _prefStorage.write(key: _localePrefKey, value: code);
    } catch (_) {
      // Ignore in test environments
    }
  }
}

class ThemeModeNotifier extends StateNotifier<ThemeMode> {
  ThemeModeNotifier() : super(ThemeMode.system) {
    _restore();
  }

  Future<void> _restore() async {
    try {
      final saved = await _prefStorage.read(key: _themePrefKey);
      if (saved == 'light') state = ThemeMode.light;
      if (saved == 'dark') state = ThemeMode.dark;
      if (saved == 'system') state = ThemeMode.system;
    } catch (_) {
      // Ignore secure storage platform errors in headless tests
    }
  }

  Future<void> setThemeMode(ThemeMode mode) async {
    state = mode;
    final serialized = mode == ThemeMode.light
        ? 'light'
        : mode == ThemeMode.dark
            ? 'dark'
            : 'system';
    try {
      await _prefStorage.write(key: _themePrefKey, value: serialized);
    } catch (_) {
      // Ignore in test environments
    }
  }
}

final apiClientProvider =
    Provider<FilmLabApiClient>((ref) => FilmLabApiClient());

final localeCodeProvider =
    StateNotifierProvider<LocaleNotifier, String>((ref) => LocaleNotifier());

final stringsProvider = Provider<AppStrings>((ref) {
  return AppStrings(ref.watch(localeCodeProvider));
});

final themeModeProvider = StateNotifierProvider<ThemeModeNotifier, ThemeMode>(
    (ref) => ThemeModeNotifier());

final currentUserEmailProvider = StateProvider<String?>((ref) => null);
