// 行程看板（v13 設定版／v14 自訂版／v15 進行中版）共用邏輯。
// 分段、車費、常用路線儲存同場景選擇集中喺度，版面只負責顯示。

export type TripSegmentKind = 'walk' | 'transit' | 'point';

export interface TripPlace {
  title: string;
  actualLocation?: string;
  district?: string;
  lat?: number;
  lng?: number;
  verified?: boolean;
}

export interface TripStopRef {
  id: string;
  name: string;
  lat?: number;
  lng?: number;
  seq?: number;
  walkMinutes?: number;
}

export interface TripSegment {
  id: string;
  kind: TripSegmentKind;
  /** 細分交通工具（用於圖示徽章與模式切換；不影響舊資料相容） */
  transitMode?: 'bus' | 'mtr' | 'lrt' | 'tram' | 'ferry' | 'walk';
  /** 統一路線識別碼（如 kmb-101 / mtr-TWL / lrt-610） */
  routeId?: string;
  /** 鎖定基準車程（分鐘）：行程開始／切換路線時寫入，嚴禁被定位更新覆蓋 */
  originalDurationMin?: number;
  /** 時間是否屬估算值（true = Haversine/預設估算，false = Google Routes 實測） */
  isEstimatedDuration?: boolean;
  /** 統一上落站結構（切換模式／路線時必須徹底清空，嚴禁跨模式殘留） */
  boardStop?: TripStopRef;
  alightStop?: TripStopRef;
  viaStop?: TripStopRef;
  /** 顯示名，例如「101 巴士過海」「的士」；空就用類型名。 */
  label: string;
  from: TripPlace;
  to: TripPlace;
  minutes: number;
  /** 已知車費（車費表／用戶填）；undefined 表示未知，唔好扮有。 */
  fare?: number;
  /** 巴士／港鐵等實時查詢用（有先接實時，冇就老實顯示未接）。 */
  busOperator?: 'kmb' | 'ctb';
  busRoute?: string;
  busBound?: 'outbound' | 'inbound';
  busStopId?: string;
  mtrLine?: string;
  mtrStation?: string;
}

export interface SavedTripRoute {
  id: string;
  name: string;
  origin: TripPlace;
  destination: TripPlace;
  segments: TripSegment[];
  updatedAt: number;
}

export const TRIP_SAVED_ROUTES_KEY = 'hk_transit_saved_routes_v1';
export const TRIP_LAST_ROUTE_KEY = 'hk_transit_last_route_v1';

export const TRIP_SEGMENT_KIND_META: Record<
  TripSegmentKind,
  { label: string; badge: string; accent: string }
> = {
  walk: { label: '步行', badge: '步', accent: '#0f766e' },
  transit: { label: '公共交通', badge: '巴', accent: '#1d4ed8' },
  point: { label: '點對點', badge: '車', accent: '#ea580c' },
};

let segmentSeq = 0;
export function createTripSegment(
  kind: TripSegmentKind,
  from: TripPlace,
  to: TripPlace,
  patch: Partial<TripSegment> = {}
): TripSegment {
  segmentSeq += 1;
  return {
    id: `seg-${Date.now().toString(36)}-${segmentSeq}`,
    kind,
    label: '',
    from,
    to,
    minutes: kind === 'walk' ? 5 : kind === 'transit' ? 25 : 10,
    ...patch,
  };
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function placeDistanceKm(a: TripPlace, b: TripPlace): number | null {
  if (
    typeof a.lat !== 'number' ||
    typeof a.lng !== 'number' ||
    typeof b.lat !== 'number' ||
    typeof b.lng !== 'number'
  ) {
    return null;
  }
  return haversineKm(a.lat, a.lng, b.lat, b.lng);
}

/**
 * 的士車費估算（市區的士收費架構概算，標明「約」）。
 * 首 2 公里 $29，其後每 200 米 $2.1，長途遞減未計；只作估算。
 */
export function estimateTaxiFare(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 29;
  const roadKm = distanceKm * 1.25; // 直線距離換路面距離概算
  if (roadKm <= 2) return 29;
  return Math.round(29 + ((roadKm - 2) / 0.2) * 2.1);
}

export interface SegmentFare {
  /** null = 唔顯示（步行）或未知。 */
  amount: number | null;
  estimated: boolean;
  known: boolean;
}

export function segmentFare(segment: TripSegment): SegmentFare {
  if (segment.kind === 'walk') {
    return { amount: null, estimated: false, known: true };
  }
  if (typeof segment.fare === 'number' && segment.fare > 0) {
    return { amount: segment.fare, estimated: false, known: true };
  }
  if (segment.kind === 'point') {
    const dist = placeDistanceKm(segment.from, segment.to);
    if (dist !== null) {
      return { amount: estimateTaxiFare(dist), estimated: true, known: true };
    }
    return { amount: null, estimated: true, known: false };
  }
  // 公共交通車費未接車費表：未知就唔顯示，唔好填示意價。
  return { amount: null, estimated: false, known: false };
}

export interface TripTotals {
  minutes: number;
  /** 已知／估算車費總和；有段未知時 hasUnknownFare = true，總數只計已知部分。 */
  fare: number;
  hasEstimatedFare: boolean;
  hasUnknownFare: boolean;
}

export function tripTotals(segments: TripSegment[]): TripTotals {
  let minutes = 0;
  let fare = 0;
  let hasEstimatedFare = false;
  let hasUnknownFare = false;
  for (const segment of segments) {
    minutes += Math.max(0, Math.round(segment.minutes) || 0);
    const f = segmentFare(segment);
    if (f.amount !== null) {
      fare += f.amount;
      if (f.estimated) hasEstimatedFare = true;
    } else if (!f.known) {
      hasUnknownFare = true;
    }
  }
  return {
    minutes,
    fare: Math.round(fare * 10) / 10,
    hasEstimatedFare,
    hasUnknownFare,
  };
}

export function formatFare(amount: number): string {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(1)}`;
}

/** 底部 2D 場景跟邊段：進行中段優先，否則第一段。 */
export type TripSceneKind = 'walk' | 'bus' | 'rail' | 'taxi';

export function sceneKindForSegment(
  segment: TripSegment | undefined
): TripSceneKind {
  if (!segment) return 'walk';
  if (segment.kind === 'walk') return 'walk';
  if (segment.kind === 'point') return 'taxi';
  if (segment.mtrLine || segment.mtrStation) return 'rail';
  return 'bus';
}

/** 公共交通開＝公共交通模式；關＝點對點模式（唔用剔格，反白顯示）。 */
export type TripBoardMode = 'transit' | 'point' | 'custom';

export function defaultSegmentsForMode(
  mode: Exclude<TripBoardMode, 'custom'>,
  origin: TripPlace,
  destination: TripPlace
): TripSegment[] {
  if (mode === 'point') {
    const dist = placeDistanceKm(origin, destination);
    return [
      createTripSegment('point', origin, destination, {
        label: '的士',
        minutes: dist !== null ? Math.max(5, Math.round(dist * 3)) : 15,
      }),
    ];
  }
  return [
    createTripSegment(
      'walk',
      origin,
      { title: '鄰近車站' },
      { minutes: 5 }
    ),
    createTripSegment(
      'transit',
      { title: '鄰近車站' },
      { title: '目的地鄰近站' },
      { minutes: 25 }
    ),
    createTripSegment(
      'walk',
      { title: '目的地鄰近站' },
      destination,
      { minutes: 4 }
    ),
  ];
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 儲存失敗唔阻使用
  }
}

export function readSavedTripRoutes(): SavedTripRoute[] {
  const list = readJson<SavedTripRoute[]>(TRIP_SAVED_ROUTES_KEY, []);
  return Array.isArray(list)
    ? list.filter((r) => r && Array.isArray(r.segments) && r.segments.length > 0)
    : [];
}

export function saveTripRoute(route: SavedTripRoute): SavedTripRoute[] {
  const existing = readSavedTripRoutes();
  const idx = existing.findIndex((r) => r.id === route.id);
  const next =
    idx >= 0
      ? existing.map((r, i) => (i === idx ? route : r))
      : [route, ...existing].slice(0, 12);
  writeJson(TRIP_SAVED_ROUTES_KEY, next);
  return next;
}

export function readLastTripRoute(): SavedTripRoute | null {
  const route = readJson<SavedTripRoute | null>(TRIP_LAST_ROUTE_KEY, null);
  return route && Array.isArray(route.segments) && route.segments.length > 0
    ? route
    : null;
}

export function saveLastTripRoute(route: SavedTripRoute): void {
  writeJson(TRIP_LAST_ROUTE_KEY, route);
}

/**
 * 切換交通模式時徹底重置上一模式／路線嘅所有站點與路線欄位，
 * 避免跨模式殘留（例如由巴士切去輕鐵時殘留舊落車站）。
 */
export function resetSegmentForModeSwitch(
  seg: TripSegment,
  mode: 'bus' | 'mtr' | 'lrt' | 'tram' | 'ferry' | 'walk',
  origin: TripPlace,
  destination: TripPlace
): TripSegment {
  const baseCleared: TripSegment = {
    ...seg,
    routeId: undefined,
    originalDurationMin: undefined,
    isEstimatedDuration: undefined,
    boardStop: undefined,
    alightStop: undefined,
    viaStop: undefined,
    busOperator: undefined,
    busRoute: undefined,
    busBound: undefined,
    busStopId: undefined,
    mtrLine: undefined,
    mtrStation: undefined,
  };
  if (mode === 'walk') {
    return {
      ...baseCleared,
      kind: 'walk',
      transitMode: 'walk',
      label: '步行',
      from: origin,
      to: destination,
    };
  }
  const cleanFrom: TripPlace = {
    title: origin.title || '起點',
    actualLocation: origin.actualLocation || origin.title,
    lat: origin.lat,
    lng: origin.lng,
    verified: origin.verified,
  };
  const needsTransferHint = mode === 'lrt' || mode === 'tram' || mode === 'ferry';
  const cleanTo: TripPlace = needsTransferHint
    ? {
        title:
          mode === 'lrt'
            ? '需轉乘港鐵／暫無直達'
            : mode === 'tram'
              ? '電車站（參考班次）'
              : '暫未接入即時數據',
        verified: false,
      }
    : {
        title: destination.title || '目的地',
        actualLocation: destination.actualLocation || destination.title,
        lat: destination.lat,
        lng: destination.lng,
        verified: destination.verified,
      };
  return {
    ...baseCleared,
    kind: 'transit',
    transitMode: mode,
    label:
      mode === 'ferry'
        ? '渡輪（參考班次）'
        : mode === 'tram'
          ? '電車（參考班次）'
          : mode === 'lrt'
            ? '輕鐵（需轉乘港鐵／暫無直達）'
            : mode === 'mtr'
              ? '港鐵'
              : '暫未指定路線',
    from: cleanFrom,
    to: cleanTo,
  };
}

/**
 * 清理重複多出嚟嘅空白／未指定「公共交通」分段：
 * 確保標準三段式行程（步行 → 交通 → 步行）唔會無故多出一格空嘅公共交通。
 */
export function isTripSegmentUnassigned(s: TripSegment): boolean {
  if (s.kind !== 'transit') return false;
  return (
    !s.busRoute &&
    !s.mtrLine &&
    !s.routeId &&
    (!s.label ||
      s.label === '暫未指定路線' ||
      s.label === '暫無直達路線' ||
      s.label === '待配對路線' ||
      s.label === '公共交通' ||
      s.label === '港鐵')
  );
}

export function sanitizeTripSegments(segments: TripSegment[]): TripSegment[] {
  if (segments.length <= 1) return segments;
  const hasRealTransit = segments.some((s) => s.kind === 'transit' && !isTripSegmentUnassigned(s));
  if (!hasRealTransit) return segments;
  return segments.filter((s) => !isTripSegmentUnassigned(s));
}

/**
 * 冪等（idempotent）剩餘車程計算：永遠只讀 originalDurationMin（基準車程），
 * 絕不對已改寫嘅 current minutes 做二次扣減。
 */
export function computeRemainingMinutesByStopIndex(
  originalDurationMin: number,
  totalStopsCount: number,
  currentStopIdx: number
): { remainingStops: number; remainingMinutes: number } {
  const safeOrig = Math.max(1, Math.round(originalDurationMin) || 1);
  const maxIdx = Math.max(0, totalStopsCount - 1);
  if (maxIdx === 0) {
    return { remainingStops: 0, remainingMinutes: safeOrig };
  }
  const clampedIdx = Math.max(0, Math.min(maxIdx, currentStopIdx));
  const remainingStops = maxIdx - clampedIdx;
  if (remainingStops <= 0) {
    return { remainingStops: 0, remainingMinutes: 1 };
  }
  const ratio = remainingStops / maxIdx;
  return {
    remainingStops,
    remainingMinutes: Math.max(1, Math.round(safeOrig * ratio)),
  };
}

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * 以原始起終點距離比例冪等計算剩餘車程（同樣位置連續呼叫 10 次結果完全一致）。
 */
export function computeRemainingMinutesByDistanceRatio(
  originalDurationMin: number,
  currentCoord: { lat: number; lng: number },
  boardCoord: { lat: number; lng: number } | null,
  alightCoord: { lat: number; lng: number }
): number {
  const safeOrig = Math.max(1, Math.round(originalDurationMin) || 1);
  const remainingMeters = haversineDistanceMeters(
    currentCoord.lat,
    currentCoord.lng,
    alightCoord.lat,
    alightCoord.lng
  );
  if (boardCoord) {
    const totalMeters = haversineDistanceMeters(
      boardCoord.lat,
      boardCoord.lng,
      alightCoord.lat,
      alightCoord.lng
    );
    if (totalMeters > 50) {
      const ratio = Math.min(1, Math.max(0.05, remainingMeters / totalMeters));
      return Math.max(1, Math.round(safeOrig * ratio));
    }
  }
  return Math.max(1, Math.min(90, Math.round(remainingMeters / 400)));
}

/**
 * 自動儲存最近／常用路線（去重並保留最近 4 條，按最近使用排序）。
 */
export function recordRecentTripRoute(route: SavedTripRoute, maxCount = 4): SavedTripRoute[] {
  const existing = readSavedTripRoutes();
  const sig = `${(route.origin.actualLocation || route.origin.title).trim()}=>${(route.destination.actualLocation || route.destination.title).trim()}`;
  const filtered = existing.filter((r) => {
    const rSig = `${(r.origin.actualLocation || r.origin.title).trim()}=>${(r.destination.actualLocation || r.destination.title).trim()}`;
    return rSig !== sig && r.id !== route.id;
  });
  const next = [{ ...route, updatedAt: Date.now() }, ...filtered].slice(0, maxCount);
  writeJson(TRIP_SAVED_ROUTES_KEY, next);
  return next;
}
