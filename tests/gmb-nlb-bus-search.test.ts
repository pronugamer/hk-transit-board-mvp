import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  estimateBusLegArrival,
  estimateBusLegSegmentBySegment,
  estimateSegmentMinutesByDistance,
  filterBusBoardRows,
  isLikelyBusRouteQuery,
  normalizeGmbRouteInfo,
  normalizeNlbRoutes,
  parseGmbEtaSlots,
  parseNlbEtaSlots,
} from '../src/utils/hkGmbNlbApi';

describe('bus search unlock, empty ETA handling, GMB & NLB parsers', () => {
  it('filters full bus rows case-insensitively before slicing (e.g. a11 / n122)', () => {
    const rows = Array.from({ length: 25 }, (_, i) => ({
      route: i === 24 ? '101X' : i === 23 ? 'N122' : `${i + 1}`,
      stopNameTc: `測試站${i + 1}`,
      stopId: `STOP-${i + 1}`,
    }));

    // Even items past index 20 must be found
    const r101x = filterBusBoardRows(rows, '  101x  ');
    assert.equal(r101x.length, 1);
    assert.equal(r101x[0].route, '101X');

    const n122 = filterBusBoardRows(rows, 'n122');
    assert.equal(n122.length, 1);
    assert.equal(n122[0].route, 'N122');

    // Stop ID filtering still works together with route query
    const scoped = filterBusBoardRows(rows, '101x', 'STOP-25');
    assert.equal(scoped.length, 1);
    const mismatch = filterBusBoardRows(rows, '101x', 'STOP-1');
    assert.equal(mismatch.length, 0);
  });

  it('detects explicit bus route queries for automatic city-wide unlock', () => {
    assert.equal(isLikelyBusRouteQuery('1'), true);
    assert.equal(isLikelyBusRouteQuery('101'), true);
    assert.equal(isLikelyBusRouteQuery('a11'), true);
    assert.equal(isLikelyBusRouteQuery('N122'), true);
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

    // Empty or disabled ETA (e.g. after last service) returns [] without throwing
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

    // Empty ETA returns [] cleanly
    assert.deepEqual(parseNlbEtaSlots({ estimatedArrivals: [] }, now), []);
  });

  it('estimates bus leg arrival using real ETA difference first, then per-stop fallback', () => {
    const now = new Date('2026-12-26T12:19:00+08:00');
    const live = estimateBusLegArrival({
      boardSeq: 5,
      alightSeq: 10,
      boardEta: { hm: '12:19', minutesAway: 0 },
      alightEta: { hm: '12:31', minutesAway: 12 },
      now,
    });
    assert.deepEqual(live, {
      stopsCount: 5,
      rideMinutes: 12,
      arrivalHm: '12:31',
      isEstimated: false,
      liveSegments: 5,
      fallbackSegments: 0,
    });

    const fallback = estimateBusLegArrival({
      boardSeq: 5,
      alightSeq: 9,
      boardEta: { hm: '12:19', minutesAway: 0 },
      alightEta: null,
      now,
    });
    assert.equal(fallback?.stopsCount, 4);
    assert.equal(fallback?.rideMinutes, 6);
    assert.equal(fallback?.arrivalHm, '12:25');
    assert.equal(fallback?.isEstimated, true);

    assert.equal(estimateBusLegArrival({ boardSeq: 10, alightSeq: 5, now }), null);
  });

  it('accumulates segment-by-segment ETA diffs with Haversine fallback on invalid hops', () => {
    const now = new Date('2026-12-26T16:20:00+08:00');
    const stops = [
      { stopId: 'S1', seq: 1, lat: 22.3193, lng: 114.1694 },
      { stopId: 'S2', seq: 2, lat: 22.3230, lng: 114.1690 }, // ~410m urban
      { stopId: 'S3', seq: 3, lat: 22.3268, lng: 114.1685 }, // ~425m urban
      { stopId: 'S4', seq: 4, lat: 22.3500, lng: 114.1680 }, // ~2.6km highway/tunnel
    ];

    // All live valid hops: 1->2 (+3), 2->3 (+4), 3->4 (+6) => 13 min, isEstimated=false
    const allLiveMap = new Map<number, Array<{ hm: string; minutesAway: number }>>([
      [1, [{ hm: '16:21', minutesAway: 1 }]],
      [2, [{ hm: '16:24', minutesAway: 4 }]],
      [3, [{ hm: '16:28', minutesAway: 8 }]],
      [4, [{ hm: '16:34', minutesAway: 14 }]],
    ]);
    const liveRes = estimateBusLegSegmentBySegment({
      stops,
      boardSeq: 1,
      alightSeq: 4,
      routeEtaBySeq: allLiveMap,
      boardEta: { hm: '16:21', minutesAway: 1 },
      now,
    });
    assert.equal(liveRes?.rideMinutes, 13);
    assert.equal(liveRes?.isEstimated, false);
    assert.equal(liveRes?.liveSegments, 3);
    assert.equal(liveRes?.fallbackSegments, 0);

    // Mixed: hop 2->3 has negative/0 diff (drag-bus mismatch), falls back to distance estimate
    const mixedMap = new Map<number, Array<{ hm: string; minutesAway: number }>>([
      [1, [{ hm: '16:21', minutesAway: 1 }]],
      [2, [{ hm: '16:24', minutesAway: 4 }]],
      [3, [{ hm: '16:24', minutesAway: 4 }]], // 0 diff -> fallback!
      [4, [{ hm: '16:30', minutesAway: 10 }]],
    ]);
    const mixedRes = estimateBusLegSegmentBySegment({
      stops,
      boardSeq: 1,
      alightSeq: 4,
      routeEtaBySeq: mixedMap,
      boardEta: { hm: '16:21', minutesAway: 1 },
      now,
    });
    assert.equal(mixedRes?.isEstimated, true);
    assert.equal(mixedRes?.liveSegments, 2);
    assert.equal(mixedRes?.fallbackSegments, 1);

    // Urban vs highway speed scaling
    const urbanMin = estimateSegmentMinutesByDistance(stops[0], stops[1]);
    const highwayMin = estimateSegmentMinutesByDistance(stops[2], stops[3]);
    assert.ok(highwayMin > urbanMin);
  });
});
