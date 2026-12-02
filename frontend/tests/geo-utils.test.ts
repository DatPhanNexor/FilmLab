import { describe, expect, it } from 'vitest';
import {
  CITY_REFERENCE_CENTERS,
  computeHaversineKm,
  fetchConfiguredRoutePreview,
  isValidWgs84Coord,
} from '../src/features/labs/geoUtils';

describe('FilmLab Geo Validation, Haversine Distance & Routing Boundary', () => {
  it('validates WGS84 coordinates and rejects NaN, out-of-range, and 0,0 sentinel values', () => {
    expect(isValidWgs84Coord(10.7829, 106.7009)).toBe(true);
    expect(isValidWgs84Coord(21.0339, 105.852)).toBe(true);
    expect(isValidWgs84Coord(0, 0)).toBe(false);
    expect(isValidWgs84Coord(91, 106.7)).toBe(false);
    expect(isValidWgs84Coord(10.7, -181)).toBe(false);
    expect(isValidWgs84Coord(Number.NaN, 106.7)).toBe(false);
    expect(isValidWgs84Coord(null, undefined)).toBe(false);
  });

  it('computes non-zero Haversine distances from civic city centers to demo labs without fake 0.0 km', () => {
    const hcmcCenter = CITY_REFERENCE_CENTERS['Ho Chi Minh City'];
    const hcmcLabDist = computeHaversineKm(hcmcCenter.lat, hcmcCenter.lng, 10.7829, 106.7009);
    expect(hcmcLabDist).not.toBeNull();
    expect(hcmcLabDist!).toBeGreaterThan(0.5);
    expect(hcmcLabDist!).toBeLessThan(1.5);

    const hanoiCenter = CITY_REFERENCE_CENTERS.Hanoi;
    const hanoiLabDist = computeHaversineKm(hanoiCenter.lat, hanoiCenter.lng, 21.0339, 105.852);
    expect(hanoiLabDist).not.toBeNull();
    expect(hanoiLabDist!).toBeGreaterThan(0.4);
    expect(hanoiLabDist!).toBeLessThan(1.5);

    expect(computeHaversineKm(0, 0, 10.78, 106.7)).toBeNull();
  });

  it('returns honest unavailable routing when self-hosted routing URL is unconfigured or origin missing', async () => {
    const noOrigin = await fetchConfiguredRoutePreview(null, { lat: 10.7829, lng: 106.7009 });
    expect(noOrigin).toEqual({ status: 'unavailable', reason: 'no_origin' });

    const notConfigured = await fetchConfiguredRoutePreview(
      { lat: 10.7769, lng: 106.7009 },
      { lat: 10.7829, lng: 106.7009 },
    );
    expect(notConfigured).toEqual({ status: 'unavailable', reason: 'not_configured' });
  });
});
