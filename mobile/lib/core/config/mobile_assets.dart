import 'package:flutter/material.dart';
import '../theme/filmlab_theme.dart';

/// Immutable asset descriptor pairing bundle path with subject-safe focal alignment.
class MobileAssetSpec {
  const MobileAssetSpec({
    required this.path,
    this.alignment = Alignment.center,
  });

  final String path;
  final Alignment alignment;
}

/// Typed registry of all mobile-exclusive photography assets bundled in `mobile/assets/images/`.
class MobileAssets {
  static const MobileAssetSpec heroCinema = MobileAssetSpec(
    path: 'assets/images/mob_hero_cinema.jpg',
    alignment: Alignment.center,
  );

  static const MobileAssetSpec labDarkroom = MobileAssetSpec(
    path: 'assets/images/mob_lab_darkroom.jpg',
    alignment: Alignment.center,
  );

  static const MobileAssetSpec labNegatives = MobileAssetSpec(
    path: 'assets/images/mob_lab_negatives.jpg',
    alignment: Alignment(0.0, -0.35),
  );

  static const MobileAssetSpec gearRangefinder = MobileAssetSpec(
    path: 'assets/images/mob_gear_rangefinder.jpg',
    alignment: Alignment(0.0, -0.35),
  );

  static const MobileAssetSpec gearSlr = MobileAssetSpec(
    path: 'assets/images/mob_gear_slr.jpg',
    alignment: Alignment.center,
  );

  static const MobileAssetSpec gearRolls = MobileAssetSpec(
    path: 'assets/images/mob_gear_rolls.jpg',
    alignment: Alignment.center,
  );

  static const MobileAssetSpec aiLens = MobileAssetSpec(
    path: 'assets/images/mob_ai_lens.jpg',
    alignment: Alignment.center,
  );

  static const MobileAssetSpec memberStudio = MobileAssetSpec(
    path: 'assets/images/mob_member_studio.jpg',
    alignment: Alignment(0.0, -0.35),
  );

  static const MobileAssetSpec fallbackHero = MobileAssetSpec(
    path: 'assets/images/hero-film-camera.webp',
    alignment: Alignment.center,
  );

  static const List<MobileAssetSpec> labThumbnails = [
    labDarkroom,
    labNegatives,
  ];

  static const List<MobileAssetSpec> gearShowcases = [
    gearRangefinder,
    gearSlr,
    gearRolls,
  ];
}

/// Crystal-rimmed photo frame keeping the top 65% clear & luminous, with safe fallback.
class CinemaPhotoFrame extends StatelessWidget {
  const CinemaPhotoFrame({
    super.key,
    required this.asset,
    this.aspectRatio,
    this.height,
    this.width,
    this.borderRadius = const BorderRadius.all(Radius.circular(18)),
    this.topLeftBadge,
    this.topRightBadge,
    this.bottomOverlay,
    this.fit = BoxFit.cover,
    this.cacheWidth = 960,
  });

  final MobileAssetSpec asset;
  final double? aspectRatio;
  final double? height;
  final double? width;
  final BorderRadius borderRadius;
  final Widget? topLeftBadge;
  final Widget? topRightBadge;
  final Widget? bottomOverlay;
  final BoxFit fit;
  final int? cacheWidth;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final core = ClipRRect(
      borderRadius: borderRadius,
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: borderRadius,
          border: Border.all(
            color: isDark
                ? const Color(0x527DD3FC)
                : const Color(0xD9FFFFFF),
            width: 1.0,
          ),
        ),
        child: Stack(
          fit: StackFit.expand,
          children: [
            Image.asset(
              asset.path,
              fit: fit,
              alignment: asset.alignment,
              cacheWidth: cacheWidth,
              gaplessPlayback: true,
              errorBuilder: (_, __, ___) => Image.asset(
                MobileAssets.fallbackHero.path,
                fit: fit,
                alignment: MobileAssets.fallbackHero.alignment,
                cacheWidth: cacheWidth,
                gaplessPlayback: true,
                errorBuilder: (_, __, ___) => DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [
                        FilmLabTheme.oceanBlue.withAlpha(84),
                        FilmLabTheme.cyanGlow.withAlpha(56),
                        FilmLabTheme.deepAbyss,
                      ],
                    ),
                  ),
                ),
              ),
            ),
            if (bottomOverlay != null)
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    stops: [0.0, 0.58, 1.0],
                    colors: [
                      Colors.transparent,
                      Colors.transparent,
                      Color(0xC9071426),
                    ],
                  ),
                ),
              ),
            if (topLeftBadge != null && topRightBadge != null)
              Positioned(
                top: 10,
                left: 10,
                right: 10,
                child: Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  runAlignment: WrapAlignment.start,
                  spacing: 6,
                  runSpacing: 6,
                  children: [topLeftBadge!, topRightBadge!],
                ),
              )
            else ...[
              if (topLeftBadge != null)
                Positioned(
                  top: 10,
                  left: 10,
                  child: topLeftBadge!,
                ),
              if (topRightBadge != null)
                Positioned(
                  top: 10,
                  right: 10,
                  child: topRightBadge!,
                ),
            ],
            if (bottomOverlay != null)
              Positioned(
                left: 14,
                right: 14,
                bottom: 12,
                child: bottomOverlay!,
              ),
          ],
        ),
      ),
    );

    if (aspectRatio != null) {
      return AspectRatio(aspectRatio: aspectRatio!, child: core);
    }
    return SizedBox(width: width, height: height, child: core);
  }
}
