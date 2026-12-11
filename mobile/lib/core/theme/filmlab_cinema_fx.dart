import 'dart:math' as math;
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'filmlab_theme.dart';

bool _isTestEnvironment() =>
    WidgetsBinding.instance.runtimeType.toString().contains('Test');

/// Sunlit Water-Caustic Silk Ambient Background.
class CinemaAmbientBackdrop extends StatefulWidget {
  const CinemaAmbientBackdrop({super.key, required this.child});

  final Widget child;

  @override
  State<CinemaAmbientBackdrop> createState() => _CinemaAmbientBackdropState();
}

class _CinemaAmbientBackdropState extends State<CinemaAmbientBackdrop>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 14),
      value: 0.25,
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final disableMotion =
        MediaQuery.disableAnimationsOf(context) || _isTestEnvironment();
    if (disableMotion) {
      if (_controller.isAnimating) _controller.stop();
    } else if (!_controller.isAnimating) {
      _controller.repeat();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Stack(
      fit: StackFit.expand,
      children: [
        RepaintBoundary(
          child: AnimatedBuilder(
            animation: _controller,
            builder: (context, _) => CustomPaint(
              painter: CinemaBackdropPainter(
                phase: _controller.value,
                isDark: isDark,
              ),
            ),
          ),
        ),
        widget.child,
      ],
    );
  }
}

/// Paints crisp translucent aqua-caustic silk ribbons without distracting footer circles.
class CinemaBackdropPainter extends CustomPainter {
  const CinemaBackdropPainter({required this.phase, required this.isDark});

  final double phase;
  final bool isDark;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final bgPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: isDark
            ? const [Color(0xFF061222), Color(0xFF0A1D36), Color(0xFF071426)]
            : const [Color(0xFFF4FAFF), Color(0xFFEAF5FF), Color(0xFFF9FCFF)],
      ).createShader(rect);
    canvas.drawRect(rect, bgPaint);

    final angle = phase * 2 * math.pi;
    _drawRadialCaustic(
      canvas,
      Offset(
        size.width * (0.20 + 0.07 * math.sin(angle)),
        size.height * (0.14 + 0.04 * math.cos(angle)),
      ),
      size.width * 0.62,
      isDark ? const Color(0x300EA5E9) : const Color(0x3D7DD3FC),
    );
    _drawRadialCaustic(
      canvas,
      Offset(
        size.width * (0.84 - 0.06 * math.cos(angle)),
        size.height * (0.48 + 0.04 * math.sin(angle)),
      ),
      size.width * 0.54,
      isDark ? const Color(0x2406B6D4) : const Color(0x2838BDF8),
    );

    _drawSilkRibbon(
      canvas,
      size,
      baseY: size.height * 0.28,
      angle: angle,
      amp: 15,
      strokeWidth: 1.5,
      color: isDark ? const Color(0x3338BDF8) : const Color(0x380EA5E9),
    );
    _drawSilkRibbon(
      canvas,
      size,
      baseY: size.height * 0.34,
      angle: -angle * 0.85 + 1.1,
      amp: 11,
      strokeWidth: 1.1,
      color: isDark ? const Color(0x247DD3FC) : const Color(0x2E06B6D4),
    );

    // Subtle anamorphic optical streak near upper stage
    final streakY = size.height * (0.18 + 0.025 * math.sin(angle));
    final streakRect = Rect.fromLTWH(0, streakY - 12, size.width, 24);
    final streakPaint = Paint()
      ..shader = LinearGradient(
        colors: [
          Colors.transparent,
          isDark ? const Color(0x2438BDF8) : const Color(0x2606B6D4),
          isDark ? const Color(0x3BE0F2FE) : const Color(0x52FFFFFF),
          isDark ? const Color(0x2438BDF8) : const Color(0x2606B6D4),
          Colors.transparent,
        ],
      ).createShader(streakRect);
    canvas.drawRect(streakRect, streakPaint);
  }

  void _drawSilkRibbon(
    Canvas canvas,
    Size size, {
    required double baseY,
    required double angle,
    required double amp,
    required double strokeWidth,
    required Color color,
  }) {
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..color = color;
    final path = Path();
    for (var x = 0.0; x <= size.width; x += 12) {
      final t = (x / math.max(1.0, size.width)) * 2 * math.pi + angle;
      final y = baseY + math.sin(t) * amp + math.cos(t * 1.6) * (amp * 0.45);
      if (x == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    }
    canvas.drawPath(path, paint);
  }

  void _drawRadialCaustic(
    Canvas canvas,
    Offset center,
    double radius,
    Color color,
  ) {
    final paint = Paint()
      ..shader = RadialGradient(
        colors: [color, Colors.transparent],
      ).createShader(Rect.fromCircle(center: center, radius: radius));
    canvas.drawCircle(center, radius, paint);
  }

  @override
  bool shouldRepaint(covariant CinemaBackdropPainter oldDelegate) =>
      oldDelegate.phase != phase || oldDelegate.isDark != isDark;
}

/// Interactive Matrix4 3D perspective card with spring-back Ticker and dispose safety.
class Spatial3DCard extends StatefulWidget {
  const Spatial3DCard({
    super.key,
    required this.child,
    this.borderRadius = const BorderRadius.all(Radius.circular(20)),
    this.onTap,
    this.padding,
    this.backgroundColor,
    this.borderColor,
    this.maxTiltRadians = 0.085,
  });

  final Widget child;
  final BorderRadius borderRadius;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry? padding;
  final Color? backgroundColor;
  final Color? borderColor;
  final double maxTiltRadians;

  @override
  State<Spatial3DCard> createState() => _Spatial3DCardState();
}

class _Spatial3DCardState extends State<Spatial3DCard>
    with SingleTickerProviderStateMixin {
  late final AnimationController _springController;
  double _nx = 0;
  double _ny = 0;
  double _springStartNx = 0;
  double _springStartNy = 0;
  bool _pressed = false;

  @override
  void initState() {
    super.initState();
    _springController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 280),
    )..addListener(_onSpringTick);
  }

  void _onSpringTick() {
    if (!mounted) return;
    final t = Curves.easeOutBack.transform(_springController.value);
    setState(() {
      _nx = lerpDouble(_springStartNx, 0, t) ?? 0;
      _ny = lerpDouble(_springStartNy, 0, t) ?? 0;
    });
  }

  @override
  void dispose() {
    _springController.removeListener(_onSpringTick);
    _springController.dispose();
    super.dispose();
  }

  void _updateFromLocal(Offset localPosition, Size size) {
    if (!mounted || size.width <= 0 || size.height <= 0) return;
    if (_springController.isAnimating) _springController.stop();
    final dx = ((localPosition.dx / size.width) - 0.5) * 2;
    final dy = ((localPosition.dy / size.height) - 0.5) * 2;
    setState(() {
      _nx = dx.clamp(-1.0, 1.0);
      _ny = dy.clamp(-1.0, 1.0);
    });
  }

  void _resetTilt() {
    if (!mounted) return;
    if (!_pressed && _nx == 0 && _ny == 0) return;
    _pressed = false;
    if (_isTestEnvironment() || MediaQuery.disableAnimationsOf(context)) {
      setState(() {
        _nx = 0;
        _ny = 0;
      });
      return;
    }
    _springStartNx = _nx;
    _springStartNy = _ny;
    _springController.forward(from: 0);
  }

  @override
  Widget build(BuildContext context) {
    final disableMotion = MediaQuery.disableAnimationsOf(context);
    final tiltX = disableMotion ? 0.0 : -_ny * widget.maxTiltRadians;
    final tiltY = disableMotion ? 0.0 : _nx * widget.maxTiltRadians;
    final matrix = Matrix4.identity()
      ..setEntry(3, 2, 0.0014)
      ..rotateX(tiltX)
      ..rotateY(tiltY);

    return Listener(
      behavior: HitTestBehavior.translucent,
      onPointerDown: (ev) {
        if (!mounted) return;
        HapticFeedback.selectionClick();
        final box = context.findRenderObject() as RenderBox?;
        _pressed = true;
        if (box != null && box.attached && box.hasSize) {
          _updateFromLocal(box.globalToLocal(ev.position), box.size);
        } else {
          setState(() {});
        }
      },
      onPointerMove: (ev) {
        if (!mounted) return;
        final box = context.findRenderObject() as RenderBox?;
        if (box != null && box.attached && box.hasSize) {
          _updateFromLocal(box.globalToLocal(ev.position), box.size);
        }
      },
      onPointerUp: (_) => _resetTilt(),
      onPointerCancel: (_) => _resetTilt(),
      child: RepaintBoundary(
        child: Transform(
          transform: matrix,
          alignment: Alignment.center,
          child: DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: widget.borderRadius,
              color:
                  widget.backgroundColor ?? FilmLabTheme.glassSurface(context),
              border: Border.all(
                color: widget.borderColor ?? FilmLabTheme.glassBorder(context),
                width: 1.1,
              ),
              boxShadow: FilmLabTheme.glassShadow(
                context,
                offsetDelta: Offset(-_nx * 4, -_ny * 3),
              ),
            ),
            child: AnimatedScale(
              scale: _pressed ? 0.986 : 1.0,
              duration: const Duration(milliseconds: 110),
              child: ClipRRect(
                borderRadius: widget.borderRadius,
                child: Stack(
                  children: [
                    Material(
                      type: MaterialType.transparency,
                      child: InkWell(
                        onTap: widget.onTap,
                        borderRadius: widget.borderRadius,
                        child: Padding(
                          padding: widget.padding ?? EdgeInsets.zero,
                          child: widget.child,
                        ),
                      ),
                    ),
                    Positioned.fill(
                      child: IgnorePointer(
                        child: AnimatedOpacity(
                          opacity: _pressed ? 0.95 : 0.35,
                          duration: const Duration(milliseconds: 160),
                          child: DecoratedBox(
                            decoration: BoxDecoration(
                              gradient: LinearGradient(
                                begin: Alignment(
                                    -0.9 + _nx * 0.5, -0.9 + _ny * 0.5),
                                end: Alignment(
                                    0.9 + _nx * 0.5, 0.9 + _ny * 0.5),
                                stops: const [0.0, 0.44, 0.54, 1.0],
                                colors: const [
                                  Colors.transparent,
                                  Color(0x0DFFFFFF),
                                  Color(0x3DFFFFFF),
                                  Colors.transparent,
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Reusable frosted glass modal bottom sheet with drag handle & keyboard safety.
class CinemaModalSheet {
  static Future<T?> show<T>(
    BuildContext context, {
    required WidgetBuilder builder,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return showModalBottomSheet<T>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        final maxH = MediaQuery.sizeOf(ctx).height * 0.88;
        final insetBottom = MediaQuery.viewInsetsOf(ctx).bottom;
        return SafeArea(
          top: false,
          child: Padding(
            padding: EdgeInsets.only(bottom: insetBottom),
            child: ClipRRect(
              borderRadius:
                  const BorderRadius.vertical(top: Radius.circular(28)),
              child: BackdropFilter(
                filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
                child: ConstrainedBox(
                  constraints: BoxConstraints(maxHeight: maxH),
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: isDark
                          ? const Color(0xEB0A1B30)
                          : const Color(0xF7FFFFFF),
                      borderRadius: const BorderRadius.vertical(
                        top: Radius.circular(28),
                      ),
                      border: Border(
                        top: BorderSide(
                          color: isDark
                              ? const Color(0x7338BDF8)
                              : const Color(0xFFBAE6FD),
                          width: 1.2,
                        ),
                      ),
                    ),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const SizedBox(height: 10),
                        Container(
                          width: 40,
                          height: 4,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(999),
                            color: isDark
                                ? const Color(0x667DD3FC)
                                : const Color(0x660284C7),
                          ),
                        ),
                        const SizedBox(height: 6),
                        Flexible(child: builder(ctx)),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

/// Pulsing aqua beacon for active darkroom timeline steps.
class CinemaPulseBeacon extends StatefulWidget {
  const CinemaPulseBeacon({super.key, this.color = FilmLabTheme.skyBlue});

  final Color color;

  @override
  State<CinemaPulseBeacon> createState() => _CinemaPulseBeaconState();
}

class _CinemaPulseBeaconState extends State<CinemaPulseBeacon>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
      value: 0.4,
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final disableMotion =
        MediaQuery.disableAnimationsOf(context) || _isTestEnvironment();
    if (disableMotion) {
      if (_controller.isAnimating) _controller.stop();
    } else if (!_controller.isAnimating) {
      _controller.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        final t = _controller.value;
        return Container(
          width: 9,
          height: 9,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: widget.color,
            boxShadow: [
              BoxShadow(
                color: widget.color.withAlpha((110 + t * 110).round()),
                blurRadius: 6 + t * 6,
                spreadRadius: 1 + t * 1.5,
              ),
            ],
          ),
        );
      },
    );
  }
}

/// Spring fade + rise + micro-scale entrance transition.
class StaggeredCinemaReveal extends StatelessWidget {
  const StaggeredCinemaReveal({
    super.key,
    required this.child,
    this.index = 0,
  });

  final Widget child;
  final int index;

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.disableAnimationsOf(context) || _isTestEnvironment()) {
      return child;
    }
    final delayFraction = math.min(index * 0.08, 0.4);
    final durationMs = (260 + math.min(index * 45, 220)).toInt();
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: Duration(milliseconds: durationMs),
      curve: Interval(delayFraction, 1.0, curve: Curves.easeOutCubic),
      builder: (context, t, builtChild) => Opacity(
        opacity: t,
        child: Transform.translate(
          offset: Offset(0, (1 - t) * 14),
          child: Transform.scale(
            scale: 0.97 + 0.03 * t,
            child: builtChild,
          ),
        ),
      ),
      child: child,
    );
  }
}

/// Floating frosted-glass bottom dock with sliding luminous aqua indicator.
class FloatingGlassNavCapsule extends StatelessWidget {
  const FloatingGlassNavCapsule({
    super.key,
    required this.selectedIndex,
    required this.onSelected,
    required this.items,
  });

  final int selectedIndex;
  final ValueChanged<int> onSelected;
  final List<FloatingNavItem> items;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(28),
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
            child: Container(
              height: 66,
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
              decoration: BoxDecoration(
                color: isDark
                    ? const Color(0xD40A192E)
                    : const Color(0xF0FFFFFF),
                borderRadius: BorderRadius.circular(28),
                border: Border.all(
                  color: isDark
                      ? const Color(0x667DD3FC)
                      : const Color(0xFFBAE6FD),
                  width: 1.2,
                ),
                boxShadow: [
                  BoxShadow(
                    color: isDark
                        ? const Color(0x7A020A16)
                        : const Color(0x280284C7),
                    blurRadius: 24,
                    offset: const Offset(0, 10),
                  ),
                ],
              ),
              child: LayoutBuilder(
                builder: (context, constraints) {
                  final itemWidth = constraints.maxWidth / items.length;
                  return Stack(
                    children: [
                      AnimatedPositioned(
                        duration: const Duration(milliseconds: 240),
                        curve: Curves.easeOutCubic,
                        left: selectedIndex * itemWidth,
                        top: 0,
                        bottom: 0,
                        width: itemWidth,
                        child: Container(
                          margin: const EdgeInsets.symmetric(horizontal: 2),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(22),
                            gradient: LinearGradient(
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                              colors: isDark
                                  ? const [
                                      Color(0x520284C7),
                                      Color(0x4206B6D4),
                                    ]
                                  : const [
                                      Color(0x2B0284C7),
                                      Color(0x2606B6D4),
                                    ],
                            ),
                            border: Border.all(
                              color: isDark
                                  ? const Color(0x7338BDF8)
                                  : const Color(0x660EA5E9),
                            ),
                          ),
                        ),
                      ),
                      Row(
                        children: [
                          for (var i = 0; i < items.length; i++)
                            Expanded(
                              child: InkWell(
                                borderRadius: BorderRadius.circular(22),
                                onTap: () {
                                  HapticFeedback.selectionClick();
                                  onSelected(i);
                                },
                                child: Column(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    Icon(
                                      i == selectedIndex
                                          ? items[i].activeIcon
                                          : items[i].icon,
                                      size: 21,
                                      color: i == selectedIndex
                                          ? Theme.of(context)
                                              .colorScheme
                                              .primary
                                          : Theme.of(context)
                                              .colorScheme
                                              .onSurface
                                              .withAlpha(176),
                                    ),
                                    const SizedBox(height: 3),
                                    Text(
                                      items[i].label,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      softWrap: false,
                                      style: TextStyle(
                                        fontSize: 11,
                                        fontWeight: i == selectedIndex
                                            ? FontWeight.w700
                                            : FontWeight.w500,
                                        color: i == selectedIndex
                                            ? Theme.of(context)
                                                .colorScheme
                                                .primary
                                            : Theme.of(context)
                                                .colorScheme
                                                .onSurface
                                                .withAlpha(188),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                        ],
                      ),
                    ],
                  );
                },
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class FloatingNavItem {
  const FloatingNavItem({
    required this.icon,
    required this.activeIcon,
    required this.label,
  });

  final IconData icon;
  final IconData activeIcon;
  final String label;
}

/// Frosted pill badge for photography overlays & optical HUD labels.
class CinemaGlassBadge extends StatelessWidget {
  const CinemaGlassBadge({
    super.key,
    required this.label,
    this.icon,
    this.accent,
  });

  final String label;
  final IconData? icon;
  final Color? accent;

  @override
  Widget build(BuildContext context) {
    final color = accent ?? Theme.of(context).colorScheme.primary;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(999),
        color: const Color(0xB8071426),
        border: Border.all(color: const Color(0x667DD3FC)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(
              icon,
              size: 13,
              color: color == FilmLabTheme.oceanBlue
                  ? FilmLabTheme.skyBlue
                  : color,
            ),
            const SizedBox(width: 5),
          ],
          Text(
            label,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 11,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}
