---
name: filmlab-flutter-mobile
description: Build international cinematic 3D Flutter mobile UI/UX (Android & iOS) with interactive Matrix4 3D tilt, anamorphic lens flare & water-caustic VFX, parallax scroll, frosted glass dock, mobile-exclusive photography, and zero RenderFlex overflow.
---
# FilmLab Flutter Mobile — Cinematic 3D & International VFX Standard
1. **Mobile-Exclusive Visual Identity**: NEVER reuse Web photos. Use ONLY the dedicated mobile cinematic photography set in `mobile/assets/images/` (`mob_hero_cinema.jpg`, `mob_lab_darkroom.jpg`, `mob_lab_negatives.jpg`, `mob_gear_rangefinder.jpg`, `mob_gear_slr.jpg`, `mob_gear_rolls.jpg`, `mob_ai_lens.jpg`, `mob_member_studio.jpg`, with `hero-film-camera.webp` fallback and `errorBuilder` safety for widget tests).
2. **Cinematic 3D VFX & 60/120fps Motion (Pure Flutter SDK — Zero Extra Packages)**:
   - **Interactive 3D Perspective Tilt**: `Transform` with `Matrix4.identity()..setEntry(3, 2, 0.0014)..rotateX(rx)..rotateY(ry)` responding smoothly to drag/tap gestures + dynamic specular highlight sheen moving across glass surfaces.
   - **Cinematic Atmospheric Backdrop (`CustomPainter`)**: Luminous Water-Element caustic light ribbons (`#0284C7`, `#06B6D4`, `#7DD3FC`) + subtle anamorphic blue-silver optical flare behind scrolled content (respecting `MediaQuery.disableAnimationsOf(context)`).
   - **Parallax & Staggered Choreography**: Scroll-linked parallax hero banner, `TweenAnimationBuilder` staggered spring entrances, `AnimatedSwitcher` 3D scale+fade tab transitions, and `HapticFeedback.selectionClick()` tactile feedback.
   - **Floating Frosted-Glass Dock**: `ClipRRect` + `BackdropFilter(ImageFilter.blur(sigmaX: 18, sigmaY: 18))` floating capsule bottom nav with animated sliding aqua-glow pill.
3. **Zero Overflow & Layout Discipline**: Every tab MUST wrap content in a scrollable viewport (`CustomScrollView`/`ListView`/`SingleChildScrollView`) with `SafeArea` and `>= 116px` bottom clearance above the floating dock. Zero `RenderFlex` overflow across all Android/iOS phone sizes.
4. **Non-Breaking Contract**: Keep `app_state.dart`, `api_client.dart`, bilingual VI/EN (`app_strings.dart`), Light/Dark/System theme switching, `flutter analyze` (0 issues), and all `mobile/test/widget_test.dart` passing.
