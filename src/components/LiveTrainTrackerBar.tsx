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
  themeId?: string;
}

export const LiveTrainTrackerBar: React.FC<LiveTrainTrackerBarProps> = ({
  target,
  onStop,
  themeId,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const isCyber = themeId === 'cyberpunk-16bit';
  const pos = estimateTrackedTrainPosition(target, nowMs);
  const count = target.stations.length;
  const maxIdx = Math.max(1, count - 1);
  const targetPct = count <= 1 ? 100 : (target.targetStationIndex / maxIdx) * 100;
  const trainIcon = target.mode === 'mtr' ? '🚇' : '🚊';
  const cleanDest = target.destLabel.replace(/^往\s*/, '').trim();

  const railColor = isCyber ? '#00f0ff' : target.lineColor;
  const borderColor = isCyber ? '#00f0ff' : INK;
  const textColor = isCyber ? '#e6f7ff' : INK;
  const subTextColor = isCyber ? '#7aa3b8' : '#334155';
  const targetDotBg = isCyber ? '#ffb000' : '#fde047';

  return (
    <div
      aria-label="列車追蹤綫路圖"
      className={`relative border-2 p-2.5 ${isCyber ? 'cyber-city-bg cyber-pixel-frame' : ''}`}
      style={{
        borderColor,
        background: isCyber ? '#050a14' : CREAM,
        color: textColor,
        boxShadow: isCyber ? '3px 3px 0 rgba(0,240,255,0.35)' : '3px 3px 0 #000',
      }}
    >
      {/* Top Info Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="shrink-0 border-2 px-1.5 py-0.5 text-[11px] font-extrabold"
            style={{
              borderColor,
              background: isCyber ? '#0b1322' : target.lineColor,
              color: isCyber ? '#00f0ff' : '#ffffff',
              whiteSpace: 'nowrap',
            }}
          >
            {target.lineName}
          </span>
          <span
            className="truncate text-xs font-extrabold"
            style={{ color: textColor }}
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
            borderColor,
            background: isCyber ? '#0f1b30' : '#ffffff',
            color: isCyber ? '#00f0ff' : INK,
            whiteSpace: 'nowrap',
            flexShrink: 0,
            boxShadow: isCyber ? '2px 2px 0 rgba(0,240,255,0.4)' : '2px 2px 0 #000',
          }}
        >
          停止追蹤
        </button>
      </div>

      {/* Status Row */}
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-bold">
        <span className="truncate" style={{ color: subTextColor }}>
          {pos.statusLabel}
          {!pos.arrived && pos.currentStationName
            ? `（經過 ${pos.currentStationName}）`
            : ''}
        </span>
        <span
          className={`shrink-0 font-extrabold ${isCyber ? 'cyber-num' : ''}`}
          style={{
            color: isCyber ? '#ffb000' : target.lineColor,
            whiteSpace: 'nowrap',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {target.etaHm}
        </span>
      </div>

      {/* Horizontal Route Map + Animated Train Icon */}
      <div className="relative mt-3 mb-1 px-2 pt-5 pb-5">
        {/* Base Rail Line */}
        <div
          className={`relative h-2 w-full rounded-full border ${isCyber ? 'cyber-neon-rail' : ''}`}
          style={{
            borderColor,
            background: isCyber ? '#0f1b30' : '#e2e8f0',
          }}
        >
          {/* Active Line Fill up to Target Station */}
          <div
            className="absolute top-0 bottom-0 left-0 rounded-full"
            style={{
              width: `${targetPct}%`,
              background: railColor,
              opacity: isCyber ? 0.35 : 0.3,
            }}
          />
          {/* Traveled Fill up to Train Position */}
          <div
            className="absolute top-0 bottom-0 left-0 rounded-full transition-all duration-700"
            style={{
              width: `${pos.progressPct}%`,
              background: railColor,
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
              className="flex items-center justify-center rounded-full border-2 px-1 py-0.5 text-sm leading-none"
              style={{
                borderColor: railColor,
                background: isCyber ? '#0b1322' : '#ffffff',
                boxShadow: isCyber ? '0 0 10px rgba(0,240,255,0.65)' : '2px 2px 0 #000',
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
                    borderColor: isCyber && isTarget ? '#ffb000' : borderColor,
                    background: isTarget
                      ? targetDotBg
                      : isPassed
                        ? railColor
                        : isCyber
                          ? '#050a14'
                          : '#ffffff',
                    boxShadow: isCyber && isTarget ? '0 0 8px rgba(255,176,0,0.8)' : undefined,
                  }}
                />
                <div
                  className="absolute left-1/2 mt-1.5 -translate-x-1/2 text-center"
                  style={{
                    maxWidth: 52,
                    fontSize: isTarget ? 10 : 9,
                    lineHeight: 1.1,
                    fontWeight: isTarget ? 900 : 700,
                    color: isCyber
                      ? isTarget
                        ? '#ffb000'
                        : '#b8d7e8'
                      : isTarget
                        ? '#0f172a'
                        : '#475569',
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
