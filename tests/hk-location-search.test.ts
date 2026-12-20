import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildHkNominatimSearchUrl,
  getAllCuratedHkPlaces,
  getFeaturedHkLocationCandidates,
  isHongKongNominatimPlace,
  inferHkDistrictFromText,
  mapNominatimSearchRows,
  nominatimRowMatchesQuery,
  normalizeHkSearchText,
  searchLocalHkLocationCandidates,
  type NominatimSearchRow,
} from '../src/utils/hkLocations';

function localNames(query: string): string[] {
  return searchLocalHkLocationCandidates(query, 8).map((item) => item.name);
}

function assertLocalHit(query: string, token: string): void {
  const names = localNames(query);
  assert.ok(
    names.some((name) => name.includes(token)),
    `${query} 應找到含「${token}」的地點，實際：${names.join('、') || '（無）'}`
  );
}

test('未輸入關鍵字時不回傳預設地點或全港車站', () => {
  assert.deepEqual(getFeaturedHkLocationCandidates(), []);
  assert.deepEqual(searchLocalHkLocationCandidates(''), []);
  assert.deepEqual(searchLocalHkLocationCandidates('   '), []);
});

test('繁體車站名稱仍然搜尋得到', () => {
  assertLocalHit('旺角', '旺角');
  assertLocalHit('中環', '中環');
  assertLocalHit('金鐘', '金鐘');
  assertLocalHit('觀塘', '觀塘');
  assertLocalHit('良景', '良景');
  assertLocalHit('樂湖', '樂湖');
  assertLocalHit('春秧街', '春秧街');
  assertLocalHit('銅鑼灣', '銅鑼灣');
});

test('簡體、俗寫同英文車站名稱對到同一批車站', () => {
  assert.equal(normalizeHkSearchText('时代广场'), '時代廣場');
  assert.equal(normalizeHkSearchText('观塘'), '觀塘');
  assert.equal(normalizeHkSearchText('尖沙嘴'), '尖沙咀');
  assert.equal(normalizeHkSearchText('杏花村'), '杏花邨');
  assert.equal(normalizeHkSearchText('Mong Kok'), 'mongkok');
  assert.equal(normalizeHkSearchText('IFC'), '國際金融中心');

  assertLocalHit('观塘', '觀塘');
  assertLocalHit('罗湖', '羅湖');
  assertLocalHit('调景岭', '調景嶺');
  assertLocalHit('鲗鱼涌', '鰂魚涌');
  assertLocalHit('石峡尾', '石硤尾');
  assertLocalHit('尖沙嘴', '尖沙咀');
  assertLocalHit('深水步', '深水埗');
  assertLocalHit('红勘', '紅磡');
  assertLocalHit('杏花村', '杏花邨');
  assertLocalHit('鍾屋邨', '鍾屋村');
  assertLocalHit('Mong Kok', '旺角');
  assertLocalHit('Central Station', '中環');
  assertLocalHit('Admiralty', '金鐘');
  assertLocalHit('CWB', '銅鑼灣');
  assertLocalHit('LOHAS Park', '康城');
  assertLocalHit('Disneyland', '迪士尼');
  assertLocalHit('Locwood', '樂湖');
  assertLocalHit('Leung King', '良景');
  assertLocalHit('Chun Yeung Street', '春秧街');
  assertLocalHit('Hong Kong University', '香港大學');
});

test('每個港鐵站都有英文關鍵字', () => {
  const missing = getAllCuratedHkPlaces()
    .filter((place) => place.category === 'mtr')
    .filter((place) => !(place.keywords || []).some((keyword) => /[A-Za-z]/.test(keyword)))
    .map((place) => place.name);
  assert.deepEqual(missing, []);
});

test('聯網查詢不再只用 countrycodes=hk', () => {
  const url = new URL(buildHkNominatimSearchUrl('海港城'));
  assert.equal(url.searchParams.get('countrycodes'), 'hk,cn');
  assert.equal(url.searchParams.get('bounded'), '1');
  assert.equal(url.searchParams.get('namedetails'), '1');
  assert.ok(url.searchParams.get('viewbox'));
  assert.equal(url.searchParams.get('q'), '海港城');
  assert.equal(new URL(buildHkNominatimSearchUrl('时代广场')).searchParams.get('q'), '時代廣場');
  assert.equal(new URL(buildHkNominatimSearchUrl('  IFC  ')).searchParams.get('q'), 'IFC');
});

test('聯網結果只保留香港，並丟掉內地同名地點', () => {
  const shandong: NominatimSearchRow = {
    place_id: 1,
    name: '海港城',
    lat: '36.6',
    lon: '117.0',
    address: { country_code: 'cn', 'ISO3166-2-lvl4': 'CN-SD', state: '山东省' },
  };
  const hongKong: NominatimSearchRow = {
    place_id: 2,
    name: '海港城',
    lat: '22.297',
    lon: '114.168',
    display_name: '海港城, 廣東道, 尖沙咀, 香港',
    type: 'mall',
    address: {
      country_code: 'cn',
      'ISO3166-2-lvl4': 'CN-HK',
      suburb: '尖沙咀',
      road: '廣東道',
    },
  };
  assert.equal(isHongKongNominatimPlace(shandong), false);
  assert.equal(isHongKongNominatimPlace(hongKong), true);
  assert.equal(
    isHongKongNominatimPlace({ address: { country_code: 'hk' } }),
    true
  );
  assert.equal(
    isHongKongNominatimPlace({ lat: '22.30', lon: '114.17' }),
    true
  );
  assert.equal(
    isHongKongNominatimPlace({ lat: '31.23', lon: '121.47' }),
    false
  );
  assert.equal(
    isHongKongNominatimPlace({
      address: { country_code: 'mo', 'ISO3166-2-lvl3': 'MO' },
      lat: '22.19',
      lon: '113.54',
    }),
    false
  );

  const mapped = mapNominatimSearchRows([shandong, hongKong, hongKong], '海港城');
  assert.equal(mapped.length, 1);
  assert.match(mapped[0].name, /海港城/);
  assert.equal(mapped[0].verified, true);
  assert.ok(mapped[0].lat && mapped[0].lat > 22 && mapped[0].lat < 23);
});

test('英文名同模糊錯配靠名稱對照取捨', () => {
  const harbour: NominatimSearchRow = {
    name: '海港城',
    lat: '22.297',
    lon: '114.168',
    address: { country_code: 'cn', 'ISO3166-2-lvl4': 'CN-HK' },
    namedetails: { name: '海港城 Harbour City', 'name:en': 'Harbour City', 'name:zh': '海港城' },
  };
  const outdoor: NominatimSearchRow = {
    name: '曹公潭戶外康樂中心',
    lat: '22.40',
    lon: '114.10',
    display_name: '曹公潭戶外康樂中心, 荃灣, 香港',
    address: { country_code: 'cn', 'ISO3166-2-lvl4': 'CN-HK' },
    namedetails: { 'name:en': 'Tso Kung Tam Outdoor Recreation Centre', 'name:zh': '曹公潭戶外康樂中心' },
  };
  assert.equal(nominatimRowMatchesQuery(harbour, 'Harbour City'), true);
  assert.equal(nominatimRowMatchesQuery(harbour, 'IFC'), false);
  assert.equal(nominatimRowMatchesQuery(outdoor, '外灘'), false);
  const mapped = mapNominatimSearchRows([outdoor, harbour], 'Harbour City');
  assert.equal(mapped.length, 1);
  assert.match(mapped[0].name, /海港城/);
  assert.equal(mapNominatimSearchRows([outdoor], '外灘').length, 0);
});

test('青衣市中心唔會因為「市中心」被標成屯門', () => {
  assert.equal(
    inferHkDistrictFromText('青衣城, 青敬路, 青衣市中心, 青衣, 葵青區'),
    '青衣'
  );
  const mapped = mapNominatimSearchRows(
    [
      {
        name: '青衣城',
        lat: '22.358',
        lon: '114.107',
        display_name: '青衣城, 青敬路, 青衣市中心, 青衣, 葵青區, 新界, 香港',
        type: 'mall',
        address: {
          country_code: 'cn',
          'ISO3166-2-lvl4': 'CN-HK',
          suburb: '葵青區',
          town: '青衣',
        },
      },
    ],
    '青衣城'
  );
  assert.equal(mapped.length, 1);
  assert.equal(mapped[0].district, '青衣');
  assert.equal(mapped[0].name.includes('屯門'), false);
});
