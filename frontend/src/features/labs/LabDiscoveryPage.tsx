import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Clock, Compass, ExternalLink, MapPin, Navigation, Search, Truck } from 'lucide-react';
import { usePlatformStore } from '../../api/PlatformStoreContext';
import { formatCurrencyVnd } from '../../utils/format';
import { StatusBadge } from '../../components/shared/StatusBadge';
import type { FilmLab } from '../../types/domain';

const LabMapPanel = lazy(() => import('./LabMapPanel'));

const CITY_CENTERS: Record<string, { lat: number; lng: number; zoom: number }> = {
  'Ho Chi Minh City': { lat: 10.7829, lng: 106.7009, zoom: 12 },
  Hanoi: { lat: 21.0339, lng: 105.852, zoom: 12 },
  'Da Nang': { lat: 16.0678, lng: 108.2208, zoom: 12 },
};

function computeHaversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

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
    return CITY_CENTERS[paramCity] ?? CITY_CENTERS['Ho Chi Minh City'];
  });
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState<'idle' | 'locating' | 'active' | 'denied'>('idle');

  useEffect(() => {
    const paramCity = searchParams.get('city');
    if (paramCity && CITY_CENTERS[paramCity]) {
      setCity(paramCity);
      setFocusCoords(CITY_CENTERS[paramCity]);
    }
    const paramSearch = searchParams.get('search');
    if (paramSearch) setSearch(paramSearch);
  }, [searchParams]);

  const approvedLabs = useMemo(() => labs.filter((l) => l.status === 'APPROVED'), [labs]);
  const cities = useMemo(() => Array.from(new Set(approvedLabs.map((l) => l.city))), [approvedLabs]);

  const handleUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('denied');
      return;
    }
    setGeoStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(coords);
        setFocusCoords({ ...coords, zoom: 13 });
        setSortBy('nearest');
        setGeoStatus('active');
      },
      () => {
        setGeoStatus('denied');
      },
      { enableHighAccuracy: false, timeout: 6000 },
    );
  };

  const handleCityFocus = (targetCity: 'Ho Chi Minh City' | 'Hanoi') => {
    setCity(targetCity);
    setFocusCoords(CITY_CENTERS[targetCity]);
  };

  const referenceCoords = userCoords ?? { lat: focusCoords.lat, lng: focusCoords.lng };

  const filtered = useMemo<FilmLab[]>(() => {
    const maxRad = radiusKm ? Number(radiusKm) : null;
    const list = approvedLabs
      .map((lab) => {
        const distanceKm =
          typeof lab.latitude === 'number' && typeof lab.longitude === 'number'
            ? computeHaversineKm(referenceCoords.lat, referenceCoords.lng, lab.latitude, lab.longitude)
            : null;
        return { ...lab, distanceKm, distanceMode: 'STRAIGHT_LINE_HAVERSINE' as const };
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

    if (sortBy === 'nearest') {
      list.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
    } else if (sortBy === 'turnaround') {
      list.sort((a, b) => a.avgTurnaroundHours - b.avgTurnaroundHours);
    } else if (sortBy === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      list.sort((a, b) => b.ratingAvg - a.ratingAvg || a.avgTurnaroundHours - b.avgTurnaroundHours);
    }
    return list;
  }, [approvedLabs, search, city, format, process, pickupOnly, radiusKm, sortBy, referenceCoords.lat, referenceCoords.lng]);

  const handleSelectLab = useCallback(
    (labId: string) => {
      setSelectedLabId(labId);
      const found = filtered.find((l) => l.id === labId);
      if (found && typeof found.latitude === 'number' && typeof found.longitude === 'number') {
        setFocusCoords({ lat: found.latitude, lng: found.longitude, zoom: 14 });
      }
    },
    [filtered],
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Section Header + Sub-Nav Tabs (Exclusive Active State) */}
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

      {/* Geo Focus Bar (HCMC, Hanoi, Opt-In Geolocation) */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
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
        {geoStatus === 'active' && (
          <span style={{ fontSize: '0.8125rem', color: 'var(--fl-status-success)' }}>
            {t('labs:map.locationActive')}
          </span>
        )}
        {geoStatus === 'denied' && (
          <span style={{ fontSize: '0.8125rem', color: 'var(--fl-status-warning)' }}>
            {t('labs:map.locationDenied')}
          </span>
        )}
      </div>

      {/* Filter Bar */}
      <div
        className="fl-card"
        style={{
          padding: '1rem',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
          gap: '0.75rem',
          alignItems: 'center',
        }}
      >
        <div style={{ position: 'relative' }}>
          <Search size={15} style={{ position: 'absolute', left: '10px', top: '12px', color: 'var(--fl-text-muted)' }} />
          <input
            type="search"
            className="fl-input"
            style={{ paddingLeft: '2rem' }}
            placeholder={t('labs:searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={t('labs:searchPlaceholder')}
          />
        </div>

        <select className="fl-select" value={city} onChange={(e) => {
          setCity(e.target.value);
          if (CITY_CENTERS[e.target.value]) setFocusCoords(CITY_CENTERS[e.target.value]);
        }} aria-label={t('labs:allCities')}>
          <option value="">{t('labs:allCities')}</option>
          {cities.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <select className="fl-select" value={format} onChange={(e) => setFormat(e.target.value)} aria-label={t('labs:allFormats')}>
          <option value="">{t('labs:allFormats')}</option>
          <option value="35mm">35mm</option>
          <option value="120">{t('labs:formatMedium')}</option>
        </select>

        <select className="fl-select" value={process} onChange={(e) => setProcess(e.target.value)} aria-label={t('labs:allProcesses')}>
          <option value="">{t('labs:allProcesses')}</option>
          <option value="C-41">C-41</option>
          <option value="B&W">B&W</option>
          <option value="ECN-2">ECN-2</option>
          <option value="E-6">E-6</option>
        </select>

        <select className="fl-select" value={radiusKm} onChange={(e) => setRadiusKm(e.target.value)} aria-label={t('labs:radiusLabel')}>
          <option value="">{t('labs:allRadius')}</option>
          <option value="5">≤ 5 {t('common:km')}</option>
          <option value="10">≤ 10 {t('common:km')}</option>
          <option value="25">≤ 25 {t('common:km')}</option>
          <option value="50">≤ 50 {t('common:km')}</option>
        </select>

        <select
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

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', cursor: 'pointer' }}>
          <input type="checkbox" checked={pickupOnly} onChange={(e) => setPickupOnly(e.target.checked)} />
          {t('labs:pickupSupported')}
        </label>
      </div>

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
                const isCompared = compareIds.includes(lab.id);
                const isSelected = selectedLabId === lab.id;
                const isDirectoryOnly = lab.directoryType === 'DIRECTORY_ONLY';
                const prices = lab.services.map((s) => s.priceVnd);
                const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
                const mapsQuery =
                  typeof lab.latitude === 'number' && typeof lab.longitude === 'number'
                    ? `${lab.latitude},${lab.longitude}`
                    : encodeURIComponent(`${lab.name}, ${lab.address}`);

                return (
                  <article
                    key={lab.id}
                    className="fl-surface-canvas"
                    onClick={() => handleSelectLab(lab.id)}
                    style={{
                      padding: '1.2rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.75rem',
                      borderColor: isSelected ? 'var(--fl-brand-primary)' : undefined,
                      cursor: 'pointer',
                    }}
                  >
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
                        {typeof lab.distanceKm === 'number' && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--fl-brand-primary)', fontWeight: 600, marginTop: '3px' }}>
                            {t('labs:map.distanceKm', { km: lab.distanceKm.toFixed(1) })}
                          </div>
                        )}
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
                      <span>
                        {t('labs:price')}: <strong>{minPrice > 0 ? `${formatCurrencyVnd(minPrice, i18n.language)}+` : '—'}</strong>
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
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
