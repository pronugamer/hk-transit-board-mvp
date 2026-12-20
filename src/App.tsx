import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, ExternalLink, MapPin, RefreshCw, Search } from 'lucide-react';
import {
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
  segmentFare,
  tripTotals,
  type TripPlace,
  type TripSegment,
} from './utils/tripBoard';

type Screen = 'setup' | 'live';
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

  useEffect(() => {
    setQuery(value.title);
  }, [value.title]);

  const candidates = useMemo(
    () => (open ? searchLocalHkLocationCandidates(query, 6) : []),
    [open, query]
  );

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
  const [currentIdx, setCurrentIdx] = useState(0);
  const [sameStopState, setSameStopState] = useState<SameStopState>('idle');
  const [sameStopRows, setSameStopRows] = useState<NearbyBusBoardRow[]>([]);
  const [selectedEtaText, setSelectedEtaText] = useState<string>('');
  const [refreshTick, setRefreshTick] = useState(0);

  const totals = useMemo(() => tripTotals(segments), [segments]);
  const currentSeg = segments[currentIdx];

  const swapEndpoints = () => {
    setOrigin(destination);
    setDestination(origin);
    setSegments(defaultSegmentsForMode('transit', destination, origin));
    setCurrentIdx(0);
  };

  useEffect(() => {
    setSegments(defaultSegmentsForMode('transit', origin, destination));
    setCurrentIdx(0);
  }, [origin, destination]);

  useEffect(() => {
    if (screen !== 'live' || !currentSeg || currentSeg.kind !== 'transit') {
      setSameStopRows([]);
      setSameStopState('idle');
      return;
    }
    const anchor =
      typeof currentSeg.from.lat === 'number' && typeof currentSeg.from.lng === 'number'
        ? currentSeg.from
        : origin;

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
      })
      .catch(() => {
        if (cancelled) return;
        setSameStopRows([]);
        setSameStopState('unavailable');
      });

    return () => {
      cancelled = true;
    };
  }, [screen, currentSeg?.id, currentSeg?.kind, origin.lat, origin.lng, destination.lat, destination.lng, refreshTick]);

  useEffect(() => {
    if (screen !== 'live' || !currentSeg?.busStopId || !currentSeg.busRoute || !currentSeg.busOperator) {
      setSelectedEtaText('');
      return;
    }
    let cancelled = false;
    fetchBusStopEta(
      currentSeg.busOperator,
      currentSeg.busStopId,
      currentSeg.busRoute,
      currentSeg.busBound ?? 'outbound'
    )
      .then((res) => {
        if (cancelled) return;
        if (!res.ok || res.slots.length === 0) {
          setSelectedEtaText('暫無實時班次');
          return;
        }
        setSelectedEtaText(
          res.slots
            .slice(0, 3)
            .map((s) => `${s.hm} (${s.isImmediate ? '即將到達' : `${s.minutesAway} 分鐘`})`)
            .join(' · ')
        );
      })
      .catch(() => {
        if (!cancelled) setSelectedEtaText('暫無實時班次');
      });
    return () => {
      cancelled = true;
    };
  }, [screen, currentSeg?.busOperator, currentSeg?.busRoute, currentSeg?.busStopId, currentSeg?.busBound, refreshTick]);

  const switchToRow = (row: NearbyBusBoardRow) => {
    setSegments((prev) =>
      prev.map((seg, i) =>
        i === currentIdx
          ? {
              ...seg,
              label: `${row.route} 巴士`,
              busOperator: row.operator,
              busRoute: row.route,
              busBound: row.bound,
              busStopId: row.stopId,
              from: {
                ...seg.from,
                actualLocation: row.stopNameTc,
                title: row.stopNameTc,
                lat: row.stopLat,
                lng: row.stopLng,
                verified: true,
              },
            }
          : seg
      )
    );
  };

  return (
    <div className="board-shell">
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 900 }}>香港行程看板 MVP</h1>
          <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 2 }}>
            公開即時 ETA（九巴／城巴／港鐵／輕鐵）· 冇數據誠實標示 unavailable
          </div>
        </div>
        {screen === 'live' ? (
          <button type="button" className="btn" onClick={() => setScreen('setup')}>
            返回設定
          </button>
        ) : null}
      </header>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <PlaceSearchInput label="起點" value={origin} onSelect={setOrigin} />
          <button type="button" className="btn" onClick={swapEndpoints} aria-label="對調起點與目的地">
            <ArrowDownUp size={16} />
          </button>
          <PlaceSearchInput label="目的地" value={destination} onSelect={setDestination} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div className="muted" style={{ fontWeight: 700 }}>
            預計總時間：{totals.minutes} 分鐘 · 車費：
            {totals.hasUnknownFare
              ? totals.fare > 0
                ? `${formatFare(totals.fare)} 起（部分未知）`
                : '未知'
              : `${totals.hasEstimatedFare ? '約 ' : ''}${formatFare(totals.fare)}`}
          </div>
          {screen === 'setup' ? (
            <button type="button" className="btn btn-primary" onClick={() => setScreen('live')}>
              開始進行中看板 →
            </button>
          ) : (
            <button type="button" className="btn" onClick={() => setRefreshTick((v) => v + 1)}>
              <RefreshCw size={14} /> 重新整理班次
            </button>
          )}
        </div>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 900 }}>分段行程</h2>
        {segments.map((seg, idx) => {
          const meta = TRIP_SEGMENT_KIND_META[seg.kind];
          const fare = segmentFare(seg);
          const isCurrent = screen === 'live' && idx === currentIdx;
          const isDone = screen === 'live' && idx < currentIdx;
          return (
            <div
              key={seg.id}
              className={`seg-row${isCurrent ? ' active' : ''}${isDone ? ' done' : ''}`}
              onClick={() => screen === 'live' && setCurrentIdx(idx)}
              style={{ cursor: screen === 'live' ? 'pointer' : 'default' }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="badge" style={{ background: meta.accent, color: '#fff' }}>
                    {meta.label}
                  </span>
                  <strong style={{ fontSize: 14 }}>
                    {seg.label || '暫未指定路線'}
                  </strong>
                  {isDone && <span className="muted">✓ 完成</span>}
                  {isCurrent && <span style={{ fontSize: 11, fontWeight: 800, color: '#c2410c' }}>進行中</span>}
                </div>
                <div className="muted" style={{ marginTop: 4 }}>
                  {seg.from.title} → {seg.to.title} · {seg.minutes} 分鐘 ·{' '}
                  {fare.known ? (fare.amount === null ? '免費' : `HK$${fare.amount}`) : '車費未知'}
                </div>
                {isCurrent && selectedEtaText && (
                  <div style={{ fontSize: 12, fontWeight: 800, color: '#0369a1', marginTop: 4 }}>
                    實時班次：{selectedEtaText}
                  </div>
                )}
              </div>
              {screen === 'live' && isCurrent && idx < segments.length - 1 && (
                <button
                  type="button"
                  className="btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentIdx(idx + 1);
                  }}
                >
                  下一段
                </button>
              )}
            </div>
          );
        })}
      </section>

      {screen === 'live' && currentSeg?.kind === 'transit' && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 900 }}>同站多路線候選（500m 內）</h2>
          {sameStopState === 'loading' && <div className="muted">正在查詢附近巴士站實時班次…</div>}
          {sameStopState === 'unavailable' && (
            <div className="muted">暫無同站實時班次（unavailable）</div>
          )}
          {sameStopState === 'live' &&
            sameStopRows.slice(0, 8).map((row) => (
              <button
                key={row.key}
                type="button"
                className="seg-row"
                style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
                onClick={() => switchToRow(row)}
              >
                <div>
                  <strong style={{ fontSize: 14 }}>
                    {row.route} {row.isDirectMatch ? '· 直達' : ''}
                  </strong>
                  <div className="muted">
                    {row.stopNameTc}（約 {Math.round(row.distanceMeters)}m）
                  </div>
                </div>
                <div style={{ textAlign: 'right', fontSize: 12, fontWeight: 800 }}>
                  {row.slots.length > 0
                    ? row.slots
                        .slice(0, 2)
                        .map((s) => (s.isImmediate ? '即將' : `${s.minutesAway}分`))
                        .join(' / ')
                    : row.statusText || '尾班已過'}
                </div>
              </button>
            ))}
        </section>
      )}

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
