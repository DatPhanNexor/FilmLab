import 'package:flutter/material.dart';

/// FilmLab Water & Ocean Blue (Kim - Thuy) Mobile Theme matching DESIGN.md & colors.css
class FilmLabTheme {
  static const Color deepOceanBlue = Color(0xFF0369A1);
  static const Color oceanBlue = Color(0xFF0284C7);
  static const Color azureBlue = Color(0xFF0EA5E9);
  static const Color skyBlue = Color(0xFF38BDF8);
  static const Color midnightNavy = Color(0xFF071421);
  static const Color darkSurface = Color(0xFF0F2033);
  static const Color iceBlue = Color(0xFFEAF6FF);
  static const Color neutralWhite = Color(0xFFF8FBFF);
  static const Color porcelain = Color(0xFFF1F6FB);
  static const Color hairlineLight = Color(0xFFDCE7F3);
  static const Color hairlineDark = Color(0xFF1E354D);

  static ThemeData light() => ThemeData(
        useMaterial3: true,
        brightness: Brightness.light,
        colorScheme: const ColorScheme.light(
          primary: deepOceanBlue,
          secondary: azureBlue,
          surface: porcelain,
          onSurface: midnightNavy,
        ),
        scaffoldBackgroundColor: neutralWhite,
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
          primary: skyBlue,
          secondary: azureBlue,
          surface: darkSurface,
          onSurface: neutralWhite,
        ),
        scaffoldBackgroundColor: midnightNavy,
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
