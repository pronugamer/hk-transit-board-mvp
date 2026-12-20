import { HK_MTR_LINES } from './hkTransitApi';
import { HK_LRT_STATIONS, HK_TRAM_STOPS } from './hkLrtTramData';

export interface HkLocationCandidate {
  id: string;
  name: string;
  subtitle: string;
  district: string;
  category: 'landmark' | 'mtr' | 'lrt' | 'tram' | 'bus_hub' | 'district' | 'gps' | 'custom';
  verified: boolean;
  lat?: number;
  lng?: number;
  keywords?: string[];
}

/**
 * 常見簡體字／異體字對照（簡 → 繁為主）。
 * 只涵蓋香港地名、交通及場所名稱常用字；正規化只作搜尋匹配，
 * 不會改動顯示名稱。查詢與候選名稱用同一套對照，故個別字
 * 即使並非該地名的正式寫法，兩邊仍會一致匹配。
 */
const HK_SEARCH_CHAR_MAP: Record<string, string> = {
  // 交通與場所
  车: '車', 铁: '鐵', 线: '線', 綫: '線', 场: '場', 广: '廣', 门: '門',
  桥: '橋', 园: '園', 厦: '廈', 楼: '樓', 馆: '館', 饭: '飯', 医: '醫',
  学: '學', 会: '會', 议: '議', 厅: '廳', 务: '務', 处: '處', 办: '辦',
  邮: '郵', 银: '銀', 贸: '貿', 业: '業', 产: '產', 农: '農', 渔: '漁',
  货: '貨', 仓: '倉', 储: '儲', 运: '運', 输: '輸', 达: '達', 进: '進',
  远: '遠', 边: '邊', 启: '啟', 啓: '啟', 发: '發', 髮: '發', 现: '現',
  览: '覽', 游: '遊', 戏: '戲', 剧: '劇', 视: '視', 电: '電', 话: '話',
  网: '網', 络: '絡', 讯: '訊', 资: '資', 设: '設', 备: '備', 厂: '廠',
  矿: '礦', 钢: '鋼', 铜: '銅', 锣: '鑼', 总: '總', 专: '專', 轮: '輪',
  码: '碼', 转: '轉', 径: '徑', 阁: '閣', 轩: '軒', 庄: '莊', 职: '職',
  号: '號', 称: '稱', 赞: '讚', 举: '舉', 荐: '薦', 绝: '絕', 颂: '頌',
  扬: '揚', 誉: '譽', 羡: '羨',
  // 地名常用字
  湾: '灣', 观: '觀', 乐: '樂', 华: '華', 国: '國', 际: '際', 东: '東',
  马: '馬', 龙: '龍', 凤: '鳳', 云: '雲', 风: '風', 岛: '島', 鱼: '魚',
  鸭: '鴨', 顶: '頂', 机: '機', 离: '離', 锦: '錦', 乡: '鄉', 岗: '崗',
  红: '紅', 黄: '黃', 钻: '鑽', 头: '頭', 蓝: '藍', 贡: '貢', 将: '將',
  军: '軍', 宝: '寶', 围: '圍', 岭: '嶺', 环: '環', 营: '營', 盘: '盤',
  坚: '堅', 钟: '鐘', 后: '後', 兴: '興', 丰: '豐', 贵: '貴', 荣: '榮',
  恒: '恆', 汇: '匯', 滙: '匯', 润: '潤', 泽: '澤', 滨: '濱', 屿: '嶼',
  窝: '窩', 贝: '貝', 树: '樹', 长: '長', 张: '張', 陈: '陳', 刘: '劉',
  杨: '楊', 吴: '吳', 郑: '鄭', 谢: '謝', 韩: '韓', 冯: '馮', 于: '於',
  萧: '蕭', 邓: '鄧', 许: '許', 吕: '呂', 苏: '蘇', 卢: '盧', 蒋: '蔣',
  贾: '賈', 魏: '魏', 薛: '薛', 叶: '葉', 阎: '閻', 潘: '潘', 严: '嚴',
  温: '溫', 芦: '蘆', 鲁: '魯', 韦: '韋', 毕: '畢', 聂: '聶', 丛: '叢',
  邢: '邢', 齐: '齊', 顾: '顧', 邵: '邵', 万: '萬', 钱: '錢', 汤: '湯',
  贺: '賀', 赖: '賴', 龚: '龔', 庞: '龐', 兰: '蘭', 颜: '顏', 陆: '陸',
  郝: '郝', 谭: '譚', 邹: '鄒', 廖: '廖', 姚: '姚', 姜: '姜', 范: '范',
  // 港鐵站名及商場常見簡體（羅湖、調景嶺、顯徑、烏溪沙、車公廟、鰂魚涌、石硤尾、時代、麗閣）
  时: '時', 区: '區', 罗: '羅', 调: '調', 显: '顯', 乌: '烏', 庙: '廟',
  丽: '麗', 阳: '陽', 阴: '陰', 卫: '衛', 鲗: '鰂', 硖: '硤', 峡: '峽',
  // 異體字統一
  臺: '台', 峯: '峰', 巖: '岩', 裏: '裡', 牀: '床', 麪: '麵', 衞: '衛',
  凈: '淨', 况: '況', 凉: '涼', 减: '減', 凑: '湊', 麽: '麼',
};

/** 別名對照（正規化後套用）。套用前會按別名長度由長至短排序。 */
const HK_SEARCH_ALIASES: Array<[string, string]> = [
  ['ifc', '國際金融中心'],
  ['icc', '環球貿易廣場'],
  ['專線小巴總站', '小巴站'],
  ['專線小巴站', '小巴站'],
  ['專線小巴', '小巴'],
  ['小巴總站', '小巴站'],
  ['巴士總站', '巴士站'],
  ['巴士轉車站', '巴士站'],
  ['輕便鐵路', '輕鐵'],
  ['叮叮車', '電車'],
  ['出租車', '的士'],
  ['尖沙嘴', '尖沙咀'],
  ['深水步', '深水埗'],
  ['石峽尾', '石硤尾'],
  ['石峡尾', '石硤尾'],
  ['砲台山', '炮台山'],
  ['紅勘', '紅磡'],
  ['地鐵', '港鐵'],
  ['mtr', '港鐵'],
  ['mrt', '港鐵'],
  ['mk', '旺角'],
  ['tst', '尖沙咀'],
  ['tsw', '天水圍'],
  ['cwb', '銅鑼灣'],
  ['ssp', '深水埗'],
  ['紅van', '小巴'],
  ['綠van', '小巴'],
  ['van仔', '小巴'],
];

const HK_SEARCH_ALIASES_BY_LENGTH: Array<[string, string]> = [...HK_SEARCH_ALIASES].sort(
  (a, b) => b[0].length - a[0].length || a[0].localeCompare(b[0])
);

/** 只套用繁簡字對照，保留原文間距（供聯網查詢使用）。 */
function applyHkSearchCharMap(text: string): string {
  let out = '';
  for (const ch of text) out += HK_SEARCH_CHAR_MAP[ch] ?? ch;
  return out;
}

/**
 * 搜尋文字正規化：全形轉半形、英文轉小寫、繁簡常見字統一、
 * 別名統一（地鐵／MTR → 港鐵等），並移除間距與標點。
 * 查詢與候選名稱／關鍵字／副標題均經此處理後才匹配。
 */
export function normalizeHkSearchText(raw: string): string {
  if (!raw) return '';
  const halfWidth = raw.replace(/[！-～]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
  );
  let text = applyHkSearchCharMap(halfWidth.toLowerCase());
  text = text.replace(/[\s·・\-_\/\\|.,，。、:：;；()（）\[\]【】「」『』'"’‘“”!?！？+＋&＆@＠#＃*＊~～]/g, '');
  // 屋邨俗寫「村」與正式「邨」互通（杏花村＝杏花邨）。只影響搜尋，不改顯示名稱。
  text = text.replace(/村/g, '邨');
  for (const [alias, canonical] of HK_SEARCH_ALIASES_BY_LENGTH) {
    if (text.includes(alias)) text = text.split(alias).join(canonical);
  }
  return text;
}

export type HkLocationCandidateSource =
  | 'gps'
  | 'personal'
  | 'local'
  | 'offline'
  | 'online'
  | 'custom';

export interface HkLocationCandidateWithSource {
  candidate: HkLocationCandidate;
  source: HkLocationCandidateSource;
}

/** 去重時保留的來源優先次序（數值愈大愈優先）。 */
const HK_SOURCE_DEDUPE_PRIORITY: Record<HkLocationCandidateSource, number> = {
  personal: 5,
  gps: 4,
  local: 3,
  offline: 2,
  online: 1,
  custom: 0,
};

/** 排序時各來源的加分（個人常用優先，線上結果不被本地車站埋沒）。 */
const HK_SOURCE_RANK_BONUS: Record<HkLocationCandidateSource, number> = {
  personal: 200,
  gps: 180,
  online: 90,
  local: 60,
  offline: 40,
  custom: -500,
};

const HK_STATION_SUFFIXES = ['港鐵站', '輕鐵站', '電車站', '巴士站', '小巴站', '站'];

function hkCandidateCoreName(name: string): string {
  return normalizeHkSearchText(name.split('（')[0].split('(')[0]);
}

function hkMatchScore(query: string, candidate: HkLocationCandidate): number {
  if (!query) return 0;
  const core = hkCandidateCoreName(candidate.name);
  const full = normalizeHkSearchText(candidate.name);
  if (core === query || full === query) return 1000;
  if (HK_STATION_SUFFIXES.some((suffix) => core === `${query}${suffix}`)) return 950;
  if (HK_STATION_SUFFIXES.some((suffix) => query === `${core}${suffix}`)) return 900;
  const keywords = (candidate.keywords || []).map(normalizeHkSearchText);
  if (core.startsWith(query)) return 700;
  if (keywords.some((k) => k === query)) return 650;
  if (core.includes(query) || full.includes(query)) return 550;
  if (keywords.some((k) => k.startsWith(query))) return 450;
  if (keywords.some((k) => k.includes(query))) return 350;
  if (normalizeHkSearchText(candidate.subtitle).includes(query)) return 250;
  if (normalizeHkSearchText(candidate.district).includes(query)) return 200;
  return 0;
}

/**
 * 合併多來源候選後重新排序：
 * - 完全匹配行先，其次個人常用／GPS，再按匹配程度排序；
 * - 線上地標保證有最多三個進入頭八位，不被本地車站埋沒；
 * - 按名稱去重，保留較高優先來源，並以其餘來源補齊座標等資料；
 * - 未驗證純文字（custom）永遠排最後。
 */
export function rankHkLocationCandidates(
  rawQuery: string,
  candidatesWithSource: HkLocationCandidateWithSource[]
): HkLocationCandidate[] {
  const query = normalizeHkSearchText(rawQuery);

  interface Entry {
    candidate: HkLocationCandidate;
    source: HkLocationCandidateSource;
    score: number;
    index: number;
  }
  const byKey = new Map<string, Entry>();
  const entries: Entry[] = [];

  candidatesWithSource.forEach(({ candidate, source }, index) => {
    const fullKey = normalizeHkSearchText(candidate.name);
    if (!fullKey) return;
    // 同站不同寫法（如「旺角站」與「旺角港鐵站」）視為同一地點去重，
    // 但須地區相同，避免合併不同地區的同名地點。
    const core = hkCandidateCoreName(candidate.name);
    const coreNoSuffix = HK_STATION_SUFFIXES.reduce(
      (acc, suffix) => (acc.endsWith(suffix) && acc.length > suffix.length ? acc.slice(0, -suffix.length) : acc),
      core
    );
    const stationKey =
      coreNoSuffix !== core
        ? `station:${coreNoSuffix}|${normalizeHkSearchText(candidate.district)}`
        : null;
    const existing =
      byKey.get(fullKey) ?? (stationKey ? byKey.get(stationKey) : undefined);

    if (existing) {
      const keepNew =
        HK_SOURCE_DEDUPE_PRIORITY[source] >
        HK_SOURCE_DEDUPE_PRIORITY[existing.source];
      const kept = keepNew ? candidate : existing.candidate;
      const other = keepNew ? existing.candidate : candidate;
      existing.candidate = {
        ...kept,
        district: kept.district || other.district,
        lat: kept.lat ?? other.lat,
        lng: kept.lng ?? other.lng,
        verified: kept.verified || other.verified,
        keywords: kept.keywords?.length ? kept.keywords : other.keywords,
      };
      if (keepNew) existing.source = source;
      byKey.set(fullKey, existing);
      if (stationKey) byKey.set(stationKey, existing);
      return;
    }

    const entry: Entry = { candidate, source, score: 0, index };
    entries.push(entry);
    byKey.set(fullKey, entry);
    if (stationKey) byKey.set(stationKey, entry);
  });

  for (const entry of entries) {
    entry.score =
      hkMatchScore(query, entry.candidate) +
      HK_SOURCE_RANK_BONUS[entry.source] +
      (entry.candidate.verified ? 20 : 0) +
      (typeof entry.candidate.lat === 'number' &&
      typeof entry.candidate.lng === 'number'
        ? 10
        : 0);
  }

  const sorted = [...entries].sort(
    (a, b) => b.score - a.score || a.index - b.index
  );
  const customs = sorted.filter((e) => e.source === 'custom');
  const ranked = sorted.filter((e) => e.source !== 'custom');

  // 保證線上地標進入頭八位：如頭八位線上結果少於三個，
  // 將其餘最佳線上結果插入完全匹配之後的位置。
  if (query && ranked.length > 8) {
    const onlineTotal = ranked.filter((e) => e.source === 'online').length;
    const wantedInHead = Math.min(3, onlineTotal);
    let inHead = ranked.slice(0, 8).filter((e) => e.source === 'online').length;
    const insertPositions = [2, 4, 6];
    let posIdx = 0;
    while (inHead < wantedInHead) {
      const from = ranked.findIndex((e, i) => i >= 8 && e.source === 'online');
      if (from === -1) break;
      const [moved] = ranked.splice(from, 1);
      let insertAt = insertPositions[posIdx++] ?? 7;
      // 不插在完全匹配結果之前。
      while (
        insertAt < ranked.length &&
        hkMatchScore(query, ranked[insertAt - 1]?.candidate ?? moved.candidate) >= 900 &&
        insertAt < 8
      ) {
        insertAt += 1;
      }
      ranked.splice(Math.min(insertAt, 7), 0, moved);
      inHead += 1;
    }
  }

  return [...ranked, ...customs].map((e) => e.candidate);
}

export const MTR_STATION_COORDS: Record<string, { lat: number; lng: number }> = {
  CEN: { lat: 22.2819, lng: 114.1582 },
  ADM: { lat: 22.279, lng: 114.1646 },
  TST: { lat: 22.2976, lng: 114.1722 },
  JOR: { lat: 22.3049, lng: 114.1717 },
  YMT: { lat: 22.313, lng: 114.1707 },
  MOK: { lat: 22.3192, lng: 114.1694 },
  PRE: { lat: 22.3245, lng: 114.1683 },
  SSP: { lat: 22.3307, lng: 114.1622 },
  CSW: { lat: 22.3354, lng: 114.1562 },
  LCK: { lat: 22.3372, lng: 114.1483 },
  MEF: { lat: 22.338, lng: 114.1376 },
  LAK: { lat: 22.3484, lng: 114.1262 },
  KWH: { lat: 22.3632, lng: 114.1312 },
  KWF: { lat: 22.357, lng: 114.1279 },
  TSW: { lat: 22.3736, lng: 114.1178 },
  KET: { lat: 22.2812, lng: 114.1289 },
  HKU: { lat: 22.284, lng: 114.1355 },
  SYP: { lat: 22.2857, lng: 114.1426 },
  SHW: { lat: 22.2866, lng: 114.1517 },
  WAC: { lat: 22.2775, lng: 114.1731 },
  CAB: { lat: 22.2804, lng: 114.185 },
  TIH: { lat: 22.2827, lng: 114.1917 },
  FOH: { lat: 22.2881, lng: 114.1942 },
  NOP: { lat: 22.2912, lng: 114.2008 },
  QUB: { lat: 22.2879, lng: 114.2097 },
  TAK: { lat: 22.2847, lng: 114.2165 },
  SWH: { lat: 22.2821, lng: 114.2208 },
  SKW: { lat: 22.279, lng: 114.2292 },
  HFC: { lat: 22.2768, lng: 114.2398 },
  CHW: { lat: 22.2643, lng: 114.2367 },
  WHA: { lat: 22.3051, lng: 114.1897 },
  HOM: { lat: 22.3093, lng: 114.1829 },
  SKM: { lat: 22.332, lng: 114.1684 },
  KOT: { lat: 22.3369, lng: 114.1762 },
  LOF: { lat: 22.338, lng: 114.1872 },
  WTS: { lat: 22.3418, lng: 114.1938 },
  DIH: { lat: 22.3401, lng: 114.2016 },
  CHH: { lat: 22.3349, lng: 114.2089 },
  KOB: { lat: 22.3235, lng: 114.2141 },
  NTK: { lat: 22.3155, lng: 114.2192 },
  KWT: { lat: 22.3122, lng: 114.2264 },
  LAT: { lat: 22.3067, lng: 114.233 },
  YAT: { lat: 22.2979, lng: 114.2372 },
  TIK: { lat: 22.3042, lng: 114.2525 },
  TUM: { lat: 22.3953, lng: 113.9731 },
  SIH: { lat: 22.4119, lng: 113.9788 },
  TIS: { lat: 22.4481, lng: 114.0049 },
  LOP: { lat: 22.4478, lng: 114.0254 },
  YUL: { lat: 22.4461, lng: 114.0352 },
  KSR: { lat: 22.4347, lng: 114.0634 },
  TWW: { lat: 22.3686, lng: 114.1097 },
  NAC: { lat: 22.3269, lng: 114.1535 },
  AUS: { lat: 22.3048, lng: 114.1665 },
  ETS: { lat: 22.2956, lng: 114.1753 },
  HUH: { lat: 22.3029, lng: 114.1816 },
  TKW: { lat: 22.3173, lng: 114.1874 },
  SUW: { lat: 22.3257, lng: 114.1886 },
  KAT: { lat: 22.3304, lng: 114.1993 },
  HIK: { lat: 22.3646, lng: 114.1714 },
  TAW: { lat: 22.373, lng: 114.1785 },
  CKT: { lat: 22.3749, lng: 114.1862 },
  STW: { lat: 22.3772, lng: 114.1948 },
  CIO: { lat: 22.3827, lng: 114.2036 },
  SHM: { lat: 22.3879, lng: 114.2086 },
  TSH: { lat: 22.4091, lng: 114.2229 },
  HEO: { lat: 22.4175, lng: 114.2259 },
  MOS: { lat: 22.4247, lng: 114.2315 },
  WKS: { lat: 22.4294, lng: 114.2439 },
  EXC: { lat: 22.2816, lng: 114.1749 },
  MKK: { lat: 22.3223, lng: 114.1726 },
  SHT: { lat: 22.3827, lng: 114.1879 },
  FOT: { lat: 22.3954, lng: 114.1984 },
  UNI: { lat: 22.4133, lng: 114.2102 },
  TAP: { lat: 22.4447, lng: 114.1704 },
  TWO: { lat: 22.4511, lng: 114.1651 },
  FAN: { lat: 22.492, lng: 114.1387 },
  SHS: { lat: 22.5012, lng: 114.1281 },
  TKO: { lat: 22.3074, lng: 114.2601 },
  LHP: { lat: 22.2959, lng: 114.2712 },
  HAH: { lat: 22.3156, lng: 114.2644 },
  POA: { lat: 22.3226, lng: 114.2581 },
  HOK: { lat: 22.2849, lng: 114.1583 },
  KOW: { lat: 22.3048, lng: 114.1615 },
  OLY: { lat: 22.3177, lng: 114.1602 },
  TSY: { lat: 22.3585, lng: 114.1069 },
  SUN: { lat: 22.3316, lng: 114.0289 },
  TUC: { lat: 22.2892, lng: 113.9412 },
  OCP: { lat: 22.2486, lng: 114.1743 },
  WCH: { lat: 22.2481, lng: 114.168 },
  LET: { lat: 22.2422, lng: 114.156 },
  SOH: { lat: 22.2425, lng: 114.1489 },
  AIR: { lat: 22.3159, lng: 113.9367 },
  AWE: { lat: 22.3215, lng: 113.941 },
  DIS: { lat: 22.3156, lng: 114.045 },
};

/**
 * 港鐵站英文名（及常見英文別名）。輕鐵／電車資料本身已有 nameEn；
 * 港鐵站以往只有中文，所以 "Mong Kok"、"Central" 一類查詢對不上本地車站。
 */
const MTR_STATION_SEARCH_EN: Record<string, string[]> = {
  CEN: ['Central'],
  ADM: ['Admiralty'],
  TST: ['Tsim Sha Tsui'],
  JOR: ['Jordan'],
  YMT: ['Yau Ma Tei'],
  MOK: ['Mong Kok', 'MK'],
  PRE: ['Prince Edward'],
  SSP: ['Sham Shui Po'],
  CSW: ['Cheung Sha Wan'],
  LCK: ['Lai Chi Kok'],
  MEF: ['Mei Foo'],
  LAK: ['Lai King'],
  KWH: ['Kwai Hing'],
  KWF: ['Kwai Fong'],
  TSW: ['Tsuen Wan'],
  KET: ['Kennedy Town'],
  HKU: ['HKU', 'Hong Kong University'],
  SYP: ['Sai Ying Pun'],
  SHW: ['Sheung Wan'],
  WAC: ['Wan Chai'],
  CAB: ['Causeway Bay', 'CWB'],
  TIH: ['Tin Hau'],
  FOH: ['Fortress Hill'],
  NOP: ['North Point'],
  QUB: ['Quarry Bay'],
  TAK: ['Tai Koo'],
  SWH: ['Sai Wan Ho'],
  SKW: ['Shau Kei Wan'],
  HFC: ['Heng Fa Chuen'],
  CHW: ['Chai Wan'],
  WHA: ['Whampoa'],
  HOM: ['Ho Man Tin'],
  SKM: ['Shek Kip Mei'],
  KOT: ['Kowloon Tong'],
  LOF: ['Lok Fu'],
  WTS: ['Wong Tai Sin'],
  DIH: ['Diamond Hill'],
  CHH: ['Choi Hung'],
  KOB: ['Kowloon Bay'],
  NTK: ['Ngau Tau Kok'],
  KWT: ['Kwun Tong'],
  LAT: ['Lam Tin'],
  YAT: ['Yau Tong'],
  TIK: ['Tiu Keng Leng'],
  TUM: ['Tuen Mun'],
  SIH: ['Siu Hong'],
  TIS: ['Tin Shui Wai'],
  LOP: ['Long Ping'],
  YUL: ['Yuen Long'],
  KSR: ['Kam Sheung Road'],
  TWW: ['Tsuen Wan West'],
  NAC: ['Nam Cheong'],
  AUS: ['Austin'],
  ETS: ['East Tsim Sha Tsui', 'East TST'],
  HUH: ['Hung Hom'],
  TKW: ['To Kwa Wan'],
  SUW: ['Sung Wong Toi'],
  KAT: ['Kai Tak'],
  HIK: ['Hin Keng'],
  TAW: ['Tai Wai'],
  CKT: ['Che Kung Temple'],
  STW: ['Sha Tin Wai'],
  CIO: ['City One'],
  SHM: ['Shek Mun'],
  TSH: ['Tai Shui Hang'],
  HEO: ['Heng On'],
  MOS: ['Ma On Shan'],
  WKS: ['Wu Kai Sha'],
  EXC: ['Exhibition Centre'],
  MKK: ['Mong Kok East'],
  SHT: ['Sha Tin'],
  FOT: ['Fo Tan'],
  RAC: ['Racecourse'],
  UNI: ['University'],
  TAP: ['Tai Po Market'],
  TWO: ['Tai Wo'],
  FAN: ['Fanling'],
  SHS: ['Sheung Shui'],
  LOW: ['Lo Wu'],
  LMC: ['Lok Ma Chau'],
  TKO: ['Tseung Kwan O'],
  LHP: ['LOHAS Park', 'Lohas Park'],
  HAH: ['Hang Hau'],
  POA: ['Po Lam'],
  HOK: ['Hong Kong'],
  KOW: ['Kowloon'],
  OLY: ['Olympic'],
  TSY: ['Tsing Yi'],
  SUN: ['Sunny Bay'],
  TUC: ['Tung Chung'],
  OCP: ['Ocean Park'],
  WCH: ['Wong Chuk Hang'],
  LET: ['Lei Tung'],
  SOH: ['South Horizons'],
  AIR: ['Airport', 'Hong Kong International Airport'],
  AWE: ['AsiaWorld-Expo', 'Asia World Expo'],
  DIS: ['Disneyland Resort', 'Disneyland'],
};

let cachedAllCuratedCandidates: HkLocationCandidate[] | null = null;

function getAllCuratedCandidates(): HkLocationCandidate[] {
  if (cachedAllCuratedCandidates) return cachedAllCuratedCandidates;
  const byCode = new Map<
    string,
    { code: string; nameTc: string; lines: string[]; lat?: number; lng?: number }
  >();
  for (const line of HK_MTR_LINES) {
    for (const sta of line.stations) {
      const existing = byCode.get(sta.code);
      if (existing) {
        if (!existing.lines.includes(line.nameTc)) {
          existing.lines.push(line.nameTc);
        }
      } else {
        const coords = MTR_STATION_COORDS[sta.code];
        byCode.set(sta.code, {
          code: sta.code,
          nameTc: sta.nameTc,
          lines: [line.nameTc],
          lat: coords?.lat,
          lng: coords?.lng,
        });
      }
    }
  }
  const mtrStationCandidates: HkLocationCandidate[] = Array.from(byCode.values()).map(
    (item) => ({
      id: `mtr-${item.code}`,
      name: `${item.nameTc}港鐵站`,
      subtitle: `港鐵站 · ${item.lines.join('／')}`,
      district: item.nameTc,
      category: 'mtr',
      verified: true,
      lat: item.lat,
      lng: item.lng,
      keywords: [
        item.nameTc,
        `${item.nameTc}站`,
        item.code.toLowerCase(),
        ...item.lines,
        ...(MTR_STATION_SEARCH_EN[item.code] ?? []).flatMap((en) => [en, `${en} station`]),
      ],
    })
  );

  // 常用街道／屋苑／地標本地快搜別名（第 1 層 0ms 子字串模糊匹配，補足站點表未覆蓋嘅熱門街名）
  const localStreetLandmarks: HkLocationCandidate[] = [
    {
      id: 'local-chung-on-st',
      name: '眾安街（荃灣）',
      subtitle: '荃灣區 · 街道／商業區',
      district: '荃灣',
      category: 'landmark',
      verified: true,
      lat: 22.36999,
      lng: 114.1168,
      keywords: ['眾安', '眾安街', 'chung on', 'chung on street', '荃灣'],
    },
    {
      id: 'local-tin-shing-court',
      name: '天盛苑（天水圍）',
      subtitle: '元朗區 · 居屋／商場',
      district: '天水圍',
      category: 'landmark',
      verified: true,
      lat: 22.4487,
      lng: 114.00253,
      keywords: ['天盛', '天盛苑', '天盛商場', 'tin shing', '天水圍', 'tsw'],
    },
    {
      id: 'local-panda-hotel',
      name: '悅來酒店／悅來坊（荃灣）',
      subtitle: '荃灣區 · 酒店／商場',
      district: '荃灣',
      category: 'landmark',
      verified: true,
      lat: 22.36909,
      lng: 114.12067,
      keywords: ['悅來', '悅來酒店', '悅來坊', 'panda hotel', 'panda place', '荃灣'],
    },
  ];

  // All 68 verified HK Light Rail stations (505, 506P, 507, 610, 614, 614P, 615, 615P, 705, 706, 751, 751P, 761P)
  const lrtStationCandidates: HkLocationCandidate[] = HK_LRT_STATIONS.map((sta) => ({
    id: `lrt-${sta.id}`,
    name: `${sta.nameTc}輕鐵站`,
    subtitle: `輕鐵站（${sta.districtTc}） · 路線 ${sta.routes.join('／')}`,
    district: sta.districtTc,
    category: 'lrt',
    verified: true,
    lat: sta.lat,
    lng: sta.lon,
    keywords: [
      sta.nameTc,
      `${sta.nameTc}站`,
      `${sta.nameTc}輕鐵`,
      `${sta.nameTc}輕鐵站`,
      sta.nameEn.toLowerCase(),
      sta.code.toLowerCase(),
      '輕鐵',
      ...sta.routes,
    ],
  }));

  // Deduplicated verified HK Tramways stations (Eastbound / Westbound / Happy Valley)
  const tramByName = new Map<
    string,
    {
      firstId: string;
      nameTc: string;
      nameEn: string;
      districtTc: string;
      lat: number;
      lng: number;
      dirs: Set<string>;
      codes: Set<string>;
    }
  >();
  for (const t of HK_TRAM_STOPS) {
    const key = t.nameTc.trim();
    const existing = tramByName.get(key);
    if (existing) {
      existing.dirs.add(t.dirLabelTc);
      existing.codes.add(t.code);
    } else {
      tramByName.set(key, {
        firstId: t.id,
        nameTc: key,
        nameEn: t.nameEn,
        districtTc: t.districtTc,
        lat: t.lat,
        lng: t.lon,
        dirs: new Set([t.dirLabelTc]),
        codes: new Set([t.code]),
      });
    }
  }
  const tramStationCandidates: HkLocationCandidate[] = Array.from(tramByName.values()).map(
    (item) => {
      const displayName =
        item.nameTc.includes('總站') || item.nameTc.includes('電車')
          ? item.nameTc
          : `${item.nameTc}電車站`;
      const dirsText = Array.from(item.dirs).join('／');
      return {
        id: `tram-${item.firstId}`,
        name: displayName,
        subtitle: `香港電車（叮叮 · ${item.districtTc} · ${dirsText}）`,
        district: item.districtTc,
        category: 'tram',
        verified: true,
        lat: item.lat,
        lng: item.lng,
        keywords: [
          item.nameTc,
          `${item.nameTc}電車站`,
          `${item.nameTc}叮叮`,
          item.nameEn.toLowerCase(),
          item.districtTc,
          '電車',
          '叮叮',
          ...Array.from(item.codes).map((c) => c.toLowerCase()),
        ],
      };
    }
  );

  cachedAllCuratedCandidates = [
    ...localStreetLandmarks,
    ...mtrStationCandidates,
    ...lrtStationCandidates,
    ...tramStationCandidates,
  ];
  return cachedAllCuratedCandidates;
}

const KNOWN_DISTRICTS = [
  '錦田',
  '錦上路',
  '八鄉',
  '石崗',
  '洪水橋',
  '落馬洲',
  '天水圍',
  '元朗',
  '屯門',
  '深井',
  '荃灣',
  '大窩口',
  '葵芳',
  '葵興',
  '葵涌',
  '青衣',
  '美孚',
  '荔枝角',
  '長沙灣',
  '深水埗',
  '太子',
  '旺角',
  '大角咀',
  '奧運',
  '油麻地',
  '佐敦',
  '尖沙咀',
  '尖東',
  '紅磡',
  '何文田',
  '黃埔',
  '九龍城',
  '土瓜灣',
  '九龍塘',
  '黃大仙',
  '鑽石山',
  '啟德',
  '九龍灣',
  '牛頭角',
  '觀塘',
  '藍田',
  '油塘',
  '西貢',
  '清水灣',
  '將軍澳',
  '坑口',
  '寶琳',
  '康城',
  '大圍',
  '沙田',
  '火炭',
  '馬鞍山',
  '大埔',
  '粉嶺',
  '上水',
  '中環',
  '上環',
  '西環',
  '西營盤',
  '堅尼地城',
  '金鐘',
  '灣仔',
  '銅鑼灣',
  '天后',
  '炮台山',
  '北角',
  '鰂魚涌',
  '太古',
  '西灣河',
  '筲箕灣',
  '柴灣',
  '黃竹坑',
  '香港仔',
  '鴨脷洲',
  '赤柱',
  '山頂',
  '跑馬地',
  '石塘咀',
  '東涌',
  '機場',
  '離島',
];

const SUBAREA_TO_DISTRICT: Array<{ tokens: string[]; district: string }> = [
  {
    // 「市中心」太泛：青衣市中心、沙田市中心會被誤判成屯門。
    tokens: ['良景', '田景', '建生', '山景', '大興', '安定', '友愛', '蝴蝶', '三聖', '龍門', '藍地', '亦園', '泥圍', '鍾屋村', '輕鐵車廠', '澤豐', '銀圍', '蔡意橋', '河田', '石排', '鳴琴', '青松', '麒麟', '兆麟', '豐景園', '景峰', '鳳地', '何福堂', '新墟', '杯渡', '青雲', '建安', '青山村', '美樂', '屯門碼頭', '兆禧', '屯門泳池', '海皇路'],
    district: '屯門',
  },
  {
    tokens: ['樂湖', '賞湖', '美湖', '翠湖', '嘉湖', '天瑞', '天耀', '天慈', '天湖', '銀座', '天榮', '天悅', '天秀', '濕地公園', '天恆', '天恒', '天逸', '天富', '頌富', '屏山', '坑尾村', '聚星樓'],
    district: '天水圍',
  },
  {
    tokens: ['水邊圍', '豐年路', '康樂路', '大棠路', '塘坊村', '灰沙圍'],
    district: '元朗',
  },
  {
    tokens: ['跑馬地', '黃泥涌道', '禮頓道', '樂活道', '養和醫院', '快活谷'],
    district: '跑馬地',
  },
  {
    tokens: ['春秧街', '書局街', '健康街', '電照街', '木星街', '琉璃街'],
    district: '北角',
  },
  {
    tokens: ['屈地街', '水街', '東邊街', '西邊街', '正街', '修打蘭街', '德輔道西'],
    district: '西營盤',
  },
  {
    tokens: ['太康街', '太安街', '太古城道', '船塢里', '芬尼街', '柏架山道'],
    district: '太古',
  },
];

export function getAllCuratedHkPlaces(): HkLocationCandidate[] {
  return getAllCuratedCandidates();
}

export function inferHkDistrictFromText(text: string): string {
  const clean = text.trim();
  if (!clean) return '';
  const normalized = normalizeHkSearchText(clean);
  for (const sub of SUBAREA_TO_DISTRICT) {
    if (
      sub.tokens.some((tok) => normalized.includes(normalizeHkSearchText(tok)))
    ) {
      return sub.district;
    }
  }
  for (const d of KNOWN_DISTRICTS) {
    if (normalized.includes(normalizeHkSearchText(d))) return d;
  }
  const lower = clean.toLowerCase();
  if (lower.includes('kam tin') || lower.includes('pat heung') || lower.includes('shek kong')) {
    return '錦田';
  }
  if (lower.includes('tin shui wai') || lower.includes('kingswood') || lower.includes('locwood')) {
    return '天水圍';
  }
  if (lower.includes('leung king') || lower.includes('tin king') || lower.includes('tuen mun')) {
    return '屯門';
  }
  if (lower.includes('tsuen wan') || lower.includes('悅來') || lower.includes('如心')) return '荃灣';
  if (lower.includes('central') || lower.includes('ifc')) return '中環';
  if (lower.includes('lai chi kok')) return '荔枝角';
  if (lower.includes('kwun tong') || lower.includes('apm')) return '觀塘';
  if (lower.includes('sha tin')) return '沙田';
  if (lower.includes('yuen long')) return '元朗';
  if (lower.includes('causeway bay')) return '銅鑼灣';
  if (lower.includes('wan chai')) return '灣仔';
  if (lower.includes('tsim sha tsui')) return '尖沙咀';
  if (lower.includes('mong kok')) return '旺角';
  if (lower.includes('sai kung')) return '西貢';
  if (lower.includes('stanley')) return '赤柱';
  if (lower.includes('happy valley')) return '跑馬地';
  if (lower.includes('kennedy town')) return '堅尼地城';
  if (lower.includes('shau kei wan')) return '筲箕灣';
  return '';
}

export function getFeaturedHkLocationCandidates(): HkLocationCandidate[] {
  // Never return hardcoded global preset places; user-saved personal places come exclusively from per-user storage.
  return [];
}

export function searchLocalHkLocationCandidates(
  rawQuery: string,
  limit = 16
): HkLocationCandidate[] {
  const q = normalizeHkSearchText(rawQuery);
  if (!q) return [];

  const scored: Array<{ item: HkLocationCandidate; score: number }> = [];
  for (const item of getAllCuratedCandidates()) {
    const nameNorm = normalizeHkSearchText(item.name);
    const subNorm = normalizeHkSearchText(item.subtitle);
    const keywordsNorm = (item.keywords || []).map(normalizeHkSearchText);
    const exactKw = keywordsNorm.some((k) => k === q);
    const kwStarts = keywordsNorm.some((k) => k.startsWith(q));
    const kwMatch = keywordsNorm.some((k) => k.includes(q));
    let score = 0;
    if (
      nameNorm === q ||
      HK_STATION_SUFFIXES.some((suffix) => nameNorm === `${q}${suffix}`)
    ) {
      score += 100;
    } else if (nameNorm.startsWith(q)) {
      score += 64;
    } else if (nameNorm.includes(q)) {
      score += 46;
    } else if (exactKw) {
      score += 42;
    } else if (kwStarts) {
      score += 38;
    } else if (kwMatch) {
      score += 34;
    } else if (subNorm.includes(q)) {
      score += 15;
    }

    if (score > 0) {
      if (item.category === 'landmark' || item.category === 'bus_hub') score += 6;
      if (item.category === 'mtr' || item.category === 'lrt' || item.category === 'tram') score += 4;
      scored.push({ item, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}

export type OnlineHkLocationSearchError = 'offline' | 'rate_limited' | 'failed' | null;

export interface FetchOnlineHkLocationCandidatesResult {
  candidates: HkLocationCandidate[];
  error: OnlineHkLocationSearchError;
}

/**
 * Nominatim 公開服務使用政策要求：每秒最多一個請求、結果須快取，
 * 不得用作即時自動完成。以下以全域佇列保證請求間隔，
 * 並以記憶體加 localStorage 快取已搜尋的查詢（設上限及期限）。
 */
const NOMINATIM_MIN_INTERVAL_MS = 1100;
// v1 曾把 countrycodes=hk 的空結果快取 7 日。換鍵後舊的空快取不會再被讀取。
const NOMINATIM_CACHE_STORAGE_KEY = 'hk_transit_location_online_cache_v3';
const NOMINATIM_CACHE_MAX_ENTRIES = 50;
const NOMINATIM_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const NOMINATIM_EMPTY_CACHE_TTL_MS = 2 * 60 * 1000;

interface NominatimCacheEntry {
  key: string;
  ts: number;
  candidates: HkLocationCandidate[];
}

function nominatimCacheTtlMs(entry: NominatimCacheEntry): number {
  return entry.candidates.length > 0 ? NOMINATIM_CACHE_TTL_MS : NOMINATIM_EMPTY_CACHE_TTL_MS;
}

let nominatimMemoryCache: Map<string, NominatimCacheEntry> | null = null;
let nominatimChain: Promise<unknown> = Promise.resolve();
let lastNominatimStartedAt = 0;
let nominatimRateLimitedUntil = 0;

function loadNominatimCache(): Map<string, NominatimCacheEntry> {
  if (nominatimMemoryCache) return nominatimMemoryCache;
  const cache = new Map<string, NominatimCacheEntry>();
  try {
    const raw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(NOMINATIM_CACHE_STORAGE_KEY)
        : null;
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const now = Date.now();
        for (const entry of parsed as NominatimCacheEntry[]) {
          if (
            entry &&
            typeof entry.key === 'string' &&
            typeof entry.ts === 'number' &&
            Array.isArray(entry.candidates) &&
            now - entry.ts < nominatimCacheTtlMs(entry)
          ) {
            cache.set(entry.key, entry);
          }
        }
      }
    }
  } catch {
    // 快取損壞或儲存不可用時，改用空白記憶體快取。
  }
  nominatimMemoryCache = cache;
  return cache;
}

function persistNominatimCache(): void {
  try {
    if (typeof localStorage === 'undefined' || !nominatimMemoryCache) return;
    const entries = Array.from(nominatimMemoryCache.values())
      .sort((a, b) => a.ts - b.ts)
      .slice(-NOMINATIM_CACHE_MAX_ENTRIES);
    localStorage.setItem(NOMINATIM_CACHE_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // 儲存空間不足時只保留記憶體快取，不影響搜尋。
  }
}

function getCachedOnlineCandidates(
  key: string
): HkLocationCandidate[] | undefined {
  const cache = loadNominatimCache();
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.ts >= nominatimCacheTtlMs(entry)) {
    cache.delete(key);
    persistNominatimCache();
    return undefined;
  }
  return entry.candidates;
}

function setCachedOnlineCandidates(
  key: string,
  candidates: HkLocationCandidate[]
): void {
  const cache = loadNominatimCache();
  cache.delete(key);
  cache.set(key, { key, ts: Date.now(), candidates });
  while (cache.size > NOMINATIM_CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  persistNominatimCache();
}

function sleepUnlessAborted(
  ms: number,
  signal?: AbortSignal
): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve(false);
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve(true);
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      resolve(false);
    };
    signal?.addEventListener('abort', onAbort);
  });
}

/**
 * 所有 Nominatim 請求（搜尋及反向地理編碼）共用同一佇列，
 * 保證相鄰請求開始時間相隔最少約 1.1 秒；已取消的請求不會發出。
 */
function enqueueNominatimRequest<T>(
  signal: AbortSignal | undefined,
  abortedValue: T,
  task: (markStarted: () => void) => Promise<T>
): Promise<T> {
  const run = nominatimChain.then(async (): Promise<T> => {
    if (signal?.aborted) return abortedValue;
    const waitMs = lastNominatimStartedAt + NOMINATIM_MIN_INTERVAL_MS - Date.now();
    if (waitMs > 0) {
      const elapsed = await sleepUnlessAborted(waitMs, signal);
      if (!elapsed) return abortedValue;
    }
    return task(() => {
      lastNominatimStartedAt = Date.now();
    });
  });
  nominatimChain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

/**
 * Nominatim 的 viewbox 為 left,top,right,bottom（西、北、東、南）。
 * 範圍覆蓋香港島、九龍、新界及離島，不伸入澳門。
 */
export const HK_NOMINATIM_VIEWBOX = '113.80,22.58,114.50,22.13';

const HK_GEO_BOUNDS = {
  minLat: 22.13,
  maxLat: 22.58,
  minLng: 113.8,
  maxLng: 114.5,
};

const NOMINATIM_ISO_KEYS = [
  'ISO3166-2-lvl2',
  'ISO3166-2-lvl3',
  'ISO3166-2-lvl4',
  'ISO3166-2-lvl5',
  'ISO3166-2-lvl6',
];

export interface NominatimSearchRow {
  place_id?: number;
  name?: string;
  display_name?: string;
  type?: string;
  class?: string;
  lat?: string | number;
  lon?: string | number;
  address?: Record<string, unknown>;
  namedetails?: Record<string, unknown>;
}

function nominatimAddressStrings(
  address: Record<string, unknown> | undefined
): Record<string, string> {
  if (!address) return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(address)) {
    if (typeof value === 'string') out[key] = value;
  }
  return out;
}

/**
 * Nominatim 現把香港標成 country_code=cn、ISO3166-2=CN-HK。
 * 只用座標方框會撈到貼近邊境的深圳結果，所以有行政區代碼時以代碼為準。
 */
export function isHongKongNominatimPlace(row: NominatimSearchRow): boolean {
  const address = nominatimAddressStrings(row.address);
  const countryCode = (address.country_code || '').trim().toLowerCase();
  if (countryCode === 'hk') return true;
  if (countryCode && countryCode !== 'cn') return false;

  const isoCodes = NOMINATIM_ISO_KEYS.map((key) => (address[key] || '').trim().toUpperCase()).filter(
    Boolean
  );
  if (isoCodes.some((code) => code === 'HK' || code.endsWith('-HK'))) return true;
  if (isoCodes.length > 0) return false;

  const admin = [address.country, address.state, address.region, address.state_district, address.city, address.county]
    .filter(Boolean)
    .join(' ');
  if (/香港|hong\s*kong/i.test(admin)) return true;
  if (/深圳|廣東|广东|澳門|澳门|macau|macao|廣州|广州/i.test(admin)) return false;

  const lat = typeof row.lat === 'number' ? row.lat : Number(row.lat);
  const lng = typeof row.lon === 'number' ? row.lon : Number(row.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return (
    lat >= HK_GEO_BOUNDS.minLat &&
    lat <= HK_GEO_BOUNDS.maxLat &&
    lng >= HK_GEO_BOUNDS.minLng &&
    lng <= HK_GEO_BOUNDS.maxLng
  );
}

/**
 * 聯網搜尋網址。不可只設 countrycodes=hk：Nominatim 會回傳空陣列，
 * 屋苑、商場、街道因而全部搜尋不到。hk,cn 加上香港範圍，再由
 * isHongKongNominatimPlace 丟掉內地同名地點。
 */
export function buildHkNominatimSearchUrl(rawQuery: string): string {
  const q = applyHkSearchCharMap(rawQuery.trim());
  const params = new URLSearchParams({
    format: 'json',
    countrycodes: 'hk,cn',
    viewbox: HK_NOMINATIM_VIEWBOX,
    bounded: '1',
    'accept-language': 'zh-HK,zh-TW,zh,en',
    addressdetails: '1',
    namedetails: '1',
    limit: '10',
    q,
  });
  return `https://nominatim.openstreetmap.org/search?${params.toString()}`;
}

/**
 * 查詢要對得上名稱、英文名或別名，避免 Nominatim 模糊命中無關地點
 * （例如「外灘」回傳「戶外康樂中心」）。比對經正規化，所以 IFC、
 * Harbour City、簡體字仍對到中文正式名稱。
 */
export function nominatimRowMatchesQuery(row: NominatimSearchRow, rawQuery: string): boolean {
  const needles = new Set<string>();
  const full = normalizeHkSearchText(rawQuery);
  if (full.length >= 2) needles.add(full);
  for (const token of rawQuery.split(/\s+/)) {
    const norm = normalizeHkSearchText(token);
    if (norm.length >= 2) needles.add(norm);
  }
  if (needles.size === 0) return false;

  const properNames: string[] = [];
  if (typeof row.name === 'string') properNames.push(row.name);
  if (row.namedetails) {
    for (const value of Object.values(row.namedetails)) {
      if (typeof value === 'string') properNames.push(value);
    }
  }
  const properNorms = properNames
    .map((value) => normalizeHkSearchText(value))
    .filter((value) => value.length >= 2);
  const displayNorm = normalizeHkSearchText(row.display_name || '');

  for (const needle of needles) {
    if (displayNorm.includes(needle)) return true;
    if (properNorms.some((value) => value.includes(needle))) return true;
    if (properNorms.some((value) => needle.includes(value))) return true;
  }
  return false;
}

export function mapNominatimSearchRows(
  rows: unknown,
  fallbackQuery = ''
): HkLocationCandidate[] {
  if (!Array.isArray(rows)) return [];
  const candidates: HkLocationCandidate[] = [];
  const seen = new Set<string>();

  rows.forEach((row, idx) => {
    if (!row || typeof row !== 'object') return;
    const r = row as NominatimSearchRow;
    if (!isHongKongNominatimPlace(r)) return;
    if (!r.name && !r.display_name) return;
    if (fallbackQuery.trim() && !nominatimRowMatchesQuery(r, fallbackQuery)) return;
    const addr = nominatimAddressStrings(r.address);
    const primaryName =
      r.name?.trim() ||
      addr.mall ||
      addr.building ||
      addr.tourism ||
      addr.office ||
      addr.amenity ||
      addr.shop ||
      addr.commercial ||
      addr.residential ||
      addr.village ||
      addr.hamlet ||
      addr.locality ||
      addr.road ||
      (r.display_name || '').split(',')[0]?.trim() ||
      fallbackQuery;
    const rawDistrict =
      addr.village ||
      addr.suburb ||
      addr.quarter ||
      addr.neighbourhood ||
      addr.locality ||
      addr.town ||
      addr.city_district ||
      addr.county ||
      '';
    const district =
      inferHkDistrictFromText(primaryName) ||
      inferHkDistrictFromText(`${rawDistrict} ${r.display_name || ''}`) ||
      rawDistrict.replace(/區$/, '').trim() ||
      '香港';
    const road = addr.road && addr.road !== primaryName ? addr.road : undefined;
    const typeTag =
      r.type === 'mall' || r.class === 'shop'
        ? '商場'
        : r.type === 'hotel'
        ? '酒店'
        : r.type === 'station' || r.type === 'bus_station'
        ? '車站／樞紐'
        : r.type === 'apartments' || r.type === 'residential'
        ? '屋苑'
        : '';
    const subtitle =
      [district, typeTag, road].filter(Boolean).join(' · ') || '香港真實地點（OSM）';
    const lat = Number(r.lat);
    const lng = Number(r.lon);
    const displayLabel =
      district && district !== '香港' && !primaryName.includes(district)
        ? `${primaryName}（${district}）`
        : primaryName;
    const dedupeKey = normalizeHkSearchText(displayLabel);
    if (!dedupeKey || seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    candidates.push({
      id: `nom-${r.place_id || idx}-${primaryName}`,
      name: displayLabel,
      subtitle,
      district,
      category:
        r.type === 'bus_station' ? 'bus_hub' : r.type === 'station' ? 'mtr' : 'landmark',
      verified: true,
      lat: Number.isFinite(lat) ? lat : undefined,
      lng: Number.isFinite(lng) ? lng : undefined,
    });
  });

  return candidates;
}

export interface AlsSuggestedAddressPayload {
  SuggestedAddress?: Array<{
    Address?: {
      PremisesAddress?: {
        ChiPremisesAddress?: {
          BuildingName?: string;
          ChiStreet?: {
            StreetName?: string;
            BuildingNoFrom?: string;
          };
          ChiDistrict?: {
            DcDistrict?: string;
          };
          Region?: string;
        };
        GeospatialInformation?: {
          Latitude?: string | number;
          Longitude?: string | number;
        };
      };
    };
  }>;
}

export function buildHkAlsSearchUrl(rawQuery: string, limit = 5): string {
  const mappedQuery = applyHkSearchCharMap(rawQuery.trim());
  const params = new URLSearchParams({
    q: mappedQuery,
    n: String(limit),
  });
  return `https://www.als.gov.hk/lookup?${params.toString()}`;
}

export function mapAlsSuggestedAddresses(
  payload: AlsSuggestedAddressPayload | null | undefined
): HkLocationCandidate[] {
  const list = payload?.SuggestedAddress;
  if (!Array.isArray(list) || list.length === 0) return [];
  const seen = new Set<string>();
  const candidates: HkLocationCandidate[] = [];

  list.forEach((entry, idx) => {
    const prem = entry?.Address?.PremisesAddress;
    const chi = prem?.ChiPremisesAddress;
    if (!chi) return;
    const building = (chi.BuildingName || '').trim();
    const street = (chi.ChiStreet?.StreetName || '').trim();
    const rawDistrict = (chi.ChiDistrict?.DcDistrict || '').trim();
    const district =
      inferHkDistrictFromText(`${building} ${street} ${rawDistrict}`) ||
      rawDistrict.replace(/區$/, '').trim() ||
      '香港';

    const primaryName = building || street;
    if (!primaryName) return;

    const displayLabel =
      district && district !== '香港' && !primaryName.includes(district)
        ? `${primaryName}（${district}）`
        : primaryName;
    const dedupeKey = normalizeHkSearchText(displayLabel);
    if (!dedupeKey || seen.has(dedupeKey)) return;
    seen.add(dedupeKey);

    const lat = Number(prem?.GeospatialInformation?.Latitude);
    const lng = Number(prem?.GeospatialInformation?.Longitude);
    const subtitle = [rawDistrict || district, street !== primaryName ? street : '', '香港政府 ALS']
      .filter(Boolean)
      .join(' · ');

    candidates.push({
      id: `als-${idx}-${dedupeKey}`,
      name: displayLabel,
      subtitle,
      district,
      category: 'landmark',
      verified: true,
      lat: Number.isFinite(lat) ? lat : undefined,
      lng: Number.isFinite(lng) ? lng : undefined,
    });
  });

  return candidates;
}

async function fetchAlsHkLocationCandidates(
  rawQuery: string,
  signal?: AbortSignal
): Promise<HkLocationCandidate[]> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 3500);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(buildHkAlsSearchUrl(rawQuery, 5), {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as AlsSuggestedAddressPayload;
    return mapAlsSuggestedAddresses(data);
  } catch {
    return [];
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener('abort', onAbort);
  }
}

export async function fetchOnlineHkLocationCandidatesResult(
  rawQuery: string,
  signal?: AbortSignal
): Promise<FetchOnlineHkLocationCandidatesResult> {
  const q = rawQuery.trim();
  const cacheKey = normalizeHkSearchText(q);
  // 最少兩個字才進行聯網搜尋，避免單字查詢浪費請求配額。
  if (cacheKey.length < 2) return { candidates: [], error: null };

  const cached = getCachedOnlineCandidates(cacheKey);
  if (cached) return { candidates: cached, error: null };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { candidates: [], error: 'offline' };
  }

  // 第 2 層優先：香港政府官方 ALS API（免費免 Key，100% 香港地址，無內地同名污染）
  const alsCandidates = await fetchAlsHkLocationCandidates(q, signal);
  if (signal?.aborted) return { candidates: [], error: null };
  if (alsCandidates.length > 0) {
    setCachedOnlineCandidates(cacheKey, alsCandidates);
    return { candidates: alsCandidates, error: null };
  }

  // 備援：若 ALS 失敗或無結果，才 fallback 至 Nominatim
  if (Date.now() < nominatimRateLimitedUntil) {
    return { candidates: [], error: 'rate_limited' };
  }

  return enqueueNominatimRequest(
    signal,
    { candidates: [], error: null } as FetchOnlineHkLocationCandidatesResult,
    async (markStarted) => {
      // 排隊期間可能已有相同查詢完成，或狀態已改變，發出請求前再檢查。
      const cachedInQueue = getCachedOnlineCandidates(cacheKey);
      if (cachedInQueue) return { candidates: cachedInQueue, error: null } as FetchOnlineHkLocationCandidatesResult;
      if (signal?.aborted) return { candidates: [], error: null };
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return { candidates: [], error: 'offline' as const };
      }
      if (Date.now() < nominatimRateLimitedUntil) {
        return { candidates: [], error: 'rate_limited' as const };
      }

      const controller = new AbortController();
      let timedOut = false;
      const timeout = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 4500);
      const onAbort = () => controller.abort();
      signal?.addEventListener('abort', onAbort);

      try {
        const url = buildHkNominatimSearchUrl(q);
        markStarted();
        const res = await fetch(url, {
          method: 'GET',
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (res.status === 429) {
          const retryAfterSec = Number(res.headers.get('Retry-After'));
          const cooldownSec =
            Number.isFinite(retryAfterSec) && retryAfterSec > 0
              ? Math.min(Math.max(retryAfterSec, 2), 60)
              : 10;
          nominatimRateLimitedUntil = Date.now() + cooldownSec * 1000;
          return { candidates: [], error: 'rate_limited' as const };
        }
        if (!res.ok) return { candidates: [], error: 'failed' as const };
        const rawText = await res.text();
        const rows = rawText.trim() ? JSON.parse(rawText) : [];
        if (!Array.isArray(rows)) return { candidates: [], error: 'failed' as const };

        const candidates = mapNominatimSearchRows(rows, q);
        setCachedOnlineCandidates(cacheKey, candidates);
        return { candidates, error: null };
      } catch {
        if (signal?.aborted && !timedOut) {
          return { candidates: [], error: null };
        }
        if (
          typeof navigator !== 'undefined' &&
          navigator.onLine === false
        ) {
          return { candidates: [], error: 'offline' as const };
        }
        return { candidates: [], error: 'failed' as const };
      } finally {
        window.clearTimeout(timeout);
        signal?.removeEventListener('abort', onAbort);
      }
    }
  );
}

/** 保留舊介面供其他呼叫者使用；新程式應改用 Result 版本以取得錯誤狀態。 */
export async function fetchOnlineHkLocationCandidates(
  rawQuery: string,
  signal?: AbortSignal
): Promise<HkLocationCandidate[]> {
  const result = await fetchOnlineHkLocationCandidatesResult(rawQuery, signal);
  return result.candidates;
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
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestLocalHkLandmarks(
  lat: number,
  lng: number,
  limit = 4
): HkLocationCandidate[] {
  return getAllCuratedCandidates().filter(
    (c) => typeof c.lat === 'number' && typeof c.lng === 'number'
  )
    .map((c) => ({
      item: c,
      dist: haversineKm(lat, lng, c.lat as number, c.lng as number),
    }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, limit)
    .map(({ item, dist }) => ({
      ...item,
      subtitle: `${item.subtitle}（距離約 ${
        dist < 1 ? `${Math.round(dist * 1000)}m` : `${dist.toFixed(1)}km`
      }）`,
    }));
}

export async function reverseGeocodeHkLocation(
  lat: number,
  lng: number
): Promise<{ primary: HkLocationCandidate; nearby: HkLocationCandidate[] }> {
  const nearby = findNearestLocalHkLandmarks(lat, lng, 4);

  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    // 與聯網搜尋共用佇列，保證 Nominatim 請求間隔符合使用政策。
    const primary = await enqueueNominatimRequest<HkLocationCandidate | null>(
      undefined,
      null,
      async (markStarted) => {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 3000);
        try {
          const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
            String(lat)
          )}&lon=${encodeURIComponent(
            String(lng)
          )}&zoom=17&addressdetails=1&accept-language=zh-HK,zh-TW,en`;
          markStarted();
          const res = await fetch(url, {
            method: 'GET',
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          });
          if (res.status === 429) {
            nominatimRateLimitedUntil = Date.now() + 10_000;
            return null;
          }
          if (!res.ok) return null;
          interface ReverseResp {
            name?: string;
            display_name?: string;
            address?: {
              building?: string;
              amenity?: string;
              road?: string;
              suburb?: string;
              neighbourhood?: string;
              city_district?: string;
              town?: string;
            };
          }
          const rawText = await res.text();
          const data = (rawText.trim() ? JSON.parse(rawText) : {}) as ReverseResp;
          const addr = data.address || {};
          const rawDistrict =
            addr.suburb || addr.neighbourhood || addr.town || addr.city_district || '';
          const feature =
            data.name?.trim() || addr.building || addr.amenity || addr.road || '';
          const inferredDistrict =
            inferHkDistrictFromText(`${feature} ${rawDistrict}`) ||
            rawDistrict.replace(/區$/, '').trim() ||
            nearby[0]?.district ||
            '香港';
          const resolvedName =
            feature && inferredDistrict && !feature.includes(inferredDistrict)
              ? `${feature}（${inferredDistrict}）`
              : feature ||
                nearby[0]?.name ||
                `GPS 定位 (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

          return {
            id: `gps-${lat.toFixed(4)}-${lng.toFixed(4)}`,
            name: resolvedName,
            subtitle: `GPS 實時定位 (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
            district: inferredDistrict,
            category: 'gps' as const,
            verified: true,
            lat,
            lng,
          };
        } catch {
          // 失敗時改用最近的本地地標。
          return null;
        } finally {
          window.clearTimeout(timer);
        }
      }
    );
    if (primary) return { primary, nearby };
  }

  const nearest = nearby[0];
  return {
    primary: nearest
      ? {
          id: `gps-near-${nearest.id}`,
          name: nearest.name,
          subtitle: `GPS 附近香港地標 (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          district: nearest.district,
          category: 'gps',
          verified: true,
          lat,
          lng,
        }
      : {
          id: `gps-${lat.toFixed(4)}-${lng.toFixed(4)}`,
          name: `GPS 位置 (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          subtitle: '目前裝置座標',
          district: '香港',
          category: 'gps',
          verified: true,
          lat,
          lng,
        },
    nearby,
  };
}
