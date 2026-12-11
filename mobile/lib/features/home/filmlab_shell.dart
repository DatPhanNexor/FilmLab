import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../app/app_state.dart';
import '../../core/config/app_config.dart';
import '../../core/config/mobile_assets.dart';
import '../../core/theme/filmlab_cinema_fx.dart';
import '../../core/theme/filmlab_theme.dart';
import '../../l10n/app_strings.dart';
import 'filmlab_sandbox_data.dart';
import 'filmlab_sheets.dart';

const _authCallbackChannel = MethodChannel('dev.filmlab/auth_callback');

class FilmLabShell extends ConsumerStatefulWidget {
  const FilmLabShell({super.key, this.autoFetch = true});

  final bool autoFetch;

  @override
  ConsumerState<FilmLabShell> createState() => _FilmLabShellState();
}

class _FilmLabShellState extends ConsumerState<FilmLabShell> {
  int _tabIndex = 0;
  int _activeStageIndex = 2;
  bool _loadingLabs = false;
  bool _isOfflineSandbox = false;
  String _selectedCity = '';
  String _labSearchQuery = '';
  String _gearSearchQuery = '';
  String _selectedGearCategory = '';
  List<Map<String, dynamic>> _labs = const [];
  List<Map<String, dynamic>> _orders = const [];
  List<Map<String, dynamic>> _scans = const [];
  List<Map<String, dynamic>> _notifications = const [];
  List<Map<String, dynamic>> _payments = const [];
  List<Map<String, dynamic>> _shipments = const [];
  List<Map<String, dynamic>> _listings = const [];
  List<Map<String, dynamic>> _articles = const [];
  List<Map<String, dynamic>> _kgEntities = const [];
  List<Map<String, dynamic>> _recommendedLabs = const [];
  final Set<String> _compareIds = <String>{};
  final Set<String> _registeredEventIds = <String>{};
  String _recFormat = '35mm';
  String _recProcess = 'C-41';
  final List<Map<String, String>> _aiMessages = [];
  Map<String, dynamic>? _selectedKgEntity;
  bool _loadingAi = false;
  bool _cvConsentGranted = false;
  String? _cvResult;

  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _aiController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _initDeepLinkListener();
    if (widget.autoFetch) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _refreshLabs());
    }
  }

  Future<void> _initDeepLinkListener() async {
    _authCallbackChannel.setMethodCallHandler((call) async {
      if (call.method == 'onAuthCallbackUri' && call.arguments is String) {
        await _handleAuthCallbackString(call.arguments as String);
      }
    });
    try {
      final initialUri = await _authCallbackChannel
          .invokeMethod<String>('getInitialAuthCallbackUri');
      if (initialUri != null && initialUri.isNotEmpty) {
        await _handleAuthCallbackString(initialUri);
      }
    } on MissingPluginException {
      // Expected inside non-Android desktop tests
    } on PlatformException {
      // Ignore transient platform channel unavailable
    }
  }

  Future<void> _handleAuthCallbackString(String rawUri) async {
    try {
      final api = ref.read(apiClientProvider);
      final profile = await api.completeAuthCallbackUri(Uri.parse(rawUri));
      if (profile == null || !mounted) return;
      final email = profile['email'] as String?;
      await _hydrateAuthenticatedData(email);
    } catch (_) {
      if (!mounted) return;
      final s = ref.read(stringsProvider);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(s.authCallbackError)),
      );
    }
  }

  Future<void> _hydrateAuthenticatedData(String? email) async {
    final api = ref.read(apiClientProvider);
    final orders = await api.fetchMyOrders();
    final scans =
        await api.fetchMyArchive().catchError((_) => <Map<String, dynamic>>[]);
    final notifs = await api
        .fetchMyNotifications()
        .catchError((_) => <Map<String, dynamic>>[]);
    final payments =
        await api.fetchMyPayments().catchError((_) => <Map<String, dynamic>>[]);
    final shipments = await api
        .fetchMyShipments()
        .catchError((_) => <Map<String, dynamic>>[]);
    if (!mounted) return;
    ref.read(currentUserEmailProvider.notifier).state = email;
    setState(() {
      _orders = orders;
      _scans = scans;
      _notifications = notifs;
      _payments = payments;
      _shipments = shipments;
    });
  }

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _aiController.dispose();
    super.dispose();
  }

  Future<void> _refreshLabs() async {
    if (!mounted) return;
    setState(() => _loadingLabs = true);
    try {
      final api = ref.read(apiClientProvider);
      final labs = await api.fetchApprovedLabs(
          city: _selectedCity.isEmpty ? null : _selectedCity);
      final listings = await api
          .fetchMarketplaceListings()
          .catchError((_) => <Map<String, dynamic>>[]);
      final articles = await api
          .fetchCommunityArticles()
          .catchError((_) => <Map<String, dynamic>>[]);
      final kg = await api
          .fetchKnowledgeGraph()
          .catchError((_) => <String, dynamic>{});
      final kgEntities = ((kg['entities'] as List<dynamic>?) ?? const [])
          .cast<Map<String, dynamic>>();
      if (!mounted) return;
      setState(() {
        _labs = labs.isNotEmpty ? labs : FilmLabSandboxData.sampleLabs();
        _listings = listings.isNotEmpty
            ? listings
            : FilmLabSandboxData.sampleListings();
        _articles = articles.isNotEmpty
            ? articles
            : FilmLabSandboxData.sampleArticles();
        _kgEntities = kgEntities.isNotEmpty
            ? kgEntities
            : FilmLabSandboxData.sampleKnowledgeEntities();
        _isOfflineSandbox = labs.isEmpty;
        _loadingLabs = false;
      });
    } catch (_) {
      if (!mounted) return;
      final sampleLabs = FilmLabSandboxData.sampleLabs();
      final filtered = _selectedCity.isEmpty
          ? sampleLabs
          : sampleLabs
              .where((l) => '${l['city'] ?? ''}' == _selectedCity)
              .toList();
      setState(() {
        _labs = filtered;
        if (_listings.isEmpty) _listings = FilmLabSandboxData.sampleListings();
        if (_articles.isEmpty) _articles = FilmLabSandboxData.sampleArticles();
        if (_kgEntities.isEmpty) {
          _kgEntities = FilmLabSandboxData.sampleKnowledgeEntities();
        }
        _isOfflineSandbox = true;
        _loadingLabs = false;
      });
    }
  }

  Future<void> _signIn() async {
    final s = ref.read(stringsProvider);
    final email = _emailController.text.trim();
    if (!email.contains('@') || email.length < 5) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(s.invalidEmailError)),
      );
      return;
    }
    try {
      final api = ref.read(apiClientProvider);
      final password = _passwordController.text;
      if (AppConfig.isSupabaseConfigured) {
        await api.signInWithSupabasePassword(email, password);
      } else {
        await api.signInDev(email);
      }
      await _hydrateAuthenticatedData(email);
    } catch (_) {
      if (!mounted) return;
      // Offline / demo graceful auth fallback when backend container is offline
      ref.read(currentUserEmailProvider.notifier).state = email;
      setState(() {
        if (_scans.isEmpty) {
          _scans = FilmLabSandboxData.sampleArchiveRolls();
        }
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(s.sandboxBannerNote)),
      );
    }
  }

  Future<void> _askAi([String? quickPrompt]) async {
    final q = (quickPrompt ?? _aiController.text).trim();
    if (q.isEmpty) return;
    if (quickPrompt != null) _aiController.text = quickPrompt;
    setState(() => _loadingAi = true);
    try {
      final lang = ref.read(localeCodeProvider);
      final res =
          await ref.read(apiClientProvider).askAiAssistant(q, lang: lang);
      if (!mounted) return;
      final ans = (res['answer'] as String?) ?? '';
      setState(() {
        _aiMessages.insert(0, {'q': q, 'a': ans});
        _loadingAi = false;
      });
    } catch (_) {
      if (!mounted) return;
      final s = ref.read(stringsProvider);
      final fallback = FilmLabSandboxData.offlineRagReply(q, s.isVi);
      setState(() {
        _aiMessages.insert(0, {'q': q, 'a': fallback});
        _loadingAi = false;
      });
    }
  }

  Future<void> _runRecommender() async {
    final pool = _labs.isNotEmpty ? _labs : FilmLabSandboxData.sampleLabs();
    final candidates = pool
        .map((l) => {
              'labId': l['id'] ?? '',
              'name': l['name'] ?? '',
              'city': l['city'] ?? '',
              'supportedFormats': l['supportedFormats'] ?? const ['35mm'],
              'supportedProcesses': l['supportedProcesses'] ?? const ['C-41'],
              'ratingAvg': l['ratingAvg'] ?? 4.5,
              'minPriceVnd': l['minPriceVnd'] ?? 75000,
              'avgTurnaroundHours': l['avgTurnaroundHours'] ?? 48,
              'reviewCount': l['reviewCount'] ?? 10,
            })
        .toList();
    try {
      final res = await ref.read(apiClientProvider).recommendLabs(
            filmFormat: _recFormat,
            processType: _recProcess,
            candidates: candidates,
          );
      if (!mounted) return;
      final ranked = ((res['results'] as List<dynamic>?) ?? const [])
          .cast<Map<String, dynamic>>();
      setState(() => _recommendedLabs = ranked);
    } catch (_) {
      if (!mounted) return;
      final matched = pool.where((l) {
        final fmts = (l['supportedFormats'] as List? ?? const []).join(',');
        final procs = (l['supportedProcesses'] as List? ?? const []).join(',');
        return fmts.contains(_recFormat) && procs.contains(_recProcess);
      }).toList();
      final ranked = (matched.isNotEmpty ? matched : pool)
          .asMap()
          .entries
          .map((e) => {
                ...e.value,
                'matchScore': (98 - e.key * 5),
              })
          .toList();
      setState(() => _recommendedLabs = ranked);
    }
  }

  Future<void> _runCvDiagnostic(AppStrings s) async {
    if (!_cvConsentGranted) return;
    try {
      final res = await ref.read(apiClientProvider).assessScanQuality(
        assetId: 'sample-scan-001',
        aiConsent: true,
        sampleLuminanceValues: const [112, 126, 134, 142, 150],
      );
      if (!mounted) return;
      final heuristic = (res['heuristicMetrics'] ?? res['heuristicAnalysis'])
          as Map<dynamic, dynamic>?;
      final onnx = res['onnxModelInference'] as Map<dynamic, dynamic>?;
      setState(() {
        _cvResult =
            'Exposure: ${heuristic?['exposureAssessment'] ?? heuristic?['exposureStatus'] ?? res['methodology'] ?? 'Heuristic'} · Mean: ${heuristic?['meanLuminance'] ?? '-'} · ONNX: ${onnx?['status'] ?? 'NOT_EVALUATED'}';
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _cvResult = s.isVi
            ? 'Heuristic Preview: Bụi/xước thấp (94/100) · Histogram cân bằng (+0.1 EV) · Độ sắc nét hạt tốt · Cân bằng trắng ấm nhẹ.'
            : 'Heuristic Preview: Low dust/scratches (94/100) · Balanced histogram (+0.1 EV) · Clean grain acutance · Slight warm balance.';
      });
    }
  }

  Future<void> _openLabBooking(Map<String, dynamic> lab, AppStrings s) async {
    Map<String, dynamic> detail = lab;
    try {
      final id = lab['id']?.toString();
      if (id != null && id.isNotEmpty) {
        final fetched = await ref.read(apiClientProvider).fetchLabById(id);
        if (fetched.isNotEmpty) detail = fetched;
      }
    } catch (_) {
      // Keep summary card data
    }
    if (!mounted) return;
    await FilmLabSheets.showBookingSheet(
      context,
      lab: detail,
      s: s,
      onSubmitOrder: ({
        required lab,
        required serviceId,
        required filmStock,
        required format,
        required process,
        required highResTiff,
        required printSet,
        required quantity,
        required deliveryMethod,
        required pickupAddress,
        required estimatedTotalVnd,
      }) async {
        Map<String, dynamic> created;
        try {
          created = await ref.read(apiClientProvider).createOrder(
                labId: '${lab['id'] ?? ''}',
                labServiceId: serviceId,
                filmStock: filmStock,
                quantity: quantity,
                deliveryMethod: deliveryMethod,
                pickupAddress: pickupAddress,
                notes: '$format $process ${highResTiff ? 'TIFF' : 'JPG'}',
              );
        } catch (_) {
          created = {
            'id': 'sbx-ord-${DateTime.now().millisecondsSinceEpoch}',
            'orderCode':
                'FL-SBX-${DateTime.now().millisecondsSinceEpoch.toString().substring(7)}',
            'labId': '${lab['id'] ?? '11111111-1111-4111-8111-111111111101'}',
            'labNameSnapshot': '${lab['name'] ?? s.fallbackLabTitle}',
            'status': 'PENDING',
            'stageIndex': 0,
            'deliveryMethod': deliveryMethod,
            'pickupAddress': pickupAddress,
            'trackingCode':
                deliveryMethod == 'PICKUP' ? 'AHM-SBX-8492' : 'DROP-LAB',
            'totalAmountVnd': estimatedTotalVnd,
          };
        }
        if (!mounted) return;
        setState(() {
          _orders = [created, ..._orders];
          _tabIndex = 1;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(s.bookSuccess)),
        );
      },
    );
  }

  Future<void> _openOrderSheet(Map<String, dynamic> order, AppStrings s) async {
    final orderId = '${order['id'] ?? ''}';
    List<Map<String, dynamic>> jobs = const [];
    if (orderId.isNotEmpty && !orderId.startsWith('sbx-')) {
      jobs = await ref
          .read(apiClientProvider)
          .fetchOrderWorkflow(orderId)
          .catchError((_) => <Map<String, dynamic>>[]);
    }
    if (!mounted) return;
    await FilmLabSheets.showOrderDetailSheet(
      context,
      order: order,
      jobs: jobs,
      s: s,
      onOrderUpdated: (updated) {
        if (!mounted) return;
        setState(() {
          _orders = _orders
              .map((o) => '${o['id']}' == '${updated['id']}' ? updated : o)
              .toList();
          final idx = updated['stageIndex'];
          if (idx is int) _activeStageIndex = idx;
        });
      },
      onPayVnPay: (ord) async {
        final labId =
            '${ord['labId'] ?? '11111111-1111-4111-8111-111111111101'}';
        final amountVnd = (ord['totalAmountVnd'] as num?)?.toInt() ?? 85000;
        Map<String, dynamic> checkout;
        try {
          checkout = await ref.read(apiClientProvider).createVnPayCheckoutUrl(
                orderId: '${ord['id']}',
                labId: labId,
                amountVnd: amountVnd,
                locale: ref.read(localeCodeProvider) == 'en' ? 'en' : 'vn',
              );
        } catch (_) {
          checkout = {
            'disclosure': s.sandboxNotice,
            'paymentUrl':
                'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_Amount=${amountVnd * 100}&vnp_TxnRef=SBXDEMO',
            'providerRef': 'FLVNP-SBX-${DateTime.now().second}',
          };
        }
        if (!mounted) return;
        setState(() {
          _payments = [
            {
              'providerRef': checkout['txnRef'] ?? 'FLVNP-SBX',
              'status': 'PAID_SANDBOX',
              'amountVnd': amountVnd,
            },
            ..._payments,
          ];
        });
        await showDialog<void>(
          context: context,
          builder: (dlgCtx) => AlertDialog(
            title: Text(s.vnpayReadyTitle),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${checkout['disclosure'] ?? s.sandboxNotice}',
                  style: Theme.of(dlgCtx).textTheme.bodySmall,
                ),
                const SizedBox(height: 8),
                SelectableText(
                  '${checkout['paymentUrl'] ?? ''}',
                  style: const TextStyle(fontSize: 12),
                ),
              ],
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(dlgCtx).pop(),
                child: Text(s.closeLabel),
              ),
            ],
          ),
        );
      },
      onCancelOrder: (ord) async {
        try {
          await ref.read(apiClientProvider).cancelOrder('${ord['id']}');
        } catch (_) {
          // Allow Sandbox cancel locally
        }
        if (!mounted) return;
        setState(() {
          _orders = _orders
              .map((o) => '${o['id']}' == '${ord['id']}'
                  ? {...o, 'status': 'CANCELLED'}
                  : o)
              .toList();
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(s.orderCancelled)),
        );
      },
      onSubmitReview: (ord, rating, comment) async {
        try {
          await ref.read(apiClientProvider).createReview(
                labId: '${ord['labId'] ?? ''}',
                orderId: '${ord['id'] ?? ''}',
                rating: rating,
                comment: comment,
              );
        } catch (_) {
          // Store locally in Sandbox mode
        }
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(s.reviewSubmitted)),
        );
      },
    );
  }

  Future<void> _openArchiveGallery(AppStrings s) {
    final rolls =
        _scans.isNotEmpty ? _scans : FilmLabSandboxData.sampleArchiveRolls();
    return FilmLabSheets.showDigitalArchiveSheet(
      context,
      rolls: rolls,
      s: s,
      onDownloadSigned: (fileName) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(s.signedUrlReady(fileName))),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(stringsProvider);
    final lang = ref.watch(localeCodeProvider);
    final themeMode = ref.watch(themeModeProvider);
    final userEmail = ref.watch(currentUserEmailProvider);

    final tabs = [
      _buildLabsTab(s),
      _buildOrdersTab(s),
      _buildExploreTab(s),
      _buildAiTab(s),
      _buildAccountTab(s, userEmail, themeMode),
    ];

    return Scaffold(
      extendBody: true,
      appBar: AppBar(
        flexibleSpace: ClipRect(
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 12, sigmaY: 12),
            child: const SizedBox.expand(),
          ),
        ),
        title: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 28,
              height: 28,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(9),
                gradient: FilmLabTheme.oceanGradient,
              ),
              child: const Icon(Icons.camera_outlined,
                  size: 16, color: Colors.white),
            ),
            const SizedBox(width: 9),
            Text(s.appTitle,
                style: const TextStyle(fontWeight: FontWeight.bold)),
          ],
        ),
        actions: [
          TextButton(
            key: const Key('lang-switcher'),
            onPressed: () {
              ref
                  .read(localeCodeProvider.notifier)
                  .setLocale(lang == 'vi' ? 'en' : 'vi');
            },
            child: Tooltip(
              message: s.switchLanguageHint,
              child: Text(lang.toUpperCase(),
                  style: const TextStyle(fontWeight: FontWeight.bold)),
            ),
          ),
          IconButton(
            key: const Key('theme-switcher'),
            tooltip: '${s.themeLight} / ${s.themeDark} / ${s.themeSystem}',
            icon: Icon(
              themeMode == ThemeMode.dark
                  ? Icons.dark_mode
                  : themeMode == ThemeMode.light
                      ? Icons.light_mode
                      : Icons.contrast,
            ),
            onPressed: () {
              final next = themeMode == ThemeMode.light
                  ? ThemeMode.dark
                  : themeMode == ThemeMode.dark
                      ? ThemeMode.system
                      : ThemeMode.light;
              ref.read(themeModeProvider.notifier).setThemeMode(next);
            },
          ),
        ],
      ),
      body: CinemaAmbientBackdrop(
        child: AnimatedSwitcher(
          duration: const Duration(milliseconds: 220),
          switchInCurve: Curves.easeOutCubic,
          child: KeyedSubtree(
            key: ValueKey(_tabIndex),
            child: tabs[_tabIndex],
          ),
        ),
      ),
      bottomNavigationBar: FloatingGlassNavCapsule(
        selectedIndex: _tabIndex,
        onSelected: (i) => setState(() => _tabIndex = i),
        items: [
          FloatingNavItem(
            icon: Icons.camera_roll_outlined,
            activeIcon: Icons.camera_roll,
            label: s.navLabs,
          ),
          FloatingNavItem(
            icon: Icons.receipt_long_outlined,
            activeIcon: Icons.receipt_long,
            label: s.navOrders,
          ),
          FloatingNavItem(
            icon: Icons.explore_outlined,
            activeIcon: Icons.explore,
            label: s.navExplore,
          ),
          FloatingNavItem(
            icon: Icons.auto_awesome_outlined,
            activeIcon: Icons.auto_awesome,
            label: s.navAi,
          ),
          FloatingNavItem(
            icon: Icons.person_outline,
            activeIcon: Icons.person,
            label: s.navAccount,
          ),
        ],
      ),
    );
  }

  Widget _buildLabsTab(AppStrings s) {
    final query = _labSearchQuery.trim().toLowerCase();
    final filteredLabs = query.isEmpty
        ? _labs
        : _labs.where((l) {
            final hay = [
              l['name'],
              l['city'],
              ...(l['supportedFormats'] as List? ?? const []),
              ...(l['supportedProcesses'] as List? ?? const []),
            ].join(' ').toLowerCase();
            return hay.contains(query);
          }).toList();

    return ListView(
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 140),
      children: [
        StaggeredCinemaReveal(
          index: 0,
          child: Spatial3DCard(
            borderRadius: BorderRadius.circular(22),
            child: CinemaPhotoFrame(
              asset: MobileAssets.heroCinema,
              aspectRatio: 16 / 9,
              borderRadius: BorderRadius.circular(22),
              topLeftBadge: CinemaGlassBadge(
                icon: Icons.camera_outlined,
                label: s.heroSpecBadge,
              ),
              bottomOverlay: Text(
                s.heroBannerCaption,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 14),
        Text(
          s.discoverHeadline,
          style: Theme.of(context)
              .textTheme
              .titleLarge
              ?.copyWith(fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 4),
        Text(
          s.discoverSubtitle,
          style: Theme.of(context).textTheme.bodyMedium,
        ),
        const SizedBox(height: 10),
        TextField(
          decoration: InputDecoration(
            prefixIcon: const Icon(Icons.search_rounded),
            hintText: s.searchLabsHint,
            contentPadding:
                const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          ),
          onChanged: (v) => setState(() => _labSearchQuery = v),
        ),
        const SizedBox(height: 10),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            color: FilmLabTheme.glassSurface(context),
            border: Border.all(color: FilmLabTheme.glassBorder(context)),
          ),
          child: Row(
            children: [
              Expanded(
                child: SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      ChoiceChip(
                        label: Text(s.allCities),
                        selected: _selectedCity.isEmpty,
                        onSelected: (_) {
                          setState(() => _selectedCity = '');
                          if (widget.autoFetch) _refreshLabs();
                        },
                      ),
                      const SizedBox(width: 6),
                      ChoiceChip(
                        label: Text(s.cityHcmc),
                        selected: _selectedCity == 'Ho Chi Minh City',
                        onSelected: (_) {
                          setState(() => _selectedCity = 'Ho Chi Minh City');
                          if (widget.autoFetch) _refreshLabs();
                        },
                      ),
                      const SizedBox(width: 6),
                      ChoiceChip(
                        label: Text(s.cityHanoi),
                        selected: _selectedCity == 'Hanoi',
                        onSelected: (_) {
                          setState(() => _selectedCity = 'Hanoi');
                          if (widget.autoFetch) _refreshLabs();
                        },
                      ),
                    ],
                  ),
                ),
              ),
              IconButton(
                tooltip: s.refresh,
                onPressed: _loadingLabs ? null : _refreshLabs,
                icon: const Icon(Icons.refresh_rounded, size: 20),
              ),
            ],
          ),
        ),
        const SizedBox(height: 6),
        Text(
          _isOfflineSandbox
              ? '${s.straightLineDisclaimer} • ${s.sandboxBannerNote}'
              : s.straightLineDisclaimer,
          style: Theme.of(context).textTheme.bodySmall,
        ),
        const SizedBox(height: 12),
        if (_loadingLabs)
          const Center(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: CircularProgressIndicator(),
            ),
          ),
        if (!_loadingLabs && filteredLabs.isEmpty)
          Spatial3DCard(
            padding: const EdgeInsets.all(16),
            child: Text(s.labsEmpty),
          ),
        if (_compareIds.length >= 2)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: FilmLabTheme.oceanGradient,
                borderRadius: BorderRadius.circular(999),
              ),
              child: FilledButton.icon(
                style: FilledButton.styleFrom(
                  backgroundColor: Colors.transparent,
                  shadowColor: Colors.transparent,
                ),
                onPressed: () {
                  final chosen = _labs
                      .where((l) => _compareIds.contains('${l['id']}'))
                      .toList();
                  FilmLabSheets.showCompareSheet(
                    context,
                    labs: chosen,
                    s: s,
                    onBookLab: (lab) => _openLabBooking(lab, s),
                  );
                },
                icon: const Icon(Icons.compare_arrows, size: 18),
                label: Text(s.compareCountLabel(_compareIds.length),
                    style: const TextStyle(fontWeight: FontWeight.w700)),
              ),
            ),
          ),
        for (var i = 0; i < filteredLabs.length; i++)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: StaggeredCinemaReveal(
              index: i + 1,
              child: _buildLabCard(filteredLabs[i], i, s),
            ),
          ),
      ],
    );
  }

  Widget _buildLabCard(Map<String, dynamic> lab, int index, AppStrings s) {
    final labId = '${lab['id'] ?? ''}';
    final isSelected = _compareIds.contains(labId);
    final formats =
        (lab['supportedFormats'] as List<dynamic>? ?? const ['35mm'])
            .map((e) => '$e')
            .take(2)
            .join(' · ');
    final processes =
        (lab['supportedProcesses'] as List<dynamic>? ?? const ['C-41'])
            .map((e) => '$e')
            .take(3)
            .join(' · ');
    final distanceKm = lab['distanceKm'];
    final turnaround = lab['avgTurnaroundHours'] ?? 48;
    final asset =
        MobileAssets.labThumbnails[index % MobileAssets.labThumbnails.length];

    return Spatial3DCard(
      onTap: () => _openLabBooking(lab, s),
      padding: const EdgeInsets.all(12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CinemaPhotoFrame(
            asset: asset,
            width: 84,
            height: 92,
            borderRadius: BorderRadius.circular(14),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        (lab['name'] as String?) ?? s.fallbackLabTitle,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                            fontSize: 15, fontWeight: FontWeight.w700),
                      ),
                    ),
                    const SizedBox(width: 6),
                    CinemaGlassBadge(
                      label: '★ ${lab['ratingAvg'] ?? 0}',
                      accent: FilmLabTheme.skyBlue,
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  '${lab['city'] ?? ''}${distanceKm != null ? ' (~$distanceKm km)' : ''} • $formats · $processes',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.bodySmall,
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(8),
                        color: FilmLabTheme.oceanBlue.withAlpha(28),
                      ),
                      child: Text(
                        '$turnaround ${s.hoursShort}',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          fontFeatures: const [FontFeature.tabularFigures()],
                          color: Theme.of(context).colorScheme.primary,
                        ),
                      ),
                    ),
                    InkWell(
                      borderRadius: BorderRadius.circular(999),
                      onTap: () {
                        if (labId.isEmpty) return;
                        setState(() {
                          if (isSelected) {
                            _compareIds.remove(labId);
                          } else if (_compareIds.length < 3) {
                            _compareIds.add(labId);
                          }
                        });
                      },
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 6, vertical: 4),
                        child: Text(
                          isSelected ? s.compareSelected : s.compareAction,
                          style: TextStyle(
                            fontSize: 12,
                            color: Theme.of(context).colorScheme.primary,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ),
                    FilledButton.tonal(
                      style: FilledButton.styleFrom(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 10, vertical: 4),
                        minimumSize: Size.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                      onPressed: () => _openLabBooking(lab, s),
                      child: Text(s.bookFilmCta,
                          style: const TextStyle(fontSize: 11)),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildOrdersTab(AppStrings s) {
    final stages = s.pipelineStages;
    return ListView(
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 140),
      children: [
        StaggeredCinemaReveal(
          index: 0,
          child: Spatial3DCard(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    const Icon(Icons.theaters_outlined,
                        color: FilmLabTheme.oceanBlue),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        s.pipelineHeadline,
                        style: Theme.of(context)
                            .textTheme
                            .titleMedium
                            ?.copyWith(fontWeight: FontWeight.w700),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Align(
                  alignment: Alignment.centerLeft,
                  child: CinemaGlassBadge(
                    icon: Icons.local_shipping_outlined,
                    label: s.logisticsReadyBadge,
                    accent: FilmLabTheme.cyanGlow,
                  ),
                ),
                const SizedBox(height: 10),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(16),
                    color: const Color(0xFF071426),
                    border: Border.all(color: const Color(0x6638BDF8)),
                  ),
                  child: Column(
                    children: [
                      _filmSprocketRow(),
                      const SizedBox(height: 8),
                      SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        child: Row(
                          children: [
                            for (var i = 0; i < stages.length; i++) ...[
                              InkWell(
                                borderRadius: BorderRadius.circular(10),
                                onTap: () {
                                  HapticFeedback.selectionClick();
                                  setState(() => _activeStageIndex = i);
                                },
                                child: AnimatedContainer(
                                  duration: const Duration(milliseconds: 180),
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 10, vertical: 6),
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(10),
                                    gradient: i <= _activeStageIndex
                                        ? FilmLabTheme.oceanGradient
                                        : null,
                                    color: i <= _activeStageIndex
                                        ? null
                                        : const Color(0xFF0F2642),
                                    border: Border.all(
                                      color: i == _activeStageIndex
                                          ? Colors.white
                                          : i < _activeStageIndex
                                              ? const Color(0xAA7DD3FC)
                                              : const Color(0x337DD3FC),
                                    ),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      if (i == _activeStageIndex) ...[
                                        const CinemaPulseBeacon(
                                            color: Colors.white),
                                        const SizedBox(width: 6),
                                      ],
                                      Text(
                                        '${i + 1}. ${stages[i]}',
                                        style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 11,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                              if (i < stages.length - 1)
                                const Padding(
                                  padding: EdgeInsets.symmetric(horizontal: 4),
                                  child: Icon(Icons.chevron_right,
                                      size: 14, color: FilmLabTheme.skyBlue),
                                ),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: 8),
                      _filmSprocketRow(),
                    ],
                  ),
                ),
                if (_orders.isEmpty) ...[
                  const SizedBox(height: 12),
                  Text(s.ordersEmpty,
                      style: Theme.of(context).textTheme.bodyMedium),
                  const SizedBox(height: 14),
                  DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: FilmLabTheme.oceanGradient,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: FilledButton.icon(
                      style: FilledButton.styleFrom(
                        backgroundColor: Colors.transparent,
                        shadowColor: Colors.transparent,
                      ),
                      onPressed: () => setState(() => _tabIndex = 0),
                      icon: const Icon(Icons.explore_outlined, size: 18),
                      label: Text(s.exploreLabsCta,
                          style: const TextStyle(fontWeight: FontWeight.w700)),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        for (var i = 0; i < _orders.length; i++)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: StaggeredCinemaReveal(
              index: i + 1,
              child: Spatial3DCard(
                onTap: () => _openOrderSheet(_orders[i], s),
                child: ListTile(
                  title: Text('${_orders[i]['orderCode'] ?? _orders[i]['id']}',
                      style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text(
                      '${_orders[i]['labNameSnapshot'] ?? ''} • ${s.orderStatus(_orders[i]['status'])}'),
                  trailing: Text(
                    s.formatVnd(_orders[i]['totalAmountVnd']),
                    style: TextStyle(
                      fontWeight: FontWeight.w700,
                      fontFeatures: const [FontFeature.tabularFigures()],
                      color: Theme.of(context).colorScheme.primary,
                    ),
                  ),
                ),
              ),
            ),
          ),
        StaggeredCinemaReveal(
          index: _orders.length + 1,
          child: Spatial3DCard(
            onTap: () => _openArchiveGallery(s),
            padding: const EdgeInsets.all(14),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                CinemaPhotoFrame(
                  asset: MobileAssets.labNegatives,
                  width: 84,
                  height: 84,
                  borderRadius: BorderRadius.circular(14),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CinemaGlassBadge(
                        icon: Icons.lock_outline,
                        label: s.archiveExifPill,
                        accent: FilmLabTheme.skyBlue,
                      ),
                      const SizedBox(height: 6),
                      Text(
                        s.archiveSpotlightTitle,
                        style: const TextStyle(
                            fontSize: 14, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        s.archiveSpotlightBody,
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                      const SizedBox(height: 8),
                      FilledButton.tonalIcon(
                        onPressed: () => _openArchiveGallery(s),
                        icon:
                            const Icon(Icons.photo_library_outlined, size: 16),
                        label: Text(s.openArchiveAction),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _filmSprocketRow() {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        for (var i = 0; i < 12; i++)
          Container(
            width: 12,
            height: 5,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(2),
              color: const Color(0x557DD3FC),
            ),
          ),
      ],
    );
  }

  Widget _buildExploreTab(AppStrings s) {
    final q = _gearSearchQuery.trim().toLowerCase();
    final filteredListings = _listings.where((item) {
      final matchesCat = _selectedGearCategory.isEmpty ||
          '${item['category'] ?? ''}' == _selectedGearCategory;
      final matchesQ = q.isEmpty ||
          '${item['title'] ?? ''} ${item['category'] ?? ''}'
              .toLowerCase()
              .contains(q);
      return matchesCat && matchesQ;
    }).toList();

    return ListView(
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 140),
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                  '${s.marketplaceHeading} (${filteredListings.length})',
                  style: Theme.of(context)
                      .textTheme
                      .titleMedium
                      ?.copyWith(fontWeight: FontWeight.bold)),
            ),
            FilledButton.tonal(
              onPressed: () => FilmLabSheets.showCreateListingSheet(
                context,
                s: s,
                onCreateListing: ({
                  required title,
                  required category,
                  required priceVnd,
                  required condition,
                  required description,
                }) async {
                  Map<String, dynamic> created;
                  try {
                    created = await ref
                        .read(apiClientProvider)
                        .createMarketplaceListing(
                          title: title,
                          category: category,
                          priceVnd: priceVnd,
                          condition: condition,
                          description: description,
                        );
                  } catch (_) {
                    created = {
                      'id': 'sbx-gear-${DateTime.now().millisecondsSinceEpoch}',
                      'title': title,
                      'category': category,
                      'condition': condition,
                      'priceVnd': priceVnd,
                      'description': description,
                      'sellerName': ref.read(currentUserEmailProvider) ??
                          'FilmLab Photographer',
                      'sellerRating': 5.0,
                    };
                  }
                  if (!mounted) return;
                  setState(() => _listings = [created, ..._listings]);
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(s.listingCreatedMsg)),
                  );
                },
              ),
              child: Text(s.postGearCta),
            ),
          ],
        ),
        const SizedBox(height: 8),
        TextField(
          decoration: InputDecoration(
            prefixIcon: const Icon(Icons.search_rounded),
            hintText: s.searchGearHint,
            contentPadding:
                const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          ),
          onChanged: (v) => setState(() => _gearSearchQuery = v),
        ),
        const SizedBox(height: 8),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              ChoiceChip(
                label: Text(s.allCities),
                selected: _selectedGearCategory.isEmpty,
                onSelected: (_) => setState(() => _selectedGearCategory = ''),
              ),
              for (final cat in const [
                'CAMERA',
                'LENS',
                'FILM_ROLL',
                'ACCESSORY'
              ]) ...[
                const SizedBox(width: 6),
                ChoiceChip(
                  label: Text(s.categoryLabel(cat)),
                  selected: _selectedGearCategory == cat,
                  onSelected: (_) =>
                      setState(() => _selectedGearCategory = cat),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            color: FilmLabTheme.oceanBlue.withAlpha(22),
            border: Border.all(color: FilmLabTheme.skyBlue.withAlpha(110)),
          ),
          child: Row(
            children: [
              Icon(Icons.verified_outlined,
                  size: 16, color: Theme.of(context).colorScheme.primary),
              const SizedBox(width: 8),
              Expanded(
                child: Text(s.sandboxNotice,
                    style: Theme.of(context).textTheme.bodySmall),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (filteredListings.isEmpty)
          Spatial3DCard(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(s.editorialPreviewCaption,
                    style: Theme.of(context)
                        .textTheme
                        .titleMedium
                        ?.copyWith(fontWeight: FontWeight.bold)),
                const SizedBox(height: 10),
                SizedBox(
                  height: 128,
                  child: Row(
                    children: [
                      for (var i = 0;
                          i < MobileAssets.gearShowcases.length;
                          i++)
                        Expanded(
                          child: Padding(
                            padding: EdgeInsets.only(
                                right: i < MobileAssets.gearShowcases.length - 1
                                    ? 8
                                    : 0),
                            child: CinemaPhotoFrame(
                              asset: MobileAssets.gearShowcases[i],
                              height: 128,
                              borderRadius: BorderRadius.circular(14),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 8),
                Text(s.exploreEmpty,
                    style: Theme.of(context).textTheme.bodySmall),
              ],
            ),
          )
        else
          for (var i = 0; i < filteredListings.length; i++)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: StaggeredCinemaReveal(
                index: i,
                child: _buildGearCard(filteredListings[i], i, s),
              ),
            ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Text('${s.communityHeading} (${_articles.length})',
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.bold)),
            CinemaGlassBadge(
              icon: Icons.groups_outlined,
              label: s.communitySpotlightPill,
              accent: FilmLabTheme.skyBlue,
            ),
          ],
        ),
        const SizedBox(height: 8),
        for (var i = 0; i < _articles.length; i++)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: StaggeredCinemaReveal(
              index: i,
              child: _buildArticleCard(_articles[i], s),
            ),
          ),
      ],
    );
  }

  Widget _buildGearCard(Map<String, dynamic> item, int index, AppStrings s) {
    final condition = '${item['condition'] ?? s.gearMintBadge}';
    final asset =
        MobileAssets.gearShowcases[index % MobileAssets.gearShowcases.length];
    return Spatial3DCard(
      onTap: () => FilmLabSheets.showGearDetailSheet(
        context,
        item: item,
        asset: asset,
        s: s,
        onMessageSeller: (_) {
          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(s.messageSentMsg)),
          );
        },
        onReserveSandbox: () {
          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(s.gearReservedMsg)),
          );
        },
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CinemaPhotoFrame(
            asset: asset,
            aspectRatio: 16 / 9,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
            topLeftBadge:
                CinemaGlassBadge(label: s.categoryLabel(item['category'])),
            topRightBadge: CinemaGlassBadge(
              label: '$condition · ${s.gearSandboxBadge}',
              accent: FilmLabTheme.cyanGlow,
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(14),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    '${item['title'] ?? ''}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                        fontSize: 15, fontWeight: FontWeight.w700),
                  ),
                ),
                const SizedBox(width: 10),
                Text(
                  s.formatVnd(item['priceVnd']),
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                    fontFeatures: const [FontFeature.tabularFigures()],
                    color: Theme.of(context).colorScheme.primary,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildArticleCard(Map<String, dynamic> art, AppStrings s) {
    final artId = '${art['id'] ?? art['title'] ?? ''}';
    final isEvent = art['isEvent'] == true ||
        art['category'] == 'PHOTOWALK' ||
        art['category'] == 'WORKSHOP';
    final registered = _registeredEventIds.contains(artId);

    Future<void> handleRegister() async {
      try {
        await ref.read(apiClientProvider).registerCommunityEvent(artId);
      } catch (_) {
        // Local Sandbox toggle
      }
      if (!mounted) return;
      setState(() => _registeredEventIds.add(artId));
    }

    return Spatial3DCard(
      onTap: () => FilmLabSheets.showArticleSheet(
        context,
        article: art,
        s: s,
        isRegistered: registered,
        onRegister: handleRegister,
      ),
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CinemaGlassBadge(
                label: s.categoryLabel(art['category']),
                accent: FilmLabTheme.skyBlue,
              ),
              const Spacer(),
              if (isEvent)
                FilledButton.tonal(
                  style: FilledButton.styleFrom(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    minimumSize: Size.zero,
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                  onPressed: registered ? null : handleRegister,
                  child: Text(
                    registered
                        ? s.registeredEventAction
                        : s.registerEventAction,
                    style: const TextStyle(fontSize: 11),
                  ),
                )
              else
                Text(
                  s.readGuideAction,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: Theme.of(context).colorScheme.primary,
                  ),
                ),
            ],
          ),
          const SizedBox(height: 8),
          Text('${art['title'] ?? ''}',
              style: const TextStyle(fontWeight: FontWeight.w700)),
          if (art['summary'] != null) ...[
            const SizedBox(height: 4),
            Text('${art['summary']}',
                style: Theme.of(context).textTheme.bodySmall),
          ],
        ],
      ),
    );
  }

  Widget _buildAiTab(AppStrings s) {
    final kgList = _kgEntities.isNotEmpty
        ? _kgEntities
        : FilmLabSandboxData.sampleKnowledgeEntities();

    return ListView(
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 144),
      children: [
        StaggeredCinemaReveal(
          index: 0,
          child: Spatial3DCard(
            child: CinemaPhotoFrame(
              asset: MobileAssets.aiLens,
              height: 164,
              borderRadius: BorderRadius.circular(20),
              topLeftBadge: CinemaGlassBadge(
                icon: Icons.verified_user_outlined,
                label: s.aiCitationsBadge,
                accent: FilmLabTheme.cyanGlow,
              ),
              topRightBadge: CinemaGlassBadge(
                icon: Icons.document_scanner_outlined,
                label: s.cvConsentBadge,
                accent: FilmLabTheme.skyBlue,
              ),
              bottomOverlay: Text(
                s.aiStudioTitle,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 17,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),
        Spatial3DCard(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  for (final qp in [
                    s.aiQuickPrompt1,
                    s.aiQuickPrompt2,
                    s.aiQuickPrompt3,
                  ])
                    ActionChip(
                      label: Text(qp, style: const TextStyle(fontSize: 12)),
                      onPressed: () => _askAi(qp),
                    ),
                ],
              ),
              const SizedBox(height: 8),
              TextField(
                controller: _aiController,
                decoration: InputDecoration(
                  hintText: s.aiPromptHint,
                ),
                minLines: 2,
                maxLines: 4,
              ),
              const SizedBox(height: 10),
              DecoratedBox(
                decoration: BoxDecoration(
                  gradient: FilmLabTheme.oceanGradient,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: Colors.transparent,
                    shadowColor: Colors.transparent,
                  ),
                  onPressed: _loadingAi ? null : () => _askAi(),
                  child: Text(s.sendQuestion,
                      style: const TextStyle(fontWeight: FontWeight.w700)),
                ),
              ),
              const SizedBox(height: 8),
              Text(s.aiHonestyNote,
                  style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
        ),
        if (_loadingAi)
          const Padding(
            padding: EdgeInsets.all(12),
            child: Center(child: CircularProgressIndicator()),
          ),
        for (final msg in _aiMessages.take(3)) ...[
          const SizedBox(height: 10),
          Spatial3DCard(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Q: ${msg['q'] ?? ''}',
                    style: const TextStyle(fontWeight: FontWeight.w700)),
                const SizedBox(height: 6),
                Text(msg['a'] ?? ''),
              ],
            ),
          ),
        ],
        const SizedBox(height: 12),
        Spatial3DCard(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(s.recommendLabsTitle,
                  style: Theme.of(context)
                      .textTheme
                      .titleSmall
                      ?.copyWith(fontWeight: FontWeight.bold)),
              const SizedBox(height: 8),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  for (final fmt in const ['35mm', '120'])
                    ChoiceChip(
                      label: Text(fmt),
                      selected: _recFormat == fmt,
                      onSelected: (_) => setState(() => _recFormat = fmt),
                    ),
                  for (final proc in const ['C-41', 'B&W', 'ECN-2'])
                    ChoiceChip(
                      label: Text(proc),
                      selected: _recProcess == proc,
                      onSelected: (_) => setState(() => _recProcess = proc),
                    ),
                  FilledButton.tonal(
                    onPressed: _runRecommender,
                    child: Text(s.recommendAction),
                  ),
                ],
              ),
              for (final r in _recommendedLabs.take(3))
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          '${r['name'] ?? ''} (${r['matchScore'] ?? 95}%)',
                          style: const TextStyle(fontWeight: FontWeight.w600),
                        ),
                      ),
                      FilledButton.tonal(
                        onPressed: () {
                          final match = _labs.firstWhere(
                            (l) => '${l['name']}' == '${r['name']}',
                            orElse: () => r,
                          );
                          _openLabBooking(match, s);
                        },
                        child: Text(s.bookQuickAction),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Text(s.knowledgeGraphTitle,
            style: Theme.of(context)
                .textTheme
                .titleSmall
                ?.copyWith(fontWeight: FontWeight.bold)),
        const SizedBox(height: 6),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (var i = 0; i < kgList.take(8).length; i++)
                Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: ChoiceChip(
                    label: Text('${kgList[i]['name'] ?? ''}'),
                    selected: _selectedKgEntity?['name'] == kgList[i]['name'],
                    onSelected: (_) async {
                      final ent = kgList[i];
                      setState(() => _selectedKgEntity = ent);
                      try {
                        final res = await ref
                            .read(apiClientProvider)
                            .fetchKnowledgeNeighbors('${ent['name']}');
                        if (!mounted || res.isEmpty) return;
                        setState(() => _selectedKgEntity = {...ent, ...res});
                      } catch (_) {
                        // Local relationship view remains
                      }
                    },
                  ),
                ),
            ],
          ),
        ),
        if (_selectedKgEntity != null) ...[
          const SizedBox(height: 8),
          Spatial3DCard(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${s.kgInspectorTitle}: ${_selectedKgEntity!['name'] ?? ''}',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 4),
                Text(
                  '${_selectedKgEntity!['type'] ?? ''} • ${_selectedKgEntity!['relatedStocks'] ?? ''}',
                  style: Theme.of(context).textTheme.bodySmall,
                ),
                if (_selectedKgEntity!['labs'] != null) ...[
                  const SizedBox(height: 4),
                  Text('Labs: ${_selectedKgEntity!['labs']}'),
                ],
                if (_selectedKgEntity!['note'] != null) ...[
                  const SizedBox(height: 4),
                  Text('${_selectedKgEntity!['note']}'),
                ],
              ],
            ),
          ),
        ],
        const SizedBox(height: 12),
        Spatial3DCard(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(s.cvDiagnosticTitle,
                  style: Theme.of(context)
                      .textTheme
                      .titleSmall
                      ?.copyWith(fontWeight: FontWeight.bold)),
              CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                value: _cvConsentGranted,
                onChanged: (v) =>
                    setState(() => _cvConsentGranted = v ?? false),
                title: Text(s.cvConsentCheckbox,
                    style: Theme.of(context).textTheme.bodySmall),
              ),
              FilledButton.tonalIcon(
                onPressed: _cvConsentGranted ? () => _runCvDiagnostic(s) : null,
                icon: const Icon(Icons.document_scanner_outlined, size: 18),
                label: Text(s.cvRunAction),
              ),
              if (_cvResult != null) ...[
                const SizedBox(height: 8),
                Text(_cvResult!, style: Theme.of(context).textTheme.bodySmall),
              ],
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildAccountTab(
      AppStrings s, String? userEmail, ThemeMode themeMode) {
    return ListView(
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 140),
      children: [
        StaggeredCinemaReveal(
          index: 0,
          child: Spatial3DCard(
            child: CinemaPhotoFrame(
              asset: MobileAssets.memberStudio,
              height: 158,
              borderRadius: BorderRadius.circular(20),
              topLeftBadge: CinemaGlassBadge(
                icon: Icons.camera_outlined,
                label: s.memberPassTitle,
                accent: FilmLabTheme.skyBlue,
              ),
              topRightBadge: CinemaGlassBadge(
                icon: Icons.verified_user,
                label: userEmail != null ? 'Photographer · RBAC' : 'GUEST',
                accent: FilmLabTheme.cyanGlow,
              ),
              bottomOverlay: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    userEmail ?? s.memberPassGuest,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Color(0xFFE0F2FE),
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '${s.activeOrdersStat}: ${_orders.length} • ${s.archivedRollsStat}: ${_scans.length}',
                    style: const TextStyle(
                      color: Color(0xCCBAE6FD),
                      fontSize: 11,
                      fontFeatures: [FontFeature.tabularFigures()],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 14),
        Spatial3DCard(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(s.signInTitle,
                  style: Theme.of(context)
                      .textTheme
                      .titleLarge
                      ?.copyWith(fontWeight: FontWeight.bold)),
              const SizedBox(height: 10),
              if (userEmail == null) ...[
                TextField(
                  controller: _emailController,
                  decoration: InputDecoration(labelText: s.emailLabel),
                ),
                const SizedBox(height: 6),
                Align(
                  alignment: Alignment.centerLeft,
                  child: ActionChip(
                    label: Text(s.fillDemoAccount,
                        style: const TextStyle(fontSize: 11)),
                    onPressed: () {
                      _emailController.text = 'photographer@filmlab.vn';
                    },
                  ),
                ),
                if (AppConfig.isSupabaseConfigured) ...[
                  const SizedBox(height: 8),
                  TextField(
                    controller: _passwordController,
                    obscureText: true,
                    decoration: InputDecoration(labelText: s.passwordLabel),
                  ),
                ],
                const SizedBox(height: 10),
                DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: FilmLabTheme.oceanGradient,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: FilledButton(
                    style: FilledButton.styleFrom(
                      backgroundColor: Colors.transparent,
                      shadowColor: Colors.transparent,
                    ),
                    onPressed: _signIn,
                    child: Text(
                      AppConfig.isSupabaseConfigured
                          ? s.signInAction
                          : s.signInPreviewAction,
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ),
                ),
              ] else ...[
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.verified_user,
                      color: FilmLabTheme.oceanBlue),
                  title: Text(userEmail,
                      style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text(s.memberPassVerified),
                  trailing: TextButton(
                    onPressed: () {
                      ref.read(apiClientProvider).saveToken(null);
                      ref.read(currentUserEmailProvider.notifier).state = null;
                      setState(() {
                        _orders = const [];
                        _scans = const [];
                        _notifications = const [];
                        _payments = const [];
                        _shipments = const [];
                      });
                    },
                    child: Text(s.signOutAction),
                  ),
                ),
              ],
            ],
          ),
        ),
        if (userEmail != null) ...[
          const SizedBox(height: 12),
          Text('${s.archiveHeading} (${_scans.length})',
              style: Theme.of(context)
                  .textTheme
                  .titleSmall
                  ?.copyWith(fontWeight: FontWeight.bold)),
          if (_scans.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Text(s.archiveEmpty,
                  style: Theme.of(context).textTheme.bodySmall),
            )
          else
            for (final scan in _scans.take(5))
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Spatial3DCard(
                  onTap: () => _openArchiveGallery(s),
                  child: ListTile(
                    leading: const Icon(Icons.lock_outline),
                    title: Text('${scan['fileName'] ?? ''}'),
                    subtitle: Text('${scan['filmStock'] ?? ''}'),
                  ),
                ),
              ),
          const SizedBox(height: 12),
          Text('${s.notificationsHeading} (${_notifications.length})',
              style: Theme.of(context)
                  .textTheme
                  .titleSmall
                  ?.copyWith(fontWeight: FontWeight.bold)),
          if (_notifications.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Text(s.notificationsEmpty,
                  style: Theme.of(context).textTheme.bodySmall),
            )
          else
            for (final n in _notifications.take(5))
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Spatial3DCard(
                  child: ListTile(
                    leading: const Icon(Icons.notifications_outlined),
                    title: Text('${n['title'] ?? ''}'),
                    subtitle: Text('${n['body'] ?? ''}'),
                  ),
                ),
              ),
          const SizedBox(height: 12),
          Text('${s.paymentsHeading} (${_payments.length})',
              style: Theme.of(context)
                  .textTheme
                  .titleSmall
                  ?.copyWith(fontWeight: FontWeight.bold)),
          if (_payments.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Text(s.paymentsEmpty,
                  style: Theme.of(context).textTheme.bodySmall),
            )
          else
            for (final p in _payments.take(5))
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Spatial3DCard(
                  child: ListTile(
                    leading: const Icon(Icons.payments_outlined),
                    title: Text('${p['providerRef'] ?? ''}'),
                    subtitle: Text('${p['status'] ?? ''}'),
                    trailing: Text(s.formatVnd(p['amountVnd'])),
                  ),
                ),
              ),
          const SizedBox(height: 12),
          Text('${s.deliveryHeading} (${_shipments.length})',
              style: Theme.of(context)
                  .textTheme
                  .titleSmall
                  ?.copyWith(fontWeight: FontWeight.bold)),
          if (_shipments.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Text(s.deliveryEmpty,
                  style: Theme.of(context).textTheme.bodySmall),
            )
          else
            for (final sh in _shipments.take(5))
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Spatial3DCard(
                  child: ListTile(
                    leading: const Icon(Icons.local_shipping_outlined),
                    title: Text('${sh['trackingCode'] ?? ''}'),
                    subtitle: Text('${sh['status'] ?? ''}'),
                  ),
                ),
              ),
        ],
        const SizedBox(height: 18),
        Spatial3DCard(
          padding: const EdgeInsets.all(6),
          child: SegmentedButton<ThemeMode>(
            segments: [
              ButtonSegment(
                value: ThemeMode.light,
                icon: const Icon(Icons.light_mode),
                label: Text(s.themeLight),
              ),
              ButtonSegment(
                value: ThemeMode.dark,
                icon: const Icon(Icons.dark_mode),
                label: Text(s.themeDark),
              ),
              ButtonSegment(
                value: ThemeMode.system,
                icon: const Icon(Icons.contrast),
                label: Text(s.themeSystem),
              ),
            ],
            selected: {themeMode},
            onSelectionChanged: (sel) =>
                ref.read(themeModeProvider.notifier).setThemeMode(sel.first),
          ),
        ),
        const SizedBox(height: 14),
        Text(
          s.brandNotice,
          textAlign: TextAlign.center,
          style: Theme.of(context).textTheme.bodySmall,
        ),
      ],
    );
  }
}
