import { HK_MTR_LINES } from './hkTransitApi';
import { HK_LRT_SEQUENCES, LRT_STATION_BY_ID } from './hkLrtTramData';

export const LIVE_TRACKING_STORAGE_KEY = 'hk_transit_live_tracking_enabled_v1';

export type TrackableRailMode = 'mtr' | 'lrt';

export interface TrackingStationNode {
  id: string;
  nameTc: string;
}

export interface TrackedTrainTarget {
  id: string;
  mode: TrackableRailMode;
  lineCode?: string;
  lineName: string;
  lineColor: string;
  routeNo?: string;
  targetStationId: string;
  targetStationName: string;
  destLabel: string;
  platform?: string;
  etaHm: string;
  etaMinutesAtSelect: number;
  selectedAtMs: number;
  stations: TrackingStationNode[];
  targetStationIndex: number;
}

export interface TrackedTrainPosition {
  remainingMinutes: number;
  stopsAway: number;
  positionIndex: number;
  progressPct: number;
  currentStationName: string;
  nextStationName: string;
  arrived: boolean;
  statusLabel: string;
}

export function readLiveTrackingEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(LIVE_TRACKING_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveLiveTrackingEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LIVE_TRACKING_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage write error
  }
}

function cleanDestName(raw?: string): string {
  return (raw || '')
    .trim()
    .replace(/^往\s*/, '')
    .replace(/\s+/g, '');
}

/**
 * 根據港鐵路線、目前車站與行車終點方向，截取「左 → 右」駛向目前車站嘅站點序列。
 * 只讀取既有 HK_MTR_LINES 靜態資料，不改動任何 API 或核心結構。
 */
export function buildMtrTrackingStations(
  lineCode: string,
  stationCode: string,
  destLabel?: string,
  maxBefore = 5
): { stations: TrackingStationNode[]; targetStationIndex: number } {
  const line = HK_MTR_LINES.find((l) => l.code === lineCode);
  if (!line || line.stations.length === 0) {
    return {
      stations: [{ id: stationCode, nameTc: stationCode }],
      targetStationIndex: 0,
    };
  }

  const rawIdx = line.stations.findIndex((s) => s.code === stationCode);
  if (rawIdx < 0) {
    return {
      stations: [{ id: stationCode, nameTc: stationCode }],
      targetStationIndex: 0,
    };
  }

  const cleanedDest = cleanDestName(destLabel);
  let ordered = [...line.stations];
  if (cleanedDest) {
    const destIdx = ordered.findIndex(
      (s) =>
        s.nameTc === cleanedDest ||
        cleanedDest.includes(s.nameTc) ||
        s.nameTc.includes(cleanedDest)
    );
    if (destIdx >= 0 && destIdx < rawIdx) {
      ordered.reverse();
    }
  }

  const idx = ordered.findIndex((s) => s.code === stationCode);
  const start = Math.max(0, idx - maxBefore);
  const end = Math.min(ordered.length, idx + 2);
  const slice = ordered.slice(start, end).map((s) => ({
    id: s.code,
    nameTc: s.nameTc,
  }));

  return {
    stations: slice,
    targetStationIndex: Math.max(0, idx - start),
  };
}

/**
 * 根據輕鐵路線號、目前站 ID 與終點站名，由既有 HK_LRT_SEQUENCES 截取駛向目前車站嘅站點序列。
 */
export function buildLrtTrackingStations(
  routeNo: string | undefined,
  stationId: string,
  destLabel?: string,
  maxBefore = 5
): { stations: TrackingStationNode[]; targetStationIndex: number } {
  const sid = String(stationId).trim();
  const fallbackName = LRT_STATION_BY_ID[sid]?.nameTc || sid;
  const fallback: { stations: TrackingStationNode[]; targetStationIndex: number } = {
    stations: [{ id: sid, nameTc: fallbackName }],
    targetStationIndex: 0,
  };

  const rNo = (routeNo || '').trim().toUpperCase();
  if (!rNo) return fallback;

  const cleanedDest = cleanDestName(destLabel);
  const candidateKeys = Object.keys(HK_LRT_SEQUENCES).filter((k) =>
    k.toUpperCase().startsWith(`${rNo}_`)
  );
  if (candidateKeys.length === 0) return fallback;

  let chosenSeq: string[] | null = null;
  let chosenIdx = -1;

  for (const key of candidateKeys) {
    const seq = HK_LRT_SEQUENCES[key];
    const idx = seq.indexOf(sid);
    if (idx < 0) continue;

    if (cleanedDest) {
      const destIdx = seq.findIndex((id) => {
        const name = cleanDestName(LRT_STATION_BY_ID[id]?.nameTc);
        return Boolean(name && (name === cleanedDest || cleanedDest.includes(name) || name.includes(cleanedDest)));
      });
      // Prefer sequence where destination lies ahead of current station (or is the terminal)
      if (destIdx >= idx) {
        chosenSeq = seq;
        chosenIdx = idx;
        break;
      }
      // Circular lines may list destination at index 0
      if (destIdx === 0 && idx > 0 && !chosenSeq) {
        chosenSeq = seq;
        chosenIdx = idx;
        continue;
      }
    }

    if (!chosenSeq) {
      chosenSeq = seq;
      chosenIdx = idx;
    }
  }

  if (!chosenSeq || chosenIdx < 0) return fallback;

  const start = Math.max(0, chosenIdx - maxBefore);
  const end = Math.min(chosenSeq.length, chosenIdx + 2);
  const slice = chosenSeq.slice(start, end).map((id) => ({
    id,
    nameTc: LRT_STATION_BY_ID[id]?.nameTc || id,
  }));

  return {
    stations: slice,
    targetStationIndex: Math.max(0, chosenIdx - start),
  };
}

/**
 * 根據所選列車嘅 ETA 倒數，純前端計算列車喺橫向綫路圖上嘅當前所在站點與進度百分比。
 */
export function estimateTrackedTrainPosition(
  target: TrackedTrainTarget,
  nowMs: number
): TrackedTrainPosition {
  const avgMinPerStop = target.mode === 'mtr' ? 2.2 : 1.8;
  const elapsedMin = Math.max(0, (nowMs - target.selectedAtMs) / 60_000);
  const remainingMinutes = Math.max(0, target.etaMinutesAtSelect - elapsedMin);

  const totalNodes = Math.max(1, target.stations.length);
  const clampedTargetIdx = Math.max(0, Math.min(totalNodes - 1, target.targetStationIndex));

  const rawStopsAway = remainingMinutes / avgMinPerStop;
  const boundedStopsAway = Math.max(0, Math.min(clampedTargetIdx, rawStopsAway));
  const positionIndex = Math.max(0, Math.min(clampedTargetIdx, clampedTargetIdx - boundedStopsAway));

  const maxSpan = Math.max(1, totalNodes - 1);
  const progressPct = totalNodes <= 1 ? 100 : Math.max(0, Math.min(100, (positionIndex / maxSpan) * 100));

  const roundedStopsAway = Math.ceil(boundedStopsAway - 0.15);
  const floorIdx = Math.max(0, Math.min(totalNodes - 1, Math.floor(positionIndex)));
  const ceilIdx = Math.max(0, Math.min(totalNodes - 1, Math.min(clampedTargetIdx, floorIdx + 1)));

  const currentStationName = target.stations[floorIdx]?.nameTc || target.targetStationName;
  const nextStationName = target.stations[ceilIdx]?.nameTc || target.targetStationName;
  const arrived = remainingMinutes <= 0.4;

  let statusLabel: string;
  if (arrived) {
    statusLabel = `即將到達 ${target.targetStationName}`;
  } else if (roundedStopsAway <= 1) {
    statusLabel = `就快到達 · 約 ${Math.ceil(remainingMinutes)} 分鐘`;
  } else {
    statusLabel = `距離約 ${roundedStopsAway} 站 · 約 ${Math.ceil(remainingMinutes)} 分鐘`;
  }

  return {
    remainingMinutes,
    stopsAway: Math.max(0, roundedStopsAway),
    positionIndex,
    progressPct,
    currentStationName,
    nextStationName,
    arrived,
    statusLabel,
  };
}
