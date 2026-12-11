import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Clock, Compass, ExternalLink, MapPin, Navigation, Route, Search, Truck } from 'lucide-react';
import { usePlatformStore } from '../../api/PlatformStoreContext';
import { formatCurrencyVnd } from '../../utils/format';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { SpatialCard } from '../../components/spatial/SpatialCard';
import { CinematicImage } from '../../components/spatial/CinematicImage';
import { pickLabCategoryPhoto } from '../../components/spatial/labPhoto';
import type { FilmLab } from '../../types/domain';
import {
  CITY_REFERENCE_CENTERS,
  computeHaversineKm,
  fetchConfiguredRoutePreview,
  isValidWgs84Coord,
  type RoutePreviewResult,
} from './geoUtils';

const LabMapPanel = lazy(() => import('./LabMapPanel'));

type ReferenceOriginMode = 'none' | 'gps' | 'hcmc' | 'hanoi';

export function LabDiscoveryPage() {
  const { t, i18n } = useTranslation(['labs', 'common', 'navigation']);
  const { labs, compareIds, toggleCompareLab } = usePlatformStore();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [city, setCity] = useState(searchParams.get('city') ?? '');
  const [format, setFormat] = useState('');
  const [process, setProcess] = useState('');
  const [pickupOnly, setPickupOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'rating' | 'nearest' | 'turnaround' | 'name'>('rating');
  const [radiusKm, setRadiusKm] = useState<string>('');
  const [selectedLabId, setSelectedLabId] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(true);
  const [focusCoords, setFocusCoords] = useState<{ lat: number; lng: number; zoom: number }>(() => {
    const paramCity = searchParams.get('city') ?? '';
    return CITY_REFERENCE_CENTERS[paramCity] ?? CITY_REFERENCE_CENTERS['Ho Chi Minh City'];
  });
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState<'idle' | 'locating' | 'active' | 'denied'>('idle');
  const [refMode, setRefMode] = useState<ReferenceOriginMode>('none');
  const [routePreview, setRoutePreview] = useState<RoutePreviewResult | null>(null);

  useEffect(() => {
    const paramCity = searchParams.get('city');
    if (paramCity && CITY_REFERENCE_CENTERS[paramCity]) {
      setCity(paramCity);
      setFocusCoords(CITY_REFERENCE_CENTERS[paramCity]);
    }
    const paramSearch = searchParams.get('search');
    if (paramSearch) setSearch(paramSearch);
  }, [searchParams]);

  const approvedLabs = useMemo(() => labs.filter((l) => l.status === 'APPROVED'), [labs]);
  const cities = useMemo(() => Array.from(new Set(approvedLabs.map((l) => l.city))), [approvedLabs]);

  const activeReference = useMemo(() => {
    if (refMode === 'gps' && userCoords) {
      return {
        lat: userCoords.lat,
        lng: userCoords.lng,
        label: t('labs:map.referenceGps'),
      };
    }
    if (refMode === 'hcmc') {
      const c = CITY_REFERENCE_CENTERS['Ho Chi Minh City'];
      return {
        lat: c.lat,
        lng: c.lng,
        label: i18n.language === 'en' ? c.labelEn : c.labelVi,
      };
    }
    if (refMode === 'hanoi') {
      const c = CITY_REFERENCE_CENTERS.Hanoi;
      return {
        lat: c.lat,
        lng: c.lng,
        label: i18n.language === 'en' ? c.labelEn : c.labelVi,
      };
    }
    return null;
  }, [refMode, userCoords, t, i18n.language]);

  const handleUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('denied');
      return;
    }
    setGeoStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (isValidWgs84Coord(coords.lat, coords.lng)) {
          setUserCoords(coords);
          setFocusCoords({ ...coords, zoom: 13.5 });
          setRefMode('gps');
          setSortBy('nearest');
          setGeoStatus('active');
        } else {
          setGeoStatus('denied');
        }
      },
      () => {
        setGeoStatus('denied');
      },
      { enableHighAccuracy: false, timeout: 6000 },
    );
  };

  const handleCityFocus = (targetCity: 'Ho Chi Minh City' | 'Hanoi') => {
    setCity(targetCity);
    setFocusCoords(CITY_REFERENCE_CENTERS[targetCity]);
  };

  const filtered = useMemo<FilmLab[]>(() => {
    const maxRad = radiusKm ? Number(radiusKm) : null;
    const list = approvedLabs
      .map((lab) => {
        const distanceKm =
          activeReference && isValidWgs84Coord(lab.latitude, lab.longitude)
            ? computeHaversineKm(activeReference.lat, activeReference.lng, lab.latitude as number, lab.longitude as number)
            : null;
        return {
          ...lab,
          distanceKm,
          distanceMode: activeReference ? ('STRAIGHT_LINE_HAVERSINE' as const) : undefined,
        };
      })
      .filter((lab) => {
        if (search.trim()) {
          const q = search.toLowerCase();
          const hit =
            lab.name.toLowerCase().includes(q) ||
            lab.city.toLowerCase().includes(q) ||
            (lab.district ?? '').toLowerCase().includes(q) ||
            lab.address.toLowerCase().includes(q) ||
            (lab.description ?? '').toLowerCase().includes(q) ||
            lab.supportedProcesses.some((p) => p.toLowerCase().includes(q));
          if (!hit) return false;
        }
        if (city && lab.city !== city) return false;
        if (format && !lab.supportedFormats.includes(format)) return false;
        if (process && !lab.supportedProcesses.includes(process)) return false;
        if (pickupOnly && !lab.supportsPickup) return false;
        if (maxRad !== null && (lab.distanceKm === null || lab.distanceKm > maxRad)) return false;
        return true;
      });

    if (sortBy === 'nearest' && activeReference) {
      list.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
    } else if (sortBy === 'turnaround') {
      list.sort((a, b) => a.avgTurnaroundHours - b.avgTurnaroundHours);
    } else if (sortBy === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      list.sort((a, b) => b.ratingAvg - a.ratingAvg || a.avgTurnaroundHours - b.avgTurnaroundHours);
    }
    return list;
  }, [approvedLabs, search, city, format, process, pickupOnly, radiusKm, sortBy, activeReference]);

  const handleSelectLab = useCallback(
    (labId: string) => {
      setSelectedLabId(labId);
      const found = filtered.find((l) => l.id === labId);
      if (found && isValidWgs84Coord(found.latitude, found.longitude)) {
        setFocusCoords({ lat: found.latitude as number, lng: found.longitude as number, zoom: 14.5 });
      }
    },
    [filtered],
  );

  const selectedLab = useMemo(
    () => filtered.find((l) => l.id === selectedLabId) ?? null,
    [filtered, selectedLabId],
  );

  // Query configured self-hosted OSRM route ONLY when explicitly configured; never fabricates routes
  useEffect(() => {
    let cancelled = false;
    if (!selectedLab || !isValidWgs84Coord(selectedLab.latitude, selectedLab.longitude)) {
      setRoutePreview(null);
      return undefined;
    }
    const origin = activeReference ? { lat: activeReference.lat, lng: activeReference.lng } : null;
    fetchConfiguredRoutePreview(origin, {
      lat: selectedLab.latitude as number,
      lng: selectedLab.longitude as number,
    }).then((res) => {
      if (!cancelled) setRoutePreview(res);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedLab, activeReference]);

  return (
    <div className="fl-labs-page">
      {/* Section Header + Sub-Nav Tabs */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <span className="fl-eyebrow">{t('labs:eyebrow')}</span>
            <h1 style={{ margin: '0.45rem 0 0', fontSize: 'clamp(1.5rem, 2.5vw, 1.9rem)' }}>{t('labs:title')}</h1>
            <p style={{ margin: '0.4rem 0 0', color: 'var(--fl-text-secondary)', maxWidth: '720px', fontSize: '0.9375rem' }}>
              {t('labs:subtitle')}
            </p>
          </div>
          <button
            type="button"
            className="fl-btn-secondary"
            onClick={() => setShowMap((v) => !v)}
            style={{ fontSize: '0.8125rem' }}
          >
            <Compass size={15} /> {t('labs:map.toggleMap')}
          </button>
        </div>

        <nav aria-label={t('navigation:labsSubNav')} className="fl-subnav-tabs" data-nav-scope="labs-subnav">
          <Link to="/labs" aria-current="page" className="fl-subnav-tab fl-subnav-tab--active">
            {t('labs:tabs.directory')}
          </Link>
          <Link to="/labs/compare" className="fl-subnav-tab">
            {t('labs:tabs.compare')} ({compareIds.length})
          </Link>
        </nav>
      </div>

      {/* Unified Glass Filter Dock */}
      <SpatialCard as="section" variant="glass" aria-label={t('labs:searchPlaceholder')} className="fl-lab-filter-dock">
        <div className="fl-lab-dock-geo">
          <button
            type="button"
            className="fl-pill-filter"
            aria-pressed={city === 'Ho Chi Minh City'}
            onClick={() => handleCityFocus('Ho Chi Minh City')}
          >
            {t('labs:map.focusHcmc')}
          </button>
          <button
            type="button"
            className="fl-pill-filter"
            aria-pressed={city === 'Hanoi'}
            onClick={() => handleCityFocus('Hanoi')}
          >
            {t('labs:map.focusHanoi')}
          </button>
          <button
            type="button"
            className="fl-pill-filter"
            aria-pressed={city === ''}
            onClick={() => setCity('')}
          >
            {t('labs:allCities')}
          </button>
          <button
            type="button"
            className="fl-btn-secondary"
            style={{ padding: '0.35rem 0.85rem', fontSize: '0.8125rem' }}
            onClick={handleUseMyLocation}
          >
            <Navigation size={14} />
            {geoStatus === 'locating' ? t('labs:map.locating') : t('labs:map.useMyLocation')}
          </button>

          <select
            id="labs-reference-point"
            name="referencePoint"
            className="fl-select"
            aria-label={t('labs:map.referencePointLabel')}
            value={refMode}
            onChange={(e) => {
              const next = e.target.value as ReferenceOriginMode;
              setRefMode(next);
              if (next === 'hcmc') setFocusCoords(CITY_REFERENCE_CENTERS['Ho Chi Minh City']);
              if (next === 'hanoi') setFocusCoords(CITY_REFERENCE_CENTERS.Hanoi);
            }}
            style={{ width: 'auto', minWidth: '215px', padding: '0.35rem 0.7rem', fontSize: '0.8125rem' }}
          >
            <option value="none">{t('labs:map.referenceNone')}</option>
            {userCoords && <option value="gps">{t('labs:map.referenceGps')}</option>}
            <option value="hcmc">{t('labs:map.referenceHcmc')}</option>
            <option value="hanoi">{t('labs:map.referenceHanoi')}</option>
          </select>

          {geoStatus === 'active' && (
            <span style={{ fontSize: '0.8125rem', color: 'var(--fl-status-success)', fontWeight: 600 }}>
              {t('labs:map.locationActive')}
            </span>
          )}
          {geoStatus === 'denied' && (
            <span data-testid="geo-denied-notice" style={{ fontSize: '0.8125rem', color: 'var(--fl-status-warning)', fontWeight: 600 }}>
              {t('labs:map.locationDenied')}
            </span>
          )}
        </div>

        <div className="fl-lab-filter-bar">
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: '10px', top: '12px', color: 'var(--fl-text-muted)' }} />
            <input
              id="labs-search"
              name="search"
              type="search"
              autoComplete="off"
              className="fl-input"
              style={{ paddingLeft: '2rem' }}
              placeholder={t('labs:searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t('labs:searchPlaceholder')}
            />
          </div>

          <select
            id="labs-filter-city"
            name="city"
            className="fl-select"
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              if (CITY_REFERENCE_CENTERS[e.target.value]) setFocusCoords(CITY_REFERENCE_CENTERS[e.target.value]);
            }}
            aria-label={t('labs:allCities')}
          >
            <option value="">{t('labs:allCities')}</option>
            {cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select id="labs-filter-format" name="format" className="fl-select" value={format} onChange={(e) => setFormat(e.target.value)} aria-label={t('labs:allFormats')}>
            <option value="">{t('labs:allFormats')}</option>
            <option value="35mm">35mm</option>
            <option value="120">{t('labs:formatMedium')}</option>
          </select>

          <select id="labs-filter-process" name="process" className="fl-select" value={process} onChange={(e) => setProcess(e.target.value)} aria-label={t('labs:allProcesses')}>
            <option value="">{t('labs:allProcesses')}</option>
            <option value="C-41">C-41</option>
            <option value="B&W">B&amp;W</option>
            <option value="ECN-2">ECN-2</option>
            <option value="E-6">E-6</option>
          </select>

          <select id="labs-filter-radius" name="radius" className="fl-select" value={radiusKm} onChange={(e) => setRadiusKm(e.target.value)} aria-label={t('labs:radiusLabel')}>
            <option value="">{t('labs:allRadius')}</option>
            <option value="5">≤ 5 {t('common:km')}</option>
            <option value="10">≤ 10 {t('common:km')}</option>
            <option value="25">≤ 25 {t('common:km')}</option>
            <option value="50">≤ 50 {t('common:km')}</option>
          </select>

          <select
            id="labs-sort"
            name="sort"
            className="fl-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'rating' | 'nearest' | 'turnaround' | 'name')}
            aria-label={t('labs:sortLabel')}
          >
            <option value="rating">{t('labs:sortOptions.rating')}</option>
            <option value="nearest">{t('labs:sortOptions.nearest')}</option>
            <option value="turnaround">{t('labs:sortOptions.turnaround')}</option>
            <option value="name">{t('labs:sortOptions.name')}</option>
          </select>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer' }}>
            <input
              id="labs-filter-pickup"
              name="pickupOnly"
              type="checkbox"
              checked={pickupOnly}
              onChange={(e) => setPickupOnly(e.target.checked)}
            />
            {t('labs:pickupSupported')}
          </label>
        </div>
      </SpatialCard>

      {/* Selected Lab Honest Routing Notice */}
      {selectedLab && (
        <SpatialCard
          variant="glass"
          data-testid="lab-routing-status"
          style={{
            padding: '0.82rem 1.05rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.6rem',
            fontSize: '0.8125rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--fl-text-secondary)' }}>
            <Route size={15} style={{ color: 'var(--fl-brand-primary)', flexShrink: 0 }} aria-hidden="true" />
            <span>
              <strong>{selectedLab.name}:</strong>{' '}
              {routePreview?.status === 'available'
                ? t('labs:map.routeSummary', {
                    km: routePreview.distanceKm,
                    min: routePreview.durationMinutes ?? '—',
                  })
                : t('labs:map.routingUnavailable')}
            </span>
          </div>
          {isValidWgs84Coord(selectedLab.latitude, selectedLab.longitude) && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${selectedLab.latitude},${selectedLab.longitude}`}
              target="_blank"
              rel="noopener noreferrer"
              className="fl-btn-secondary"
              style={{ fontSize: '0.75rem', padding: '0.3rem 0.7rem' }}
            >
              <ExternalLink size={12} aria-hidden="true" /> {t('labs:map.directions')}
            </a>
          )}
        </SpatialCard>
      )}

      {/* Split Map + Synchronized Cards Layout */}
      <div className={showMap ? 'fl-split-map-layout' : ''}>
        {showMap && (
          <Suspense fallback={<div className="fl-map-frame fl-skeleton" />}>
            <LabMapPanel
              labs={filtered}
              selectedLabId={selectedLabId}
              onSelectLab={handleSelectLab}
              focusCoords={focusCoords}
              userCoords={userCoords}
              routePreview={routePreview}
            />
          </Suspense>
        )}

        <div>
          {filtered.length === 0 ? (
            <div className="fl-card" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--fl-text-secondary)' }}>
              {t('common:emptyState')}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: showMap ? '1fr' : 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1rem' }}>
              {filtered.map((lab) => {
                const categoryPhoto = pickLabCategoryPhoto(lab.id);
                const isCompared = compareIds.includes(lab.id);
                const isSelected = selectedLabId === lab.id;
                const isDirectoryOnly = lab.directoryType === 'DIRECTORY_ONLY';
                const prices = lab.services.map((s) => s.priceVnd);
                const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
                const mapsQuery = isValidWgs84Coord(lab.latitude, lab.longitude)
                  ? `${lab.latitude},${lab.longitude}`
                  : encodeURIComponent(`${lab.name}, ${lab.address}`);

                return (
                  <SpatialCard
                    as="article"
                    key={lab.id}
                    variant="canvas"
                    interactive
                    className="fl-lab-card"
                    data-selected={isSelected ? 'true' : 'false'}
                    tabIndex={0}
                    onClick={() => handleSelectLab(lab.id)}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectLab(lab.id);
                      }
                    }}
                  >
                    <CinematicImage
                      src={categoryPhoto.src}
                      alt={t('common:home.neutralLabPhotoAlt')}
                      width={categoryPhoto.width}
                      height={categoryPhoto.height}
                      aspectRatio="16 / 5"
                      sizes="(max-width: 1024px) 100vw, 520px"
                      loading="lazy"
                      className="fl-lab-card-media"
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{lab.name}</h2>
                          <StatusBadge tone={isDirectoryOnly ? 'warning' : 'info'}>
                            {isDirectoryOnly ? t('labs:map.directoryOnlyBadge') : t('labs:map.partnerBadge')}
                          </StatusBadge>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8125rem', color: 'var(--fl-text-muted)', marginTop: '4px' }}>
                          <MapPin size={13} /> {lab.city} • {lab.address}
                        </div>
                        <div
                          style={{
                            fontSize: '0.75rem',
                            color: typeof lab.distanceKm === 'number' ? 'var(--fl-brand-primary)' : 'var(--fl-text-muted)',
                            fontWeight: typeof lab.distanceKm === 'number' ? 600 : 400,
                            marginTop: '3px',
                          }}
                        >
                          {typeof lab.distanceKm === 'number' && activeReference
                            ? t('labs:map.straightLineFromCity', {
                                km: lab.distanceKm.toFixed(1),
                                ref: activeReference.label,
                              })
                            : t('labs:map.distanceUnavailable')}
                        </div>
                      </div>
                      <StatusBadge tone="success">★ {lab.ratingAvg.toFixed(2)}</StatusBadge>
                    </div>

                    <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--fl-text-secondary)', lineHeight: 1.5 }}>
                      {lab.description}
                    </p>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                      {lab.supportedFormats.map((f) => <StatusBadge key={f} tone="info">{f}</StatusBadge>)}
                      {lab.supportedProcesses.map((p) => <StatusBadge key={p} tone="neutral">{p}</StatusBadge>)}
                      {lab.supportsPickup && (
                        <StatusBadge tone="success">
                          <Truck size={12} style={{ marginRight: '4px' }} /> {t('labs:pickupBadge')}
                        </StatusBadge>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', fontSize: '0.8125rem', color: 'var(--fl-text-secondary)' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={14} /> {lab.avgTurnaroundHours} {t('common:hours')}
                      </span>
                      <span className="fl-price-block">
                        <span className="fl-price-label">{t('labs:price')}</span>
                        <strong className="fl-price-amount">
                          {minPrice > 0 ? `${formatCurrencyVnd(minPrice, i18n.language)}+` : '—'}
                        </strong>
                      </span>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--fl-brand-primary)', fontWeight: 600 }}
                      >
                        <ExternalLink size={13} /> {t('labs:map.directions')}
                      </a>
                    </div>

                    {isDirectoryOnly && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--fl-status-warning)' }}>
                        {t('labs:map.directoryOnlyNote')}
                      </div>
                    )}

                    <div
                      style={{
                        marginTop: 'auto',
                        paddingTop: '0.8rem',
                        borderTop: '1px solid var(--fl-border-hairline)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '0.5rem',
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="fl-btn-secondary"
                        style={{ fontSize: '0.8125rem', padding: '0.35rem 0.75rem' }}
                        onClick={() => toggleCompareLab(lab.id)}
                      >
                        {isCompared ? t('labs:selectedForCompare') : t('labs:compareAction')}
                      </button>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <Link to={`/labs/${lab.id}`} className="fl-btn-secondary" style={{ fontSize: '0.8125rem', padding: '0.35rem 0.75rem' }}>
                          {t('common:viewDetails')}
                        </Link>
                        {!isDirectoryOnly && (
                          <Link to={`/customer/orders/new?labId=${lab.id}`} className="fl-btn-primary" style={{ fontSize: '0.8125rem', padding: '0.35rem 0.85rem' }}>
                            {t('labs:bookNow')}
                          </Link>
                        )}
                      </div>
                    </div>
                  </SpatialCard>
                );
              })}
            </div>
          )}
          {filtered.length > 0 && (
            <p className="fl-lab-photo-note">{t('common:home.neutralLabPhotoCaption')}</p>
          )}
        </div>
      </div>
    </div>
  );
}
