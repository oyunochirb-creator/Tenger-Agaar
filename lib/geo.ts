import type { LiveAirStation } from './aqi';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export const UB_CENTER: LatLngPoint = {
  lat: 47.9185,
  lng: 106.9177,
};

export const UB_DISTRICT_BOUNDS = {
  north: 47.985,
  south: 47.845,
  east: 107.045,
  west: 106.765,
};

export function haversineDistanceKm(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function findNearestStation(
  point: LatLngPoint,
  stations: LiveAirStation[]
): { station: LiveAirStation; distanceKm: number } | null {
  if (stations.length === 0) return null;
  let best = stations[0];
  let bestDist = haversineDistanceKm(point, { lat: best.lat, lng: best.lon });

  for (let i = 1; i < stations.length; i += 1) {
    const candidate = stations[i];
    const dist = haversineDistanceKm(point, {
      lat: candidate.lat,
      lng: candidate.lon,
    });
    if (dist < bestDist) {
      best = candidate;
      bestDist = dist;
    }
  }

  return { station: best, distanceKm: bestDist };
}

export function isWithinUlaanbaatar(point: LatLngPoint): boolean {
  return (
    point.lat >= 47.65 &&
    point.lat <= 48.2 &&
    point.lng >= 106.4 &&
    point.lng <= 107.6
  );
}

export interface NearbyStationWeight {
  station: LiveAirStation;
  distanceKm: number;
  weightPercent: number;
}

export interface AqiPointEstimate {
  aqi: number;
  isExact: boolean;
  isFarFromStations: boolean;
  nearest: { station: LiveAirStation; distanceKm: number };
  contributors: NearbyStationWeight[];
}

const EXACT_STATION_THRESHOLD_KM = 0.35;
const FAR_STATION_THRESHOLD_KM = 20;
const MAX_IDW_STATIONS = 3;

export function estimateAqiAtPoint(
  point: LatLngPoint,
  stations: LiveAirStation[]
): AqiPointEstimate | null {
  if (stations.length === 0) return null;

  const ranked = stations
    .map((station) => ({
      station,
      distanceKm: haversineDistanceKm(point, {
        lat: station.lat,
        lng: station.lon,
      }),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const nearest = ranked[0];
  const isExact = nearest.distanceKm <= EXACT_STATION_THRESHOLD_KM;
  const isFarFromStations = nearest.distanceKm > FAR_STATION_THRESHOLD_KM;

  if (isExact) {
    return {
      aqi: Math.round(nearest.station.aqi),
      isExact: true,
      isFarFromStations: false,
      nearest,
      contributors: [{ ...nearest, weightPercent: 100 }],
    };
  }

  const top = ranked.slice(0, MAX_IDW_STATIONS);
  const rawWeights = top.map((item) => {
    const safeDist = Math.max(item.distanceKm, 0.25);
    return 1 / (safeDist * safeDist);
  });
  const totalWeight = rawWeights.reduce((sum, w) => sum + w, 0);

  const weightedAqi =
    top.reduce((sum, item, idx) => sum + item.station.aqi * rawWeights[idx], 0) /
    totalWeight;

  const contributors: NearbyStationWeight[] = top.map((item, idx) => ({
    station: item.station,
    distanceKm: item.distanceKm,
    weightPercent: Math.round((rawWeights[idx] / totalWeight) * 100),
  }));

  return {
    aqi: Math.round(weightedAqi),
    isExact: false,
    isFarFromStations,
    nearest,
    contributors,
  };
}
