import 'package:flutter/material.dart';

/// FilmLab Water & Metal (Kim - Thuy) Mobile Theme matching DESIGN.md
class FilmLabTheme {
  static const Color royalBlue = Color(0xFF0052CC);
  static const Color cobaltBlue = Color(0xFF2563EB);
  static const Color deepNavy = Color(0xFF0F172A);
  static const Color skyBlue = Color(0xFF0EA5E9);
  static const Color ivory = Color(0xFFFAF8F5);
  static const Color porcelain = Color(0xFFF8FAFC);
  static const Color hairlineLight = Color(0xFFE2E8F0);
  static const Color darkCanvas = Color(0xFF0B1120);
  static const Color darkSurface = Color(0xFF1E293B);
  static const Color darkPrimary = Color(0xFF60A5FA);
  static const Color hairlineDark = Color(0xFF334155);

  static ThemeData light() => ThemeData(
        useMaterial3: true,
        brightness: Brightness.light,
        colorScheme: const ColorScheme.light(
          primary: royalBlue,
          secondary: skyBlue,
          surface: porcelain,
          onSurface: deepNavy,
        ),
        scaffoldBackgroundColor: Colors.white,
        cardTheme: CardThemeData(
          elevation: 0,
          color: porcelain,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: const BorderSide(color: hairlineLight),
          ),
        ),
      );

  static ThemeData dark() => ThemeData(
        useMaterial3: true,
        brightness: Brightness.dark,
        colorScheme: const ColorScheme.dark(
          primary: darkPrimary,
          secondary: Color(0xFF38BDF8),
          surface: darkSurface,
          onSurface: porcelain,
        ),
        scaffoldBackgroundColor: darkCanvas,
        cardTheme: CardThemeData(
          elevation: 0,
          color: darkSurface,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: const BorderSide(color: hairlineDark),
          ),
        ),
      );
}
