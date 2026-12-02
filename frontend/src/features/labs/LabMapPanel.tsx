import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import maplibregl from 'maplibre-gl';
import type { GeoJSONSource, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { PMTiles, Protocol } from 'pmtiles';
import { DARK, LIGHT, layers, type Flavor } from '@protomaps/basemaps';
import { Compass, Layers, LocateFixed, Maximize2 } from 'lucide-react';
import { useTheme } from '../../theme/ThemeContext';
import { formatCurrencyVnd } from '../../utils/format';
import type { FilmLab } from '../../types/domain';
import { isValidWgs84Coord, type RoutePreviewResult } from './geoUtils';

function readCssColorToken(name: string, fallbackHex: string): string {
  if (typeof window === 'undefined') return fallbackHex;
  const value = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallbackHex;
}

function resolveAbsoluteUrl(urlOrPath: string): string {
  if (/^https?:\/\//i.test(urlOrPath)) return urlOrPath;
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:5173';
  return `${origin}${urlOrPath.startsWith('/') ? '' : '/'}${urlOrPath}`;
}

let pmtilesProtocolSingleton: Protocol | null = null;
function ensurePmtilesProtocol(): Protocol {
  if (!pmtilesProtocolSingleton) {
    pmtilesProtocolSingleton = new Protocol();
    maplibregl.addProtocol('pmtiles', pmtilesProtocolSingleton.tile);
  }
  return pmtilesProtocolSingleton;
}

function buildWaterOceanFlavor(mode: 'light' | 'dark'): Flavor {
  if (mode === 'dark') {
    return {
      ...DARK,
      background: '#071421',
      earth: '#0b1928',
      water: '#0c4a6e',
      ocean_label: '#38bdf8',
      park_a: '#0f2d2b',
      park_b: '#123634',
      wood_a: '#0e2827',
      wood_b: '#11302e',
      buildings: '#142a40',
      boundaries: '#385675',
      highway: '#0284c7',
      highway_casing_early: '#082f49',
      highway_casing_late: '#082f49',
      major: '#1e3a56',
      major_casing_early: '#0f2033',
      major_casing_late: '#0f2033',
      minor_a: '#152b41',
      minor_b: '#122538',
      minor_casing: '#0c1b2a',
      city_label: '#f8fbff',
      city_label_halo: '#071421',
      subplace_label: '#cbd5e1',
      subplace_label_halo: '#071421',
      roads_label_major: '#e2e8f0',
      roads_label_major_halo: '#071421',
      roads_label_minor: '#94a3b8',
      roads_label_minor_halo: '#071421',
    };
  }
  return {
    ...LIGHT,
    background: '#eaf6ff',
    earth: '#f8fbff',
    water: '#7dd3fc',
    ocean_label: '#0369a1',
    park_a: '#d8f3dc',
    park_b: '#ccead3',
    wood_a: '#ccead3',
    wood_b: '#bee3c8',
    buildings: '#dce7f3',
    boundaries: '#7ea2c4',
    highway: '#f59e0b',
    highway_casing_early: '#b45309',
    highway_casing_late: '#b45309',
    major: '#ffffff',
    major_casing_early: '#b8cbe0',
    major_casing_late: '#b8cbe0',
    minor_a: '#ffffff',
    minor_b: '#f1f6fb',
    minor_casing: '#cbd5e1',
    city_label: '#071421',
    city_label_halo: '#ffffff',
    subplace_label: '#334e68',
    subplace_label_halo: '#ffffff',
    roads_label_major: '#0f2033',
    roads_label_major_halo: '#ffffff',
    roads_label_minor: '#334e68',
    roads_label_minor_halo: '#ffffff',
  };
}

function buildBasemapStyle(
  pmtilesUrl: string,
  mode: 'light' | 'dark',
  lang: 'vi' | 'en',
): StyleSpecification {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:5173';
  const baseLayers = layers('protomaps', buildWaterOceanFlavor(mode), { lang });

  // Upgrade flat buildings to crisp subtle 3D extrusion when zoomed to street level (z14+)
  const upgradedLayers = baseLayers.map((layer) => {
    if (layer.id === 'buildings') {
      return {
        ...layer,
        type: 'fill-extrusion',
        minzoom: 13.5,
        paint: {
          'fill-extrusion-color': mode === 'dark' ? '#17344f' : '#d5e2f0',
          'fill-extrusion-height': ['coalesce', ['get', 'height'], 8],
          'fill-extrusion-base': ['coalesce', ['get', 'min_height'], 0],
          'fill-extrusion-opacity': 0.55,
        },
      };
    }
    return layer;
  });

  return {
    version: 8,
    name: `filmlab-${mode}`,
    sprite: `${origin}/maps/sprites/v4/${mode === 'dark' ? 'dark' : 'light'}`,
    glyphs: `${origin}/maps/fonts/{fontstack}/{range}.pbf`,
    sources: {
      protomaps: {
        type: 'vector',
        url: `pmtiles://${pmtilesUrl}`,
        attribution: '© OpenStreetMap contributors · Protomaps',
      },
    },
    layers: upgradedLayers as StyleSpecification['layers'],
  };
}

interface LabMapPanelProps {
  labs: FilmLab[];
  selectedLabId: string | null;
  onSelectLab: (labId: string) => void;
  focusCoords: { lat: number; lng: number; zoom?: number };
  userCoords: { lat: number; lng: number } | null;
  routePreview?: RoutePreviewResult | null;
}

const DEFAULT_PMTILES_PATH =
  ((import.meta.env.VITE_MAP_PMTILES_URL as string | undefined) || '').trim() ||
  '/maps/data/filmlab-vn-metro.pmtiles';

export function LabMapPanel({
  labs,
  selectedLabId,
  onSelectLab,
  focusCoords,
  userCoords,
  routePreview,
}: LabMapPanelProps) {
  const { t, i18n } = useTranslation(['labs']);
  const { resolved } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const styleLoadedRef = useRef(false);
  const [mapStatus, setMapStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [is3dPitch, setIs3dPitch] = useState(false);

  const resolvedPmtilesUrl = useMemo(() => resolveAbsoluteUrl(DEFAULT_PMTILES_PATH), []);
  const mapLang = i18n.language === 'en' ? 'en' : 'vi';

  const validLabs = useMemo(
    () => labs.filter((l) => isValidWgs84Coord(l.latitude, l.longitude)),
    [labs],
  );

  const labsRef = useRef(validLabs);
  const selectedLabIdRef = useRef(selectedLabId);
  const userCoordsRef = useRef(userCoords);
  const routePreviewRef = useRef(routePreview);
  const onSelectLabRef = useRef(onSelectLab);
  labsRef.current = validLabs;
  selectedLabIdRef.current = selectedLabId;
  userCoordsRef.current = userCoords;
  routePreviewRef.current = routePreview;
  onSelectLabRef.current = onSelectLab;

  const buildLabsGeoJson = useCallback((): GeoJSON.FeatureCollection<GeoJSON.Point> => {
    return {
      type: 'FeatureCollection',
      features: labsRef.current.map((lab) => {
        const prices = lab.services.map((s) => s.priceVnd);
        const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
        return {
          type: 'Feature',
          id: lab.id,
          geometry: {
            type: 'Point',
            coordinates: [lab.longitude as number, lab.latitude as number],
          },
          properties: {
            id: lab.id,
            name: lab.name,
            city: lab.city,
            district: lab.district ?? '',
            address: lab.address,
            directoryType: lab.directoryType ?? 'PARTNER',
            selected: lab.id === selectedLabIdRef.current ? 1 : 0,
            distanceKm: typeof lab.distanceKm === 'number' ? lab.distanceKm : -1,
            minPrice,
          },
        };
      }),
    };
  }, []);

  const openPopupForLab = useCallback(
    (map: maplibregl.Map, lab: FilmLab) => {
      if (!isValidWgs84Coord(lab.latitude, lab.longitude)) return;
      popupRef.current?.remove();

      // Build popup strictly via DOM nodes (zero innerHTML for XSS safety)
      const root = document.createElement('div');
      root.style.display = 'flex';
      root.style.flexDirection = 'column';
      root.style.gap = '4px';
      root.style.minWidth = '210px';
      root.style.maxWidth = '270px';

      const title = document.createElement('strong');
      title.style.fontSize = '0.9rem';
      title.textContent = lab.name;
      root.appendChild(title);

      const meta = document.createElement('span');
      meta.style.fontSize = '0.75rem';
      meta.style.color = 'var(--fl-text-secondary)';
      meta.textContent = `${lab.city}${lab.district ? ` · ${lab.district}` : ''} — ${lab.address}`;
      root.appendChild(meta);

      const badge = document.createElement('span');
      badge.style.fontSize = '0.72rem';
      badge.style.fontWeight = '600';
      badge.style.color = 'var(--fl-brand-primary)';
      badge.textContent =
        lab.directoryType === 'DIRECTORY_ONLY'
          ? t('labs:map.directoryOnlyBadge')
          : t('labs:map.partnerBadge');
      root.appendChild(badge);

      const prices = lab.services.map((s) => s.priceVnd);
      const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
      if (minPrice > 0) {
        const priceEl = document.createElement('span');
        priceEl.style.fontSize = '0.75rem';
        priceEl.textContent = `${t('labs:price')}: ${formatCurrencyVnd(minPrice, i18n.language)}+`;
        root.appendChild(priceEl);
      }

      if (typeof lab.distanceKm === 'number') {
        const distEl = document.createElement('span');
        distEl.style.fontSize = '0.75rem';
        distEl.style.fontWeight = '600';
        distEl.textContent = t('labs:map.distanceKm', { km: lab.distanceKm.toFixed(1) });
        root.appendChild(distEl);
      }

      const detailLink = document.createElement('a');
      detailLink.href = `/labs/${lab.id}`;
      detailLink.textContent = t('labs:map.viewDetailsAction');
      detailLink.style.marginTop = '4px';
      detailLink.style.fontSize = '0.78rem';
      detailLink.style.fontWeight = '700';
      detailLink.style.color = 'var(--fl-brand-primary)';
      root.appendChild(detailLink);

      popupRef.current = new maplibregl.Popup({ offset: 14, closeButton: true })
        .setLngLat([lab.longitude as number, lab.latitude as number])
        .setDOMContent(root)
        .addTo(map);
    },
    [i18n.language, t],
  );

  const syncOverlaySourcesAndLayers = useCallback(
    (map: maplibregl.Map) => {
      if (!styleLoadedRef.current) return;

      const brandPrimary = readCssColorToken('--fl-brand-primary', '#0369a1');
      const onPrimary = readCssColorToken('--fl-brand-on-primary', '#ffffff');
      const accentAmber = readCssColorToken('--fl-accent-film-amber', '#b45309');
      const accentSky = readCssColorToken('--fl-accent-sky', '#0ea5e9');
      const textPrimary = readCssColorToken('--fl-text-primary', '#071421');
      const textMuted = readCssColorToken('--fl-text-muted', '#51687d');
      const canvasBg = readCssColorToken('--fl-bg-canvas', '#ffffff');

      // 1. Optional routing polyline source + layer
      const routeData: GeoJSON.FeatureCollection =
        routePreviewRef.current?.status === 'available' && routePreviewRef.current.coordinates
          ? {
              type: 'FeatureCollection',
              features: [
                {
                  type: 'Feature',
                  geometry: {
                    type: 'LineString',
                    coordinates: routePreviewRef.current.coordinates,
                  },
                  properties: {},
                },
              ],
            }
          : { type: 'FeatureCollection', features: [] };

      if (!map.getSource('filmlab-route')) {
        map.addSource('filmlab-route', { type: 'geojson', data: routeData });
        map.addLayer({
          id: 'filmlab-route-line',
          type: 'line',
          source: 'filmlab-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': accentSky,
            'line-width': 4,
            'line-opacity': 0.88,
          },
        });
      } else {
        (map.getSource('filmlab-route') as GeoJSONSource).setData(routeData);
      }

      // 2. Active user browser origin pin
      const uCoords = userCoordsRef.current;
      const userData: GeoJSON.FeatureCollection =
        uCoords && isValidWgs84Coord(uCoords.lat, uCoords.lng)
          ? {
              type: 'FeatureCollection',
              features: [
                {
                  type: 'Feature',
                  geometry: { type: 'Point', coordinates: [uCoords.lng, uCoords.lat] },
                  properties: {},
                },
              ],
            }
          : { type: 'FeatureCollection', features: [] };

      if (!map.getSource('filmlab-user-location')) {
        map.addSource('filmlab-user-location', { type: 'geojson', data: userData });
        map.addLayer({
          id: 'filmlab-user-halo',
          type: 'circle',
          source: 'filmlab-user-location',
          paint: {
            'circle-radius': 14,
            'circle-color': accentSky,
            'circle-opacity': 0.22,
          },
        });
        map.addLayer({
          id: 'filmlab-user-dot',
          type: 'circle',
          source: 'filmlab-user-location',
          paint: {
            'circle-radius': 6,
            'circle-color': accentSky,
            'circle-stroke-width': 2,
            'circle-stroke-color': '#ffffff',
          },
        });
      } else {
        (map.getSource('filmlab-user-location') as GeoJSONSource).setData(userData);
      }

      // 3. Clustered Film Labs source + layers
      const labData = buildLabsGeoJson();
      if (!map.getSource('filmlab-labs')) {
        map.addSource('filmlab-labs', {
          type: 'geojson',
          data: labData,
          cluster: true,
          clusterMaxZoom: 12,
          clusterRadius: 42,
        });

        map.addLayer({
          id: 'filmlab-clusters',
          type: 'circle',
          source: 'filmlab-labs',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': brandPrimary,
            'circle-radius': ['step', ['get', 'point_count'], 17, 6, 22, 15, 26],
            'circle-stroke-width': 2.5,
            'circle-stroke-color': onPrimary,
          },
        });

        map.addLayer({
          id: 'filmlab-cluster-count',
          type: 'symbol',
          source: 'filmlab-labs',
          filter: ['has', 'point_count'],
          layout: {
            'text-field': ['get', 'point_count_abbreviated'],
            'text-font': ['Noto Sans Medium'],
            'text-size': 12,
          },
          paint: {
            'text-color': onPrimary,
          },
        });

        map.addLayer({
          id: 'filmlab-lab-selected-halo',
          type: 'circle',
          source: 'filmlab-labs',
          filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'selected'], 1]],
          paint: {
            'circle-radius': 18,
            'circle-color': accentAmber,
            'circle-opacity': 0.25,
          },
        });

        map.addLayer({
          id: 'filmlab-lab-points',
          type: 'circle',
          source: 'filmlab-labs',
          filter: ['!', ['has', 'point_count']],
          paint: {
            'circle-radius': ['case', ['==', ['get', 'selected'], 1], 11, 8.5],
            'circle-color': [
              'case',
              ['==', ['get', 'selected'], 1],
              accentAmber,
              ['==', ['get', 'directoryType'], 'DIRECTORY_ONLY'],
              textMuted,
              brandPrimary,
            ],
            'circle-stroke-width': ['case', ['==', ['get', 'selected'], 1], 3, 2],
            'circle-stroke-color': ['case', ['==', ['get', 'selected'], 1], textPrimary, onPrimary],
          },
        });

        map.addLayer({
          id: 'filmlab-lab-labels',
          type: 'symbol',
          source: 'filmlab-labs',
          filter: ['!', ['has', 'point_count']],
          layout: {
            'text-field': ['get', 'name'],
            'text-font': ['Noto Sans Medium'],
            'text-size': 11.5,
            'text-offset': [0, 1.35],
            'text-anchor': 'top',
            'text-max-width': 14,
          },
          paint: {
            'text-color': textPrimary,
            'text-halo-color': canvasBg,
            'text-halo-width': 1.5,
          },
        });
      } else {
        (map.getSource('filmlab-labs') as GeoJSONSource).setData(labData);
      }
    },
    [buildLabsGeoJson],
  );

  // Initialize MapLibre + PMTiles vector archive cleanly on mount
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined' || import.meta.env.MODE === 'test') return;

    let cancelled = false;
    let mapInstance: maplibregl.Map | null = null;

    (async () => {
      try {
        const protocol = ensurePmtilesProtocol();
        const archive = new PMTiles(resolvedPmtilesUrl);
        await archive.getHeader();
        protocol.add(archive);
        if (cancelled) return;

        const initialStyle = buildBasemapStyle(
          resolvedPmtilesUrl,
          resolved === 'dark' ? 'dark' : 'light',
          mapLang,
        );

        const map = new maplibregl.Map({
          container: el,
          style: initialStyle,
          center: [focusCoords.lng, focusCoords.lat],
          zoom: focusCoords.zoom ?? 12.5,
          pitch: 0,
          attributionControl: { compact: true },
          canvasContextAttributes: { preserveDrawingBuffer: true },
        } as maplibregl.MapOptions);
        mapInstance = map;

        map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

        map.on('style.load', () => {
          styleLoadedRef.current = true;
          syncOverlaySourcesAndLayers(map);
        });

        map.on('load', () => {
          if (cancelled) return;
          styleLoadedRef.current = true;
          syncOverlaySourcesAndLayers(map);
          setMapStatus('ready');
        });

        map.on('error', (ev) => {
          const msg = ev?.error instanceof Error ? ev.error.message : '';
          if (/PMTiles|Failed to fetch|Not Found|404/i.test(msg) && mapStatus !== 'ready') {
            setMapStatus('unavailable');
          }
        });

        map.on('click', 'filmlab-clusters', async (e) => {
          const features = map.queryRenderedFeatures(e.point, { layers: ['filmlab-clusters'] });
          const cluster = features[0];
          const clusterId = cluster?.properties?.cluster_id;
          if (typeof clusterId !== 'number') return;
          const src = map.getSource('filmlab-labs') as GeoJSONSource | undefined;
          if (!src) return;
          const nextZoom = await src.getClusterExpansionZoom(clusterId);
          const coords = (cluster.geometry as GeoJSON.Point).coordinates as [number, number];
          map.easeTo({ center: coords, zoom: nextZoom });
        });

        map.on('click', 'filmlab-lab-points', (e) => {
          const clickedId = e.features?.[0]?.properties?.id as string | undefined;
          if (!clickedId) return;
          onSelectLabRef.current(clickedId);
          const match = labsRef.current.find((l) => l.id === clickedId);
          if (match) openPopupForLab(map, match);
        });

        for (const layerId of ['filmlab-clusters', 'filmlab-lab-points']) {
          map.on('mouseenter', layerId, () => {
            map.getCanvas().style.cursor = 'pointer';
          });
          map.on('mouseleave', layerId, () => {
            map.getCanvas().style.cursor = '';
          });
        }

        mapRef.current = map;
      } catch {
        if (!cancelled) {
          setMapStatus('unavailable');
        }
      }
    })();

    return () => {
      cancelled = true;
      styleLoadedRef.current = false;
      popupRef.current?.remove();
      popupRef.current = null;
      mapInstance?.remove();
      mapRef.current = null;
    };
    // Initializer owns the MapLibre lifecycle cleanly; dynamic props sync via dedicated effects below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedPmtilesUrl]);

  // Synchronize MapLibre basemap theme & language reactively without destroying map state
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapStatus !== 'ready') return;
    styleLoadedRef.current = false;
    map.setStyle(
      buildBasemapStyle(resolvedPmtilesUrl, resolved === 'dark' ? 'dark' : 'light', mapLang),
    );
  }, [resolved, mapLang, resolvedPmtilesUrl, mapStatus]);

  // Synchronize markers, clusters, selection highlight, user pin, and routing overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    syncOverlaySourcesAndLayers(map);

    if (selectedLabId) {
      const selected = validLabs.find((l) => l.id === selectedLabId);
      if (selected) openPopupForLab(map, selected);
    }
  }, [validLabs, selectedLabId, userCoords, routePreview, syncOverlaySourcesAndLayers, openPopupForLab]);

  // Fly cleanly on city/lab focus updates
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapStatus !== 'ready') return;
    if (!isValidWgs84Coord(focusCoords.lat, focusCoords.lng)) return;
    map.flyTo({
      center: [focusCoords.lng, focusCoords.lat],
      zoom: focusCoords.zoom ?? 12.5,
      duration: 650,
    });
  }, [focusCoords.lat, focusCoords.lng, focusCoords.zoom, mapStatus]);

  const handleFitBounds = () => {
    const map = mapRef.current;
    if (!map || validLabs.length === 0) return;
    if (validLabs.length === 1) {
      map.flyTo({
        center: [validLabs[0].longitude as number, validLabs[0].latitude as number],
        zoom: 14,
      });
      return;
    }
    const bounds = new maplibregl.LngLatBounds();
    for (const lab of validLabs) {
      bounds.extend([lab.longitude as number, lab.latitude as number]);
    }
    map.fitBounds(bounds, { padding: 56, maxZoom: 13.5, duration: 650 });
  };

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map || !isValidWgs84Coord(focusCoords.lat, focusCoords.lng)) return;
    map.flyTo({
      center: [focusCoords.lng, focusCoords.lat],
      zoom: focusCoords.zoom ?? 13,
      pitch: 0,
      bearing: 0,
      duration: 550,
    });
    setIs3dPitch(false);
  };

  const handleTogglePitch = () => {
    const map = mapRef.current;
    if (!map) return;
    const next = !is3dPitch;
    setIs3dPitch(next);
    map.easeTo({ pitch: next ? 42 : 0, duration: 500 });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
      <div
        ref={containerRef}
        className="fl-map-frame"
        role="region"
        aria-label={t('labs:eyebrow')}
        data-testid="filmlab-map-canvas"
        data-map-status={import.meta.env.MODE === 'test' ? 'test' : mapStatus}
        data-pmtiles-source={resolvedPmtilesUrl}
      >
        {import.meta.env.MODE !== 'test' && mapStatus === 'ready' && (
          <div
            style={{
              position: 'absolute',
              top: '10px',
              left: '10px',
              zIndex: 10,
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.35rem',
            }}
          >
            <button
              type="button"
              onClick={handleFitBounds}
              className="fl-btn-secondary"
              style={{
                padding: '0.3rem 0.65rem',
                fontSize: '0.75rem',
                backgroundColor: 'var(--fl-glass-bg)',
              }}
            >
              <Maximize2 size={13} aria-hidden="true" /> {t('labs:map.fitBounds')}
            </button>
            <button
              type="button"
              onClick={handleRecenter}
              className="fl-btn-secondary"
              style={{
                padding: '0.3rem 0.65rem',
                fontSize: '0.75rem',
                backgroundColor: 'var(--fl-glass-bg)',
              }}
            >
              <LocateFixed size={13} aria-hidden="true" /> {t('labs:map.recenter')}
            </button>
            <button
              type="button"
              onClick={handleTogglePitch}
              aria-pressed={is3dPitch}
              className="fl-btn-secondary"
              style={{
                padding: '0.3rem 0.65rem',
                fontSize: '0.75rem',
                backgroundColor: is3dPitch ? 'var(--fl-bg-ice)' : 'var(--fl-glass-bg)',
                borderColor: is3dPitch ? 'var(--fl-brand-primary)' : undefined,
              }}
            >
              <Layers size={13} aria-hidden="true" /> {t('labs:map.toggle3d')}
            </button>
          </div>
        )}

        {import.meta.env.MODE !== 'test' && mapStatus === 'unavailable' && (
          <div
            data-testid="filmlab-map-unavailable"
            style={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              padding: '2rem',
              gap: '0.65rem',
              backgroundColor: 'var(--fl-bg-porcelain)',
              color: 'var(--fl-text-secondary)',
            }}
          >
            <Compass size={28} style={{ color: 'var(--fl-brand-primary)' }} aria-hidden="true" />
            <strong style={{ color: 'var(--fl-text-primary)', fontSize: '0.95rem' }}>
              {t('labs:map.unavailableTitle')}
            </strong>
            <p style={{ margin: 0, fontSize: '0.825rem', maxWidth: '38ch', lineHeight: 1.5 }}>
              {t('labs:map.unavailableBody')}
            </p>
          </div>
        )}

        {import.meta.env.MODE === 'test' && (
          <div style={{ padding: '1rem', fontSize: '0.8125rem', color: 'var(--fl-text-secondary)' }}>
            {validLabs.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => onSelectLab(l.id)}
                style={{
                  display: 'block',
                  marginBottom: '0.4rem',
                  background: 'none',
                  border: 'none',
                  color: 'var(--fl-brand-primary)',
                  cursor: 'pointer',
                }}
              >
                {l.name} ({l.latitude}, {l.longitude})
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        style={{
          fontSize: '0.75rem',
          color: 'var(--fl-text-muted)',
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        <span>{t('labs:map.straightLineNote')}</span>
        <span>{t('labs:map.attribution')}</span>
      </div>
    </div>
  );
}

export default LabMapPanel;
