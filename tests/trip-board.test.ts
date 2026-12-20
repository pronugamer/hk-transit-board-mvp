import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createTripSegment,
  defaultSegmentsForMode,
  estimateTaxiFare,
  sceneKindForSegment,
  segmentFare,
  tripTotals,
} from '../src/utils/tripBoard';

const home = { title: '屋企', lat: 22.31, lng: 114.17 };
const work = { title: '公司', lat: 22.37, lng: 114.11 };

test('步行段唔顯示車費', () => {
  const walk = createTripSegment('walk', home, { title: '巴士站' });
  assert.equal(segmentFare(walk).amount, null);
});

test('公共交通未知車費唔扮有數', () => {
  const bus = createTripSegment('transit', { title: '巴士站' }, work);
  const fare = segmentFare(bus);
  assert.equal(fare.amount, null);
  assert.equal(fare.known, false);
});

test('點對點有座標先估算車費並標估算', () => {
  const taxi = createTripSegment('point', home, work);
  const fare = segmentFare(taxi);
  assert.ok(fare.amount !== null && fare.amount > 29);
  assert.equal(fare.estimated, true);
  assert.equal(estimateTaxiFare(1), 29);
});

test('總覽只計已知車費並標未知', () => {
  const segments = [
    createTripSegment('walk', home, { title: '巴士站' }, { minutes: 5 }),
    createTripSegment('transit', { title: '巴士站' }, work, {
      minutes: 35,
      fare: 12.9,
    }),
    createTripSegment('point', work, home, { minutes: 10 }),
  ];
  const totals = tripTotals(segments);
  assert.equal(totals.minutes, 50);
  assert.ok(totals.fare > 12.9);
  assert.equal(totals.hasEstimatedFare, true);
});

test('公共交通模式自動加步行段，點對點得一段', () => {
  const transit = defaultSegmentsForMode('transit', home, work);
  assert.deepEqual(
    transit.map((s) => s.kind),
    ['walk', 'transit', 'walk']
  );
  const point = defaultSegmentsForMode('point', home, work);
  assert.deepEqual(
    point.map((s) => s.kind),
    ['point']
  );
});

test('場景跟分段類型轉', () => {
  assert.equal(
    sceneKindForSegment(createTripSegment('walk', home, work)),
    'walk'
  );
  assert.equal(
    sceneKindForSegment(createTripSegment('transit', home, work)),
    'bus'
  );
  assert.equal(
    sceneKindForSegment(
      createTripSegment('transit', home, work, { mtrLine: 'TWL' })
    ),
    'rail'
  );
  assert.equal(
    sceneKindForSegment(createTripSegment('point', home, work)),
    'taxi'
  );
});
