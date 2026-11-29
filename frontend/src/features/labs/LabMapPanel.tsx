import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { FilmLab } from '../../types/domain';

interface LabMapPanelProps {
  labs: FilmLab[];
  selectedLabId: string | null;
  onSelectLab: (labId: string) => void;
  focusCoords: { lat: number; lng: number; zoom?: number };
  userCoords: { lat: number; lng: number } | null;
}

const DEFAULT_TILE_URL =
  ((import.meta.env.VITE_MAP_TILE_URL as string | undefined) || '').trim() ||
  'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

const TRANSPARENT_TILE_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

export function LabMapPanel({
  labs,
  selectedLabId,
  onSelectLab,
  focusCoords,
  userCoords,
}: LabMapPanelProps) {
  const { t } = useTranslation(['labs']);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined' || import.meta.env.MODE === 'test') return;

    try {
      const map = L.map(el, {
        center: [focusCoords.lat, focusCoords.lng],
        zoom: focusCoords.zoom ?? 12,
        zoomControl: true,
        scrollWheelZoom: false,
      });

      L.tileLayer(DEFAULT_TILE_URL, {
        maxZoom: 18,
        attribution: '&copy; OpenStreetMap contributors',
        errorTileUrl: TRANSPARENT_TILE_DATA_URI,
      }).addTo(map);

      const group = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerGroupRef.current = group;

      return () => {
        map.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      };
    } catch {
      return undefined;
    }
    // Initialize map once; subsequent center updates handled cleanly via setView effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setView([focusCoords.lat, focusCoords.lng], focusCoords.zoom ?? 12, {
      animate: true,
    });
  }, [focusCoords.lat, focusCoords.lng, focusCoords.zoom]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (userCoords) {
      L.circleMarker([userCoords.lat, userCoords.lng], {
        radius: 7,
        color: '#0f172a',
        fillColor: '#0ea5e9',
        fillOpacity: 0.95,
        weight: 2,
      })
        .bindTooltip('You', { direction: 'top' })
        .addTo(group);
    }

    for (const lab of labs) {
      if (typeof lab.latitude !== 'number' || typeof lab.longitude !== 'number') continue;
      const isSelected = lab.id === selectedLabId;
      const isDirectoryOnly = lab.directoryType === 'DIRECTORY_ONLY';
      const marker = L.circleMarker([lab.latitude, lab.longitude], {
        radius: isSelected ? 11 : 8,
        color: isSelected ? '#0f172a' : '#ffffff',
        fillColor: isSelected ? '#b45309' : isDirectoryOnly ? '#64748b' : '#0052cc',
        fillOpacity: 0.92,
        weight: isSelected ? 3 : 2,
      });

      const distanceText =
        typeof lab.distanceKm === 'number'
          ? ` • ${lab.distanceKm.toFixed(1)} km`
          : '';
      marker.bindTooltip(`${lab.name} (${lab.city}${distanceText})`, { direction: 'top' });
      marker.on('click', () => onSelectLab(lab.id));
      marker.addTo(group);
    }
  }, [labs, selectedLabId, userCoords, onSelectLab]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <div
        ref={containerRef}
        className="fl-map-frame"
        role="region"
        aria-label={t('labs:eyebrow')}
        data-testid="filmlab-map-canvas"
      >
        {import.meta.env.MODE === 'test' && (
          <div style={{ padding: '1rem', fontSize: '0.8125rem', color: 'var(--fl-text-secondary)' }}>
            {labs
              .filter((l) => typeof l.latitude === 'number' && typeof l.longitude === 'number')
              .map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onSelectLab(l.id)}
                  style={{ display: 'block', marginBottom: '0.4rem', background: 'none', border: 'none', color: 'var(--fl-brand-primary)', cursor: 'pointer' }}
                >
                  {l.name} ({l.latitude}, {l.longitude})
                </button>
              ))}
          </div>
        )}
      </div>
      <div style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <span>{t('labs:map.straightLineNote')}</span>
        <span>{t('labs:map.attribution')}</span>
      </div>
    </div>
  );
}

export default LabMapPanel;
