import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../app/app_state.dart';
import '../../core/config/app_config.dart';
import '../../l10n/app_strings.dart';

const _authCallbackChannel = MethodChannel('dev.filmlab/auth_callback');

class FilmLabShell extends ConsumerStatefulWidget {
  const FilmLabShell({super.key, this.autoFetch = true});

  final bool autoFetch;

  @override
  ConsumerState<FilmLabShell> createState() => _FilmLabShellState();
}

class _FilmLabShellState extends ConsumerState<FilmLabShell> {
  int _tabIndex = 0;
  bool _loadingLabs = false;
  String? _labsError;
  String _selectedCity = '';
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
  String _recFormat = '35mm';
  String _recProcess = 'C-41';
  String? _aiAnswer;
  bool _loadingAi = false;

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
      final orders = await api.fetchMyOrders();
      final scans = await api
          .fetchMyArchive()
          .catchError((_) => <Map<String, dynamic>>[]);
      final notifs = await api
          .fetchMyNotifications()
          .catchError((_) => <Map<String, dynamic>>[]);
      final payments = await api
          .fetchMyPayments()
          .catchError((_) => <Map<String, dynamic>>[]);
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
    } catch (_) {
      if (!mounted) return;
      final s = ref.read(stringsProvider);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(s.authCallbackError)),
      );
    }
  }

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _aiController.dispose();
    super.dispose();
  }

  Future<void> _refreshLabs() async {
    setState(() {
      _loadingLabs = true;
      _labsError = null;
    });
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
        _labs = labs;
        _listings = listings;
        _articles = articles;
        _kgEntities = kgEntities;
        _loadingLabs = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _labsError = ref.read(stringsProvider).serviceUnavailable;
        _loadingLabs = false;
      });
    }
  }

  Future<void> _signIn() async {
    try {
      final api = ref.read(apiClientProvider);
      final email = _emailController.text.trim();
      final password = _passwordController.text;
      if (AppConfig.isSupabaseConfigured) {
        await api.signInWithSupabasePassword(email, password);
      } else {
        await api.signInDev(email);
      }
      final orders = await api.fetchMyOrders();
      final scans = await api
          .fetchMyArchive()
          .catchError((_) => <Map<String, dynamic>>[]);
      final notifs = await api
          .fetchMyNotifications()
          .catchError((_) => <Map<String, dynamic>>[]);
      final payments = await api
          .fetchMyPayments()
          .catchError((_) => <Map<String, dynamic>>[]);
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
    } catch (_) {
      if (!mounted) return;
      final s = ref.read(stringsProvider);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(s.authFailed)),
      );
    }
  }

  Future<void> _askAi() async {
    final q = _aiController.text.trim();
    if (q.isEmpty) return;
    setState(() => _loadingAi = true);
    try {
      final lang = ref.read(localeCodeProvider);
      final res =
          await ref.read(apiClientProvider).askAiAssistant(q, lang: lang);
      if (!mounted) return;
      setState(() {
        _aiAnswer = (res['answer'] as String?) ?? '';
        _loadingAi = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _aiAnswer = ref.read(stringsProvider).aiFailed;
        _loadingAi = false;
      });
    }
  }

  Future<void> _runRecommender() async {
    if (_labs.isEmpty) return;
    final candidates = _labs
        .map((l) => {
              'labId': l['id'] ?? '',
              'name': l['name'] ?? '',
              'city': l['city'] ?? '',
              'supportedFormats': l['supportedFormats'] ?? const ['35mm'],
              'supportedProcesses': l['supportedProcesses'] ?? const ['C-41'],
              'ratingAvg': l['ratingAvg'] ?? 4.5,
              'minPriceVnd': 75000,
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
      setState(() {
        _recommendedLabs = ((res['results'] as List<dynamic>?) ?? const [])
            .cast<Map<String, dynamic>>();
      });
    } catch (_) {
      // Ignore network failure gracefully
    }
  }

  Future<void> _openLabSheet(Map<String, dynamic> lab, AppStrings s) async {
    final userEmail = ref.read(currentUserEmailProvider);
    Map<String, dynamic> detail = lab;
    try {
      final id = lab['id']?.toString();
      if (id != null && id.isNotEmpty) {
        final fetched = await ref.read(apiClientProvider).fetchLabById(id);
        if (fetched.isNotEmpty) detail = fetched;
      }
    } catch (_) {
      // Fall back to summary lab card data
    }
    if (!mounted) return;
    final services = ((detail['services'] as List<dynamic>?) ?? const [])
        .cast<Map<String, dynamic>>();
    await showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(16),
        child: ListView(
          shrinkWrap: true,
          children: [
            Text((detail['name'] as String?) ?? s.fallbackLabTitle,
                style: Theme.of(ctx)
                    .textTheme
                    .titleLarge
                    ?.copyWith(fontWeight: FontWeight.bold)),
            const SizedBox(height: 6),
            Text('${detail['city'] ?? ''} • ${detail['address'] ?? ''}'),
            const SizedBox(height: 12),
            for (final svc in services.take(6))
              Card(
                child: ListTile(
                  title: Text('${svc['name'] ?? ''}'),
                  subtitle: Text(
                      '${svc['filmFormat'] ?? ''} • ${svc['processType'] ?? ''} • ${s.formatVnd(svc['priceVnd'])}'),
                  trailing: FilledButton(
                    onPressed: () async {
                      if (userEmail == null) {
                        Navigator.of(ctx).pop();
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text(s.bookSignInHint)),
                        );
                        return;
                      }
                      try {
                        await ref.read(apiClientProvider).createOrder(
                              labId: '${detail['id']}',
                              labServiceId: '${svc['id']}',
                              filmStock: 'Kodak Portra 400',
                            );
                        final orders =
                            await ref.read(apiClientProvider).fetchMyOrders();
                        if (!mounted) return;
                        setState(() => _orders = orders);
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text(s.bookSuccess)),
                        );
                      } catch (_) {
                        if (ctx.mounted) Navigator.of(ctx).pop();
                      }
                    },
                    child: Text(s.bookAtLab),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Future<void> _openCompareSheet(AppStrings s) async {
    final chosen =
        _labs.where((l) => _compareIds.contains('${l['id']}')).take(2).toList();
    if (chosen.length < 2) return;
    await showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(s.compareNow,
                style: Theme.of(ctx)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.bold)),
            const SizedBox(height: 12),
            Row(
              children: [
                for (final lab in chosen)
                  Expanded(
                    child: Card(
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${lab['name'] ?? ''}',
                                style: const TextStyle(
                                    fontWeight: FontWeight.bold)),
                            const SizedBox(height: 4),
                            Text('${lab['city'] ?? ''}'),
                            Text('★ ${lab['ratingAvg'] ?? 0}'),
                            Text(
                                '${lab['avgTurnaroundHours'] ?? 48} ${s.hoursShort}'),
                          ],
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openOrderSheet(Map<String, dynamic> order, AppStrings s) async {
    final orderId = '${order['id'] ?? ''}';
    List<Map<String, dynamic>> jobs = const [];
    if (orderId.isNotEmpty) {
      jobs = await ref
          .read(apiClientProvider)
          .fetchOrderWorkflow(orderId)
          .catchError((_) => <Map<String, dynamic>>[]);
    }
    if (!mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(16),
        child: ListView(
          shrinkWrap: true,
          children: [
            Text('${order['orderCode'] ?? orderId}',
                style: Theme.of(ctx)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.bold)),
            const SizedBox(height: 6),
            Text(
                '${order['labNameSnapshot'] ?? ''} • ${s.orderStatus(order['status'])} • ${s.formatVnd(order['totalAmountVnd'])}'),
            const SizedBox(height: 12),
            Text(s.workflowStagesTitle,
                style: const TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(height: 6),
            for (final j in jobs)
              ListTile(
                dense: true,
                leading: const Icon(Icons.movie_filter_outlined),
                title: Text('${j['filmStock'] ?? ''}'),
                subtitle: Text('${j['stage'] ?? ''}'),
              ),
            if (order['status'] == 'PENDING')
              OutlinedButton(
                onPressed: () async {
                  try {
                    await ref.read(apiClientProvider).cancelOrder(orderId);
                    final updated =
                        await ref.read(apiClientProvider).fetchMyOrders();
                    if (!mounted) return;
                    setState(() => _orders = updated);
                    if (ctx.mounted) Navigator.of(ctx).pop();
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text(s.orderCancelled)),
                    );
                  } catch (_) {}
                },
                child: Text(s.cancelOrderAction),
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(stringsProvider);
    final lang = ref.watch(localeCodeProvider);
    final themeMode = ref.watch(themeModeProvider);
    final userEmail = ref.watch(currentUserEmailProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(s.appTitle,
            style: const TextStyle(fontWeight: FontWeight.bold)),
        actions: [
          // [ VI | EN ] instant toggle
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
          // [ Light | Dark | System ] 3-mode toggle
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
      body: IndexedStack(
        index: _tabIndex,
        children: [
          _buildLabsTab(s),
          _buildOrdersTab(s),
          _buildExploreTab(s),
          _buildAiTab(s),
          _buildAccountTab(s, userEmail, themeMode),
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        onDestinationSelected: (i) => setState(() => _tabIndex = i),
        destinations: [
          NavigationDestination(
              icon: const Icon(Icons.camera_roll_outlined), label: s.navLabs),
          NavigationDestination(
              icon: const Icon(Icons.receipt_long_outlined),
              label: s.navOrders),
          NavigationDestination(
              icon: const Icon(Icons.explore_outlined), label: s.navExplore),
          NavigationDestination(
              icon: const Icon(Icons.auto_awesome_outlined), label: s.navAi),
          NavigationDestination(
              icon: const Icon(Icons.person_outline), label: s.navAccount),
        ],
      ),
    );
  }

  Widget _buildLabsTab(AppStrings s) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: Stack(
            alignment: Alignment.bottomLeft,
            children: [
              AspectRatio(
                aspectRatio: 16 / 9,
                child: Image.asset(
                  'assets/images/hero-film-camera.webp',
                  fit: BoxFit.cover,
                  errorBuilder: (_, __, ___) => Container(
                    color:
                        Theme.of(context).colorScheme.surfaceContainerHighest,
                  ),
                ),
              ),
              Container(
                width: double.infinity,
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                color: Colors.black54,
                child: Text(
                  s.heroBannerCaption,
                  style: const TextStyle(
                      color: Colors.white, fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Text(
          s.discoverHeadline,
          style: Theme.of(context)
              .textTheme
              .titleLarge
              ?.copyWith(fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 6),
        Text(
          s.discoverSubtitle,
          style: Theme.of(context).textTheme.bodyMedium,
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          children: [
            ChoiceChip(
              label: Text(s.allCities),
              selected: _selectedCity.isEmpty,
              onSelected: (_) {
                setState(() => _selectedCity = '');
                if (widget.autoFetch) _refreshLabs();
              },
            ),
            ChoiceChip(
              label: Text(s.cityHcmc),
              selected: _selectedCity == 'Ho Chi Minh City',
              onSelected: (_) {
                setState(() => _selectedCity = 'Ho Chi Minh City');
                if (widget.autoFetch) _refreshLabs();
              },
            ),
            ChoiceChip(
              label: Text(s.cityHanoi),
              selected: _selectedCity == 'Hanoi',
              onSelected: (_) {
                setState(() => _selectedCity = 'Hanoi');
                if (widget.autoFetch) _refreshLabs();
              },
            ),
            OutlinedButton.icon(
              onPressed: _loadingLabs ? null : _refreshLabs,
              icon: const Icon(Icons.refresh, size: 16),
              label: Text(s.refresh),
            ),
          ],
        ),
        const SizedBox(height: 6),
        Text(
          s.straightLineDisclaimer,
          style: Theme.of(context).textTheme.bodySmall,
        ),
        const SizedBox(height: 12),
        if (_loadingLabs)
          const Center(
              child: Padding(
                  padding: EdgeInsets.all(24),
                  child: CircularProgressIndicator())),
        if (_labsError != null)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Text(_labsError!),
            ),
          ),
        if (!_loadingLabs && _labsError == null && _labs.isEmpty)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Text(s.labsEmpty),
            ),
          ),
        if (_compareIds.length >= 2)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: FilledButton.tonalIcon(
              onPressed: () => _openCompareSheet(s),
              icon: const Icon(Icons.compare_arrows, size: 18),
              label: Text(s.compareNow),
            ),
          ),
        for (final lab in _labs)
          Card(
            child: ListTile(
              onTap: () => _openLabSheet(lab, s),
              title: Text((lab['name'] as String?) ?? s.fallbackLabTitle,
                  style: const TextStyle(fontWeight: FontWeight.w600)),
              subtitle: Text(
                  '${lab['city'] ?? ''} • ${(lab['supportedFormats'] as List? ?? const []).join(', ')} • ${lab['avgTurnaroundHours'] ?? 48} ${s.hoursShort}'),
              trailing: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text('★ ${lab['ratingAvg'] ?? 0}'),
                  InkWell(
                    onTap: () {
                      final id = '${lab['id'] ?? ''}';
                      if (id.isEmpty) return;
                      setState(() {
                        if (_compareIds.contains(id)) {
                          _compareIds.remove(id);
                        } else if (_compareIds.length < 2) {
                          _compareIds.add(id);
                        }
                      });
                    },
                    child: Text(
                      _compareIds.contains('${lab['id'] ?? ''}')
                          ? s.compareSelected
                          : s.compareAction,
                      style: TextStyle(
                        fontSize: 11,
                        color: Theme.of(context).colorScheme.primary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }

  Widget _buildOrdersTab(AppStrings s) {
    if (_orders.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(s.ordersEmpty, textAlign: TextAlign.center),
        ),
      );
    }
    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: _orders.length,
      itemBuilder: (context, i) {
        final o = _orders[i];
        return Card(
          child: ListTile(
            onTap: () => _openOrderSheet(o, s),
            title: Text('${o['orderCode'] ?? o['id']}'),
            subtitle: Text(
                '${o['labNameSnapshot'] ?? ''} • ${s.orderStatus(o['status'])}'),
            trailing: Text(s.formatVnd(o['totalAmountVnd'])),
          ),
        );
      },
    );
  }

  Widget _buildExploreTab(AppStrings s) {
    if (_listings.isEmpty && _articles.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(s.exploreEmpty, textAlign: TextAlign.center),
        ),
      );
    }
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text('${s.marketplaceHeading} (${_listings.length})',
            style: Theme.of(context)
                .textTheme
                .titleMedium
                ?.copyWith(fontWeight: FontWeight.bold)),
        const SizedBox(height: 4),
        Text(s.sandboxNotice, style: Theme.of(context).textTheme.bodySmall),
        const SizedBox(height: 8),
        for (final item in _listings)
          Card(
              child: ListTile(
                  title: Text('${item['title']}'),
                  subtitle: Text(
                      '${s.categoryLabel(item['category'])} • ${s.formatVnd(item['priceVnd'])}'))),
        const SizedBox(height: 16),
        Text('${s.communityHeading} (${_articles.length})',
            style: Theme.of(context)
                .textTheme
                .titleMedium
                ?.copyWith(fontWeight: FontWeight.bold)),
        const SizedBox(height: 8),
        for (final art in _articles)
          Card(
              child: ListTile(
                  title: Text('${art['title']}'),
                  subtitle: Text(s.categoryLabel(art['category'])))),
      ],
    );
  }

  Widget _buildAiTab(AppStrings s) {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            controller: _aiController,
            decoration: InputDecoration(
              border: const OutlineInputBorder(),
              hintText: s.aiPromptHint,
            ),
            minLines: 2,
            maxLines: 4,
          ),
          const SizedBox(height: 10),
          FilledButton(
            onPressed: _loadingAi ? null : _askAi,
            child: Text(s.sendQuestion),
          ),
          const SizedBox(height: 8),
          Text(s.aiHonestyNote, style: Theme.of(context).textTheme.bodySmall),
          const SizedBox(height: 12),
          Text(s.recommendLabsTitle,
              style: Theme.of(context)
                  .textTheme
                  .titleSmall
                  ?.copyWith(fontWeight: FontWeight.bold)),
          const SizedBox(height: 6),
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
                onPressed: _labs.isEmpty ? null : _runRecommender,
                child: Text(s.recommendAction),
              ),
            ],
          ),
          if (_recommendedLabs.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Wrap(
                spacing: 6,
                children: [
                  for (final r in _recommendedLabs.take(3))
                    Chip(label: Text('${r['name'] ?? ''}')),
                ],
              ),
            ),
          if (_kgEntities.isNotEmpty) ...[
            const SizedBox(height: 12),
            Text(s.knowledgeGraphTitle,
                style: Theme.of(context)
                    .textTheme
                    .titleSmall
                    ?.copyWith(fontWeight: FontWeight.bold)),
            const SizedBox(height: 6),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                for (final ent in _kgEntities.take(8))
                  Chip(label: Text('${ent['name'] ?? ''}')),
              ],
            ),
          ],
          const SizedBox(height: 16),
          if (_loadingAi) const Center(child: CircularProgressIndicator()),
          if (_aiAnswer != null)
            Expanded(
              child: SingleChildScrollView(
                child: Card(
                  child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Text(_aiAnswer!)),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildAccountTab(
      AppStrings s, String? userEmail, ThemeMode themeMode) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(s.signInTitle,
            style: Theme.of(context)
                .textTheme
                .titleLarge
                ?.copyWith(fontWeight: FontWeight.bold)),
        const SizedBox(height: 12),
        if (userEmail == null) ...[
          TextField(
            controller: _emailController,
            decoration: InputDecoration(
                border: const OutlineInputBorder(), labelText: s.emailLabel),
          ),
          if (AppConfig.isSupabaseConfigured) ...[
            const SizedBox(height: 10),
            TextField(
              controller: _passwordController,
              obscureText: true,
              decoration: InputDecoration(
                  border: const OutlineInputBorder(),
                  labelText: s.passwordLabel),
            ),
          ],
          const SizedBox(height: 10),
          FilledButton(
              onPressed: _signIn,
              child: Text(AppConfig.isSupabaseConfigured
                  ? s.signInAction
                  : s.signInPreviewAction)),
        ] else ...[
          Card(
            child: ListTile(
              leading: const Icon(Icons.verified_user),
              title: Text(userEmail),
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
          ),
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
              Card(
                child: ListTile(
                  leading: const Icon(Icons.lock_outline),
                  title: Text('${scan['fileName'] ?? ''}'),
                  subtitle: Text('${scan['filmStock'] ?? ''}'),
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
              Card(
                child: ListTile(
                  leading: const Icon(Icons.notifications_outlined),
                  title: Text('${n['title'] ?? ''}'),
                  subtitle: Text('${n['body'] ?? ''}'),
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
              Card(
                child: ListTile(
                  leading: const Icon(Icons.payments_outlined),
                  title: Text('${p['providerRef'] ?? ''}'),
                  subtitle: Text('${p['status'] ?? ''}'),
                  trailing: Text(s.formatVnd(p['amountVnd'])),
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
              Card(
                child: ListTile(
                  leading: const Icon(Icons.local_shipping_outlined),
                  title: Text('${sh['trackingCode'] ?? ''}'),
                  subtitle: Text('${sh['status'] ?? ''}'),
                ),
              ),
        ],
        const SizedBox(height: 20),
        SegmentedButton<ThemeMode>(
          segments: [
            ButtonSegment(
                value: ThemeMode.light,
                icon: const Icon(Icons.light_mode),
                label: Text(s.themeLight)),
            ButtonSegment(
                value: ThemeMode.dark,
                icon: const Icon(Icons.dark_mode),
                label: Text(s.themeDark)),
            ButtonSegment(
                value: ThemeMode.system,
                icon: const Icon(Icons.contrast),
                label: Text(s.themeSystem)),
          ],
          selected: {themeMode},
          onSelectionChanged: (sel) =>
              ref.read(themeModeProvider.notifier).setThemeMode(sel.first),
        ),
        const SizedBox(height: 16),
        Text(
          s.brandNotice,
          textAlign: TextAlign.center,
          style: Theme.of(context).textTheme.bodySmall,
        ),
      ],
    );
  }
}
