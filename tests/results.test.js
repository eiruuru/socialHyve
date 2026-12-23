import test from 'node:test';
import assert from 'node:assert/strict';
import { GraphError, isResultDue, keepKnownNumbers, readFacebookResult, readInstagramResult } from '../supabase/functions/_shared/postResults.ts';
import { comparison, monthOf, shiftMonth, summarizeMonth } from '../src/lib/resultNumbers.js';

const DAY = 24 * 60 * 60 * 1000;

test('Instagram numbers come from the post and its insights', async () => {
  const result = await readInstagramResult(async (path) => (path.endsWith('/insights')
    ? { data: [{ name: 'reach', values: [{ value: 900 }] }, { name: 'saved', total_value: { value: 4 } }] }
    : { like_count: 50, comments_count: 0, permalink: 'https://i/p/1', media_product_type: 'FEED' }), '17');
  assert.deepEqual(result, { reach: 900, views: null, likes: 50, comments: 0, shares: null, saves: 4, permalink: 'https://i/p/1', problem: null });
});

test('likes still show when reach is not allowed', async () => {
  const result = await readInstagramResult(async (path) => {
    if (path.endsWith('/insights')) throw new GraphError('(#10) Application does not have permission', 10);
    return { like_count: 5, comments_count: 1, media_product_type: 'FEED' };
  }, '17');
  assert.equal(result.likes, 5);
  assert.equal(result.reach, null);
  assert.equal(result.problem, 'permission');
});

test('a Facebook photo is read through the post around it, a video through the file', async () => {
  const asked = [];
  const photo = await readFacebookResult(async (path) => {
    asked.push(path);
    return path.endsWith('/insights') ? { data: [{ name: 'post_total_media_view_unique', values: [{ value: 70 }] }] }
      : { reactions: { summary: { total_count: 3 } }, comments: { summary: { total_count: 1 } }, permalink_url: '/page/photo' };
  }, '1', '55');
  assert.deepEqual(asked, ['1_55', '1_55/insights']);
  assert.equal(photo.reach, 70);
  assert.equal(photo.shares, 0);
  assert.equal(photo.permalink, 'https://www.facebook.com/page/photo');

  const video = await readFacebookResult(async (path) => {
    if (path.startsWith('1_')) throw new GraphError('Unsupported get request', 100);
    return { likes: { summary: { total_count: 8 } }, comments: { summary: { total_count: 2 } } };
  }, '1', '55');
  assert.equal(video.likes, 8);
  assert.equal(video.shares, null);
});

test('a deleted post is marked, an ended login is an error', async () => {
  const gone = await readFacebookResult(async () => { throw new GraphError('does not exist', 100); }, '1', '1_2');
  assert.equal(gone.problem, 'gone');
  await assert.rejects(readFacebookResult(async () => { throw new GraphError('Session has expired', 190); }, '1', '1_2'));
});

test('known numbers are never replaced by nothing', () => {
  const empty = { reach: null, views: null, likes: 2, comments: null, shares: null, saves: null, permalink: null, problem: 'gone' };
  assert.deepEqual(keepKnownNumbers(empty, { reach: 40, likes: 1 }), { ...empty, reach: 40 });
});

test('new posts are read hourly, older ones daily, old ones not at all', () => {
  const now = Date.parse('2026-12-20T12:00:00Z');
  const at = (ms) => new Date(now - ms).toISOString();
  assert.equal(isResultDue({ publishedAt: at(DAY), fetchedAt: at(DAY / 24), now }), true);
  assert.equal(isResultDue({ publishedAt: at(5 * DAY), fetchedAt: at(DAY / 24), now }), false);
  assert.equal(isResultDue({ publishedAt: at(5 * DAY), fetchedAt: at(DAY), now }), true);
  assert.equal(isResultDue({ publishedAt: at(40 * DAY), fetchedAt: null, now }), false);
});

test('months follow the client\'s time zone and compare with the one before', () => {
  assert.equal(monthOf('2026-11-30T17:00:00Z', 'Asia/Manila'), '2026-12');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  const post = (id, published_at, likes, reach = null) => ({ id, published_at, post_results: [{ platform: 'facebook', likes, reach, comments: 0 }, { platform: 'instagram', likes: null }] });
  const summary = summarizeMonth([post('a', '2026-11-30T17:00:00Z', 30), post('b', '2026-12-05T00:00:00Z', 60), post('c', '2026-11-05T00:00:00Z', 60)], '2026-12', 'Asia/Manila');
  assert.equal(summary.posts.length, 2);
  assert.equal(summary.totals.likes, 90);
  assert.equal(summary.totals.reach, null);
  assert.equal(summary.best.id, 'b');
  const later = new Date('2027-01-10T00:00:00Z');
  assert.equal(comparison(summary, '2026-12', 'Asia/Manila', later), '50% more likes than in November.');
  assert.equal(comparison(summary, '2026-12', 'Asia/Manila', new Date('2026-12-20T00:00:00Z')), null);
});
