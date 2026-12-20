import type {
  BusBoundPref,
  BusOperator,
  MtrDirectionPref,
  UpcomingDepartureCapsule,
} from '../types';
import {
  getOfflinePackKmbDirections,
  getOfflinePackKmbStopName,
  getOfflinePackKmbStopsWithCoords,
  loadHkOfflinePack,
  type HkOfflineStopCompact,
} from './hkOfflinePack';

export const COMMUTE_API_CACHE_STORAGE_KEY = 'hk_transit_api_cache_v1';
const API_TIMEOUT_MS = 3000;

export interface MtrStationMeta {
  code: string;
  nameTc: string;
}

export interface MtrLineMeta {
  code: string;
  nameTc: string;
  color: string;
  stations: MtrStationMeta[];
}

export const HK_MTR_LINES: MtrLineMeta[] = [
  {
    code: 'TWL',
    nameTc: '荃灣線',
    color: '#EF4444',
    stations: [
      { code: 'CEN', nameTc: '中環' },
      { code: 'ADM', nameTc: '金鐘' },
      { code: 'TST', nameTc: '尖沙咀' },
      { code: 'JOR', nameTc: '佐敦' },
      { code: 'YMT', nameTc: '油麻地' },
      { code: 'MOK', nameTc: '旺角' },
      { code: 'PRE', nameTc: '太子' },
      { code: 'SSP', nameTc: '深水埗' },
      { code: 'CSW', nameTc: '長沙灣' },
      { code: 'LCK', nameTc: '荔枝角' },
      { code: 'MEF', nameTc: '美孚' },
      { code: 'LAK', nameTc: '荔景' },
      { code: 'KWH', nameTc: '葵興' },
      { code: 'KWF', nameTc: '葵芳' },
      { code: 'TSW', nameTc: '荃灣' },
    ],
  },
  {
    code: 'ISL',
    nameTc: '港島線',
    color: '#3B82F6',
    stations: [
      { code: 'KET', nameTc: '堅尼地城' },
      { code: 'HKU', nameTc: '香港大學' },
      { code: 'SYP', nameTc: '西營盤' },
      { code: 'SHW', nameTc: '上環' },
      { code: 'CEN', nameTc: '中環' },
      { code: 'ADM', nameTc: '金鐘' },
      { code: 'WAC', nameTc: '灣仔' },
      { code: 'CAB', nameTc: '銅鑼灣' },
      { code: 'TIH', nameTc: '天后' },
      { code: 'FOH', nameTc: '炮台山' },
      { code: 'NOP', nameTc: '北角' },
      { code: 'QUB', nameTc: '鰂魚涌' },
      { code: 'TAK', nameTc: '太古' },
      { code: 'SWH', nameTc: '西灣河' },
      { code: 'SKW', nameTc: '筲箕灣' },
      { code: 'HFC', nameTc: '杏花邨' },
      { code: 'CHW', nameTc: '柴灣' },
    ],
  },
  {
    code: 'KTL',
    nameTc: '觀塘線',
    color: '#22C55E',
    stations: [
      { code: 'WHA', nameTc: '黃埔' },
      { code: 'HOM', nameTc: '何文田' },
      { code: 'YMT', nameTc: '油麻地' },
      { code: 'MOK', nameTc: '旺角' },
      { code: 'PRE', nameTc: '太子' },
      { code: 'SKM', nameTc: '石硤尾' },
      { code: 'KOT', nameTc: '九龍塘' },
      { code: 'LOF', nameTc: '樂富' },
      { code: 'WTS', nameTc: '黃大仙' },
      { code: 'DIH', nameTc: '鑽石山' },
      { code: 'CHH', nameTc: '彩虹' },
      { code: 'KOB', nameTc: '九龍灣' },
      { code: 'NTK', nameTc: '牛頭角' },
      { code: 'KWT', nameTc: '觀塘' },
      { code: 'LAT', nameTc: '藍田' },
      { code: 'YAT', nameTc: '油塘' },
      { code: 'TIK', nameTc: '調景嶺' },
    ],
  },
  {
    code: 'TML',
    nameTc: '屯馬線',
    color: '#A855F7',
    stations: [
      { code: 'TUM', nameTc: '屯門' },
      { code: 'SIH', nameTc: '兆康' },
      { code: 'TIS', nameTc: '天水圍' },
      { code: 'LOP', nameTc: '朗屏' },
      { code: 'YUL', nameTc: '元朗' },
      { code: 'KSR', nameTc: '錦上路' },
      { code: 'TWW', nameTc: '荃灣西' },
      { code: 'MEF', nameTc: '美孚' },
      { code: 'NAC', nameTc: '南昌' },
      { code: 'AUS', nameTc: '柯士甸' },
      { code: 'ETS', nameTc: '尖東' },
      { code: 'HUH', nameTc: '紅磡' },
      { code: 'HOM', nameTc: '何文田' },
      { code: 'TKW', nameTc: '土瓜灣' },
      { code: 'SUW', nameTc: '宋皇臺' },
      { code: 'KAT', nameTc: '啟德' },
      { code: 'DIH', nameTc: '鑽石山' },
      { code: 'HIK', nameTc: '顯徑' },
      { code: 'TAW', nameTc: '大圍' },
      { code: 'CKT', nameTc: '車公廟' },
      { code: 'STW', nameTc: '沙田圍' },
      { code: 'CIO', nameTc: '第一城' },
      { code: 'SHM', nameTc: '石門' },
      { code: 'TSH', nameTc: '大水坑' },
      { code: 'HEO', nameTc: '恆安' },
      { code: 'MOS', nameTc: '馬鞍山' },
      { code: 'WKS', nameTc: '烏溪沙' },
    ],
  },
  {
    code: 'EAL',
    nameTc: '東鐵線',
    color: '#38BDF8',
    stations: [
      { code: 'ADM', nameTc: '金鐘' },
      { code: 'EXC', nameTc: '會展' },
      { code: 'HUH', nameTc: '紅磡' },
      { code: 'MKK', nameTc: '旺角東' },
      { code: 'KOT', nameTc: '九龍塘' },
      { code: 'TAW', nameTc: '大圍' },
      { code: 'SHT', nameTc: '沙田' },
      { code: 'FOT', nameTc: '火炭' },
      { code: 'RAC', nameTc: '馬場' },
      { code: 'UNI', nameTc: '大學' },
      { code: 'TAP', nameTc: '大埔墟' },
      { code: 'TWO', nameTc: '太和' },
      { code: 'FAN', nameTc: '粉嶺' },
      { code: 'SHS', nameTc: '上水' },
      { code: 'LOW', nameTc: '羅湖' },
      { code: 'LMC', nameTc: '落馬洲' },
    ],
  },
  {
    code: 'TKL',
    nameTc: '將軍澳線',
    color: '#8B5CF6',
    stations: [
      { code: 'NOP', nameTc: '北角' },
      { code: 'QUB', nameTc: '鰂魚涌' },
      { code: 'YAT', nameTc: '油塘' },
      { code: 'TIK', nameTc: '調景嶺' },
      { code: 'TKO', nameTc: '將軍澳' },
      { code: 'LHP', nameTc: '康城' },
      { code: 'HAH', nameTc: '坑口' },
      { code: 'POA', nameTc: '寶琳' },
    ],
  },
  {
    code: 'TCL',
    nameTc: '東涌線',
    color: '#F97316',
    stations: [
      { code: 'HOK', nameTc: '香港' },
      { code: 'KOW', nameTc: '九龍' },
      { code: 'OLY', nameTc: '奧運' },
      { code: 'NAC', nameTc: '南昌' },
      { code: 'LAK', nameTc: '荔景' },
      { code: 'TSY', nameTc: '青衣' },
      { code: 'SUN', nameTc: '欣澳' },
      { code: 'TUC', nameTc: '東涌' },
    ],
  },
  {
    code: 'SIL',
    nameTc: '南港島線',
    color: '#84CC16',
    stations: [
      { code: 'ADM', nameTc: '金鐘' },
      { code: 'OCP', nameTc: '海洋公園' },
      { code: 'WCH', nameTc: '黃竹坑' },
      { code: 'LET', nameTc: '利東' },
      { code: 'SOH', nameTc: '海怡半島' },
    ],
  },
  {
    code: 'AEL',
    nameTc: '機場快線',
    color: '#06B6D4',
    stations: [
      { code: 'HOK', nameTc: '香港' },
      { code: 'KOW', nameTc: '九龍' },
      { code: 'TSY', nameTc: '青衣' },
      { code: 'AIR', nameTc: '機場' },
      { code: 'AWE', nameTc: '博覽館' },
    ],
  },
  {
    code: 'DRL',
    nameTc: '迪士尼線',
    color: '#EC4899',
    stations: [
      { code: 'SUN', nameTc: '欣澳' },
      { code: 'DIS', nameTc: '迪士尼' },
    ],
  },
];

const MTR_STATION_NAME_MAP: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const line of HK_MTR_LINES) {
    for (const sta of line.stations) {
      map[sta.code] = sta.nameTc;
    }
  }
  return map;
})();

export function getMtrLineMeta(lineCode?: string): MtrLineMeta | undefined {
  if (!lineCode) return undefined;
  return HK_MTR_LINES.find((l) => l.code === lineCode);
}

export function getMtrStationNameTc(code?: string): string {
  if (!code) return '';
  return MTR_STATION_NAME_MAP[code] || code;
}

export interface BusDirectionInfo {
  bound: BusBoundPref;
  serviceType: string;
  origTc: string;
  destTc: string;
}

export interface BusStopOption {
  stopId: string;
  seq: number;
  nameTc: string;
  lat?: number;
  lng?: number;
}

export interface TransitApiCacheStore {
  stopNames: Record<string, string>;
  busDirections: Record<string, { directions: BusDirectionInfo[]; cachedAt: number }>;
  busStops: Record<string, { stops: BusStopOption[]; cachedAt: number }>;
  lastEtaSnapshots: Record<
    string,
    {
      slots: UpcomingDepartureCapsule[];
      fetchedAt: number;
      sourceLabel: string;
    }
  >;
}

const EMPTY_CACHE: TransitApiCacheStore = {
  stopNames: {},
  busDirections: {},
  busStops: {},
  lastEtaSnapshots: {},
};

let memoryCache: TransitApiCacheStore | null = null;

function readTransitCache(): TransitApiCacheStore {
  if (memoryCache) return memoryCache;
  if (typeof window === 'undefined') return EMPTY_CACHE;
  try {
    const raw = window.localStorage.getItem(COMMUTE_API_CACHE_STORAGE_KEY);
    if (!raw) {
      memoryCache = {
        stopNames: {},
        busDirections: {},
        busStops: {},
        lastEtaSnapshots: {},
      };
      return memoryCache;
    }
    const parsed = JSON.parse(raw) as Partial<TransitApiCacheStore>;
    memoryCache = {
      stopNames: parsed.stopNames && typeof parsed.stopNames === 'object' ? parsed.stopNames : {},
      busDirections:
        parsed.busDirections && typeof parsed.busDirections === 'object'
          ? parsed.busDirections
          : {},
      busStops: parsed.busStops && typeof parsed.busStops === 'object' ? parsed.busStops : {},
      lastEtaSnapshots:
        parsed.lastEtaSnapshots && typeof parsed.lastEtaSnapshots === 'object'
          ? parsed.lastEtaSnapshots
          : {},
    };
    return memoryCache;
  } catch {
    memoryCache = {
      stopNames: {},
      busDirections: {},
      busStops: {},
      lastEtaSnapshots: {},
    };
    return memoryCache;
  }
}

function writeTransitCache(store: TransitApiCacheStore): void {
  memoryCache = store;
  if (typeof window === 'undefined') return;
  try {
    // Keep cache compact to avoid bloating localStorage
    const etaKeys = Object.keys(store.lastEtaSnapshots);
    if (etaKeys.length > 25) {
      etaKeys
        .sort(
          (a, b) =>
            (store.lastEtaSnapshots[a]?.fetchedAt || 0) -
            (store.lastEtaSnapshots[b]?.fetchedAt || 0)
        )
        .slice(0, etaKeys.length - 25)
        .forEach((k) => delete store.lastEtaSnapshots[k]);
    }
    const dirKeys = Object.keys(store.busDirections);
    if (dirKeys.length > 20) {
      dirKeys
        .sort(
          (a, b) =>
            (store.busDirections[a]?.cachedAt || 0) -
            (store.busDirections[b]?.cachedAt || 0)
        )
        .slice(0, dirKeys.length - 20)
        .forEach((k) => delete store.busDirections[k]);
    }
    const stopsKeys = Object.keys(store.busStops);
    if (stopsKeys.length > 20) {
      stopsKeys
        .sort(
          (a, b) =>
            (store.busStops[a]?.cachedAt || 0) - (store.busStops[b]?.cachedAt || 0)
        )
        .slice(0, stopsKeys.length - 20)
        .forEach((k) => delete store.busStops[k]);
    }
    window.localStorage.setItem(COMMUTE_API_CACHE_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

export type FetchFailureReason = 'offline' | 'timeout' | 'error';

export type FetchJsonResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: FetchFailureReason };

const MAX_CONCURRENT_API_REQUESTS = 4;
let activeApiRequests = 0;
const apiRequestQueue: Array<() => void> = [];

async function withApiConcurrencyLimit<T>(fn: () => Promise<T>): Promise<T> {
  if (activeApiRequests >= MAX_CONCURRENT_API_REQUESTS) {
    await new Promise<void>((resolve) => {
      apiRequestQueue.push(resolve);
    });
  }
  activeApiRequests += 1;
  try {
    return await fn();
  } finally {
    activeApiRequests = Math.max(0, activeApiRequests - 1);
    const next = apiRequestQueue.shift();
    if (next) next();
  }
}

export async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = API_TIMEOUT_MS
): Promise<FetchJsonResult<T>> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, reason: 'offline' };
  }
  return withApiConcurrencyLimit(async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
        cache: 'no-store',
      });
      if (!res.ok) {
        return { ok: false, reason: 'error' };
      }
      const rawText = await res.text();
      if (!rawText.trim()) {
        return { ok: false, reason: 'error' };
      }
      const json = JSON.parse(rawText) as T;
      return { ok: true, data: json };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { ok: false, reason: 'timeout' };
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return { ok: false, reason: 'offline' };
      }
      return { ok: false, reason: 'error' };
    } finally {
      window.clearTimeout(timer);
    }
  });
}

function parseHmFromIsoOrSql(raw: string): { hm: string; date: Date } | null {
  if (!raw || typeof raw !== 'string') return null;
  const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return null;
  const hm = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(
    2,
    '0'
  )}`;
  return { hm, date: dt };
}

export interface LiveFetchResponse {
  ok: boolean;
  offlineOrTimeout: boolean;
  reason?: FetchFailureReason;
  slots: UpcomingDepartureCapsule[];
  sourceLabel: string;
}

export async function fetchMtrNextTrains(
  line: string,
  sta: string,
  direction: MtrDirectionPref = 'all',
  now: Date = new Date()
): Promise<LiveFetchResponse> {
  const cleanLine = line.trim().toUpperCase();
  const cleanSta = sta.trim().toUpperCase();
  const cacheKey = `mtr_${cleanLine}_${cleanSta}_${direction}`;
  const url = `https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=${encodeURIComponent(
    cleanLine
  )}&sta=${encodeURIComponent(cleanSta)}&lang=TC`;

  interface MtrTrainItem {
    seq?: string | number;
    dest?: string;
    plat?: string | number;
    time?: string;
    ttnt?: string | number;
    valid?: string;
    isdelay?: string;
  }
  interface MtrResponse {
    status?: number;
    isdelay?: string;
    data?: Record<
      string,
      {
        isdelay?: string;
        UP?: MtrTrainItem[];
        DOWN?: MtrTrainItem[];
      }
    >;
  }

  const res = await fetchJsonWithTimeout<MtrResponse>(url);
  if (!res.ok) {
    return {
      ok: false,
      offlineOrTimeout: res.reason === 'offline' || res.reason === 'timeout',
      reason: res.reason,
      slots: [],
      sourceLabel: '港鐵實時 API',
    };
  }

  const payload = res.data?.data?.[`${cleanLine}-${cleanSta}`];
  if (!payload || res.data?.status === 0) {
    return {
      ok: false,
      offlineOrTimeout: false,
      reason: 'error',
      slots: [],
      sourceLabel: '港鐵實時 API',
    };
  }

  const rawTrains: MtrTrainItem[] = [];
  if (direction === 'UP' && Array.isArray(payload.UP)) {
    rawTrains.push(...payload.UP);
  } else if (direction === 'DOWN' && Array.isArray(payload.DOWN)) {
    rawTrains.push(...payload.DOWN);
  } else {
    if (Array.isArray(payload.UP)) rawTrains.push(...payload.UP);
    if (Array.isArray(payload.DOWN)) rawTrains.push(...payload.DOWN);
  }

  const slots: UpcomingDepartureCapsule[] = rawTrains
    .filter((t) => t && t.valid !== 'N')
    .map((t) => {
      // 港鐵倒數優先使用 time 欄位對本地時鐘計算，唔依賴靜態 ttnt
      const parsedTime = t.time ? parseHmFromIsoOrSql(t.time) : null;
      const numericTtnt = Number(t.ttnt);
      const diffMins = parsedTime
        ? Math.max(0, Math.round((parsedTime.date.getTime() - now.getTime()) / 60000))
        : Number.isFinite(numericTtnt)
        ? Math.max(0, Math.round(numericTtnt))
        : 0;
      const hm =
        parsedTime?.hm ||
        (() => {
          const est = new Date(now.getTime() + diffMins * 60000);
          return `${String(est.getHours()).padStart(2, '0')}:${String(
            est.getMinutes()
          ).padStart(2, '0')}`;
        })();
      const destName = t.dest ? getMtrStationNameTc(t.dest) : '';
      return {
        hm,
        minutesAway: diffMins,
        platform: t.plat ? `${t.plat}號月台` : undefined,
        destLabel: destName ? `往${destName}` : undefined,
        isLiveApi: true,
        isDelay: t.isdelay === 'Y' || payload.isdelay === 'Y' || res.data?.isdelay === 'Y',
        etaIso: parsedTime?.date.toISOString(),
      };
    })
    .sort((a, b) => a.minutesAway - b.minutesAway)
    .slice(0, 4);

  if (slots.length > 0) {
    const cache = readTransitCache();
    cache.lastEtaSnapshots[cacheKey] = {
      slots,
      fetchedAt: Date.now(),
      sourceLabel: `港鐵 ${cleanLine}`,
    };
    writeTransitCache(cache);
  }

  return {
    ok: true,
    offlineOrTimeout: false,
    slots,
    sourceLabel: '港鐵 Next Train 實時',
  };
}

export interface LrtPlatformRouteSlot {
  routeNo: string;
  destTc: string;
  platformId: number;
  trainLength: number;
  minutesAway: number;
  timeTextTc: string;
  hm: string;
  isArriving: boolean;
  isSpecial?: boolean;
  remark?: string;
  isTerminating?: boolean;
}

export interface LrtRouteBoardRow {
  key: string;
  routeNo: string;
  destTc: string;
  platformId: number;
  trainLength: number;
  slots: UpcomingDepartureCapsule[];
  isSpecial?: boolean;
  remark?: string;
}

export interface LrtStationScheduleResult {
  ok: boolean;
  offlineOrTimeout: boolean;
  reason?: FetchFailureReason;
  stationId: string;
  platforms: Array<{
    platformId: number;
    trains: LrtPlatformRouteSlot[];
  }>;
  routeRows: LrtRouteBoardRow[];
  slots: UpcomingDepartureCapsule[];
  sourceLabel: string;
}

function parseLrtTimeMinutes(timeCh: string, timeEn: string): {
  minutesAway: number;
  isArriving: boolean;
  label: string;
} {
  const rawCh = (timeCh || '').trim();
  const rawEn = (timeEn || '').trim().toLowerCase();
  if (
    rawCh === '-' ||
    rawCh.includes('即將') ||
    rawCh.includes('正在') ||
    rawEn === '-' ||
    rawEn.includes('arriving') ||
    rawEn.includes('departing')
  ) {
    return {
      minutesAway: 0,
      isArriving: true,
      label: rawCh && rawCh !== '-' ? rawCh : '即將抵達',
    };
  }
  const m = rawCh.match(/(\d+)/) || rawEn.match(/(\d+)/);
  if (m && m[1]) {
    const mins = Math.max(0, Math.round(Number(m[1])));
    return {
      minutesAway: mins,
      isArriving: mins === 0,
      label: `${mins} 分鐘`,
    };
  }
  return { minutesAway: 0, isArriving: false, label: rawCh || '實時班次' };
}

export async function fetchLrtNextTrains(
  stationId: string,
  routeFilter?: string,
  now: Date = new Date()
): Promise<LrtStationScheduleResult> {
  const cleanId = stationId.trim();
  if (!cleanId) {
    return {
      ok: false,
      offlineOrTimeout: false,
      reason: 'error',
      stationId: '',
      platforms: [],
      routeRows: [],
      slots: [],
      sourceLabel: '港鐵輕鐵實時 API',
    };
  }

  const url = `https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id=${encodeURIComponent(
    cleanId
  )}&with_special=1`;

  interface RawLrtTrain {
    train_length?: number;
    arrival_departure?: string;
    dest_en?: string;
    dest_ch?: string;
    time_en?: string;
    time_ch?: string;
    special?: number;
    route_no?: string;
    stop?: number;
    additionalInfo1?: string;
    routeRemarkChi2?: string;
  }
  interface RawLrtPlatform {
    platform_id?: number;
    route_list?: RawLrtTrain[];
  }
  interface RawLrtResponse {
    status?: number;
    system_time?: string;
    platform_list?: RawLrtPlatform[];
  }

  const res = await fetchJsonWithTimeout<RawLrtResponse>(url);
  if (!res.ok) {
    return {
      ok: false,
      offlineOrTimeout: res.reason === 'offline' || res.reason === 'timeout',
      reason: res.reason,
      stationId: cleanId,
      platforms: [],
      routeRows: [],
      slots: [],
      sourceLabel: '港鐵輕鐵實時 API',
    };
  }

  if (res.data?.status === 0 || !Array.isArray(res.data?.platform_list)) {
    return {
      ok: false,
      offlineOrTimeout: false,
      reason: 'error',
      stationId: cleanId,
      platforms: [],
      routeRows: [],
      slots: [],
      sourceLabel: '港鐵輕鐵實時 API',
    };
  }

  const filterUpper = routeFilter ? routeFilter.trim().toUpperCase() : '';
  const platforms: Array<{ platformId: number; trains: LrtPlatformRouteSlot[] }> = [];
  const rowGroupMap = new Map<string, LrtRouteBoardRow>();
  const flatSlots: UpcomingDepartureCapsule[] = [];

  for (const plat of res.data.platform_list) {
    const platId = Number(plat.platform_id || 0);
    const list = Array.isArray(plat.route_list) ? plat.route_list : [];
    const parsedTrains: LrtPlatformRouteSlot[] = [];

    for (const item of list) {
      const routeNo = String(item.route_no || '').trim().toUpperCase();
      if (!routeNo) continue;
      if (filterUpper && routeNo !== filterUpper) continue;
      const isTerminating = Number(item.stop || 0) === 1;
      if (isTerminating) continue;

      const destTc = String(item.dest_ch || item.dest_en || '輕鐵方向').trim();
      const parsedTime = parseLrtTimeMinutes(
        String(item.time_ch || ''),
        String(item.time_en || '')
      );
      const estDate = new Date(now.getTime() + parsedTime.minutesAway * 60000);
      const hm = `${String(estDate.getHours()).padStart(2, '0')}:${String(
        estDate.getMinutes()
      ).padStart(2, '0')}`;
      const trainLength = Number(item.train_length || 1);
      const remarkParts = [item.additionalInfo1?.trim(), item.routeRemarkChi2?.trim()].filter(
        Boolean
      ) as string[];
      const remark = remarkParts.length > 0 ? remarkParts.join(' · ') : undefined;
      const slotItem: LrtPlatformRouteSlot = {
        routeNo,
        destTc,
        platformId: platId,
        trainLength,
        minutesAway: parsedTime.minutesAway,
        timeTextTc: parsedTime.label,
        hm,
        isArriving: parsedTime.isArriving,
        isSpecial: Number(item.special || 0) === 1,
        remark,
        isTerminating,
      };
      parsedTrains.push(slotItem);

      const capsule: UpcomingDepartureCapsule = {
        hm,
        minutesAway: parsedTime.minutesAway,
        isImmediate: parsedTime.isArriving,
        platform: platId > 0 ? `${platId}號月台` : undefined,
        destLabel: `往${destTc}`,
        remark: [remark, trainLength >= 2 ? '雙卡' : '單卡'].filter(Boolean).join(' · '),
        isLiveApi: true,
        etaIso: estDate.toISOString(),
      };
      flatSlots.push(capsule);

      const rowKey = `${routeNo}|${destTc}|${platId}`;
      const existingRow = rowGroupMap.get(rowKey);
      if (!existingRow) {
        rowGroupMap.set(rowKey, {
          key: rowKey,
          routeNo,
          destTc,
          platformId: platId,
          trainLength,
          slots: [capsule],
          isSpecial: slotItem.isSpecial,
          remark,
        });
      } else if (existingRow.slots.length < 3) {
        existingRow.slots.push(capsule);
      }
    }

    parsedTrains.sort((a, b) => a.minutesAway - b.minutesAway);
    if (parsedTrains.length > 0) {
      platforms.push({ platformId: platId, trains: parsedTrains });
    }
  }

  flatSlots.sort((a, b) => a.minutesAway - b.minutesAway);
  const routeRows = Array.from(rowGroupMap.values()).sort((a, b) => {
    const minA = a.slots[0]?.minutesAway ?? 999;
    const minB = b.slots[0]?.minutesAway ?? 999;
    if (minA !== minB) return minA - minB;
    return a.routeNo.localeCompare(b.routeNo, 'en', { numeric: true });
  });

  if (flatSlots.length > 0) {
    const cache = readTransitCache();
    cache.lastEtaSnapshots[`lrt_${cleanId}${filterUpper ? `_${filterUpper}` : ''}`] = {
      slots: flatSlots.slice(0, 6),
      fetchedAt: Date.now(),
      sourceLabel: '港鐵輕鐵實時',
    };
    writeTransitCache(cache);
  }

  return {
    ok: true,
    offlineOrTimeout: false,
    stationId: cleanId,
    platforms,
    routeRows,
    slots: flatSlots.slice(0, 6),
    sourceLabel: '港鐵輕鐵實時 API',
  };
}

export function getCachedBusDirections(
  operator: BusOperator,
  route: string
): BusDirectionInfo[] | null {
  const key = `${operator}_${route.trim().toUpperCase()}`;
  const cached = readTransitCache().busDirections[key];
  return cached?.directions ?? null;
}

export function getCachedBusStops(
  operator: BusOperator,
  route: string,
  bound: BusBoundPref
): BusStopOption[] | null {
  const key = `${operator}_${route.trim().toUpperCase()}_${bound}`;
  const cached = readTransitCache().busStops[key];
  return cached?.stops ?? null;
}

export function getCachedLastEtaSnapshot(
  cacheKey: string
): { slots: UpcomingDepartureCapsule[]; fetchedAt: number; sourceLabel: string } | null {
  return readTransitCache().lastEtaSnapshots[cacheKey] ?? null;
}

export async function fetchBusRouteDirections(
  operator: BusOperator,
  routeRaw: string
): Promise<{
  ok: boolean;
  offlineOrTimeout: boolean;
  directions: BusDirectionInfo[];
}> {
  const route = routeRaw.trim().toUpperCase();
  if (!route) return { ok: false, offlineOrTimeout: false, directions: [] };

  const cacheKey = `${operator}_${route}`;

  if (operator === 'kmb') {
    const packedDirs = getOfflinePackKmbDirections(route);
    if (packedDirs && packedDirs.length > 0) {
      return {
        ok: true,
        offlineOrTimeout: false,
        directions: packedDirs,
      };
    }
    interface KmbRouteData {
      route?: string;
      bound?: string;
      service_type?: string | number;
      orig_tc?: string;
      dest_tc?: string;
    }
    const [outRes, inRes] = await Promise.all([
      fetchJsonWithTimeout<{ data?: KmbRouteData }>(
        `https://data.etabus.gov.hk/v1/transport/kmb/route/${encodeURIComponent(
          route
        )}/outbound/1`
      ),
      fetchJsonWithTimeout<{ data?: KmbRouteData }>(
        `https://data.etabus.gov.hk/v1/transport/kmb/route/${encodeURIComponent(
          route
        )}/inbound/1`
      ),
    ]);

    const offlineOrTimeout =
      (!outRes.ok && (outRes.reason === 'offline' || outRes.reason === 'timeout')) ||
      (!inRes.ok && (inRes.reason === 'offline' || inRes.reason === 'timeout'));

    const directions: BusDirectionInfo[] = [];
    if (outRes.ok && outRes.data?.data?.dest_tc) {
      directions.push({
        bound: 'outbound',
        serviceType: String(outRes.data.data.service_type || '1'),
        origTc: outRes.data.data.orig_tc || '',
        destTc: outRes.data.data.dest_tc,
      });
    }
    if (inRes.ok && inRes.data?.data?.dest_tc) {
      directions.push({
        bound: 'inbound',
        serviceType: String(inRes.data.data.service_type || '1'),
        origTc: inRes.data.data.orig_tc || '',
        destTc: inRes.data.data.dest_tc,
      });
    }

    if (directions.length > 0) {
      const cache = readTransitCache();
      cache.busDirections[cacheKey] = { directions, cachedAt: Date.now() };
      writeTransitCache(cache);
      return { ok: true, offlineOrTimeout: false, directions };
    }

    const cached = getCachedBusDirections(operator, route);
    return {
      ok: Boolean(cached && cached.length > 0),
      offlineOrTimeout,
      directions: cached ?? [],
    };
  }

  // Citybus (CTB)
  interface CtbRouteResp {
    data?: {
      route?: string;
      orig_tc?: string;
      dest_tc?: string;
    };
  }
  interface CtbRouteStopResp {
    data?: Array<{ stop?: string; seq?: number }>;
  }

  const [routeRes, outStopsRes, inStopsRes] = await Promise.all([
    fetchJsonWithTimeout<CtbRouteResp>(
      `https://rt.data.gov.hk/v2/transport/citybus/route/CTB/${encodeURIComponent(route)}`
    ),
    fetchJsonWithTimeout<CtbRouteStopResp>(
      `https://rt.data.gov.hk/v2/transport/citybus/route-stop/CTB/${encodeURIComponent(
        route
      )}/outbound`
    ),
    fetchJsonWithTimeout<CtbRouteStopResp>(
      `https://rt.data.gov.hk/v2/transport/citybus/route-stop/CTB/${encodeURIComponent(
        route
      )}/inbound`
    ),
  ]);

  const offlineOrTimeout =
    !routeRes.ok && (routeRes.reason === 'offline' || routeRes.reason === 'timeout');

  const directions: BusDirectionInfo[] = [];
  const orig = routeRes.ok ? routeRes.data?.data?.orig_tc || '' : '';
  const dest = routeRes.ok ? routeRes.data?.data?.dest_tc || '' : '';

  if (outStopsRes.ok && Array.isArray(outStopsRes.data?.data) && outStopsRes.data.data.length > 0) {
    directions.push({
      bound: 'outbound',
      serviceType: '1',
      origTc: orig || '起點',
      destTc: dest || '終點 (去程)',
    });
  }
  if (inStopsRes.ok && Array.isArray(inStopsRes.data?.data) && inStopsRes.data.data.length > 0) {
    directions.push({
      bound: 'inbound',
      serviceType: '1',
      origTc: dest || '回程起點',
      destTc: orig || '回程終點',
    });
  }

  if (directions.length > 0) {
    const cache = readTransitCache();
    cache.busDirections[cacheKey] = { directions, cachedAt: Date.now() };
    writeTransitCache(cache);
    return { ok: true, offlineOrTimeout: false, directions };
  }

  const cached = getCachedBusDirections(operator, route);
  return {
    ok: Boolean(cached && cached.length > 0),
    offlineOrTimeout,
    directions: cached ?? [],
  };
}

async function resolveBusStopDetailsBatch(
  operator: BusOperator,
  stopIds: string[]
): Promise<Record<string, { nameTc: string; lat?: number; lng?: number }>> {
  const cache = readTransitCache();
  const result: Record<string, { nameTc: string; lat?: number; lng?: number }> = {};
  const missing: string[] = [];

  // Pre-build quick lookup map for KMB stop coords & names from offline pack or cached global list
  const kmbCoordLookup = new Map<string, HkOfflineStopCompact>();
  if (operator === 'kmb') {
    const packedStops = getOfflinePackKmbStopsWithCoords();
    const pool = packedStops && packedStops.length > 0 ? packedStops : cachedGlobalKmbStops;
    if (pool) {
      for (const s of pool) {
        kmbCoordLookup.set(s.id, s);
      }
    }
  }

  for (const id of stopIds) {
    const cacheKey = `${operator}:${id}`;
    const kmbEntry = operator === 'kmb' ? kmbCoordLookup.get(id) : undefined;
    const packedName = operator === 'kmb' ? getOfflinePackKmbStopName(id) : null;
    if (kmbEntry && (kmbEntry.lat !== undefined || packedName)) {
      result[id] = {
        nameTc: packedName || kmbEntry.n,
        lat: kmbEntry.lat,
        lng: kmbEntry.lng,
      };
    } else if (packedName) {
      result[id] = { nameTc: packedName };
    } else if (cache.stopNames[cacheKey] && operator !== 'ctb') {
      // Wait if KMB coords aren't in kmbCoordLookup yet, still check cache name
      result[id] = { nameTc: cache.stopNames[cacheKey] };
    } else {
      missing.push(id);
    }
  }

  // Fetch missing stop names & coords in small concurrent batches
  const CHUNK_SIZE = 10;
  for (let i = 0; i < missing.length; i += CHUNK_SIZE) {
    const chunk = missing.slice(i, i + CHUNK_SIZE);
    await Promise.all(
      chunk.map(async (stopId) => {
        const endpoint =
          operator === 'kmb'
            ? `https://data.etabus.gov.hk/v1/transport/kmb/stop/${encodeURIComponent(stopId)}`
            : `https://rt.data.gov.hk/v2/transport/citybus/stop/${encodeURIComponent(stopId)}`;
        const res = await fetchJsonWithTimeout<{
          data?: {
            name_tc?: string;
            name_en?: string;
            lat?: string | number;
            long?: string | number;
          };
        }>(endpoint);
        if (res.ok && (res.data?.data?.name_tc || res.data?.data?.name_en)) {
          const name = res.data.data.name_tc || res.data.data.name_en || stopId;
          const latNum = Number(res.data.data.lat);
          const lngNum = Number(res.data.data.long);
          result[stopId] = {
            nameTc: name,
            lat: Number.isFinite(latNum) ? latNum : undefined,
            lng: Number.isFinite(lngNum) ? lngNum : undefined,
          };
          cache.stopNames[`${operator}:${stopId}`] = name;
        } else if (cache.stopNames[`${operator}:${stopId}`]) {
          result[stopId] = { nameTc: cache.stopNames[`${operator}:${stopId}`] };
        }
      })
    );
  }

  if (missing.length > 0) {
    writeTransitCache(cache);
  }
  return result;
}

export async function fetchBusRouteStops(
  operator: BusOperator,
  routeRaw: string,
  bound: BusBoundPref,
  serviceType = '1'
): Promise<{
  ok: boolean;
  offlineOrTimeout: boolean;
  stops: BusStopOption[];
}> {
  const route = routeRaw.trim().toUpperCase();
  if (!route) return { ok: false, offlineOrTimeout: false, stops: [] };

  const cacheKey = `${operator}_${route}_${bound}`;
  const url =
    operator === 'kmb'
      ? `https://data.etabus.gov.hk/v1/transport/kmb/route-stop/${encodeURIComponent(
          route
        )}/${bound}/${encodeURIComponent(serviceType)}`
      : `https://rt.data.gov.hk/v2/transport/citybus/route-stop/CTB/${encodeURIComponent(
          route
        )}/${bound}`;

  interface RouteStopItem {
    stop?: string;
    seq?: string | number;
  }

  const res = await fetchJsonWithTimeout<{ data?: RouteStopItem[] }>(url);
  if (!res.ok || !Array.isArray(res.data?.data) || res.data.data.length === 0) {
    const cached = getCachedBusStops(operator, route, bound);
    return {
      ok: Boolean(cached && cached.length > 0),
      offlineOrTimeout: !res.ok && (res.reason === 'offline' || res.reason === 'timeout'),
      stops: cached ?? [],
    };
  }

  const rawItems = res.data.data
    .filter((it): it is { stop: string; seq?: string | number } => typeof it.stop === 'string')
    .sort((a, b) => Number(a.seq || 0) - Number(b.seq || 0));

  const stopIds = rawItems.map((it) => it.stop);
  const detailsMap = await resolveBusStopDetailsBatch(operator, stopIds);

  const stops: BusStopOption[] = rawItems.map((it, idx) => {
    const det = detailsMap[it.stop];
    return {
      stopId: it.stop,
      seq: Number(it.seq) || idx + 1,
      nameTc: det?.nameTc || `巴士站 #${idx + 1}`,
      lat: det?.lat,
      lng: det?.lng,
    };
  });

  const cache = readTransitCache();
  cache.busStops[cacheKey] = { stops, cachedAt: Date.now() };
  writeTransitCache(cache);

  return { ok: true, offlineOrTimeout: false, stops };
}

export async function fetchBusStopEta(
  operator: BusOperator,
  stopId: string,
  routeRaw: string,
  bound: BusBoundPref,
  now: Date = new Date()
): Promise<LiveFetchResponse> {
  const route = routeRaw.trim().toUpperCase();
  const cleanStop = stopId.trim();
  const dirCode = bound === 'outbound' ? 'O' : 'I';
  const cacheKey = `bus_${operator}_${route}_${bound}_${cleanStop}`;

  const url =
    operator === 'kmb'
      ? `https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/${encodeURIComponent(cleanStop)}`
      : `https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/${encodeURIComponent(
          cleanStop
        )}/${encodeURIComponent(route)}`;

  interface BusEtaItem {
    route?: string;
    dir?: string;
    eta_seq?: number;
    eta?: string | null;
    dest_tc?: string;
    rmk_tc?: string;
  }

  const res = await fetchJsonWithTimeout<{ data?: BusEtaItem[] }>(url);
  if (!res.ok) {
    return {
      ok: false,
      offlineOrTimeout: res.reason === 'offline' || res.reason === 'timeout',
      reason: res.reason,
      slots: [],
      sourceLabel: operator === 'kmb' ? '九巴 KMB 實時' : '城巴 CTB 實時',
    };
  }

  const rows = Array.isArray(res.data?.data) ? res.data.data : [];
  const filtered = rows.filter((item) => {
    const itemRoute = (item.route || '').trim().toUpperCase();
    if (itemRoute && itemRoute !== route) return false;
    if (item.dir && item.dir !== dirCode) return false;
    return Boolean(item.eta);
  });

  const rawSlots: UpcomingDepartureCapsule[] = [];
  for (const item of filtered) {
    const parsed = item.eta ? parseHmFromIsoOrSql(item.eta) : null;
    if (!parsed) continue;
    const diffMins = Math.max(
      0,
      Math.round((parsed.date.getTime() - now.getTime()) / 60000)
    );
    rawSlots.push({
      hm: parsed.hm,
      minutesAway: diffMins,
      destLabel: item.dest_tc ? `往${item.dest_tc}` : undefined,
      remark: item.rmk_tc || undefined,
      isLiveApi: true,
    });
  }

  const slots = rawSlots
    .sort((a, b) => a.minutesAway - b.minutesAway)
    .slice(0, 3);

  if (slots.length > 0) {
    const cache = readTransitCache();
    cache.lastEtaSnapshots[cacheKey] = {
      slots,
      fetchedAt: Date.now(),
      sourceLabel: `${operator === 'kmb' ? '九巴' : '城巴'} ${route}`,
    };
    writeTransitCache(cache);
  }

  return {
    ok: true,
    offlineOrTimeout: false,
    slots,
    sourceLabel: operator === 'kmb' ? '九巴 KMB 實時' : '城巴 CTB 實時',
  };
}

// =========================================================================
// KMB 1933-Style Nearby Bus Station (500m) + Live Stop-ETA Board
// =========================================================================

export interface NearbyBusStop {
  operator: BusOperator;
  stopId: string;
  nameTc: string;
  lat: number;
  lng: number;
  distanceMeters: number;
}

export interface NearbyBusBoardRow {
  key: string;
  operator: BusOperator;
  route: string;
  bound: BusBoundPref;
  serviceType: string;
  destTc: string;
  stopId: string;
  /** Route stop sequence number from API (when provided; never fabricated) */
  stopSeq?: number;
  stopNameTc: string;
  stopLat?: number;
  stopLng?: number;
  distanceMeters: number;
  slots: UpcomingDepartureCapsule[];
  isAfterLastService: boolean;
  statusText: string;
  /** True when route passes stops within 500-800m of BOTH origin & destination */
  isDirectMatch?: boolean;
  /** True when verified via intermediate KMB route-stop coordinates after boarding seq */
  isIntermediateMatch?: boolean;
  destStopId?: string;
  destStopNameTc?: string;
  destStopLat?: number;
  destStopLng?: number;
  destDistanceMeters?: number;
  /** True during daytime (06:00-23:59) for ended overnight N/NA lines */
  isDaytimeEndedOvernight?: boolean;
}

export interface CtbSeedLegHint {
  route: string;
  bound: BusBoundPref;
  stopId: string;
  stopNameTc: string;
  destTc?: string;
}

let cachedGlobalKmbStops: HkOfflineStopCompact[] | null = null;
let pendingGlobalKmbStopsPromise: Promise<HkOfflineStopCompact[]> | null = null;
const kmbRouteStopSeqCache = new Map<string, Array<{ seq: number; stopId: string }>>();

async function fetchKmbRouteStopsCached(
  route: string,
  bound: BusBoundPref,
  serviceType: string
): Promise<Array<{ seq: number; stopId: string }>> {
  const key = `${route.toUpperCase()}|${bound}|${serviceType || '1'}`;
  const cached = kmbRouteStopSeqCache.get(key);
  if (cached) return cached;
  interface RawRouteStopRes {
    data?: Array<{ seq?: string | number; stop?: string }>;
  }
  const url = `https://data.etabus.gov.hk/v1/transport/kmb/route-stop/${encodeURIComponent(
    route.toUpperCase()
  )}/${bound}/${encodeURIComponent(serviceType || '1')}`;
  const res = await fetchJsonWithTimeout<RawRouteStopRes>(url, 3500);
  if (!res.ok || !Array.isArray(res.data?.data)) return [];
  const parsed = res.data.data
    .map((x) => ({
      seq: Number(x.seq || 0),
      stopId: String(x.stop || '').trim(),
    }))
    .filter((x) => x.seq > 0 && x.stopId.length > 0)
    .sort((a, b) => a.seq - b.seq);
  if (parsed.length > 0) {
    kmbRouteStopSeqCache.set(key, parsed);
  }
  return parsed;
}

export interface KmbRouteStopWithCoord {
  seq: number;
  stopId: string;
  nameTc: string;
  lat?: number;
  lng?: number;
}

export async function fetchKmbRouteStopsWithCoords(
  route: string,
  bound: BusBoundPref,
  serviceType = '1'
): Promise<KmbRouteStopWithCoord[]> {
  const [seqList, allStopsRes] = await Promise.all([
    fetchKmbRouteStopsCached(route, bound, serviceType),
    getAllKmbStopsWithCoords(),
  ]);
  if (seqList.length === 0) return [];
  const coordMap = new Map<string, HkOfflineStopCompact>();
  for (const s of allStopsRes.stops) {
    coordMap.set(s.id, s);
  }
  return seqList.map((entry) => {
    const info = coordMap.get(entry.stopId);
    return {
      seq: entry.seq,
      stopId: entry.stopId,
      nameTc: info?.n || entry.stopId,
      lat: info?.lat,
      lng: info?.lng,
    };
  });
}

export function calcDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function estimateStopSequenceRideMinutes(
  boardStop: BusStopOption | undefined,
  alightStop: BusStopOption | undefined,
  stopCount: number,
  fallbackMinutes = 25
): number {
  const safeStopCount = Math.max(1, Math.round(stopCount));
  const minFloor = safeStopCount <= 1 ? 2 : safeStopCount === 2 ? 3 : 4;
  if (
    boardStop &&
    alightStop &&
    typeof boardStop.lat === 'number' &&
    typeof boardStop.lng === 'number' &&
    typeof alightStop.lat === 'number' &&
    typeof alightStop.lng === 'number'
  ) {
    const meters = calcDistanceMeters(
      boardStop.lat,
      boardStop.lng,
      alightStop.lat,
      alightStop.lng
    );
    const kmRoadEst = (meters / 1000) * 1.22;
    // Avg HK bus cruising + realistic stop dwell time (~1.55 min/km + ~0.45 min/stop)
    const est = Math.round(
      kmRoadEst * 1.55 + safeStopCount * 0.45 + (safeStopCount <= 2 ? 1 : 2)
    );
    return Math.max(minFloor, Math.min(80, est));
  }
  if (safeStopCount > 0) {
    return Math.max(
      minFloor,
      Math.min(75, Math.round(safeStopCount * 1.45 + (safeStopCount <= 2 ? 1 : 2)))
    );
  }
  return fallbackMinutes;
}

const KMB_STOPS_LOCAL_CACHE_KEY = 'hk_kmb_stops_cache_v1';
const KMB_STOPS_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function readKmbStopsLocalCache(): { stops: HkOfflineStopCompact[]; isExpired: boolean } | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(KMB_STOPS_LOCAL_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number; stops?: HkOfflineStopCompact[] };
    if (!Array.isArray(parsed.stops) || parsed.stops.length === 0) return null;
    const isExpired =
      typeof parsed.ts !== 'number' || Date.now() - parsed.ts >= KMB_STOPS_CACHE_TTL_MS;
    return { stops: parsed.stops, isExpired };
  } catch {
    return null;
  }
}

function writeKmbStopsLocalCache(stops: HkOfflineStopCompact[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage || stops.length === 0) return;
    window.localStorage.setItem(
      KMB_STOPS_LOCAL_CACHE_KEY,
      JSON.stringify({ ts: Date.now(), stops })
    );
  } catch {
    // Ignore storage quota errors
  }
}

async function getAllKmbStopsWithCoords(): Promise<{
  stops: HkOfflineStopCompact[];
  offlineOrTimeout: boolean;
}> {
  const packed = getOfflinePackKmbStopsWithCoords();
  if (packed && packed.length > 0) {
    return { stops: packed, offlineOrTimeout: false };
  }
  await loadHkOfflinePack();
  const packedAfterLoad = getOfflinePackKmbStopsWithCoords();
  if (packedAfterLoad && packedAfterLoad.length > 0) {
    return { stops: packedAfterLoad, offlineOrTimeout: false };
  }
  if (cachedGlobalKmbStops && cachedGlobalKmbStops.length > 0) {
    return { stops: cachedGlobalKmbStops, offlineOrTimeout: false };
  }
  // 7 日 localStorage 快取：未過期即開即搜；過期但離線／上游失敗時仍保留舊快取作 fallback
  const localCached = readKmbStopsLocalCache();
  if (localCached && !localCached.isExpired) {
    cachedGlobalKmbStops = localCached.stops;
    return { stops: localCached.stops, offlineOrTimeout: false };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { stops: localCached?.stops || [], offlineOrTimeout: true };
  }

  if (!pendingGlobalKmbStopsPromise) {
    pendingGlobalKmbStopsPromise = (async () => {
      interface RawKmbStop {
        stop?: string;
        name_tc?: string;
        lat?: string | number;
        long?: string | number;
      }
      const res = await fetchJsonWithTimeout<{ data?: RawKmbStop[] }>(
        'https://data.etabus.gov.hk/v1/transport/kmb/stop',
        9500
      );
      if (!res.ok || !Array.isArray(res.data?.data)) {
        return [];
      }
      const parsed: HkOfflineStopCompact[] = [];
      for (const s of res.data.data) {
        const id = (s.stop || '').trim();
        const n = (s.name_tc || '').trim();
        const lat = Number(s.lat);
        const lng = Number(s.long);
        if (!id || !n || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        parsed.push({ id, n, lat, lng });
      }
      if (parsed.length > 0) {
        cachedGlobalKmbStops = parsed;
        writeKmbStopsLocalCache(parsed);
      }
      return parsed;
    })().finally(() => {
      pendingGlobalKmbStopsPromise = null;
    });
  }

  const fetched = await pendingGlobalKmbStopsPromise;
  if (fetched.length === 0) {
    const fallback = readKmbStopsLocalCache();
    if (fallback && fallback.stops.length > 0) {
      cachedGlobalKmbStops = fallback.stops;
      return { stops: fallback.stops, offlineOrTimeout: true };
    }
  }
  return {
    stops: fetched,
    offlineOrTimeout: fetched.length === 0,
  };
}

export async function fetchNearbyKmbStopsWithinRadius(
  lat: number,
  lng: number,
  radiusMeters = 500,
  maxStops = 8
): Promise<{
  stops: NearbyBusStop[];
  offlineOrTimeout: boolean;
}> {
  const { stops: allStops, offlineOrTimeout } = await getAllKmbStopsWithCoords();
  if (allStops.length === 0) {
    return { stops: [], offlineOrTimeout };
  }

  const measured: NearbyBusStop[] = [];
  for (const s of allStops) {
    if (typeof s.lat !== 'number' || typeof s.lng !== 'number') continue;
    const distanceMeters = calcDistanceMeters(lat, lng, s.lat, s.lng);
    if (distanceMeters <= radiusMeters) {
      measured.push({
        operator: 'kmb',
        stopId: s.id,
        nameTc: s.n,
        lat: s.lat,
        lng: s.lng,
        distanceMeters,
      });
    }
  }

  measured.sort((a, b) => a.distanceMeters - b.distanceMeters);

  return {
    stops: measured.slice(0, maxStops),
    offlineOrTimeout: false,
  };
}

export async function fetchNearbyBusBoardRoutes(
  lat: number,
  lng: number,
  now: Date = new Date(),
  options?: {
    radiusMeters?: number;
    maxStops?: number;
    ctbSeeds?: CtbSeedLegHint[];
    destLat?: number;
    destLng?: number;
  }
): Promise<{
  ok: boolean;
  offlineOrTimeout: boolean;
  stops: NearbyBusStop[];
  destStopsCount: number;
  rows: NearbyBusBoardRow[];
}> {
  const radiusMeters = options?.radiusMeters ?? 500;
  const maxStops = options?.maxStops ?? 8;

  const hasDestCoords =
    typeof options?.destLat === 'number' &&
    Number.isFinite(options.destLat) &&
    typeof options?.destLng === 'number' &&
    Number.isFinite(options.destLng);

  const [stopRes, destStopRes] = await Promise.all([
    fetchNearbyKmbStopsWithinRadius(lat, lng, radiusMeters, maxStops),
    hasDestCoords
      ? fetchNearbyKmbStopsWithinRadius(
          options!.destLat as number,
          options!.destLng as number,
          radiusMeters,
          8
        )
      : Promise.resolve({ stops: [] as NearbyBusStop[], offlineOrTimeout: false }),
  ]);

  if (stopRes.stops.length === 0) {
    return {
      ok: false,
      offlineOrTimeout: stopRes.offlineOrTimeout,
      stops: [],
      destStopsCount: destStopRes.stops.length,
      rows: [],
    };
  }

  interface RawKmbStopEtaItem {
    route?: string;
    dir?: string;
    service_type?: string | number;
    seq?: number | string;
    eta_seq?: number;
    eta?: string | null;
    dest_tc?: string;
    rmk_tc?: string;
  }

  const [etaResults, destEtaResults] = await Promise.all([
    Promise.all(
      stopRes.stops.map(async (stop) => {
        const res = await fetchJsonWithTimeout<{ data?: RawKmbStopEtaItem[] }>(
          `https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/${encodeURIComponent(stop.stopId)}`,
          4500
        );
        return { stop, res };
      })
    ),
    destStopRes.stops.length > 0
      ? Promise.all(
          destStopRes.stops.slice(0, 6).map(async (stop) => {
            const res = await fetchJsonWithTimeout<{ data?: RawKmbStopEtaItem[] }>(
              `https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/${encodeURIComponent(stop.stopId)}`,
              3800
            );
            return { stop, res };
          })
        )
      : Promise.resolve([]),
  ]);

  // Index routes serving stops within 500m of destination: route|bound -> nearest dest stop
  const destRouteStopMap = new Map<string, NearbyBusStop>();
  for (const { stop, res } of destEtaResults) {
    if (!res.ok || !Array.isArray(res.data?.data)) continue;
    for (const raw of res.data.data) {
      const route = (raw.route || '').trim().toUpperCase();
      if (!route) continue;
      const bound: BusBoundPref = raw.dir === 'I' ? 'inbound' : 'outbound';
      const rdKey = `${route}|${bound}`;
      const prev = destRouteStopMap.get(rdKey);
      if (!prev || stop.distanceMeters < prev.distanceMeters) {
        destRouteStopMap.set(rdKey, stop);
      }
    }
  }

  const anySuccess = etaResults.some((item) => item.res.ok);
  const anyTimeoutOrOffline = etaResults.some(
    (item) =>
      !item.res.ok && (item.res.reason === 'offline' || item.res.reason === 'timeout')
  );

  const hour = now.getHours();
  const isDaytime = hour >= 6 && hour <= 23;

  const rowMap = new Map<string, NearbyBusBoardRow>();

  for (const { stop, res } of etaResults) {
    if (!res.ok || !Array.isArray(res.data?.data)) continue;

    // Group rows at this stop by route + dir
    const byRouteDir = new Map<
      string,
      {
        route: string;
        bound: BusBoundPref;
        serviceType: string;
        destTc: string;
        stopSeq?: number;
        items: RawKmbStopEtaItem[];
      }
    >();

    for (const raw of res.data.data) {
      const route = (raw.route || '').trim().toUpperCase();
      if (!route) continue;
      const bound: BusBoundPref = raw.dir === 'I' ? 'inbound' : 'outbound';
      const serviceType = String(raw.service_type || '1').trim();
      const destTc = (raw.dest_tc || '').trim();
      const parsedSeq = Number(raw.seq);
      const stopSeq = Number.isFinite(parsedSeq) && parsedSeq > 0 ? parsedSeq : undefined;
      const groupKey = `${route}|${bound}`;
      const existing = byRouteDir.get(groupKey);
      if (!existing) {
        byRouteDir.set(groupKey, {
          route,
          bound,
          serviceType,
          destTc,
          stopSeq,
          items: [raw],
        });
      } else {
        existing.items.push(raw);
        if (!existing.destTc && destTc) existing.destTc = destTc;
        if (existing.stopSeq === undefined && stopSeq !== undefined) existing.stopSeq = stopSeq;
      }
    }

    for (const group of byRouteDir.values()) {
      const slots: UpcomingDepartureCapsule[] = [];
      let remarkHint = '';

      const sortedRaw = [...group.items].sort(
        (a, b) => Number(a.eta_seq || 0) - Number(b.eta_seq || 0)
      );

      for (const item of sortedRaw) {
        if (!remarkHint && item.rmk_tc) {
          remarkHint = item.rmk_tc.trim();
        }
        if (!item.eta) continue;
        const parsed = parseHmFromIsoOrSql(item.eta);
        if (!parsed) continue;
        const diffMins = Math.max(
          0,
          Math.round((parsed.date.getTime() - now.getTime()) / 60000)
        );
        // Avoid duplicates from overlapping service types
        if (slots.some((s) => Math.abs(s.minutesAway - diffMins) === 0 && s.hm === parsed.hm)) {
          continue;
        }
        slots.push({
          hm: parsed.hm,
          minutesAway: diffMins,
          destLabel: group.destTc ? `往${group.destTc}` : undefined,
          remark: item.rmk_tc || undefined,
          isLiveApi: true,
          etaIso: parsed.date.toISOString(),
        });
      }

      slots.sort((a, b) => a.minutesAway - b.minutesAway);
      const topSlots = slots.slice(0, 3);
      const isAfterLastService = topSlots.length === 0;
      const isOvernightLine = /^(N|NA)\d/i.test(group.route);
      const isDaytimeEndedOvernight = isDaytime && isOvernightLine && isAfterLastService;

      const statusText = isAfterLastService
        ? remarkHint.includes('暫停')
          ? '暫停服務'
          : isOvernightLine && isDaytime
          ? '通宵線日間收車'
          : '尾班已過'
        : '';

      const matchedDestStop = destRouteStopMap.get(`${group.route}|${group.bound}`);
      const isDirectMatch = Boolean(
        matchedDestStop && matchedDestStop.stopId !== stop.stopId
      );

      const key = `kmb|${group.route}|${group.bound}|${stop.stopId}`;
      rowMap.set(key, {
        key,
        operator: 'kmb',
        route: group.route,
        bound: group.bound,
        serviceType: group.serviceType,
        destTc: group.destTc || '未知方向',
        stopId: stop.stopId,
        stopSeq: group.stopSeq,
        stopNameTc: stop.nameTc,
        stopLat: stop.lat,
        stopLng: stop.lng,
        distanceMeters: stop.distanceMeters,
        slots: topSlots,
        isAfterLastService,
        statusText,
        isDirectMatch,
        isIntermediateMatch: false,
        destStopId: isDirectMatch ? matchedDestStop?.stopId : undefined,
        destStopNameTc: isDirectMatch ? matchedDestStop?.nameTc : undefined,
        destStopLat: isDirectMatch ? matchedDestStop?.lat : undefined,
        destStopLng: isDirectMatch ? matchedDestStop?.lng : undefined,
        destDistanceMeters: isDirectMatch ? matchedDestStop?.distanceMeters : undefined,
        isDaytimeEndedOvernight,
      });
    }
  }

  // Optional CTB seeds (from matched cross-harbour / HK Island recommended routes)
  const ctbSeeds = (options?.ctbSeeds || []).slice(0, 4);
  if (ctbSeeds.length > 0) {
    const ctbResults = await Promise.all(
      ctbSeeds.map(async (seed) => {
        const res = await fetchBusStopEta('ctb', seed.stopId, seed.route, seed.bound, now);
        return { seed, res };
      })
    );
    for (const { seed, res } of ctbResults) {
      if (!res.ok) continue;
      const routeUpper = seed.route.toUpperCase();
      const key = `ctb|${routeUpper}|${seed.bound}|${seed.stopId}`;
      const isAfterLastService = res.slots.length === 0;
      const isOvernightLine = /^(N|NA)\d/i.test(routeUpper);
      const isDaytimeEndedOvernight = isDaytime && isOvernightLine && isAfterLastService;

      rowMap.set(key, {
        key,
        operator: 'ctb',
        route: routeUpper,
        bound: seed.bound,
        serviceType: '1',
        destTc:
          res.slots[0]?.destLabel?.replace(/^往\s*/, '') ||
          seed.destTc ||
          '城巴方向',
        stopId: seed.stopId,
        stopNameTc: seed.stopNameTc,
        distanceMeters: 250,
        slots: res.slots.slice(0, 3),
        isAfterLastService,
        statusText: isAfterLastService
          ? isOvernightLine && isDaytime
            ? '通宵線日間收車'
            : '尾班已過'
          : '',
        isDaytimeEndedOvernight,
      });
    }
  }

  // 核心架構修正：用「中途站座標」配對目的地（唔再淨係對終點站 dest_tc 或目的地 ETA 快照）
  // 對未命中 destEtaResults 嘅九巴候選路線，查 route-stop 上車站序號（seq）之後嘅中途站，
  // 只要有站落喺目的地 800m 內，就標記為「已核實可達（經中途站）」並回傳最接近中途站座標。
  const targetDestLat = options?.destLat;
  const targetDestLng = options?.destLng;
  if (hasDestCoords && typeof targetDestLat === 'number' && typeof targetDestLng === 'number') {
    const allStopsRes = await getAllKmbStopsWithCoords();
    if (allStopsRes.stops.length > 0) {
      const stopCoordMap = new Map<string, HkOfflineStopCompact>();
      for (const s of allStopsRes.stops) {
        stopCoordMap.set(s.id, s);
      }

      const routeKeysToCheck = new Map<string, { route: string; bound: BusBoundPref; serviceType: string }>();
      for (const row of rowMap.values()) {
        if (row.operator !== 'kmb' || row.isDirectMatch || row.slots.length === 0) continue;
        const rk = `${row.route}|${row.bound}|${row.serviceType || '1'}`;
        if (!routeKeysToCheck.has(rk)) {
          routeKeysToCheck.set(rk, {
            route: row.route,
            bound: row.bound,
            serviceType: row.serviceType || '1',
          });
        }
        if (routeKeysToCheck.size >= 16) break;
      }

      const routeStopMap = new Map<string, Array<{ seq: number; stopId: string }>>();
      await Promise.all(
        Array.from(routeKeysToCheck.entries()).map(async ([rk, info]) => {
          const list = await fetchKmbRouteStopsCached(info.route, info.bound, info.serviceType);
          if (list.length > 0) routeStopMap.set(rk, list);
        })
      );

      for (const row of rowMap.values()) {
        if (row.operator !== 'kmb' || row.isDirectMatch) continue;
        const rk = `${row.route}|${row.bound}|${row.serviceType || '1'}`;
        const stopList = routeStopMap.get(rk);
        if (!stopList || stopList.length === 0) continue;
        const boardSeq =
          row.stopSeq ??
          stopList.find((x) => x.stopId === row.stopId)?.seq ??
          0;
        let bestStop: { stop: HkOfflineStopCompact; dist: number; seq: number } | null = null;
        for (const entry of stopList) {
          if (entry.seq <= boardSeq) continue;
          const st = stopCoordMap.get(entry.stopId);
          if (!st || typeof st.lat !== 'number' || typeof st.lng !== 'number') continue;
          const dist = calcDistanceMeters(st.lat, st.lng, targetDestLat, targetDestLng);
          if (dist <= 800 && (!bestStop || dist < bestStop.dist)) {
            bestStop = { stop: st, dist, seq: entry.seq };
          }
        }
        if (bestStop) {
          row.isDirectMatch = true;
          row.isIntermediateMatch = true;
          row.destStopId = bestStop.stop.id;
          row.destStopNameTc = bestStop.stop.n;
          row.destStopLat = bestStop.stop.lat;
          row.destStopLng = bestStop.stop.lng;
          row.destDistanceMeters = bestStop.dist;
        }
      }
    }
  }

  const rows = Array.from(rowMap.values()).sort((a, b) => {
    if (Boolean(a.isDirectMatch) !== Boolean(b.isDirectMatch)) {
      return a.isDirectMatch ? -1 : 1;
    }
    if (Boolean(a.isDaytimeEndedOvernight) !== Boolean(b.isDaytimeEndedOvernight)) {
      return a.isDaytimeEndedOvernight ? 1 : -1;
    }
    if (a.isAfterLastService !== b.isAfterLastService) {
      return a.isAfterLastService ? 1 : -1;
    }
    if (a.distanceMeters !== b.distanceMeters) {
      return a.distanceMeters - b.distanceMeters;
    }
    const minA = a.slots[0]?.minutesAway ?? 999;
    const minB = b.slots[0]?.minutesAway ?? 999;
    if (minA !== minB) return minA - minB;
    return a.route.localeCompare(b.route, 'en', { numeric: true });
  });

  return {
    ok: anySuccess,
    offlineOrTimeout: !anySuccess && anyTimeoutOrOffline,
    stops: stopRes.stops,
    destStopsCount: destStopRes.stops.length,
    rows,
  };
}
