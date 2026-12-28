import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractMentionedRoutes,
  filterSpecialTrafficNews,
  formatNewsSummaryLine,
  parseTdSpecialTrafficXml,
} from '../src/utils/specialTrafficNews';

const SAMPLE_TD_XML = `<?xml version='1.0' encoding='utf-8'?>
<body>
<message>
<msgID>295222</msgID>
<CurrentStatus>2</CurrentStatus>
<ChinText>較早前因交通意外而封閉的青朗公路(汀九橋)(往九龍方向) 的部份行車線現已解封。</ChinText>
<ChinShort>青朗公路(汀九橋)部份行車線已解封。</ChinShort>
<EngText>Part of the lanes of Tsing Long Highway (Ting Kau Bridge) is re-opened.</EngText>
<ReferenceDate>2026/12/28 下午 01:47:34</ReferenceDate>
</message>
<message>
<msgID>295207</msgID>
<CurrentStatus>3</CurrentStatus>
<ChinText>因交通意外，皇后大道中(往上環方向)近雪廠街的部份行車線現已封閉。巴士路線 101 及 A11 需改道。</ChinText>
<ChinShort>皇后大道中近雪廠街部份行車線封閉。</ChinShort>
<EngText>Due to traffic accident, Queen&#039;s Road Central near Ice House Street is closed. Routes 101 and A11 diverted.</EngText>
<ReferenceDate>2026/12/28 下午 01:48:00</ReferenceDate>
</message>
</body>`;

test('parseTdSpecialTrafficXml parses active and cleared TD messages with entity decoding', () => {
  const items = parseTdSpecialTrafficXml(SAMPLE_TD_XML);
  assert.equal(items.length, 2);

  assert.equal(items[0].id, '295222');
  assert.equal(items[0].status, 'cleared');
  assert.equal(items[0].statusLabel, '已解封');

  assert.equal(items[1].id, '295207');
  assert.equal(items[1].status, 'active');
  assert.equal(items[1].statusLabel, '影響中');
  assert.ok(items[1].textEn.includes("Queen's Road Central"));
  assert.ok(items[1].extractedRoutes.includes('101'));
  assert.ok(items[1].extractedRoutes.includes('A11'));
});

test('filterSpecialTrafficNews filters by keyword and route number case-insensitively', () => {
  const items = parseTdSpecialTrafficXml(SAMPLE_TD_XML);
  assert.equal(filterSpecialTrafficNews(items, '').length, 2);
  assert.equal(filterSpecialTrafficNews(items, '汀九橋').length, 1);
  assert.equal(filterSpecialTrafficNews(items, 'a11').length, 1);
  assert.equal(filterSpecialTrafficNews(items, '屯門公路').length, 0);
});

test('extractMentionedRoutes ignores years like 2026 and single digits', () => {
  const routes = extractMentionedRoutes('2026/12/28 路線 101、A11、N122 及第 2 線');
  assert.ok(routes.includes('101'));
  assert.ok(routes.includes('A11'));
  assert.ok(routes.includes('N122'));
  assert.ok(!routes.includes('2026'));
  assert.ok(!routes.includes('2'));
});

test('parseTdSpecialTrafficXml handles empty/invalid XML honestly without fake items', () => {
  assert.deepEqual(parseTdSpecialTrafficXml(''), []);
  assert.deepEqual(parseTdSpecialTrafficXml('<invalid></invalid>'), []);
});

test('formatNewsSummaryLine trims whitespace and truncates cleanly', () => {
  const [item] = parseTdSpecialTrafficXml(SAMPLE_TD_XML);
  const summary = formatNewsSummaryLine(item, 12);
  assert.ok(summary.endsWith('…'));
  assert.ok(summary.length <= 13);
});
