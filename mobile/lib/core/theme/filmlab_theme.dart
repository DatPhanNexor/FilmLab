import 'package:flutter/material.dart';

/// FilmLab Crystal Water-Element (Mệnh Thủy + Kim) Mobile Design Tokens.
class FilmLabTheme {
  static const Color deepOceanBlue = Color(0xFF0369A1);
  static const Color oceanBlue = Color(0xFF0284C7);
  static const Color azureBlue = Color(0xFF0EA5E9);
  static const Color skyBlue = Color(0xFF38BDF8);
  static const Color cyanGlow = Color(0xFF06B6D4);
  static const Color aquaMist = Color(0xFFE0F2FE);
  static const Color midnightNavy = Color(0xFF071421);
  static const Color deepAbyss = Color(0xFF071426);
  static const Color darkSurface = Color(0xFF0D213A);
  static const Color iceBlue = Color(0xFFEAF6FF);
  static const Color pearlIce = Color(0xFFF4FAFF);
  static const Color neutralWhite = Color(0xFFF8FBFF);
  static const Color porcelain = Color(0xFFFFFFFF);
  static const Color hairlineLight = Color(0xFFBAE6FD);
  static const Color hairlineDark = Color(0xFF1E4068);
  static const Color specularLight = Color(0xFFBAE6FD);
  static const Color specularDark = Color(0x6638BDF8);

  static const LinearGradient oceanGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [oceanBlue, cyanGlow, skyBlue],
  );

  static Color glassSurface(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return isDark ? const Color(0xCC0D213A) : const Color(0xF5FFFFFF);
  }

  static Color glassBorder(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return isDark ? specularDark : specularLight;
  }

  static List<BoxShadow> glassShadow(
    BuildContext context, {
    Offset offsetDelta = Offset.zero,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return [
      BoxShadow(
        color: isDark
            ? const Color(0x73020A16)
            : const Color(0x140284C7),
        blurRadius: 18,
        offset: const Offset(0, 8) + offsetDelta,
      ),
      BoxShadow(
        color: isDark
            ? const Color(0x1F38BDF8)
            : const Color(0x2438BDF8),
        blurRadius: 28,
        spreadRadius: -4,
        offset: const Offset(0, 14) + offsetDelta,
      ),
    ];
  }

  static ThemeData light() => ThemeData(
        useMaterial3: true,
        brightness: Brightness.light,
        colorScheme: const ColorScheme.light(
          primary: oceanBlue,
          secondary: cyanGlow,
          tertiary: skyBlue,
          surface: pearlIce,
          onSurface: midnightNavy,
          surfaceContainerHighest: aquaMist,
        ),
        scaffoldBackgroundColor: pearlIce,
        appBarTheme: const AppBarTheme(
          backgroundColor: Color(0xE8F4FAFF),
          foregroundColor: midnightNavy,
          elevation: 0,
          scrolledUnderElevation: 0,
          surfaceTintColor: Colors.transparent,
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: const Color(0xFFFFFFFF),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(16),
            borderSide: const BorderSide(color: hairlineLight),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(16),
            borderSide: const BorderSide(color: hairlineLight),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(16),
            borderSide: const BorderSide(color: oceanBlue, width: 1.6),
          ),
        ),
        cardTheme: CardThemeData(
          elevation: 0,
          color: const Color(0xF5FFFFFF),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
            side: const BorderSide(color: hairlineLight),
          ),
        ),
      );

  static ThemeData dark() => ThemeData(
        useMaterial3: true,
        brightness: Brightness.dark,
        colorScheme: const ColorScheme.dark(
          primary: skyBlue,
          secondary: cyanGlow,
          tertiary: azureBlue,
          surface: darkSurface,
          onSurface: neutralWhite,
          surfaceContainerHighest: Color(0xFF132C4B),
        ),
        scaffoldBackgroundColor: deepAbyss,
        appBarTheme: const AppBarTheme(
          backgroundColor: Color(0xD6071426),
          foregroundColor: neutralWhite,
          elevation: 0,
          scrolledUnderElevation: 0,
          surfaceTintColor: Colors.transparent,
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: const Color(0xD40D213A),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(16),
            borderSide: const BorderSide(color: hairlineDark),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(16),
            borderSide: const BorderSide(color: hairlineDark),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(16),
            borderSide: const BorderSide(color: skyBlue, width: 1.6),
          ),
        ),
        cardTheme: CardThemeData(
          elevation: 0,
          color: const Color(0xCC0D213A),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
            side: const BorderSide(color: hairlineDark),
          ),
        ),
      );
}
