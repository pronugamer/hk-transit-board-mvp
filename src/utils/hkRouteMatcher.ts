import type {
  BusBoundPref,
  BusOperator,
  CommuteLeg,
  MtrDirectionPref,
  VerifiedLocationInfo,
} from '../types';
import {
  findNearestLocalHkLandmarks,
  haversineKm,
  inferHkDistrictFromText,
  searchLocalHkLocationCandidates,
} from './hkLocations';
import {
  HK_MTR_LINES,
  calcDistanceMeters,
  fetchBusRouteDirections,
  fetchBusRouteStops,
  getMtrLineMeta,
  type NearbyBusBoardRow,
} from './hkTransitApi';
import { findOfflinePackKmbRouteBetween } from './hkOfflinePack';
import {
  findLrtPathsBetween,
  findNearestLrtStations,
  findTramPathBetween,
  matchLrtStationFromText,
  type HkLrtStation,
  type LrtPathLeg,
  type TramDirection,
} from './hkLrtTramData';

export type HkRegionId =
  | 'tsw'
  | 'kt'
  | 'yl'
  | 'tm'
  | 'tw'
  | 'kc'
  | 'ssp'
  | 'mk'
  | 'tst'
  | 'ke'
  | 'st'
  | 'tp'
  | 'tko'
  | 'hk_cen'
  | 'hk_cwb'
  | 'hk_east'
  | 'hk_south'
  | 'lantau'
  | 'unknown';

export interface RouteEndpointInfo {
  /** Display-only alias. NEVER used by routing, region, station, bus, or coordinate lookup. */
  title?: string;
  /** Legacy optional alias. NEVER used by routing, region, station, bus, or coordinate lookup. */
  name?: string;
  verifiedLocation?: VerifiedLocationInfo | null;
  actualLocation?: string;
  district?: string;
  lat?: number;
  lng?: number;
}

export interface RecommendedHkRoute {
  id: string;
  title: string;
  subtitle: string;
  corridors: string[];
  legs: CommuteLeg[];
}

const REGION_KEYWORDS: Array<{ region: HkRegionId; tokens: string[] }> = [
  { region: 'tsw', tokens: ['天水圍', '樂湖', '賞湖', '美湖', '翠湖', '嘉湖', '天瑞', '天耀', '天慈', '天湖', '銀座', '天榮', '天悅', '天秀', '天恆', '天恒', '天逸', '天富', '頌富', '濕地', '聚星樓', '坑尾村', 'locwood'] },
  { region: 'kt', tokens: ['錦田', '錦上路', '八鄉', '石崗', '紅毛橋', '吉慶圍', '爾巒', '柏瓏', '上村', '大江埔', 'kam tin', 'kam sheung', 'pat heung', 'shek kong'] },
  { region: 'yl', tokens: ['元朗', '形點', 'yoho', '朗屏', '洪水橋', '洪福', '新田', '落馬洲', '水邊圍', '豐年路', '康樂路', '大棠路', '屏山', '塘坊村', '灰沙圍'] },
  { region: 'tm', tokens: ['屯門', '兆康', '良景', '田景', '建生', '山景', '大興', '安定', '友愛', '蝴蝶', '三聖', '美樂', '龍門', '青雲', '建安', '河田', '蔡意橋', '銀圍', '澤豐', '景峰', '鳳地', '何福堂', '新墟', '杯渡', '市中心', '藍地', '泥圍', '亦園', '鍾屋村', '鳴琴', '石排', '青松', '麒麟', '兆麟', '豐景園', '兆禧', 'v city', '黃金海岸', 'leung king', 'tin king'] },
  { region: 'tw', tokens: ['荃灣', '悅來', '如心', '大窩口', '綠楊', '海之戀', '荃新天地', '深井', '青龍頭'] },
  { region: 'kc', tokens: ['葵芳', '葵興', '葵涌', '荔景', '青衣'] },
  { region: 'ssp', tokens: ['荔枝角', '美孚', '長沙灣', '深水埗', '南昌', '石硤尾'] },
  { region: 'mk', tokens: ['旺角', '太子', '油麻地', '佐敦', '大角咀', '奧運', '朗豪坊'] },
  { region: 'tst', tokens: ['尖沙咀', '尖東', '紅磡', '西九', '九龍站', '海港城', 'k11', '何文田', '黃埔', '九龍城', '土瓜灣', '宋皇臺'] },
  { region: 'ke', tokens: ['觀塘', '九龍灣', '牛頭角', '黃大仙', '鑽石山', '啟德', '九龍塘', '彩虹', '藍田', '油塘', 'apm', 'megabox'] },
  { region: 'st', tokens: ['沙田', '大圍', '火炭', '科學園', '馬鞍山', '烏溪沙', '新城市'] },
  { region: 'tp', tokens: ['大埔', '太和', '粉嶺', '上水'] },
  { region: 'tko', tokens: ['將軍澳', '坑口', '寶琳', '康城', '調景嶺', 'popcorn', '西貢', '清水灣', '科技大學', '科大'] },
  { region: 'hk_cen', tokens: ['中環', '金鐘', '上環', '西環', '西營盤', '堅尼地城', '石塘咀', '屈地街', '香港大學', '香港站', 'ifc', '置地', '山頂'] },
  { region: 'hk_cwb', tokens: ['灣仔', '銅鑼灣', '天后', '炮台山', '跑馬地', '黃泥涌道', '樂活道', '會展', '時代廣場', 'happy valley'] },
  { region: 'hk_east', tokens: ['北角', '鰂魚涌', '太古', '太古城', '太古坊', '春秧街', '書局街', '西灣河', '筲箕灣', '柴灣'] },
  { region: 'hk_south', tokens: ['黃竹坑', '鴨脷洲', '香港仔', '海怡', '海洋公園', '赤柱', '淺水灣'] },
  { region: 'lantau', tokens: ['東涌', '機場', '博覽館', '欣澳', '迪士尼', '赤鱲角', '愉景灣', '梅窩'] },
];

function getEndpointLookupFields(ep: RouteEndpointInfo): {
  actualLocation: string;
  district: string;
  lat?: number;
  lng?: number;
} {
  const actualLocation = (ep.verifiedLocation?.name ?? ep.actualLocation ?? '').trim();
  const district = (ep.verifiedLocation?.district ?? ep.district ?? '').trim();
  const lat =
    typeof ep.verifiedLocation?.lat === 'number' && Number.isFinite(ep.verifiedLocation.lat)
      ? ep.verifiedLocation.lat
      : typeof ep.lat === 'number' && Number.isFinite(ep.lat)
      ? ep.lat
      : undefined;
  const lng =
    typeof ep.verifiedLocation?.lng === 'number' && Number.isFinite(ep.verifiedLocation.lng)
      ? ep.verifiedLocation.lng
      : typeof ep.lng === 'number' && Number.isFinite(ep.lng)
      ? ep.lng
      : undefined;
  return { actualLocation, district, lat, lng };
}

export function resolveHkRegion(ep: RouteEndpointInfo): {
  region: HkRegionId;
  districtLabel: string;
} {
  const fields = getEndpointLookupFields(ep);
  const combined = `${fields.actualLocation} ${fields.district}`.toLowerCase();
  for (const entry of REGION_KEYWORDS) {
    if (entry.tokens.some((tok) => combined.includes(tok))) {
      const inferred =
        fields.district ||
        inferHkDistrictFromText(combined) ||
        entry.tokens[0];
      return { region: entry.region, districtLabel: inferred };
    }
  }
  if (typeof fields.lat === 'number' && typeof fields.lng === 'number') {
    const nearest = findNearestLocalHkLandmarks(fields.lat, fields.lng, 1)[0];
    if (nearest) {
      for (const entry of REGION_KEYWORDS) {
        if (
          entry.tokens.some((tok) =>
            `${nearest.district} ${nearest.name}`.toLowerCase().includes(tok)
          )
        ) {
          return { region: entry.region, districtLabel: nearest.district };
        }
      }
    }
  }
  return {
    region: 'unknown',
    districtLabel: fields.district || inferHkDistrictFromText(combined) || '',
  };
}

function findNearestMtrOption(
  ep: RouteEndpointInfo,
  fallbackRegion: HkRegionId
): { lineCode: string; lineName: string; staCode: string; staName: string } | null {
  const fields = getEndpointLookupFields(ep);
  const combined = `${fields.actualLocation} ${fields.district}`;
  const combinedLower = combined.toLowerCase();

  // Landmark-priority overrides so Tsuen Wan West hubs & Kam Tin don't mis-map to TWL TSW
  if (
    ['荃灣西', '如心', '海之戀', '荃灣廣場'].some((kw) =>
      combinedLower.includes(kw.toLowerCase())
    )
  ) {
    return { lineCode: 'TML', lineName: '屯馬線', staCode: 'TWW', staName: '荃灣西站' };
  }
  if (
    ['錦田', '錦上路', '八鄉', '石崗', '柏瓏', '爾巒', '上村'].some((kw) =>
      combinedLower.includes(kw.toLowerCase())
    )
  ) {
    return { lineCode: 'TML', lineName: '屯馬線', staCode: 'KSR', staName: '錦上路站' };
  }

  for (const line of HK_MTR_LINES) {
    for (const sta of line.stations) {
      if (combined.includes(sta.nameTc)) {
        return {
          lineCode: line.code,
          lineName: line.nameTc,
          staCode: sta.code,
          staName: `${sta.nameTc}站`,
        };
      }
    }
  }
  if (typeof fields.lat === 'number' && typeof fields.lng === 'number') {
    const nearMtr = findNearestLocalHkLandmarks(fields.lat, fields.lng, 6).find(
      (c) => c.category === 'mtr'
    );
    if (nearMtr) {
      const staCode = nearMtr.id.replace('mtr-', '');
      const line = HK_MTR_LINES.find((l) => l.stations.some((s) => s.code === staCode));
      const sta = line?.stations.find((s) => s.code === staCode);
      if (line && sta) {
        return {
          lineCode: line.code,
          lineName: line.nameTc,
          staCode: sta.code,
          staName: `${sta.nameTc}站`,
        };
      }
    }
  }

  const defaults: Partial<Record<HkRegionId, { lineCode: string; staCode: string }>> = {
    tsw: { lineCode: 'TML', staCode: 'TIS' },
    kt: { lineCode: 'TML', staCode: 'KSR' },
    yl: { lineCode: 'TML', staCode: 'YUL' },
    tm: { lineCode: 'TML', staCode: 'TUM' },
    tw: { lineCode: 'TWL', staCode: 'TSW' },
    kc: { lineCode: 'TWL', staCode: 'KWF' },
    ssp: { lineCode: 'TWL', staCode: 'LCK' },
    mk: { lineCode: 'TWL', staCode: 'MOK' },
    tst: { lineCode: 'TWL', staCode: 'TST' },
    ke: { lineCode: 'KTL', staCode: 'KWT' },
    st: { lineCode: 'EAL', staCode: 'SHT' },
    tp: { lineCode: 'EAL', staCode: 'TAP' },
    tko: { lineCode: 'TKL', staCode: 'TKO' },
    hk_cen: { lineCode: 'TWL', staCode: 'CEN' },
    hk_cwb: { lineCode: 'ISL', staCode: 'CAB' },
    hk_east: { lineCode: 'ISL', staCode: 'QUB' },
    hk_south: { lineCode: 'SIL', staCode: 'WCH' },
    lantau: { lineCode: 'TCL', staCode: 'TUC' },
  };
  const def = defaults[fallbackRegion];
  if (!def) return null;
  const line = getMtrLineMeta(def.lineCode);
  const sta = line?.stations.find((s) => s.code === def.staCode);
  if (!line || !sta) return null;
  return {
    lineCode: line.code,
    lineName: line.nameTc,
    staCode: sta.code,
    staName: `${sta.nameTc}站`,
  };
}

function buildBusOption(params: {
  id: string;
  operator: BusOperator;
  route: string;
  bound: BusBoundPref;
  directionDest: string;
  boardStop: string;
  alightStop: string;
  rideMinutes: number;
  headwayMinutes: number;
  walkPre?: number;
  walkPost?: number;
  corridors: string[];
  subtitle: string;
}): RecommendedHkRoute {
  const opLabel = params.operator === 'kmb' ? '九巴' : '城巴';
  return {
    id: params.id,
    title: `${opLabel} ${params.route} · 往 ${params.directionDest}`,
    subtitle: params.subtitle,
    corridors: params.corridors,
    legs: [
      {
        id: `${params.id}-w1`,
        mode: 'walk',
        lineName: '步行至巴士站',
        boardStop: '起點位置',
        alightStop: params.boardStop,
        rideMinutes: params.walkPre ?? 4,
        headwayMinutes: 0,
      },
      {
        id: `${params.id}-bus`,
        mode: 'bus',
        lineName: `${opLabel} ${params.route}`,
        boardStop: params.boardStop,
        alightStop: params.alightStop,
        directionDest: params.directionDest,
        rideMinutes: params.rideMinutes,
        headwayMinutes: params.headwayMinutes,
        busOperator: params.operator,
        busRoute: params.route,
        busBound: params.bound,
        busServiceType: '1',
      },
      {
        id: `${params.id}-w2`,
        mode: 'walk',
        lineName: '步行至目的地',
        boardStop: params.alightStop,
        alightStop: '目的地入口',
        rideMinutes: params.walkPost ?? 4,
        headwayMinutes: 0,
      },
    ],
  };
}

function buildMtrOption(params: {
  id: string;
  lineCode: string;
  staCode: string;
  direction: MtrDirectionPref;
  directionDest: string;
  boardStop: string;
  alightStop: string;
  rideMinutes: number;
  corridors: string[];
  subtitle: string;
}): RecommendedHkRoute {
  const line = getMtrLineMeta(params.lineCode);
  const lineName = line?.nameTc || '港鐵';
  return {
    id: params.id,
    title: `港鐵 ${lineName} · 往 ${params.directionDest}`,
    subtitle: params.subtitle,
    corridors: params.corridors,
    legs: [
      {
        id: `${params.id}-w1`,
        mode: 'walk',
        lineName: '步行至港鐵站',
        boardStop: '起點位置',
        alightStop: params.boardStop,
        rideMinutes: 5,
        headwayMinutes: 0,
      },
      {
        id: `${params.id}-mtr`,
        mode: 'mtr',
        lineName,
        boardStop: params.boardStop,
        alightStop: params.alightStop,
        directionDest: params.directionDest,
        rideMinutes: params.rideMinutes,
        headwayMinutes: 3,
        mtrLine: params.lineCode,
        mtrStation: params.staCode,
        mtrDirection: params.direction,
      },
      {
        id: `${params.id}-w2`,
        mode: 'walk',
        lineName: '步行至目的地',
        boardStop: params.alightStop,
        alightStop: '目的地入口',
        rideMinutes: 5,
        headwayMinutes: 0,
      },
    ],
  };
}

function resolveLrtStationForEndpoint(ep: RouteEndpointInfo, reg: HkRegionId): HkLrtStation | null {
  const fields = getEndpointLookupFields(ep);
  const byText = matchLrtStationFromText(`${fields.actualLocation} ${fields.district}`);
  if (byText) return byText;
  if (typeof fields.lat === 'number' && typeof fields.lng === 'number' && ['tsw', 'yl', 'tm'].includes(reg)) {
    const near = findNearestLrtStations(fields.lat, fields.lng, 1)[0];
    if (near && near.distanceMeters <= 1800) return near;
  }
  return null;
}

function buildLrtOption(params: {
  id: string;
  leg: LrtPathLeg;
  corridors: string[];
  subtitle: string;
}): RecommendedHkRoute {
  const { leg } = params;
  return {
    id: params.id,
    title: `輕鐵 ${leg.routeNo} · 往 ${leg.directionDestTc}`,
    subtitle: params.subtitle,
    corridors: params.corridors,
    legs: [
      {
        id: `${params.id}-w1`,
        mode: 'walk',
        lineName: '步行至輕鐵站',
        boardStop: '起點位置',
        alightStop: `${leg.boardNameTc}輕鐵站`,
        rideMinutes: 3,
        headwayMinutes: 0,
      },
      {
        id: `${params.id}-lrt`,
        mode: 'lrt',
        lineName: `輕鐵 ${leg.routeNo}`,
        boardStop: `${leg.boardNameTc}輕鐵站`,
        alightStop: `${leg.alightNameTc}輕鐵站`,
        directionDest: leg.directionDestTc,
        rideMinutes: leg.rideMinutes,
        headwayMinutes: 6,
        lrtRoute: leg.routeNo,
        lrtBoardId: leg.boardId,
        lrtAlightId: leg.alightId,
      },
      {
        id: `${params.id}-w2`,
        mode: 'walk',
        lineName: '步行至目的地',
        boardStop: `${leg.alightNameTc}輕鐵站`,
        alightStop: '目的地入口',
        rideMinutes: 3,
        headwayMinutes: 0,
      },
    ],
  };
}

function buildLrtComboOption(params: {
  id: string;
  legs: LrtPathLeg[];
  corridors: string[];
}): RecommendedHkRoute {
  const first = params.legs[0];
  const last = params.legs[params.legs.length - 1];
  const routeChain = params.legs.map((l) => `輕鐵 ${l.routeNo}`).join(' → ');
  const hubText = params.legs.slice(0, -1).map((l) => `${l.alightNameTc}站轉`).join(' ');
  const mappedLegs: CommuteLeg[] = [
    {
      id: `${params.id}-w1`,
      mode: 'walk',
      lineName: '步行至輕鐵站',
      boardStop: '起點位置',
      alightStop: `${first.boardNameTc}輕鐵站`,
      rideMinutes: 3,
      headwayMinutes: 0,
    },
  ];
  params.legs.forEach((leg, idx) => {
    mappedLegs.push({
      id: `${params.id}-lrt-${idx + 1}`,
      mode: 'lrt',
      lineName: `輕鐵 ${leg.routeNo}`,
      boardStop: `${leg.boardNameTc}輕鐵站`,
      alightStop: `${leg.alightNameTc}輕鐵站`,
      directionDest: leg.directionDestTc,
      rideMinutes: leg.rideMinutes,
      headwayMinutes: 6,
      lrtRoute: leg.routeNo,
      lrtBoardId: leg.boardId,
      lrtAlightId: leg.alightId,
    });
  });
  mappedLegs.push({
    id: `${params.id}-w2`,
    mode: 'walk',
    lineName: '步行至目的地',
    boardStop: `${last.alightNameTc}輕鐵站`,
    alightStop: '目的地入口',
    rideMinutes: 3,
    headwayMinutes: 0,
  });

  return {
    id: params.id,
    title: `${routeChain}（於${hubText}車）`,
    subtitle: `${first.boardNameTc} → ${hubText} ${last.routeNo} 至 ${last.alightNameTc}（共 ${params.legs.reduce((s, l) => s + l.stopCount, 0)} 站）`,
    corridors: params.corridors,
    legs: mappedLegs,
  };
}

function buildTramOption(params: {
  id: string;
  direction: TramDirection;
  directionLabelTc: string;
  boardStopId: string;
  boardStopName: string;
  alightStopId: string;
  alightStopName: string;
  stopCount: number;
  rideMinutes: number;
  corridors: string[];
}): RecommendedHkRoute {
  return {
    id: params.id,
    title: `香港電車（叮叮） · ${params.directionLabelTc}`,
    subtitle: `${params.boardStopName} → ${params.alightStopName}（約 ${params.stopCount} 站 · 約 ${params.rideMinutes} 分鐘）`,
    corridors: params.corridors,
    legs: [
      {
        id: `${params.id}-w1`,
        mode: 'walk',
        lineName: '步行至電車站',
        boardStop: '起點位置',
        alightStop: `${params.boardStopName}電車站`,
        rideMinutes: 3,
        headwayMinutes: 0,
      },
      {
        id: `${params.id}-tram`,
        mode: 'tram',
        lineName:
          params.direction === 'eastbound'
            ? '電車（東行）'
            : params.direction === 'westbound'
            ? '電車（西行）'
            : '電車（跑馬地線）',
        boardStop: `${params.boardStopName}電車站`,
        alightStop: `${params.alightStopName}電車站`,
        directionDest: params.directionLabelTc,
        rideMinutes: params.rideMinutes,
        headwayMinutes: 4,
        tramDirection: params.direction,
        tramBoardId: params.boardStopId,
        tramAlightId: params.alightStopId,
      },
      {
        id: `${params.id}-w2`,
        mode: 'walk',
        lineName: '步行至目的地',
        boardStop: `${params.alightStopName}電車站`,
        alightStop: '目的地入口',
        rideMinutes: 3,
        headwayMinutes: 0,
      },
    ],
  };
}

export function getRecommendedHkRoutes(
  origin: RouteEndpointInfo,
  destination: RouteEndpointInfo
): RecommendedHkRoute[] {
  const oFields = getEndpointLookupFields(origin);
  const dFields = getEndpointLookupFields(destination);
  const oRes = resolveHkRegion(origin);
  const dRes = resolveHkRegion(destination);
  const oReg = oRes.region;
  const dReg = dRes.region;

  const oLabel = oRes.districtLabel || oFields.actualLocation || '起點';
  const dLabel = dRes.districtLabel || dFields.actualLocation || '目的地';

  const oMtr = findNearestMtrOption(origin, oReg);
  const dMtr = findNearestMtrOption(destination, dReg);
  const oLrt = resolveLrtStationForEndpoint(origin, oReg);
  const dLrt = resolveLrtStationForEndpoint(destination, dReg);

  const distKm =
    typeof oFields.lat === 'number' &&
    typeof oFields.lng === 'number' &&
    typeof dFields.lat === 'number' &&
    typeof dFields.lng === 'number'
      ? haversineKm(oFields.lat, oFields.lng, dFields.lat, dFields.lng)
      : null;

  const routes: RecommendedHkRoute[] = [];

  // 0a. Intra-NW-NT (天水圍 / 元朗 / 屯門): Prioritize Light Rail & LRT/Bus/MTR Combinations
  const nwNtRegions: HkRegionId[] = ['tsw', 'yl', 'tm'];
  if (nwNtRegions.includes(oReg) && nwNtRegions.includes(dReg)) {
    if (oLrt && dLrt && oLrt.id !== dLrt.id) {
      const lrtPaths = findLrtPathsBetween(oLrt.id, dLrt.id, 4);
      for (const path of lrtPaths) {
        if (path.isDirect) {
          routes.push(
            buildLrtOption({
              id: `rec-${path.id}`,
              leg: path.legs[0],
              corridors: ['輕鐵', oLabel, dLabel, oLrt.nameTc, dLrt.nameTc],
              subtitle: `輕鐵 ${path.legs[0].routeNo} 直達 ${dLrt.nameTc}（${path.totalStops} 站 · 約 ${path.totalMinutes} 分鐘）`,
            })
          );
        } else {
          routes.push(
            buildLrtComboOption({
              id: `rec-${path.id}`,
              legs: path.legs,
              corridors: ['輕鐵', '轉乘組合', oLabel, dLabel, oLrt.nameTc, dLrt.nameTc],
            })
          );
        }
      }
    }

    // Add LRT + TML/Bus combination for TSW <-> Tuen Mun (e.g. 樂湖 <-> 良景)
    if ((oReg === 'tsw' && dReg === 'tm') || (oReg === 'tm' && dReg === 'tsw')) {
      const isTswToTm = oReg === 'tsw';
      const isLeungKingSide =
        `${oFields.actualLocation} ${dFields.actualLocation}`.includes('良景') ||
        `${oFields.actualLocation} ${dFields.actualLocation}`.includes('田景') ||
        `${oFields.actualLocation} ${dFields.actualLocation}`.includes('建生');

      // Multi-leg Combo: LRT feeder <-> TML <-> LRT 505/615P (both TSW->TM and TM->TSW)
      if (oLrt && dLrt) {
        if (isTswToTm) {
          const tswToHub =
            findLrtPathsBetween(oLrt.id, '430', 1)[0] ||
            findLrtPathsBetween(oLrt.id, '445', 1)[0];
          const hubToTm = findLrtPathsBetween('100', dLrt.id, 1)[0];
          if (tswToHub && hubToTm) {
            routes.push({
              id: `rec-combo-lrt-tml-lrt-${oLrt.id}-${dLrt.id}`,
              title: `轉乘組合：輕鐵 ${tswToHub.legs[0].routeNo} → 屯馬線 → 輕鐵 ${hubToTm.legs[0].routeNo}`,
              subtitle: `${oLrt.nameTc}乘輕鐵往天水圍站 → 屯馬線往兆康 → 輕鐵 ${hubToTm.legs[0].routeNo} 往${dLrt.nameTc}`,
              corridors: ['輕鐵', '屯馬線', '轉乘組合', oLabel, dLabel],
              legs: [
                {
                  id: 'combo-nw-w1',
                  mode: 'walk',
                  lineName: '步行至輕鐵站',
                  boardStop: '起點位置',
                  alightStop: `${oLrt.nameTc}輕鐵站`,
                  rideMinutes: 3,
                  headwayMinutes: 0,
                },
                {
                  id: 'combo-nw-lrt1',
                  mode: 'lrt',
                  lineName: `輕鐵 ${tswToHub.legs[0].routeNo}`,
                  boardStop: `${oLrt.nameTc}輕鐵站`,
                  alightStop: `${tswToHub.legs[0].alightNameTc}輕鐵站`,
                  directionDest: tswToHub.legs[0].directionDestTc,
                  rideMinutes: tswToHub.legs[0].rideMinutes,
                  headwayMinutes: 5,
                  lrtRoute: tswToHub.legs[0].routeNo,
                  lrtBoardId: oLrt.id,
                  lrtAlightId: tswToHub.legs[0].alightId,
                },
                {
                  id: 'combo-nw-tml',
                  mode: 'mtr',
                  lineName: '港鐵屯馬線',
                  boardStop: '天水圍站',
                  alightStop: '兆康站',
                  directionDest: '屯門',
                  rideMinutes: 5,
                  headwayMinutes: 4,
                  mtrLine: 'TML',
                  mtrStation: 'TIS',
                  mtrAlightStation: 'SIH',
                  mtrDirection: 'UP',
                },
                {
                  id: 'combo-nw-lrt2',
                  mode: 'lrt',
                  lineName: `輕鐵 ${hubToTm.legs[0].routeNo}`,
                  boardStop: '兆康輕鐵站',
                  alightStop: `${dLrt.nameTc}輕鐵站`,
                  directionDest: hubToTm.legs[0].directionDestTc,
                  rideMinutes: hubToTm.legs[0].rideMinutes,
                  headwayMinutes: 5,
                  lrtRoute: hubToTm.legs[0].routeNo,
                  lrtBoardId: '100',
                  lrtAlightId: dLrt.id,
                },
              ],
            });
          }
        } else {
          const tmToHub = findLrtPathsBetween(oLrt.id, '100', 1)[0];
          const hubToTsw =
            findLrtPathsBetween('430', dLrt.id, 1)[0] ||
            findLrtPathsBetween('445', dLrt.id, 1)[0];
          if (tmToHub && hubToTsw) {
            routes.push({
              id: `rec-combo-lrt-tml-lrt-${oLrt.id}-${dLrt.id}`,
              title: `轉乘組合：輕鐵 ${tmToHub.legs[0].routeNo} → 屯馬線 → 輕鐵 ${hubToTsw.legs[0].routeNo}`,
              subtitle: `${oLrt.nameTc}乘輕鐵往兆康 → 屯馬線往天水圍 → 輕鐵 ${hubToTsw.legs[0].routeNo} 往${dLrt.nameTc}`,
              corridors: ['輕鐵', '屯馬線', '轉乘組合', oLabel, dLabel],
              legs: [
                {
                  id: 'combo-nw-w1',
                  mode: 'walk',
                  lineName: '步行至輕鐵站',
                  boardStop: '起點位置',
                  alightStop: `${oLrt.nameTc}輕鐵站`,
                  rideMinutes: 3,
                  headwayMinutes: 0,
                },
                {
                  id: 'combo-nw-lrt1',
                  mode: 'lrt',
                  lineName: `輕鐵 ${tmToHub.legs[0].routeNo}`,
                  boardStop: `${oLrt.nameTc}輕鐵站`,
                  alightStop: '兆康輕鐵站',
                  directionDest: tmToHub.legs[0].directionDestTc,
                  rideMinutes: tmToHub.legs[0].rideMinutes,
                  headwayMinutes: 5,
                  lrtRoute: tmToHub.legs[0].routeNo,
                  lrtBoardId: oLrt.id,
                  lrtAlightId: '100',
                },
                {
                  id: 'combo-nw-tml',
                  mode: 'mtr',
                  lineName: '港鐵屯馬線',
                  boardStop: '兆康站',
                  alightStop: '天水圍站',
                  directionDest: '烏溪沙',
                  rideMinutes: 5,
                  headwayMinutes: 4,
                  mtrLine: 'TML',
                  mtrStation: 'SIH',
                  mtrAlightStation: 'TIS',
                  mtrDirection: 'DOWN',
                },
                {
                  id: 'combo-nw-lrt2',
                  mode: 'lrt',
                  lineName: `輕鐵 ${hubToTsw.legs[0].routeNo}`,
                  boardStop: `${hubToTsw.legs[0].boardNameTc}輕鐵站`,
                  alightStop: `${dLrt.nameTc}輕鐵站`,
                  directionDest: hubToTsw.legs[0].directionDestTc,
                  rideMinutes: hubToTsw.legs[0].rideMinutes,
                  headwayMinutes: 5,
                  lrtRoute: hubToTsw.legs[0].routeNo,
                  lrtBoardId: hubToTsw.legs[0].boardId,
                  lrtAlightId: dLrt.id,
                },
              ],
            });
          }
        }
      }

      if (isLeungKingSide) {
        routes.push(
          buildBusOption({
            id: isTswToTm ? 'rec-tsw-tm-269m-58m' : 'rec-tm-tsw-58m-269m',
            operator: 'kmb',
            route: isTswToTm ? '269M' : '58M',
            bound: isTswToTm ? 'outbound' : 'inbound',
            directionDest: isTswToTm ? '祖堯（紅橋／大欖轉 58M 往良景）' : '葵芳站（屯門公路轉乘）',
            boardStop: `${oLabel}巴士站`,
            alightStop: isTswToTm ? '屯門／良景巴士站' : `${dLabel}站`,
            rideMinutes: 26,
            headwayMinutes: 10,
            corridors: ['元朗公路', '屯門', '天水圍', '良景', '樂湖'],
            subtitle: isTswToTm
              ? '九巴 269M／69M 配合屯門線轉乘 58M／258D 往良景'
              : '九巴 58M 由良景出發經屯門公路／轉乘往天水圍',
          })
        );
      } else {
        routes.push(
          buildBusOption({
            id: isTswToTm ? 'rec-tsw-tm-b2p' : 'rec-tm-tsw-b2p',
            operator: 'kmb',
            route: '68A',
            bound: isTswToTm ? 'outbound' : 'inbound',
            directionDest: isTswToTm ? '青衣站（經屯門）' : '朗屏站（經藍地／洪水橋）',
            boardStop: `${oLabel}巴士站`,
            alightStop: `${dLabel}站`,
            rideMinutes: 24,
            headwayMinutes: 12,
            corridors: ['青山公路', '元朗公路', '天水圍', '屯門'],
            subtitle: '九巴 68A 經洪水橋及藍地往返天水圍／屯門',
          })
        );
      }
    }

    if (routes.length > 0) {
      return routes;
    }
  }

  // 0b. Intra-HK-Island North (中上環 / 灣仔銅鑼灣 / 港島東): Include Tram (叮叮) + ISL + CTB
  const hkIslandNorth: HkRegionId[] = ['hk_cen', 'hk_cwb', 'hk_east'];
  if (hkIslandNorth.includes(oReg) && hkIslandNorth.includes(dReg)) {
    const tramMatch = findTramPathBetween(
      { text: `${oFields.actualLocation} ${oFields.district}`, lat: oFields.lat, lon: oFields.lng },
      { text: `${dFields.actualLocation} ${dFields.district}`, lat: dFields.lat, lon: dFields.lng }
    );
    if (tramMatch) {
      routes.push(
        buildTramOption({
          id: `rec-hk-tram-${tramMatch.direction}-${tramMatch.boardStop.code}-${tramMatch.alightStop.code}`,
          direction: tramMatch.direction,
          directionLabelTc: tramMatch.directionLabelTc,
          boardStopId: tramMatch.boardStop.id,
          boardStopName: tramMatch.boardStop.nameTc,
          alightStopId: tramMatch.alightStop.id,
          alightStopName: tramMatch.alightStop.nameTc,
          stopCount: tramMatch.stopCount,
          rideMinutes: tramMatch.rideMinutes,
          corridors: ['電車', '叮叮', oLabel, dLabel, tramMatch.boardStop.nameTc, tramMatch.alightStop.nameTc],
        })
      );
    }
  }

  // 1. Tin Shui Wai -> Tsuen Wan (e.g. 樂湖居 -> 悅來酒店)
  if (oReg === 'tsw' && (dReg === 'tw' || dReg === 'kc')) {
    routes.push(
      buildBusOption({
        id: 'rec-tsw-tw-269m',
        operator: 'kmb',
        route: '269M',
        bound: 'outbound',
        directionDest: '祖堯',
        boardStop: origin.actualLocation?.includes('樂湖') ? '嘉湖山莊樂湖居' : `${oLabel}巴士站`,
        alightStop: destination.actualLocation?.includes('悅來') ? '大窩口站（悅來酒店）' : `${dLabel}站`,
        rideMinutes: 30,
        headwayMinutes: 12,
        corridors: ['3號幹線', '元朗公路', '大欖隧道', '屯門公路', '荃灣', '青山公路', '天水圍'],
        subtitle: '經大欖隧道及屯門公路直達荃灣／大窩口',
      }),
      buildBusOption({
        id: 'rec-tsw-tw-265m',
        operator: 'kmb',
        route: '265M',
        bound: 'outbound',
        directionDest: '麗瑤',
        boardStop: `${oLabel}巴士站`,
        alightStop: destination.actualLocation?.includes('悅來') ? '大窩口站（悅來酒店）' : `${dLabel}站`,
        rideMinutes: 33,
        headwayMinutes: 12,
        corridors: ['3號幹線', '元朗公路', '大欖隧道', '屯門公路', '荃灣', '天水圍'],
        subtitle: '經大欖隧道直達荃灣及大窩口',
      }),
      buildMtrOption({
        id: 'rec-tsw-tw-mtr',
        lineCode: 'TML',
        staCode: oMtr?.staCode || 'TIS',
        direction: 'DOWN',
        directionDest: '烏溪沙（荃灣西／美孚轉車）',
        boardStop: oMtr?.staName || '天水圍站',
        alightStop: dMtr?.staName || '荃灣西站',
        rideMinutes: 32,
        corridors: ['屯馬線', '荃灣線', '天水圍', '荃灣西', '大窩口'],
        subtitle: '港鐵屯馬線至荃灣西（或美孚轉荃灣線）',
      })
    );
    return routes;
  }

  // Reverse: Tsuen Wan / Kwai Tsing -> Tin Shui Wai
  if ((oReg === 'tw' || oReg === 'kc') && dReg === 'tsw') {
    routes.push(
      buildBusOption({
        id: 'rec-tw-tsw-269m',
        operator: 'kmb',
        route: '269M',
        bound: 'inbound',
        directionDest: '天水圍市中心',
        boardStop: origin.actualLocation?.includes('悅來') ? '大窩口站（悅來酒店）' : `${oLabel}巴士站`,
        alightStop: destination.actualLocation?.includes('樂湖') ? '嘉湖山莊樂湖居' : `${dLabel}站`,
        rideMinutes: 32,
        headwayMinutes: 12,
        corridors: ['3號幹線', '屯門公路', '大欖隧道', '元朗公路', '荃灣', '天水圍'],
        subtitle: '經屯門公路及大欖隧道直返天水圍',
      }),
      buildBusOption({
        id: 'rec-tw-tsw-265m',
        operator: 'kmb',
        route: '265M',
        bound: 'inbound',
        directionDest: '天恆邨',
        boardStop: `${oLabel}巴士站`,
        alightStop: `${dLabel}站`,
        rideMinutes: 34,
        headwayMinutes: 12,
        corridors: ['3號幹線', '屯門公路', '大欖隧道', '荃灣', '天水圍'],
        subtitle: '經大欖隧道直返天水圍',
      }),
      buildMtrOption({
        id: 'rec-tw-tsw-mtr',
        lineCode: oMtr?.lineCode === 'TML' ? 'TML' : 'TWL',
        staCode: oMtr?.staCode || 'TSW',
        direction: oMtr?.lineCode === 'TML' ? 'UP' : 'DOWN',
        directionDest:
          oMtr?.lineCode === 'TML' ? '屯門' : '中環（美孚轉屯馬線往天水圍）',
        boardStop: oMtr?.staName || '荃灣站',
        alightStop: dMtr?.staName || '天水圍站',
        rideMinutes: oMtr?.lineCode === 'TML' ? 22 : 34,
        corridors: ['屯馬線', '荃灣線', '荃灣西', '天水圍'],
        subtitle:
          oMtr?.lineCode === 'TML'
            ? '港鐵屯馬線（往屯門方向）直達天水圍站'
            : '荃灣線至美孚轉屯馬線往天水圍',
      })
    );
    return routes;
  }

  // 2. Tin Shui Wai <-> HK Island (Central / Wan Chai / CWB / HK East)
  if (oReg === 'tsw' && (dReg === 'hk_cen' || dReg === 'hk_cwb' || dReg === 'hk_east')) {
    routes.push(
      buildBusOption({
        id: 'rec-tsw-hk-969',
        operator: 'ctb',
        route: '969',
        bound: 'outbound',
        directionDest: '銅鑼灣（摩頓台）',
        boardStop: origin.actualLocation?.includes('樂湖') ? '嘉湖山莊樂湖居' : `${oLabel}巴士站`,
        alightStop:
          dReg === 'hk_cen'
            ? '中環（干諾道中）'
            : dReg === 'hk_east'
            ? '銅鑼灣轉港島線往北角／太古'
            : '銅鑼灣／灣仔',
        rideMinutes: dReg === 'hk_east' ? 54 : 46,
        headwayMinutes: 10,
        corridors: ['3號幹線', '大欖隧道', '西隧', '天水圍', '中環', '灣仔', '銅鑼灣'],
        subtitle: '經大欖隧道及西隧直達港島',
      }),
      buildBusOption({
        id: 'rec-tsw-hk-967',
        operator: 'ctb',
        route: '967',
        bound: 'outbound',
        directionDest: '金鐘（西）',
        boardStop: `${oLabel}巴士站`,
        alightStop: '中環／金鐘',
        rideMinutes: 44,
        headwayMinutes: 12,
        corridors: ['3號幹線', '大欖隧道', '西隧', '天水圍', '中環', '金鐘'],
        subtitle: '經大欖隧道及西隧特快往中環金鐘',
      }),
      buildMtrOption({
        id: 'rec-tsw-hk-mtr',
        lineCode: 'TML',
        staCode: 'TIS',
        direction: 'DOWN',
        directionDest: '烏溪沙（南昌轉東涌線往香港）',
        boardStop: '天水圍站',
        alightStop:
          dReg === 'hk_cen'
            ? '香港站／中環站'
            : dReg === 'hk_east'
            ? '北角／鰂魚涌／太古站'
            : '灣仔／銅鑼灣站',
        rideMinutes: dReg === 'hk_east' ? 48 : 40,
        corridors: ['屯馬線', '東涌線', '港島線', '天水圍', '中環'],
        subtitle: '屯馬線至南昌轉東涌線（或中環轉港島線）',
      })
    );
    return routes;
  }

  if ((oReg === 'hk_cen' || oReg === 'hk_cwb' || oReg === 'hk_east') && dReg === 'tsw') {
    routes.push(
      buildBusOption({
        id: 'rec-hk-tsw-969',
        operator: 'ctb',
        route: '969',
        bound: 'inbound',
        directionDest: '天水圍市中心',
        boardStop: `${oLabel}巴士站`,
        alightStop: destination.actualLocation?.includes('樂湖') ? '嘉湖山莊樂湖居' : `${dLabel}站`,
        rideMinutes: 48,
        headwayMinutes: 10,
        corridors: ['西隧', '3號幹線', '大欖隧道', '天水圍', '中環', '銅鑼灣'],
        subtitle: '經西隧及大欖隧道直返天水圍',
      }),
      buildBusOption({
        id: 'rec-hk-tsw-967',
        operator: 'ctb',
        route: '967',
        bound: 'inbound',
        directionDest: '天恩邨',
        boardStop: `${oLabel}巴士站`,
        alightStop: `${dLabel}站`,
        rideMinutes: 46,
        headwayMinutes: 12,
        corridors: ['西隧', '3號幹線', '大欖隧道', '天水圍', '中環'],
        subtitle: '經西隧及大欖隧道往天水圍北／嘉湖',
      }),
      buildMtrOption({
        id: 'rec-hk-tsw-mtr',
        lineCode: oReg === 'hk_cen' ? 'TCL' : 'ISL',
        staCode: oReg === 'hk_cen' ? 'HOK' : oMtr?.staCode || 'CAB',
        direction: oReg === 'hk_cen' ? 'UP' : 'DOWN',
        directionDest: oReg === 'hk_cen' ? '東涌（南昌轉屯馬線）' : '堅尼地城（中環轉線）',
        boardStop: oMtr?.staName || '中環／香港站',
        alightStop: '天水圍站',
        rideMinutes: 42,
        corridors: ['東涌線', '屯馬線', '中環', '天水圍'],
        subtitle: '港鐵至南昌轉屯馬線往天水圍',
      })
    );
    return routes;
  }

  // 3. Yuen Long <-> Tsuen Wan / HK Island
  if (
    (oReg === 'yl' && (dReg === 'tw' || dReg === 'kc')) ||
    ((oReg === 'tw' || oReg === 'kc') && dReg === 'yl')
  ) {
    const isOutbound = oReg === 'yl';
    routes.push(
      buildBusOption({
        id: isOutbound ? 'rec-yl-tw-68m' : 'rec-tw-yl-68m',
        operator: 'kmb',
        route: '68M',
        bound: isOutbound ? 'outbound' : 'inbound',
        directionDest: isOutbound ? '荃灣站' : '元朗（西）',
        boardStop: `${oLabel}巴士站`,
        alightStop: isOutbound ? '荃灣站' : `${dLabel}站`,
        rideMinutes: 25,
        headwayMinutes: 8,
        corridors: ['元朗公路', '大欖隧道', '屯門公路', '3號幹線', '荃灣', '元朗'],
        subtitle: isOutbound ? '經大欖隧道直達荃灣市中心' : '經大欖隧道直返元朗市中心',
      }),
      buildBusOption({
        id: isOutbound ? 'rec-yl-tw-269m' : 'rec-tw-yl-269m',
        operator: 'kmb',
        route: '269M',
        bound: isOutbound ? 'outbound' : 'inbound',
        directionDest: isOutbound ? '祖堯' : '天水圍市中心',
        boardStop: `${oLabel}巴士站`,
        alightStop: isOutbound ? '大窩口／荃灣' : `${dLabel}／大欖轉車站`,
        rideMinutes: 27,
        headwayMinutes: 12,
        corridors: ['大欖隧道', '屯門公路', '荃灣', '元朗'],
        subtitle: '經大欖隧道往返大窩口及荃灣',
      }),
      buildMtrOption({
        id: isOutbound ? 'rec-yl-tw-mtr' : 'rec-tw-yl-mtr',
        lineCode: isOutbound ? 'TML' : oMtr?.lineCode === 'TML' ? 'TML' : 'TWL',
        staCode: oMtr?.staCode || (isOutbound ? 'YUL' : 'TSW'),
        direction: isOutbound ? 'DOWN' : oMtr?.lineCode === 'TML' ? 'UP' : 'DOWN',
        directionDest: isOutbound
          ? '烏溪沙（荃灣西／美孚）'
          : oMtr?.lineCode === 'TML'
          ? '屯門'
          : '中環（美孚轉屯馬線）',
        boardStop: oMtr?.staName || (isOutbound ? '元朗站' : '荃灣站'),
        alightStop: dMtr?.staName || (isOutbound ? '荃灣西站' : '元朗站'),
        rideMinutes: oMtr?.lineCode === 'TML' || dMtr?.lineCode === 'TML' ? 16 : 26,
        corridors: ['屯馬線', '荃灣線', '元朗', '荃灣西'],
        subtitle: '港鐵屯馬線／荃灣線往返元朗與荃灣',
      })
    );
    return routes;
  }

  if (
    (oReg === 'yl' && (dReg === 'hk_cen' || dReg === 'hk_cwb' || dReg === 'hk_east')) ||
    ((oReg === 'hk_cen' || oReg === 'hk_cwb' || oReg === 'hk_east') && dReg === 'yl')
  ) {
    const isOutbound = oReg === 'yl';
    routes.push(
      buildBusOption({
        id: isOutbound ? 'rec-yl-hk-968' : 'rec-hk-yl-968',
        operator: 'kmb',
        route: '968',
        bound: isOutbound ? 'outbound' : 'inbound',
        directionDest: isOutbound ? '銅鑼灣（天后）' : '元朗（西）',
        boardStop: `${oLabel}巴士站`,
        alightStop: isOutbound
          ? dReg === 'hk_cen'
            ? '中環／干諾道中'
            : '銅鑼灣（天后）'
          : `${dLabel}站`,
        rideMinutes: 42,
        headwayMinutes: 8,
        corridors: ['3號幹線', '大欖隧道', '西隧', '元朗', '中環', '銅鑼灣'],
        subtitle: '經大欖隧道及西隧直達元朗與中環／銅鑼灣',
      }),
      buildMtrOption({
        id: isOutbound ? 'rec-yl-hk-mtr' : 'rec-hk-yl-mtr',
        lineCode: isOutbound ? 'TML' : oReg === 'hk_cen' ? 'TCL' : 'ISL',
        staCode: oMtr?.staCode || (isOutbound ? 'YUL' : 'CEN'),
        direction: isOutbound ? 'DOWN' : oReg === 'hk_cen' ? 'UP' : 'DOWN',
        directionDest: isOutbound ? '烏溪沙（南昌轉東涌線）' : '南昌轉屯馬線往元朗',
        boardStop: oMtr?.staName || (isOutbound ? '元朗站' : '中環站'),
        alightStop: dMtr?.staName || (isOutbound ? '香港／中環站' : '元朗站'),
        rideMinutes: 38,
        corridors: ['屯馬線', '東涌線', '元朗', '中環'],
        subtitle: '屯馬線與東涌線於南昌轉乘往返中環',
      })
    );
    return routes;
  }

  // 4. Tuen Mun <-> Tsuen Wan / HK Island
  if (
    (oReg === 'tm' && (dReg === 'tw' || dReg === 'kc')) ||
    ((oReg === 'tw' || oReg === 'kc') && dReg === 'tm')
  ) {
    const isOutbound = oReg === 'tm';
    routes.push(
      buildBusOption({
        id: isOutbound ? 'rec-tm-tw-60m' : 'rec-tw-tm-60m',
        operator: 'kmb',
        route: '60M',
        bound: isOutbound ? 'outbound' : 'inbound',
        directionDest: isOutbound ? '荃灣站' : '屯門站',
        boardStop: `${oLabel}巴士站`,
        alightStop: isOutbound ? '荃灣站' : `${dLabel}站`,
        rideMinutes: 26,
        headwayMinutes: 8,
        corridors: ['屯門公路', '屯門', '荃灣'],
        subtitle: '經屯門公路直達屯門與荃灣',
      }),
      buildBusOption({
        id: isOutbound ? 'rec-tm-tw-59m' : 'rec-tw-tm-59m',
        operator: 'kmb',
        route: '59M',
        bound: isOutbound ? 'outbound' : 'inbound',
        directionDest: isOutbound ? '荃灣站' : '屯門碼頭',
        boardStop: `${oLabel}巴士站`,
        alightStop: isOutbound ? '荃灣站' : `${dLabel}站`,
        rideMinutes: 28,
        headwayMinutes: 10,
        corridors: ['屯門公路', '屯門', '荃灣'],
        subtitle: '經屯門公路往返屯門碼頭及荃灣',
      }),
      buildMtrOption({
        id: isOutbound ? 'rec-tm-tw-mtr' : 'rec-tw-tm-mtr',
        lineCode: isOutbound ? 'TML' : oMtr?.lineCode === 'TML' ? 'TML' : 'TWL',
        staCode: oMtr?.staCode || (isOutbound ? 'TUM' : 'TSW'),
        direction: isOutbound ? 'DOWN' : oMtr?.lineCode === 'TML' ? 'UP' : 'DOWN',
        directionDest: isOutbound
          ? '烏溪沙（經荃灣西）'
          : oMtr?.lineCode === 'TML'
          ? '屯門'
          : '中環（美孚轉屯馬線）',
        boardStop: oMtr?.staName || (isOutbound ? '屯門站' : '荃灣站'),
        alightStop: dMtr?.staName || (isOutbound ? '荃灣西站' : '屯門站'),
        rideMinutes: oMtr?.lineCode === 'TML' || dMtr?.lineCode === 'TML' ? 20 : 28,
        corridors: ['屯馬線', '荃灣線', '屯門', '荃灣西'],
        subtitle: '港鐵屯馬線／荃灣線往返屯門與荃灣',
      })
    );
    return routes;
  }

  if (
    (oReg === 'tm' && (dReg === 'hk_cen' || dReg === 'hk_cwb' || dReg === 'hk_east')) ||
    ((oReg === 'hk_cen' || oReg === 'hk_cwb' || oReg === 'hk_east') && dReg === 'tm')
  ) {
    const isOutbound = oReg === 'tm';
    routes.push(
      buildBusOption({
        id: isOutbound ? 'rec-tm-hk-960' : 'rec-hk-tm-960',
        operator: 'kmb',
        route: '960',
        bound: isOutbound ? 'outbound' : 'inbound',
        directionDest: isOutbound ? '會展站' : '建生',
        boardStop: `${oLabel}巴士站`,
        alightStop: isOutbound ? (dReg === 'hk_cen' ? '中環／干諾道中' : '灣仔／會展站') : `${dLabel}站`,
        rideMinutes: 45,
        headwayMinutes: 8,
        corridors: ['屯門公路', '3號幹線', '西隧', '屯門', '中環', '灣仔'],
        subtitle: '經屯門公路及西隧直達港島與屯門',
      }),
      buildBusOption({
        id: isOutbound ? 'rec-tm-hk-961' : 'rec-hk-tm-961',
        operator: 'kmb',
        route: '961',
        bound: isOutbound ? 'outbound' : 'inbound',
        directionDest: isOutbound ? '灣仔（會展新翼）' : '山景',
        boardStop: `${oLabel}巴士站`,
        alightStop: isOutbound ? '中環／灣仔' : `${dLabel}站`,
        rideMinutes: 46,
        headwayMinutes: 10,
        corridors: ['屯門公路', '3號幹線', '西隧', '屯門', '中環', '灣仔'],
        subtitle: '經西隧往返中環、金鐘及灣仔',
      }),
      buildBusOption({
        id: isOutbound ? 'rec-tm-hk-962x' : 'rec-hk-tm-962x',
        operator: 'ctb',
        route: '962X',
        bound: isOutbound ? 'outbound' : 'inbound',
        directionDest: isOutbound ? '銅鑼灣（摩頓台）' : '龍門居',
        boardStop: `${oLabel}巴士站`,
        alightStop: isOutbound ? '中環／金鐘／銅鑼灣' : `${dLabel}站`,
        rideMinutes: 47,
        headwayMinutes: 12,
        corridors: ['屯門公路', '西隧', '屯門', '中環', '銅鑼灣'],
        subtitle: '城巴 962X 經西隧直達中環、灣仔及銅鑼灣',
      }),
      buildMtrOption({
        id: isOutbound ? 'rec-tm-hk-mtr' : 'rec-hk-tm-mtr',
        lineCode: isOutbound ? 'TML' : oReg === 'hk_cen' ? 'TCL' : 'ISL',
        staCode: oMtr?.staCode || (isOutbound ? 'TUM' : 'CEN'),
        direction: isOutbound ? 'DOWN' : oReg === 'hk_cen' ? 'UP' : 'DOWN',
        directionDest: isOutbound ? '烏溪沙（南昌轉東涌線）' : '南昌轉屯馬線往屯門',
        boardStop: oMtr?.staName || (isOutbound ? '屯門站' : '中環站'),
        alightStop: dMtr?.staName || (isOutbound ? '香港／中環站' : '屯門站'),
        rideMinutes: 45,
        corridors: ['屯馬線', '東涌線', '屯門', '中環'],
        subtitle: '屯馬線至南昌轉東涌線過海',
      })
    );
    return routes;
  }

  // 5. Tsuen Wan / Kwai Tsing <-> Central / Wan Chai / CWB / HK East
  if ((oReg === 'tw' || oReg === 'kc') && (dReg === 'hk_cen' || dReg === 'hk_cwb' || dReg === 'hk_east')) {
    routes.push(
      buildMtrOption({
        id: 'rec-tw-hk-twl',
        lineCode: 'TWL',
        staCode: oMtr?.staCode || 'TSW',
        direction: 'DOWN',
        directionDest: '中環',
        boardStop: oMtr?.staName || '荃灣站',
        alightStop:
          dReg === 'hk_cen'
            ? '中環／金鐘站'
            : dReg === 'hk_east'
            ? dMtr?.staName || '北角／太古站'
            : '金鐘轉港島線',
        rideMinutes: dReg === 'hk_east' ? 38 : 28,
        corridors: ['荃灣線', '港島線', '荃灣', '中環', '金鐘', '北角', '太古'],
        subtitle:
          dReg === 'hk_east'
            ? '港鐵荃灣線至金鐘轉港島線往北角／鰂魚涌／太古'
            : '港鐵荃灣線直達中環／金鐘',
      })
    );
    if (dReg === 'hk_east') {
      routes.push(
        buildBusOption({
          id: 'rec-tw-hk-933',
          operator: 'ctb',
          route: '933',
          bound: 'outbound',
          directionDest: '西灣河',
          boardStop: `${oLabel}巴士站`,
          alightStop: dLabel ? `${dLabel}（英皇道）` : '北角／鰂魚涌／太古',
          rideMinutes: 42,
          headwayMinutes: 20,
          corridors: ['3號幹線', '西隧', '中環灣仔繞道', '荃灣', '北角', '鰂魚涌', '太古'],
          subtitle: '城巴 933 經西隧及繞道直達北角、鰂魚涌、太古',
        })
      );
    }
    routes.push(
      buildBusOption({
        id: 'rec-tw-hk-930',
        operator: 'ctb',
        route: '930',
        bound: 'outbound',
        directionDest: '會展站',
        boardStop: `${oLabel}巴士站`,
        alightStop: dReg === 'hk_cen' ? '中環（干諾道中）' : '灣仔／會展站',
        rideMinutes: 35,
        headwayMinutes: 12,
        corridors: ['3號幹線', '青葵公路', '西隧', '荃灣', '中環', '灣仔'],
        subtitle: '城巴 930 經西隧直達中環、金鐘及灣仔',
      }),
      buildBusOption({
        id: 'rec-tw-hk-930x',
        operator: 'ctb',
        route: '930X',
        bound: 'outbound',
        directionDest: '銅鑼灣（摩頓台）',
        boardStop: `${oLabel}巴士站`,
        alightStop: dReg === 'hk_cen' ? '中環（干諾道中）' : '灣仔／銅鑼灣',
        rideMinutes: 34,
        headwayMinutes: 15,
        corridors: ['3號幹線', '青葵公路', '西隧', '荃灣', '中環', '銅鑼灣'],
        subtitle: '城巴 930X 特快經西隧往中環、灣仔及銅鑼灣',
      }),
      buildBusOption({
        id: 'rec-tw-hk-934',
        operator: 'kmb',
        route: '934',
        bound: 'outbound',
        directionDest: '灣仔（菲林明道）',
        boardStop: `${oLabel}巴士站`,
        alightStop: '中環／灣仔',
        rideMinutes: 36,
        headwayMinutes: 15,
        corridors: ['3號幹線', '西隧', '荃灣', '中環', '灣仔'],
        subtitle: '九巴 934 經西隧往中環及灣仔',
      })
    );
    return routes;
  }

  // Reverse: HK Island -> Tsuen Wan / Kwai Tsing
  if ((oReg === 'hk_cen' || oReg === 'hk_cwb' || oReg === 'hk_east') && (dReg === 'tw' || dReg === 'kc')) {
    routes.push(
      buildMtrOption({
        id: 'rec-hk-tw-twl',
        lineCode: oReg === 'hk_cen' ? 'TWL' : 'ISL',
        staCode: oMtr?.staCode || (oReg === 'hk_cen' ? 'CEN' : 'CAB'),
        direction: oReg === 'hk_cen' ? 'UP' : 'DOWN',
        directionDest: oReg === 'hk_cen' ? '荃灣' : '堅尼地城（金鐘轉荃灣線）',
        boardStop: oMtr?.staName || '中環／金鐘站',
        alightStop: dMtr?.staName || '荃灣站',
        rideMinutes: oReg === 'hk_east' ? 38 : 28,
        corridors: ['港島線', '荃灣線', '中環', '荃灣'],
        subtitle: '港鐵荃灣線直返葵涌及荃灣',
      })
    );
    if (oReg === 'hk_east') {
      routes.push(
        buildBusOption({
          id: 'rec-hk-tw-933',
          operator: 'ctb',
          route: '933',
          bound: 'inbound',
          directionDest: '荃灣西站',
          boardStop: `${oLabel}巴士站`,
          alightStop: `${dLabel}站`,
          rideMinutes: 42,
          headwayMinutes: 20,
          corridors: ['中環灣仔繞道', '西隧', '3號幹線', '北角', '太古', '荃灣'],
          subtitle: '城巴 933 經繞道及西隧直返荃灣',
        })
      );
    }
    routes.push(
      buildBusOption({
        id: 'rec-hk-tw-930',
        operator: 'ctb',
        route: '930',
        bound: 'inbound',
        directionDest: '荃灣西站',
        boardStop: `${oLabel}巴士站`,
        alightStop: `${dLabel}站`,
        rideMinutes: 36,
        headwayMinutes: 12,
        corridors: ['西隧', '青葵公路', '3號幹線', '灣仔', '中環', '荃灣'],
        subtitle: '城巴 930 經西隧直返葵涌及荃灣',
      }),
      buildBusOption({
        id: 'rec-hk-tw-930x',
        operator: 'ctb',
        route: '930X',
        bound: 'inbound',
        directionDest: '荃灣（愉景新城）',
        boardStop: `${oLabel}巴士站`,
        alightStop: `${dLabel}站`,
        rideMinutes: 35,
        headwayMinutes: 15,
        corridors: ['西隧', '青葵公路', '3號幹線', '銅鑼灣', '中環', '荃灣'],
        subtitle: '城巴 930X 特快直返荃灣市中心',
      }),
      buildBusOption({
        id: 'rec-hk-tw-934',
        operator: 'kmb',
        route: '934',
        bound: 'inbound',
        directionDest: '荃灣（灣景花園）',
        boardStop: `${oLabel}巴士站`,
        alightStop: `${dLabel}站`,
        rideMinutes: 37,
        headwayMinutes: 15,
        corridors: ['西隧', '3號幹線', '灣仔', '中環', '荃灣'],
        subtitle: '九巴 934 經西隧直返荃灣西及麗城',
      })
    );
    return routes;
  }

  // 5b. Tsuen Wan / Kwai Tsing <-> SSP / MK / TST
  if (
    ((oReg === 'tw' || oReg === 'kc') && (dReg === 'ssp' || dReg === 'mk' || dReg === 'tst')) ||
    ((oReg === 'ssp' || oReg === 'mk' || oReg === 'tst') && (dReg === 'tw' || dReg === 'kc'))
  ) {
    const isToKln = oReg === 'tw' || oReg === 'kc';
    routes.push(
      buildMtrOption({
        id: isToKln ? 'rec-tw-kln-twl' : 'rec-kln-tw-twl',
        lineCode: 'TWL',
        staCode: oMtr?.staCode || (isToKln ? 'TSW' : 'MOK'),
        direction: isToKln ? 'DOWN' : 'UP',
        directionDest: isToKln ? '中環' : '荃灣',
        boardStop: oMtr?.staName || (isToKln ? '荃灣站' : '旺角站'),
        alightStop: dMtr?.staName || (isToKln ? '旺角／尖沙咀站' : '荃灣站'),
        rideMinutes: 20,
        corridors: ['荃灣線', '荃灣', '美孚', '旺角', '尖沙咀'],
        subtitle: '港鐵荃灣線直達九龍西／荃灣',
      }),
      buildBusOption({
        id: isToKln ? 'rec-tw-kln-30x' : 'rec-kln-tw-30x',
        operator: 'kmb',
        route: '30X',
        bound: isToKln ? 'outbound' : 'inbound',
        directionDest: isToKln ? '黃埔花園' : '荃威花園',
        boardStop: `${oLabel}巴士站`,
        alightStop: `${dLabel}站`,
        rideMinutes: 28,
        headwayMinutes: 10,
        corridors: ['葵涌道', '長沙灣道', '彌敦道', '荃灣', '旺角', '尖沙咀'],
        subtitle: '經葵涌道及彌敦道直達長沙灣、旺角、尖東',
      }),
      buildBusOption({
        id: isToKln ? 'rec-tw-kln-234x' : 'rec-kln-tw-234x',
        operator: 'kmb',
        route: '234X',
        bound: isToKln ? 'outbound' : 'inbound',
        directionDest: isToKln ? '尖沙咀東（麼地道）' : '荃灣（灣景花園）',
        boardStop: `${oLabel}巴士站`,
        alightStop: `${dLabel}站`,
        rideMinutes: 30,
        headwayMinutes: 12,
        corridors: ['荃灣路', '西九龍走廊', '彌敦道', '荃灣', '旺角', '尖沙咀'],
        subtitle: '經西九龍走廊特快往返荃灣與旺角、尖沙咀',
      })
    );
    return routes;
  }

  // 6. SSP / MK / TST <-> Central / Wan Chai / CWB / HK East
  if (
    ((oReg === 'ssp' || oReg === 'mk' || oReg === 'tst') &&
      (dReg === 'hk_cen' || dReg === 'hk_cwb' || dReg === 'hk_east')) ||
    ((oReg === 'hk_cen' || oReg === 'hk_cwb' || oReg === 'hk_east') &&
      (dReg === 'ssp' || dReg === 'mk' || dReg === 'tst'))
  ) {
    const isToHk = oReg === 'ssp' || oReg === 'mk' || oReg === 'tst';
    routes.push(
      buildMtrOption({
        id: isToHk ? 'rec-kln-hk-twl' : 'rec-hk-kln-twl',
        lineCode: isToHk ? 'TWL' : oReg === 'hk_cen' ? 'TWL' : 'ISL',
        staCode: oMtr?.staCode || (isToHk ? 'MOK' : 'CEN'),
        direction: isToHk ? 'DOWN' : oReg === 'hk_cen' ? 'UP' : 'DOWN',
        directionDest: isToHk ? '中環' : '荃灣',
        boardStop: oMtr?.staName || (isToHk ? '旺角／荔枝角站' : '中環站'),
        alightStop: dMtr?.staName || (isToHk ? '中環／金鐘站' : '旺角／尖沙咀站'),
        rideMinutes: 16,
        corridors: ['荃灣線', '港島線', '荔枝角', '旺角', '尖沙咀', '中環'],
        subtitle: '港鐵過海直達中環／金鐘／港島線',
      }),
      buildBusOption({
        id: isToHk ? 'rec-kln-hk-102' : 'rec-hk-kln-102',
        operator: 'kmb',
        route: '102',
        bound: isToHk ? 'outbound' : 'inbound',
        directionDest: isToHk ? '筲箕灣' : '美孚',
        boardStop: `${oLabel}巴士站`,
        alightStop: isToHk ? '銅鑼灣／北角／太古' : `${dLabel}站`,
        rideMinutes: 28,
        headwayMinutes: 8,
        corridors: ['紅隧', '彌敦道', '銅鑼灣', '北角', '太古'],
        subtitle: '經紅隧直達銅鑼灣、北角、鰂魚涌、太古',
      }),
      buildBusOption({
        id: isToHk ? 'rec-kln-hk-905' : 'rec-hk-kln-905',
        operator: 'kmb',
        route: '905',
        bound: isToHk ? 'outbound' : 'inbound',
        directionDest: isToHk ? '會展站' : '荔枝角',
        boardStop: `${oLabel}巴士站`,
        alightStop: isToHk ? '中環／灣仔' : `${dLabel}站`,
        rideMinutes: 26,
        headwayMinutes: 10,
        corridors: ['3號幹線', '西九龍走廊', '西隧', '荔枝角', '中環', '灣仔'],
        subtitle: '經西隧直達中環、金鐘及灣仔',
      }),
      buildBusOption({
        id: isToHk ? 'rec-kln-hk-104' : 'rec-hk-kln-104',
        operator: 'kmb',
        route: '104',
        bound: isToHk ? 'outbound' : 'inbound',
        directionDest: isToHk ? '堅尼地城' : '白田',
        boardStop: `${oLabel}巴士站`,
        alightStop: isToHk ? '灣仔／中環' : `${dLabel}站`,
        rideMinutes: 28,
        headwayMinutes: 10,
        corridors: ['紅隧', '彌敦道', '灣仔', '金鐘', '中環'],
        subtitle: '經紅隧直達灣仔、金鐘及中環',
      })
    );
    return routes;
  }

  // 7. Kowloon East <-> HK Island
  if (
    (oReg === 'ke' && (dReg === 'hk_cen' || dReg === 'hk_cwb' || dReg === 'hk_east')) ||
    ((oReg === 'hk_cen' || oReg === 'hk_cwb' || oReg === 'hk_east') && dReg === 'ke')
  ) {
    const isToHk = oReg === 'ke';
    routes.push(
      buildMtrOption({
        id: isToHk ? 'rec-ke-hk-ktl' : 'rec-hk-ke-mtr',
        lineCode: isToHk ? 'KTL' : 'ISL',
        staCode: oMtr?.staCode || (isToHk ? 'KWT' : 'QUB'),
        direction: 'UP',
        directionDest: isToHk ? '調景嶺（油塘轉將軍澳線）' : '柴灣（鰂魚涌／北角轉將軍澳線）',
        boardStop: oMtr?.staName || (isToHk ? '觀塘站' : '鰂魚涌站'),
        alightStop: dMtr?.staName || (isToHk ? '鰂魚涌／太古／金鐘站' : '觀塘站'),
        rideMinutes: oReg === 'hk_east' || dReg === 'hk_east' ? 16 : 26,
        corridors: ['觀塘線', '將軍澳線', '觀塘', '九龍灣', '鰂魚涌', '中環'],
        subtitle: '港鐵經油塘／鰂魚涌過海往返觀塘線',
      }),
      buildBusOption({
        id: isToHk ? 'rec-ke-hk-601' : 'rec-hk-ke-601',
        operator: 'kmb',
        route: '601',
        bound: isToHk ? 'outbound' : 'inbound',
        directionDest: isToHk ? '金鐘（東）' : '寶達',
        boardStop: `${oLabel}巴士站`,
        alightStop: isToHk ? (dReg === 'hk_cwb' ? '銅鑼灣／灣仔' : '金鐘（東）') : `${dLabel}站`,
        rideMinutes: 32,
        headwayMinutes: 10,
        corridors: ['東隧', '觀塘道', '東區走廊', '銅鑼灣', '灣仔', '金鐘'],
        subtitle: '經東隧及東區走廊往返銅鑼灣、灣仔、金鐘',
      }),
      buildBusOption({
        id: isToHk ? 'rec-ke-hk-101' : 'rec-hk-ke-101',
        operator: 'kmb',
        route: '101',
        bound: isToHk ? 'outbound' : 'inbound',
        directionDest: isToHk ? '堅尼地城' : '觀塘（裕民坊）',
        boardStop: `${oLabel}巴士站`,
        alightStop: isToHk ? '灣仔／中環' : `${dLabel}站`,
        rideMinutes: 36,
        headwayMinutes: 10,
        corridors: ['紅隧', '觀塘道', '紅磡', '灣仔', '中環'],
        subtitle: '經紅隧直達觀塘、灣仔及中環',
      })
    );
    return routes;
  }

  // 7b. Kowloon East <-> Tsuen Wan / Kwai Tsing
  if (
    (oReg === 'ke' && (dReg === 'tw' || dReg === 'kc')) ||
    ((oReg === 'tw' || oReg === 'kc') && dReg === 'ke')
  ) {
    const isToTw = oReg === 'ke';
    routes.push(
      buildBusOption({
        id: isToTw ? 'rec-ke-tw-40' : 'rec-tw-ke-40',
        operator: 'kmb',
        route: '40',
        bound: isToTw ? 'outbound' : 'inbound',
        directionDest: isToTw ? '荃灣（麗城花園）' : '麗港城',
        boardStop: `${oLabel}巴士站`,
        alightStop: `${dLabel}站`,
        rideMinutes: 38,
        headwayMinutes: 12,
        corridors: ['呈祥道', '龍翔道', '觀塘', '九龍灣', '荃灣'],
        subtitle: '九巴 40 經龍翔道及呈祥道直達觀塘與荃灣',
      }),
      buildBusOption({
        id: isToTw ? 'rec-ke-tw-290' : 'rec-tw-ke-290',
        operator: 'kmb',
        route: '290',
        bound: isToTw ? 'outbound' : 'inbound',
        directionDest: isToTw ? '荃灣西站' : '彩明',
        boardStop: `${oLabel}巴士站`,
        alightStop: `${dLabel}站`,
        rideMinutes: 42,
        headwayMinutes: 12,
        corridors: ['龍翔道', '呈祥道', '黃大仙', '葵芳', '荃灣'],
        subtitle: '九巴 290 往返葵芳、荃灣及九龍東',
      }),
      buildMtrOption({
        id: isToTw ? 'rec-ke-tw-mtr' : 'rec-tw-ke-mtr',
        lineCode: isToTw ? 'KTL' : 'TWL',
        staCode: oMtr?.staCode || (isToTw ? 'KWT' : 'TSW'),
        direction: 'DOWN',
        directionDest: isToTw ? '黃埔（太子／旺角轉荃灣線）' : '中環（旺角／太子轉觀塘線）',
        boardStop: oMtr?.staName || (isToTw ? '觀塘站' : '荃灣站'),
        alightStop: dMtr?.staName || (isToTw ? '荃灣站' : '觀塘站'),
        rideMinutes: 35,
        corridors: ['觀塘線', '荃灣線', '觀塘', '荃灣'],
        subtitle: '觀塘線與荃灣線於太子／旺角轉乘',
      })
    );
    return routes;
  }

  // 8. Shatin <-> Tsuen Wan
  if (
    (oReg === 'st' && (dReg === 'tw' || dReg === 'kc')) ||
    ((oReg === 'tw' || oReg === 'kc') && dReg === 'st')
  ) {
    const isToTw = oReg === 'st';
    routes.push(
      buildBusOption({
        id: isToTw ? 'rec-st-tw-49x' : 'rec-tw-st-49x',
        operator: 'kmb',
        route: '49X',
        bound: isToTw ? 'outbound' : 'inbound',
        directionDest: isToTw ? '青衣碼頭' : '廣源',
        boardStop: `${oLabel}巴士站`,
        alightStop: isToTw ? '荃灣／大窩口' : `${dLabel}站`,
        rideMinutes: 24,
        headwayMinutes: 8,
        corridors: ['城門隧道', '沙田', '荃灣', '青衣'],
        subtitle: '經城門隧道直達沙田與荃灣市中心',
      }),
      buildBusOption({
        id: isToTw ? 'rec-st-tw-48x' : 'rec-tw-st-48x',
        operator: 'kmb',
        route: '48X',
        bound: isToTw ? 'outbound' : 'inbound',
        directionDest: isToTw ? '灣景花園' : '禾輋',
        boardStop: `${oLabel}巴士站`,
        alightStop: isToTw ? '荃灣市中心' : `${dLabel}站`,
        rideMinutes: 26,
        headwayMinutes: 10,
        corridors: ['城門隧道', '沙田', '荃灣'],
        subtitle: '經城門隧道往返大窩口、荃灣及沙田',
      }),
      buildMtrOption({
        id: isToTw ? 'rec-st-tw-mtr' : 'rec-tw-st-mtr',
        lineCode: isToTw ? 'TML' : 'TWL',
        staCode: oMtr?.staCode || (isToTw ? 'TAW' : 'TSW'),
        direction: isToTw ? 'UP' : 'DOWN',
        directionDest: isToTw ? '屯門（美孚轉荃灣線）' : '中環（美孚轉屯馬線）',
        boardStop: oMtr?.staName || (isToTw ? '大圍／沙田站' : '荃灣站'),
        alightStop: dMtr?.staName || (isToTw ? '荃灣站' : '大圍／沙田站'),
        rideMinutes: 30,
        corridors: ['屯馬線', '荃灣線', '沙田', '荃灣'],
        subtitle: '屯馬線與荃灣線於美孚轉乘',
      })
    );
    return routes;
  }

  // 8b. North District / Tai Po (上水／粉嶺／大埔) <-> Tin Shui Wai / Yuen Long / Tuen Mun
  if (
    (oReg === 'tp' && (dReg === 'tsw' || dReg === 'yl' || dReg === 'tm')) ||
    ((oReg === 'tsw' || oReg === 'yl' || oReg === 'tm') && dReg === 'tp')
  ) {
    const isFromNorth = oReg === 'tp';
    const otherReg = isFromNorth ? dReg : oReg;
    const isSheungShui =
      `${oFields.actualLocation} ${oFields.district} ${dFields.actualLocation} ${dFields.district}`.includes(
        '上水'
      ) ||
      `${oFields.actualLocation} ${oFields.district} ${dFields.actualLocation} ${dFields.district}`.includes(
        '粉嶺'
      );

    if (otherReg === 'tsw') {
      const hasTinShing = `${oFields.actualLocation} ${dFields.actualLocation}`.includes('天盛');
      const hasKingswood = `${oFields.actualLocation} ${dFields.actualLocation}`.includes('嘉湖');
      routes.push(
        buildBusOption({
          id: isFromNorth ? 'rec-tp-tsw-276b' : 'rec-tsw-tp-276b',
          operator: 'kmb',
          route: '276B',
          bound: isFromNorth ? 'outbound' : 'inbound',
          directionDest: isFromNorth ? '天富' : '彩園',
          boardStop: isFromNorth
            ? isSheungShui
              ? '上水站／彩園'
              : `${oLabel}巴士站`
            : hasTinShing
            ? '天盛苑'
            : hasKingswood
            ? '嘉湖山莊'
            : `${oLabel}巴士站`,
          alightStop: isFromNorth
            ? hasTinShing
              ? '天盛苑／天耀'
              : hasKingswood
              ? '嘉湖山莊'
              : `${dLabel}站`
            : isSheungShui
            ? '上水站／彩園'
            : `${dLabel}站`,
          rideMinutes: 36,
          headwayMinutes: 12,
          walkPre: 5,
          walkPost: 5,
          corridors: ['粉嶺公路', '新田公路', '元朗公路', '上水', '天水圍', '嘉湖', '天盛苑'],
          subtitle: '九巴 276B 經粉嶺公路及新田公路直達上水與天盛苑／嘉湖山莊',
        }),
        buildBusOption({
          id: isFromNorth ? 'rec-tp-tsw-276a' : 'rec-tsw-tp-276a',
          operator: 'kmb',
          route: '276A',
          bound: isFromNorth ? 'outbound' : 'inbound',
          directionDest: isFromNorth ? '天恆邨' : '太平',
          boardStop: isFromNorth
            ? isSheungShui
              ? '上水廣場／上水站'
              : `${oLabel}巴士站`
            : hasTinShing
            ? '天盛苑／天耀邨'
            : hasKingswood
            ? '嘉湖山莊樂湖居'
            : `${oLabel}巴士站`,
          alightStop: isFromNorth
            ? hasKingswood
              ? '嘉湖山莊樂湖居／賞湖居'
              : hasTinShing
              ? '天盛苑／天耀邨'
              : `${dLabel}站`
            : isSheungShui
            ? '上水站／太平'
            : `${dLabel}站`,
          rideMinutes: 38,
          headwayMinutes: 10,
          walkPre: 5,
          walkPost: 5,
          corridors: ['粉嶺公路', '新田公路', '上水', '天水圍', '嘉湖', '天盛苑'],
          subtitle: '九巴 276A 直達上水與天水圍（天盛苑／嘉湖山莊）',
        }),
        buildBusOption({
          id: isFromNorth ? 'rec-tp-tsw-276p' : 'rec-tsw-tp-276p',
          operator: 'kmb',
          route: '276P',
          bound: isFromNorth ? 'outbound' : 'inbound',
          directionDest: isFromNorth ? '天水圍站' : '上水',
          boardStop: isFromNorth ? '上水總站' : '天水圍站／天盛苑',
          alightStop: isFromNorth ? '天盛苑／天水圍站' : '上水總站',
          rideMinutes: 35,
          headwayMinutes: 12,
          walkPre: 5,
          walkPost: 5,
          corridors: ['粉嶺公路', '新田公路', '元朗大馬路', '上水', '天水圍站'],
          subtitle: '九巴 276P 往返上水與天水圍站（天盛苑旁）',
        })
      );
      return routes;
    }

    if (otherReg === 'yl') {
      routes.push(
        buildBusOption({
          id: isFromNorth ? 'rec-tp-yl-276' : 'rec-yl-tp-276',
          operator: 'kmb',
          route: isSheungShui ? '276' : '64K',
          bound: isFromNorth ? 'outbound' : 'inbound',
          directionDest: isFromNorth ? '天慈' : isSheungShui ? '上水' : '大埔墟站',
          boardStop: `${oLabel}巴士站`,
          alightStop: `${dLabel}站`,
          rideMinutes: isSheungShui ? 26 : 32,
          headwayMinutes: 12,
          walkPre: 5,
          walkPost: 5,
          corridors: ['新田公路', '粉嶺公路', '上水', '元朗', '大埔'],
          subtitle: isSheungShui
            ? '九巴 276／276P 經新田公路直達上水與元朗'
            : '九巴 64K 經林錦公路往返大埔與元朗',
        })
      );
      return routes;
    }

    if (otherReg === 'tm') {
      routes.push(
        buildBusOption({
          id: isFromNorth ? 'rec-tp-tm-261' : 'rec-tm-tp-261',
          operator: 'kmb',
          route: '261',
          bound: isFromNorth ? 'outbound' : 'inbound',
          directionDest: isFromNorth ? '三聖' : '天平邨',
          boardStop: `${oLabel}巴士站`,
          alightStop: `${dLabel}站`,
          rideMinutes: 38,
          headwayMinutes: 15,
          walkPre: 5,
          walkPost: 5,
          corridors: ['粉嶺公路', '新田公路', '元朗公路', '上水', '屯門'],
          subtitle: '九巴 261 經高速公路直達上水、粉嶺與屯門',
        })
      );
      return routes;
    }
  }

  // 9. Shatin <-> HK Island
  if (
    (oReg === 'st' && (dReg === 'hk_cen' || dReg === 'hk_cwb' || dReg === 'hk_east')) ||
    ((oReg === 'hk_cen' || oReg === 'hk_cwb' || oReg === 'hk_east') && dReg === 'st')
  ) {
    const isToHk = oReg === 'st';
    routes.push(
      buildMtrOption({
        id: isToHk ? 'rec-st-hk-eal' : 'rec-hk-st-eal',
        lineCode: isToHk ? 'EAL' : oReg === 'hk_cen' ? 'EAL' : 'ISL',
        staCode: oMtr?.staCode || (isToHk ? 'SHT' : 'ADM'),
        direction: isToHk ? 'DOWN' : oReg === 'hk_cen' ? 'UP' : 'DOWN',
        directionDest: isToHk ? '金鐘' : '羅湖／落馬洲',
        boardStop: oMtr?.staName || (isToHk ? '沙田站' : '金鐘／會展站'),
        alightStop: dMtr?.staName || (isToHk ? '會展／金鐘站' : '沙田站'),
        rideMinutes: 22,
        corridors: ['東鐵線', '沙田', '紅磡', '會展', '金鐘'],
        subtitle: '東鐵線過海段直達沙田與會展／金鐘',
      }),
      buildBusOption({
        id: isToHk ? 'rec-st-hk-182' : 'rec-hk-st-182',
        operator: 'kmb',
        route: '182',
        bound: isToHk ? 'outbound' : 'inbound',
        directionDest: isToHk ? '中環（港澳碼頭）' : '愉翠苑',
        boardStop: `${oLabel}巴士站`,
        alightStop: isToHk ? '灣仔／金鐘／中環' : `${dLabel}站`,
        rideMinutes: 38,
        headwayMinutes: 12,
        corridors: ['獅子山隧道', '紅隧', '沙田', '灣仔', '中環'],
        subtitle: '經獅隧及紅隧直達灣仔、金鐘及中環',
      })
    );
    return routes;
  }

  // 9b. Tseung Kwan O <-> HK Island
  if (
    (oReg === 'tko' && (dReg === 'hk_cen' || dReg === 'hk_cwb' || dReg === 'hk_east')) ||
    ((oReg === 'hk_cen' || oReg === 'hk_cwb' || oReg === 'hk_east') && dReg === 'tko')
  ) {
    const isToHk = oReg === 'tko';
    routes.push(
      buildMtrOption({
        id: isToHk ? 'rec-tko-hk-tkl' : 'rec-hk-tko-tkl',
        lineCode: isToHk ? 'TKL' : 'ISL',
        staCode: oMtr?.staCode || (isToHk ? 'TKO' : 'QUB'),
        direction: isToHk ? 'DOWN' : 'UP',
        directionDest: isToHk ? '北角' : '柴灣（北角／鰂魚涌轉將軍澳線）',
        boardStop: oMtr?.staName || (isToHk ? '將軍澳站' : '北角／鰂魚涌站'),
        alightStop: dMtr?.staName || (isToHk ? '北角／鰂魚涌／中環站' : '將軍澳站'),
        rideMinutes: oReg === 'hk_east' || dReg === 'hk_east' ? 14 : 24,
        corridors: ['將軍澳線', '港島線', '將軍澳', '北角', '太古', '中環'],
        subtitle: '港鐵將軍澳線直達北角／鰂魚涌（轉港島線往中環）',
      }),
      buildBusOption({
        id: isToHk ? 'rec-tko-hk-690' : 'rec-hk-tko-690',
        operator: 'kmb',
        route: '690',
        bound: isToHk ? 'outbound' : 'inbound',
        directionDest: isToHk ? '中環（交易廣場）' : '康盛花園',
        boardStop: `${oLabel}巴士站`,
        alightStop: isToHk ? '北角／銅鑼灣／灣仔／中環' : `${dLabel}站`,
        rideMinutes: 35,
        headwayMinutes: 12,
        corridors: ['將軍澳隧道', '東隧', '東區走廊', '北角', '銅鑼灣', '中環'],
        subtitle: '經東隧及東區走廊直達北角、銅鑼灣、中環',
      })
    );
    return routes;
  }

  // 9c. Intra-HK Island (Central / CWB / Wan Chai / North Point / Quarry Bay / Taikoo)
  if (
    ['hk_cen', 'hk_cwb', 'hk_east'].includes(oReg) &&
    ['hk_cen', 'hk_cwb', 'hk_east'].includes(dReg) &&
    oReg !== dReg
  ) {
    const isEastbound =
      oReg === 'hk_cen' || (oReg === 'hk_cwb' && dReg === 'hk_east');
    routes.push(
      buildMtrOption({
        id: 'rec-hk-isl-mtr',
        lineCode: 'ISL',
        staCode: oMtr?.staCode || (oReg === 'hk_cen' ? 'CEN' : oReg === 'hk_cwb' ? 'CAB' : 'QUB'),
        direction: isEastbound ? 'UP' : 'DOWN',
        directionDest: isEastbound ? '柴灣' : '堅尼地城',
        boardStop: oMtr?.staName || `${oLabel}站`,
        alightStop: dMtr?.staName || `${dLabel}站`,
        rideMinutes: 14,
        corridors: ['港島線', oLabel, dLabel],
        subtitle: '港鐵港島線直達沿線各站',
      }),
      buildBusOption({
        id: 'rec-hk-isl-720',
        operator: 'ctb',
        route: '720',
        bound: isEastbound ? 'outbound' : 'inbound',
        directionDest: isEastbound ? '嘉亨灣' : '中環（港澳碼頭）',
        boardStop: `${oLabel}巴士站`,
        alightStop: `${dLabel}站`,
        rideMinutes: 18,
        headwayMinutes: 8,
        corridors: ['東區走廊', '告士打道', '中環', '灣仔', '太古'],
        subtitle: '城巴 720 經東區走廊特快往返中環、灣仔及港島東',
      }),
      buildBusOption({
        id: 'rec-hk-isl-10',
        operator: 'ctb',
        route: '10',
        bound: isEastbound ? 'outbound' : 'inbound',
        directionDest: isEastbound ? '北角碼頭' : '堅尼地城',
        boardStop: `${oLabel}巴士站`,
        alightStop: `${dLabel}站`,
        rideMinutes: 24,
        headwayMinutes: 10,
        corridors: ['干諾道中', '軒尼詩道', '英皇道', '中環', '灣仔', '銅鑼灣', '北角'],
        subtitle: '城巴 10 貫通中環、金鐘、灣仔、銅鑼灣及北角',
      })
    );
    return routes;
  }

  // 9d. Kam Tin / Kam Sheung Road / Pat Heung <-> Tsuen Wan / Kwai Tsing (e.g. 如心廣場 <-> 錦田)
  if (
    (oReg === 'kt' && (dReg === 'tw' || dReg === 'kc')) ||
    ((oReg === 'tw' || oReg === 'kc') && dReg === 'kt')
  ) {
    const isToKt = dReg === 'kt';
    routes.push(
      buildBusOption({
        id: isToKt ? 'rec-tw-kt-51' : 'rec-kt-tw-51',
        operator: 'kmb',
        route: '51',
        bound: 'outbound',
        directionDest: isToKt ? '上村（經錦田／錦上路站）' : '荃灣（如心廣場）',
        boardStop: isToKt
          ? origin.actualLocation?.includes('如心') || origin.actualLocation?.includes('荃灣西')
            ? '荃灣（如心廣場）巴士總站'
            : `${oLabel}／荃灣站`
          : '錦田／錦上路站',
        alightStop: isToKt ? '錦田／錦上路站' : '荃灣（如心廣場）巴士總站',
        rideMinutes: 26,
        headwayMinutes: 60,
        corridors: ['荃錦公路', '大帽山', '荃灣', '錦田', '錦上路', '八鄉'],
        subtitle: '九巴 51 經荃錦公路直達荃灣西（如心廣場）與錦田／八鄉',
      }),
      buildMtrOption({
        id: isToKt ? 'rec-tw-kt-tml' : 'rec-kt-tw-tml',
        lineCode: 'TML',
        staCode: isToKt ? 'TWW' : 'KSR',
        direction: isToKt ? 'UP' : 'DOWN',
        directionDest: isToKt ? '屯門' : '烏溪沙',
        boardStop: isToKt ? '荃灣西站' : '錦上路站',
        alightStop: isToKt ? '錦上路站' : '荃灣西站',
        rideMinutes: 8,
        corridors: ['屯馬線', '荃灣西', '錦上路', '錦田'],
        subtitle: isToKt
          ? '屯馬線往屯門方向 1 站直達錦上路站（約 8 分鐘）'
          : '屯馬線往烏溪沙方向 1 站直達荃灣西站（約 8 分鐘）',
      })
    );
    return routes;
  }

  // 9e. Kam Tin / Kam Sheung Road <-> Yuen Long / Tai Po / TSW / Tuen Mun
  if (
    (oReg === 'kt' && ['yl', 'tp', 'tsw', 'tm'].includes(dReg)) ||
    (['yl', 'tp', 'tsw', 'tm'].includes(oReg) && dReg === 'kt')
  ) {
    const isToKt = dReg === 'kt';
    const otherReg = isToKt ? oReg : dReg;
    if (otherReg === 'yl' || otherReg === 'tp') {
      const toTaiPo = (isToKt && oReg === 'tp') || (!isToKt && dReg === 'tp');
      routes.push(
        buildBusOption({
          id: `rec-kt-${otherReg}-64k`,
          operator: 'kmb',
          route: '64K',
          bound: toTaiPo ? 'inbound' : 'outbound',
          directionDest: toTaiPo ? '大埔墟站' : '元朗（西）',
          boardStop: isToKt ? `${oLabel}巴士站` : '錦田／錦上路站',
          alightStop: isToKt ? '錦田／錦上路站' : `${dLabel}站`,
          rideMinutes: otherReg === 'yl' ? 16 : 32,
          headwayMinutes: 12,
          corridors: ['錦田公路', '林錦公路', '錦田', '元朗', '大埔'],
          subtitle: '九巴 64K 經錦田公路往返元朗、錦田及大埔墟站',
        })
      );
    } else {
      routes.push(
        buildBusOption({
          id: `rec-kt-${otherReg}-251a`,
          operator: 'kmb',
          route: '251A',
          bound: 'outbound',
          directionDest: '上村（經錦上路站）',
          boardStop: isToKt ? `${oLabel}／大欖轉車站` : '錦上路站／錦田',
          alightStop: isToKt ? '錦上路站／錦田' : `${dLabel}站`,
          rideMinutes: 22,
          headwayMinutes: 20,
          corridors: ['大欖隧道', '錦上路', '錦田', '元朗'],
          subtitle: '九巴 251A 經大欖隧道往返錦上路站及錦田',
        })
      );
    }
    routes.push(
      buildMtrOption({
        id: `rec-kt-${otherReg}-tml`,
        lineCode: 'TML',
        staCode: isToKt ? oMtr?.staCode || 'YUL' : 'KSR',
        direction: isToKt ? 'DOWN' : 'UP',
        directionDest: isToKt ? '烏溪沙' : '屯門',
        boardStop: isToKt ? oMtr?.staName || `${oLabel}站` : '錦上路站',
        alightStop: isToKt ? '錦上路站' : dMtr?.staName || `${dLabel}站`,
        rideMinutes: otherReg === 'tp' ? 28 : 10,
        corridors: ['屯馬線', '東鐵線', '錦上路', '錦田', oLabel, dLabel],
        subtitle:
          otherReg === 'tp'
            ? '屯馬線至大圍轉東鐵線往返大埔'
            : '港鐵屯馬線直達錦上路站',
      })
    );
    return routes;
  }

  // 9f. Kam Tin <-> Kowloon / HK Island
  if (oReg === 'kt' || dReg === 'kt') {
    const isFromKt = oReg === 'kt';
    const isHkDest = ['hk_cen', 'hk_cwb', 'hk_east', 'hk_south'].includes(
      isFromKt ? dReg : oReg
    );
    routes.push(
      buildMtrOption({
        id: isFromKt ? 'rec-kt-urban-tml' : 'rec-urban-kt-tml',
        lineCode: 'TML',
        staCode: isFromKt ? 'KSR' : oMtr?.staCode || 'MEF',
        direction: isFromKt ? 'DOWN' : 'UP',
        directionDest: isFromKt ? '烏溪沙' : '屯門',
        boardStop: isFromKt ? '錦上路站' : oMtr?.staName || `${oLabel}站`,
        alightStop: isFromKt ? dMtr?.staName || `${dLabel}站` : '錦上路站',
        rideMinutes: isHkDest ? 35 : 24,
        corridors: ['屯馬線', '東涌線', '荃灣線', '錦上路', '錦田', oLabel, dLabel],
        subtitle: isFromKt
          ? '港鐵屯馬線（往烏溪沙方向）由錦上路站出發'
          : '乘港鐵或屯馬線（往屯門方向）至錦上路站',
      }),
      buildBusOption({
        id: isFromKt ? 'rec-kt-urban-bus' : 'rec-urban-kt-bus',
        operator: 'kmb',
        route: isHkDest ? '968' : '268C',
        bound: isFromKt ? 'outbound' : 'inbound',
        directionDest: isFromKt
          ? isHkDest
            ? '銅鑼灣（天后）'
            : '觀塘碼頭'
          : '朗屏站（大欖轉乘往錦田）',
        boardStop: isFromKt ? '錦田／八鄉路（大欖隧道轉車站）' : `${oLabel}巴士站`,
        alightStop: isFromKt ? `${dLabel}站` : '八鄉路（大欖轉車站）／錦田',
        rideMinutes: isHkDest ? 45 : 40,
        headwayMinutes: 12,
        corridors: ['大欖隧道', '3號幹線', '錦田', '八鄉', oLabel, dLabel],
        subtitle: isHkDest
          ? '大欖隧道轉乘九巴 968 經西隧過海'
          : '大欖隧道轉乘九巴 268C／68X 往返九龍',
      })
    );
    return routes;
  }

  // 10. Dynamic MTR + Concrete Real Regional Bus Fallback (Never generic placeholder labels!)
  const estRide = distKm
    ? distKm > 8
      ? Math.max(12, Math.min(55, Math.round(distKm * 1.9 + 8)))
      : Math.max(7, Math.min(45, Math.round(distKm * 2.0 + 5)))
    : 20;

  if (oMtr) {
    // 若起訖兩站共用同一條港鐵線（例如 美孚 MEF ＋ 天水圍 TSW 共用屯馬線 TML），
    // 優先切換至共用路線，避免誤出第一條線（例如荃灣線）。
    let resolvedOMtr = oMtr;
    let resolvedDMtr = dMtr;
    if (dMtr) {
      const sharedLine = HK_MTR_LINES.find(
        (line) =>
          line.stations.some((s) => s.code === oMtr.staCode) &&
          line.stations.some((s) => s.code === dMtr.staCode)
      );
      if (sharedLine) {
        resolvedOMtr = { ...oMtr, lineCode: sharedLine.code, lineName: sharedLine.nameTc };
        resolvedDMtr = { ...dMtr, lineCode: sharedLine.code, lineName: sharedLine.nameTc };
      }
    }

    const sameLine = resolvedDMtr ? resolvedOMtr.lineCode === resolvedDMtr.lineCode : false;
    const mtrMeta = getMtrLineMeta(resolvedOMtr.lineCode);
    const oIdx = mtrMeta?.stations.findIndex((s) => s.code === resolvedOMtr.staCode) ?? -1;
    const dIdx =
      resolvedDMtr && sameLine
        ? mtrMeta?.stations.findIndex((s) => s.code === resolvedDMtr.staCode) ?? -1
        : -1;
    let dir: MtrDirectionPref = 'all';
    let dirDest = resolvedDMtr ? resolvedDMtr.staName.replace(/站$/, '') : dLabel || '目的地';
    if (sameLine && mtrMeta && oIdx >= 0 && dIdx >= 0 && oIdx !== dIdx) {
      if (resolvedOMtr.lineCode === 'TML') {
        // Real TML API direction: UP = towards TUM (lower index), DOWN = towards WKS (higher index)
        dir = dIdx < oIdx ? 'UP' : 'DOWN';
        dirDest = dir === 'UP' ? '屯門' : '烏溪沙';
      } else {
        dir = dIdx > oIdx ? 'UP' : 'DOWN';
        dirDest =
          dir === 'UP'
            ? mtrMeta.stations[mtrMeta.stations.length - 1].nameTc
            : mtrMeta.stations[0].nameTc;
      }
    } else if (resolvedOMtr.lineCode === 'TML') {
      const goingWest = ['tsw', 'kt', 'yl', 'tm', 'lantau'].includes(dReg);
      dir = goingWest ? 'UP' : 'DOWN';
      dirDest = goingWest ? '屯門' : '烏溪沙';
    } else if (mtrMeta) {
      dirDest = `${dLabel || resolvedDMtr?.staName.replace(/站$/, '') || '目的地'}方向`;
    }

    const mtrOption = buildMtrOption({
      id: `rec-dyn-mtr-${resolvedOMtr.lineCode}-${resolvedOMtr.staCode}`,
      lineCode: resolvedOMtr.lineCode,
      staCode: resolvedOMtr.staCode,
      direction: dir,
      directionDest: dirDest,
      boardStop: resolvedOMtr.staName,
      alightStop: resolvedDMtr?.staName || (dLabel ? `${dLabel}附近站` : '目的地附近站'),
      rideMinutes: estRide,
      corridors: [
        resolvedOMtr.lineName,
        oLabel,
        dLabel,
        resolvedOMtr.staName,
        resolvedDMtr?.staName || '',
      ].filter(Boolean),
      subtitle:
        sameLine && resolvedDMtr
          ? `${resolvedOMtr.lineName}直達 ${resolvedDMtr.staName}`
          : `${resolvedOMtr.lineName}往 ${resolvedDMtr?.staName || dLabel || '目的地'}`,
    });

    // 若目的地附近以輕鐵為主且落車站為港鐵輕鐵轉乘站（如天水圍／兆康／屯門／元朗），
    // 自動補上「轉乘輕鐵 → 步行至目的地」分段建議（唔硬編假到達時間）。
    const LRT_INTERCHANGE_MAP: Record<string, string> = {
      TSW: '天水圍',
      TUM: '屯門',
      SHK: '兆康',
      YUL: '元朗',
    };
    const interchangeName = resolvedDMtr ? LRT_INTERCHANGE_MAP[resolvedDMtr.staCode] : undefined;
    if (
      dLrt &&
      interchangeName &&
      resolvedDMtr &&
      !dLrt.nameTc.includes(interchangeName) &&
      dLrt.nameTc !== resolvedDMtr.staName.replace(/站$/, '')
    ) {
      const fromLrt = matchLrtStationFromText(interchangeName);
      const lrtPaths = fromLrt ? findLrtPathsBetween(fromLrt.id, dLrt.id, 1) : [];
      const firstLrt = lrtPaths[0]?.legs[0];
      const lrtLeg: CommuteLeg = {
        id: `rec-dyn-lrt-${dLrt.id}`,
        mode: 'lrt',
        lineName: firstLrt ? `輕鐵 ${firstLrt.routeNo}` : '輕鐵轉乘',
        boardStop: fromLrt ? `${fromLrt.nameTc}輕鐵站` : `${interchangeName}輕鐵站`,
        alightStop: `${dLrt.nameTc}輕鐵站`,
        rideMinutes: firstLrt ? Math.max(3, Math.round(firstLrt.rideMinutes)) : 0,
        headwayMinutes: 0,
        lrtRoute: firstLrt?.routeNo,
        lrtBoardId: fromLrt?.id,
        lrtAlightId: dLrt.id,
      };
      const walkIdx = mtrOption.legs.length - 1;
      if (walkIdx >= 0 && mtrOption.legs[walkIdx].mode === 'walk') {
        const finalWalk = mtrOption.legs[walkIdx];
        mtrOption.legs.splice(walkIdx, 1, lrtLeg, {
          ...finalWalk,
          boardStop: `${dLrt.nameTc}輕鐵站`,
          lineName: `步行至${dLabel || '目的地'}`,
        });
      } else {
        mtrOption.legs.push(lrtLeg);
      }
      mtrOption.subtitle = `${resolvedOMtr.lineName}往 ${resolvedDMtr.staName} 轉乘${
        firstLrt ? `輕鐵 ${firstLrt.routeNo}` : '輕鐵'
      }往 ${dLrt.nameTc}`;
      mtrOption.corridors.push('輕鐵轉乘', dLrt.nameTc);
    }

    routes.push(mtrOption);
  }

  // Pick a real HK bus route (from IndexedDB offline pack first if downloaded, else regional trunk bus)
  const packedBusMatch = findOfflinePackKmbRouteBetween(
    [oLabel, oFields.district, oFields.actualLocation],
    [dLabel, dFields.district, dFields.actualLocation]
  );

  const isCrossHarbour =
    ['hk_cen', 'hk_cwb', 'hk_east', 'hk_south'].includes(dReg) &&
    !['hk_cen', 'hk_cwb', 'hk_east', 'hk_south'].includes(oReg);

  let fallbackOp: BusOperator | null = null;
  let fallbackRoute = '';
  let fallbackDest = dLabel || '目的地';
  let fallbackBound: BusBoundPref = 'outbound';

  if (packedBusMatch) {
    fallbackOp = 'kmb';
    fallbackRoute = packedBusMatch.route;
    fallbackDest = packedBusMatch.destTc;
    fallbackBound = packedBusMatch.bound;
  } else if (oReg === 'unknown' || dReg === 'unknown' || !oLabel || !dLabel) {
    // 冇完整起終點或未知區域時，唔硬編預設巴士線（嚴格遵守「冇數據唔扮有」）
    return routes;
  } else if (oReg === 'lantau' || dReg === 'lantau') {
    fallbackOp = 'ctb';
    fallbackRoute = 'E21';
    fallbackDest = dReg === 'lantau' ? '機場博覽館／東涌' : '大角咀（維港灣）';
  } else if (oReg === 'hk_south' || dReg === 'hk_south') {
    fallbackOp = 'ctb';
    fallbackRoute = isCrossHarbour ? '107' : '70';
    fallbackDest = dReg === 'hk_south' ? '香港仔／華貴' : '中環（交易廣場）';
  } else if (isCrossHarbour) {
    fallbackOp = 'kmb';
    fallbackRoute = ['tsw', 'kt', 'yl', 'tm'].includes(oReg) ? '968' : '102';
    fallbackDest = ['tsw', 'kt', 'yl', 'tm'].includes(oReg) ? '銅鑼灣（天后）' : '筲箕灣';
  } else if (hkIslandNorth.includes(oReg) && hkIslandNorth.includes(dReg)) {
    fallbackOp = 'ctb';
    fallbackRoute = oReg === 'hk_east' || dReg === 'hk_east' ? '720' : '10';
    fallbackDest =
      dReg === 'hk_east'
        ? '西灣河（嘉亨灣）'
        : dReg === 'hk_cen'
        ? '堅尼地城'
        : '北角碼頭';
  } else if (oReg === 'tp' || dReg === 'tp') {
    fallbackOp = 'kmb';
    fallbackRoute = oReg === 'tw' || dReg === 'tw' ? '73X' : '74X';
    fallbackDest = dReg === 'tp' ? '大埔中心' : oReg === 'tw' || dReg === 'tw' ? '荃灣（如心廣場）' : '觀塘碼頭';
  } else if (oReg === 'tsw' || dReg === 'tsw' || oReg === 'yl' || dReg === 'yl') {
    fallbackOp = 'kmb';
    fallbackRoute = '269D';
    fallbackDest = dReg === 'tsw' ? '天富' : '瀝源';
  } else if (oReg === 'tw' || dReg === 'tw') {
    fallbackOp = 'kmb';
    fallbackRoute = '39M';
    fallbackDest = '荃灣站';
  }

  if (!fallbackOp || !fallbackRoute) {
    return routes;
  }

  const corridorList = [
    oLabel,
    dLabel,
    isCrossHarbour ? '紅隧' : '',
    isCrossHarbour ? '西隧' : '',
    ['tsw', 'yl', 'tm'].includes(oReg) ? '屯門公路' : '',
    ['tsw', 'yl', 'kt'].includes(oReg) ? '大欖隧道' : '',
  ].filter(Boolean);

  routes.push(
    buildBusOption({
      id: `rec-dyn-bus-${fallbackOp}-${fallbackRoute}`,
      operator: fallbackOp,
      route: fallbackRoute,
      bound: fallbackBound,
      directionDest: fallbackDest,
      boardStop: `${oLabel}巴士站`,
      alightStop: `${dLabel}站`,
      rideMinutes: estRide,
      headwayMinutes: 12,
      walkPre: 5,
      walkPost: 5,
      corridors: corridorList,
      subtitle: `${fallbackOp === 'kmb' ? '九巴' : '城巴'} ${fallbackRoute} · 往 ${fallbackDest}`,
    })
  );

  return routes;
}

/**
 * Given a bus route number (KMB or CTB), queries real HK API directions & stops
 * to pick the direction towards `destInfo` and nearest stop matching `originInfo`.
 */
export async function resolveLiveBusRouteMeta(params: {
  operator: BusOperator;
  route: string;
  preferredBound?: BusBoundPref;
  originInfo: RouteEndpointInfo;
  destInfo: RouteEndpointInfo;
}): Promise<{
  ok: boolean;
  operator: BusOperator;
  route: string;
  bound: BusBoundPref;
  serviceType: string;
  directionDest?: string;
  boardStopId?: string;
  boardStopName?: string;
  alightStopName?: string;
}> {
  const cleanRoute = params.route.trim().toUpperCase();
  let resolvedOp: BusOperator = params.operator;
  let dirRes = await fetchBusRouteDirections(resolvedOp, cleanRoute);

  if (dirRes.directions.length === 0 && !dirRes.offlineOrTimeout) {
    const altOp: BusOperator = resolvedOp === 'kmb' ? 'ctb' : 'kmb';
    const altRes = await fetchBusRouteDirections(altOp, cleanRoute);
    if (altRes.directions.length > 0) {
      resolvedOp = altOp;
      dirRes = altRes;
    }
  }

  if (dirRes.directions.length === 0) {
    return {
      ok: false,
      operator: resolvedOp,
      route: cleanRoute,
      bound: params.preferredBound || 'outbound',
      serviceType: '1',
    };
  }

  const oFields = getEndpointLookupFields(params.originInfo);
  const dFields = getEndpointLookupFields(params.destInfo);

  const destTokens = [dFields.district, dFields.actualLocation]
    .join(' ')
    .toLowerCase();

  // Score directions: prefer explicit preferredBound unless the other direction clearly matches destTokens
  let chosenDir =
    dirRes.directions.find((d) => d.bound === params.preferredBound) ||
    dirRes.directions[0];

  if (!params.preferredBound && dirRes.directions.length > 1) {
    const scored = dirRes.directions.map((d) => {
      let score = 0;
      const destLower = d.destTc.toLowerCase();
      if (destTokens.includes(destLower)) score += 10;
      if (dFields.district && d.destTc.includes(dFields.district)) {
        score += 8;
      }
      if (oFields.district && d.origTc.includes(oFields.district)) {
        score += 6;
      }
      return { d, score };
    });
    scored.sort((a, b) => b.score - a.score);
    if (scored[0] && scored[0].score > 0) {
      chosenDir = scored[0].d;
    }
  }

  const stopsRes = await fetchBusRouteStops(
    resolvedOp,
    cleanRoute,
    chosenDir.bound,
    chosenDir.serviceType
  );

  let boardStopId: string | undefined;
  let boardStopName: string | undefined;
  let alightStopName: string | undefined;

  if (stopsRes.stops.length > 0) {
    const originKeywords = [oFields.actualLocation, oFields.district]
      .join(' ')
      .replace(/[（）()·,，]/g, ' ')
      .split(/\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);

    // Add specific sub-keywords like 樂湖, 天水圍, 悅來, 荃灣, 如心, 錦田, 錦上路
    const expandedOriginKeys = new Set<string>(originKeywords);
    for (const kw of originKeywords) {
      if (kw.includes('樂湖')) expandedOriginKeys.add('樂湖');
      if (kw.includes('嘉湖')) expandedOriginKeys.add('嘉湖');
      if (kw.includes('天水圍')) expandedOriginKeys.add('天耀');
      if (kw.includes('悅來')) expandedOriginKeys.add('悅來');
      if (kw.includes('如心')) expandedOriginKeys.add('如心廣場');
      if (kw.includes('錦田')) {
        expandedOriginKeys.add('錦田');
        expandedOriginKeys.add('錦上路');
      }
      if (kw.includes('錦上路')) expandedOriginKeys.add('錦上路');
    }

    let bestBoard = stopsRes.stops[0];
    let bestBoardScore = -1;
    const oCoords = resolveEndpointCoordinates(params.originInfo);
    const dCoords = resolveEndpointCoordinates(params.destInfo);

    for (const st of stopsRes.stops) {
      let s = 0;
      for (const k of expandedOriginKeys) {
        if (st.nameTc.includes(k)) s += k.length * 3;
      }
      if (oCoords && typeof st.lat === 'number' && typeof st.lng === 'number') {
        const distM = calcDistanceMeters(oCoords.lat, oCoords.lng, st.lat, st.lng);
        if (distM <= 300) s += 20;
        else if (distM <= 600) s += 12;
        else if (distM <= 1000) s += 5;
        s += Math.max(0, 8 - distM / 400);
      }
      if (s > bestBoardScore) {
        bestBoardScore = s;
        bestBoard = st;
      }
    }
    boardStopId = bestBoard.stopId;
    boardStopName = bestBoard.nameTc;

    const destKeywords = [dFields.actualLocation, dFields.district]
      .join(' ')
      .replace(/[（）()·,，]/g, ' ')
      .split(/\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);

    const expandedDestKeys = new Set<string>(destKeywords);
    for (const kw of destKeywords) {
      if (kw.includes('悅來')) {
        expandedDestKeys.add('悅來');
        expandedDestKeys.add('大窩口');
        expandedDestKeys.add('關門口');
      }
      if (kw.includes('如心')) {
        expandedDestKeys.add('如心廣場');
        expandedDestKeys.add('荃灣西');
      }
      if (kw.includes('錦田')) {
        expandedDestKeys.add('錦田');
        expandedDestKeys.add('錦上路');
        expandedDestKeys.add('上村');
      }
      if (kw.includes('中環')) {
        expandedDestKeys.add('中環');
        expandedDestKeys.add('干諾道中');
        expandedDestKeys.add('交易廣場');
      }
    }

    const boardIdx = stopsRes.stops.findIndex((s) => s.stopId === bestBoard.stopId);
    let bestAlight = stopsRes.stops[stopsRes.stops.length - 1];
    let bestAlightScore = -1;
    for (let i = Math.max(0, boardIdx + 1); i < stopsRes.stops.length; i++) {
      const st = stopsRes.stops[i];
      let s = 0;
      for (const k of expandedDestKeys) {
        if (st.nameTc.includes(k)) s += k.length * 3;
      }
      if (dCoords && typeof st.lat === 'number' && typeof st.lng === 'number') {
        const distM = calcDistanceMeters(dCoords.lat, dCoords.lng, st.lat, st.lng);
        if (distM <= 300) s += 22;
        else if (distM <= 600) s += 14;
        else if (distM <= 1000) s += 6;
      }
      if (s > bestAlightScore) {
        bestAlightScore = s;
        bestAlight = st;
      }
    }
    alightStopName = bestAlight.nameTc;
  }

  return {
    ok: true,
    operator: resolvedOp,
    route: cleanRoute,
    bound: chosenDir.bound,
    serviceType: chosenDir.serviceType,
    directionDest: chosenDir.destTc,
    boardStopId,
    boardStopName,
    alightStopName,
  };
}

// =========================================================================
// Coordinate Resolution + Smart 1933 Bus Watchlist Direction Scoring
// =========================================================================

export function resolveEndpointCoordinates(
  ep: RouteEndpointInfo
): { lat: number; lng: number } | null {
  const fields = getEndpointLookupFields(ep);
  if (typeof fields.lat === 'number' && typeof fields.lng === 'number') {
    return { lat: fields.lat, lng: fields.lng };
  }
  const queries = [fields.actualLocation, fields.district]
    .map((q) => q.trim())
    .filter((q) => q.length >= 2);
  for (const q of queries) {
    const cleanQ = q.replace(/（[^）]*）|\([^)]*\)/g, '').trim() || q;
    const cands = searchLocalHkLocationCandidates(cleanQ, 4);
    const withCoords = cands.find(
      (c) => typeof c.lat === 'number' && typeof c.lng === 'number'
    );
    if (withCoords && typeof withCoords.lat === 'number' && typeof withCoords.lng === 'number') {
      return { lat: withCoords.lat, lng: withCoords.lng };
    }
  }
  return null;
}

export function estimateBusRideMinutesBetween(
  originInfo: RouteEndpointInfo,
  destInfo: RouteEndpointInfo,
  fallbackMinutes = 28
): number {
  const oCoords = resolveEndpointCoordinates(originInfo);
  const dCoords = resolveEndpointCoordinates(destInfo);
  if (!oCoords || !dCoords) return fallbackMinutes;
  const km = haversineKm(oCoords.lat, oCoords.lng, dCoords.lat, dCoords.lng);
  if (km < 0.8) return 7;
  // Hong Kong bus average corridor speed (~1.9 min/km on highways, ~2.0 min/km urban)
  return km > 8
    ? Math.max(12, Math.min(68, Math.round(km * 1.9 + 8)))
    : Math.max(8, Math.min(55, Math.round(km * 2.0 + 6)));
}

const REGION_CORRIDOR_DEST_TOKENS: Record<HkRegionId, string[]> = {
  tsw: ['天水圍', '天瑞', '天耀', '天恆', '天慈', '天恩', '嘉湖', '濕地'],
  kt: ['錦田', '錦上路', '八鄉', '石崗', '元朗', '上村'],
  yl: ['元朗', '形點', '朗屏', '元朗西', '元朗東', '洪水橋'],
  tm: ['屯門', '兆康', '屯門站', '屯門市中心', '良景', '寶田', '山景', '蝴蝶', '屯門碼頭', '三聖'],
  tw: ['荃灣', '如心', '荃灣西', '葵芳', '葵興', '青衣', '美孚', '荔景'],
  kc: ['葵芳', '葵興', '葵涌', '荔景', '青衣', '荃灣', '美孚'],
  ssp: ['美孚', '荔枝角', '長沙灣', '深水埗', '南昌', '石硤尾', '九龍', '佐敦', '尖沙咀', '紅磡', '維港'],
  mk: ['旺角', '太子', '油麻地', '佐敦', '大角咀', '奧運', '九龍站', '尖沙咀', '紅磡', '維港'],
  tst: ['尖沙咀', '尖東', '紅磡', '九龍站', '西九', '佐敦', '海港城', '柯士甸', '維港'],
  ke: ['觀塘', '九龍灣', '牛頭角', '黃大仙', '鑽石山', '啟德', '彩虹', '藍田', '油塘', '九龍城', '平田', '秀茂坪'],
  st: ['沙田', '大圍', '馬鞍山', '烏溪沙', '火炭', '顯徑', '水泉澳'],
  tp: ['大埔', '太和', '粉嶺', '上水', '華明', '祥華'],
  tko: ['將軍澳', '坑口', '寶琳', '康城', '調景嶺', '西貢', '科大'],
  hk_cen: ['中環', '金鐘', '上環', '香港站', '港澳碼頭', '中環碼頭', '堅尼地城', '西營盤', '灣仔', '銅鑼灣'],
  hk_cwb: ['銅鑼灣', '天后', '灣仔', '會展', '摩頓台', '金鐘', '中環', '北角'],
  hk_east: ['北角', '鰂魚涌', '太古', '西灣河', '筲箕灣', '柴灣', '小西灣', '杏花邨'],
  hk_south: ['黃竹坑', '香港仔', '鴨脷洲', '海怡', '赤柱', '海洋公園'],
  lantau: ['東涌', '機場', '博覽館', '迪士尼', '欣澳', '港珠澳'],
  unknown: [],
};

// Cross-district trunk regions that share feeder corridors (e.g. TSW/YL/TM -> Urban Kowloon/HK Island passes Tsuen Wan / Kwai Chung)
const INTERMEDIATE_HUB_REGIONS: Partial<Record<HkRegionId, HkRegionId[]>> = {
  ssp: ['tw', 'kc'],
  mk: ['tw', 'kc', 'ssp'],
  tst: ['tw', 'kc', 'mk'],
  ke: ['tw', 'st'],
  hk_cen: ['tw', 'hk_cwb'],
  hk_cwb: ['hk_cen', 'tw'],
  hk_east: ['hk_cwb', 'hk_cen'],
};

export function inferSmartBusWatchlistKeys(
  rows: NearbyBusBoardRow[],
  originInfo: RouteEndpointInfo,
  destInfo: RouteEndpointInfo,
  recommendedRoutes: RecommendedHkRoute[]
): string[] {
  if (rows.length === 0) return [];

  const originRes = resolveHkRegion(originInfo);
  const destRes = resolveHkRegion(destInfo);

  // Recommended bus route numbers from the corridor route matcher
  const recBusRoutes = new Set<string>();
  for (const rec of recommendedRoutes) {
    for (const leg of rec.legs) {
      if (leg.mode === 'bus' && leg.busRoute) {
        recBusRoutes.add(leg.busRoute.trim().toUpperCase());
      }
    }
  }

  const dFields = getEndpointLookupFields(destInfo);
  const destRawTokens = [dFields.actualLocation, dFields.district]
    .join(' ')
    .replace(/[（）()·,，]/g, ' ')
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const destRegionTokens = REGION_CORRIDOR_DEST_TOKENS[destRes.region] || [];
  const originRegionTokens = REGION_CORRIDOR_DEST_TOKENS[originRes.region] || [];
  const intermediateRegions = INTERMEDIATE_HUB_REGIONS[destRes.region] || [];
  const intermediateTokens = intermediateRegions.flatMap(
    (r) => REGION_CORRIDOR_DEST_TOKENS[r] || []
  );

  const scored = rows.map((row) => {
    let score = 0;
    const destText = `${row.destTc}`.toLowerCase();
    const routeUpper = row.route.toUpperCase();

    const isAirportRoute = /^(A|E|NA|S)\d/.test(routeUpper);
    const pointsBackToOrigin =
      originRes.region !== 'unknown' &&
      originRes.region !== destRes.region &&
      originRegionTokens.some((tok) => destText.includes(tok.toLowerCase()));

    if (row.isDirectMatch) {
      score += 120;
    }

    if (recBusRoutes.has(routeUpper)) {
      score += pointsBackToOrigin ? -40 : 65;
    }

    if (destRawTokens.some((tok) => destText.includes(tok.toLowerCase()))) {
      score += 55;
    }

    if (destRegionTokens.some((tok) => destText.includes(tok.toLowerCase()))) {
      score += 48;
    }

    if (
      originRes.region !== destRes.region &&
      intermediateTokens.some((tok) => destText.includes(tok.toLowerCase())) &&
      !pointsBackToOrigin
    ) {
      score += 22;
    }

    if (pointsBackToOrigin) {
      score -= 80;
    }

    if (destRes.region !== 'lantau' && isAirportRoute) {
      score -= 75;
    }

    if (row.isDaytimeEndedOvernight) {
      score -= 200;
    } else if (row.isAfterLastService) {
      score -= 18;
    }

    return { row, score };
  });

  const positives = scored
    .filter((item) => item.score > 0)
    .sort((a, b) => {
      if (Boolean(a.row.isDirectMatch) !== Boolean(b.row.isDirectMatch)) {
        return a.row.isDirectMatch ? -1 : 1;
      }
      if (b.score !== a.score) return b.score - a.score;
      if (a.row.isAfterLastService !== b.row.isAfterLastService) {
        return a.row.isAfterLastService ? 1 : -1;
      }
      return a.row.distanceMeters - b.row.distanceMeters;
    });

  // Deduplicate same (operator + route + bound) so smart default shows cleanest nearest stop per route
  const seenRouteDir = new Set<string>();
  const pickedKeys: string[] = [];
  for (const { row } of positives) {
    const rdKey = `${row.operator}|${row.route}|${row.bound}`;
    if (seenRouteDir.has(rdKey)) continue;
    seenRouteDir.add(rdKey);
    pickedKeys.push(row.key);
    if (pickedKeys.length >= 6) break;
  }

  if (pickedKeys.length > 0) {
    return pickedKeys;
  }

  // Fallback: top 4 active non-airport & non-daytime-ended-overnight routes nearest to origin
  const fallbackPool = scored
    .filter(
      ({ row }) =>
        !row.isDaytimeEndedOvernight &&
        (destRes.region === 'lantau' || !/^(A|E|NA|S)\d/.test(row.route.toUpperCase()))
    )
    .sort((a, b) => {
      if (a.row.isAfterLastService !== b.row.isAfterLastService) {
        return a.row.isAfterLastService ? 1 : -1;
      }
      return a.row.distanceMeters - b.row.distanceMeters;
    });

  const fbSeen = new Set<string>();
  const fallbackKeys: string[] = [];
  for (const { row } of fallbackPool) {
    const rdKey = `${row.operator}|${row.route}|${row.bound}`;
    if (fbSeen.has(rdKey)) continue;
    fbSeen.add(rdKey);
    fallbackKeys.push(row.key);
    if (fallbackKeys.length >= 4) break;
  }

  if (fallbackKeys.length > 0) {
    return fallbackKeys;
  }
  const activeOnly = rows.filter((r) => !r.isDaytimeEndedOvernight);
  return (activeOnly.length > 0 ? activeOnly : rows).slice(0, 4).map((r) => r.key);
}
