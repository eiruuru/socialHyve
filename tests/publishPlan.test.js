import test from 'node:test';
import assert from 'node:assert/strict';
import {
  firstRunAt,
  gaveUpMarker,
  gaveUpPlatforms,
  planPlatforms,
  platformsWithPastTime,
  platformTimeToIso,
  summarizeOutcomes,
} from '../supabase/functions/_shared/publishPlan.ts';

const NOW = Date.parse('2026-12-24T10:00:00.000Z');
const post = (overrides = {}, extra = {}) => ({
  publish_facebook: true,
  publish_instagram: true,
  scheduled_at: '2026-12-24T10:00:00.000Z',
  schedule_timezone: 'Asia/Manila',
  platform_overrides: overrides,
  ...extra,
});

test('a platform time is read in the timezone it was typed in', () => {
  assert.equal(platformTimeToIso('2026-12-24T18:30', 'Asia/Manila'), '2026-12-24T10:30:00.000Z');
  assert.equal(platformTimeToIso('2026-07-01T09:00', 'America/New_York'), '2026-07-01T13:00:00.000Z');
  assert.equal(platformTimeToIso('2026-12-24T18:30:00Z', 'Asia/Manila'), '2026-12-24T18:30:00.000Z');
  assert.equal(platformTimeToIso('2026-12-24T18:30', 'Not/AZone'), '2026-12-24T18:30:00.000Z');
  assert.equal(platformTimeToIso('', 'Asia/Manila'), null);
  assert.equal(platformTimeToIso('soon', 'Asia/Manila'), null);
});

test('the queue publishes only the platforms whose time has come', () => {
  const plan = planPlatforms(
    post({ instagram: { scheduled_at: '2026-12-24T20:00' } }),
    { fromQueue: true, now: NOW },
  );
  assert.deepEqual(plan.due, ['facebook']);
  assert.deepEqual(plan.later, [{ platform: 'instagram', at: '2026-12-24T12:00:00.000Z' }]);
});

test('publish now ignores the main schedule but keeps a separate platform time', () => {
  const tomorrow = '2026-12-25T10:00:00.000Z';
  assert.deepEqual(
    planPlatforms(post({}, { scheduled_at: tomorrow }), { now: NOW }).due,
    ['facebook', 'instagram'],
  );
  const plan = planPlatforms(
    post({ instagram: { scheduled_at: '2026-12-24T20:00' } }, { scheduled_at: tomorrow }),
    { now: NOW },
  );
  assert.deepEqual(plan.due, ['facebook']);
});

test('the queue starts at the earliest platform time', () => {
  assert.equal(
    firstRunAt(post({ facebook: { scheduled_at: '2026-12-24T17:00' } })),
    '2026-12-24T09:00:00.000Z',
  );
  assert.equal(firstRunAt(post()), '2026-12-24T10:00:00.000Z');
});

test('past platform times are found, but only for selected platforms', () => {
  const overrides = { facebook: { scheduled_at: '2026-12-24T09:00' } };
  assert.deepEqual(platformsWithPastTime(post(overrides), NOW), ['facebook']);
  assert.deepEqual(platformsWithPastTime(post(overrides, { publish_facebook: false }), NOW), []);
});

test('a post is published only when every platform is live', () => {
  assert.equal(summarizeOutcomes(['published', 'published']), 'published');
  assert.equal(summarizeOutcomes(['published', 'later']), 'scheduled');
  assert.equal(summarizeOutcomes(['published', 'processing']), 'scheduled');
  assert.equal(summarizeOutcomes(['published', 'failed']), 'failed');
  assert.equal(summarizeOutcomes([]), 'failed');
});

test('the give-up note survives a round trip and ignores other errors', () => {
  assert.deepEqual(gaveUpPlatforms(gaveUpMarker(['facebook'])), ['facebook']);
  assert.deepEqual(gaveUpPlatforms('Facebook: something broke'), []);
  assert.deepEqual(gaveUpPlatforms(null), []);
});
