import { WEATHER_API_URL } from '../config';

export type WeatherData = {
  temperature: number;
  humidity: number;
  wind_speed: number;
  condition: string;
  city: string;
  farming_tip: string;
  source?: string;
};

export type WeatherFetchResult = {
  data: WeatherData;
  fromCache: boolean;
  isLive: boolean;
};

const CACHE_KEY = 'kisancore_weather_cache';
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 800;

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

function readCache(lat: number, lon: number): WeatherData | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { lat: cLat, lon: cLon, ts, data } = JSON.parse(raw);
    if (Date.now() - ts > CACHE_TTL_MS) return null;
    if (Math.abs(cLat - lat) > 0.05 || Math.abs(cLon - lon) > 0.05) return null;
    return data as WeatherData;
  } catch {
    return null;
  }
}

function writeCache(lat: number, lon: number, data: WeatherData): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ lat, lon, ts: Date.now(), data }));
  } catch {
    /* ignore */
  }
}

function validateWeatherPayload(data: unknown): WeatherData {
  const d = data as WeatherData;
  if (
    !d ||
    typeof d.temperature !== 'number' ||
    typeof d.humidity !== 'number' ||
    typeof d.wind_speed !== 'number' ||
    typeof d.condition !== 'string'
  ) {
    throw new Error('Invalid weather JSON from server');
  }
  if (!d.city) d.city = 'Your Location';
  if (!d.farming_tip) d.farming_tip = 'Weather conditions are optimal.';
  return d;
}

/**
 * Live weather via Render → /api/v1/weather (HTTPS only, no client-side OpenWeather).
 */
export async function fetchWeather(
  lat: number,
  lon: number,
  options?: { useCacheOnFailure?: boolean }
): Promise<WeatherFetchResult> {
  const url = `${WEATHER_API_URL}?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      if (!url.startsWith('https://')) {
        throw new Error(`Weather URL must be HTTPS: ${url}`);
      }

      console.info(`[weather] GET attempt ${attempt}/${MAX_RETRIES}`, url);

      const res = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        mode: 'cors',
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const detail = (errBody as { detail?: string }).detail || res.statusText;
        throw new Error(`Weather API ${res.status}: ${detail}`);
      }

      const data = validateWeatherPayload(await res.json());
      writeCache(lat, lon, data);

      console.info('[weather] live OK', {
        source: data.source ?? 'server',
        city: data.city,
        temp: data.temperature,
        humidity: data.humidity,
        wind: data.wind_speed,
        condition: data.condition,
      });

      return { data, fromCache: false, isLive: true };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      console.error(`[weather] attempt ${attempt} failed:`, lastError.message);
      if (attempt < MAX_RETRIES) await delay(RETRY_DELAY_MS * attempt);
    }
  }

  if (options?.useCacheOnFailure !== false) {
    const cached = readCache(lat, lon);
    if (cached) {
      console.warn('[weather] API failed — using last successful cache only');
      return { data: cached, fromCache: true, isLive: true };
    }
  }

  throw lastError ?? new Error('Weather request failed');
}

export function isLiveWeather(data: WeatherData | null | undefined): boolean {
  return (
    !!data &&
    typeof data.temperature === 'number' &&
    typeof data.humidity === 'number' &&
    typeof data.wind_speed === 'number'
  );
}
