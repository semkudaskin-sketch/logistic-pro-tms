import { TruckUnit } from '../types/tms';

/**
 * Заглушка интеграции с Wialon Remote API.
 * В продакшене:
 * 1. Получите токен авторизации Wialon (wialon_token) и выполните запрос:
 *    https://hst-api.wialon.com/wialon/ajax.html?svc=token/login&params={"token":"ВАШ_ТОКЕН"}
 * 2. Вызовите метод `core/search_items` с флагами данных (`dataFlags`) для получения
 *    свойств объектов и последних сообщений с координатами (`pos.y`, `pos.x`) и скоростью (`pos.s`).
 */
export async function fetchWialonPositions(
  currentTrucks: TruckUnit[],
  _wialonToken?: string
): Promise<TruckUnit[]> {
  return currentTrucks.map((truck) => {
    if (truck.status !== 'in_transit') return truck;
    const jitterLat = (Math.random() - 0.5) * 0.03;
    const jitterLng = (Math.random() - 0.5) * 0.03;
    const speedDelta = Math.round((Math.random() - 0.5) * 6);
    return {
      ...truck,
      coords: [truck.coords[0] + jitterLat, truck.coords[1] + jitterLng],
      speedKmh: Math.max(45, Math.min(88, truck.speedKmh + speedDelta)),
    };
  });
}

export const KNOWN_CITIES: Record<string, [number, number]> = {
  'москва': [55.7558, 37.6173],
  'новокузнецк': [53.7575, 87.1361],
  'новосибирск': [55.0084, 82.9357],
  'омск': [54.9885, 73.3242],
  'екатеринбург': [56.8389, 60.6057],
  'казань': [55.7961, 49.1064],
  'мурманск': [68.9585, 33.0827],
  'владивосток': [43.1155, 131.8855],
  'санкт-петербург': [59.9311, 30.3609],
  'нижний новгород': [56.2965, 43.9361],
  'челябинск': [55.1644, 61.4368],
  'красноярск': [56.0153, 92.8932],
  'тюмень': [57.1522, 65.5272],
  'пермь': [58.0105, 56.2502],
  'самара': [53.1959, 50.1002],
  'кемерово': [55.3333, 86.0833],
  'томск': [56.4846, 84.9476],
  'барнаул': [53.348, 83.7798],
};

function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export async function geocodeCity(cityName: string): Promise<[number, number] | null> {
  const cleaned = cityName.trim().toLowerCase();
  if (!cleaned) return null;
  if (KNOWN_CITIES[cleaned]) return KNOWN_CITIES[cleaned];

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ru&q=${encodeURIComponent(
      cityName.trim()
    )}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('Nominatim error');
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      return [parseFloat(data[0].lat), parseFloat(data[0].lon)];
    }
  } catch {
    // Fallback below
  }

  const matchedKey = Object.keys(KNOWN_CITIES).find(
    (k) => k.includes(cleaned) || cleaned.includes(k)
  );
  return matchedKey ? KNOWN_CITIES[matchedKey] : null;
}

export async function buildRouteGeometry(
  startCoords: [number, number],
  endCoords: [number, number]
): Promise<{ distanceKm: number; coords: [number, number][]; isFallback: boolean }> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${startCoords[1]},${startCoords[0]};${endCoords[1]},${endCoords[0]}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('OSRM error');
    const data = await res.json();
    const route = data?.routes?.[0];
    if (route && typeof route.distance === 'number' && route.geometry?.coordinates?.length) {
      const coords: [number, number][] = route.geometry.coordinates.map(
        (pt: [number, number]) => [pt[1], pt[0]]
      );
      return {
        distanceKm: Math.round(route.distance / 1000),
        coords,
        isFallback: false,
      };
    }
  } catch {
    // Fallback below
  }

  const straightKm = haversineKm(startCoords, endCoords);
  const roadDistanceKm = Math.max(25, Math.round(straightKm * 1.25));
  return {
    distanceKm: roadDistanceKm,
    coords: [startCoords, endCoords],
    isFallback: true,
  };
}