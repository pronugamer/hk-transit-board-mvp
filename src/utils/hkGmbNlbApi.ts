/**
 * 香港專線小巴（GMB）及新大嶼山巴士（NLB）開放數據 API 整合模組。
 * - GMB: https://data.etagmb.gov.hk
 * - NLB: https://rt.data.gov.hk/v2/transport/nlb/
 * 嚴格遵守「冇數據唔扮有」：API 逾時、離線或空 ETA 一律回傳空陣列與明確狀態，唔硬編假班次。
 */

export const GMB_API_BASE = 'https://data.etagmb.gov.hk';
export const NLB_API_BASE = 'https://rt.data.gov.hk/v2/transport/nlb';
export const GMB_REGIONS = ['HKI', 'KLN', 'NT'] as const;
export type GmbRegion = (typeof GMB_REGIONS)[number];

export const GMB_REGION_LABEL_TC: Record<GmbRegion, string> = {
  HKI: '港島',
  KLN: '九龍',
  NT: '新界',
};

const DEFAULT_TIMEOUT_MS = 4500;
const NLB_ROUTES_CACHE_KEY = 'hk_nlb_routes_cache_v1';
const NLB_ROUTES_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export interface NormalizedEtaSlot {
  hm: string;
  minutesAway: number;
  isImmediate?: boolean;
  remark?: string;
  etaIso?: string;
}

export interface GmbRouteDirection {
  region: GmbRegion;
  routeCode: string;
  routeId: number;
  routeSeq: number;
  descriptionTc: string;
  origTc: string;
  destTc: string;
  remarksTc?: string;
}

export interface GmbStopOption {
  stopSeq: number;
  stopId: number;
  nameTc: string;
  lat?: number;
  lng?: number;
}

export interface NlbRouteEntry {
  routeId: string;
  routeNo: string;
  routeNameTc: string;
  origTc: string;
  destTc: string;
  overnightRoute: boolean;
  specialRoute: boolean;
}

export interface NlbStopOption {
  stopId: string;
  seq: number;
  nameTc: string;
  lat?: number;
  lng?: number;
}

export interface NlbNearbyStopMatch {
  route: NlbRouteEntry;
  stop: NlbStopOption;
  distanceMeters: number;
}

export interface GenericBusFilterItem {
  route: string;
  stopNameTc: string;
  stopId: string;
}

export function isLikelyBusRouteQuery(rawQuery: string): boolean {
  const clean = rawQuery.trim().toUpperCase();
  if (!clean || clean.length > 6) return false;
  return /^[A-Z]{0,2}\d{1,3}[A-Z]{0,2}$/.test(clean);
}

/**
 * 對完整結果陣列做大小寫不敏感篩選（禁止先 slice 再 filter）。
 */
export function filterBusBoardRows<T extends GenericBusFilterItem>(
  rows: T[],
  filterText: string,
  selectedStopId?: string | null
): T[] {
  const q = filterText.trim().toUpperCase();
  return rows.filter((r) => {
    if (selectedStopId && r.stopId !== selectedStopId) return false;
    if (!q) return true;
    return (
      r.route.trim().toUpperCase().includes(q) ||
      r.stopNameTc.trim().toUpperCase().includes(q) ||
      r.stopId.trim().toUpperCase().includes(q)
    );
  });
}

function haversineMetersLocal(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function formatHm(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function parseSqlOrIsoDate(raw?: string | null): Date | null {
  if (!raw || typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s) return null;
  // SQL format: "YYYY-MM-DD HH:mm:ss" -> treat as HK time (+08:00)
  const sqlMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (sqlMatch) {
    const iso = `${sqlMatch[1]}-${sqlMatch[2]}-${sqlMatch[3]}T${sqlMatch[4]}:${sqlMatch[5]}:${sqlMatch[6] || '00'}+08:00`;
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<{ ok: boolean; data?: T; reason?: 'timeout' | 'offline' | 'http' | 'parse' }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, reason: 'offline' };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!resp.ok) return { ok: false, reason: 'http' };
    const data = (await resp.json()) as T;
    return { ok: true, data };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return { ok: false, reason: isAbort ? 'timeout' : 'offline' };
  } finally {
    clearTimeout(timer);
  }
}

// =========================================================================
// GMB（綠小巴）Pure Parsers & Fetchers
// =========================================================================

interface RawGmbRouteVariant {
  route_id?: number;
  description_tc?: string;
  directions?: Array<{
    route_seq?: number;
    orig_tc?: string;
    dest_tc?: string;
    remarks_tc?: string;
  }>;
}

export function normalizeGmbRouteInfo(
  region: GmbRegion,
  routeCode: string,
  rawData: unknown
): GmbRouteDirection[] {
  const code = routeCode.trim().toUpperCase();
  const list = Array.isArray((rawData as { data?: RawGmbRouteVariant[] })?.data)
    ? ((rawData as { data: RawGmbRouteVariant[] }).data)
    : [];
  const out: GmbRouteDirection[] = [];
  for (const variant of list) {
    const routeId = Number(variant.route_id);
    if (!Number.isFinite(routeId) || routeId <= 0) continue;
    const desc = (variant.description_tc || '').trim();
    const dirs = Array.isArray(variant.directions) ? variant.directions : [];
    for (const dir of dirs) {
      const routeSeq = Number(dir.route_seq);
      if (!Number.isFinite(routeSeq) || routeSeq <= 0) continue;
      out.push({
        region,
        routeCode: code,
        routeId,
        routeSeq,
        descriptionTc: desc,
        origTc: (dir.orig_tc || '').trim() || '起點',
        destTc: (dir.dest_tc || '').trim() || '終點',
        remarksTc: (dir.remarks_tc || '').trim() || undefined,
      });
    }
  }
  return out;
}

interface RawGmbEtaPayload {
  data?: {
    enabled?: boolean;
    eta?: Array<{
      eta_seq?: number;
      diff?: number;
      timestamp?: string;
      remarks_tc?: string;
    }>;
  };
}

export function parseGmbEtaSlots(rawData: unknown, now: Date = new Date()): NormalizedEtaSlot[] {
  const data = (rawData as RawGmbEtaPayload)?.data;
  if (!data || data.enabled === false || !Array.isArray(data.eta)) return [];
  const slots: NormalizedEtaSlot[] = [];
  for (const item of data.eta) {
    const parsedDate = parseSqlOrIsoDate(item.timestamp);
    let minutesAway: number | null = null;
    if (typeof item.diff === 'number' && Number.isFinite(item.diff)) {
      minutesAway = Math.max(0, Math.round(item.diff));
    } else if (parsedDate) {
      minutesAway = Math.max(0, Math.round((parsedDate.getTime() - now.getTime()) / 60000));
    }
    if (minutesAway === null) continue;
    const estDate = parsedDate || new Date(now.getTime() + minutesAway * 60000);
    slots.push({
      hm: formatHm(estDate),
      minutesAway,
      isImmediate: minutesAway === 0,
      remark: (item.remarks_tc || '').trim() || undefined,
      etaIso: estDate.toISOString(),
    });
  }
  return slots.sort((a, b) => a.minutesAway - b.minutesAway).slice(0, 4);
}

export async function fetchGmbRouteDirections(routeCodeRaw: string): Promise<{
  ok: boolean;
  directions: GmbRouteDirection[];
  offlineOrTimeout: boolean;
}> {
  const code = routeCodeRaw.trim().toUpperCase();
  if (!code) return { ok: false, directions: [], offlineOrTimeout: false };

  const results = await Promise.all(
    GMB_REGIONS.map(async (region) => {
      const res = await fetchJsonWithTimeout<unknown>(
        `${GMB_API_BASE}/route/${region}/${encodeURIComponent(code)}`
      );
      return { region, res };
    })
  );

  const directions: GmbRouteDirection[] = [];
  let anyOk = false;
  let anyOfflineOrTimeout = false;

  for (const { region, res } of results) {
    if (res.ok) {
      anyOk = true;
      directions.push(...normalizeGmbRouteInfo(region, code, res.data));
    } else if (res.reason === 'offline' || res.reason === 'timeout') {
      anyOfflineOrTimeout = true;
    }
  }

  return {
    ok: anyOk,
    directions,
    offlineOrTimeout: !anyOk && anyOfflineOrTimeout,
  };
}

export async function fetchGmbRouteStops(
  routeId: number,
  routeSeq: number
): Promise<{ ok: boolean; stops: GmbStopOption[]; offlineOrTimeout: boolean }> {
  interface RawGmbRouteStopsResp {
    data?: {
      route_stops?: Array<{
        stop_seq?: number;
        stop_id?: number;
        name_tc?: string;
      }>;
    };
  }
  const res = await fetchJsonWithTimeout<RawGmbRouteStopsResp>(
    `${GMB_API_BASE}/route-stop/${routeId}/${routeSeq}`
  );
  if (!res.ok) {
    return {
      ok: false,
      stops: [],
      offlineOrTimeout: res.reason === 'offline' || res.reason === 'timeout',
    };
  }
  const list = Array.isArray(res.data?.data?.route_stops) ? res.data!.data!.route_stops! : [];
  const stops: GmbStopOption[] = list
    .map((s) => ({
      stopSeq: Number(s.stop_seq) || 0,
      stopId: Number(s.stop_id) || 0,
      nameTc: (s.name_tc || '').trim() || `小巴站 #${s.stop_seq || ''}`,
    }))
    .filter((s) => s.stopId > 0 && s.stopSeq > 0)
    .sort((a, b) => a.stopSeq - b.stopSeq);
  return { ok: true, stops, offlineOrTimeout: false };
}

export async function fetchGmbRouteStopEta(
  routeId: number,
  routeSeq: number,
  stopSeq: number,
  now: Date = new Date()
): Promise<{ ok: boolean; slots: NormalizedEtaSlot[]; offlineOrTimeout: boolean }> {
  const res = await fetchJsonWithTimeout<unknown>(
    `${GMB_API_BASE}/eta/route-stop/${routeId}/${routeSeq}/${stopSeq}`
  );
  if (!res.ok) {
    return {
      ok: false,
      slots: [],
      offlineOrTimeout: res.reason === 'offline' || res.reason === 'timeout',
    };
  }
  return {
    ok: true,
    slots: parseGmbEtaSlots(res.data, now),
    offlineOrTimeout: false,
  };
}

// =========================================================================
// NLB（嶼巴）Pure Parsers & Fetchers
// =========================================================================

interface RawNlbRouteItem {
  routeId?: string | number;
  routeNo?: string;
  routeName_c?: string;
  overnightRoute?: number | string;
  specialRoute?: number | string;
}

export function normalizeNlbRoutes(rawData: unknown): NlbRouteEntry[] {
  const list = Array.isArray((rawData as { routes?: RawNlbRouteItem[] })?.routes)
    ? ((rawData as { routes: RawNlbRouteItem[] }).routes)
    : [];
  const out: NlbRouteEntry[] = [];
  for (const r of list) {
    const routeId = String(r.routeId ?? '').trim();
    const routeNo = String(r.routeNo ?? '').trim().toUpperCase();
    const routeNameTc = String(r.routeName_c ?? '').trim();
    if (!routeId || !routeNo) continue;
    const parts = routeNameTc.split(/\s*>\s*|\s*-\s*/).map((p) => p.trim()).filter(Boolean);
    out.push({
      routeId,
      routeNo,
      routeNameTc: routeNameTc || routeNo,
      origTc: parts[0] || '起點',
      destTc: parts[parts.length - 1] || '終點',
      overnightRoute: Number(r.overnightRoute) === 1,
      specialRoute: Number(r.specialRoute) === 1,
    });
  }
  return out;
}

interface RawNlbEtaItem {
  estimatedArrivalTime?: string;
  routeVariantName?: string;
  departed?: string | number;
  noGPS?: string | number;
}

export function parseNlbEtaSlots(rawData: unknown, now: Date = new Date()): NormalizedEtaSlot[] {
  const list = Array.isArray((rawData as { estimatedArrivals?: RawNlbEtaItem[] })?.estimatedArrivals)
    ? ((rawData as { estimatedArrivals: RawNlbEtaItem[] }).estimatedArrivals)
    : [];
  const slots: NormalizedEtaSlot[] = [];
  for (const item of list) {
    const parsed = parseSqlOrIsoDate(item.estimatedArrivalTime);
    if (!parsed) continue;
    const minutesAway = Math.max(0, Math.round((parsed.getTime() - now.getTime()) / 60000));
    const remarkParts: string[] = [];
    if (String(item.noGPS) === '1') remarkParts.push('無GPS');
    if (String(item.departed) === '0') remarkParts.push('未開出');
    slots.push({
      hm: formatHm(parsed),
      minutesAway,
      isImmediate: minutesAway === 0,
      remark: remarkParts.length > 0 ? remarkParts.join('·') : undefined,
      etaIso: parsed.toISOString(),
    });
  }
  return slots.sort((a, b) => a.minutesAway - b.minutesAway).slice(0, 4);
}

let memoryNlbRoutes: NlbRouteEntry[] | null = null;

function readNlbRoutesLocalCache(): NlbRouteEntry[] | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(NLB_ROUTES_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number; routes?: NlbRouteEntry[] };
    if (!Array.isArray(parsed.routes) || parsed.routes.length === 0) return null;
    if (typeof parsed.ts === 'number' && Date.now() - parsed.ts < NLB_ROUTES_CACHE_TTL_MS) {
      return parsed.routes;
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchNlbRoutes(): Promise<{
  ok: boolean;
  routes: NlbRouteEntry[];
  offlineOrTimeout: boolean;
}> {
  if (memoryNlbRoutes && memoryNlbRoutes.length > 0) {
    return { ok: true, routes: memoryNlbRoutes, offlineOrTimeout: false };
  }
  const cached = readNlbRoutesLocalCache();
  if (cached && cached.length > 0) {
    memoryNlbRoutes = cached;
    return { ok: true, routes: cached, offlineOrTimeout: false };
  }
  const res = await fetchJsonWithTimeout<unknown>(`${NLB_API_BASE}/route.php?action=list`, 5000);
  if (!res.ok) {
    return {
      ok: false,
      routes: [],
      offlineOrTimeout: res.reason === 'offline' || res.reason === 'timeout',
    };
  }
  const routes = normalizeNlbRoutes(res.data);
  if (routes.length > 0) {
    memoryNlbRoutes = routes;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(
          NLB_ROUTES_CACHE_KEY,
          JSON.stringify({ ts: Date.now(), routes })
        );
      }
    } catch {
      // Ignore quota errors
    }
  }
  return { ok: routes.length > 0, routes, offlineOrTimeout: false };
}

export async function fetchNlbRouteStops(routeId: string): Promise<{
  ok: boolean;
  stops: NlbStopOption[];
  offlineOrTimeout: boolean;
}> {
  interface RawNlbStopsResp {
    stops?: Array<{
      stopId?: string | number;
      stopName_c?: string;
      latitude?: string | number;
      longitude?: string | number;
    }>;
  }
  const res = await fetchJsonWithTimeout<RawNlbStopsResp>(
    `${NLB_API_BASE}/stop.php?action=list&routeId=${encodeURIComponent(routeId)}`
  );
  if (!res.ok) {
    return {
      ok: false,
      stops: [],
      offlineOrTimeout: res.reason === 'offline' || res.reason === 'timeout',
    };
  }
  const rawStops = Array.isArray(res.data?.stops) ? res.data!.stops! : [];
  const stops: NlbStopOption[] = rawStops
    .map((s, idx) => {
      const latNum = Number(s.latitude);
      const lngNum = Number(s.longitude);
      return {
        stopId: String(s.stopId ?? '').trim(),
        seq: idx + 1,
        nameTc: String(s.stopName_c ?? '').trim() || `嶼巴站 #${idx + 1}`,
        lat: Number.isFinite(latNum) && latNum !== 0 ? latNum : undefined,
        lng: Number.isFinite(lngNum) && lngNum !== 0 ? lngNum : undefined,
      };
    })
    .filter((s) => Boolean(s.stopId));
  return { ok: true, stops, offlineOrTimeout: false };
}

export async function fetchNlbStopEta(
  routeId: string,
  stopId: string,
  now: Date = new Date()
): Promise<{ ok: boolean; slots: NormalizedEtaSlot[]; offlineOrTimeout: boolean }> {
  const res = await fetchJsonWithTimeout<unknown>(
    `${NLB_API_BASE}/stop.php?action=estimatedArrivals&routeId=${encodeURIComponent(
      routeId
    )}&stopId=${encodeURIComponent(stopId)}&language=zh`
  );
  if (!res.ok) {
    return {
      ok: false,
      slots: [],
      offlineOrTimeout: res.reason === 'offline' || res.reason === 'timeout',
    };
  }
  return {
    ok: true,
    slots: parseNlbEtaSlots(res.data, now),
    offlineOrTimeout: false,
  };
}

export async function findNlbRoutesByNo(routeNoRaw: string): Promise<{
  ok: boolean;
  matches: NlbRouteEntry[];
  offlineOrTimeout: boolean;
}> {
  const q = routeNoRaw.trim().toUpperCase();
  if (!q) return { ok: false, matches: [], offlineOrTimeout: false };
  const listRes = await fetchNlbRoutes();
  if (!listRes.ok) {
    return { ok: false, matches: [], offlineOrTimeout: listRes.offlineOrTimeout };
  }
  const exact = listRes.routes.filter((r) => r.routeNo === q);
  const matches = exact.length > 0 ? exact : listRes.routes.filter((r) => r.routeNo.includes(q)).slice(0, 8);
  return { ok: true, matches, offlineOrTimeout: false };
}

export interface BusLegArrivalEstimate {
  stopsCount: number;
  rideMinutes: number;
  arrivalHm: string;
  isEstimated: boolean;
  liveSegments?: number;
  fallbackSegments?: number;
}

export interface RouteStopWithOptionalCoords {
  stopId: string;
  seq: number;
  nameTc?: string;
  lat?: number;
  lng?: number;
}

const ROAD_DETOUR_FACTOR = 1.3;

/**
 * 根據兩站直線距離估算單段行車時間（分鐘）：
 * - 道路係數 1.3
 * - 區分市區短途（15 km/h）、主幹道（24 km/h）與公路／隧道長段（38 km/h）
 */
export function estimateSegmentMinutesByDistance(
  from: { lat?: number; lng?: number },
  to: { lat?: number; lng?: number }
): number {
  if (
    typeof from.lat !== 'number' ||
    typeof from.lng !== 'number' ||
    typeof to.lat !== 'number' ||
    typeof to.lng !== 'number'
  ) {
    return 1.5;
  }
  const straightMeters = haversineMetersLocal(from.lat, from.lng, to.lat, to.lng);
  if (!Number.isFinite(straightMeters) || straightMeters <= 0) return 1.0;
  const roadMeters = straightMeters * ROAD_DETOUR_FACTOR;
  const speedMetersPerMin =
    straightMeters >= 1200
      ? 38_000 / 60 // 公路／隧道長段
      : straightMeters >= 600
      ? 24_000 / 60 // 主幹道
      : 15_000 / 60; // 市區短途
  return Math.max(0.5, roadMeters / speedMetersPerMin);
}

/**
 * 一次過呼叫九巴全線 ETA endpoint：`route-eta/{route}/{service_type}`，
 * 按站序（seq）分組回傳各站依 `eta_seq` 排序嘅 ETA 列表。
 */
export async function fetchKmbRouteEtaAllStops(
  routeRaw: string,
  bound: 'outbound' | 'inbound',
  serviceType = '1',
  now: Date = new Date()
): Promise<{
  ok: boolean;
  bySeq: Map<number, NormalizedEtaSlot[]>;
  offlineOrTimeout: boolean;
}> {
  const route = routeRaw.trim().toUpperCase();
  const dirCode = bound === 'inbound' ? 'I' : 'O';
  const bySeq = new Map<number, NormalizedEtaSlot[]>();
  if (!route) return { ok: false, bySeq, offlineOrTimeout: false };

  interface RawKmbRouteEtaItem {
    dir?: string;
    seq?: number | string;
    eta_seq?: number | string;
    eta?: string | null;
    rmk_tc?: string;
  }

  const url = `https://data.etabus.gov.hk/v1/transport/kmb/route-eta/${encodeURIComponent(
    route
  )}/${encodeURIComponent(serviceType || '1')}`;
  const res = await fetchJsonWithTimeout<{ data?: RawKmbRouteEtaItem[] }>(url, 5000);
  if (!res.ok || !Array.isArray(res.data?.data)) {
    return {
      ok: false,
      bySeq,
      offlineOrTimeout: !res.ok && (res.reason === 'offline' || res.reason === 'timeout'),
    };
  }

  const groupedRaw = new Map<number, Array<{ etaSeq: number; slot: NormalizedEtaSlot }>>();
  for (const item of res.data.data) {
    if (item.dir && item.dir !== dirCode) continue;
    const seq = Number(item.seq);
    if (!Number.isFinite(seq) || seq <= 0) continue;
    if (!item.eta) continue;
    const parsed = parseSqlOrIsoDate(item.eta);
    if (!parsed) continue;
    const minutesAway = Math.max(0, Math.round((parsed.getTime() - now.getTime()) / 60000));
    const etaSeq = Number(item.eta_seq) || 1;
    const arr = groupedRaw.get(seq) || [];
    arr.push({
      etaSeq,
      slot: {
        hm: formatHm(parsed),
        minutesAway,
        isImmediate: minutesAway === 0,
        remark: (item.rmk_tc || '').trim() || undefined,
        etaIso: parsed.toISOString(),
      },
    });
    groupedRaw.set(seq, arr);
  }

  for (const [seq, entries] of groupedRaw.entries()) {
    entries.sort((a, b) => a.etaSeq - b.etaSeq);
    bySeq.set(seq, entries.map((e) => e.slot));
  }

  return { ok: true, bySeq, offlineOrTimeout: false };
}

/**
 * 逐段反推累計車程估算（站 i → 站 i+1）：
 * 1. 優先依 `eta_seq` 順序配對全線實時 ETA 時間差。
 * 2. 若某段時間差為負數、0 或異常跳動，該段自動 fallback 用
 *    Haversine 兩站實際距離 × 1.3 ÷ 分段平均車速（區分市區短途與公路／隧道長段）補位。
 * 3. 若計算包含任何 fallback 段，回傳 `isEstimated: true` 供 UI 清楚標註「估算」。
 */
export function estimateBusLegSegmentBySegment(params: {
  stops: RouteStopWithOptionalCoords[];
  boardSeq: number;
  alightSeq: number;
  routeEtaBySeq?: Map<number, Array<{ hm: string; minutesAway: number; etaIso?: string }>>;
  boardEta?: { hm: string; minutesAway: number } | null;
  now?: Date;
}): BusLegArrivalEstimate | null {
  const { stops, boardSeq, alightSeq, routeEtaBySeq, boardEta, now = new Date() } = params;
  if (!Number.isFinite(boardSeq) || !Number.isFinite(alightSeq) || alightSeq <= boardSeq) {
    return null;
  }

  const ordered = stops
    .filter((s) => s.seq >= boardSeq && s.seq <= alightSeq)
    .sort((a, b) => a.seq - b.seq);

  if (ordered.length < 2) {
    // 若缺少中間站清單，fallback 直接用起終點距離估算
    const stopsCount = Math.max(1, Math.round(alightSeq - boardSeq));
    const fromStop = stops.find((s) => s.seq === boardSeq);
    const toStop = stops.find((s) => s.seq === alightSeq);
    const estMins =
      fromStop && toStop
        ? Math.max(1, Math.round(estimateSegmentMinutesByDistance(fromStop, toStop)))
        : Math.max(1, Math.round(stopsCount * 1.5));
    const baseMs = now.getTime() + (boardEta?.minutesAway ?? 0) * 60_000;
    return {
      stopsCount,
      rideMinutes: estMins,
      arrivalHm: formatHm(new Date(baseMs + estMins * 60_000)),
      isEstimated: true,
      liveSegments: 0,
      fallbackSegments: stopsCount,
    };
  }

  let totalMinutes = 0;
  let liveSegments = 0;
  let fallbackSegments = 0;

  for (let i = 0; i < ordered.length - 1; i += 1) {
    const cur = ordered[i];
    const nxt = ordered[i + 1];
    const curEtas = routeEtaBySeq?.get(cur.seq);
    const nxtEtas = routeEtaBySeq?.get(nxt.seq);

    const straightMeters =
      typeof cur.lat === 'number' &&
      typeof cur.lng === 'number' &&
      typeof nxt.lat === 'number' &&
      typeof nxt.lng === 'number'
        ? haversineMetersLocal(cur.lat, cur.lng, nxt.lat, nxt.lng)
        : 0;
    const maxAllowedDiff = straightMeters >= 2000 ? 45 : 25;

    let hopMinutes: number | null = null;
    if (curEtas && nxtEtas && curEtas.length > 0 && nxtEtas.length > 0) {
      // 依 eta_seq 順序配對同一班車（嘗試第 0 班起第一個合理正差值）
      const pairCount = Math.min(curEtas.length, nxtEtas.length, 3);
      for (let p = 0; p < pairCount; p += 1) {
        const diff = nxtEtas[p].minutesAway - curEtas[p].minutesAway;
        if (diff > 0 && diff <= maxAllowedDiff) {
          hopMinutes = diff;
          break;
        }
      }
    }

    if (hopMinutes !== null) {
      totalMinutes += hopMinutes;
      liveSegments += 1;
    } else {
      totalMinutes += estimateSegmentMinutesByDistance(cur, nxt);
      fallbackSegments += 1;
    }
  }

  const rideMinutes = Math.max(1, Math.round(totalMinutes));
  const stopsCount = Math.max(1, ordered.length - 1);
  const baseMs = now.getTime() + (boardEta?.minutesAway ?? 0) * 60_000;
  const arrivalDate = new Date(baseMs + rideMinutes * 60_000);

  return {
    stopsCount,
    rideMinutes,
    arrivalHm: formatHm(arrivalDate),
    isEstimated: fallbackSegments > 0,
    liveSegments,
    fallbackSegments,
  };
}

/**
 * 相容舊介面：優先參考兩站實時 ETA 差值，否則回傳距離／單段估算（唔再寫死站數 × 2 分鐘）。
 */
export function estimateBusLegArrival(params: {
  boardSeq: number;
  alightSeq: number;
  boardEta?: { hm: string; minutesAway: number } | null;
  alightEta?: { hm: string; minutesAway: number } | null;
  stops?: RouteStopWithOptionalCoords[];
  routeEtaBySeq?: Map<number, Array<{ hm: string; minutesAway: number; etaIso?: string }>>;
  now?: Date;
}): BusLegArrivalEstimate | null {
  const { boardSeq, alightSeq, boardEta, alightEta, stops, routeEtaBySeq, now = new Date() } = params;
  if (!Number.isFinite(boardSeq) || !Number.isFinite(alightSeq) || alightSeq <= boardSeq) {
    return null;
  }

  if (stops && stops.length > 0) {
    return estimateBusLegSegmentBySegment({
      stops,
      boardSeq,
      alightSeq,
      routeEtaBySeq,
      boardEta,
      now,
    });
  }

  const stopsCount = Math.max(1, Math.round(alightSeq - boardSeq));
  if (
    boardEta &&
    alightEta &&
    Number.isFinite(boardEta.minutesAway) &&
    Number.isFinite(alightEta.minutesAway)
  ) {
    const diff = Math.round(alightEta.minutesAway - boardEta.minutesAway);
    if (diff >= 1 && diff <= 120) {
      return {
        stopsCount,
        rideMinutes: diff,
        arrivalHm: alightEta.hm,
        isEstimated: false,
        liveSegments: stopsCount,
        fallbackSegments: 0,
      };
    }
  }

  const rideMinutes = Math.max(1, Math.round(stopsCount * 1.5));
  const baseMs = now.getTime() + (boardEta?.minutesAway ?? 0) * 60_000;
  const arrivalDate = new Date(baseMs + rideMinutes * 60_000);
  return {
    stopsCount,
    rideMinutes,
    arrivalHm: formatHm(arrivalDate),
    isEstimated: true,
    liveSegments: 0,
    fallbackSegments: stopsCount,
  };
}

/**
 * 輕量搜尋附近 400m 內嘅嶼巴站點（僅在 Lantau/Tung Chung 或用戶搜尋時抽樣，唔拖冧 KMB/CTB）。
 */
export async function fetchNearbyNlbStopsSample(
  lat: number,
  lng: number,
  radiusMeters = 400
): Promise<NlbNearbyStopMatch[]> {
  // NLB 主要覆蓋大嶼山、東涌、梅窩、大澳、昂坪、深圳灣、落馬洲等區域；粗略 bounding box 避免無謂打 60+ 個請求
  const inLantauOrBorder =
    (lat >= 22.18 && lat <= 22.34 && lng >= 113.82 && lng <= 114.07) ||
    (lat >= 22.46 && lat <= 22.52 && lng >= 113.94 && lng <= 114.08);
  if (!inLantauOrBorder) return [];

  const listRes = await fetchNlbRoutes();
  if (!listRes.ok || listRes.routes.length === 0) return [];

  const sampleRoutes = listRes.routes.filter((r) => !r.specialRoute).slice(0, 12);
  const matches: NlbNearbyStopMatch[] = [];
  await Promise.all(
    sampleRoutes.map(async (route) => {
      const stopRes = await fetchNlbRouteStops(route.routeId);
      if (!stopRes.ok) return;
      let best: { stop: NlbStopOption; dist: number } | null = null;
      for (const st of stopRes.stops) {
        if (typeof st.lat !== 'number' || typeof st.lng !== 'number') continue;
        const d = haversineMetersLocal(lat, lng, st.lat, st.lng);
        if (d <= radiusMeters && (!best || d < best.dist)) {
          best = { stop: st, dist: d };
        }
      }
      if (best) {
        matches.push({ route, stop: best.stop, distanceMeters: best.dist });
      }
    })
  );
  return matches.sort((a, b) => a.distanceMeters - b.distanceMeters);
}
