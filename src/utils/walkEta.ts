import { haversineDistanceMeters } from './tripBoard';

/** 步行繞路係數（直線距離 × 1.3） */
export const WALK_DETOUR_FACTOR = 1.3;
/** 步行速度：4.8 km/h = 80 公尺／分鐘 */
export const WALK_SPEED_METERS_PER_MIN = 80;
/** 冇座標時嘅預設步行時間（分鐘） */
export const DEFAULT_WALK_MINUTES = 5;

export interface WalkCoord {
  lat?: number;
  lng?: number;
}

export interface WalkEtaResult {
  minutes: number;
  estimated: boolean;
  distanceMeters?: number;
  source: 'google_routes' | 'haversine' | 'default';
}

const CLIENT_CACHE_TTL_MS = 20 * 60 * 1000;
const walkEtaClientCache = new Map<string, { value: WalkEtaResult; expiresAt: number }>();

export function clearWalkEtaCache(): void {
  walkEtaClientCache.clear();
}

export function parseGoogleDurationSeconds(duration: unknown): number | null {
  if (typeof duration !== 'string') return null;
  const match = duration.trim().match(/^(\d+(?:\.\d+)?)s$/);
  if (!match) return null;
  const seconds = Number(match[1]);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return seconds;
}

export function estimateWalkMinutesHaversine(from: WalkCoord, to: WalkCoord): WalkEtaResult {
  if (
    typeof from.lat !== 'number' ||
    typeof from.lng !== 'number' ||
    typeof to.lat !== 'number' ||
    typeof to.lng !== 'number'
  ) {
    return {
      minutes: DEFAULT_WALK_MINUTES,
      estimated: true,
      source: 'default',
    };
  }
  const straightMeters = haversineDistanceMeters(from.lat, from.lng, to.lat, to.lng);
  const detourMeters = straightMeters * WALK_DETOUR_FACTOR;
  const minutes = Math.max(1, Math.round(detourMeters / WALK_SPEED_METERS_PER_MIN));
  return {
    minutes,
    estimated: true,
    distanceMeters: Math.round(detourMeters),
    source: 'haversine',
  };
}

export function makeWalkEtaCacheKey(from: { lat: number; lng: number }, to: { lat: number; lng: number }): string {
  return `${from.lat.toFixed(4)},${from.lng.toFixed(4)}->${to.lat.toFixed(4)},${to.lng.toFixed(4)}`;
}

/**
 * 查詢步行 ETA：
 * 1. 優先向 Proxy endpoint（預設 `/api/walk-eta`）請求 Google Routes API 實測步行時間。
 * 2. 若未設定 API Key、逾時、錯誤或回傳 `{ ok: false, fallback: true }`，
 *    自動 fallback 至 Haversine × 1.3 ÷ 4.8km/h（約 80m/min）並標記 `estimated: true`。
 */
export async function fetchWalkEta(
  from: WalkCoord,
  to: WalkCoord,
  options?: {
    endpoint?: string;
    fetchImpl?: typeof fetch;
    signal?: AbortSignal;
    skipCache?: boolean;
  }
): Promise<WalkEtaResult> {
  const fallback = estimateWalkMinutesHaversine(from, to);
  if (
    typeof from.lat !== 'number' ||
    typeof from.lng !== 'number' ||
    typeof to.lat !== 'number' ||
    typeof to.lng !== 'number'
  ) {
    return fallback;
  }

  const endpoint = options?.endpoint ?? '/api/walk-eta';
  if (!endpoint) {
    return fallback;
  }

  const cacheKey = makeWalkEtaCacheKey(
    { lat: from.lat, lng: from.lng },
    { lat: to.lat, lng: to.lng }
  );
  if (!options?.skipCache) {
    const cached = walkEtaClientCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }
  }

  const fetchFn = options?.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
  if (!fetchFn) {
    return fallback;
  }

  try {
    const params = new URLSearchParams({
      originLat: String(from.lat),
      originLng: String(from.lng),
      destLat: String(to.lat),
      destLng: String(to.lng),
    });
    const resp = await fetchFn(`${endpoint}?${params.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: options?.signal,
    });
    if (!resp.ok) return fallback;

    const data = (await resp.json()) as {
      ok?: boolean;
      fallback?: boolean;
      durationMinutes?: number;
      durationSeconds?: number;
      distanceMeters?: number;
    };
    if (!data?.ok || data?.fallback) return fallback;

    let minutes: number | null = null;
    if (typeof data.durationMinutes === 'number' && Number.isFinite(data.durationMinutes) && data.durationMinutes > 0) {
      minutes = Math.max(1, Math.round(data.durationMinutes));
    } else if (typeof data.durationSeconds === 'number' && Number.isFinite(data.durationSeconds) && data.durationSeconds >= 0) {
      minutes = Math.max(1, Math.round(data.durationSeconds / 60));
    }
    if (minutes === null) return fallback;

    const result: WalkEtaResult = {
      minutes,
      estimated: false,
      distanceMeters:
        typeof data.distanceMeters === 'number' && Number.isFinite(data.distanceMeters)
          ? Math.round(data.distanceMeters)
          : undefined,
      source: 'google_routes',
    };
    walkEtaClientCache.set(cacheKey, { value: result, expiresAt: Date.now() + CLIENT_CACHE_TTL_MS });
    return result;
  } catch {
    return fallback;
  }
}
