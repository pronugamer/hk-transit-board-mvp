import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchSpecialTrafficNews,
  filterSpecialTrafficNews,
  type SpecialTrafficNewsItem,
  type SpecialTrafficStatus,
} from '../utils/specialTrafficNews';

const INK = '#141b34';
const CREAM = '#fdf3d8';
const ORANGE = '#f97316';

const STATUS_STYLES: Record<SpecialTrafficStatus, { bg: string; color: string }> = {
  active: { bg: '#b91c1c', color: '#ffffff' },
  updated: { bg: '#d97706', color: '#ffffff' },
  cleared: { bg: '#15803d', color: '#ffffff' },
  info: { bg: '#334155', color: '#ffffff' },
};

function formatUpdatedHm(ms: number | null): string {
  if (!ms) return '';
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} 更新`;
}

export interface SpecialTrafficPanelProps {
  onBack?: () => void;
  headerExtra?: React.ReactNode;
  footerExtra?: React.ReactNode;
  renderItemActions?: (item: SpecialTrafficNewsItem) => React.ReactNode;
  proxyUrl?: string;
}

export const SpecialTrafficPanel: React.FC<SpecialTrafficPanelProps> = ({
  onBack,
  headerExtra,
  footerExtra,
  renderItemActions,
  proxyUrl,
}) => {
  const [items, setItems] = useState<SpecialTrafficNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [query, setQuery] = useState('');

  const loadNews = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    const res = await fetchSpecialTrafficNews({ proxyUrl });
    if (res.ok) {
      setItems(res.items);
      setFetchedAt(res.fetchedAt);
      setFailed(false);
    } else {
      setItems([]);
      setFetchedAt(res.fetchedAt);
      setFailed(true);
    }
    setLoading(false);
  }, [proxyUrl]);

  useEffect(() => {
    void loadNews();
  }, [loadNews]);

  const filtered = useMemo(
    () => filterSpecialTrafficNews(items, query),
    [items, query]
  );

  return (
    <div
      aria-label="即時交通"
      className="flex flex-col gap-2.5 border-2 p-3"
      style={{
        borderColor: INK,
        background: CREAM,
        color: INK,
        boxShadow: '4px 4px 0 #000',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="cursor-pointer border-2 px-2.5 py-1 text-xs font-extrabold"
              style={{
                borderColor: INK,
                background: '#ffffff',
                color: INK,
                whiteSpace: 'nowrap',
                flexShrink: 0,
                boxShadow: '2px 2px 0 #000',
              }}
            >
              ← 返回
            </button>
          ) : null}
          <h2 className="text-base font-extrabold" style={{ color: INK }}>
            即時交通
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {headerExtra}
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadNews()}
            className="cursor-pointer border-2 px-2.5 py-1 text-xs font-extrabold disabled:opacity-60"
            style={{
              borderColor: INK,
              background: '#ffffff',
              color: INK,
              whiteSpace: 'nowrap',
              flexShrink: 0,
              boxShadow: '2px 2px 0 #000',
            }}
          >
            {loading ? '載入中…' : '重新整理'}
          </button>
        </div>
      </div>

      {/* Keyword / Route Filter */}
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="篩選關鍵字／路線號（如：屯門公路、紅隧、101）"
          aria-label="篩選即時交通消息"
          className="min-w-0 flex-1 border-2 bg-white px-2.5 py-1.5 text-xs font-bold outline-none"
          style={{ borderColor: INK, color: INK }}
        />
        {query.trim() ? (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="cursor-pointer border-2 px-2 py-1.5 text-xs font-extrabold"
            style={{
              borderColor: INK,
              background: '#e2e8f0',
              color: INK,
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            清除
          </button>
        ) : null}
      </div>

      {/* Status Bar */}
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold" style={{ color: '#475569' }}>
        <span>
          {loading
            ? '正在讀取運輸署特別交通消息…'
            : failed
              ? '暫時未能取得上游資料'
              : `共 ${filtered.length} 則消息`}
        </span>
        {fetchedAt && !loading ? (
          <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
            {formatUpdatedHm(fetchedAt)}
          </span>
        ) : null}
      </div>

      {/* News List */}
      <div className="flex max-h-[56vh] flex-col gap-2 overflow-y-auto pr-0.5">
        {!loading && failed ? (
          <div
            className="border-2 bg-white p-3 text-xs font-bold"
            style={{ borderColor: INK, color: '#64748b' }}
          >
            暫時未能取得運輸署即時交通消息，請稍後按「重新整理」重試。
          </div>
        ) : !loading && filtered.length === 0 ? (
          <div
            className="border-2 bg-white p-3 text-xs font-bold"
            style={{ borderColor: INK, color: '#64748b' }}
          >
            {query.trim()
              ? '目前無符合篩選條件的特別交通消息。'
              : '目前暫無特別交通消息。'}
          </div>
        ) : (
          filtered.map((item) => {
            const st = STATUS_STYLES[item.status] || STATUS_STYLES.info;
            return (
              <article
                key={item.id}
                className="flex flex-col gap-1.5 border-2 bg-white p-2.5"
                style={{ borderColor: INK, boxShadow: '2px 2px 0 #000' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="border px-1.5 py-0.5 text-[10px] font-extrabold"
                      style={{
                        borderColor: INK,
                        background: st.bg,
                        color: st.color,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.statusLabel}
                    </span>
                    {item.extractedRoutes.slice(0, 4).map((rt) => (
                      <button
                        key={rt}
                        type="button"
                        onClick={() => setQuery(rt)}
                        className="cursor-pointer border px-1.5 py-0.5 text-[10px] font-extrabold"
                        style={{
                          borderColor: ORANGE,
                          background: '#ffedd5',
                          color: INK,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {rt}
                      </button>
                    ))}
                  </div>
                  {item.referenceDate ? (
                    <span
                      className="text-[10px] font-bold"
                      style={{ color: '#64748b', whiteSpace: 'nowrap' }}
                    >
                      {item.referenceDate}
                    </span>
                  ) : null}
                </div>

                <p
                  className="text-xs leading-relaxed font-bold"
                  style={{ color: INK, whiteSpace: 'pre-line' }}
                >
                  {item.textTc}
                </p>

                {renderItemActions ? (
                  <div className="flex items-center justify-end gap-2 pt-0.5">
                    {renderItemActions(item)}
                  </div>
                ) : null}
              </article>
            );
          })
        )}
      </div>

      {footerExtra ? (
        <div
          className="border-t-2 pt-2"
          style={{ borderColor: INK }}
        >
          {footerExtra}
        </div>
      ) : null}
    </div>
  );
};
