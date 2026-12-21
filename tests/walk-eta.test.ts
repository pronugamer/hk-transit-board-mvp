import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_WALK_MINUTES,
  clearWalkEtaCache,
  estimateWalkMinutesHaversine,
  fetchWalkEta,
  parseGoogleDurationSeconds,
} from '../src/utils/walkEta';

describe('walk ETA helper (Google Routes proxy + Haversine fallback)', () => {
  it('parses Google Routes duration strings like "165s"', () => {
    assert.equal(parseGoogleDurationSeconds('165s'), 165);
    assert.equal(parseGoogleDurationSeconds('42.5s'), 42.5);
    assert.equal(parseGoogleDurationSeconds('invalid'), null);
    assert.equal(parseGoogleDurationSeconds(undefined), null);
  });

  it('uses Google Routes proxy result when available (not marked estimated)', async () => {
    clearWalkEtaCache();
    const res = await fetchWalkEta(
      { lat: 22.3193, lng: 114.1694 },
      { lat: 22.3235, lng: 114.1683 },
      {
        skipCache: true,
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              ok: true,
              source: 'google_routes',
              durationSeconds: 370,
              durationMinutes: 6,
              distanceMeters: 480,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          ),
      }
    );
    assert.equal(res.source, 'google_routes');
    assert.equal(res.estimated, false);
    assert.equal(res.minutes, 6);
    assert.equal(res.distanceMeters, 480);
  });

  it('falls back to Haversine * 1.3 / 80m per min when proxy returns fallback or fails', async () => {
    clearWalkEtaCache();
    const from = { lat: 22.3193, lng: 114.1694 };
    const to = { lat: 22.3235, lng: 114.1683 };
    const expected = estimateWalkMinutesHaversine(from, to);

    const resFallback = await fetchWalkEta(from, to, {
      skipCache: true,
      fetchImpl: async () =>
        new Response(JSON.stringify({ ok: false, fallback: true, reason: 'missing_api_key' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    });
    assert.equal(resFallback.source, 'haversine');
    assert.equal(resFallback.estimated, true);
    assert.equal(resFallback.minutes, expected.minutes);

    const resError = await fetchWalkEta(from, to, {
      skipCache: true,
      fetchImpl: async () => {
        throw new Error('network down');
      },
    });
    assert.equal(resError.source, 'haversine');
    assert.equal(resError.estimated, true);
    assert.equal(resError.minutes, expected.minutes);
  });

  it('returns default 5 minutes estimated when coordinates are missing', () => {
    const res = estimateWalkMinutesHaversine({}, {});
    assert.equal(res.source, 'default');
    assert.equal(res.estimated, true);
    assert.equal(res.minutes, DEFAULT_WALK_MINUTES);
  });
});
