import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'app/app_state.dart';
import 'core/theme/filmlab_theme.dart';
import 'features/home/filmlab_shell.dart';

void main() {
  runApp(const ProviderScope(child: FilmLabMobileApp()));
}

class FilmLabMobileApp extends ConsumerWidget {
  const FilmLabMobileApp({super.key, this.autoFetch = true});

  final bool autoFetch;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final themeMode = ref.watch(themeModeProvider);
    final langCode = ref.watch(localeCodeProvider);

    return MaterialApp(
      title: 'FilmLab',
      debugShowCheckedModeBanner: false,
      locale: Locale(langCode),
      supportedLocales: const [Locale('vi'), Locale('en')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      theme: FilmLabTheme.light(),
      darkTheme: FilmLabTheme.dark(),
      themeMode: themeMode,
      home: FilmLabShell(autoFetch: autoFetch),
    );
  }
}
