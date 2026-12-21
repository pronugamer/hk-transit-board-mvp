import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  filterBusBoardRows,
  isLikelyBusRouteQuery,
  normalizeGmbRouteInfo,
  normalizeNlbRoutes,
  parseGmbEtaSlots,
  parseNlbEtaSlots,
} from '../src/utils/hkGmbNlbApi';

describe('bus search unlock, empty ETA handling, GMB & NLB parsers', () => {
  it('filters full bus rows case-insensitively before slicing (e.g. 69m / n269)', () => {
    const rows = Array.from({ length: 25 }, (_, i) => ({
      route: i === 24 ? '69M' : i === 23 ? 'N269' : `${i + 1}`,
      stopNameTc: `測試站${i + 1}`,
      stopId: `STOP-${i + 1}`,
    }));

    const m69 = filterBusBoardRows(rows, '  69m  ');
    assert.equal(m69.length, 1);
    assert.equal(m69[0].route, '69M');

    const n269 = filterBusBoardRows(rows, 'n269');
    assert.equal(n269.length, 1);
    assert.equal(n269[0].route, 'N269');

    const scoped = filterBusBoardRows(rows, '69m', 'STOP-25');
    assert.equal(scoped.length, 1);
    const mismatch = filterBusBoardRows(rows, '69m', 'STOP-1');
    assert.equal(mismatch.length, 0);
  });

  it('detects explicit bus route queries for automatic city-wide unlock', () => {
    assert.equal(isLikelyBusRouteQuery('69m'), true);
    assert.equal(isLikelyBusRouteQuery('N269'), true);
    assert.equal(isLikelyBusRouteQuery('30'), true);
    assert.equal(isLikelyBusRouteQuery('A31'), true);
    assert.equal(isLikelyBusRouteQuery(''), false);
    assert.equal(isLikelyBusRouteQuery('旺角站'), false);
  });

  it('normalizes GMB route info and handles empty/disabled ETA cleanly', () => {
    const dirs = normalizeGmbRouteInfo('NT', '101m', {
      data: [
        {
          route_id: 2001,
          description_tc: '正常班次',
          directions: [
            { route_seq: 1, orig_tc: '坑口站', dest_tc: '西貢' },
            { route_seq: 2, orig_tc: '西貢', dest_tc: '坑口站' },
          ],
        },
      ],
    });
    assert.equal(dirs.length, 2);
    assert.equal(dirs[0].routeCode, '101M');
    assert.equal(dirs[0].region, 'NT');
    assert.equal(dirs[0].origTc, '坑口站');
    assert.equal(dirs[0].destTc, '西貢');

    const now = new Date('2026-12-22T01:00:00+08:00');
    const liveSlots = parseGmbEtaSlots(
      {
        data: {
          enabled: true,
          eta: [
            { eta_seq: 1, diff: 4, timestamp: '2026-12-22T01:04:00+08:00' },
            { eta_seq: 2, diff: 12, timestamp: '2026-12-22T01:12:00+08:00' },
          ],
        },
      },
      now
    );
    assert.equal(liveSlots.length, 2);
    assert.equal(liveSlots[0].minutesAway, 4);
    assert.equal(liveSlots[0].hm, '01:04');

    const disabledSlots = parseGmbEtaSlots({ data: { enabled: false, eta: [] } }, now);
    assert.deepEqual(disabledSlots, []);
  });

  it('normalizes NLB routes and parses NLB ETA timestamps safely', () => {
    const routes = normalizeNlbRoutes({
      routes: [
        {
          routeId: '2',
          routeNo: '3m',
          routeName_c: '梅窩碼頭 > 東涌市中心',
          overnightRoute: 0,
          specialRoute: 0,
        },
        {
          routeId: '99',
          routeNo: 'N35',
          routeName_c: '梅窩碼頭 > 機場 (客運大樓)',
          overnightRoute: 1,
          specialRoute: 0,
        },
      ],
    });
    assert.equal(routes.length, 2);
    assert.equal(routes[0].routeNo, '3M');
    assert.equal(routes[0].origTc, '梅窩碼頭');
    assert.equal(routes[0].destTc, '東涌市中心');
    assert.equal(routes[1].overnightRoute, true);

    const now = new Date('2026-12-22T01:00:00+08:00');
    const slots = parseNlbEtaSlots(
      {
        estimatedArrivals: [
          {
            estimatedArrivalTime: '2026-12-22 01:07:00',
            departed: '1',
            noGPS: '0',
          },
        ],
      },
      now
    );
    assert.equal(slots.length, 1);
    assert.equal(slots[0].minutesAway, 7);
    assert.equal(slots[0].hm, '01:07');

    assert.deepEqual(parseNlbEtaSlots({ estimatedArrivals: [] }, now), []);
  });
});
