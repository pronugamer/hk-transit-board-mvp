import React, { useEffect, useMemo, useState } from 'react';
import {
  HK_MTR_LINES,
  fetchBusRouteDirections,
  fetchBusRouteStops,
  fetchBusStopEta,
  fetchKmbRouteStopsWithCoords,
  fetchLrtNextTrains,
  fetchMtrNextTrains,
  fetchNearbyBusBoardRoutes,
  type LrtStationScheduleResult,
  type NearbyBusBoardRow,
} from '../utils/hkTransitApi';
import {
  GMB_REGION_LABEL_TC,
  estimateBusLegArrival,
  fetchGmbRouteDirections,
  fetchGmbRouteStopEta,
  fetchGmbRouteStops,
  fetchKmbRouteEtaAllStops,
  fetchNearbyNlbStopsSample,
  fetchNlbRouteStops,
  fetchNlbStopEta,
  filterBusBoardRows,
  findNlbRoutesByNo,
  isLikelyBusRouteQuery,
  type GmbRouteDirection,
  type GmbStopOption,
  type NlbRouteEntry,
  type NlbStopOption,
  type NormalizedEtaSlot,
} from '../utils/hkGmbNlbApi';
import { HK_LRT_STATIONS, HK_TRAM_STOPS } from '../utils/hkLrtTramData';
import {
  MTR_STATION_COORDS,
  searchLocalHkLocationCandidates,
  type HkLocationCandidate,
} from '../utils/hkLocations';
import {
  computeRemainingMinutesByDistanceRatio,
  computeRemainingMinutesByStopIndex,
  haversineDistanceMeters,
  type TripPlace,
  type TripSegment,
  type TripStopRef,
} from '../utils/tripBoard';
import { estimateWalkMinutesHaversine } from '../utils/walkEta';
import {
  buildLrtTrackingStations,
  buildMtrTrackingStations,
  readLiveTrackingEnabled,
  saveLiveTrackingEnabled,
  type TrackedTrainTarget,
} from '../utils/liveTrainTracking';

export type TransitModeKey = 'bus' | 'mtr' | 'lrt' | 'tram' | 'ferry' | 'walk';

export interface TransitModeOption {
  key: TransitModeKey;
  label: string;
  badge: string;
  color: string;
  isLiveSupported: boolean;
}

export const TRANSIT_MODE_OPTIONS: TransitModeOption[] = [
  { key: 'bus', label: '巴士', badge: '巴', color: '#1d4ed8', isLiveSupported: true },
  { key: 'mtr', label: '港鐵', badge: '鐵', color: '#b91c1c', isLiveSupported: true },
  { key: 'lrt', label: '輕鐵', badge: '輕', color: '#7c3aed', isLiveSupported: true },
  { key: 'tram', label: '電車', badge: '電', color: '#047857', isLiveSupported: false },
  { key: 'ferry', label: '渡輪', badge: '船', color: '#0369a1', isLiveSupported: false },
  { key: 'walk', label: '步行', badge: '步', color: '#0f766e', isLiveSupported: false },
];

export const TRANSIT_MODE_META: Record<TransitModeKey, TransitModeOption> = {
  bus: TRANSIT_MODE_OPTIONS[0],
  mtr: TRANSIT_MODE_OPTIONS[1],
  lrt: TRANSIT_MODE_OPTIONS[2],
  tram: TRANSIT_MODE_OPTIONS[3],
  ferry: TRANSIT_MODE_OPTIONS[4],
  walk: TRANSIT_MODE_OPTIONS[5],
};

export function resolveSegmentTransitMode(segment: TripSegment): TransitModeKey {
  if (segment.transitMode) return segment.transitMode;
  if (segment.kind === 'walk') return 'walk';
  if (segment.mtrLine || segment.mtrStation) return 'mtr';
  return 'bus';
}

/**
 * 計算搜尋附近車站／候選路線嘅正確錨點座標：
 * 跳過前置嘅「步行至…」分段：
 * - 若係第一程公共交通，一律使用出發點（origin）座標
 * - 若係轉乘（前面已有另一程公共交通），則使用上一程公共交通嘅落車站（to）座標
 */
export function resolveTransitSearchAnchor(
  segments: TripSegment[] | undefined,
  segmentId: string | undefined,
  origin: TripPlace
): TripPlace {
  if (!segments || !segmentId) return origin;
  const idx = segments.findIndex((s) => s.id === segmentId);
  if (idx <= 0) return origin;
  for (let i = idx - 1; i >= 0; i -= 1) {
    const prev = segments[i];
    if (prev.kind === 'walk') continue;
    if (
      prev.kind === 'transit' &&
      (typeof prev.to.lat === 'number' || Boolean(prev.to.actualLocation || prev.to.title))
    ) {
      return prev.to;
    }
    break;
  }
  return origin;
}

export function estimateWalkMinutesFromPlaces(from: TripPlace, to: TripPlace): number {
  return estimateWalkMinutesHaversine(from, to).minutes;
}

export interface EnRouteStopItem {
  id: string;
  name: string;
  seq?: number;
  lat?: number;
  lng?: number;
}

export interface GpsEstimateResult {
  remainingMinutes: number;
  nearestStopIndex?: number;
}

/**
 * 根據用戶主動點擊取得嘅單次 GPS 座標估算目前分段剩餘時間（分鐘）與最近站點索引。
 * 嚴格使用 segment.originalDurationMin 作為不可變基準值（Idempotent）：
 * 喺同一座標連續呼叫 10 次，回傳結果永遠完全一致，絕唔會重複扣減。
 */
export async function estimateRemainingMinutesFromGps(params: {
  lat: number;
  lng: number;
  segment: TripSegment;
  destination: TripPlace;
  enRouteStops?: EnRouteStopItem[];
}): Promise<GpsEstimateResult | null> {
  const { lat, lng, segment, destination, enRouteStops } = params;
  const baselineMinutes = Math.max(1, segment.originalDurationMin ?? segment.minutes ?? 1);

  if (segment.kind === 'transit' && enRouteStops && enRouteStops.length >= 2) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < enRouteStops.length; i += 1) {
      const s = enRouteStops[i];
      if (typeof s.lat !== 'number' || typeof s.lng !== 'number') continue;
      const d = haversineDistanceMeters(lat, lng, s.lat, s.lng);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      const { remainingMinutes } = computeRemainingMinutesByStopIndex(
        baselineMinutes,
        enRouteStops.length,
        bestIdx
      );
      return { remainingMinutes, nearestStopIndex: bestIdx };
    }
  }

  if (segment.kind === 'transit' && segment.busOperator === 'kmb' && segment.busRoute) {
    try {
      const stops = await fetchKmbRouteStopsWithCoords(
        segment.busRoute,
        segment.busBound || 'outbound',
        '1'
      );
      if (stops.length > 0) {
        let nearest: { seq: number; dist: number } | null = null;
        for (const s of stops) {
          if (typeof s.lat !== 'number' || typeof s.lng !== 'number') continue;
          const d = haversineDistanceMeters(lat, lng, s.lat, s.lng);
          if (!nearest || d < nearest.dist) {
            nearest = { seq: s.seq, dist: d };
          }
        }
        const boardSeq =
          segment.boardStop?.seq ??
          (segment.busStopId
            ? stops.find((s) => s.stopId === segment.busStopId)?.seq
            : undefined) ??
          stops[0]?.seq ??
          1;
        let alightSeq =
          segment.alightStop?.seq ??
          (segment.alightStop?.id
            ? stops.find((s) => s.stopId === segment.alightStop?.id)?.seq
            : undefined);
        if (!alightSeq && typeof destination.lat === 'number' && typeof destination.lng === 'number') {
          let bestDest: { seq: number; dist: number } | null = null;
          for (const s of stops) {
            if (typeof s.lat !== 'number' || typeof s.lng !== 'number') continue;
            const d = haversineDistanceMeters(destination.lat, destination.lng, s.lat, s.lng);
            if (!bestDest || d < bestDest.dist) {
              bestDest = { seq: s.seq, dist: d };
            }
          }
          alightSeq = bestDest?.seq;
        }
        if (nearest && alightSeq && alightSeq > boardSeq) {
          const totalStopsCount = alightSeq - boardSeq + 1;
          const clampedIdx = Math.max(0, Math.min(totalStopsCount - 1, nearest.seq - boardSeq));
          const { remainingMinutes } = computeRemainingMinutesByStopIndex(
            baselineMinutes,
            totalStopsCount,
            clampedIdx
          );
          return { remainingMinutes, nearestStopIndex: clampedIdx };
        }
      }
    } catch {
      // Fallback to Haversine ratio below
    }
  }

  const toLat = segment.alightStop?.lat ?? segment.to.lat ?? destination.lat;
  const toLng = segment.alightStop?.lng ?? segment.to.lng ?? destination.lng;
  if (typeof toLat !== 'number' || typeof toLng !== 'number') return null;

  if (segment.kind === 'walk') {
    return {
      remainingMinutes: estimateWalkMinutesHaversine({ lat, lng }, { lat: toLat, lng: toLng }).minutes,
    };
  }

  const fromLat = segment.boardStop?.lat ?? segment.from.lat;
  const fromLng = segment.boardStop?.lng ?? segment.from.lng;
  const boardCoord =
    typeof fromLat === 'number' && typeof fromLng === 'number'
      ? { lat: fromLat, lng: fromLng }
      : null;

  return {
    remainingMinutes: computeRemainingMinutesByDistanceRatio(
      baselineMinutes,
      { lat, lng },
      boardCoord,
      { lat: toLat, lng: toLng }
    ),
  };
}

/**
 * 切換交通工具／上車站後，同步更新前後相鄰嘅步行分段起終點與預計時間。
 */
export function syncAdjacentWalkSegments(
  segments: TripSegment[],
  segmentId: string,
  newBoardPlace: TripPlace,
  origin: TripPlace,
  newAlightPlace?: TripPlace
): TripSegment[] {
  const idx = segments.findIndex((s) => s.id === segmentId);
  if (idx < 0) return segments;
  const next = [...segments];
  if (idx > 0 && next[idx - 1].kind === 'walk') {
    const prevWalk = next[idx - 1];
    const anchorFrom = idx === 1 ? origin : prevWalk.from;
    next[idx - 1] = {
      ...prevWalk,
      from: anchorFrom,
      to: newBoardPlace,
      minutes: estimateWalkMinutesFromPlaces(anchorFrom, newBoardPlace),
      isEstimatedDuration: true,
      label: `步行至${newBoardPlace.title}`,
    };
  }
  if (newAlightPlace && idx < next.length - 1 && next[idx + 1].kind === 'walk') {
    const nextWalk = next[idx + 1];
    next[idx + 1] = {
      ...nextWalk,
      from: newAlightPlace,
      minutes: estimateWalkMinutesFromPlaces(newAlightPlace, nextWalk.to),
      isEstimatedDuration: true,
      label: `步行至${nextWalk.to.title}`,
    };
  }
  return next;
}

const INK = '#141b34';
const CREAM = '#fdf3d8';
const ORANGE = '#f97316';

function formatDisplayStopName(raw: string): string {
  return (raw || '')
    .replace(/,\s*/g, ', ')
    .replace(/，\s*/g, '， ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export const RECENT_SEARCHES_STORAGE_KEY = 'hk_transit_recent_searches_v1';
export const MAX_RECENT_SEARCHES = 8;

export function readRecentArrivalSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export function recordRecentArrivalSearch(rawQuery: string): string[] {
  const clean = (rawQuery || '').trim();
  if (!clean) return readRecentArrivalSearches();
  const prev = readRecentArrivalSearches();
  const lower = clean.toLowerCase();
  const next = [clean, ...prev.filter((item) => item.toLowerCase() !== lower)].slice(
    0,
    MAX_RECENT_SEARCHES
  );
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage write error
    }
  }
  return next;
}

export function clearRecentArrivalSearches(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
  } catch {
    // ignore storage write error
  }
}

/**
 * 清理站點方向／備註文字，避免出現未閉合括號 `[` / `(` 或截斷亂碼（例如 `(往[九巴遊香…`）。
 */
export function sanitizeChipDirectionText(raw?: string): string {
  let s = (raw || '').trim();
  if (!s || s === '未知方向') return '';
  // Remove complete [...] blocks and any trailing unclosed [ ...
  s = s.replace(/\[[^\]]*\]/g, '').replace(/\[.*$/, '');
  // Remove trailing ellipsis fragments
  s = s.replace(/[…]+$/g, '');
  // Remove leading 往
  s = s.replace(/^往\s*/, '');
  // Remove unmatched opening/closing parentheses
  const openHalf = (s.match(/\(/g) || []).length;
  const closeHalf = (s.match(/\)/g) || []).length;
  if (openHalf > closeHalf) {
    s = s.replace(/\([^)]*$/, '');
  } else if (closeHalf > openHalf) {
    s = s.replace(/\)+$/, '');
  }
  const openFull = (s.match(/（/g) || []).length;
  const closeFull = (s.match(/）/g) || []).length;
  if (openFull > closeFull) {
    s = s.replace(/（[^）]*$/, '');
  } else if (closeFull > openFull) {
    s = s.replace(/）+$/, '');
  }
  s = s.replace(/\s{2,}/g, ' ').trim();
  if (!s || s === '往') return '';
  return s;
}

export function formatBusStopChipLabel(
  stopNameTc: string,
  isDuplicate: boolean,
  dirs: string[],
  dupIndex: number
): string {
  const cleanName = formatDisplayStopName(stopNameTc);
  if (!isDuplicate) return cleanName;
  const cleanDir = dirs.map((d) => sanitizeChipDirectionText(d)).find(Boolean) || '';
  const suffix = cleanDir ? `往${cleanDir}` : String.fromCharCode(65 + dupIndex);
  return `${cleanName} (${suffix})`;
}

function formatDestDirection(raw?: string): string {
  const cleaned = (raw || '').trim().replace(/^往\s*/, '');
  return cleaned ? `往${cleaned}` : '—';
}

export function normalizePlatformLabel(raw?: string | number): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  const text = String(raw).trim();
  if (!text) return undefined;
  const m = text.match(/(\d+)/);
  if (m) {
    const num = Number(m[1]);
    if (Number.isFinite(num) && num > 0) return `${num}號月台`;
  }
  return text.includes('月台') ? text : `${text}號月台`;
}

export function extractSortedPlatformOptions(items: Array<string | number | undefined>): string[] {
  const set = new Set<string>();
  for (const raw of items) {
    const label = normalizePlatformLabel(raw);
    if (label) set.add(label);
  }
  return Array.from(set).sort((a, b) => {
    const na = Number(a.match(/(\d+)/)?.[1] ?? 999);
    const nb = Number(b.match(/(\d+)/)?.[1] ?? 999);
    if (na !== nb) return na - nb;
    return a.localeCompare(b, 'zh-Hant');
  });
}

export function filterByPlatformLabel<T>(
  items: T[],
  selectedPlatform: string,
  getPlatform: (item: T) => string | number | undefined
): T[] {
  if (!selectedPlatform || selectedPlatform === 'ALL') return items;
  return items.filter((item) => normalizePlatformLabel(getPlatform(item)) === selectedPlatform);
}

export function formatHonestMinutesAway(
  slot: { minutesAway?: number; isImmediate?: boolean } | undefined
): string {
  if (!slot) return '暫無';
  if (slot.isImmediate) return '即將';
  if (typeof slot.minutesAway !== 'number' || !Number.isFinite(slot.minutesAway) || slot.minutesAway < 0) {
    return '—';
  }
  return slot.minutesAway === 0 ? '即將' : `${slot.minutesAway} 分`;
}

export const ETA_STALE_MS = 45_000;

function formatHmFromMs(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/**
 * 隧道斷網／過期防凍結倒數：
 * - 按 etaIso 對本地時鐘每秒重算，唔靠減數凍結。
 * - 超過 45 秒未成功更新數據時，改顯示「預計 HH:MM（最後更新 HH:MM）」。
 */
export function formatLiveCountdownLabel(
  slot: { hm: string; minutesAway?: number; isImmediate?: boolean; etaIso?: string } | undefined,
  nowMs: number,
  lastUpdatedAt: number | null
): string {
  if (!slot) return '暫無即時班次';
  if (lastUpdatedAt !== null && nowMs - lastUpdatedAt > ETA_STALE_MS) {
    return `預計 ${slot.hm}（最後更新 ${formatHmFromMs(lastUpdatedAt)}）`;
  }
  if (slot.etaIso) {
    const etaMs = Date.parse(slot.etaIso);
    if (Number.isFinite(etaMs)) {
      const diffMins = Math.max(0, Math.round((etaMs - nowMs) / 60000));
      return diffMins === 0 ? `即將到站（${slot.hm}）` : `${diffMins} 分鐘（${slot.hm}）`;
    }
  }
  if (slot.isImmediate || slot.minutesAway === 0) return `即將到站（${slot.hm}）`;
  if (typeof slot.minutesAway === 'number' && Number.isFinite(slot.minutesAway) && slot.minutesAway > 0) {
    return `${slot.minutesAway} 分鐘（${slot.hm}）`;
  }
  return `預計 ${slot.hm}`;
}

function formatLrtRowLabel(routeNo: string | undefined, platformId: number | undefined, destTc?: string): string {
  const prefix = routeNo && routeNo.trim() ? `[${routeNo.trim()}] ` : '';
  const plat = platformId && platformId > 0 ? `${platformId}號月台 ` : '';
  return `${prefix}${plat}${formatDestDirection(destTc)}`;
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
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

function findMatchingMtrStations(text: string): Array<{
  lineCode: string;
  lineName: string;
  lineColor: string;
  staCode: string;
  staName: string;
}> {
  const q = text.trim();
  const results: Array<{
    lineCode: string;
    lineName: string;
    lineColor: string;
    staCode: string;
    staName: string;
  }> = [];
  for (const line of HK_MTR_LINES) {
    for (const sta of line.stations) {
      if (!q || q.includes(sta.nameTc) || sta.nameTc.includes(q)) {
        results.push({
          lineCode: line.code,
          lineName: line.nameTc,
          lineColor: line.color,
          staCode: sta.code,
          staName: sta.nameTc,
        });
      }
    }
  }
  return results.slice(0, 12);
}

interface SegmentModePickerSheetProps {
  open: boolean;
  segment: TripSegment | null;
  segments?: TripSegment[];
  origin: TripPlace;
  destination: TripPlace;
  busRows: NearbyBusBoardRow[];
  busState: 'idle' | 'loading' | 'live' | 'unavailable';
  onSelectMode: (segmentId: string, mode: TransitModeKey) => void;
  onSelectBusRow: (segmentId: string, row: NearbyBusBoardRow) => void;
  onSelectMtrStation: (
    segmentId: string,
    lineCode: string,
    lineName: string,
    staCode: string,
    staName: string
  ) => void;
  onSelectLrtStation: (segmentId: string, stationId: string, stationName: string) => void;
  onSelectTramStop: (segmentId: string, stopName: string) => void;
  onClose: () => void;
}

export const SegmentModePickerSheet: React.FC<SegmentModePickerSheetProps> = ({
  open,
  segment,
  segments,
  origin,
  destination,
  busRows,
  busState,
  onSelectMode,
  onSelectBusRow,
  onSelectMtrStation,
  onSelectLrtStation,
  onSelectTramStop,
  onClose,
}) => {
  const [activeMode, setActiveMode] = useState<TransitModeKey>('bus');
  const [mtrSlots, setMtrSlots] = useState<Array<{ hm: string; minutesAway: number; destLabel?: string; platform?: string }>>([]);
  const [mtrStatus, setMtrStatus] = useState<'idle' | 'loading' | 'live' | 'unavailable'>('idle');
  const [selectedMtrIdx, setSelectedMtrIdx] = useState(0);
  const [lrtResult, setLrtResult] = useState<LrtStationScheduleResult | null>(null);
  const [lrtStatus, setLrtStatus] = useState<'idle' | 'loading' | 'live' | 'unavailable'>('idle');
  const [selectedLrtId, setSelectedLrtId] = useState('');
  const [anchorBusRows, setAnchorBusRows] = useState<NearbyBusBoardRow[]>([]);
  const [anchorBusState, setAnchorBusState] = useState<'idle' | 'loading' | 'live' | 'unavailable'>('idle');
  const [selectedStopId, setSelectedStopId] = useState<string>('ALL');

  useEffect(() => {
    if (open && segment) {
      setActiveMode(resolveSegmentTransitMode(segment));
      setSelectedMtrIdx(0);
      setSelectedLrtId('');
      setSelectedStopId('ALL');
    }
  }, [open, segment?.id]);

  // 關鍵修正：搜尋錨點跳過前置「步行至…」分段（第一程交通一律由 origin 開始搜尋）
  const anchorPlace = useMemo(
    () => resolveTransitSearchAnchor(segments, segment?.id, origin),
    [segments, segment?.id, origin]
  );

  const anchorText = useMemo(
    () =>
      [anchorPlace.actualLocation, anchorPlace.title]
        .filter(Boolean)
        .join(' '),
    [anchorPlace.actualLocation, anchorPlace.title]
  );

  useEffect(() => {
    if (!open || activeMode !== 'bus') return;
    if (typeof anchorPlace.lat !== 'number' || typeof anchorPlace.lng !== 'number') {
      setAnchorBusRows([]);
      setAnchorBusState('unavailable');
      return;
    }
    let cancelled = false;
    setAnchorBusState('loading');
    fetchNearbyBusBoardRoutes(anchorPlace.lat, anchorPlace.lng, new Date(), {
      destLat: destination.lat,
      destLng: destination.lng,
      radiusMeters: 800,
      maxStops: 10,
    })
      .then((res) => {
        if (cancelled) return;
        const rows = res.rows || [];
        setAnchorBusRows(rows);
        setAnchorBusState(rows.length > 0 ? 'live' : 'unavailable');
      })
      .catch(() => {
        if (cancelled) return;
        setAnchorBusRows([]);
        setAnchorBusState('unavailable');
      });
    return () => {
      cancelled = true;
    };
  }, [open, activeMode, anchorPlace.lat, anchorPlace.lng, destination.lat, destination.lng]);

  const effectiveBusRows = anchorBusState === 'idle' ? busRows : anchorBusRows;
  const effectiveBusState = anchorBusState === 'idle' ? busState : anchorBusState;

  const mtrMatches = useMemo(
    () => findMatchingMtrStations(anchorPlace.actualLocation || anchorPlace.title || ''),
    [anchorPlace.actualLocation, anchorPlace.title]
  );

  const lrtMatches = useMemo(() => {
    if (typeof anchorPlace.lat === 'number' && typeof anchorPlace.lng === 'number') {
      return [...HK_LRT_STATIONS]
        .map((s) => ({
          station: s,
          dist: haversineMeters(anchorPlace.lat!, anchorPlace.lng!, s.lat, s.lon),
        }))
        .filter((x) => x.dist <= 1500)
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 6)
        .map((x) => x.station);
    }
    return HK_LRT_STATIONS.filter((s) => anchorText.includes(s.nameTc)).slice(0, 6);
  }, [anchorPlace.lat, anchorPlace.lng, anchorText]);

  const tramMatches = useMemo(() => {
    if (typeof anchorPlace.lat === 'number' && typeof anchorPlace.lng === 'number') {
      return [...HK_TRAM_STOPS]
        .map((s) => ({
          stop: s,
          dist: haversineMeters(anchorPlace.lat!, anchorPlace.lng!, s.lat, s.lon),
        }))
        .filter((x) => x.dist <= 1000)
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 6)
        .map((x) => x.stop);
    }
    return HK_TRAM_STOPS.filter((s) => anchorText.includes(s.nameTc)).slice(0, 6);
  }, [anchorPlace.lat, anchorPlace.lng, anchorText]);

  useEffect(() => {
    if (!open || activeMode !== 'mtr') return;
    const match = mtrMatches[selectedMtrIdx];
    if (!match) {
      setMtrStatus('unavailable');
      setMtrSlots([]);
      return;
    }
    let cancelled = false;
    setMtrStatus('loading');
    fetchMtrNextTrains(match.lineCode, match.staCode, 'all')
      .then((res) => {
        if (cancelled) return;
        setMtrSlots(res.slots.slice(0, 4));
        setMtrStatus(res.ok && res.slots.length > 0 ? 'live' : 'unavailable');
      })
      .catch(() => {
        if (cancelled) return;
        setMtrSlots([]);
        setMtrStatus('unavailable');
      });
    return () => {
      cancelled = true;
    };
  }, [open, activeMode, mtrMatches, selectedMtrIdx]);

  useEffect(() => {
    if (!open || activeMode !== 'lrt') return;
    const targetId = selectedLrtId || lrtMatches[0]?.id || '';
    if (!targetId) {
      setLrtStatus('unavailable');
      setLrtResult(null);
      return;
    }
    let cancelled = false;
    setLrtStatus('loading');
    fetchLrtNextTrains(targetId)
      .then((res) => {
        if (cancelled) return;
        setLrtResult(res);
        setLrtStatus(res.ok && res.slots.length > 0 ? 'live' : 'unavailable');
      })
      .catch(() => {
        if (cancelled) return;
        setLrtResult(null);
        setLrtStatus('unavailable');
      });
    return () => {
      cancelled = true;
    };
  }, [open, activeMode, lrtMatches, selectedLrtId]);

  if (!open || !segment) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="選擇交通工具與路線"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        background: 'rgba(0,0,0,0.68)',
        padding: 12,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 560,
          maxHeight: '82vh',
          overflowY: 'auto',
          border: `3px solid ${INK}`,
          background: CREAM,
          color: INK,
          boxShadow: '6px 6px 0 #000',
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div>
            <div style={{ fontSize: 17, fontWeight: 900 }}>切換交通工具／路線</div>
            <div style={{ fontSize: 12, color: '#475569' }}>
              搜尋起點：{anchorPlace.title} → {destination.title}
            </div>
          </div>
          <button
            type="button"
            aria-label="關閉選單"
            onClick={onClose}
            style={{
              border: `2px solid ${INK}`,
              background: '#fff',
              color: INK,
              fontWeight: 900,
              padding: '4px 10px',
              cursor: 'pointer',
            }}
          >
            關閉
          </button>
        </div>

        {/* 6 種交通模式切換 */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 8,
          }}
        >
          {TRANSIT_MODE_OPTIONS.map((opt) => {
            const active = activeMode === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setActiveMode(opt.key);
                  onSelectMode(segment.id, opt.key);
                  if (opt.key === 'walk') onClose();
                }}
                style={{
                  border: `2px solid ${active ? ORANGE : INK}`,
                  background: active ? opt.color : '#fff',
                  color: active ? '#fff' : INK,
                  boxShadow: active ? `3px 3px 0 ${INK}` : '2px 2px 0 rgba(0,0,0,0.18)',
                  fontWeight: 800,
                  fontSize: 13,
                  padding: '8px 6px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 22,
                    height: 22,
                    border: `2px solid ${INK}`,
                    background: opt.color,
                    color: '#fff',
                    fontSize: 12,
                    fontWeight: 900,
                  }}
                >
                  {opt.badge}
                </span>
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        {/* 同站候選路線 / 誠實狀態 */}
        <div
          style={{
            border: `2px solid ${INK}`,
            background: '#fff',
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          {activeMode === 'bus' && (() => {
            // 從附近回傳嘅真實巴士站動態組成可切換上車站清單（按距離排序，同名分站自動附加方向／路線數區分，零硬編）
            const nearbyStopsMap = new Map<
              string,
              { stopId: string; stopNameTc: string; distanceMeters: number; dirs: Set<string>; routeCount: number }
            >();
            for (const r of effectiveBusRows) {
              const existing = nearbyStopsMap.get(r.stopId);
              if (!existing) {
                const dirs = new Set<string>();
                if (r.destTc && r.destTc !== '未知方向') dirs.add(r.destTc);
                nearbyStopsMap.set(r.stopId, {
                  stopId: r.stopId,
                  stopNameTc: r.stopNameTc,
                  distanceMeters: r.distanceMeters,
                  dirs,
                  routeCount: 1,
                });
              } else {
                existing.routeCount += 1;
                if (r.destTc && r.destTc !== '未知方向') existing.dirs.add(r.destTc);
              }
            }
            const nearbyStopOptions = Array.from(nearbyStopsMap.values())
              .sort((a, b) => a.distanceMeters - b.distanceMeters)
              .slice(0, 6);
            const nameCounts = new Map<string, number>();
            for (const st of nearbyStopOptions) {
              nameCounts.set(st.stopNameTc, (nameCounts.get(st.stopNameTc) || 0) + 1);
            }
            const nameSeen = new Map<string, number>();
            const labeledStopOptions = nearbyStopOptions.map((st) => {
              const dup = (nameCounts.get(st.stopNameTc) || 0) > 1;
              if (!dup) {
                return { ...st, displayLabel: `${st.stopNameTc}（${Math.round(st.distanceMeters)}m）` };
              }
              const idx = nameSeen.get(st.stopNameTc) || 0;
              nameSeen.set(st.stopNameTc, idx + 1);
              const subLetter = String.fromCharCode(65 + idx);
              const topDir = Array.from(st.dirs)[0];
              const dirTag = topDir ? `往${topDir}` : `分站 ${subLetter}`;
              return {
                ...st,
                displayLabel: `${st.stopNameTc}・${dirTag}（${st.routeCount}線・${Math.round(st.distanceMeters)}m）`,
              };
            });

            const scopedRows =
              selectedStopId === 'ALL'
                ? effectiveBusRows
                : effectiveBusRows.filter((r) => r.stopId === selectedStopId);
            const verifiedRows = scopedRows.filter((r) => r.isDirectMatch);
            // 附近其他路線只保留有有效實時 ETA 嘅班次（嚴格遵守「冇數據唔扮有」）
            const otherRows = scopedRows.filter((r) => !r.isDirectMatch && r.slots.length > 0);
            const renderBusRowBtn = (row: NearbyBusBoardRow, verified: boolean) => {
              const selected = segment.busRoute === row.route && segment.busStopId === row.stopId;
              return (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => {
                    onSelectBusRow(segment.id, row);
                    onClose();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    border: `2px solid ${selected ? ORANGE : verified ? '#1d4ed8' : INK}`,
                    background: selected ? '#ffedd5' : '#fff',
                    padding: '8px 10px',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 900, fontSize: 14, color: INK }}>
                      {row.route}{' '}
                      <span style={{ fontSize: 12, fontWeight: 700, color: verified ? '#15803d' : '#b45309' }}>
                        {verified
                          ? row.isIntermediateMatch
                            ? '・經目的地附近'
                            : '・直達目的地'
                          : `・往${row.destTc}`}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>
                      {row.stopNameTc}
                      {row.stopSeq ? ` · 第${row.stopSeq}站` : ''}
                      {row.destTc && row.destTc !== '未知方向' ? ` · ${formatDestDirection(row.destTc)}` : ''}
                      （約 {Math.round(row.distanceMeters)}m）
                      {verified && row.destStopNameTc ? ` → ${row.destStopNameTc}` : ''}
                    </div>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 12, color: selected ? ORANGE : '#1d4ed8', whiteSpace: 'nowrap' }}>
                    {row.slots.length > 0
                      ? formatHonestMinutesAway(row.slots[0])
                      : row.statusText || '暫無'}
                  </div>
                </button>
              );
            };
            return (
              <>
                <div style={{ fontWeight: 900, fontSize: 14 }}>候選巴士路線（800m 內）</div>
                {nearbyStopOptions.length > 1 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => setSelectedStopId('ALL')}
                      style={{
                        border: `2px solid ${selectedStopId === 'ALL' ? ORANGE : INK}`,
                        background: selectedStopId === 'ALL' ? '#ffedd5' : '#fff',
                        color: INK,
                        fontSize: 11,
                        fontWeight: 800,
                        padding: '3px 7px',
                        cursor: 'pointer',
                      }}
                    >
                      全部附近站（{nearbyStopOptions.length}）
                    </button>
                    {labeledStopOptions.map((st) => (
                      <button
                        key={st.stopId}
                        type="button"
                        onClick={() => setSelectedStopId(st.stopId)}
                        style={{
                          border: `2px solid ${selectedStopId === st.stopId ? ORANGE : INK}`,
                          background: selectedStopId === st.stopId ? '#ffedd5' : '#fff',
                          color: INK,
                          fontSize: 11,
                          fontWeight: 800,
                          padding: '3px 7px',
                          cursor: 'pointer',
                        }}
                      >
                        {st.displayLabel}
                      </button>
                    ))}
                  </div>
                )}
                {effectiveBusState === 'loading' && (
                  <div style={{ fontSize: 13, color: '#64748b', fontWeight: 700 }}>載入中…</div>
                )}
                {effectiveBusState === 'unavailable' && (
                  <div style={{ fontSize: 13, color: '#64748b', fontWeight: 700 }}>
                    附近暫無此交通工具站點或暫無即時數據
                  </div>
                )}
                {effectiveBusState === 'idle' && effectiveBusRows.length === 0 && (
                  <div style={{ fontSize: 13, color: '#64748b', fontWeight: 700 }}>
                    附近暫無此交通工具站點
                  </div>
                )}
                {effectiveBusState === 'live' && verifiedRows.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: '#15803d' }}>
                      可直達目的地附近（已核實 {verifiedRows.length} 條）
                    </div>
                    {verifiedRows.map((row) => renderBusRowBtn(row, true))}
                  </div>
                )}
                {effectiveBusState === 'live' && verifiedRows.length === 0 && (
                  <div style={{ fontSize: 12, color: '#b45309', fontWeight: 800 }}>
                    暫無已核實直達「{destination.title}」嘅附近巴士路線（請改用港鐵或自行確認轉乘）
                  </div>
                )}
                {effectiveBusState === 'live' && otherRows.length > 0 && (
                  <details style={{ marginTop: 4 }}>
                    <summary
                      style={{
                        cursor: 'pointer',
                        fontSize: 12,
                        fontWeight: 800,
                        color: '#475569',
                        padding: '4px 0',
                      }}
                    >
                      其他附近路線（{otherRows.length} 條）
                    </summary>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
                      {otherRows.map((row) => renderBusRowBtn(row, false))}
                    </div>
                  </details>
                )}
              </>
            );
          })()}

          {activeMode === 'mtr' && (
            <>
              <div style={{ fontWeight: 900, fontSize: 14 }}>港鐵車站與即時班次</div>
              {mtrMatches.length === 0 ? (
                <div style={{ fontSize: 13, color: '#64748b', fontWeight: 700 }}>
                  附近暫無此交通工具站點（此出發點未配對到港鐵站）
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {mtrMatches.map((m, i) => {
                      const active = i === selectedMtrIdx;
                      return (
                        <button
                          key={`${m.lineCode}-${m.staCode}`}
                          type="button"
                          onClick={() => setSelectedMtrIdx(i)}
                          style={{
                            border: `2px solid ${active ? ORANGE : INK}`,
                            background: active ? m.lineColor : '#fff',
                            color: active ? '#fff' : INK,
                            fontSize: 12,
                            fontWeight: 800,
                            padding: '4px 8px',
                            cursor: 'pointer',
                          }}
                        >
                          {m.lineName}・{m.staName}
                        </button>
                      );
                    })}
                  </div>
                  {mtrStatus === 'loading' && (
                    <div style={{ fontSize: 13, color: '#64748b', fontWeight: 700 }}>載入即時班次…</div>
                  )}
                  {mtrStatus === 'unavailable' && (
                    <div style={{ fontSize: 13, color: '#64748b', fontWeight: 700 }}>
                      暫無即時 ETA（請稍後重試）
                    </div>
                  )}
                  {mtrStatus === 'live' && mtrSlots.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {mtrSlots.map((s, idx) => (
                        <span
                          key={idx}
                          style={{
                            border: `2px solid ${INK}`,
                            background: '#fee2e2',
                            color: INK,
                            fontSize: 12,
                            fontWeight: 800,
                            padding: '4px 8px',
                          }}
                        >
                          {s.hm}（{s.minutesAway} 分）{s.destLabel ? ` → ${s.destLabel}` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                  {mtrMatches[selectedMtrIdx] && (
                    <button
                      type="button"
                      onClick={() => {
                        const m = mtrMatches[selectedMtrIdx];
                        onSelectMtrStation(segment.id, m.lineCode, m.lineName, m.staCode, m.staName);
                        onClose();
                      }}
                      style={{
                        border: `2px solid ${INK}`,
                        background: '#b91c1c',
                        color: '#fff',
                        fontWeight: 900,
                        padding: '8px 12px',
                        cursor: 'pointer',
                        marginTop: 4,
                      }}
                    >
                      套用 {mtrMatches[selectedMtrIdx].lineName}（{mtrMatches[selectedMtrIdx].staName}）
                    </button>
                  )}
                </>
              )}
            </>
          )}

          {activeMode === 'lrt' && (
            <>
              <div style={{ fontWeight: 900, fontSize: 14 }}>附近輕鐵站與即時班次</div>
              {lrtMatches.length === 0 ? (
                <div style={{ fontSize: 13, color: '#64748b', fontWeight: 700 }}>
                  附近暫無此交通工具站點（出發點 1.5km 內未有輕鐵站）
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {lrtMatches.map((st) => {
                      const active = (selectedLrtId || lrtMatches[0]?.id) === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setSelectedLrtId(st.id)}
                          style={{
                            border: `2px solid ${active ? ORANGE : INK}`,
                            background: active ? '#7c3aed' : '#fff',
                            color: active ? '#fff' : INK,
                            fontSize: 12,
                            fontWeight: 800,
                            padding: '4px 8px',
                            cursor: 'pointer',
                          }}
                        >
                          {st.nameTc}
                        </button>
                      );
                    })}
                  </div>
                  {lrtStatus === 'loading' && (
                    <div style={{ fontSize: 13, color: '#64748b', fontWeight: 700 }}>載入即時班次…</div>
                  )}
                  {lrtStatus === 'unavailable' && (
                    <div style={{ fontSize: 13, color: '#64748b', fontWeight: 700 }}>
                      暫無即時輕鐵班次
                    </div>
                  )}
                  {lrtStatus === 'live' && lrtResult && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {lrtResult.routeRows.length > 0
                        ? lrtResult.routeRows.slice(0, 4).map((row) => (
                            <div key={row.key} style={{ fontSize: 12, fontWeight: 800, color: INK }}>
                              {formatLrtRowLabel(row.routeNo, row.platformId, row.destTc)} ·{' '}
                              {row.slots[0] ? `${row.slots[0].hm}（${row.slots[0].minutesAway} 分）` : '暫無班次'}
                            </div>
                          ))
                        : lrtResult.slots.slice(0, 4).map((s, idx) => (
                            <div key={idx} style={{ fontSize: 12, fontWeight: 800, color: INK }}>
                              {s.platform ? `${s.platform} ` : ''}
                              {formatDestDirection(s.destLabel)} · {s.hm}（{s.minutesAway} 分）
                            </div>
                          ))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const st = lrtMatches.find((x) => x.id === (selectedLrtId || lrtMatches[0]?.id)) || lrtMatches[0];
                      if (st) onSelectLrtStation(segment.id, st.id, st.nameTc);
                      onClose();
                    }}
                    style={{
                      border: `2px solid ${INK}`,
                      background: '#7c3aed',
                      color: '#fff',
                      fontWeight: 900,
                      padding: '8px 12px',
                      cursor: 'pointer',
                      marginTop: 4,
                    }}
                  >
                    套用輕鐵
                  </button>
                </>
              )}
            </>
          )}

          {activeMode === 'tram' && (
            <>
              <div style={{ fontWeight: 900, fontSize: 14 }}>電車站（參考班次）</div>
              <div style={{ fontSize: 12, color: '#b45309', fontWeight: 700 }}>
                資料說明：電車未接入即時 ETA API，以下為參考班次站點，不提供假到站分鐘。
              </div>
              {tramMatches.length === 0 ? (
                <div style={{ fontSize: 13, color: '#64748b', fontWeight: 700 }}>
                  附近暫無此交通工具站點（出發點 1km 內未有電車站）
                </div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {tramMatches.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        onSelectTramStop(segment.id, st.nameTc);
                        onClose();
                      }}
                      style={{
                        border: `2px solid ${INK}`,
                        background: '#ecfdf5',
                        color: INK,
                        fontSize: 12,
                        fontWeight: 800,
                        padding: '6px 10px',
                        cursor: 'pointer',
                      }}
                    >
                      {st.nameTc}（{st.dirLabelTc}・參考班次）
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {activeMode === 'ferry' && (
            <>
              <div style={{ fontWeight: 900, fontSize: 14 }}>渡輪（參考班次）</div>
              <div style={{ fontSize: 13, color: '#64748b', fontWeight: 700 }}>
                暫無此交通工具路線（渡輪未接入即時 ETA API，僅預留參考班次介面）
              </div>
            </>
          )}

          {activeMode === 'walk' && (
            <div style={{ fontSize: 13, color: '#0f766e', fontWeight: 700 }}>
              已切換為步行模式。
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface StationArrivalBoardProps {
  onBack: () => void;
  liveTrackingEnabled?: boolean;
  onToggleLiveTracking?: (enabled: boolean) => void;
  trackedTrain?: TrackedTrainTarget | null;
  onTrackTrain?: (target: TrackedTrainTarget) => void;
  onStopTracking?: () => void;
}

type ArrivalModeKey = Exclude<TransitModeKey, 'walk'> | 'gmb';

interface DirectBusRouteCard {
  key: string;
  operator: 'kmb' | 'ctb' | 'nlb';
  operatorLabel: string;
  route: string;
  origTc: string;
  destTc: string;
  bound: 'outbound' | 'inbound';
  serviceType: string;
  nlbRouteId?: string;
}

const ARRIVAL_MODE_TABS: Array<{ key: ArrivalModeKey; label: string; color: string }> = [
  { key: 'mtr', label: '港鐵', color: '#b91c1c' },
  { key: 'bus', label: '巴士', color: '#1d4ed8' },
  { key: 'gmb', label: '小巴', color: '#15803d' },
  { key: 'lrt', label: '輕鐵', color: '#7c3aed' },
  { key: 'tram', label: '電車', color: '#047857' },
  { key: 'ferry', label: '渡輪', color: '#0369a1' },
];

export const StationArrivalBoard: React.FC<StationArrivalBoardProps> = ({
  onBack,
  liveTrackingEnabled: controlledLiveTracking,
  onToggleLiveTracking,
  trackedTrain: controlledTrackedTrain,
  onTrackTrain,
  onStopTracking,
}) => {
  const [localLiveTracking, setLocalLiveTracking] = useState<boolean>(() =>
    readLiveTrackingEnabled()
  );
  const [localTrackedTrain, setLocalTrackedTrain] = useState<TrackedTrainTarget | null>(null);
  const liveTrackingEnabled =
    controlledLiveTracking !== undefined ? controlledLiveTracking : localLiveTracking;
  const activeTrackedTrain =
    controlledTrackedTrain !== undefined ? controlledTrackedTrain : localTrackedTrain;
  const toggleLiveTracking = () => {
    const next = !liveTrackingEnabled;
    if (controlledLiveTracking === undefined) {
      setLocalLiveTracking(next);
      saveLiveTrackingEnabled(next);
    }
    if (!next) {
      if (controlledTrackedTrain === undefined) setLocalTrackedTrain(null);
      onStopTracking?.();
    }
    onToggleLiveTracking?.(next);
  };
  const triggerTrackTrain = (target: TrackedTrainTarget) => {
    if (controlledTrackedTrain === undefined) setLocalTrackedTrain(target);
    onTrackTrain?.(target);
  };
  const [mode, setMode] = useState<ArrivalModeKey>('mtr');
  const [mtrLineCode, setMtrLineCode] = useState(HK_MTR_LINES[0]?.code || 'TWL');
  const [mtrStaCode, setMtrStaCode] = useState(HK_MTR_LINES[0]?.stations[0]?.code || 'CEN');
  const [mtrSlots, setMtrSlots] = useState<Array<{ hm: string; minutesAway: number; destLabel?: string; platform?: string }>>([]);
  const [mtrPlatform, setMtrPlatform] = useState<string>('ALL');
  const [lrtStaId, setLrtStaId] = useState(String(HK_LRT_STATIONS[0]?.id || ''));
  const [lrtResult, setLrtResult] = useState<LrtStationScheduleResult | null>(null);
  const [lrtPlatform, setLrtPlatform] = useState<string>('ALL');
  const [busQuery, setBusQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readRecentArrivalSearches()
  );
  const [busCenter, setBusCenter] = useState<{ name: string; lat: number; lng: number } | null>(
    null
  );
  const [isUsingLocation, setIsUsingLocation] = useState(false);
  const [onlyWithEta, setOnlyWithEta] = useState(false);
  const [busLastUpdatedAt, setBusLastUpdatedAt] = useState<number | null>(null);
  const [busRows, setBusRows] = useState<NearbyBusBoardRow[]>([]);
  const [nlbNearbyRows, setNlbNearbyRows] = useState<Array<{ key: string; route: NlbRouteEntry; stop: NlbStopOption; distanceMeters: number; slots: NormalizedEtaSlot[] }>>([]);
  const [directBusCards, setDirectBusCards] = useState<DirectBusRouteCard[]>([]);
  const [directBusStatus, setDirectBusStatus] = useState<'idle' | 'loading' | 'loaded' | 'unavailable'>('idle');
  const [selectedDirectBus, setSelectedDirectBus] = useState<DirectBusRouteCard | null>(null);
  const [directBusStops, setDirectBusStops] = useState<Array<{ stopId: string; nameTc: string; seq: number }>>([]);
  const [directBusStopIdx, setDirectBusStopIdx] = useState(0);
  const [directBusAlightIdx, setDirectBusAlightIdx] = useState<number | null>(null);
  const [directBusAlightSlots, setDirectBusAlightSlots] = useState<NormalizedEtaSlot[]>([]);
  const [directBusStopsStatus, setDirectBusStopsStatus] = useState<'idle' | 'loading' | 'loaded' | 'unavailable'>('idle');
  const [directBusSlots, setDirectBusSlots] = useState<NormalizedEtaSlot[]>([]);
  const [directBusEtaStatus, setDirectBusEtaStatus] = useState<'idle' | 'loading' | 'live' | 'unavailable'>('idle');
  const [selectedBusStopId, setSelectedBusStopId] = useState<string | null>(null);
  const [selectedBusRoute, setSelectedBusRoute] = useState<NearbyBusBoardRow | null>(null);
  const [routeDetailBoardStop, setRouteDetailBoardStop] = useState<{ stopId: string; nameTc: string; seq?: number } | null>(null);
  const [routeDetailAlightStop, setRouteDetailAlightStop] = useState<{ stopId: string; nameTc: string; seq: number } | null>(null);
  const [routeDetailAlightSlots, setRouteDetailAlightSlots] = useState<Array<{ hm: string; minutesAway: number; isImmediate?: boolean }>>([]);
  const [routeDetailStops, setRouteDetailStops] = useState<Array<{ stopId: string; nameTc: string; seq: number; lat?: number; lng?: number }>>([]);
  const [routeDetailEtaBySeq, setRouteDetailEtaBySeq] = useState<Map<number, NormalizedEtaSlot[]>>(() => new Map());
  const [routeDetailStopsStatus, setRouteDetailStopsStatus] = useState<'idle' | 'loading' | 'loaded' | 'unavailable'>('idle');
  const [routeDetailSlots, setRouteDetailSlots] = useState<Array<{ hm: string; minutesAway: number; isImmediate?: boolean }>>([]);
  const [routeDetailEtaStatus, setRouteDetailEtaStatus] = useState<'idle' | 'loading' | 'live' | 'unavailable'>('idle');
  const [routeDetailTick, setRouteDetailTick] = useState(0);
  // GMB（綠小巴）狀態
  const [gmbQuery, setGmbQuery] = useState('101M');
  const [gmbSubmittedQuery, setGmbSubmittedQuery] = useState('101M');
  const [gmbDirections, setGmbDirections] = useState<GmbRouteDirection[]>([]);
  const [gmbStatus, setGmbStatus] = useState<'idle' | 'loading' | 'loaded' | 'unavailable'>('idle');
  const [gmbErrorMsg, setGmbErrorMsg] = useState<string | null>(null);
  const [selectedGmbDir, setSelectedGmbDir] = useState<GmbRouteDirection | null>(null);
  const [gmbStops, setGmbStops] = useState<GmbStopOption[]>([]);
  const [gmbStopsStatus, setGmbStopsStatus] = useState<'idle' | 'loading' | 'loaded' | 'unavailable'>('idle');
  const [selectedGmbStopSeq, setSelectedGmbStopSeq] = useState<number>(1);
  const [gmbEtaSlots, setGmbEtaSlots] = useState<NormalizedEtaSlot[]>([]);
  const [gmbEtaStatus, setGmbEtaStatus] = useState<'idle' | 'loading' | 'live' | 'unavailable'>('idle');
  const [gmbTick, setGmbTick] = useState(0);
  const [tramQuery, setTramQuery] = useState('');
  const [selectedTramStopId, setSelectedTramStopId] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'live' | 'unavailable'>('idle');
  const [tick, setTick] = useState(0);
  const [locating, setLocating] = useState(false);
  const [locateMsg, setLocateMsg] = useState<{ text: string; isError: boolean } | null>(null);

  const handleLocateNearby = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocateMsg({ text: '無法取得定位，請檢查權限或手動揀站', isError: true });
      return;
    }
    setLocating(true);
    setLocateMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;

        if (mode === 'mtr') {
          let best: { lineCode: string; staCode: string; name: string; dist: number } | null = null;
          for (const line of HK_MTR_LINES) {
            for (const sta of line.stations) {
              const coord = MTR_STATION_COORDS[sta.code];
              if (!coord) continue;
              const dist = haversineMeters(lat, lng, coord.lat, coord.lng);
              if (!best || dist < best.dist) {
                best = { lineCode: line.code, staCode: sta.code, name: `${sta.nameTc}港鐵站`, dist };
              }
            }
          }
          if (best) {
            setMtrLineCode(best.lineCode);
            setMtrStaCode(best.staCode);
            setMtrPlatform('ALL');
            setTick((v) => v + 1);
            setLocateMsg({
              text: `已定位最近站點：${best.name}（約 ${Math.round(best.dist)}m）`,
              isError: false,
            });
          } else {
            setLocateMsg({ text: '無法取得定位，請檢查權限或手動揀站', isError: true });
          }
          return;
        }

        if (mode === 'lrt') {
          let best: { id: string; name: string; dist: number } | null = null;
          for (const st of HK_LRT_STATIONS) {
            const dist = haversineMeters(lat, lng, st.lat, st.lon);
            if (!best || dist < best.dist) {
              best = { id: String(st.id), name: `${st.nameTc}輕鐵站`, dist };
            }
          }
          if (best) {
            setLrtStaId(String(best.id));
            setLrtPlatform('ALL');
            setTick((v) => v + 1);
            setLocateMsg({
              text: `已定位最近站點：${best.name}（約 ${Math.round(best.dist)}m）`,
              isError: false,
            });
          }
          return;
        }

        if (mode === 'tram') {
          let best: { name: string; dist: number } | null = null;
          for (const st of HK_TRAM_STOPS) {
            const dist = haversineMeters(lat, lng, st.lat, st.lon);
            if (!best || dist < best.dist) {
              best = { name: st.nameTc, dist };
            }
          }
          if (best) {
            setTramQuery(best.name);
            setLocateMsg({
              text: `已定位最近站點：${best.name}電車站（約 ${Math.round(best.dist)}m）`,
              isError: false,
            });
          }
          return;
        }

        if (mode === 'bus') {
          setBusCenter({ name: '目前位置附近', lat, lng });
          setIsUsingLocation(true);
          setBusQuery('');
          setSelectedBusStopId(null);
          setSelectedBusRoute(null);
          setSelectedDirectBus(null);
          setTick((v) => v + 1);
          setLocateMsg({
            text: '已定位目前位置附近（顯示 400m 內巴士站；輸入路線號可查全港）',
            isError: false,
          });
          return;
        }

        if (mode === 'gmb') {
          setLocateMsg({
            text: '已取得定位；綠小巴（GMB）暫按路線號查詢，請輸入路線號（如 101M）',
            isError: false,
          });
          return;
        }

        setLocateMsg({
          text: '已定位目前位置，但渡輪暫未接入碼頭即時數據',
          isError: false,
        });
      },
      () => {
        setLocating(false);
        setLocateMsg({ text: '無法取得定位，請檢查權限或手動揀站', isError: true });
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  };

  const uniqueBusStops = useMemo(() => {
    const map = new Map<string, { stopId: string; stopNameTc: string; distanceMeters: number; dirs: Set<string>; count: number }>();
    for (const r of busRows) {
      const existing = map.get(r.stopId);
      if (!existing) {
        const dirs = new Set<string>();
        if (r.destTc && r.destTc !== '未知方向') dirs.add(r.destTc);
        map.set(r.stopId, {
          stopId: r.stopId,
          stopNameTc: r.stopNameTc,
          distanceMeters: r.distanceMeters,
          dirs,
          count: 1,
        });
      } else {
        existing.count += 1;
        if (r.destTc && r.destTc !== '未知方向') existing.dirs.add(r.destTc);
      }
    }
    const list = Array.from(map.values()).sort((a, b) => a.distanceMeters - b.distanceMeters);
    const nameCounts = new Map<string, number>();
    for (const s of list) nameCounts.set(s.stopNameTc, (nameCounts.get(s.stopNameTc) || 0) + 1);
    const nameSeen = new Map<string, number>();
    return list.map((s) => {
      const dup = (nameCounts.get(s.stopNameTc) || 0) > 1;
      const idx = nameSeen.get(s.stopNameTc) || 0;
      if (dup) nameSeen.set(s.stopNameTc, idx + 1);
      return {
        ...s,
        chipLabel: formatBusStopChipLabel(s.stopNameTc, dup, Array.from(s.dirs), idx),
      };
    });
  }, [busRows]);

  const selectedBusStopMeta = useMemo(
    () => (selectedBusStopId ? uniqueBusStops.find((s) => s.stopId === selectedBusStopId) ?? null : null),
    [uniqueBusStops, selectedBusStopId]
  );

  const trimmedBusQuery = busQuery.trim();
  const normalizedBusQuery = trimmedBusQuery.toUpperCase();
  const hasSearchKeyword = trimmedBusQuery.length > 0;

  const filteredBusRows = useMemo(
    () => filterBusBoardRows(busRows, busQuery, selectedBusStopId),
    [busRows, busQuery, selectedBusStopId]
  );

  const filteredNlbNearbyRows = useMemo(() => {
    const q = normalizedBusQuery;
    return nlbNearbyRows.filter((r) => {
      if (selectedBusStopId && r.stop.stopId !== selectedBusStopId) return false;
      if (!q) return true;
      return (
        r.route.routeNo.toUpperCase().includes(q) ||
        r.stop.nameTc.toUpperCase().includes(q) ||
        r.stop.stopId.toUpperCase().includes(q)
      );
    });
  }, [nlbNearbyRows, normalizedBusQuery, selectedBusStopId]);

  const matchedRailAndTramStations = useMemo(() => {
    if (!hasSearchKeyword) return [] as Array<{
      key: string;
      mode: 'mtr' | 'lrt' | 'tram';
      badge: string;
      color: string;
      title: string;
      subtitle: string;
      lineCode?: string;
      stationCode?: string;
      lrtId?: string;
      tramName?: string;
    }>;
    const q = normalizedBusQuery;
    const out: Array<{
      key: string;
      mode: 'mtr' | 'lrt' | 'tram';
      badge: string;
      color: string;
      title: string;
      subtitle: string;
      lineCode?: string;
      stationCode?: string;
      lrtId?: string;
      tramName?: string;
    }> = [];
    for (const line of HK_MTR_LINES) {
      for (const st of line.stations) {
        if (st.nameTc.toUpperCase().includes(q) || st.code.toUpperCase() === q) {
          out.push({
            key: `mtr-${line.code}-${st.code}`,
            mode: 'mtr',
            badge: '港鐵',
            color: line.color,
            title: `${st.nameTc}站`,
            subtitle: line.nameTc,
            lineCode: line.code,
            stationCode: st.code,
          });
        }
      }
    }
    for (const st of HK_LRT_STATIONS) {
      if (st.nameTc.toUpperCase().includes(q) || st.nameEn.toUpperCase().includes(q)) {
        out.push({
          key: `lrt-${st.id}`,
          mode: 'lrt',
          badge: '輕鐵',
          color: '#7c3aed',
          title: `${st.nameTc}輕鐵站`,
          subtitle: st.districtTc,
          lrtId: String(st.id),
        });
      }
    }
    const seenTram = new Set<string>();
    for (const st of HK_TRAM_STOPS) {
      if (seenTram.has(st.nameTc)) continue;
      if (st.nameTc.toUpperCase().includes(q) || st.nameEn.toUpperCase().includes(q)) {
        seenTram.add(st.nameTc);
        out.push({
          key: `tram-${st.id}`,
          mode: 'tram',
          badge: '電車',
          color: '#047857',
          title: `${st.nameTc}電車站`,
          subtitle: st.dirLabelTc,
          tramName: st.nameTc,
        });
      }
    }
    return out.slice(0, 8);
  }, [hasSearchKeyword, normalizedBusQuery]);

  const isBusRouteQuery = isLikelyBusRouteQuery(normalizedBusQuery);
  const needDirectRouteFallback = mode === 'bus' && hasSearchKeyword && isBusRouteQuery;

  // 當用戶輸入明確巴士路線號（例如 1 / 101 / A11 / 69M），自動跨全港查詢九巴／城巴／嶼巴路線
  useEffect(() => {
    if (!needDirectRouteFallback) {
      setDirectBusCards([]);
      setDirectBusStatus('idle');
      return;
    }
    let cancelled = false;
    setDirectBusStatus('loading');
    const routeCode = normalizedBusQuery;
    Promise.all([
      fetchBusRouteDirections('kmb', routeCode).catch(() => ({ ok: false, offlineOrTimeout: true, directions: [] })),
      fetchBusRouteDirections('ctb', routeCode).catch(() => ({ ok: false, offlineOrTimeout: true, directions: [] })),
      findNlbRoutesByNo(routeCode).catch(() => ({ ok: false, offlineOrTimeout: true, matches: [] })),
    ]).then(([kmbRes, ctbRes, nlbRes]) => {
      if (cancelled) return;
      const cards: DirectBusRouteCard[] = [];
      for (const d of kmbRes.directions) {
        cards.push({
          key: `kmb-${routeCode}-${d.bound}-${d.serviceType}`,
          operator: 'kmb',
          operatorLabel: '九巴',
          route: routeCode,
          origTc: d.origTc || '起點',
          destTc: d.destTc || '終點',
          bound: d.bound,
          serviceType: d.serviceType || '1',
        });
      }
      for (const d of ctbRes.directions) {
        cards.push({
          key: `ctb-${routeCode}-${d.bound}-${d.serviceType}`,
          operator: 'ctb',
          operatorLabel: '城巴',
          route: routeCode,
          origTc: d.origTc || '起點',
          destTc: d.destTc || '終點',
          bound: d.bound,
          serviceType: d.serviceType || '1',
        });
      }
      for (const r of nlbRes.matches) {
        cards.push({
          key: `nlb-${r.routeId}`,
          operator: 'nlb',
          operatorLabel: '嶼巴',
          route: r.routeNo,
          origTc: r.origTc,
          destTc: r.destTc,
          bound: 'outbound',
          serviceType: '1',
          nlbRouteId: r.routeId,
        });
      }
      setDirectBusCards(cards);
      setDirectBusStatus(cards.length > 0 ? 'loaded' : 'unavailable');
    });
    return () => {
      cancelled = true;
    };
  }, [needDirectRouteFallback, normalizedBusQuery]);

  // 載入全線巴士路線詳情（站點列表）
  useEffect(() => {
    if (!selectedDirectBus) {
      setDirectBusStops([]);
      setDirectBusStopsStatus('idle');
      setDirectBusSlots([]);
      setDirectBusEtaStatus('idle');
      return;
    }
    let cancelled = false;
    setDirectBusStopsStatus('loading');
    setDirectBusStopIdx(0);
    setDirectBusAlightIdx(null);
    setDirectBusAlightSlots([]);
    if (selectedDirectBus.operator === 'nlb' && selectedDirectBus.nlbRouteId) {
      fetchNlbRouteStops(selectedDirectBus.nlbRouteId)
        .then((res) => {
          if (cancelled) return;
          setDirectBusStops(res.stops.map((s) => ({ stopId: s.stopId, nameTc: s.nameTc, seq: s.seq })));
          setDirectBusStopsStatus(res.stops.length > 0 ? 'loaded' : 'unavailable');
        })
        .catch(() => {
          if (!cancelled) setDirectBusStopsStatus('unavailable');
        });
    } else if (selectedDirectBus.operator === 'kmb' || selectedDirectBus.operator === 'ctb') {
      fetchBusRouteStops(
        selectedDirectBus.operator,
        selectedDirectBus.route,
        selectedDirectBus.bound,
        selectedDirectBus.serviceType
      )
        .then((res) => {
          if (cancelled) return;
          setDirectBusStops(res.stops.map((s) => ({ stopId: s.stopId, nameTc: s.nameTc, seq: s.seq })));
          setDirectBusStopsStatus(res.stops.length > 0 ? 'loaded' : 'unavailable');
        })
        .catch(() => {
          if (!cancelled) setDirectBusStopsStatus('unavailable');
        });
    }
    return () => {
      cancelled = true;
    };
  }, [selectedDirectBus]);

  // 載入全線巴士指定站點即時 ETA
  useEffect(() => {
    if (!selectedDirectBus || directBusStops.length === 0) return;
    const target = directBusStops[Math.min(directBusStopIdx, directBusStops.length - 1)];
    if (!target) return;
    let cancelled = false;
    setDirectBusEtaStatus('loading');
    if (selectedDirectBus.operator === 'nlb' && selectedDirectBus.nlbRouteId) {
      fetchNlbStopEta(selectedDirectBus.nlbRouteId, target.stopId)
        .then((res) => {
          if (cancelled) return;
          setDirectBusSlots(res.slots);
          setDirectBusEtaStatus(res.ok && res.slots.length > 0 ? 'live' : 'unavailable');
        })
        .catch(() => {
          if (!cancelled) {
            setDirectBusSlots([]);
            setDirectBusEtaStatus('unavailable');
          }
        });
    } else if (selectedDirectBus.operator === 'kmb' || selectedDirectBus.operator === 'ctb') {
      fetchBusStopEta(
        selectedDirectBus.operator,
        target.stopId,
        selectedDirectBus.route,
        selectedDirectBus.bound
      )
        .then((res) => {
          if (cancelled) return;
          setDirectBusSlots(
            res.slots.map((s) => ({ hm: s.hm, minutesAway: s.minutesAway, isImmediate: s.isImmediate }))
          );
          setDirectBusEtaStatus(res.ok && res.slots.length > 0 ? 'live' : 'unavailable');
        })
        .catch(() => {
          if (!cancelled) {
            setDirectBusSlots([]);
            setDirectBusEtaStatus('unavailable');
          }
        });
    }
    return () => {
      cancelled = true;
    };
  }, [selectedDirectBus, directBusStops, directBusStopIdx, routeDetailTick]);

  // 載入全線巴士目標落車站 ETA（用於優先以實際 ETA 差值估算車程）
  useEffect(() => {
    if (!selectedDirectBus || directBusAlightIdx === null || directBusStops.length === 0) {
      setDirectBusAlightSlots([]);
      return;
    }
    const target = directBusStops[directBusAlightIdx];
    if (!target) {
      setDirectBusAlightSlots([]);
      return;
    }
    let cancelled = false;
    if (selectedDirectBus.operator === 'nlb' && selectedDirectBus.nlbRouteId) {
      fetchNlbStopEta(selectedDirectBus.nlbRouteId, target.stopId)
        .then((res) => {
          if (!cancelled) setDirectBusAlightSlots(res.ok ? res.slots : []);
        })
        .catch(() => {
          if (!cancelled) setDirectBusAlightSlots([]);
        });
    } else if (selectedDirectBus.operator === 'kmb' || selectedDirectBus.operator === 'ctb') {
      fetchBusStopEta(
        selectedDirectBus.operator,
        target.stopId,
        selectedDirectBus.route,
        selectedDirectBus.bound
      )
        .then((res) => {
          if (!cancelled) {
            setDirectBusAlightSlots(
              res.ok
                ? res.slots.map((s) => ({ hm: s.hm, minutesAway: s.minutesAway, isImmediate: s.isImmediate }))
                : []
            );
          }
        })
        .catch(() => {
          if (!cancelled) setDirectBusAlightSlots([]);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [selectedDirectBus, directBusStops, directBusAlightIdx, routeDetailTick]);

  // 載入 GMB（綠小巴）路線方向
  useEffect(() => {
    if (mode !== 'gmb') return;
    const q = gmbSubmittedQuery.trim().toUpperCase();
    if (!q) {
      setGmbDirections([]);
      setGmbStatus('idle');
      return;
    }
    let cancelled = false;
    setGmbStatus('loading');
    setGmbErrorMsg(null);
    fetchGmbRouteDetailsSafe(q);

    async function fetchGmbRouteDetailsSafe(code: string) {
      try {
        const res = await fetchGmbRouteDirections(code);
        if (cancelled) return;
        setGmbDirections(res.directions);
        if (res.directions.length > 0) {
          setGmbStatus('loaded');
        } else {
          setGmbStatus('unavailable');
          setGmbErrorMsg(res.offlineOrTimeout ? '小巴 API 暫時逾時，請稍後重試' : `搵唔到綠小巴路線「${code}」`);
        }
      } catch {
        if (!cancelled) {
          setGmbDirections([]);
          setGmbStatus('unavailable');
          setGmbErrorMsg('小巴 API 暫時無法連線');
        }
      }
    }
    return () => {
      cancelled = true;
    };
  }, [mode, gmbSubmittedQuery, gmbTick]);

  // 載入 GMB 沿途站點
  useEffect(() => {
    if (!selectedGmbDir) {
      setGmbStops([]);
      setGmbStopsStatus('idle');
      return;
    }
    let cancelled = false;
    setGmbStopsStatus('loading');
    setSelectedGmbStopSeq(1);
    fetchGmbRouteStops(selectedGmbDir.routeId, selectedGmbDir.routeSeq)
      .then((res) => {
        if (cancelled) return;
        setGmbStops(res.stops);
        if (res.stops.length > 0) {
          setSelectedGmbStopSeq(res.stops[0].stopSeq);
          setGmbStopsStatus('loaded');
        } else {
          setGmbStopsStatus('unavailable');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setGmbStops([]);
          setGmbStopsStatus('unavailable');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedGmbDir]);

  // 載入 GMB 指定站點即時 ETA
  useEffect(() => {
    if (!selectedGmbDir || gmbStops.length === 0) return;
    let cancelled = false;
    setGmbEtaStatus('loading');
    fetchGmbRouteStopEta(selectedGmbDir.routeId, selectedGmbDir.routeSeq, selectedGmbStopSeq)
      .then((res) => {
        if (cancelled) return;
        setGmbEtaSlots(res.slots);
        setGmbEtaStatus(res.ok && res.slots.length > 0 ? 'live' : 'unavailable');
      })
      .catch(() => {
        if (!cancelled) {
          setGmbEtaSlots([]);
          setGmbEtaStatus('unavailable');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedGmbDir, selectedGmbStopSeq, gmbStops.length, gmbTick]);

  // 初始化路線詳情嘅目前上車站／目標落車站及載入沿途站點
  useEffect(() => {
    if (!selectedBusRoute) {
      setRouteDetailBoardStop(null);
      setRouteDetailAlightStop(null);
      setRouteDetailAlightSlots([]);
      setRouteDetailStops([]);
      setRouteDetailEtaBySeq(new Map());
      setRouteDetailStopsStatus('idle');
      setRouteDetailSlots([]);
      setRouteDetailEtaStatus('idle');
      return;
    }
    setRouteDetailBoardStop({
      stopId: selectedBusRoute.stopId,
      nameTc: selectedBusRoute.stopNameTc,
      seq: selectedBusRoute.stopSeq,
    });
    setRouteDetailAlightStop(null);
    setRouteDetailAlightSlots([]);
    setRouteDetailSlots(selectedBusRoute.slots || []);

    let cancelled = false;
    setRouteDetailStopsStatus('loading');
    if (selectedBusRoute.operator === 'kmb') {
      fetchKmbRouteStopsWithCoords(selectedBusRoute.route, selectedBusRoute.bound, '1')
        .then((list) => {
          if (cancelled) return;
          if (list.length > 0) {
            setRouteDetailStops(
              list.map((s) => ({ stopId: s.stopId, nameTc: s.nameTc, seq: s.seq, lat: s.lat, lng: s.lng }))
            );
            setRouteDetailStopsStatus('loaded');
          } else {
            setRouteDetailStops([]);
            setRouteDetailStopsStatus('unavailable');
          }
        })
        .catch(() => {
          if (cancelled) return;
          setRouteDetailStops([]);
          setRouteDetailStopsStatus('unavailable');
        });
      // 1 次 call 取得全線各站 ETA，供「逐段反推累計」車程計算
      fetchKmbRouteEtaAllStops(selectedBusRoute.route, selectedBusRoute.bound, selectedBusRoute.serviceType || '1')
        .then((res) => {
          if (!cancelled && res.ok) setRouteDetailEtaBySeq(res.bySeq);
        })
        .catch(() => {
          if (!cancelled) setRouteDetailEtaBySeq(new Map());
        });
    } else {
      setRouteDetailEtaBySeq(new Map());
      fetchBusRouteStops(
        selectedBusRoute.operator,
        selectedBusRoute.route,
        selectedBusRoute.bound,
        selectedBusRoute.serviceType || '1'
      )
        .then((res) => {
          if (cancelled) return;
          if (res.stops.length > 0) {
            setRouteDetailStops(
              res.stops.map((s) => ({ stopId: s.stopId, nameTc: s.nameTc, seq: s.seq, lat: s.lat, lng: s.lng }))
            );
            setRouteDetailStopsStatus('loaded');
          } else {
            setRouteDetailStops([]);
            setRouteDetailStopsStatus('unavailable');
          }
        })
        .catch(() => {
          if (cancelled) return;
          setRouteDetailStops([]);
          setRouteDetailStopsStatus('unavailable');
        });
    }

    return () => {
      cancelled = true;
    };
  }, [selectedBusRoute]);

  // 切換目前上車站或手動重新整理時，重新拉取該上車站實時 ETA（保留同分鐘多班次，絕不去重）
  useEffect(() => {
    if (!selectedBusRoute || !routeDetailBoardStop) return;
    let cancelled = false;
    setRouteDetailEtaStatus('loading');
    fetchBusStopEta(
      selectedBusRoute.operator,
      routeDetailBoardStop.stopId,
      selectedBusRoute.route,
      selectedBusRoute.bound
    )
      .then((res) => {
        if (cancelled) return;
        if (res.ok && res.slots.length > 0) {
          setRouteDetailSlots(res.slots);
          setRouteDetailEtaStatus('live');
        } else {
          setRouteDetailSlots([]);
          setRouteDetailEtaStatus('unavailable');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setRouteDetailEtaStatus('unavailable');
      });
    return () => {
      cancelled = true;
    };
  }, [selectedBusRoute, routeDetailBoardStop?.stopId, routeDetailTick]);

  // 選定目標落車站時，嘗試拉取該站實時 ETA 用於優先計算實際車程差
  useEffect(() => {
    if (!selectedBusRoute || !routeDetailAlightStop) {
      setRouteDetailAlightSlots([]);
      return;
    }
    let cancelled = false;
    fetchBusStopEta(
      selectedBusRoute.operator,
      routeDetailAlightStop.stopId,
      selectedBusRoute.route,
      selectedBusRoute.bound
    )
      .then((res) => {
        if (!cancelled) setRouteDetailAlightSlots(res.ok ? res.slots : []);
      })
      .catch(() => {
        if (!cancelled) setRouteDetailAlightSlots([]);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedBusRoute, routeDetailAlightStop?.stopId, routeDetailTick]);

  const selectedMtrLine = useMemo(
    () => HK_MTR_LINES.find((l) => l.code === mtrLineCode) || HK_MTR_LINES[0],
    [mtrLineCode]
  );

  const mtrPlatformOptions = useMemo(
    () => extractSortedPlatformOptions(mtrSlots.map((s) => s.platform)),
    [mtrSlots]
  );

  const filteredMtrSlots = useMemo(
    () => filterByPlatformLabel(mtrSlots, mtrPlatform, (s) => s.platform),
    [mtrSlots, mtrPlatform]
  );

  const lrtPlatformOptions = useMemo(() => {
    if (!lrtResult) return [];
    const raw =
      lrtResult.routeRows.length > 0
        ? lrtResult.routeRows.map((r) => r.platformId)
        : lrtResult.slots.map((s) => s.platform);
    return extractSortedPlatformOptions(raw);
  }, [lrtResult]);

  const filteredLrtRouteRows = useMemo(
    () => filterByPlatformLabel(lrtResult?.routeRows || [], lrtPlatform, (r) => r.platformId),
    [lrtResult, lrtPlatform]
  );

  const filteredLrtSlots = useMemo(
    () => filterByPlatformLabel(lrtResult?.slots || [], lrtPlatform, (s) => s.platform),
    [lrtResult, lrtPlatform]
  );

  useEffect(() => {
    setMtrPlatform('ALL');
  }, [mtrLineCode, mtrStaCode]);

  useEffect(() => {
    setLrtPlatform('ALL');
  }, [lrtStaId]);

  const busCandidates = useMemo(
    () => (busQuery.trim() ? searchLocalHkLocationCandidates(busQuery, 6).filter((c) => typeof c.lat === 'number' && typeof c.lng === 'number') : []),
    [busQuery]
  );

  const filteredTramStops = useMemo(() => {
    const q = tramQuery.trim();
    return (q ? HK_TRAM_STOPS.filter((s) => s.nameTc.includes(q)) : HK_TRAM_STOPS).slice(0, 12);
  }, [tramQuery]);

  useEffect(() => {
    if (mode === 'tram' || mode === 'ferry' || mode === 'gmb') {
      if (mode !== 'gmb') setStatus('unavailable');
      return;
    }
    let cancelled = false;
    setStatus('loading');
    if (mode === 'mtr') {
      fetchMtrNextTrains(mtrLineCode, mtrStaCode, 'all')
        .then((res) => {
          if (cancelled) return;
          setMtrSlots(res.slots);
          setStatus(res.ok && res.slots.length > 0 ? 'live' : 'unavailable');
        })
        .catch(() => {
          if (!cancelled) {
            setMtrSlots([]);
            setStatus('unavailable');
          }
        });
    } else if (mode === 'lrt') {
      fetchLrtNextTrains(lrtStaId)
        .then((res) => {
          if (cancelled) return;
          setLrtResult(res);
          setStatus(res.ok && res.slots.length > 0 ? 'live' : 'unavailable');
        })
        .catch(() => {
          if (!cancelled) {
            setLrtResult(null);
            setStatus('unavailable');
          }
        });
    } else if (mode === 'bus') {
      if (!busCenter) {
        setBusRows([]);
        setNlbNearbyRows([]);
        setStatus('idle');
        return;
      }
      fetchNearbyBusBoardRoutes(busCenter.lat, busCenter.lng, new Date(), {
        radiusMeters: 400,
        maxStops: 6,
      })
        .then((res) => {
          if (cancelled) return;
          setBusRows(res.rows || []);
          setBusLastUpdatedAt(Date.now());
          setStatus(res.rows && res.rows.length > 0 ? 'live' : 'unavailable');
        })
        .catch(() => {
          if (!cancelled) {
            setBusRows([]);
            setStatus('unavailable');
          }
        });
      // 並行輕量檢查嶼巴（NLB）400m 附近站點（獨立容錯，唔會拖冧九巴／城巴）
      fetchNearbyNlbStopsSample(busCenter.lat, busCenter.lng, 400)
        .then(async (matches) => {
          if (cancelled) return;
          const enriched = await Promise.all(
            matches.slice(0, 6).map(async (m) => {
              const eta = await fetchNlbStopEta(m.route.routeId, m.stop.stopId);
              return {
                key: `nlb-${m.route.routeId}-${m.stop.stopId}`,
                route: m.route,
                stop: m.stop,
                distanceMeters: m.distanceMeters,
                slots: eta.slots,
              };
            })
          );
          if (!cancelled) setNlbNearbyRows(enriched);
        })
        .catch(() => {
          if (!cancelled) setNlbNearbyRows([]);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [mode, mtrLineCode, mtrStaCode, lrtStaId, busCenter?.lat, busCenter?.lng, tick]);

  const handlePickBusCandidate = (c: HkLocationCandidate) => {
    if (typeof c.lat === 'number' && typeof c.lng === 'number') {
      setBusCenter({ name: c.name, lat: c.lat, lng: c.lng });
      setIsUsingLocation(false);
      setBusQuery('');
      setRecentSearches(recordRecentArrivalSearch(c.name));
      setSelectedBusStopId(null);
      setSelectedBusRoute(null);
      setSelectedDirectBus(null);
    }
  };

  const handleClearLocation = () => {
    setIsUsingLocation(false);
    setBusCenter(null);
    setBusQuery('');
    setBusRows([]);
    setNlbNearbyRows([]);
    setSelectedBusStopId(null);
    setSelectedBusRoute(null);
    setSelectedDirectBus(null);
    setLocateMsg(null);
    setStatus('idle');
  };

  return (
    <section
      aria-label="到站看板"
      style={{
        border: `2px solid ${INK}`,
        background: CREAM,
        color: INK,
        boxShadow: '4px 4px 0 #000',
        padding: 14,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <button
          type="button"
          onClick={onBack}
          style={{
            border: `2px solid ${INK}`,
            background: '#fff',
            color: INK,
            boxShadow: `2px 2px 0 ${INK}`,
            fontWeight: 900,
            fontSize: 12,
            padding: '5px 8px',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          ← 返回
        </button>
        <div style={{ fontWeight: 900, fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          到站看板
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          <button
            type="button"
            disabled={locating}
            onClick={handleLocateNearby}
            style={{
              border: `2px solid ${INK}`,
              background: '#fde68a',
              color: INK,
              fontWeight: 800,
              fontSize: 11,
              padding: '5px 7px',
              cursor: locating ? 'not-allowed' : 'pointer',
              opacity: locating ? 0.65 : 1,
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {locating ? '定位中...' : '📍 附近'}
          </button>
          <button
            type="button"
            onClick={() => setTick((v) => v + 1)}
            style={{
              border: `2px solid ${INK}`,
              background: '#fff',
              color: INK,
              fontWeight: 800,
              fontSize: 11,
              padding: '5px 7px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            重新整理
          </button>
        </div>
      </div>

      {locateMsg && (
        <div
          style={{
            fontSize: 11,
            fontWeight: 800,
            color: locateMsg.isError ? '#b91c1c' : '#15803d',
            marginTop: -4,
          }}
        >
          {locateMsg.text}
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'nowrap', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
        {ARRIVAL_MODE_TABS.map((opt) => {
          const active = mode === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => {
                setMode(opt.key);
                setSelectedBusRoute(null);
                setSelectedDirectBus(null);
                setSelectedGmbDir(null);
              }}
              style={{
                border: `2px solid ${active ? ORANGE : INK}`,
                background: active ? opt.color : '#fff',
                color: active ? '#fff' : INK,
                fontWeight: 800,
                fontSize: 12,
                padding: '7px 10px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {(mode === 'mtr' || mode === 'lrt') && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            border: `2px solid ${INK}`,
            background: '#fff',
            padding: '5px 8px',
          }}
        >
          <span style={{ fontSize: 11, fontWeight: 800, color: INK, whiteSpace: 'nowrap' }}>
            Live Tracking 模式
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={liveTrackingEnabled}
            onClick={toggleLiveTracking}
            style={{
              border: `2px solid ${INK}`,
              background: liveTrackingEnabled ? '#15803d' : '#e2e8f0',
              color: liveTrackingEnabled ? '#fff' : INK,
              fontSize: 11,
              fontWeight: 800,
              padding: '2px 9px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {liveTrackingEnabled ? '已開啟' : '已關閉'}
          </button>
        </div>
      )}

      {mode === 'mtr' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <select
              aria-label="選擇港鐵路線"
              value={mtrLineCode}
              onChange={(e) => {
                const code = e.target.value;
                setMtrLineCode(code);
                const line = HK_MTR_LINES.find((l) => l.code === code);
                if (line?.stations[0]) setMtrStaCode(line.stations[0].code);
                setMtrPlatform('ALL');
              }}
              style={{ flex: 1, border: `2px solid ${INK}`, background: '#fff', padding: '7px 8px', fontWeight: 700 }}
            >
              {HK_MTR_LINES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nameTc}
                </option>
              ))}
            </select>
            <select
              aria-label="選擇港鐵車站"
              value={mtrStaCode}
              onChange={(e) => {
                setMtrStaCode(e.target.value);
                setMtrPlatform('ALL');
              }}
              style={{ flex: 1, border: `2px solid ${INK}`, background: '#fff', padding: '7px 8px', fontWeight: 700 }}
            >
              {selectedMtrLine.stations.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.nameTc}
                </option>
              ))}
            </select>
          </div>
          {status === 'live' && mtrPlatformOptions.length > 0 && (
            <div
              role="group"
              aria-label="港鐵月台篩選"
              style={{ display: 'flex', flexWrap: 'nowrap', gap: 6, overflowX: 'auto', paddingBottom: 2 }}
            >
              {['ALL', ...mtrPlatformOptions].map((plat) => {
                const active = mtrPlatform === plat;
                return (
                  <button
                    key={plat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMtrPlatform(plat)}
                    style={{
                      border: `2px solid ${active ? '#b91c1c' : INK}`,
                      background: active ? '#b91c1c' : '#fff',
                      color: active ? '#fff' : INK,
                      fontSize: 11,
                      fontWeight: 800,
                      padding: '4px 9px',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    {plat === 'ALL' ? '全部' : plat}
                  </button>
                );
              })}
            </div>
          )}
          <div style={{ border: `2px solid ${INK}`, background: '#fff', padding: 10 }}>
            {status === 'loading' && <div style={{ fontSize: 13, fontWeight: 700, color: '#64748b' }}>載入即時 ETA…</div>}
            {status === 'unavailable' && <div style={{ fontSize: 13, fontWeight: 700, color: '#64748b' }}>暫無實時班次</div>}
            {status === 'live' && filteredMtrSlots.length === 0 && (
              <div style={{ fontSize: 13, fontWeight: 700, color: '#64748b' }}>此月台暫無即時班次</div>
            )}
            {status === 'live' && filteredMtrSlots.slice(0, 8).map((s, i) => {
              const targetStationObj = selectedMtrLine.stations.find((st) => st.code === mtrStaCode);
              const trackId = `mtr-${selectedMtrLine.code}-${mtrStaCode}-${s.platform || ''}-${s.destLabel || ''}-${s.hm}-${i}`;
              const isTrackingThis = activeTrackedTrain?.id === trackId;
              const startMtrTrack = () => {
                if (!liveTrackingEnabled) return;
                const seq = buildMtrTrackingStations(selectedMtrLine.code, mtrStaCode, s.destLabel);
                triggerTrackTrain({
                  id: trackId,
                  mode: 'mtr',
                  lineCode: selectedMtrLine.code,
                  lineName: selectedMtrLine.nameTc,
                  lineColor: selectedMtrLine.color,
                  targetStationId: mtrStaCode,
                  targetStationName: targetStationObj?.nameTc || mtrStaCode,
                  destLabel: (s.destLabel || '').trim(),
                  platform: s.platform,
                  etaHm: s.hm,
                  etaMinutesAtSelect: Math.max(0, s.minutesAway),
                  selectedAtMs: Date.now(),
                  stations: seq.stations,
                  targetStationIndex: seq.targetStationIndex,
                });
              };
              return (
                <div
                  key={i}
                  role={liveTrackingEnabled ? 'button' : undefined}
                  tabIndex={liveTrackingEnabled ? 0 : undefined}
                  onClick={liveTrackingEnabled ? startMtrTrack : undefined}
                  onKeyDown={
                    liveTrackingEnabled
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            startMtrTrack();
                          }
                        }
                      : undefined
                  }
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 4px',
                    borderBottom: i === 0 ? 'none' : '1px solid #e2e8f0',
                    fontSize: 12,
                    fontWeight: 800,
                    background: isTrackingThis ? '#fef2f2' : 'transparent',
                    cursor: liveTrackingEnabled ? 'pointer' : 'default',
                  }}
                >
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {s.platform ? `${s.platform} ` : ''}
                    {formatDestDirection(s.destLabel)}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    <span style={{ color: '#b91c1c', whiteSpace: 'nowrap', flexShrink: 0, fontSize: 11 }}>
                      {s.hm} ({s.minutesAway}分)
                    </span>
                    {liveTrackingEnabled && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          startMtrTrack();
                        }}
                        style={{
                          border: `2px solid ${INK}`,
                          background: isTrackingThis ? '#b91c1c' : '#fde68a',
                          color: isTrackingThis ? '#fff' : INK,
                          fontSize: 10,
                          fontWeight: 800,
                          padding: '2px 6px',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        {isTrackingThis ? '追蹤中' : '追蹤'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mode === 'lrt' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <select
            key={`lrt-sta-${lrtStaId}`}
            aria-label="選擇輕鐵站"
            value={String(lrtStaId)}
            onChange={(e) => {
              setLrtStaId(String(e.target.value));
              setLrtPlatform('ALL');
            }}
            style={{ border: `2px solid ${INK}`, background: '#fff', padding: '7px 8px', fontWeight: 700 }}
          >
            {HK_LRT_STATIONS.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.nameTc}
              </option>
            ))}
          </select>
          {status === 'live' && lrtPlatformOptions.length > 0 && (
            <div
              role="group"
              aria-label="輕鐵月台篩選"
              style={{ display: 'flex', flexWrap: 'nowrap', gap: 6, overflowX: 'auto', paddingBottom: 2 }}
            >
              {['ALL', ...lrtPlatformOptions].map((plat) => {
                const active = lrtPlatform === plat;
                return (
                  <button
                    key={plat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLrtPlatform(plat)}
                    style={{
                      border: `2px solid ${active ? '#7c3aed' : INK}`,
                      background: active ? '#7c3aed' : '#fff',
                      color: active ? '#fff' : INK,
                      fontSize: 11,
                      fontWeight: 800,
                      padding: '4px 9px',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    {plat === 'ALL' ? '全部' : plat}
                  </button>
                );
              })}
            </div>
          )}
          <div style={{ border: `2px solid ${INK}`, background: '#fff', padding: 10 }}>
            {status === 'loading' && <div style={{ fontSize: 13, fontWeight: 700, color: '#64748b' }}>載入即時 ETA…</div>}
            {status === 'unavailable' && <div style={{ fontSize: 13, fontWeight: 700, color: '#64748b' }}>暫無實時班次</div>}
            {status === 'live' && (
              lrtResult && lrtResult.routeRows.length > 0
                ? filteredLrtRouteRows.length === 0 ? (
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#64748b' }}>此月台暫無即時班次</div>
                  ) : (
                    filteredLrtRouteRows.slice(0, 12).map((row, i) => {
                      const firstSlot = row.slots[0];
                      const stationObj = HK_LRT_STATIONS.find((st) => String(st.id) === String(lrtStaId));
                      const trackId = `lrt-${lrtStaId}-${row.key}`;
                      const isTrackingThis = activeTrackedTrain?.id === trackId;
                      const startLrtTrack = () => {
                        if (!liveTrackingEnabled || !firstSlot) return;
                        const seq = buildLrtTrackingStations(row.routeNo, String(lrtStaId), row.destTc);
                        triggerTrackTrain({
                          id: trackId,
                          mode: 'lrt',
                          lineName: row.routeNo ? `輕鐵 ${row.routeNo}` : '輕鐵',
                          lineColor: '#7c3aed',
                          routeNo: row.routeNo,
                          targetStationId: String(lrtStaId),
                          targetStationName: stationObj?.nameTc || String(lrtStaId),
                          destLabel: (row.destTc || '').trim(),
                          platform: row.platformId && row.platformId > 0 ? `${row.platformId}號月台` : undefined,
                          etaHm: firstSlot.hm,
                          etaMinutesAtSelect: Math.max(0, firstSlot.minutesAway),
                          selectedAtMs: Date.now(),
                          stations: seq.stations,
                          targetStationIndex: seq.targetStationIndex,
                        });
                      };
                      return (
                        <div
                          key={row.key}
                          role={liveTrackingEnabled && firstSlot ? 'button' : undefined}
                          tabIndex={liveTrackingEnabled && firstSlot ? 0 : undefined}
                          onClick={liveTrackingEnabled && firstSlot ? startLrtTrack : undefined}
                          onKeyDown={
                            liveTrackingEnabled && firstSlot
                              ? (e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    startLrtTrack();
                                  }
                                }
                              : undefined
                          }
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 6,
                            padding: '6px 4px',
                            borderBottom: i === 0 ? 'none' : '1px solid #e2e8f0',
                            fontSize: 12,
                            fontWeight: 800,
                            background: isTrackingThis ? '#f5f3ff' : 'transparent',
                            cursor: liveTrackingEnabled && firstSlot ? 'pointer' : 'default',
                          }}
                        >
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div
                              title={formatLrtRowLabel(row.routeNo, row.platformId, row.destTc)}
                              style={{
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {formatLrtRowLabel(row.routeNo, row.platformId, row.destTc)}
                            </div>
                            {row.remark ? (
                              <span style={{ display: 'block', fontSize: 10, fontWeight: 700, color: '#b45309' }}>
                                {row.remark}
                              </span>
                            ) : null}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                            <span style={{ color: '#7c3aed', whiteSpace: 'nowrap', flexShrink: 0, fontSize: 11 }}>
                              {row.slots
                                .slice(0, 2)
                                .map((s) => `${s.hm}(${s.minutesAway}分)`)
                                .join(' / ')}
                            </span>
                            {liveTrackingEnabled && firstSlot && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  startLrtTrack();
                                }}
                                style={{
                                  border: `2px solid ${INK}`,
                                  background: isTrackingThis ? '#7c3aed' : '#fde68a',
                                  color: isTrackingThis ? '#fff' : INK,
                                  fontSize: 10,
                                  fontWeight: 800,
                                  padding: '2px 6px',
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                  flexShrink: 0,
                                }}
                              >
                                {isTrackingThis ? '追蹤中' : '追蹤'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )
                : filteredLrtSlots.length === 0 ? (
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#64748b' }}>此月台暫無即時班次</div>
                  ) : (
                    filteredLrtSlots.slice(0, 10).map((s, i) => {
                      const stationObj = HK_LRT_STATIONS.find((st) => String(st.id) === String(lrtStaId));
                      const trackId = `lrt-slot-${lrtStaId}-${s.platform || ''}-${s.destLabel || ''}-${s.hm}-${i}`;
                      const isTrackingThis = activeTrackedTrain?.id === trackId;
                      const startLrtSlotTrack = () => {
                        if (!liveTrackingEnabled) return;
                        const seq = buildLrtTrackingStations(undefined, String(lrtStaId), s.destLabel);
                        triggerTrackTrain({
                          id: trackId,
                          mode: 'lrt',
                          lineName: '輕鐵',
                          lineColor: '#7c3aed',
                          targetStationId: String(lrtStaId),
                          targetStationName: stationObj?.nameTc || String(lrtStaId),
                          destLabel: (s.destLabel || '').trim(),
                          platform: s.platform,
                          etaHm: s.hm,
                          etaMinutesAtSelect: Math.max(0, s.minutesAway),
                          selectedAtMs: Date.now(),
                          stations: seq.stations,
                          targetStationIndex: seq.targetStationIndex,
                        });
                      };
                      return (
                        <div
                          key={i}
                          role={liveTrackingEnabled ? 'button' : undefined}
                          tabIndex={liveTrackingEnabled ? 0 : undefined}
                          onClick={liveTrackingEnabled ? startLrtSlotTrack : undefined}
                          onKeyDown={
                            liveTrackingEnabled
                              ? (e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    startLrtSlotTrack();
                                  }
                                }
                              : undefined
                          }
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 6,
                            padding: '6px 4px',
                            borderBottom: i === 0 ? 'none' : '1px solid #e2e8f0',
                            fontSize: 12,
                            fontWeight: 800,
                            background: isTrackingThis ? '#f5f3ff' : 'transparent',
                            cursor: liveTrackingEnabled ? 'pointer' : 'default',
                          }}
                        >
                          <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {s.platform ? `${s.platform} ` : ''}
                            {formatDestDirection(s.destLabel)}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                            <span style={{ color: '#7c3aed', whiteSpace: 'nowrap', flexShrink: 0, fontSize: 11 }}>
                              {s.hm} ({s.minutesAway}分)
                            </span>
                            {liveTrackingEnabled && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  startLrtSlotTrack();
                                }}
                                style={{
                                  border: `2px solid ${INK}`,
                                  background: isTrackingThis ? '#7c3aed' : '#fde68a',
                                  color: isTrackingThis ? '#fff' : INK,
                                  fontSize: 10,
                                  fontWeight: 800,
                                  padding: '2px 6px',
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                  flexShrink: 0,
                                }}
                              >
                                {isTrackingThis ? '追蹤中' : '追蹤'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )
            )}
          </div>
        </div>
      )}

      {mode === 'bus' && selectedBusRoute ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <button
              type="button"
              onClick={() => setSelectedBusRoute(null)}
              style={{
                border: `2px solid ${INK}`,
                background: '#fff',
                color: INK,
                fontWeight: 900,
                fontSize: 12,
                padding: '5px 8px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              ← 返回列表
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <span
                style={{
                  border: `2px solid ${INK}`,
                  background: '#1d4ed8',
                  color: '#fff',
                  fontWeight: 900,
                  fontSize: 13,
                  padding: '2px 7px',
                  whiteSpace: 'nowrap',
                }}
              >
                {selectedBusRoute.route}
              </span>
              <span style={{ fontSize: 12, fontWeight: 900, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {selectedBusRoute.destTc && selectedBusRoute.destTc !== '未知方向'
                  ? formatDestDirection(selectedBusRoute.destTc)
                  : '方向未知'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setRouteDetailTick((v) => v + 1)}
              style={{
                border: `2px solid ${INK}`,
                background: '#fff',
                color: INK,
                fontWeight: 800,
                fontSize: 11,
                padding: '5px 7px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              重新整理
            </button>
          </div>

          <div style={{ border: `2px solid ${INK}`, background: '#fff', padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ fontSize: 13, fontWeight: 900, color: INK }}>
                {formatDisplayStopName(routeDetailBoardStop?.nameTc || selectedBusRoute.stopNameTc)}
                {(routeDetailBoardStop?.seq ?? selectedBusRoute.stopSeq)
                  ? `（第${routeDetailBoardStop?.seq ?? selectedBusRoute.stopSeq}站）`
                  : ''}
              </div>
              <span style={{ fontSize: 11, fontWeight: 800, color: '#64748b', whiteSpace: 'nowrap' }}>
                {selectedBusRoute.operator === 'kmb' ? '九巴' : '城巴'}
              </span>
            </div>
            {routeDetailAlightStop && (() => {
              const boardSeq =
                routeDetailBoardStop?.seq ??
                routeDetailStops.find((s) => s.stopId === routeDetailBoardStop?.stopId)?.seq ??
                selectedBusRoute.stopSeq ??
                0;
              const est = estimateBusLegArrival({
                boardSeq,
                alightSeq: routeDetailAlightStop.seq,
                boardEta: routeDetailSlots[0] || null,
                alightEta: routeDetailAlightSlots[0] || null,
                stops: routeDetailStops,
                routeEtaBySeq: routeDetailEtaBySeq,
              });
              if (!est) return null;
              return (
                <div
                  style={{
                    border: `1.5px solid #15803d`,
                    background: '#dcfce7',
                    padding: '6px 8px',
                    fontSize: 11,
                    fontWeight: 800,
                    color: '#14532d',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 4,
                  }}
                >
                  <span>
                    → {formatDisplayStopName(routeDetailAlightStop.nameTc)}（共 {est.stopsCount} 站）
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
                    約 {est.rideMinutes} 分鐘 · {est.arrivalHm} 到
                    {est.isEstimated && (
                      <span style={{ fontSize: 10, color: '#475569', background: '#fff', border: '1px solid #94a3b8', padding: '0 3px' }}>
                        估算
                      </span>
                    )}
                  </span>
                </div>
              );
            })()}
            {routeDetailEtaStatus === 'loading' && (
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>更新即時 ETA…</div>
            )}
            {routeDetailEtaStatus === 'unavailable' && (
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>暫無即時班次</div>
            )}
            {routeDetailSlots.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {routeDetailSlots.slice(0, 4).map((s, idx) => (
                  <span
                    key={idx}
                    style={{
                      border: `2px solid ${INK}`,
                      background: idx === 0 ? '#dbeafe' : '#f8fafc',
                      color: INK,
                      fontSize: 12,
                      fontWeight: 800,
                      padding: '4px 8px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {s.hm}（{s.isImmediate ? '即將' : `${s.minutesAway}分`}）
                  </span>
                ))}
              </div>
            )}
          </div>

          <div style={{ border: `2px solid ${INK}`, background: '#fff', padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 13, fontWeight: 900, color: INK }}>
              沿途站點（{formatDestDirection(selectedBusRoute.destTc)}）
            </div>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#64748b' }}>
              點擊站名切換上車站；於上車站之後點「設為落車」估算到達時間
            </div>
            {routeDetailStopsStatus === 'loading' && (
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>載入沿途站序…</div>
            )}
            {routeDetailStopsStatus === 'unavailable' && (
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>
                暫無完整站序資料（目前僅顯示此站實時 ETA）
              </div>
            )}
            {routeDetailStopsStatus === 'loaded' && routeDetailStops.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', maxHeight: 280, overflowY: 'auto' }}>
                {(() => {
                  const activeBoardId = routeDetailBoardStop?.stopId ?? selectedBusRoute.stopId;
                  const activeBoardSeq =
                    routeDetailBoardStop?.seq ??
                    routeDetailStops.find((s) => s.stopId === activeBoardId)?.seq ??
                    selectedBusRoute.stopSeq ??
                    0;
                  return routeDetailStops.map((st, idx) => {
                    const isBoard =
                      st.stopId === activeBoardId ||
                      (typeof activeBoardSeq === 'number' && activeBoardSeq > 0 && st.seq === activeBoardSeq);
                    const isAlight =
                      routeDetailAlightStop !== null &&
                      routeDetailAlightStop.stopId === st.stopId &&
                      routeDetailAlightStop.seq === st.seq;
                    const canSetAlight = activeBoardSeq > 0 && st.seq > activeBoardSeq;
                    return (
                      <div
                        key={`${st.stopId}-${st.seq}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                          padding: '5px 6px',
                          borderBottom: idx === routeDetailStops.length - 1 ? 'none' : '1px dashed #e2e8f0',
                          background: isBoard ? '#ffedd5' : isAlight ? '#dcfce7' : 'transparent',
                          fontSize: 12,
                          fontWeight: isBoard || isAlight ? 900 : 700,
                          color: INK,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setRouteDetailBoardStop({ stopId: st.stopId, nameTc: st.nameTc, seq: st.seq });
                            if (routeDetailAlightStop && st.seq >= routeDetailAlightStop.seq) {
                              setRouteDetailAlightStop(null);
                              setRouteDetailAlightSlots([]);
                            }
                          }}
                          title="點擊設為目前上車站"
                          style={{
                            flex: 1,
                            minWidth: 0,
                            background: 'transparent',
                            border: 'none',
                            padding: 0,
                            textAlign: 'left',
                            color: INK,
                            fontSize: 12,
                            fontWeight: isBoard || isAlight ? 900 : 700,
                            cursor: 'pointer',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {st.seq}. {formatDisplayStopName(st.nameTc)}
                        </button>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                          {isBoard && (
                            <span
                              style={{
                                background: ORANGE,
                                color: '#fff',
                                fontSize: 10,
                                fontWeight: 900,
                                padding: '1px 5px',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              目前上車站
                            </span>
                          )}
                          {isAlight && (
                            <button
                              type="button"
                              onClick={() => {
                                setRouteDetailAlightStop(null);
                                setRouteDetailAlightSlots([]);
                              }}
                              title="點擊取消目標落車站"
                              style={{
                                border: 'none',
                                background: '#15803d',
                                color: '#fff',
                                fontSize: 10,
                                fontWeight: 900,
                                padding: '1px 5px',
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              目標落車站 ×
                            </button>
                          )}
                          {!isBoard && !isAlight && canSetAlight && (
                            <button
                              type="button"
                              onClick={() =>
                                setRouteDetailAlightStop({ stopId: st.stopId, nameTc: st.nameTc, seq: st.seq })
                              }
                              style={{
                                border: `1px solid #15803d`,
                                background: '#fff',
                                color: '#15803d',
                                fontSize: 10,
                                fontWeight: 800,
                                padding: '1px 5px',
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              設為落車
                            </button>
                          )}
                        </span>
                      </div>
                    );
                  });
                })()}
              </div>
            )}
          </div>
        </div>
      ) : mode === 'bus' && selectedDirectBus ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <button
              type="button"
              onClick={() => setSelectedDirectBus(null)}
              style={{
                border: `2px solid ${INK}`,
                background: '#fff',
                color: INK,
                fontWeight: 900,
                fontSize: 12,
                padding: '5px 8px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              ← 返回列表
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <span
                style={{
                  border: `2px solid ${INK}`,
                  background: selectedDirectBus.operator === 'nlb' ? '#0f766e' : '#1d4ed8',
                  color: '#fff',
                  fontWeight: 900,
                  fontSize: 13,
                  padding: '2px 7px',
                  whiteSpace: 'nowrap',
                }}
              >
                {selectedDirectBus.route}
              </span>
              <span style={{ fontSize: 12, fontWeight: 900, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {selectedDirectBus.operatorLabel} · {formatDestDirection(selectedDirectBus.destTc)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setRouteDetailTick((v) => v + 1)}
              style={{
                border: `2px solid ${INK}`,
                background: '#fff',
                color: INK,
                fontWeight: 800,
                fontSize: 11,
                padding: '5px 7px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              重新整理
            </button>
          </div>

          <div style={{ border: `2px solid ${INK}`, background: '#fff', padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#475569' }}>
              {selectedDirectBus.origTc} → {selectedDirectBus.destTc}（{selectedDirectBus.operatorLabel}全線）
            </div>
            {directBusAlightIdx !== null && directBusStops[directBusStopIdx] && directBusStops[directBusAlightIdx] && (() => {
              const bStop = directBusStops[directBusStopIdx];
              const aStop = directBusStops[directBusAlightIdx];
              const est = estimateBusLegArrival({
                boardSeq: bStop.seq,
                alightSeq: aStop.seq,
                boardEta: directBusSlots[0] || null,
                alightEta: directBusAlightSlots[0] || null,
              });
              if (!est) return null;
              return (
                <div
                  style={{
                    border: `1.5px solid #15803d`,
                    background: '#dcfce7',
                    padding: '6px 8px',
                    fontSize: 11,
                    fontWeight: 800,
                    color: '#14532d',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 4,
                  }}
                >
                  <span>
                    → {formatDisplayStopName(aStop.nameTc)}（共 {est.stopsCount} 站）
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
                    約 {est.rideMinutes} 分鐘 · {est.arrivalHm} 到
                    {est.isEstimated && (
                      <span style={{ fontSize: 10, color: '#475569', background: '#fff', border: '1px solid #94a3b8', padding: '0 3px' }}>
                        估算
                      </span>
                    )}
                  </span>
                </div>
              );
            })()}
            {directBusEtaStatus === 'loading' && (
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>查詢所選站點實時 ETA…</div>
            )}
            {directBusEtaStatus === 'unavailable' && (
              <div style={{ fontSize: 12, fontWeight: 800, color: '#b45309' }}>
                暫無班次（已過尾班車／未有實時 ETA）
              </div>
            )}
            {directBusSlots.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {directBusSlots.slice(0, 4).map((s, idx) => (
                  <span
                    key={idx}
                    style={{
                      border: `2px solid ${INK}`,
                      background: idx === 0 ? '#dbeafe' : '#f8fafc',
                      color: INK,
                      fontSize: 12,
                      fontWeight: 800,
                      padding: '4px 8px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {s.hm}（{s.isImmediate ? '即將' : `${s.minutesAway}分`}）
                  </span>
                ))}
              </div>
            )}
          </div>

          <div style={{ border: `2px solid ${INK}`, background: '#fff', padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 13, fontWeight: 900, color: INK }}>沿途站點（點選切換上／落車站）</div>
            {directBusStopsStatus === 'loading' && (
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>載入沿途站序…</div>
            )}
            {directBusStopsStatus === 'unavailable' && (
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>
                暫無完整站序資料
              </div>
            )}
            {directBusStopsStatus === 'loaded' && directBusStops.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', maxHeight: 280, overflowY: 'auto' }}>
                {directBusStops.map((st, idx) => {
                  const isBoard = idx === directBusStopIdx;
                  const isAlight = idx === directBusAlightIdx;
                  const canSetAlight = idx > directBusStopIdx;
                  return (
                    <div
                      key={`${st.stopId}-${st.seq}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                        padding: '5px 6px',
                        borderBottom: idx === directBusStops.length - 1 ? 'none' : '1px dashed #e2e8f0',
                        background: isBoard ? '#ffedd5' : isAlight ? '#dcfce7' : 'transparent',
                        fontSize: 12,
                        fontWeight: isBoard || isAlight ? 900 : 700,
                        color: INK,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setDirectBusStopIdx(idx);
                          if (directBusAlightIdx !== null && idx >= directBusAlightIdx) {
                            setDirectBusAlightIdx(null);
                            setDirectBusAlightSlots([]);
                          }
                        }}
                        style={{
                          flex: 1,
                          minWidth: 0,
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          textAlign: 'left',
                          fontSize: 12,
                          fontWeight: isBoard || isAlight ? 900 : 700,
                          color: INK,
                          cursor: 'pointer',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {st.seq}. {formatDisplayStopName(st.nameTc)}
                      </button>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                        {isBoard && (
                          <span
                            style={{
                              background: ORANGE,
                              color: '#fff',
                              fontSize: 10,
                              fontWeight: 900,
                              padding: '1px 5px',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            目前上車站
                          </span>
                        )}
                        {isAlight && (
                          <button
                            type="button"
                            onClick={() => {
                              setDirectBusAlightIdx(null);
                              setDirectBusAlightSlots([]);
                            }}
                            style={{
                              border: 'none',
                              background: '#15803d',
                              color: '#fff',
                              fontSize: 10,
                              fontWeight: 900,
                              padding: '1px 5px',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            目標落車站 ×
                          </button>
                        )}
                        {!isBoard && !isAlight && canSetAlight && (
                          <button
                            type="button"
                            onClick={() => setDirectBusAlightIdx(idx)}
                            style={{
                              border: `1px solid #15803d`,
                              background: '#fff',
                              color: '#15803d',
                              fontSize: 10,
                              fontWeight: 800,
                              padding: '1px 5px',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            設為落車
                          </button>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : mode === 'bus' && (() => {
        const hasAnySearchMatch =
          busCandidates.length > 0 ||
          matchedRailAndTramStations.length > 0 ||
          directBusCards.length > 0 ||
          filteredBusRows.length > 0 ||
          filteredNlbNearbyRows.length > 0;
        const isSearchingLoading =
          (needDirectRouteFallback && directBusStatus === 'loading') ||
          (Boolean(busCenter) && status === 'loading');

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {/* 單一主搜尋框（統一支援路線號、巴士站、小巴／港鐵／輕鐵／電車站名與模糊關鍵字） */}
            <div style={{ display: 'flex', gap: 6, alignItems: 'stretch' }}>
              <input
                type="text"
                aria-label="搜尋站點或路線"
                value={busQuery}
                onChange={(e) => {
                  setBusQuery(e.target.value);
                  setSelectedBusStopId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && trimmedBusQuery) {
                    setRecentSearches(recordRecentArrivalSearch(trimmedBusQuery));
                  }
                }}
                placeholder="輸入路線號、站名或關鍵字（如：101、西隧轉車、大欖）"
                style={{
                  flex: 1,
                  minWidth: 0,
                  border: `2px solid ${INK}`,
                  background: '#fff',
                  padding: '8px 10px',
                  fontSize: 13,
                  fontWeight: 700,
                }}
              />
              {hasSearchKeyword && (
                <button
                  type="button"
                  aria-label="清除搜尋"
                  onClick={() => {
                    setBusQuery('');
                    setSelectedBusStopId(null);
                  }}
                  style={{
                    border: `2px solid ${INK}`,
                    background: '#fff',
                    color: INK,
                    fontSize: 12,
                    fontWeight: 900,
                    padding: '0 10px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  清除
                </button>
              )}
            </div>

            {/* 最近搜尋紀錄（5–8 筆，存於 localStorage） */}
            {recentSearches.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  flexWrap: 'nowrap',
                  overflowX: 'auto',
                  paddingBottom: 2,
                }}
              >
                <span style={{ fontSize: 11, fontWeight: 800, color: '#64748b', whiteSpace: 'nowrap', flexShrink: 0 }}>
                  最近搜尋：
                </span>
                {recentSearches.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setBusQuery(item);
                      setSelectedBusStopId(null);
                      setRecentSearches(recordRecentArrivalSearch(item));
                    }}
                    style={{
                      border: `1.5px solid ${INK}`,
                      background: '#fff',
                      color: INK,
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '2px 7px',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    {item}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    clearRecentArrivalSearches();
                    setRecentSearches([]);
                  }}
                  style={{
                    border: '1.5px solid #94a3b8',
                    background: '#f1f5f9',
                    color: '#475569',
                    fontSize: 11,
                    fontWeight: 800,
                    padding: '2px 6px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  [清除]
                </button>
              </div>
            )}

            {/* 嚴格區分：「搜尋模式」vs「附近 400m 清單」 */}
            {hasSearchKeyword ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {busCandidates.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {busCandidates.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handlePickBusCandidate(c)}
                        style={{
                          border: `2px solid ${busCenter?.name === c.name ? ORANGE : INK}`,
                          background: busCenter?.name === c.name ? '#ffedd5' : '#fff',
                          color: INK,
                          fontSize: 12,
                          fontWeight: 800,
                          padding: '4px 8px',
                          cursor: 'pointer',
                        }}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                )}

                {matchedRailAndTramStations.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {matchedRailAndTramStations.map((st) => (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() => {
                          setRecentSearches(recordRecentArrivalSearch(trimmedBusQuery));
                          if (st.mode === 'mtr' && st.lineCode && st.stationCode) {
                            setMode('mtr');
                            setMtrLineCode(st.lineCode);
                            setMtrStaCode(st.stationCode);
                            setMtrPlatform('ALL');
                          } else if (st.mode === 'lrt' && st.lrtId) {
                            setMode('lrt');
                            setLrtStaId(st.lrtId);
                            setLrtPlatform('ALL');
                          } else if (st.mode === 'tram' && st.tramName) {
                            setMode('tram');
                            setTramQuery(st.tramName);
                          }
                        }}
                        style={{
                          border: `2px solid ${INK}`,
                          background: '#fff',
                          color: INK,
                          fontSize: 11,
                          fontWeight: 800,
                          padding: '4px 8px',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <span
                          style={{
                            background: st.color,
                            color: '#fff',
                            padding: '0 4px',
                            fontSize: 10,
                            fontWeight: 900,
                          }}
                        >
                          {st.badge}
                        </span>
                        <span>{st.title}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div style={{ border: `2px solid ${INK}`, background: '#fff', padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {isSearchingLoading && !hasAnySearchMatch && (
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#64748b' }}>
                      正在搜尋全港「{trimmedBusQuery}」站點與路線…
                    </div>
                  )}

                  {!isSearchingLoading && !hasAnySearchMatch && (
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#64748b' }}>
                      找不到相關站點或路線
                    </div>
                  )}

                  {directBusCards.map((card) => (
                    <button
                      key={card.key}
                      type="button"
                      onClick={() => {
                        setRecentSearches(recordRecentArrivalSearch(card.route));
                        setSelectedDirectBus(card);
                      }}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        width: '100%',
                        border: 'none',
                        borderBottom: '1px solid #e2e8f0',
                        background: 'transparent',
                        padding: '7px 0',
                        textAlign: 'left',
                        cursor: 'pointer',
                        fontSize: 13,
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                          <strong style={{ color: card.operator === 'nlb' ? '#0f766e' : '#1d4ed8', textDecoration: 'underline' }}>
                            {card.route}
                          </strong>
                          <span
                            style={{
                              border: `1px solid ${INK}`,
                              background: card.operator === 'nlb' ? '#ccfbf1' : '#e0f2fe',
                              color: INK,
                              fontSize: 10,
                              fontWeight: 900,
                              padding: '0 4px',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {card.operatorLabel}
                          </span>
                          <span style={{ fontWeight: 800, fontSize: 12, color: '#334155' }}>
                            {formatDestDirection(card.destTc)}
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                          {card.origTc} → {card.destTc}（點擊揀站睇實時 ETA）
                        </div>
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 800, color: '#64748b', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        睇沿途站 ›
                      </span>
                    </button>
                  ))}

                  {filteredBusRows.slice(0, 20).map((row) => (
                    <div
                      key={row.key}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        padding: '6px 0',
                        borderBottom: '1px solid #e2e8f0',
                        fontSize: 13,
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <button
                          type="button"
                          onClick={() => {
                            setRecentSearches(recordRecentArrivalSearch(row.route));
                            setSelectedBusRoute(row);
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 4,
                            background: 'transparent',
                            border: 'none',
                            padding: 0,
                            textAlign: 'left',
                            cursor: 'pointer',
                            maxWidth: '100%',
                          }}
                        >
                          <strong style={{ color: '#1d4ed8', textDecoration: 'underline' }}>{row.route}</strong>
                          <span
                            style={{
                              border: `1px solid ${INK}`,
                              background: '#e0f2fe',
                              color: INK,
                              fontSize: 10,
                              fontWeight: 900,
                              padding: '0 4px',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {row.operator === 'kmb' ? '九巴' : '城巴'}
                          </span>
                          <span style={{ fontWeight: 800, fontSize: 12, color: '#334155' }}>
                            {formatDestDirection(row.destTc)}
                          </span>
                        </button>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 1 }}>
                          {formatDisplayStopName(row.stopNameTc)}
                        </div>
                      </div>
                      <span style={{ color: '#1d4ed8', fontWeight: 800, fontSize: 11, whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {row.slots.length > 0
                          ? row.slots.slice(0, 2).map((s) => `${s.hm}(${formatHonestMinutesAway(s)})`).join(' / ')
                          : '暫無班次'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : !busCenter ? (
              <div
                style={{
                  border: `2px solid ${INK}`,
                  background: '#fff',
                  padding: '16px 12px',
                  textAlign: 'center',
                  fontSize: 13,
                  fontWeight: 700,
                  color: '#475569',
                }}
              >
                請允許定位以查看附近站點，或直接輸入站名／路線號搜尋
              </div>
            ) : (
              <>
                {uniqueBusStops.length > 1 && (
                  <div
                    role="group"
                    aria-label="站頭快速切換"
                    style={{
                      display: 'flex',
                      flexWrap: 'nowrap',
                      gap: 6,
                      overflowX: 'auto',
                      paddingBottom: 2,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedBusStopId(null)}
                      style={{
                        border: `2px solid ${selectedBusStopId === null ? ORANGE : INK}`,
                        background: selectedBusStopId === null ? '#ffedd5' : '#fff',
                        color: INK,
                        fontSize: 11,
                        fontWeight: 800,
                        padding: '4px 8px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                      }}
                    >
                      全部站
                    </button>
                    {uniqueBusStops.map((st) => {
                      const active = selectedBusStopId === st.stopId;
                      return (
                        <button
                          key={st.stopId}
                          type="button"
                          title={st.chipLabel}
                          onClick={() => setSelectedBusStopId(st.stopId)}
                          style={{
                            border: `2px solid ${active ? ORANGE : INK}`,
                            background: active ? '#ffedd5' : '#fff',
                            color: INK,
                            fontSize: 11,
                            fontWeight: 800,
                            padding: '4px 8px',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                            maxWidth: 180,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {st.chipLabel}
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedBusStopMeta ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                      border: `2px solid ${ORANGE}`,
                      background: '#ffedd5',
                      padding: '5px 8px',
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  >
                    <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      已篩選站頭：{selectedBusStopMeta.chipLabel}（{filteredBusRows.length + filteredNlbNearbyRows.length} 線）
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedBusStopId(null)}
                      style={{
                        border: `1.5px solid ${INK}`,
                        background: '#fff',
                        color: INK,
                        fontSize: 11,
                        fontWeight: 900,
                        padding: '2px 6px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                      }}
                    >
                      睇全部附近站
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>
                      目前顯示：{busCenter.name} 附近 400m 巴士實時 ETA（共{' '}
                      {(onlyWithEta ? filteredBusRows.filter((r) => r.slots.length > 0) : filteredBusRows).length +
                        (onlyWithEta ? filteredNlbNearbyRows.filter((r) => r.slots.length > 0) : filteredNlbNearbyRows).length}{' '}
                      項）
                      {busLastUpdatedAt !== null ? ` · ${formatHmFromMs(busLastUpdatedAt)} 更新` : ''}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        aria-pressed={onlyWithEta}
                        onClick={() => setOnlyWithEta((v) => !v)}
                        style={{
                          border: `1.5px solid ${onlyWithEta ? ORANGE : INK}`,
                          background: onlyWithEta ? ORANGE : '#fff',
                          color: onlyWithEta ? '#fff' : INK,
                          fontSize: 11,
                          fontWeight: 800,
                          padding: '2px 6px',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        只看有班次
                      </button>
                      {isUsingLocation && (
                        <button
                          type="button"
                          onClick={handleClearLocation}
                          style={{
                            border: `1.5px solid ${INK}`,
                            background: '#fff',
                            color: INK,
                            fontSize: 11,
                            fontWeight: 900,
                            padding: '2px 6px',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          清除定位
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div style={{ border: `2px solid ${INK}`, background: '#fff', padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {status === 'loading' && <div style={{ fontSize: 13, fontWeight: 700, color: '#64748b' }}>載入即時 ETA…</div>}
                  {status === 'unavailable' && filteredNlbNearbyRows.length === 0 && (
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#64748b' }}>
                      暫無附近巴士實時班次
                    </div>
                  )}
                  {(onlyWithEta ? filteredBusRows.filter((r) => r.slots.length > 0) : filteredBusRows).slice(0, selectedBusStopId ? 50 : 20).map((row) => (
                  <div
                    key={row.key}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      padding: '6px 0',
                      borderBottom: '1px solid #e2e8f0',
                      fontSize: 13,
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <button
                        type="button"
                        onClick={() => setSelectedBusRoute(row)}
                        title="點擊查看沿途站點及實時 ETA"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 4,
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          textAlign: 'left',
                          cursor: 'pointer',
                          maxWidth: '100%',
                        }}
                      >
                        <strong style={{ color: '#1d4ed8', textDecoration: 'underline' }}>{row.route}</strong>
                        <span
                          style={{
                            border: `1px solid ${INK}`,
                            background: '#e0f2fe',
                            color: INK,
                            fontSize: 10,
                            fontWeight: 900,
                            padding: '0 3px',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          {row.operator === 'kmb' ? '九巴' : '城巴'}
                        </span>
                        <span
                          style={{
                            fontWeight: 800,
                            fontSize: 12,
                            color: '#334155',
                          }}
                        >
                          {row.destTc && row.destTc !== '未知方向'
                            ? formatDestDirection(row.destTc)
                            : '方向未知'}
                        </span>
                        <span aria-hidden="true" style={{ fontSize: 11, color: '#94a3b8', flexShrink: 0 }}>›</span>
                      </button>
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                        <button
                          type="button"
                          onClick={() => setSelectedBusStopId(row.stopId)}
                          title="點擊篩選此站頭所有路線"
                          style={{
                            background: 'transparent',
                            border: 'none',
                            padding: 0,
                            color: '#475569',
                            fontSize: 11,
                            fontWeight: 700,
                            textDecoration: 'underline',
                            cursor: 'pointer',
                          }}
                        >
                          {formatDisplayStopName(row.stopNameTc)}
                        </button>
                        {row.stopSeq ? ` · 第${row.stopSeq}站` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedBusRoute(row)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        padding: 0,
                        fontWeight: 800,
                        fontSize: 12,
                        color: row.slots.length > 0 ? INK : '#b45309',
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      {row.slots.length > 0
                        ? row.slots.slice(0, 2).map((s) => `${s.minutesAway}分`).join(' / ')
                        : row.statusText || '暫無班次'}
                    </button>
                  </div>
                ))}
                {(onlyWithEta ? filteredNlbNearbyRows.filter((r) => r.slots.length > 0) : filteredNlbNearbyRows).map((nlb) => (
                  <div
                    key={nlb.key}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      padding: '6px 0',
                      borderBottom: '1px solid #e2e8f0',
                      fontSize: 13,
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedDirectBus({
                            key: `nlb-${nlb.route.routeId}`,
                            operator: 'nlb',
                            operatorLabel: '嶼巴',
                            route: nlb.route.routeNo,
                            origTc: nlb.route.origTc,
                            destTc: nlb.route.destTc,
                            bound: 'outbound',
                            serviceType: '1',
                            nlbRouteId: nlb.route.routeId,
                          })
                        }
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          textAlign: 'left',
                          cursor: 'pointer',
                          maxWidth: '100%',
                        }}
                      >
                        <strong style={{ color: '#0f766e', textDecoration: 'underline' }}>{nlb.route.routeNo}</strong>
                        <span
                          style={{
                            border: `1px solid ${INK}`,
                            background: '#ccfbf1',
                            color: INK,
                            fontSize: 10,
                            fontWeight: 900,
                            padding: '0 3px',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          嶼巴 NLB
                        </span>
                        <span
                          style={{
                            fontWeight: 800,
                            fontSize: 12,
                            color: '#334155',
                          }}
                        >
                          {formatDestDirection(nlb.route.destTc)}
                        </span>
                        <span aria-hidden="true" style={{ fontSize: 11, color: '#94a3b8', flexShrink: 0 }}>›</span>
                      </button>
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                        {nlb.stop.nameTc}（約 {Math.round(nlb.distanceMeters)}m）
                      </div>
                    </div>
                    <span
                      style={{
                        fontWeight: 800,
                        fontSize: 12,
                        color: nlb.slots.length > 0 ? INK : '#b45309',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                      }}
                    >
                      {nlb.slots.length > 0
                        ? nlb.slots.slice(0, 2).map((s) => `${s.minutesAway}分`).join(' / ')
                        : '暫無班次'}
                    </span>
                  </div>
                ))}
                </div>
              </>
            )}
          </div>
        );
      })()}

      {mode === 'gmb' && selectedGmbDir ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <button
              type="button"
              onClick={() => setSelectedGmbDir(null)}
              style={{
                border: `2px solid ${INK}`,
                background: '#fff',
                color: INK,
                fontWeight: 900,
                fontSize: 12,
                padding: '5px 8px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              ← 返回列表
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <span
                style={{
                  border: `2px solid ${INK}`,
                  background: '#15803d',
                  color: '#fff',
                  fontWeight: 900,
                  fontSize: 13,
                  padding: '2px 7px',
                  whiteSpace: 'nowrap',
                }}
              >
                {selectedGmbDir.routeCode}
              </span>
              <span style={{ fontSize: 12, fontWeight: 900, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {GMB_REGION_LABEL_TC[selectedGmbDir.region]} · {formatDestDirection(selectedGmbDir.destTc)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setGmbTick((v) => v + 1)}
              style={{
                border: `2px solid ${INK}`,
                background: '#fff',
                color: INK,
                fontWeight: 800,
                fontSize: 11,
                padding: '5px 7px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              重新整理
            </button>
          </div>

          <div style={{ border: `2px solid ${INK}`, background: '#fff', padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#475569' }}>
              小巴（GMB）實時 ETA · 第 {selectedGmbStopSeq} 站
            </div>
            {gmbEtaStatus === 'loading' && (
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>查詢即時 ETA…</div>
            )}
            {gmbEtaStatus === 'unavailable' && (
              <div style={{ fontSize: 12, fontWeight: 800, color: '#b45309' }}>
                暫無班次（已過尾班車／未有實時 ETA）
              </div>
            )}
            {gmbEtaSlots.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {gmbEtaSlots.slice(0, 4).map((s, idx) => (
                  <span
                    key={idx}
                    style={{
                      border: `2px solid ${INK}`,
                      background: idx === 0 ? '#dcfce7' : '#f8fafc',
                      color: INK,
                      fontSize: 12,
                      fontWeight: 800,
                      padding: '4px 8px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {s.hm}（{s.isImmediate ? '即將' : `${s.minutesAway}分`}）
                  </span>
                ))}
              </div>
            )}
          </div>

          <div style={{ border: `2px solid ${INK}`, background: '#fff', padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 13, fontWeight: 900, color: INK }}>沿途站點（點選切換站頭）</div>
            {gmbStopsStatus === 'loading' && (
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>載入沿途站序…</div>
            )}
            {gmbStopsStatus === 'unavailable' && (
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>暫無完整站序資料</div>
            )}
            {gmbStopsStatus === 'loaded' && gmbStops.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', maxHeight: 280, overflowY: 'auto' }}>
                {gmbStops.map((st, idx) => {
                  const active = st.stopSeq === selectedGmbStopSeq;
                  return (
                    <button
                      key={`${st.stopId}-${st.stopSeq}`}
                      type="button"
                      onClick={() => setSelectedGmbStopSeq(st.stopSeq)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        width: '100%',
                        border: 'none',
                        borderBottom: idx === gmbStops.length - 1 ? 'none' : '1px dashed #e2e8f0',
                        background: active ? '#dcfce7' : 'transparent',
                        padding: '6px 6px',
                        textAlign: 'left',
                        fontSize: 12,
                        fontWeight: active ? 900 : 700,
                        color: INK,
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {st.stopSeq}. {st.nameTc}
                      </span>
                      {active && (
                        <span
                          style={{
                            background: '#15803d',
                            color: '#fff',
                            fontSize: 10,
                            fontWeight: 900,
                            padding: '1px 5px',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          查看中
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : mode === 'gmb' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setGmbSubmittedQuery(gmbQuery.trim().toUpperCase());
            }}
            style={{ display: 'flex', gap: 6 }}
          >
            <input
              type="text"
              value={gmbQuery}
              onChange={(e) => setGmbQuery(e.target.value)}
              placeholder="輸入綠小巴路線號（如：101M、89B、403）"
              style={{ flex: 1, minWidth: 0, border: `2px solid ${INK}`, background: '#fff', padding: '7px 10px', fontWeight: 700 }}
            />
            <button
              type="submit"
              style={{
                border: `2px solid ${INK}`,
                background: '#15803d',
                color: '#fff',
                fontWeight: 900,
                fontSize: 12,
                padding: '6px 12px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              查詢
            </button>
          </form>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#475569' }}>
            資料來源：香港政府專線小巴開放數據（GMB / data.etagmb.gov.hk）
          </div>
          <div style={{ border: `2px solid ${INK}`, background: '#fff', padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {gmbStatus === 'loading' && (
              <div style={{ fontSize: 13, fontWeight: 700, color: '#64748b' }}>查詢綠小巴路線…</div>
            )}
            {gmbStatus === 'unavailable' && (
              <div style={{ fontSize: 13, fontWeight: 700, color: '#b45309' }}>
                {gmbErrorMsg || '暫無此綠小巴路線資料'}
              </div>
            )}
            {gmbStatus === 'loaded' && gmbDirections.map((d) => (
              <button
                key={`${d.region}-${d.routeId}-${d.routeSeq}`}
                type="button"
                onClick={() => setSelectedGmbDir(d)}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  width: '100%',
                  border: 'none',
                  borderBottom: '1px solid #e2e8f0',
                  background: 'transparent',
                  padding: '7px 0',
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                    <strong style={{ color: '#15803d', textDecoration: 'underline' }}>{d.routeCode}</strong>
                    <span
                      style={{
                        border: `1px solid ${INK}`,
                        background: '#dcfce7',
                        color: INK,
                        fontSize: 10,
                        fontWeight: 900,
                        padding: '0 4px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {GMB_REGION_LABEL_TC[d.region]} GMB
                    </span>
                    <span style={{ fontWeight: 800, fontSize: 12, color: '#334155' }}>
                      {formatDestDirection(d.destTc)}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                    {d.origTc} → {d.destTc}
                    {d.descriptionTc ? ` · ${d.descriptionTc}` : ''}
                  </div>
                </div>
                <span style={{ fontSize: 11, fontWeight: 800, color: '#15803d', whiteSpace: 'nowrap', flexShrink: 0 }}>
                  沿途站 ›
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === 'tram' && (() => {
        const selectedTram = selectedTramStopId
          ? HK_TRAM_STOPS.find((s) => s.id === selectedTramStopId) ?? null
          : null;
        const dirList = selectedTram
          ? HK_TRAM_STOPS.filter((s) => s.direction === selectedTram.direction)
          : [];
        const selIdx = selectedTram ? dirList.findIndex((s) => s.id === selectedTram.id) : -1;
        const prevTram = selIdx > 0 ? dirList[selIdx - 1] : null;
        const nextTram = selIdx >= 0 && selIdx < dirList.length - 1 ? dirList[selIdx + 1] : null;
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#b45309' }}>
              參考班次：香港電車未接入即時 ETA API，點選站點可睇方向及相鄰站（不提供假到站時間）。
            </div>
            <input
              type="text"
              value={tramQuery}
              onChange={(e) => setTramQuery(e.target.value)}
              placeholder="篩選電車站名（例如：杜老誌道、銅鑼灣、中環）"
              style={{ border: `2px solid ${INK}`, background: '#fff', padding: '7px 10px', fontWeight: 700 }}
            />
            {selectedTram && (
              <div
                style={{
                  border: `2px solid #047857`,
                  background: '#ecfdf5',
                  padding: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  fontSize: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <div style={{ fontWeight: 900, fontSize: 14, color: INK }}>
                    {selectedTram.nameTc}（{selectedTram.dirLabelTc}）
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedTramStopId(null)}
                    style={{
                      border: `1.5px solid ${INK}`,
                      background: '#fff',
                      color: INK,
                      fontSize: 11,
                      fontWeight: 900,
                      padding: '2px 6px',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    收起
                  </button>
                </div>
                <div style={{ fontWeight: 700, color: '#065f46' }}>
                  方向：{selectedTram.dirLabelTc} · 地區：{selectedTram.districtTc}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontWeight: 700, color: '#334155' }}>
                  <span>上一站：{prevTram ? `${prevTram.nameTc}（${prevTram.dirLabelTc}）` : '總站／起點'}</span>
                  <span>下一站：{nextTram ? `${nextTram.nameTc}（${nextTram.dirLabelTc}）` : '總站／終點'}</span>
                </div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>
                  參考服務時間：每日約 05:15–00:00 · 平均約 4–8 分鐘一班（參考資料，非實時到站時間）
                </div>
              </div>
            )}
            <div style={{ border: `2px solid ${INK}`, background: '#fff', padding: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {filteredTramStops.map((s) => {
                const active = selectedTramStopId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedTramStopId(active ? null : s.id)}
                    style={{
                      border: `2px solid ${active ? '#047857' : INK}`,
                      background: active ? '#047857' : '#ecfdf5',
                      color: active ? '#fff' : INK,
                      padding: '4px 8px',
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {s.nameTc}（{s.dirLabelTc}）
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {mode === 'ferry' && (
        <div style={{ border: `2px solid ${INK}`, background: '#fff', padding: 12, fontSize: 13, fontWeight: 700, color: '#64748b' }}>
          渡輪參考班次：暫未接入即時數據 API（unavailable），敬請留意官方碼頭班次表。
        </div>
      )}
    </section>
  );
};

interface StopPickerCandidate {
  id: string;
  name: string;
  lat?: number;
  lng?: number;
  seq?: number;
  distMeters?: number;
  tag?: string;
}

interface StopPickerSheetProps {
  open: boolean;
  role: 'board' | 'alight';
  transitSegment: TripSegment | null;
  origin: TripPlace;
  destination: TripPlace;
  onSelectStop: (role: 'board' | 'alight', transitSegmentId: string, stop: TripStopRef) => void;
  onClose: () => void;
}

/**
 * 統一「上車站／落車站」選擇器（支援巴士、港鐵、輕鐵）：
 * - 上車站（board）：起點附近 800m 內、該路線有停靠嘅候選站（按距離排序）
 * - 落車站（alight）：所選上車站之後（seq > boardSeq），置頂最接近目的地 800m 內嘅 3–5 個站，
 *   下方提供「顯示全部沿線落車站（X 個）」折疊清單。
 */
export const StopPickerSheet: React.FC<StopPickerSheetProps> = ({
  open,
  role,
  transitSegment,
  origin,
  destination,
  onSelectStop,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [candidates, setCandidates] = useState<StopPickerCandidate[]>([]);
  const [emptyHint, setEmptyHint] = useState<string>('');

  const mode = useMemo(
    () => (transitSegment ? resolveSegmentTransitMode(transitSegment) : 'bus'),
    [transitSegment]
  );

  useEffect(() => {
    if (!open || !transitSegment) return;
    let cancelled = false;
    setCandidates([]);
    setEmptyHint('');

    const targetLat = role === 'board' ? origin.lat : destination.lat;
    const targetLng = role === 'board' ? origin.lng : destination.lng;

    const run = async () => {
      if (mode === 'bus' && transitSegment.busOperator === 'kmb' && transitSegment.busRoute) {
        setLoading(true);
        const list = await fetchKmbRouteStopsWithCoords(
          transitSegment.busRoute,
          transitSegment.busBound || 'outbound',
          '1'
        );
        if (cancelled) return;
        setLoading(false);
        if (list.length === 0) {
          setEmptyHint('暫無該路線沿線站點資料');
          return;
        }
        const boardSeq =
          transitSegment.boardStop?.seq ??
          (transitSegment.busStopId
            ? list.find((s) => s.stopId === transitSegment.busStopId)?.seq
            : undefined) ??
          0;
        const filtered =
          role === 'alight' && boardSeq > 0
            ? list.filter((s) => s.seq > boardSeq)
            : list;
        const mapped: StopPickerCandidate[] = filtered.map((s) => ({
          id: s.stopId,
          name: s.nameTc,
          lat: s.lat,
          lng: s.lng,
          seq: s.seq,
          distMeters:
            typeof targetLat === 'number' &&
            typeof targetLng === 'number' &&
            typeof s.lat === 'number' &&
            typeof s.lng === 'number'
              ? haversineMeters(targetLat, targetLng, s.lat, s.lng)
              : undefined,
          tag: `第${s.seq}站`,
        }));
        setCandidates(mapped);
        return;
      }

      if (mode === 'mtr') {
        const lineMeta = transitSegment.mtrLine
          ? HK_MTR_LINES.find((l) => l.code === transitSegment.mtrLine)
          : undefined;
        const stationPool = lineMeta
          ? lineMeta.stations.map((s, idx) => ({ line: lineMeta, sta: s, seq: idx + 1 }))
          : HK_MTR_LINES.flatMap((l) =>
              l.stations.map((s, idx) => ({ line: l, sta: s, seq: idx + 1 }))
            );
        const mapped: StopPickerCandidate[] = stationPool.map(({ line, sta, seq }) => {
          const coord = MTR_STATION_COORDS[sta.code];
          return {
            id: `${line.code}-${sta.code}`,
            name: `${sta.nameTc}港鐵站`,
            lat: coord?.lat,
            lng: coord?.lng,
            seq,
            distMeters:
              typeof targetLat === 'number' &&
              typeof targetLng === 'number' &&
              coord
                ? haversineMeters(targetLat, targetLng, coord.lat, coord.lng)
                : undefined,
            tag: line.nameTc,
          };
        });
        setCandidates(mapped);
        return;
      }

      if (mode === 'lrt') {
        const mapped: StopPickerCandidate[] = HK_LRT_STATIONS.map((s) => ({
          id: s.id,
          name: `${s.nameTc}輕鐵站`,
          lat: s.lat,
          lng: s.lon,
          distMeters:
            typeof targetLat === 'number' && typeof targetLng === 'number'
              ? haversineMeters(targetLat, targetLng, s.lat, s.lon)
              : undefined,
          tag: s.districtTc,
        }));
        if (role === 'alight') {
          const nearDest = mapped.filter((x) => (x.distMeters ?? 99999) <= 1500);
          if (nearDest.length === 0) {
            setEmptyHint('需轉乘港鐵／暫無直達（目的地 1.5km 內無輕鐵站）');
            return;
          }
          setCandidates(nearDest);
          return;
        }
        const nearOrig = mapped.filter((x) => (x.distMeters ?? 99999) <= 1500);
        if (nearOrig.length === 0) {
          setEmptyHint('起點 1.5km 內未有輕鐵站');
          return;
        }
        setCandidates(nearOrig);
        return;
      }

      setEmptyHint('請先選擇巴士、港鐵或輕鐵路線');
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [open, role, transitSegment?.id, transitSegment?.busRoute, transitSegment?.busBound, transitSegment?.busStopId, transitSegment?.mtrLine, transitSegment?.boardStop?.seq, mode, origin.lat, origin.lng, destination.lat, destination.lng]);

  const { pinned, rest } = useMemo(() => {
    if (candidates.length === 0) return { pinned: [] as StopPickerCandidate[], rest: [] as StopPickerCandidate[] };
    const byDist = [...candidates].sort(
      (a, b) => (a.distMeters ?? 999999) - (b.distMeters ?? 999999)
    );
    if (role === 'board') {
      const within800 = byDist.filter((x) => (x.distMeters ?? 999999) <= 800);
      const top = within800.length > 0 ? within800.slice(0, 6) : byDist.slice(0, 5);
      const topIds = new Set(top.map((x) => x.id));
      return { pinned: top, rest: candidates.filter((x) => !topIds.has(x.id)) };
    }
    const withinDest = byDist.filter((x) => (x.distMeters ?? 999999) <= 800);
    const top = withinDest.length > 0 ? withinDest.slice(0, 5) : byDist.slice(0, 3);
    const topIds = new Set(top.map((x) => x.id));
    return { pinned: top, rest: candidates.filter((x) => !topIds.has(x.id)) };
  }, [candidates, role]);

  if (!open || !transitSegment) return null;

  const renderBtn = (st: StopPickerCandidate, highlight: boolean) => {
    const activeId = role === 'board' ? transitSegment.boardStop?.id : transitSegment.alightStop?.id;
    const isActive = activeId === st.id;
    return (
      <button
        key={st.id}
        type="button"
        onClick={() => {
          const walkMinutes =
            typeof st.distMeters === 'number'
              ? Math.max(1, Math.min(30, Math.round(st.distMeters / 75)))
              : undefined;
          onSelectStop(role, transitSegment.id, {
            id: st.id,
            name: st.name,
            lat: st.lat,
            lng: st.lng,
            seq: st.seq,
            walkMinutes,
          });
          onClose();
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          width: '100%',
          border: `2px solid ${isActive ? ORANGE : highlight ? '#1d4ed8' : INK}`,
          background: isActive ? '#ffedd5' : '#fff',
          padding: '8px 10px',
          textAlign: 'left',
          cursor: 'pointer',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 900, fontSize: 13, color: INK }}>{st.name}</div>
          <div style={{ fontSize: 11, color: '#64748b' }}>
            {st.tag || ''}
            {typeof st.distMeters === 'number'
              ? ` · 距${role === 'board' ? '起點' : '目的地'}約 ${Math.round(st.distMeters)}m`
              : ''}
          </div>
        </div>
        {isActive && (
          <span style={{ fontSize: 12, fontWeight: 900, color: ORANGE, whiteSpace: 'nowrap' }}>
            ✓ 目前
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={role === 'board' ? '選擇上車站' : '選擇落車站'}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 75,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        background: 'rgba(0,0,0,0.68)',
        padding: 12,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 560,
          maxHeight: '80vh',
          overflowY: 'auto',
          border: `3px solid ${INK}`,
          background: CREAM,
          color: INK,
          boxShadow: '6px 6px 0 #000',
          padding: 14,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 900 }}>
              {role === 'board' ? '選擇上車站' : '選擇落車站'}
            </div>
            <div style={{ fontSize: 12, color: '#475569' }}>
              {transitSegment.label || TRANSIT_MODE_META[mode].label}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              border: `2px solid ${INK}`,
              background: '#fff',
              color: INK,
              fontWeight: 900,
              padding: '4px 10px',
              cursor: 'pointer',
            }}
          >
            關閉
          </button>
        </div>

        {loading && (
          <div style={{ fontSize: 13, fontWeight: 700, color: '#64748b' }}>載入沿線站點…</div>
        )}
        {!loading && emptyHint && (
          <div
            style={{
              border: `2px solid ${INK}`,
              background: '#fff',
              padding: 12,
              fontSize: 13,
              fontWeight: 800,
              color: '#b45309',
            }}
          >
            {emptyHint}
          </div>
        )}
        {!loading && pinned.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#15803d' }}>
              {role === 'board' ? '置頂推薦（起點附近）' : '置頂推薦（目的地附近）'}
            </div>
            {pinned.map((st) => renderBtn(st, true))}
          </div>
        )}
        {!loading && rest.length > 0 && (
          <details>
            <summary
              style={{
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 800,
                color: '#475569',
                padding: '4px 0',
              }}
            >
              顯示全部沿線{role === 'board' ? '上車站' : '落車站'}（{rest.length} 個）
            </summary>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
              {rest.map((st) => renderBtn(st, false))}
            </div>
          </details>
        )}
      </div>
    </div>
  );
};

interface EnRouteStopsTimelineProps {
  segment: TripSegment;
  destination: TripPlace;
  currentStopIdx: number;
  onStopsLoaded?: (stops: EnRouteStopItem[]) => void;
  onSelectStopIndex: (idx: number, remainingMinutes: number) => void;
}

export const EnRouteStopsTimeline: React.FC<EnRouteStopsTimelineProps> = ({
  segment,
  destination,
  currentStopIdx,
  onStopsLoaded,
  onSelectStopIndex,
}) => {
  const fallbackStops = useMemo<EnRouteStopItem[]>(() => {
    const fromName = segment.boardStop?.name || segment.from.title || '上車站';
    const toName = segment.alightStop?.name || segment.to.title || destination.title || '落車站';
    return [
      {
        id: segment.boardStop?.id || segment.busStopId || 'origin-stop',
        name: fromName,
        seq: segment.boardStop?.seq,
        lat: segment.boardStop?.lat ?? segment.from.lat,
        lng: segment.boardStop?.lng ?? segment.from.lng,
      },
      {
        id: segment.alightStop?.id || 'dest-stop',
        name: toName,
        seq: segment.alightStop?.seq,
        lat: segment.alightStop?.lat ?? segment.to.lat ?? destination.lat,
        lng: segment.alightStop?.lng ?? segment.to.lng ?? destination.lng,
      },
    ];
  }, [
    segment.boardStop?.id,
    segment.boardStop?.name,
    segment.boardStop?.seq,
    segment.boardStop?.lat,
    segment.boardStop?.lng,
    segment.busStopId,
    segment.from.title,
    segment.from.lat,
    segment.from.lng,
    segment.alightStop?.id,
    segment.alightStop?.name,
    segment.alightStop?.seq,
    segment.alightStop?.lat,
    segment.alightStop?.lng,
    segment.to.title,
    segment.to.lat,
    segment.to.lng,
    destination.title,
    destination.lat,
    destination.lng,
  ]);

  const [stops, setStops] = useState<EnRouteStopItem[]>(fallbackStops);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setStops(fallbackStops);
    onStopsLoaded?.(fallbackStops);
  }, [fallbackStops]);

  useEffect(() => {
    let cancelled = false;

    const loadStops = async () => {
      if (segment.busOperator === 'kmb' && segment.busRoute) {
        setLoading(true);
        try {
          const raw = await fetchKmbRouteStopsWithCoords(
            segment.busRoute,
            segment.busBound || 'outbound',
            '1'
          );
          if (cancelled || raw.length === 0) return;

          let boardIdx = -1;
          if (segment.boardStop?.id || segment.busStopId) {
            const bid = segment.boardStop?.id || segment.busStopId;
            boardIdx = raw.findIndex((s) => s.stopId === bid);
          }
          if (boardIdx < 0 && typeof segment.boardStop?.seq === 'number') {
            boardIdx = raw.findIndex((s) => s.seq === segment.boardStop?.seq);
          }
          if (boardIdx < 0 && typeof segment.from.lat === 'number' && typeof segment.from.lng === 'number') {
            let bestDist = Infinity;
            for (let i = 0; i < raw.length; i += 1) {
              const s = raw[i];
              if (typeof s.lat !== 'number' || typeof s.lng !== 'number') continue;
              const d = haversineDistanceMeters(segment.from.lat, segment.from.lng, s.lat, s.lng);
              if (d < bestDist) {
                bestDist = d;
                boardIdx = i;
              }
            }
          }
          if (boardIdx < 0) boardIdx = 0;

          let alightIdx = -1;
          if (segment.alightStop?.id) {
            alightIdx = raw.findIndex((s, i) => i >= boardIdx && s.stopId === segment.alightStop?.id);
          }
          if (alightIdx < 0 && typeof segment.alightStop?.seq === 'number') {
            alightIdx = raw.findIndex((s, i) => i >= boardIdx && s.seq === segment.alightStop?.seq);
          }
          const destLat = segment.alightStop?.lat ?? segment.to.lat ?? destination.lat;
          const destLng = segment.alightStop?.lng ?? segment.to.lng ?? destination.lng;
          if (alightIdx < 0 && typeof destLat === 'number' && typeof destLng === 'number') {
            let bestDist = Infinity;
            for (let i = boardIdx; i < raw.length; i += 1) {
              const s = raw[i];
              if (typeof s.lat !== 'number' || typeof s.lng !== 'number') continue;
              const d = haversineDistanceMeters(destLat, destLng, s.lat, s.lng);
              if (d < bestDist) {
                bestDist = d;
                alightIdx = i;
              }
            }
          }
          if (alightIdx <= boardIdx) {
            alightIdx = Math.min(raw.length - 1, Math.max(boardIdx + 1, raw.length - 1));
          }

          const sliced = raw.slice(boardIdx, alightIdx + 1).map((s) => ({
            id: s.stopId,
            name: s.nameTc,
            seq: s.seq,
            lat: s.lat,
            lng: s.lng,
          }));
          if (sliced.length >= 2) {
            setStops(sliced);
            onStopsLoaded?.(sliced);
          }
        } catch {
          // Keep fallbackStops
        } finally {
          if (!cancelled) setLoading(false);
        }
        return;
      }

      if (segment.mtrLine) {
        const line = HK_MTR_LINES.find((l) => l.code === segment.mtrLine);
        if (!line) return;
        const fromText = segment.boardStop?.name || segment.from.title || '';
        const toText = segment.alightStop?.name || segment.to.title || destination.title || '';
        let iFrom = segment.mtrStation
          ? line.stations.findIndex((s) => s.code === segment.mtrStation)
          : -1;
        if (iFrom < 0) {
          iFrom = line.stations.findIndex((s) => fromText.includes(s.nameTc));
        }
        const iTo = line.stations.findIndex((s) => toText.includes(s.nameTc));
        if (iFrom >= 0 && iTo >= 0 && iFrom !== iTo) {
          const step = iTo > iFrom ? 1 : -1;
          const seqList: EnRouteStopItem[] = [];
          for (let i = iFrom; step > 0 ? i <= iTo : i >= iTo; i += step) {
            const sta = line.stations[i];
            const coord = MTR_STATION_COORDS[sta.code];
            seqList.push({
              id: `${line.code}-${sta.code}`,
              name: `${sta.nameTc}港鐵站`,
              seq: seqList.length + 1,
              lat: coord?.lat,
              lng: coord?.lng,
            });
          }
          if (seqList.length >= 2) {
            setStops(seqList);
            onStopsLoaded?.(seqList);
          }
        }
      }
    };

    void loadStops();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    segment.id,
    segment.busOperator,
    segment.busRoute,
    segment.busBound,
    segment.busStopId,
    segment.boardStop?.id,
    segment.alightStop?.id,
    segment.mtrLine,
    segment.mtrStation,
  ]);

  const safeIdx = Math.max(0, Math.min(stops.length - 1, currentStopIdx));
  const remainingStopsCount = Math.max(0, stops.length - 1 - safeIdx);
  const baselineMinutes = Math.max(1, segment.originalDurationMin ?? segment.minutes ?? 1);

  return (
    <section
      aria-label="沿途站點進度清單"
      style={{
        border: `2px solid ${INK}`,
        background: '#fff',
        color: INK,
        padding: 12,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 900 }}>沿途站點進度</h2>
        <span
          style={{
            border: `2px solid ${INK}`,
            background: '#fde68a',
            color: INK,
            fontSize: 11,
            fontWeight: 900,
            padding: '2px 7px',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          {remainingStopsCount === 0 ? '即將落車' : `仲有 ${remainingStopsCount} 站`}
        </span>
      </div>

      <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>
        點擊任何站點可手動標記已過／目前位置，即時重算剩餘車程
        {loading ? ' · 載入中…' : ''}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {stops.map((st, idx) => {
          const isPassed = idx < safeIdx;
          const isCurrent = idx === safeIdx;
          const isDest = idx === stops.length - 1;
          const isLast = idx === stops.length - 1;
          const seqLabel = typeof st.seq === 'number' ? `${st.seq}. ` : `${idx + 1}. `;

          return (
            <button
              key={`${st.id}-${idx}`}
              type="button"
              onClick={() => {
                const { remainingMinutes } = computeRemainingMinutesByStopIndex(
                  baselineMinutes,
                  stops.length,
                  idx
                );
                onSelectStopIndex(idx, remainingMinutes);
              }}
              style={{
                display: 'flex',
                alignItems: 'stretch',
                gap: 10,
                width: '100%',
                border: 'none',
                borderBottom: isLast ? 'none' : '1px dashed #e2e8f0',
                background: isCurrent ? '#fff7ed' : 'transparent',
                padding: '7px 6px',
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              {/* 直向時間軸點線 */}
              <div
                style={{
                  width: 18,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  flexShrink: 0,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 14,
                    height: 14,
                    border: `2px solid ${INK}`,
                    background: isCurrent
                      ? ORANGE
                      : isPassed
                        ? '#cbd5e1'
                        : isDest
                          ? '#15803d'
                          : '#fff',
                    color: isPassed ? '#475569' : '#fff',
                    fontSize: 9,
                    fontWeight: 900,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: 2,
                  }}
                >
                  {isPassed ? '✓' : isCurrent ? '▶' : ''}
                </span>
                {!isLast && (
                  <span
                    aria-hidden="true"
                    style={{
                      width: 2,
                      flex: 1,
                      minHeight: 12,
                      background: isPassed ? '#94a3b8' : INK,
                      marginTop: 2,
                    }}
                  />
                )}
              </div>

              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                }}
              >
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: isCurrent || isDest ? 900 : 700,
                    color: isPassed ? '#94a3b8' : INK,
                    textDecoration: isPassed ? 'line-through' : 'none',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {seqLabel}
                  {st.name}
                </span>

                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                  {isCurrent && (
                    <span
                      style={{
                        background: ORANGE,
                        color: '#fff',
                        fontSize: 10,
                        fontWeight: 900,
                        padding: '1px 5px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      目前／下一站
                    </span>
                  )}
                  {isDest && (
                    <span
                      style={{
                        border: `1.5px solid #15803d`,
                        background: '#dcfce7',
                        color: '#166534',
                        fontSize: 10,
                        fontWeight: 900,
                        padding: '1px 5px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      落車站
                    </span>
                  )}
                  {isPassed && !isCurrent && (
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        color: '#94a3b8',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      已過站
                    </span>
                  )}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
