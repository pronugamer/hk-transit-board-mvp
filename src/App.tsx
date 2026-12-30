import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, ExternalLink, MapPin, RefreshCw, Search } from 'lucide-react';
import {
  fetchOnlineHkLocationCandidatesResult,
  searchLocalHkLocationCandidates,
  type HkLocationCandidate,
} from './utils/hkLocations';
import {
  fetchBusStopEta,
  fetchNearbyBusBoardRoutes,
  type NearbyBusBoardRow,
} from './utils/hkTransitApi';
import {
  TRIP_SEGMENT_KIND_META,
  defaultSegmentsForMode,
  formatFare,
  isTripSegmentUnassigned,
  readLastTripRoute,
  readSavedTripRoutes,
  recordRecentTripRoute,
  resetSegmentForModeSwitch,
  sanitizeTripSegments,
  saveLastTripRoute,
  segmentFare,
  tripTotals,
  type SavedTripRoute,
  type TripPlace,
  type TripSegment,
  type TripStopRef,
} from './utils/tripBoard';
import {
  EnRouteStopsTimeline,
  SegmentModePickerSheet,
  StationArrivalBoard,
  StopPickerSheet,
  TRANSIT_MODE_META,
  estimateRemainingMinutesFromGps,
  formatLiveCountdownLabel,
  resolveSegmentTransitMode,
  resolveTransitSearchAnchor,
  syncAdjacentWalkSegments,
  type EnRouteStopItem,
  type TransitModeKey,
} from './components/TransitBoardExtras';
import { resolveLiveBusRouteMeta } from './utils/hkRouteMatcher';
import { fetchWalkEta } from './utils/walkEta';
import { LiveTrainTrackerBar } from './components/LiveTrainTrackerBar';
import { SpecialTrafficPanel } from './components/SpecialTrafficPanel';
import {
  readLiveTrackingEnabled,
  saveLiveTrackingEnabled,
  type TrackedTrainTarget,
} from './utils/liveTrainTracking';

type Screen = 'setup' | 'custom' | 'live';
type SameStopState = 'idle' | 'loading' | 'live' | 'unavailable';

const DEFAULT_ORIGIN: TripPlace = {
  title: '旺角',
  actualLocation: '旺角',
  district: '油尖旺區',
  lat: 22.3193,
  lng: 114.1694,
  verified: true,
};

const DEFAULT_DEST: TripPlace = {
  title: '中環',
  actualLocation: '中環',
  district: '中西區',
  lat: 22.2819,
  lng: 114.1589,
  verified: true,
};

function PlaceSearchInput({
  label,
  value,
  onSelect,
}: {
  label: string;
  value: TripPlace;
  onSelect: (place: TripPlace) => void;
}) {
  const [query, setQuery] = useState(value.title);
  const [open, setOpen] = useState(false);
  const [onlineCandidates, setOnlineCandidates] = useState<HkLocationCandidate[]>([]);

  useEffect(() => {
    setQuery(value.title);
  }, [value.title]);

  const localCandidates = useMemo(
    () => (open ? searchLocalHkLocationCandidates(query, 6) : []),
    [open, query]
  );

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setOnlineCandidates([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetchOnlineHkLocationCandidatesResult(query, controller.signal)
        .then((res) => {
          if (!controller.signal.aborted) {
            setOnlineCandidates(res.candidates.slice(0, 5));
          }
        })
        .catch(() => undefined);
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  const candidates = useMemo(() => {
    const seen = new Set<string>();
    const out: HkLocationCandidate[] = [];
    for (const c of [...localCandidates, ...onlineCandidates]) {
      const k = c.name.trim();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(c);
    }
    return out.slice(0, 8);
  }, [localCandidates, onlineCandidates]);

  const pick = (c: HkLocationCandidate) => {
    onSelect({
      title: c.name,
      actualLocation: c.name,
      district: c.district,
      lat: c.lat,
      lng: c.lng,
      verified: c.verified,
    });
    setQuery(c.name);
    setOpen(false);
  };

  return (
    <div style={{ position: 'relative', flex: 1 }}>
      <label className="muted" style={{ fontWeight: 700, display: 'block', marginBottom: 4 }}>
        <MapPin size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
        {label}
      </label>
      <div style={{ display: 'flex', gap: 6 }}>
        <input
          className="input"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="搜尋香港地點（支援簡繁／MTR／別名）"
        />
        <button
          type="button"
          className="btn"
          aria-label={`搜尋${label}`}
          onClick={() => setOpen((v) => !v)}
        >
          <Search size={14} />
        </button>
      </div>
      {open && candidates.length > 0 && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: '100%',
            zIndex: 20,
            background: '#fff',
            border: '2px solid #141b34',
            boxShadow: '4px 4px 0 #000',
            maxHeight: 220,
            overflowY: 'auto',
          }}
        >
          {candidates.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => pick(c)}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                border: 'none',
                borderBottom: '1px solid #e2e8f0',
                background: '#fff',
                padding: '8px 10px',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontWeight: 800, fontSize: 13, color: '#141b34' }}>{c.name}</div>
              <div className="muted">
                {c.district} · {c.subtitle}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export const App: React.FC = () => {
  const [origin, setOrigin] = useState<TripPlace>(DEFAULT_ORIGIN);
  const [destination, setDestination] = useState<TripPlace>(DEFAULT_DEST);
  const [segments, setSegments] = useState<TripSegment[]>(() =>
    defaultSegmentsForMode('transit', DEFAULT_ORIGIN, DEFAULT_DEST)
  );
  const [screen, setScreen] = useState<Screen>('setup');
  const [arrivalBoardOpen, setArrivalBoardOpen] = useState(false);
  const [trafficOpen, setTrafficOpen] = useState(false);
  const [liveTrackingEnabled, setLiveTrackingEnabled] = useState<boolean>(() =>
    readLiveTrackingEnabled()
  );
  const [trackedTrain, setTrackedTrain] = useState<TrackedTrainTarget | null>(null);
  const [boardThemeId, setBoardThemeId] = useState<'classic-street' | 'cyberpunk-16bit'>(() => {
    if (typeof window === 'undefined') return 'classic-street';
    try {
      return window.localStorage.getItem('hk_transit_board_theme_v1') === 'cyberpunk-16bit'
        ? 'cyberpunk-16bit'
        : 'classic-street';
    } catch {
      return 'classic-street';
    }
  });
  const toggleBoardTheme = useCallback(() => {
    setBoardThemeId((prev) => {
      const next = prev === 'cyberpunk-16bit' ? 'classic-street' : 'cyberpunk-16bit';
      try {
        window.localStorage.setItem('hk_transit_board_theme_v1', next);
      } catch {
        // ignore storage error
      }
      return next;
    });
  }, []);
  const handleToggleLiveTracking = useCallback((enabled: boolean) => {
    setLiveTrackingEnabled(enabled);
    saveLiveTrackingEnabled(enabled);
    if (!enabled) setTrackedTrain(null);
  }, []);
  const [modePickerSegmentId, setModePickerSegmentId] = useState<string | null>(null);
  const [stopPicker, setStopPicker] = useState<{
    role: 'board' | 'alight';
    transitSegmentId: string;
  } | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [sameStopState, setSameStopState] = useState<SameStopState>('idle');
  const [sameStopRows, setSameStopRows] = useState<NearbyBusBoardRow[]>([]);
  const [selectedEtaText, setSelectedEtaText] = useState<string>('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [lastEtaUpdatedAt, setLastEtaUpdatedAt] = useState<number | null>(null);
  const [etaFetchFailed, setEtaFetchFailed] = useState(false);
  const [liveNowMs, setLiveNowMs] = useState(() => Date.now());
  const [gpsUpdating, setGpsUpdating] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<{ text: string; isError: boolean } | null>(null);
  const [enRouteStopIdx, setEnRouteStopIdx] = useState(0);
  const enRouteStopsRef = React.useRef<EnRouteStopItem[]>([]);
  const [savedRoutes, setSavedRoutes] = useState<SavedTripRoute[]>(() => readSavedTripRoutes());
  const [lastRoute, setLastRoute] = useState<SavedTripRoute | null>(() => readLastTripRoute());

  useEffect(() => {
    setEnRouteStopIdx(0);
    enRouteStopsRef.current = [];
  }, [currentIdx]);

  // 步行路段優先嘗試 `/api/walk-eta` Proxy（若部署時有設定）；
  // 開源版開箱即用（無 Key／無 Proxy）會自動 fallback 為 Haversine × 1.3 ÷ 4.8km/h（標記「估算」）。
  const walkCoordSig = useMemo(
    () =>
      segments
        .filter((s) => s.kind === 'walk')
        .map(
          (s) =>
            `${s.id}:${s.from.lat ?? ''},${s.from.lng ?? ''}->${s.to.lat ?? ''},${s.to.lng ?? ''}`
        )
        .join('|'),
    [segments]
  );

  useEffect(() => {
    const walkSegs = segments.filter(
      (s) =>
        s.kind === 'walk' &&
        typeof s.from.lat === 'number' &&
        typeof s.from.lng === 'number' &&
        typeof s.to.lat === 'number' &&
        typeof s.to.lng === 'number'
    );
    if (walkSegs.length === 0) return;
    let cancelled = false;
    walkSegs.forEach((seg) => {
      void fetchWalkEta(seg.from, seg.to).then((res) => {
        if (cancelled) return;
        setSegments((prev) =>
          prev.map((s) =>
            s.id === seg.id &&
            (s.minutes !== res.minutes || s.isEstimatedDuration !== res.estimated)
              ? { ...s, minutes: res.minutes, isEstimatedDuration: res.estimated }
              : s
          )
        );
      });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walkCoordSig]);

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const st = e.state as { transitScreen?: Screen } | null;
      if (!st || st.transitScreen !== 'live') {
        setScreen('setup');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleLiveBack = () => {
    const st = window.history?.state as { transitScreen?: Screen } | null;
    if (st?.transitScreen === 'live' || window.history.length > 1) {
      window.history.back();
      return;
    }
    setScreen('setup');
  };

  // 背景暫停定時刷新 ETA；返回前台立即補 fetch 一次
  useEffect(() => {
    if (screen !== 'live') return;
    let clockTimer: number | null = null;
    let pollTimer: number | null = null;
    const startTimers = () => {
      if (clockTimer === null) clockTimer = window.setInterval(() => setLiveNowMs(Date.now()), 1000);
      if (pollTimer === null) pollTimer = window.setInterval(() => setRefreshTick((v) => v + 1), 30_000);
    };
    const stopTimers = () => {
      if (clockTimer !== null) {
        window.clearInterval(clockTimer);
        clockTimer = null;
      }
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        stopTimers();
      } else {
        setLiveNowMs(Date.now());
        setRefreshTick((v) => v + 1);
        startTimers();
      }
    };
    if (!document.hidden) startTimers();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      stopTimers();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [screen]);

  const totals = useMemo(() => tripTotals(segments), [segments]);
  const allTransitUnassigned = useMemo(() => {
    const transits = segments.filter((s) => s.kind === 'transit');
    return transits.length > 0 && transits.every(isTripSegmentUnassigned);
  }, [segments]);
  const remainingMinutes = useMemo(
    () =>
      segments
        .slice(currentIdx)
        .reduce((sum, s) => sum + Math.max(0, s.minutes), 0),
    [segments, currentIdx]
  );
  const etaHm = useMemo(() => {
    const d = new Date(liveNowMs + remainingMinutes * 60_000);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }, [liveNowMs, remainingMinutes]);

  const handleManualGpsUpdate = () => {
    if (!currentSeg) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus({ text: '無法取得定位，請檢查權限或稍後再試', isError: true });
      return;
    }
    setGpsUpdating(true);
    setGpsStatus(null);
    const targetSeg = currentSeg;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void estimateRemainingMinutesFromGps({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          segment: targetSeg,
          destination,
          enRouteStops: enRouteStopsRef.current,
        })
          .then((result) => {
            if (result && Number.isFinite(result.remainingMinutes)) {
              setSegments((prev) =>
                prev.map((s) =>
                  s.id === targetSeg.id
                    ? {
                        ...s,
                        originalDurationMin:
                          s.originalDurationMin ?? Math.max(1, s.minutes || 1),
                        minutes: result.remainingMinutes,
                      }
                    : s
                )
              );
              if (typeof result.nearestStopIndex === 'number') {
                setEnRouteStopIdx(result.nearestStopIndex);
              }
            }
            const now = new Date();
            const hm = `${String(now.getHours()).padStart(2, '0')}:${String(
              now.getMinutes()
            ).padStart(2, '0')}`;
            setLiveNowMs(now.getTime());
            setGpsStatus({ text: `${hm} 已更新`, isError: false });
          })
          .catch(() => {
            setGpsStatus({ text: '無法取得定位，請檢查權限或稍後再試', isError: true });
          })
          .finally(() => {
            setGpsUpdating(false);
          });
      },
      () => {
        setGpsUpdating(false);
        setGpsStatus({ text: '無法取得定位，請檢查權限或稍後再試', isError: true });
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 15000 }
    );
  };

  const canStartTrip =
    Boolean((origin.actualLocation || origin.title || '').trim()) &&
    Boolean((destination.actualLocation || destination.title || '').trim()) &&
    !allTransitUnassigned;
  const currentSeg = segments[currentIdx];
  const boardTargetSeg = useMemo(() => {
    if (!currentSeg) return null;
    if (currentSeg.kind === 'transit') return currentSeg;
    if (currentSeg.kind === 'walk') {
      const next = segments[currentIdx + 1];
      if (next && next.kind === 'transit') return next;
    }
    return null;
  }, [currentSeg, segments, currentIdx]);
  const modePickerSegment = useMemo(
    () => segments.find((s) => s.id === modePickerSegmentId) ?? null,
    [segments, modePickerSegmentId]
  );

  const swapEndpoints = () => {
    setOrigin(destination);
    setDestination(origin);
    setSegments(defaultSegmentsForMode('transit', destination, origin));
    setCurrentIdx(0);
  };

  useEffect(() => {
    // 更改出發點／目的地時立即清除舊嘅候選路線與實時狀態
    setSameStopRows([]);
    setSameStopState('idle');
    setSelectedEtaText('');
    setModePickerSegmentId(null);
    const hasOrigin = Boolean((origin.actualLocation || origin.title || '').trim());
    const hasDest = Boolean((destination.actualLocation || destination.title || '').trim());
    if (!hasOrigin || !hasDest) {
      setSegments(
        defaultSegmentsForMode('transit', origin, destination).map((seg) =>
          seg.kind === 'transit' ? { ...seg, label: '請先選擇完整起終點' } : seg
        )
      );
    } else {
      setSegments(sanitizeTripSegments(defaultSegmentsForMode('transit', origin, destination)));
    }
    setCurrentIdx(0);
  }, [origin, destination]);

  useEffect(() => {
    if (screen !== 'live' || !boardTargetSeg) {
      setSameStopRows([]);
      setSameStopState('idle');
      return;
    }
    const anchor = boardTargetSeg.boardStop
      ? {
          title: boardTargetSeg.boardStop.name,
          lat: boardTargetSeg.boardStop.lat,
          lng: boardTargetSeg.boardStop.lng,
        }
      : resolveTransitSearchAnchor(segments, boardTargetSeg.id, origin);

    if (typeof anchor.lat !== 'number' || typeof anchor.lng !== 'number') {
      setSameStopRows([]);
      setSameStopState('unavailable');
      return;
    }

    let cancelled = false;
    setSameStopState('loading');

    fetchNearbyBusBoardRoutes(anchor.lat, anchor.lng, new Date(), {
      destLat: destination.lat,
      destLng: destination.lng,
      radiusMeters: 500,
      maxStops: 8,
    })
      .then((res) => {
        if (cancelled) return;
        const rows = res.rows ?? [];
        setSameStopRows(rows);
        setSameStopState(rows.length > 0 ? 'live' : 'unavailable');
        if (res.ok) {
          setLastEtaUpdatedAt(Date.now());
          setEtaFetchFailed(false);
        } else {
          setEtaFetchFailed(true);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setSameStopRows([]);
        setSameStopState('unavailable');
        setEtaFetchFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [screen, boardTargetSeg?.id, boardTargetSeg?.boardStop?.id, origin.lat, origin.lng, destination.lat, destination.lng, refreshTick]);

  useEffect(() => {
    if (screen !== 'live' || !boardTargetSeg?.busRoute || !boardTargetSeg.busOperator) {
      setSelectedEtaText('');
      return;
    }
    let cancelled = false;
    const formatSlots = (slots: Array<{ hm: string; minutesAway: number; isImmediate?: boolean }>) =>
      slots
        .slice(0, 3)
        .map((s) => `${s.hm} (${s.isImmediate ? '即將到達' : `${s.minutesAway} 分鐘`})`)
        .join(' · ');

    const targetStopId = boardTargetSeg.boardStop?.id || boardTargetSeg.busStopId;
    if (targetStopId) {
      fetchBusStopEta(
        boardTargetSeg.busOperator,
        targetStopId,
        boardTargetSeg.busRoute,
        boardTargetSeg.busBound ?? 'outbound'
      )
        .then((res) => {
          if (cancelled) return;
          setSelectedEtaText(res.ok && res.slots.length > 0 ? formatSlots(res.slots) : '暫無實時班次');
        })
        .catch(() => {
          if (!cancelled) setSelectedEtaText('暫無實時班次');
        });
    } else {
      resolveLiveBusRouteMeta({
        operator: boardTargetSeg.busOperator,
        route: boardTargetSeg.busRoute,
        preferredBound: boardTargetSeg.busBound,
        originInfo: origin,
        destInfo: destination,
      })
        .then((meta) => {
          if (cancelled || !meta.ok || !meta.boardStopId) return null;
          return fetchBusStopEta(meta.operator, meta.boardStopId, meta.route, meta.bound);
        })
        .then((res) => {
          if (cancelled) return;
          setSelectedEtaText(res && res.ok && res.slots.length > 0 ? formatSlots(res.slots) : '暫無實時班次');
        })
        .catch(() => {
          if (!cancelled) setSelectedEtaText('暫無實時班次');
        });
    }
    return () => {
      cancelled = true;
    };
  }, [screen, boardTargetSeg?.busOperator, boardTargetSeg?.busRoute, boardTargetSeg?.boardStop?.id, boardTargetSeg?.busStopId, boardTargetSeg?.busBound, origin, destination, refreshTick]);

  const handleSelectSegmentMode = useCallback((segmentId: string, mode: TransitModeKey) => {
    setSameStopRows([]);
    setSameStopState('idle');
    setSelectedEtaText('');
    setSegments((prev) =>
      prev.map((seg) =>
        seg.id === segmentId
          ? resetSegmentForModeSwitch(seg, mode, seg.from, seg.to)
          : seg
      )
    );
  }, []);

  const handleSelectStopForTransit = useCallback(
    (role: 'board' | 'alight', transitSegmentId: string, stop: TripStopRef) => {
      const stopPlace: TripPlace = {
        title: stop.name,
        actualLocation: stop.name,
        lat: stop.lat,
        lng: stop.lng,
        verified: true,
      };
      setSegments((prev) => {
        const updated = prev.map((seg) => {
          if (seg.id !== transitSegmentId) return seg;
          if (role === 'board') {
            const isMtr = seg.transitMode === 'mtr' || Boolean(seg.mtrLine);
            const mtrParts = isMtr && stop.id.includes('-') ? stop.id.split('-') : null;
            return {
              ...seg,
              boardStop: stop,
              from: stopPlace,
              busStopId: seg.transitMode === 'bus' || seg.busOperator ? stop.id : seg.busStopId,
              mtrLine: mtrParts ? mtrParts[0] : seg.mtrLine,
              mtrStation: mtrParts ? mtrParts[1] : seg.mtrStation,
            };
          }
          return {
            ...seg,
            alightStop: stop,
            to: stopPlace,
          };
        });
        const targetSeg = updated.find((s) => s.id === transitSegmentId);
        if (!targetSeg) return updated;
        return syncAdjacentWalkSegments(
          updated,
          transitSegmentId,
          role === 'board' ? stopPlace : targetSeg.from,
          origin,
          role === 'alight' ? stopPlace : targetSeg.to
        );
      });
    },
    [origin]
  );

  const switchToRowForSegment = useCallback(
    (segmentId: string, row: NearbyBusBoardRow) => {
      const boardPlace: TripPlace = {
        actualLocation: row.stopNameTc,
        title: row.stopNameTc,
        lat: row.stopLat,
        lng: row.stopLng,
        verified: true,
      };
      const alightPlace: TripPlace =
        row.isDirectMatch && row.destStopNameTc
          ? {
              title: row.destStopNameTc,
              actualLocation: row.destStopNameTc,
              lat: row.destStopLat,
              lng: row.destStopLng,
              verified: true,
            }
          : {
              title: `往${row.destTc}（需自行確認轉乘）`,
              actualLocation: row.destTc,
              verified: false,
            };
      const label = row.isDirectMatch
        ? row.isIntermediateMatch
          ? `${row.route} 巴士（經中途站）`
          : `${row.route} 巴士`
        : `${row.route} 巴士（未核實往目的地）`;

      setSegments((prev) => {
        const updated = prev.map((seg) =>
          seg.id === segmentId
            ? {
                ...seg,
                kind: 'transit' as const,
                transitMode: 'bus' as const,
                routeId: `${row.operator}-${row.route}`,
                label,
                busOperator: row.operator,
                busRoute: row.route,
                busBound: row.bound,
                busStopId: row.stopId,
                boardStop: {
                  id: row.stopId,
                  name: row.stopNameTc,
                  lat: row.stopLat,
                  lng: row.stopLng,
                  seq: row.stopSeq,
                },
                alightStop:
                  row.isDirectMatch && row.destStopId && row.destStopNameTc
                    ? {
                        id: row.destStopId,
                        name: row.destStopNameTc,
                        lat: row.destStopLat,
                        lng: row.destStopLng,
                      }
                    : undefined,
                viaStop: undefined,
                mtrLine: undefined,
                mtrStation: undefined,
                from: boardPlace,
                to: alightPlace,
              }
            : seg
        );
        return syncAdjacentWalkSegments(updated, segmentId, boardPlace, origin, alightPlace);
      });
    },
    [origin]
  );

  const handleSelectMtrForSegment = useCallback(
    (segmentId: string, lineCode: string, lineName: string, staCode: string, staName: string) => {
      const boardPlace: TripPlace = {
        title: `${staName}港鐵站`,
        actualLocation: `${staName}港鐵站`,
        verified: true,
      };
      setSegments((prev) => {
        const updated = prev.map((seg) =>
          seg.id === segmentId
            ? {
                ...seg,
                kind: 'transit' as const,
                transitMode: 'mtr' as const,
                label: `${lineName}（${staName}）`,
                mtrLine: lineCode,
                mtrStation: staCode,
                busOperator: undefined,
                busRoute: undefined,
                busBound: undefined,
                busStopId: undefined,
                from: boardPlace,
              }
            : seg
        );
        return syncAdjacentWalkSegments(updated, segmentId, boardPlace, origin);
      });
    },
    [origin]
  );

  const handleSelectLrtForSegment = useCallback(
    (segmentId: string, _stationId: string, stationName: string) => {
      const boardPlace: TripPlace = {
        title: `${stationName}輕鐵站`,
        actualLocation: `${stationName}輕鐵站`,
        verified: true,
      };
      setSegments((prev) => {
        const updated = prev.map((seg) =>
          seg.id === segmentId
            ? {
                ...seg,
                kind: 'transit' as const,
                transitMode: 'lrt' as const,
                label: `輕鐵（${stationName}）`,
                busOperator: undefined,
                busRoute: undefined,
                busBound: undefined,
                busStopId: undefined,
                mtrLine: undefined,
                mtrStation: undefined,
                from: boardPlace,
              }
            : seg
        );
        return syncAdjacentWalkSegments(updated, segmentId, boardPlace, origin);
      });
    },
    [origin]
  );

  const handleSelectTramForSegment = useCallback(
    (segmentId: string, stopName: string) => {
      const boardPlace: TripPlace = {
        title: `${stopName}電車站`,
        actualLocation: `${stopName}電車站`,
        verified: true,
      };
      setSegments((prev) => {
        const updated = prev.map((seg) =>
          seg.id === segmentId
            ? {
                ...seg,
                kind: 'transit' as const,
                transitMode: 'tram' as const,
                label: `電車（${stopName}・參考班次）`,
                busOperator: undefined,
                busRoute: undefined,
                busBound: undefined,
                busStopId: undefined,
                mtrLine: undefined,
                mtrStation: undefined,
                from: boardPlace,
              }
            : seg
        );
        return syncAdjacentWalkSegments(updated, segmentId, boardPlace, origin);
      });
    },
    [origin]
  );

  return (
    <div
      className="board-shell"
      data-board-theme={boardThemeId}
      data-theme={boardThemeId === 'cyberpunk-16bit' ? 'cyberpunk' : 'default'}
    >
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {screen === 'live' && !arrivalBoardOpen ? (
            <button
              type="button"
              className="btn"
              style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
              onClick={handleLiveBack}
            >
              ← 返回
            </button>
          ) : null}
          <div>
            <h1 style={{ margin: 0, fontSize: 21, fontWeight: 900 }}>
              {arrivalBoardOpen ? '到站看板' : trafficOpen ? '即時交通' : screen === 'live' ? '行程進行中' : '香港行程看板 MVP'}
            </h1>
            <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 2 }}>
              公開即時 ETA（九巴／城巴／港鐵／輕鐵）· 冇數據誠實標示 unavailable
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className={`btn${arrivalBoardOpen ? ' btn-primary' : ''}`}
            style={!arrivalBoardOpen ? { background: '#fde68a', whiteSpace: 'nowrap', flexShrink: 0 } : { whiteSpace: 'nowrap', flexShrink: 0 }}
            onClick={() => {
              setTrafficOpen(false);
              setArrivalBoardOpen((v) => !v);
            }}
          >
            到站看板
          </button>
          <button
            type="button"
            className={`btn${trafficOpen ? ' btn-primary' : ''}`}
            style={!trafficOpen ? { background: '#fdf3d8', whiteSpace: 'nowrap', flexShrink: 0 } : { whiteSpace: 'nowrap', flexShrink: 0 }}
            onClick={() => {
              setArrivalBoardOpen(false);
              setTrafficOpen((v) => !v);
            }}
          >
            即時交通
          </button>
        </div>
      </header>

      {arrivalBoardOpen ? (
        <StationArrivalBoard
          onBack={() => setArrivalBoardOpen(false)}
          liveTrackingEnabled={liveTrackingEnabled}
          onToggleLiveTracking={handleToggleLiveTracking}
          trackedTrain={trackedTrain}
          onTrackTrain={(t) => setTrackedTrain(t)}
          onStopTracking={() => setTrackedTrain(null)}
        />
      ) : trafficOpen ? (
        <SpecialTrafficPanel onBack={() => setTrafficOpen(false)} />
      ) : (
        <>
          {screen !== 'live' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }} role="group" aria-label="模式">
                <button
                  type="button"
                  className="btn"
                  style={{
                    padding: '6px 10px',
                    fontSize: 13,
                    background: screen === 'setup' ? '#fdf3d8' : '#2b3358',
                    color: screen === 'setup' ? '#141b34' : '#cbd5e1',
                    borderColor: screen === 'setup' ? '#f97316' : '#141b34',
                  }}
                  onClick={() => setScreen('setup')}
                >
                  公共交通
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{
                    padding: '6px 10px',
                    fontSize: 13,
                    background: screen === 'custom' ? '#fdf3d8' : '#2b3358',
                    color: screen === 'custom' ? '#141b34' : '#cbd5e1',
                    borderColor: screen === 'custom' ? '#f97316' : '#141b34',
                  }}
                  onClick={() => setScreen('custom')}
                >
                  自訂
                </button>
              </div>

              {screen === 'setup' && (
                <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 10 }}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end' }}>
                    <PlaceSearchInput label="起點" value={origin} onSelect={setOrigin} />
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '7px 8px', flexShrink: 0 }}
                      onClick={swapEndpoints}
                      aria-label="對調起點與目的地"
                    >
                      <ArrowDownUp size={14} />
                    </button>
                    <PlaceSearchInput label="目的地" value={destination} onSelect={setDestination} />
                  </div>
                </section>
              )}
            </>
          )}

          {screen === 'live' && (
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span className="muted" style={{ fontWeight: 800, whiteSpace: 'nowrap', flexShrink: 0 }}>
                  預計到達
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  {gpsStatus && (
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        color: gpsStatus.isError ? '#b91c1c' : '#15803d',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {gpsStatus.text}
                    </span>
                  )}
                  <button
                    type="button"
                    className="btn"
                    disabled={gpsUpdating}
                    onClick={handleManualGpsUpdate}
                    style={{
                      padding: '4px 8px',
                      fontSize: 11,
                      background: '#fde68a',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    {gpsUpdating ? '定位中...' : '📍 更新定位'}
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <strong style={{ fontSize: 22, fontWeight: 900 }}>
                  {etaHm} 到{destination.title}
                </strong>
                <span
                  className="badge"
                  style={{
                    background: '#f97316',
                    color: '#fff',
                    fontSize: 12,
                    padding: '4px 8px',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  仲有約 {remainingMinutes} 分鐘
                </span>
              </div>
            </section>
          )}

          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 900 }}>分段行程</h2>
              {screen === 'live' && (
                <button type="button" className="btn" onClick={() => setRefreshTick((v) => v + 1)}>
                  <RefreshCw size={14} /> 重新整理
                </button>
              )}
            </div>
            {segments.map((seg, idx) => {
              const meta = TRIP_SEGMENT_KIND_META[seg.kind];
              const modeKey = resolveSegmentTransitMode(seg);
              const modeMeta = TRANSIT_MODE_META[modeKey];
              const fare = segmentFare(seg);
              const isCurrent = screen === 'live' && idx === currentIdx;
              const isDone = screen === 'live' && idx < currentIdx;
              return (
                <div
                  key={seg.id}
                  className={`seg-row${isCurrent ? ' active' : ''}${isDone ? ' done' : ''}`}
                  style={{ borderLeft: `8px solid ${modeMeta.color}` }}
                >
                  <button
                    type="button"
                    aria-label={`切換交通工具（目前：${modeMeta.label}）`}
                    onClick={() => setModePickerSegmentId(seg.id)}
                    style={{
                      position: 'relative',
                      width: 38,
                      height: 38,
                      flexShrink: 0,
                      border: '2px solid #141b34',
                      background: modeMeta.color,
                      color: '#fff',
                      fontWeight: 900,
                      fontSize: 15,
                      cursor: 'pointer',
                    }}
                  >
                    <span>{modeMeta.badge}</span>
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        right: 1,
                        bottom: 0,
                        fontSize: 9,
                        lineHeight: 1,
                        fontWeight: 900,
                      }}
                    >
                      ▾
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (seg.kind === 'walk') {
                        const nextSeg = segments[idx + 1];
                        const prevSeg = segments[idx - 1];
                        if (nextSeg && nextSeg.kind === 'transit') {
                          setStopPicker({ role: 'board', transitSegmentId: nextSeg.id });
                          return;
                        }
                        if (prevSeg && prevSeg.kind === 'transit') {
                          setStopPicker({ role: 'alight', transitSegmentId: prevSeg.id });
                          return;
                        }
                      }
                      if (screen === 'live') setCurrentIdx(idx);
                      else setModePickerSegmentId(seg.id);
                    }}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      textAlign: 'left',
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 14, color: '#141b34' }}>
                        {seg.label || meta.label || '暫未指定路線'}
                      </strong>
                      {isDone && <span className="muted">✓ 完成</span>}
                      {isCurrent && <span style={{ fontSize: 11, fontWeight: 800, color: '#c2410c' }}>進行中</span>}
                    </div>
                    <div className="muted" style={{ marginTop: 4 }}>
                      {seg.from.title} → {seg.to.title} ·{' '}
                      {isTripSegmentUnassigned(seg) ? (
                        '—'
                      ) : (
                        <>
                          <span>約 {seg.minutes} 分鐘</span>
                          {seg.kind === 'walk' && seg.isEstimatedDuration !== false && (
                            <span style={{ fontSize: 10, color: '#94a3b8', marginLeft: 3 }}>估算</span>
                          )}
                        </>
                      )}{' '}
                      ·{' '}
                      {isTripSegmentUnassigned(seg)
                        ? '—'
                        : fare.known
                          ? fare.amount === null
                            ? '免費'
                            : `HK$${fare.amount}`
                          : '車費未知'}
                    </div>
                  </button>
                  {screen === 'live' && isCurrent && idx < segments.length - 1 && (
                    <button
                      type="button"
                      className="btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCurrentIdx(idx + 1);
                      }}
                    >
                      {currentSeg?.kind === 'walk' && segments[idx + 1]?.kind === 'transit'
                        ? '我已上車'
                        : `完成呢段 → ${TRIP_SEGMENT_KIND_META[segments[idx + 1].kind].label}`}
                    </button>
                  )}
                </div>
              );
            })}
          </section>

          {/* 「公共交通（進行中）」顯示沿途站點進度清單，支援手動揀選已過站並以 originalDurationMin 重算 */}
          {screen === 'live' && currentSeg?.kind === 'transit' && (
            <EnRouteStopsTimeline
              segment={currentSeg}
              destination={destination}
              currentStopIdx={enRouteStopIdx}
              onStopsLoaded={(loaded) => {
                enRouteStopsRef.current = loaded;
              }}
              onSelectStopIndex={(idx, remMins) => {
                setEnRouteStopIdx(idx);
                setSegments((prev) =>
                  prev.map((s) =>
                    s.id === currentSeg.id
                      ? {
                          ...s,
                          originalDurationMin:
                            s.originalDurationMin ?? Math.max(1, s.minutes || 1),
                          minutes: remMins,
                        }
                      : s
                  )
                );
              }}
            />
          )}

          {/* 僅在「步行至車站（進行中）」顯示同站看板；進入「公共交通（進行中）」即鎖定路線並隱藏轉車介面 */}
          {screen === 'live' && currentSeg?.kind === 'walk' && boardTargetSeg && (
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 900 }}>
                同站多路線候選
                {currentSeg?.kind === 'walk'
                  ? `（即將乘搭・${boardTargetSeg.boardStop?.name || boardTargetSeg.from.title}）`
                  : '（500m 內）'}
              </h2>
              {sameStopState === 'loading' && <div className="muted">正在查詢附近巴士站實時班次…</div>}
              {sameStopState === 'unavailable' && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#b91c1c' }}>
                    {etaFetchFailed ? '暫時讀取失敗' : '暫無同站實時班次'}
                  </span>
                  {etaFetchFailed && (
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '4px 8px', fontSize: 12 }}
                      onClick={() => setRefreshTick((v) => v + 1)}
                    >
                      [重試]
                    </button>
                  )}
                </div>
              )}
              {sameStopState === 'live' && (() => {
                const activeRouteUpper = (boardTargetSeg?.busRoute || '').trim().toUpperCase();
                const isActiveRow = (r: NearbyBusBoardRow) =>
                  Boolean(activeRouteUpper && r.route.toUpperCase() === activeRouteUpper);
                const verifiedRows = sameStopRows.filter((r) => r.isDirectMatch || isActiveRow(r));
                // 「附近其他路線」只保留有有效即時 ETA 嘅班次
                const otherRows = sameStopRows.filter(
                  (r) => !r.isDirectMatch && !isActiveRow(r) && r.slots.length > 0
                );
                const hasActiveInList = sameStopRows.some(isActiveRow);

                const renderRow = (row: NearbyBusBoardRow, verified: boolean) => (
                  <button
                    key={row.key}
                    type="button"
                    className="seg-row"
                    style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
                    onClick={() => boardTargetSeg && switchToRowForSegment(boardTargetSeg.id, row)}
                  >
                    <div>
                      <strong style={{ fontSize: 14 }}>
                        {row.route}{' '}
                        <span style={{ fontSize: 12, color: verified ? '#15803d' : '#b45309' }}>
                          {verified
                            ? row.isDirectMatch
                              ? row.isIntermediateMatch
                                ? '· 經目的地附近'
                                : '· 直達目的地'
                              : `· 往${row.destTc}`
                            : `· 往${row.destTc}`}
                        </span>
                      </strong>
                      <div className="muted">
                        {boardTargetSeg &&
                        currentSeg?.kind === 'walk' &&
                        row.stopNameTc ===
                          (boardTargetSeg.boardStop?.name || boardTargetSeg.from.title)
                          ? `約 ${Math.round(row.distanceMeters)}m`
                          : `${row.stopNameTc}（約 ${Math.round(row.distanceMeters)}m）`}
                        {verified && row.destStopNameTc ? ` → ${row.destStopNameTc}` : ''}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: 12, fontWeight: 800 }}>
                      {row.slots.length > 0
                        ? formatLiveCountdownLabel(row.slots[0], liveNowMs, lastEtaUpdatedAt)
                        : row.statusText || '暫無'}
                    </div>
                  </button>
                );
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {activeRouteUpper && !hasActiveInList && (
                      <div className="seg-row active">
                        <div>
                          <strong style={{ fontSize: 14 }}>
                            {activeRouteUpper} · 目前選定路線
                          </strong>
                          <div className="muted">
                            {currentSeg.from.title} · {selectedEtaText || '暫無實時班次'}
                          </div>
                        </div>
                      </div>
                    )}
                    {verifiedRows.length > 0 ? (
                      verifiedRows.slice(0, 8).map((row) => renderRow(row, true))
                    ) : !activeRouteUpper ? (
                      <div style={{ fontSize: 12, fontWeight: 800, color: '#b45309' }}>
                        暫無已核實直達「{destination.title}」嘅附近巴士路線
                      </div>
                    ) : null}
                    {otherRows.length > 0 && (
                      <details>
                        <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 800, color: '#475569' }}>
                          其他附近路線（{otherRows.length} 條）
                        </summary>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
                          {otherRows.slice(0, 8).map((row) => renderRow(row, false))}
                        </div>
                      </details>
                    )}
                  </div>
                );
              })()}
            </section>
          )}

          {screen !== 'live' && (
            <div
              style={{
                position: 'sticky',
                bottom: 0,
                zIndex: 30,
                background: '#0b1026',
                padding: '10px 0 12px',
                borderTop: '2px solid rgba(255,255,255,0.16)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              {(savedRoutes.length > 0 || lastRoute) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflowX: 'auto', flexWrap: 'nowrap' }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#cbd5e1', flexShrink: 0 }}>常用：</span>
                  {lastRoute && (
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '4px 8px', fontSize: 11, flexShrink: 0, whiteSpace: 'nowrap' }}
                      onClick={() => {
                        setOrigin(lastRoute.origin);
                        setDestination(lastRoute.destination);
                        setSegments(sanitizeTripSegments(lastRoute.segments));
                        setCurrentIdx(0);
                      }}
                    >
                      上次路線
                    </button>
                  )}
                  {savedRoutes.slice(0, 4).map((route) => (
                    <button
                      key={route.id}
                      type="button"
                      className="btn"
                      style={{ padding: '4px 8px', fontSize: 11, flexShrink: 0, whiteSpace: 'nowrap' }}
                      onClick={() => {
                        setOrigin(route.origin);
                        setDestination(route.destination);
                        setSegments(sanitizeTripSegments(route.segments));
                        setCurrentIdx(0);
                      }}
                    >
                      {route.origin.title}→{route.destination.title}
                    </button>
                  ))}
                </div>
              )}
              <div
                style={{
                  border: '2px solid #141b34',
                  background: '#fde68a',
                  color: '#141b34',
                  fontWeight: 800,
                  fontSize: 14,
                  textAlign: 'center',
                  padding: '8px 10px',
                }}
              >
                {canStartTrip ? (
                  <>
                    預計總時間：{totals.minutes} 分鐘 · 車費：
                    {totals.hasUnknownFare
                      ? totals.fare > 0
                        ? `${formatFare(totals.fare)} 起（部分未知）`
                        : '未知'
                      : `${totals.hasEstimatedFare ? '約 ' : ''}${formatFare(totals.fare)}`}
                  </>
                ) : (
                  '請先選擇起終點與路線（—）'
                )}
              </div>
              <button
                type="button"
                disabled={!canStartTrip}
                className="btn btn-primary"
                style={{ width: '100%', padding: '12px 14px', fontSize: 16 }}
                onClick={() => {
                  if (!canStartTrip) return;
                  const cleaned = sanitizeTripSegments(segments).map((s) => ({
                    ...s,
                    originalDurationMin: s.originalDurationMin ?? Math.max(1, s.minutes || 1),
                  }));
                  setSegments(cleaned);
                  const route: SavedTripRoute = {
                    id: `route-${Date.now().toString(36)}`,
                    name: `${origin.title}→${destination.title}`,
                    origin,
                    destination,
                    segments: cleaned,
                    updatedAt: Date.now(),
                  };
                  saveLastTripRoute(route);
                  setLastRoute(route);
                  setSavedRoutes(recordRecentTripRoute(route, 4));
                  setEnRouteStopIdx(0);
                  enRouteStopsRef.current = [];
                  setGpsStatus(null);
                  if (typeof window !== 'undefined' && window.history?.pushState) {
                    window.history.pushState({ transitScreen: 'live' }, '');
                  }
                  setScreen('live');
                }}
              >
                ▶ 開始行程
              </button>
            </div>
          )}
        </>
      )}

      <StopPickerSheet
        open={stopPicker !== null}
        role={stopPicker?.role || 'board'}
        transitSegment={
          stopPicker
            ? segments.find((s) => s.id === stopPicker.transitSegmentId) ?? null
            : null
        }
        origin={origin}
        destination={destination}
        onSelectStop={handleSelectStopForTransit}
        onClose={() => setStopPicker(null)}
      />

      <SegmentModePickerSheet
        open={modePickerSegment !== null}
        segment={modePickerSegment}
        segments={segments}
        origin={origin}
        destination={destination}
        busRows={sameStopRows}
        busState={sameStopState}
        onSelectMode={handleSelectSegmentMode}
        onSelectBusRow={switchToRowForSegment}
        onSelectMtrStation={handleSelectMtrForSegment}
        onSelectLrtStation={handleSelectLrtForSegment}
        onSelectTramStop={handleSelectTramForSegment}
        onClose={() => setModePickerSegmentId(null)}
      />

      {trackedTrain && (
        <LiveTrainTrackerBar
          target={trackedTrain}
          themeId={boardThemeId}
          onStop={() => setTrackedTrain(null)}
        />
      )}

      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <button
          type="button"
          className="btn"
          onClick={toggleBoardTheme}
          style={
            boardThemeId === 'cyberpunk-16bit'
              ? { borderColor: '#00f0ff', background: '#0b1322', color: '#00f0ff', fontSize: 12 }
              : { fontSize: 12 }
          }
        >
          🎨 更換主題：{boardThemeId === 'cyberpunk-16bit' ? 'Cyberpunk 16-bit' : '預設經典'}
        </button>
      </div>

      <footer className="board-footer">
        <div>資料來源：香港政府開放數據 (data.gov.hk)，電車／渡輪為參考班次</div>
        <div>
          <a
            href="https://github.com/pronugamer/hk-transit-board-mvp"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub: pronugamer/hk-transit-board-mvp <ExternalLink size={12} style={{ verticalAlign: '-1px' }} />
          </a>
        </div>
      </footer>
    </div>
  );
};
