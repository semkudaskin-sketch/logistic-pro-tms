export interface PlaceSuggestion {
  label: string;
  coords: [number, number]; // [lat, lon]
}

export interface YandexRouteEstimate {
  distanceKm: number;
  durationHours: number;
  tollKm: number;
  estimatedTollRub: number;
  hasTolls: boolean;
  source: 'yandex' | 'fallback';
}

const YANDEX_API_KEY = (import.meta as unknown as { env?: Record<string, string> }).env
  ?.VITE_YANDEX_MAPS_API_KEY;

/**
 * Поиск любого города, посёлка, села или станицы в РФ.
 * Сначала использует Яндекс Геокодер (если задан VITE_YANDEX_MAPS_API_KEY),
 * при отсутствии ключа — Nominatim (OpenStreetMap) с ограничением по России.
 */
export async function searchRussiaSettlements(query: string): Promise<PlaceSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  if (YANDEX_API_KEY) {
    try {
      const url = new URL('https://geocode-maps.yandex.ru/1.x/');
      url.searchParams.set('apikey', YANDEX_API_KEY);
      url.searchParams.set('geocode', `${trimmed}, Россия`);
      url.searchParams.set('format', 'json');
      url.searchParams.set('results', '7');
      url.searchParams.set('lang', 'ru_RU');

      const res = await fetch(url.toString());
      if (res.ok) {
        const data = await res.json();
        const members =
          data?.response?.GeoObjectCollection?.featureMember ?? [];

        const parsed: PlaceSuggestion[] = members
          .map((item: { GeoObject?: { name?: string; description?: string; Point?: { pos?: string } } }) => {
            const obj = item.GeoObject;
            const posStr = obj?.Point?.pos; // "lon lat"
            if (!obj?.name || !posStr) return null;
            const [lonStr, latStr] = posStr.split(' ');
            const lat = Number(latStr);
            const lon = Number(lonStr);
            if (Number.isNaN(lat) || Number.isNaN(lon)) return null;

            const fullLabel = obj.description
              ? `${obj.name}, ${obj.description}`
              : obj.name;

            return {
              label: fullLabel,
              coords: [lat, lon] as [number, number],
            };
          })
          .filter((x: PlaceSuggestion | null): x is PlaceSuggestion => x !== null);

        if (parsed.length > 0) return parsed;
      }
    } catch {
      // Переходим к резервному поиску
    }
  }

  try {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('q', trimmed);
    url.searchParams.set('countrycodes', 'ru');
    url.searchParams.set('format', 'json');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('limit', '7');
    url.searchParams.set('accept-language', 'ru');

    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': 'LogisticProTMS/1.0' },
    });
    if (!res.ok) return [];

    const list = await res.json();
    return (list as Array<{
      display_name?: string;
      lat: string;
      lon: string;
      address?: {
        city?: string;
        town?: string;
        village?: string;
        hamlet?: string;
        state?: string;
        region?: string;
      };
    }>).map((item) => {
      const placeName =
        item.address?.city ||
        item.address?.town ||
        item.address?.village ||
        item.address?.hamlet ||
        item.display_name?.split(',')[0] ||
        trimmed;
      const regionName = item.address?.state || item.address?.region || '';
      return {
        label: regionName ? `${placeName}, ${regionName}` : placeName,
        coords: [Number(item.lat), Number(item.lon)],
      };
    });
  } catch {
    return [];
  }
}

/**
 * Расчёт расстояния, времени в пути и автооценка платных дорог через Яндекс Карты.
 * Сравнивает маршрут с платными дорогами и маршрут с обходом платных участков (avoidTolls),
 * чтобы оценить длину платного участка и стоимость по тарифу за км.
 */
export async function calculateRouteWithYandex(params: {
  originCoords: [number, number];
  destinationCoords: [number, number];
  tollRatePerKm: number;
  avgSpeedKmh?: number;
}): Promise<YandexRouteEstimate> {
  const { originCoords, destinationCoords, tollRatePerKm, avgSpeedKmh = 68 } = params;

  if (YANDEX_API_KEY) {
    try {
      // Яндекс API маршрутизации ожидает координаты в формате "lon,lat"
      const wp = `${originCoords[1]},${originCoords[0]}|${destinationCoords[1]},${destinationCoords[0]}`;

      const tollRouteUrl = new URL('https://api.routing.yandex.net/v2/route');
      tollRouteUrl.searchParams.set('apikey', YANDEX_API_KEY);
      tollRouteUrl.searchParams.set('waypoints', wp);
      tollRouteUrl.searchParams.set('mode', 'driving');

      const noTollRouteUrl = new URL('https://api.routing.yandex.net/v2/route');
      noTollRouteUrl.searchParams.set('apikey', YANDEX_API_KEY);
      noTollRouteUrl.searchParams.set('waypoints', wp);
      noTollRouteUrl.searchParams.set('mode', 'driving');
      noTollRouteUrl.searchParams.set('avoid_tolls', 'true');

      const [tollRes, noTollRes] = await Promise.all([
        fetch(tollRouteUrl.toString()),
        fetch(noTollRouteUrl.toString()),
      ]);

      if (tollRes.ok) {
        const tollJson = await tollRes.json();
        const leg = tollJson?.route?.legs?.[0];
        const distMeters = leg?.distance?.value ?? 0;
        const durSec = leg?.duration?.value ?? 0;

        if (distMeters > 0) {
          const distanceKm = Math.round(distMeters / 1000);
          const durationHours =
            durSec > 0 ? Number((durSec / 3600).toFixed(1)) : Number((distanceKm / avgSpeedKmh).toFixed(1));

          let tollKm = 0;
          if (noTollRes.ok) {
            const noTollJson = await noTollRes.json();
            const noTollMeters = noTollJson?.route?.legs?.[0]?.distance?.value ?? distMeters;
            if (noTollMeters > distMeters + 2000) {
              // Оценка длины платного коридора по разнице маршрутов
              tollKm = Math.min(distanceKm, Math.max(15, Math.round((noTollMeters - distMeters) / 1000)));
            }
          }

          const hasTolls = tollKm > 0;
          const estimatedTollRub = hasTolls ? Math.round(tollKm * tollRatePerKm) : 0;

          return {
            distanceKm,
            durationHours,
            tollKm,
            estimatedTollRub,
            hasTolls,
            source: 'yandex',
          };
        }
      }
    } catch {
      // Переходим к резервному расчёту через OSRM
    }
  }

  // Резервный расчёт по дорогам через OSRM (если ключ Яндекса не задан)
  const osrmUrl =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${originCoords[1]},${originCoords[0]};${destinationCoords[1]},${destinationCoords[0]}?overview=false`;

  const res = await fetch(osrmUrl);
  if (!res.ok) {
    throw new Error('Не удалось построить маршрут');
  }
  const data = await res.json();
  const route = data?.routes?.[0];
  if (!route) {
    throw new Error('Маршрут не найден');
  }

  const distanceKm = Math.max(1, Math.round(route.distance / 1000));
  const durationHours = Number((distanceKm / avgSpeedKmh).toFixed(1));

  return {
    distanceKm,
    durationHours,
    tollKm: 0,
    estimatedTollRub: 0,
    hasTolls: false,
    source: 'fallback',
  };
}