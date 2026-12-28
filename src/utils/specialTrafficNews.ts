export type SpecialTrafficStatus = 'active' | 'updated' | 'cleared' | 'info';

export interface SpecialTrafficNewsItem {
  id: string;
  statusCode: string;
  status: SpecialTrafficStatus;
  statusLabel: string;
  textTc: string;
  shortTc: string;
  textEn: string;
  referenceDate: string;
  extractedRoutes: string[];
}

export interface SpecialTrafficNewsResult {
  ok: boolean;
  source: 'td_special_traffic';
  fetchedAt: number;
  items: SpecialTrafficNewsItem[];
  error?: string;
}

export const TD_SPECIAL_TRAFFIC_XML_URL =
  'https://resource.data.one.gov.hk/td/tc/specialtrafficnews.xml';

function decodeXmlEntities(raw: string): string {
  return (raw || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    })
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function extractXmlTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i');
  const m = block.match(re);
  if (!m) return '';
  return decodeXmlEntities(m[1]).replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').trim();
}

export function mapTdStatusCode(code: string, textTc: string): {
  status: SpecialTrafficStatus;
  label: string;
} {
  const clean = (code || '').trim();
  if (/解封|恢復|重開|回復正常|已清理/.test(textTc)) {
    return { status: 'cleared', label: '已解封' };
  }
  if (clean === '2') {
    return { status: 'cleared', label: '已解封' };
  }
  if (clean === '3' || /封閉|意外|交通繁忙|擠塞|停駛|延誤|改道|緊急維修/.test(textTc)) {
    return { status: 'active', label: '影響中' };
  }
  if (clean === '1') {
    return { status: 'updated', label: '更新' };
  }
  return { status: 'info', label: '消息' };
}

export function extractMentionedRoutes(text: string): string[] {
  const matches = (text || '').match(/\b(?:[A-Z]?\d{1,3}[A-Z]{0,2}|N\d{2,3}[A-Z]?|X\d{2,3}[A-Z]?)\b/g);
  if (!matches) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of matches) {
    const token = raw.toUpperCase();
    // Filter out pure years or clock numbers like 2026
    if (/^20\d{2}$/.test(token)) continue;
    if (/^\d$/.test(token)) continue;
    if (seen.has(token)) continue;
    seen.add(token);
    out.push(token);
    if (out.length >= 8) break;
  }
  return out;
}

export function parseTdSpecialTrafficXml(xmlText: string): SpecialTrafficNewsItem[] {
  if (!xmlText || typeof xmlText !== 'string') return [];
  const blocks = xmlText.match(/<message\b[^>]*>[\s\S]*?<\/message>/gi);
  if (!blocks || blocks.length === 0) return [];

  const items: SpecialTrafficNewsItem[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < blocks.length; i += 1) {
    const blk = blocks[i];
    const msgId = extractXmlTag(blk, 'msgID') || extractXmlTag(blk, 'IncidentRefNo') || `msg-${i}`;
    if (seenIds.has(msgId)) continue;

    const textTc = extractXmlTag(blk, 'ChinText');
    const shortTc = extractXmlTag(blk, 'ChinShort') || textTc;
    const textEn = extractXmlTag(blk, 'EngText');
    if (!textTc && !shortTc && !textEn) continue;

    seenIds.add(msgId);
    const statusCode = extractXmlTag(blk, 'CurrentStatus');
    const referenceDate = extractXmlTag(blk, 'ReferenceDate');
    const mapped = mapTdStatusCode(statusCode, textTc || shortTc);
    const extractedRoutes = extractMentionedRoutes(`${textTc} ${shortTc} ${textEn}`);

    items.push({
      id: msgId,
      statusCode,
      status: mapped.status,
      statusLabel: mapped.label,
      textTc: textTc || shortTc,
      shortTc: shortTc || textTc,
      textEn,
      referenceDate,
      extractedRoutes,
    });
  }

  return items;
}

export function filterSpecialTrafficNews(
  items: SpecialTrafficNewsItem[],
  query: string
): SpecialTrafficNewsItem[] {
  const q = (query || '').trim().toUpperCase();
  if (!q) return items;
  return items.filter((item) => {
    const haystack = [
      item.textTc,
      item.shortTc,
      item.textEn,
      item.statusLabel,
      ...item.extractedRoutes,
    ]
      .join(' ')
      .toUpperCase();
    return haystack.includes(q);
  });
}

export function formatNewsSummaryLine(item: SpecialTrafficNewsItem, maxLen = 68): string {
  const firstLine = (item.shortTc || item.textTc || item.textEn)
    .replace(/\s+/g, ' ')
    .trim();
  if (firstLine.length <= maxLen) return firstLine;
  return `${firstLine.slice(0, maxLen).trim()}…`;
}

export async function fetchSpecialTrafficNews(options?: {
  proxyUrl?: string;
  timeoutMs?: number;
}): Promise<SpecialTrafficNewsResult> {
  const endpoint = options?.proxyUrl || '/api/special-traffic';
  const timeoutMs = options?.timeoutMs ?? 6000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const resp = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!resp.ok) {
      return {
        ok: false,
        source: 'td_special_traffic',
        fetchedAt: Date.now(),
        items: [],
        error: `http_${resp.status}`,
      };
    }
    const data = (await resp.json()) as Partial<SpecialTrafficNewsResult>;
    if (!data || !data.ok || !Array.isArray(data.items)) {
      return {
        ok: false,
        source: 'td_special_traffic',
        fetchedAt: typeof data?.fetchedAt === 'number' ? data.fetchedAt : Date.now(),
        items: [],
        error: data?.error || 'upstream_unavailable',
      };
    }
    return {
      ok: true,
      source: 'td_special_traffic',
      fetchedAt: typeof data.fetchedAt === 'number' ? data.fetchedAt : Date.now(),
      items: data.items,
    };
  } catch {
    return {
      ok: false,
      source: 'td_special_traffic',
      fetchedAt: Date.now(),
      items: [],
      error: 'network_error',
    };
  } finally {
    clearTimeout(timer);
  }
}
