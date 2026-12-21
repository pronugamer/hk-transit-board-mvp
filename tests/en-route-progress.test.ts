import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRemainingMinutesByDistanceRatio,
  computeRemainingMinutesByStopIndex,
  haversineDistanceMeters,
} from '../src/utils/tripBoard';

describe('en-route GPS & stop progress idempotency', () => {
  it('returns identical remainingMinutes across 5 repeated GPS updates at the same coordinate', () => {
    const originalDurationMin = 30;
    const boardCoord = { lat: 22.4488, lng: 114.0048 };
    const alightCoord = { lat: 22.3698, lng: 114.1225 };
    const midCoord = { lat: 22.4203, lng: 114.0638 };

    const results: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      results.push(
        computeRemainingMinutesByDistanceRatio(
          originalDurationMin,
          midCoord,
          boardCoord,
          alightCoord
        )
      );
    }

    assert.equal(new Set(results).size, 1, `expected idempotent results, got ${results.join(', ')}`);
    assert.ok(results[0] > 1 && results[0] < originalDurationMin, `unexpected remainingMinutes: ${results[0]}`);
  });

  it('recomputes remaining stops and minutes from originalDurationMin when currentStopIdx changes', () => {
    const originalDurationMin = 30;
    const totalStops = 7;

    const atStart = computeRemainingMinutesByStopIndex(originalDurationMin, totalStops, 0);
    assert.equal(atStart.remainingStops, 6);
    assert.equal(atStart.remainingMinutes, 30);

    const atMid = computeRemainingMinutesByStopIndex(originalDurationMin, totalStops, 3);
    assert.equal(atMid.remainingStops, 3);
    assert.equal(atMid.remainingMinutes, 15);

    const backToStop2 = computeRemainingMinutesByStopIndex(originalDurationMin, totalStops, 2);
    assert.equal(backToStop2.remainingStops, 4);
    assert.equal(backToStop2.remainingMinutes, 20);

    const atDest = computeRemainingMinutesByStopIndex(originalDurationMin, totalStops, 6);
    assert.equal(atDest.remainingStops, 0);
    assert.equal(atDest.remainingMinutes, 1);
  });

  it('calculates Haversine distance in meters symmetrically', () => {
    const a = { lat: 22.4203, lng: 114.0638 };
    const b = { lat: 22.3698, lng: 114.1225 };
    const d1 = haversineDistanceMeters(a.lat, a.lng, b.lat, b.lng);
    const d2 = haversineDistanceMeters(b.lat, b.lng, a.lat, a.lng);
    assert.ok(Math.abs(d1 - d2) < 0.001);
    assert.ok(d1 > 7000 && d1 < 9500, `expected ~8.2km in meters, got ${d1}`);
  });
});
