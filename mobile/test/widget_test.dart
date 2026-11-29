import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:filmlab_mobile/core/config/app_config.dart';
import 'package:filmlab_mobile/core/network/api_client.dart';
import 'package:filmlab_mobile/l10n/app_strings.dart';
import 'package:filmlab_mobile/main.dart';

class _MockProfileAdapter implements HttpClientAdapter {
  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    return ResponseBody.fromString(
      '{"id":"u-1","email":"callback@filmlab.local","role":"CUSTOMER"}',
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

void main() {
  test('AppConfig validates only filmlab://auth-callback deep link', () {
    expect(
      AppConfig.isValidAuthCallbackUri(
          Uri.parse('filmlab://auth-callback#access_token=test')),
      isTrue,
    );
    expect(
      AppConfig.isValidAuthCallbackUri(
          Uri.parse('https://evil.example/auth-callback')),
      isFalse,
    );
  });

  test(
      'FilmLabApiClient handles filmlab://auth-callback and rejects untrusted schemes',
      () async {
    final dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:3000/api/v1'));
    dio.httpClientAdapter = _MockProfileAdapter();
    final client = FilmLabApiClient(dio: dio);

    await expectLater(
      client.completeAuthCallbackUri(
          Uri.parse('https://evil.example/auth-callback#access_token=forged')),
      throwsArgumentError,
    );

    final profile = await client.completeAuthCallbackUri(Uri.parse(
        'filmlab://auth-callback#access_token=valid.es256.jwt&token_type=bearer'));
    expect(profile?['email'], 'callback@filmlab.local');
  });

  test('AppStrings formats VND and status labels cleanly in VI and EN', () {
    const vi = AppStrings('vi');
    const en = AppStrings('en');
    expect(vi.orderStatus('PENDING'), 'Chờ xác nhận');
    expect(en.orderStatus('PENDING'), 'Pending');
    expect(vi.formatVnd(75000), contains('75'));
    expect(en.formatVnd(75000), contains('75,000'));
    expect(vi.serviceUnavailable, isNot(contains('API Gateway')));
    expect(en.serviceUnavailable, isNot(contains('Docker')));
    expect(vi.brandNotice, 'FilmLab. Bảo lưu mọi quyền.');
    expect(en.brandNotice, 'FilmLab. All rights reserved.');
    expect(vi.brandNotice, isNot(contains('2026')));
    expect(en.brandNotice, isNot(contains('2026')));
    expect(vi.categoryLabel('DARKROOM'), 'Phòng tối');
    expect(en.categoryLabel('DARKROOM'), 'Darkroom');
  });

  testWidgets(
      'FilmLab Mobile renders VI/EN switcher, 3-mode theme switcher, and 5 localized tabs',
      (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
        const ProviderScope(child: FilmLabMobileApp(autoFetch: false)));

    expect(find.text('FilmLab'), findsOneWidget);
    expect(find.text('VI'), findsOneWidget);
    expect(find.text('Tìm Film Lab uy tín cho từng cuộn phim'), findsOneWidget);

    // Toggle VI -> EN instantaneously
    await tester.tap(find.byKey(const Key('lang-switcher')));
    await tester.pumpAndSettle();
    expect(find.text('EN'), findsOneWidget);
    expect(find.text('Find a trusted Film Lab for every roll'), findsOneWidget);

    // Toggle Theme Light -> Dark -> System
    await tester.tap(find.byKey(const Key('theme-switcher')));
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.light_mode), findsOneWidget);

    // Navigate to Assistant tab and Account tab cleanly in EN
    await tester.tap(find.text('Assistant'));
    await tester.pumpAndSettle();
    expect(find.text('Ask Assistant'), findsOneWidget);

    await tester.tap(find.text('Account'));
    await tester.pumpAndSettle();
    expect(find.text('Email address'), findsOneWidget);
  });
}
