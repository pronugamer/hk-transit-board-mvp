import React, { useEffect, useState } from 'react';
import {
  estimateTrackedTrainPosition,
  type TrackedTrainTarget,
} from '../utils/liveTrainTracking';

const INK = '#141b34';
const CREAM = '#fdf3d8';

interface LiveTrainTrackerBarProps {
  target: TrackedTrainTarget;
  onStop: () => void;
}

export const LiveTrainTrackerBar: React.FC<LiveTrainTrackerBarProps> = ({
  target,
  onStop,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const pos = estimateTrackedTrainPosition(target, nowMs);
  const count = target.stations.length;
  const maxIdx = Math.max(1, count - 1);
  const targetPct = count <= 1 ? 100 : (target.targetStationIndex / maxIdx) * 100;
  const trainIcon = target.mode === 'mtr' ? '🚇' : '🚊';
  const cleanDest = target.destLabel.replace(/^往\s*/, '').trim();

  return (
    <div
      aria-label="列車追蹤綫路圖"
      className="relative border-2 p-2.5"
      style={{
        borderColor: INK,
        background: CREAM,
        color: INK,
        boxShadow: '3px 3px 0 #000',
      }}
    >
      {/* Top Info Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="shrink-0 border-2 px-1.5 py-0.5 text-[11px] font-extrabold text-white"
            style={{
              borderColor: INK,
              background: target.lineColor,
              whiteSpace: 'nowrap',
            }}
          >
            {target.lineName}
          </span>
          <span
            className="truncate text-xs font-extrabold"
            style={{ color: INK }}
          >
            {target.platform ? `${target.platform} · ` : ''}
            {cleanDest ? `往${cleanDest}` : target.targetStationName}
          </span>
        </div>
        <button
          type="button"
          onClick={onStop}
          className="cursor-pointer border-2 px-2 py-0.5 text-[11px] font-extrabold"
          style={{
            borderColor: INK,
            background: '#ffffff',
            color: INK,
            whiteSpace: 'nowrap',
            flexShrink: 0,
            boxShadow: '2px 2px 0 #000',
          }}
        >
          停止追蹤
        </button>
      </div>

      {/* Status Row */}
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-bold">
        <span className="truncate" style={{ color: '#334155' }}>
          {pos.statusLabel}
          {!pos.arrived && pos.currentStationName
            ? `（經過 ${pos.currentStationName}）`
            : ''}
        </span>
        <span
          className="shrink-0 font-extrabold"
          style={{ color: target.lineColor, whiteSpace: 'nowrap' }}
        >
          {target.etaHm}
        </span>
      </div>

      {/* Horizontal Route Map + Animated Train Icon */}
      <div className="relative mt-3 mb-1 px-2 pt-5 pb-5">
        {/* Base Rail Line */}
        <div
          className="relative h-2 w-full rounded-full border"
          style={{
            borderColor: INK,
            background: '#e2e8f0',
          }}
        >
          {/* Active Line Fill up to Target Station */}
          <div
            className="absolute top-0 bottom-0 left-0 rounded-full"
            style={{
              width: `${targetPct}%`,
              background: target.lineColor,
              opacity: 0.3,
            }}
          />
          {/* Traveled Fill up to Train Position */}
          <div
            className="absolute top-0 bottom-0 left-0 rounded-full transition-all duration-700"
            style={{
              width: `${pos.progressPct}%`,
              background: target.lineColor,
            }}
          />

          {/* Sliding Train Marker */}
          <div
            className="absolute z-20 -translate-x-1/2 -translate-y-full transition-all duration-700"
            style={{
              left: `${Math.max(4, Math.min(96, pos.progressPct))}%`,
              top: -2,
            }}
            title={pos.statusLabel}
          >
            <div
              className="flex items-center justify-center rounded-full border-2 bg-white px-1 py-0.5 text-sm leading-none"
              style={{
                borderColor: target.lineColor,
                boxShadow: '2px 2px 0 #000',
              }}
            >
              <span>{trainIcon}</span>
            </div>
          </div>

          {/* Station Nodes */}
          {target.stations.map((st, idx) => {
            const pct = count <= 1 ? 50 : (idx / maxIdx) * 100;
            const isTarget = idx === target.targetStationIndex;
            const isPassed = idx <= pos.positionIndex + 0.05;
            return (
              <div
                key={`${st.id}-${idx}`}
                className="absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${pct}%` }}
              >
                <div
                  className="rounded-full border-2"
                  style={{
                    width: isTarget ? 15 : 10,
                    height: isTarget ? 15 : 10,
                    borderColor: INK,
                    background: isTarget
                      ? '#fde047'
                      : isPassed
                        ? target.lineColor
                        : '#ffffff',
                  }}
                />
                <div
                  className="absolute left-1/2 mt-1.5 -translate-x-1/2 text-center"
                  style={{
                    maxWidth: 52,
                    fontSize: isTarget ? 10 : 9,
                    lineHeight: 1.1,
                    fontWeight: isTarget ? 900 : 700,
                    color: isTarget ? '#0f172a' : '#475569',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title={st.nameTc}
                >
                  {st.nameTc}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
