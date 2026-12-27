import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLrtTrackingStations,
  buildMtrTrackingStations,
  estimateTrackedTrainPosition,
  readLiveTrackingEnabled,
  type TrackedTrainTarget,
} from '../src/utils/liveTrainTracking';

test('Live Tracking mode defaults to OFF when localStorage is unavailable', () => {
  assert.equal(readLiveTrackingEnabled(), false);
});

test('buildMtrTrackingStations orders stations left-to-right towards selected station', () => {
  const res = buildMtrTrackingStations('TWL', 'MOK', '荃灣');
  assert.ok(res.stations.length >= 2);
  assert.equal(res.stations[res.targetStationIndex]?.id, 'MOK');
  assert.equal(res.stations[res.targetStationIndex]?.nameTc, '旺角');

  const rev = buildMtrTrackingStations('TWL', 'MOK', '中環');
  assert.equal(rev.stations[rev.targetStationIndex]?.id, 'MOK');
  // Approaching from Prince Edward / Sham Shui Po side when heading to Central
  if (rev.targetStationIndex > 0) {
    assert.equal(rev.stations[rev.targetStationIndex - 1]?.id, 'PRE');
  }
});

test('buildLrtTrackingStations resolves route sequence for Light Rail 507', () => {
  const res = buildLrtTrackingStations('507', '265', '田景');
  assert.ok(res.stations.length >= 2);
  assert.equal(res.stations[res.targetStationIndex]?.id, '265');
});

test('estimateTrackedTrainPosition advances train smoothly as ETA counts down', () => {
  const t0 = 1_000_000;
  const target: TrackedTrainTarget = {
    id: 'mtr-test',
    mode: 'mtr',
    lineCode: 'TWL',
    lineName: '荃灣線',
    lineColor: '#EF4444',
    targetStationId: 'MOK',
    targetStationName: '旺角',
    destLabel: '荃灣',
    platform: '1號月台',
    etaHm: '12:08',
    etaMinutesAtSelect: 6,
    selectedAtMs: t0,
    stations: [
      { id: 'CEN', nameTc: '中環' },
      { id: 'ADM', nameTc: '金鐘' },
      { id: 'TST', nameTc: '尖沙咀' },
      { id: 'JOR', nameTc: '佐敦' },
      { id: 'YMT', nameTc: '油麻地' },
      { id: 'MOK', nameTc: '旺角' },
      { id: 'PRE', nameTc: '太子' },
    ],
    targetStationIndex: 5,
  };

  const pStart = estimateTrackedTrainPosition(target, t0);
  const pMid = estimateTrackedTrainPosition(target, t0 + 3 * 60_000);
  const pArr = estimateTrackedTrainPosition(target, t0 + 6 * 60_000);

  assert.ok(pMid.progressPct > pStart.progressPct);
  assert.ok(pArr.progressPct >= pMid.progressPct);
  assert.equal(pArr.arrived, true);
  assert.equal(pArr.stopsAway, 0);
});
