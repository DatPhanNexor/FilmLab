export interface Coordinates {
  lat: number;
  lng: number;
}

export interface CityFocus extends Coordinates {
  zoom: number;
  labelEn: string;
  labelVi: string;
}

/**
 * Validated civic landmark coordinates (never identical to synthetic [Demo] lab pin coordinates,
 * preventing misleading 0.0 km distances when comparing from a city center).
 */
export const CITY_REFERENCE_CENTERS: Record<string, CityFocus> = {
  'Ho Chi Minh City': {
    lat: 10.7769,
    lng: 106.7009,
    zoom: 13,
    labelEn: 'District 1 Center (HCMC)',
    labelVi: 'Trung tâm Quận 1 (TP.HCM)',
  },
  Hanoi: {
    lat: 21.0285,
    lng: 105.8542,
    zoom: 13,
    labelEn: 'Hoàn Kiếm Center (Hanoi)',
    labelVi: 'Trung tâm Hoàn Kiếm (Hà Nội)',
  },
  'Da Nang': {
    lat: 16.0608,
    lng: 108.2219,
    zoom: 13,
    labelEn: 'Hải Châu Center (Da Nang)',
    labelVi: 'Trung tâm Hải Châu (Đà Nẵng)',
  },
};

export function isValidWgs84Coord(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

/**
 * Validated Haversine great-circle distance in kilometers.
 * Returns null if either coordinate pair is invalid.
 */
export function computeHaversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number | null {
  if (!isValidWgs84Coord(lat1, lng1) || !isValidWgs84Coord(lat2, lng2)) {
    return null;
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Number((earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

export interface RoutePreviewResult {
  status: 'available' | 'unavailable';
  reason?: 'not_configured' | 'no_origin' | 'provider_error';
  distanceKm?: number;
  durationMinutes?: number;
  coordinates?: Array<[number, number]>;
}

/**
 * Queries a self-hosted OSRM-compatible routing provider ONLY when `VITE_ROUTING_SERVICE_URL`
 * is explicitly configured. Never fabricates routes or depends on public demo servers.
 */
export async function fetchConfiguredRoutePreview(
  origin: Coordinates | null,
  destination: Coordinates | null,
): Promise<RoutePreviewResult> {
  if (!origin || !destination || !isValidWgs84Coord(origin.lat, origin.lng) || !isValidWgs84Coord(destination.lat, destination.lng)) {
    return { status: 'unavailable', reason: 'no_origin' };
  }
  const baseUrl = ((import.meta.env.VITE_ROUTING_SERVICE_URL as string | undefined) || '').trim().replace(/\/+$/, '');
  if (!baseUrl) {
    return { status: 'unavailable', reason: 'not_configured' };
  }
  try {
    const endpoint = `${baseUrl}/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
    const res = await fetch(endpoint, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return { status: 'unavailable', reason: 'provider_error' };
    const data = (await res.json()) as {
      code?: string;
      routes?: Array<{ distance?: number; duration?: number; geometry?: { coordinates?: Array<[number, number]> } }>;
    };
    const best = data.routes?.[0];
    if (!best || typeof best.distance !== 'number' || !Array.isArray(best.geometry?.coordinates)) {
      return { status: 'unavailable', reason: 'provider_error' };
    }
    return {
      status: 'available',
      distanceKm: Number((best.distance / 1000).toFixed(2)),
      durationMinutes: typeof best.duration === 'number' ? Math.max(1, Math.round(best.duration / 60)) : undefined,
      coordinates: best.geometry.coordinates,
    };
  } catch {
    return { status: 'unavailable', reason: 'provider_error' };
  }
}
