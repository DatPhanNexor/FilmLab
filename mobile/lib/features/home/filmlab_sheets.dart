import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../core/config/mobile_assets.dart';
import '../../core/theme/filmlab_cinema_fx.dart';
import '../../core/theme/filmlab_theme.dart';
import '../../l10n/app_strings.dart';

class FilmLabSheets {
  static Future<void> showCompareSheet(
    BuildContext context, {
    required List<Map<String, dynamic>> labs,
    required AppStrings s,
    required ValueChanged<Map<String, dynamic>> onBookLab,
  }) {
    final chosen = labs.take(3).toList();
    return CinemaModalSheet.show<void>(
      context,
      builder: (ctx) => ListView(
        shrinkWrap: true,
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
        children: [
          Text(
            s.compareCountLabel(chosen.length),
            style: Theme.of(ctx)
                .textTheme
                .titleLarge
                ?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 12),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (final lab in chosen)
                  Container(
                    width: 220,
                    margin: const EdgeInsets.only(right: 10),
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(18),
                      color: FilmLabTheme.glassSurface(ctx),
                      border: Border.all(color: FilmLabTheme.glassBorder(ctx)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${lab['name'] ?? s.fallbackLabTitle}',
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              fontSize: 15, fontWeight: FontWeight.w800),
                        ),
                        const SizedBox(height: 4),
                        Text('${lab['city'] ?? ''}',
                            style: Theme.of(ctx).textTheme.bodySmall),
                        const Divider(height: 18),
                        _kvRow(
                            s.compareRatingLabel, '★ ${lab['ratingAvg'] ?? 0}'),
                        _kvRow(s.compareTurnaroundLabel,
                            '${lab['avgTurnaroundHours'] ?? 48} ${s.hoursShort}'),
                        _kvRow(
                          s.compareFormatsLabel,
                          (lab['supportedFormats'] as List? ?? const ['35mm'])
                              .join(', '),
                        ),
                        _kvRow(
                          s.compareProcessesLabel,
                          (lab['supportedProcesses'] as List? ?? const ['C-41'])
                              .join(', '),
                        ),
                        _kvRow(s.comparePriceTierLabel,
                            s.formatVnd(lab['minPriceVnd'] ?? 85000)),
                        _kvRow(
                          s.compareDistanceLabel,
                          lab['distanceKm'] != null
                              ? '~${lab['distanceKm']} km'
                              : '-',
                        ),
                        const SizedBox(height: 10),
                        SizedBox(
                          width: double.infinity,
                          child: FilledButton(
                            onPressed: () {
                              Navigator.of(ctx).pop();
                              onBookLab(lab);
                            },
                            child: Text(s.bookFilmCta),
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  static Future<void> showBookingSheet(
    BuildContext context, {
    required Map<String, dynamic> lab,
    required AppStrings s,
    required Future<void> Function({
      required Map<String, dynamic> lab,
      required String serviceId,
      required String filmStock,
      required String format,
      required String process,
      required bool highResTiff,
      required bool printSet,
      required int quantity,
      required String deliveryMethod,
      required String pickupAddress,
      required int estimatedTotalVnd,
    }) onSubmitOrder,
  }) {
    final services = ((lab['services'] as List<dynamic>?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    String selectedFormat = '35mm';
    String selectedProcess = 'C-41';
    bool highResTiff = false;
    bool printSet = false;
    int quantity = 1;
    String deliveryMethod = 'DROP_OFF';
    String pickupAddress = '';
    bool submitting = false;

    return CinemaModalSheet.show<void>(
      context,
      builder: (ctx) => StatefulBuilder(
        builder: (sheetCtx, setSheetState) {
          final basePrice = services.isNotEmpty
              ? ((services.first['priceVnd'] as num?)?.toInt() ?? 85000)
              : ((lab['minPriceVnd'] as num?)?.toInt() ?? 85000);
          final unitPrice = basePrice +
              (selectedFormat == '120' ? 20000 : 0) +
              (selectedProcess == 'ECN-2' ? 25000 : 0) +
              (highResTiff ? 30000 : 0) +
              (printSet ? 45000 : 0);
          final shippingFee = deliveryMethod == 'PICKUP' ? 35000 : 0;
          final totalVnd = unitPrice * quantity + shippingFee;
          final serviceId = services.isNotEmpty
              ? '${services.first['id'] ?? 'svc-default'}'
              : 'svc-default';

          return ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
            children: [
              Text(
                '${lab['name'] ?? s.fallbackLabTitle}',
                style: Theme.of(sheetCtx)
                    .textTheme
                    .titleLarge
                    ?.copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 4),
              Text(
                '${lab['city'] ?? ''} • ${lab['address'] ?? ''}',
                style: Theme.of(sheetCtx).textTheme.bodySmall,
              ),
              const SizedBox(height: 14),
              Text(s.formatLabel,
                  style: const TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 6),
              Wrap(
                spacing: 8,
                children: [
                  for (final f in const ['35mm', '120'])
                    ChoiceChip(
                      label: Text(f),
                      selected: selectedFormat == f,
                      onSelected: (_) =>
                          setSheetState(() => selectedFormat = f),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              Text(s.processLabel,
                  style: const TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 6),
              Wrap(
                spacing: 8,
                children: [
                  for (final p in const ['C-41', 'B&W', 'ECN-2'])
                    ChoiceChip(
                      label: Text(p),
                      selected: selectedProcess == p,
                      onSelected: (_) =>
                          setSheetState(() => selectedProcess = p),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              Text(s.scanResLabel,
                  style: const TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 6),
              Wrap(
                spacing: 8,
                children: [
                  ChoiceChip(
                    label: Text(s.scanStandard),
                    selected: !highResTiff,
                    onSelected: (_) => setSheetState(() => highResTiff = false),
                  ),
                  ChoiceChip(
                    label: Text('${s.scanHighRes} (+30k)'),
                    selected: highResTiff,
                    onSelected: (_) => setSheetState(() => highResTiff = true),
                  ),
                ],
              ),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(s.printOptionLabel),
                subtitle: Text('+${s.formatVnd(45000)}'),
                value: printSet,
                onChanged: (v) => setSheetState(() => printSet = v),
              ),
              Row(
                children: [
                  Text(s.rollQtyLabel,
                      style: const TextStyle(fontWeight: FontWeight.w700)),
                  const Spacer(),
                  IconButton(
                    onPressed: quantity > 1
                        ? () => setSheetState(() => quantity--)
                        : null,
                    icon: const Icon(Icons.remove_circle_outline),
                  ),
                  Text(
                    '$quantity',
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      fontFeatures: [FontFeature.tabularFigures()],
                    ),
                  ),
                  IconButton(
                    onPressed: quantity < 10
                        ? () => setSheetState(() => quantity++)
                        : null,
                    icon: const Icon(Icons.add_circle_outline),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(s.deliveryModeLabel,
                  style: const TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 6),
              Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [
                  ChoiceChip(
                    label: Text(s.dropOffLabel),
                    selected: deliveryMethod == 'DROP_OFF',
                    onSelected: (_) =>
                        setSheetState(() => deliveryMethod = 'DROP_OFF'),
                  ),
                  ChoiceChip(
                    label: Text(s.doorToDoorLabel),
                    selected: deliveryMethod == 'PICKUP',
                    onSelected: (_) =>
                        setSheetState(() => deliveryMethod = 'PICKUP'),
                  ),
                ],
              ),
              if (deliveryMethod == 'PICKUP') ...[
                const SizedBox(height: 10),
                TextField(
                  decoration: InputDecoration(
                    labelText: s.pickupAddressLabel,
                    hintText: s.pickupAddressHint,
                  ),
                  onChanged: (v) => pickupAddress = v,
                ),
              ],
              const SizedBox(height: 14),
              Row(
                children: [
                  Text(s.estimatedTotalLabel,
                      style: const TextStyle(fontWeight: FontWeight.w600)),
                  const Spacer(),
                  Text(
                    s.formatVnd(totalVnd),
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      fontFeatures: const [FontFeature.tabularFigures()],
                      color: Theme.of(sheetCtx).colorScheme.primary,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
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
                  onPressed: submitting
                      ? null
                      : () async {
                          setSheetState(() => submitting = true);
                          await onSubmitOrder(
                            lab: lab,
                            serviceId: serviceId,
                            filmStock: selectedFormat == '120'
                                ? 'Kodak Portra 400 (120)'
                                : 'Kodak Portra 400 (35mm)',
                            format: selectedFormat,
                            process: selectedProcess,
                            highResTiff: highResTiff,
                            printSet: printSet,
                            quantity: quantity,
                            deliveryMethod: deliveryMethod,
                            pickupAddress: pickupAddress.trim(),
                            estimatedTotalVnd: totalVnd,
                          );
                          if (sheetCtx.mounted) {
                            Navigator.of(sheetCtx).pop();
                          }
                        },
                  child: Text(
                    s.confirmOrderCta,
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  static Future<void> showOrderDetailSheet(
    BuildContext context, {
    required Map<String, dynamic> order,
    required List<Map<String, dynamic>> jobs,
    required AppStrings s,
    required ValueChanged<Map<String, dynamic>> onOrderUpdated,
    required Future<void> Function(Map<String, dynamic> order) onPayVnPay,
    required Future<void> Function(Map<String, dynamic> order) onCancelOrder,
    required Future<void> Function(
            Map<String, dynamic> order, int rating, String comment)
        onSubmitReview,
  }) {
    Map<String, dynamic> current = Map<String, dynamic>.from(order);
    int stars = 5;
    String reviewComment = '';
    bool reviewDone = current['reviewed'] == true;

    return CinemaModalSheet.show<void>(
      context,
      builder: (ctx) => StatefulBuilder(
        builder: (sheetCtx, setSheetState) {
          final stages = s.pipelineStages;
          final stageIdx = ((current['stageIndex'] as num?)?.toInt() ?? 0)
              .clamp(0, stages.length - 1);
          final isCompleted =
              current['status'] == 'COMPLETED' || stageIdx >= stages.length - 1;
          final isPaid = current['paymentStatus'] == 'PAID_SANDBOX';
          final rawId = '${current['id'] ?? '0001'}';
          final idSuffix =
              (rawId.length >= 4 ? rawId.substring(0, 4) : rawId).toUpperCase();
          final trackingCode =
              '${current['trackingCode'] ?? 'AHM-SBX-$idSuffix'}';

          return ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
            children: [
              Text(
                '${current['orderCode'] ?? current['id']}',
                style: Theme.of(sheetCtx)
                    .textTheme
                    .titleLarge
                    ?.copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 4),
              Text(
                '${current['labNameSnapshot'] ?? ''} • ${s.orderStatus(current['status'])} • ${s.formatVnd(current['totalAmountVnd'])}',
              ),
              const SizedBox(height: 12),
              Text(s.workflowStagesTitle,
                  style: const TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  for (var i = 0; i < stages.length; i++)
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 9, vertical: 5),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(10),
                        gradient:
                            i <= stageIdx ? FilmLabTheme.oceanGradient : null,
                        color: i <= stageIdx
                            ? null
                            : FilmLabTheme.oceanBlue.withAlpha(20),
                      ),
                      child: Text(
                        '${i + 1}. ${stages[i]}',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: i <= stageIdx
                              ? Colors.white
                              : Theme.of(sheetCtx).colorScheme.onSurface,
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              if (!isCompleted && current['status'] != 'CANCELLED')
                OutlinedButton.icon(
                  onPressed: () {
                    HapticFeedback.selectionClick();
                    final next = stageIdx + 1;
                    current = {
                      ...current,
                      'stageIndex': next,
                      'status':
                          next >= stages.length - 1 ? 'COMPLETED' : 'CONFIRMED',
                    };
                    onOrderUpdated(current);
                    setSheetState(() {});
                  },
                  icon: const Icon(Icons.fast_forward_rounded, size: 18),
                  label: Text(s.advanceStageSim),
                ),
              for (final j in jobs)
                ListTile(
                  dense: true,
                  leading: const Icon(Icons.movie_filter_outlined),
                  title: Text('${j['filmStock'] ?? ''}'),
                  subtitle: Text('${j['stage'] ?? ''}'),
                ),
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(14),
                  color: FilmLabTheme.oceanBlue.withAlpha(20),
                  border:
                      Border.all(color: FilmLabTheme.skyBlue.withAlpha(110)),
                ),
                child: Row(
                  children: [
                    Icon(Icons.local_shipping_outlined,
                        color: Theme.of(sheetCtx).colorScheme.primary),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(s.logisticsCardLabel,
                              style: const TextStyle(
                                  fontSize: 12, fontWeight: FontWeight.w700)),
                          Text(
                            '$trackingCode • ${current['deliveryMethod'] ?? 'DROP_OFF'}',
                            style: Theme.of(sheetCtx).textTheme.bodySmall,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              if (current['status'] == 'PENDING' ||
                  (!isPaid && current['status'] != 'CANCELLED')) ...[
                FilledButton.tonalIcon(
                  onPressed: isPaid
                      ? null
                      : () async {
                          await onPayVnPay(current);
                          current = {
                            ...current,
                            'paymentStatus': 'PAID_SANDBOX'
                          };
                          onOrderUpdated(current);
                          if (sheetCtx.mounted) setSheetState(() {});
                        },
                  icon: Icon(isPaid
                      ? Icons.check_circle_outline
                      : Icons.payments_outlined),
                  label: Text(isPaid ? s.paidSandboxLabel : s.payVnPaySandbox),
                ),
                const SizedBox(height: 8),
              ],
              if (current['status'] == 'PENDING')
                OutlinedButton(
                  onPressed: () async {
                    await onCancelOrder(current);
                    if (sheetCtx.mounted) Navigator.of(sheetCtx).pop();
                  },
                  child: Text(s.cancelOrderAction),
                ),
              if (isCompleted) ...[
                const Divider(height: 22),
                Text(s.rateLabTitle,
                    style: const TextStyle(fontWeight: FontWeight.w700)),
                const SizedBox(height: 6),
                Row(
                  children: [
                    for (var r = 1; r <= 5; r++)
                      IconButton(
                        onPressed: reviewDone
                            ? null
                            : () => setSheetState(() => stars = r),
                        icon: Icon(
                          r <= stars ? Icons.star : Icons.star_border,
                          color: Colors.amber,
                        ),
                      ),
                  ],
                ),
                TextField(
                  enabled: !reviewDone,
                  decoration: InputDecoration(hintText: s.reviewHint),
                  onChanged: (v) => reviewComment = v,
                ),
                const SizedBox(height: 8),
                FilledButton(
                  onPressed: reviewDone
                      ? null
                      : () async {
                          await onSubmitReview(
                              current, stars, reviewComment.trim());
                          current = {...current, 'reviewed': true};
                          onOrderUpdated(current);
                          if (sheetCtx.mounted) {
                            setSheetState(() => reviewDone = true);
                          }
                        },
                  child:
                      Text(reviewDone ? s.reviewSubmitted : s.submitReviewCta),
                ),
              ],
            ],
          );
        },
      ),
    );
  }

  static Future<void> showDigitalArchiveSheet(
    BuildContext context, {
    required List<Map<String, dynamic>> rolls,
    required AppStrings s,
    required ValueChanged<String> onDownloadSigned,
  }) {
    String selectedStock = '';
    final stocks = rolls
        .map((r) => '${r['filmStock'] ?? ''}')
        .where((st) => st.isNotEmpty)
        .toSet()
        .toList();

    return CinemaModalSheet.show<void>(
      context,
      builder: (ctx) => StatefulBuilder(
        builder: (sheetCtx, setSheetState) {
          final visible = selectedStock.isEmpty
              ? rolls
              : rolls
                  .where((r) => '${r['filmStock'] ?? ''}' == selectedStock)
                  .toList();
          return ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
            children: [
              Text(
                s.archiveSpotlightTitle,
                style: Theme.of(sheetCtx)
                    .textTheme
                    .titleLarge
                    ?.copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    ChoiceChip(
                      label: Text(s.allCities),
                      selected: selectedStock.isEmpty,
                      onSelected: (_) =>
                          setSheetState(() => selectedStock = ''),
                    ),
                    for (final st in stocks) ...[
                      const SizedBox(width: 6),
                      ChoiceChip(
                        label: Text(st),
                        selected: selectedStock == st,
                        onSelected: (_) =>
                            setSheetState(() => selectedStock = st),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 12),
              for (final scan in visible)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Spatial3DCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        CinemaPhotoFrame(
                          asset: scan['asset'] is MobileAssetSpec
                              ? scan['asset'] as MobileAssetSpec
                              : MobileAssets.labNegatives,
                          aspectRatio: 16 / 9,
                          borderRadius: const BorderRadius.vertical(
                              top: Radius.circular(20)),
                          topLeftBadge: CinemaGlassBadge(
                            label: '${scan['filmStock'] ?? ''}',
                          ),
                          topRightBadge: CinemaGlassBadge(
                            icon: Icons.lock_outline,
                            label: '${scan['process'] ?? 'C-41'}',
                            accent: FilmLabTheme.cyanGlow,
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.all(12),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('${scan['fileName'] ?? ''}',
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w700)),
                              const SizedBox(height: 4),
                              Text(
                                '${scan['camera'] ?? ''} • ${scan['lens'] ?? ''} • ${scan['scanSpec'] ?? ''} (${scan['date'] ?? ''})',
                                style: Theme.of(sheetCtx).textTheme.bodySmall,
                              ),
                              const SizedBox(height: 8),
                              FilledButton.tonalIcon(
                                onPressed: () => onDownloadSigned(
                                    '${scan['fileName'] ?? 'scan.tif'}'),
                                icon: const Icon(Icons.download_rounded,
                                    size: 18),
                                label: Text(s.downloadSignedAction),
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
        },
      ),
    );
  }

  static Future<void> showGearDetailSheet(
    BuildContext context, {
    required Map<String, dynamic> item,
    required MobileAssetSpec asset,
    required AppStrings s,
    required ValueChanged<String> onMessageSeller,
    required VoidCallback onReserveSandbox,
  }) {
    String msg = '';
    return CinemaModalSheet.show<void>(
      context,
      builder: (ctx) => ListView(
        shrinkWrap: true,
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
        children: [
          CinemaPhotoFrame(
            asset: asset,
            aspectRatio: 16 / 9,
            borderRadius: BorderRadius.circular(18),
            topLeftBadge:
                CinemaGlassBadge(label: s.categoryLabel(item['category'])),
            topRightBadge: CinemaGlassBadge(
              label:
                  '${item['condition'] ?? s.gearMintBadge} · ${s.gearSandboxBadge}',
              accent: FilmLabTheme.cyanGlow,
            ),
          ),
          const SizedBox(height: 12),
          Text('${item['title'] ?? ''}',
              style: Theme.of(ctx)
                  .textTheme
                  .titleLarge
                  ?.copyWith(fontWeight: FontWeight.bold)),
          const SizedBox(height: 6),
          Row(
            children: [
              Text(
                s.formatVnd(item['priceVnd']),
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  fontFeatures: const [FontFeature.tabularFigures()],
                  color: Theme.of(ctx).colorScheme.primary,
                ),
              ),
              const Spacer(),
              Text(
                '${item['sellerName'] ?? 'FilmLab Seller'} • ★ ${item['sellerRating'] ?? 4.9}',
                style: Theme.of(ctx).textTheme.bodySmall,
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text('${item['description'] ?? s.sandboxNotice}'),
          const SizedBox(height: 12),
          TextField(
            decoration: InputDecoration(
              hintText: s.messageSellerHint,
              suffixIcon: IconButton(
                onPressed: () {
                  Navigator.of(ctx).pop();
                  onMessageSeller(msg.trim());
                },
                icon: const Icon(Icons.send_rounded),
              ),
            ),
            onChanged: (v) => msg = v,
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () {
                    Navigator.of(ctx).pop();
                    onMessageSeller(msg.trim());
                  },
                  icon: const Icon(Icons.chat_bubble_outline, size: 18),
                  label: Text(s.messageSellerAction),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: FilledButton(
                  onPressed: () {
                    Navigator.of(ctx).pop();
                    onReserveSandbox();
                  },
                  child: Text(s.buyGearSandboxCta),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  static Future<void> showCreateListingSheet(
    BuildContext context, {
    required AppStrings s,
    required Future<void> Function({
      required String title,
      required String category,
      required int priceVnd,
      required String condition,
      required String description,
    }) onCreateListing,
  }) {
    String title = '';
    String category = 'CAMERA';
    String condition = 'MINT';
    String priceRaw = '4500000';
    String desc = '';
    bool saving = false;

    return CinemaModalSheet.show<void>(
      context,
      builder: (ctx) => StatefulBuilder(
        builder: (sheetCtx, setSheetState) => ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
          children: [
            Text(
              s.createListingTitle,
              style: Theme.of(sheetCtx)
                  .textTheme
                  .titleLarge
                  ?.copyWith(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 10),
            TextField(
              decoration: InputDecoration(labelText: s.listingTitleLabel),
              onChanged: (v) => title = v,
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 6,
              children: [
                for (final cat in const [
                  'CAMERA',
                  'LENS',
                  'FILM_ROLL',
                  'ACCESSORY'
                ])
                  ChoiceChip(
                    label: Text(s.categoryLabel(cat)),
                    selected: category == cat,
                    onSelected: (_) => setSheetState(() => category = cat),
                  ),
              ],
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              children: [
                for (final cond in const ['MINT', 'NEW', 'GOOD', 'FAIR'])
                  ChoiceChip(
                    label: Text(cond),
                    selected: condition == cond,
                    onSelected: (_) => setSheetState(() => condition = cond),
                  ),
              ],
            ),
            const SizedBox(height: 10),
            TextField(
              keyboardType: TextInputType.number,
              decoration: InputDecoration(labelText: s.listingPriceLabel),
              onChanged: (v) => priceRaw = v,
            ),
            const SizedBox(height: 10),
            TextField(
              minLines: 2,
              maxLines: 3,
              decoration: InputDecoration(labelText: s.listingDescLabel),
              onChanged: (v) => desc = v,
            ),
            const SizedBox(height: 14),
            FilledButton(
              onPressed: saving
                  ? null
                  : () async {
                      if (title.trim().isEmpty) return;
                      setSheetState(() => saving = true);
                      final price = int.tryParse(priceRaw.trim()) ?? 4500000;
                      await onCreateListing(
                        title: title.trim(),
                        category: category,
                        priceVnd: price < 1000 ? 100000 : price,
                        condition: condition,
                        description: desc.trim(),
                      );
                      if (sheetCtx.mounted) Navigator.of(sheetCtx).pop();
                    },
              child: Text(s.publishListingCta),
            ),
          ],
        ),
      ),
    );
  }

  static Future<void> showArticleSheet(
    BuildContext context, {
    required Map<String, dynamic> article,
    required AppStrings s,
    required bool isRegistered,
    required Future<void> Function() onRegister,
  }) {
    final isEvent = article['isEvent'] == true ||
        article['category'] == 'PHOTOWALK' ||
        article['category'] == 'WORKSHOP';
    bool registered = isRegistered;

    return CinemaModalSheet.show<void>(
      context,
      builder: (ctx) => StatefulBuilder(
        builder: (sheetCtx, setSheetState) => ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
          children: [
            Align(
              alignment: Alignment.centerLeft,
              child: CinemaGlassBadge(
                label: s.categoryLabel(article['category']),
                accent: FilmLabTheme.skyBlue,
              ),
            ),
            const SizedBox(height: 10),
            Text('${article['title'] ?? ''}',
                style: Theme.of(sheetCtx)
                    .textTheme
                    .titleLarge
                    ?.copyWith(fontWeight: FontWeight.bold)),
            const SizedBox(height: 10),
            Text('${article['summary'] ?? ''}',
                style: const TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(height: 8),
            Text('${article['body'] ?? article['content'] ?? ''}'),
            if (isEvent) ...[
              const SizedBox(height: 16),
              FilledButton.icon(
                onPressed: registered
                    ? null
                    : () async {
                        await onRegister();
                        if (sheetCtx.mounted) {
                          setSheetState(() => registered = true);
                        }
                      },
                icon: Icon(registered
                    ? Icons.check_circle_outline
                    : Icons.event_available),
                label: Text(registered
                    ? s.registeredEventAction
                    : s.registerEventAction),
              ),
            ],
          ],
        ),
      ),
    );
  }

  static Widget _kvRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Text(label,
                style:
                    const TextStyle(fontSize: 12, fontWeight: FontWeight.w500)),
          ),
          const SizedBox(width: 6),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: const TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                fontFeatures: [FontFeature.tabularFigures()],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
