import {
  getAllCuratedHkPlaces,
  inferHkDistrictFromText,
  normalizeHkSearchText,
  type HkLocationCandidate,
} from './hkLocations';

const IDB_NAME = 'hk_transit_offline_pack_db';
const IDB_VERSION = 1;
const IDB_STORE = 'packs';
const IDB_PACK_KEY = 'hk_pack_v1';

export interface HkOfflinePackMeta {
  version: string;
  downloadedAt: number;
  placeCount: number;
  kmbRouteCount: number;
  kmbStopCount: number;
}

export interface HkOfflineKmbRouteEntry {
  route: string;
  bound: 'outbound' | 'inbound';
  serviceType: string;
  origTc: string;
  destTc: string;
}

export interface HkOfflineStopCompact {
  id: string;
  n: string;
  lat?: number;
  lng?: number;
}

export interface HkOfflinePackData {
  meta: HkOfflinePackMeta;
  places: HkLocationCandidate[];
  kmbRoutes: HkOfflineKmbRouteEntry[];
  kmbStopMap: Record<string, string>;
  kmbStopsList: HkOfflineStopCompact[];
}

export interface HkOfflinePackProgress {
  percent: number;
  stepLabel: string;
}

let memoryPack: HkOfflinePackData | null = null;

function openPackDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('此瀏覽器不支援 IndexedDB'));
      return;
    }
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('無法開啟離線資料庫'));
  });
}

async function idbGetPack(): Promise<HkOfflinePackData | null> {
  const db = await openPackDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const store = tx.objectStore(IDB_STORE);
    const req = store.get(IDB_PACK_KEY);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as HkOfflinePackData | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('讀取離線數據包失敗'));
    };
  });
}

async function idbPutPack(data: HkOfflinePackData): Promise<void> {
  const db = await openPackDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.put(data, IDB_PACK_KEY);
    req.onsuccess = () => {
      db.close();
      resolve();
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('寫入離線數據包失敗'));
    };
  });
}

async function idbDeletePack(): Promise<void> {
  const db = await openPackDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.delete(IDB_PACK_KEY);
    req.onsuccess = () => {
      db.close();
      resolve();
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('清除離線數據包失敗'));
    };
  });
}

export function getHkOfflinePackMeta(): HkOfflinePackMeta | null {
  return memoryPack?.meta ?? null;
}

export async function loadHkOfflinePack(): Promise<HkOfflinePackMeta | null> {
  if (memoryPack) return memoryPack.meta;
  try {
    const pack = await idbGetPack();
    if (pack && pack.meta) {
      memoryPack = pack;
      return pack.meta;
    }
  } catch {
    // Ignore IndexedDB unavailability
  }
  return null;
}

export async function clearHkOfflinePack(): Promise<void> {
  memoryPack = null;
  try {
    await idbDeletePack();
  } catch {
    // Ignore
  }
}

async function fetchJsonForPack<T>(url: string, timeoutMs = 15000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const rawText = await res.text();
    if (!rawText.trim()) {
      throw new Error(`HTTP ${res.status}：回應內容為空`);
    }
    return JSON.parse(rawText) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function downloadHkOfflinePack(
  onProgress?: (progress: HkOfflinePackProgress) => void
): Promise<{ ok: boolean; meta?: HkOfflinePackMeta; error?: string }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, error: '目前處於離線狀態，請連線後下載香港交通與地點包。' };
  }

  try {
    onProgress?.({ percent: 15, stepLabel: '正在整理全港十八區地點與港鐵站庫...' });
    const curatedPlaces = getAllCuratedHkPlaces();

    onProgress?.({ percent: 40, stepLabel: '正在下載九巴公開路線名錄 (DATA.GOV.HK)...' });
    interface RawKmbRouteRow {
      route?: string;
      bound?: string;
      service_type?: string | number;
      orig_tc?: string;
      dest_tc?: string;
    }
    const routeJson = await fetchJsonForPack<{ data?: RawKmbRouteRow[] }>(
      'https://data.etabus.gov.hk/v1/transport/kmb/route/',
      15000
    );
    const rawRoutes = Array.isArray(routeJson?.data) ? routeJson.data : [];
    const kmbRoutes: HkOfflineKmbRouteEntry[] = [];
    const seenRouteKey = new Set<string>();
    for (const r of rawRoutes) {
      const route = (r.route || '').trim().toUpperCase();
      const bound = r.bound === 'I' ? 'inbound' : 'outbound';
      const serviceType = String(r.service_type || '1').trim();
      const origTc = (r.orig_tc || '').trim();
      const destTc = (r.dest_tc || '').trim();
      if (!route || !destTc) continue;
      const key = `${route}|${bound}|${serviceType}`;
      if (seenRouteKey.has(key)) continue;
      seenRouteKey.add(key);
      kmbRoutes.push({ route, bound, serviceType, origTc, destTc });
    }

    onProgress?.({ percent: 72, stepLabel: '正在下載全港巴士站座標名錄...' });
    interface RawKmbStopRow {
      stop?: string;
      name_tc?: string;
      lat?: string | number;
      long?: string | number;
    }
    const stopJson = await fetchJsonForPack<{ data?: RawKmbStopRow[] }>(
      'https://data.etabus.gov.hk/v1/transport/kmb/stop',
      18000
    );
    const rawStops = Array.isArray(stopJson?.data) ? stopJson.data : [];
    const kmbStopMap: Record<string, string> = {};
    const kmbStopsList: HkOfflineStopCompact[] = [];
    for (const s of rawStops) {
      const id = (s.stop || '').trim();
      const nameTc = (s.name_tc || '').trim();
      if (!id || !nameTc) continue;
      kmbStopMap[id] = nameTc;
      const lat = Number(s.lat);
      const lng = Number(s.long);
      kmbStopsList.push({
        id,
        n: nameTc,
        lat: Number.isFinite(lat) ? lat : undefined,
        lng: Number.isFinite(lng) ? lng : undefined,
      });
    }

    onProgress?.({ percent: 92, stepLabel: '正在寫入本地 IndexedDB 數據包...' });
    const meta: HkOfflinePackMeta = {
      version: '2026.1',
      downloadedAt: Date.now(),
      placeCount: curatedPlaces.length + kmbStopsList.length,
      kmbRouteCount: kmbRoutes.length,
      kmbStopCount: kmbStopsList.length,
    };

    const packData: HkOfflinePackData = {
      meta,
      places: curatedPlaces,
      kmbRoutes,
      kmbStopMap,
      kmbStopsList,
    };

    await idbPutPack(packData);
    memoryPack = packData;

    onProgress?.({ percent: 100, stepLabel: '下載完成！支援本地秒搜與離線查詢' });
    return { ok: true, meta };
  } catch {
    return {
      ok: false,
      error: '下載交通數據包逾時或連線受阻，請稍後再試（仍可正常使用即時聯網搜尋）。',
    };
  }
}

export function searchOfflinePackPlaces(
  rawQuery: string,
  limit = 10
): HkLocationCandidate[] {
  if (!memoryPack) return [];
  const q = normalizeHkSearchText(rawQuery);
  if (!q) return [];

  const results: Array<{ cand: HkLocationCandidate; score: number }> = [];
  const seenNames = new Set<string>();

  // Search packed KMB bus stops (prioritize termini / 總站 / exact substring matches)
  for (const st of memoryPack.kmbStopsList) {
    const cleanName = st.n.replace(/\([A-Z0-9]+\)$/i, '').trim();
    const norm = normalizeHkSearchText(cleanName);
    if (!norm.includes(q)) continue;
    if (seenNames.has(norm)) continue;
    seenNames.add(norm);

    let score = 20;
    if (norm === q) score += 60;
    else if (norm.startsWith(q)) score += 30;
    if (cleanName.includes('總站') || cleanName.includes('轉車站')) score += 18;

    const district = inferHkDistrictFromText(cleanName) || '香港';
    results.push({
      score,
      cand: {
        id: `pack-kmb-stop-${st.id}`,
        name: cleanName,
        subtitle: `離線交通包 · 巴士站 (${district})`,
        district,
        category: cleanName.includes('總站') ? 'bus_hub' : 'landmark',
        verified: true,
        lat: st.lat,
        lng: st.lng,
      },
    });
  }

  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.cand);
}

export function getOfflinePackKmbDirections(
  routeRaw: string
): Array<{
  bound: 'outbound' | 'inbound';
  serviceType: string;
  origTc: string;
  destTc: string;
}> | null {
  if (!memoryPack) return null;
  const route = routeRaw.trim().toUpperCase();
  if (!route) return null;
  const matches = memoryPack.kmbRoutes.filter(
    (r) => r.route === route && r.serviceType === '1'
  );
  const fallbackMatches =
    matches.length > 0
      ? matches
      : memoryPack.kmbRoutes.filter((r) => r.route === route);
  if (fallbackMatches.length === 0) return null;
  return fallbackMatches.map((r) => ({
    bound: r.bound,
    serviceType: r.serviceType,
    origTc: r.origTc,
    destTc: r.destTc,
  }));
}

export function getOfflinePackKmbStopName(stopId: string): string | null {
  if (!memoryPack) return null;
  return memoryPack.kmbStopMap[stopId.trim()] || null;
}

export function getOfflinePackKmbStopsWithCoords(): HkOfflineStopCompact[] | null {
  if (!memoryPack || !Array.isArray(memoryPack.kmbStopsList) || memoryPack.kmbStopsList.length === 0) {
    return null;
  }
  return memoryPack.kmbStopsList;
}

export function findOfflinePackKmbRouteBetween(
  originTokens: string[],
  destTokens: string[]
): HkOfflineKmbRouteEntry | null {
  if (!memoryPack) return null;
  const oTokens = originTokens.map((t) => t.trim()).filter((t) => t.length >= 2);
  const dTokens = destTokens.map((t) => t.trim()).filter((t) => t.length >= 2);
  if (oTokens.length === 0 || dTokens.length === 0) return null;

  for (const r of memoryPack.kmbRoutes) {
    if (r.serviceType !== '1') continue;
    const oMatch = oTokens.some((tok) => r.origTc.includes(tok));
    const dMatch = dTokens.some((tok) => r.destTc.includes(tok));
    if (oMatch && dMatch) {
      return r;
    }
  }
  return null;
}
