/* global Response */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGraph,
  publishFacebookPost,
  publishFacebookReel,
  publishFacebookStory,
  publishInstagramPost,
  UPLOAD_LIMIT_MS,
} from '../supabase/functions/_shared/metaPublish.ts';

const image = (n) => ({ public_url: `https://cdn.test/${n}.png`, mime_type: 'image/png' });
const video = { public_url: 'https://cdn.test/v.mp4', mime_type: 'video/mp4' };

/** A Graph API stand-in. `states` lists the answers to each status check. */
function fakeMeta({ states = [], publishErrors = [] } = {}) {
  const calls = [];
  let nextId = 1;
  const fetchImpl = async (url, init) => {
    const parsed = new URL(url);
    const path = parsed.pathname.replace('/v0/', '');
    const params = Object.fromEntries(init ? init.body : parsed.searchParams);
    calls.push({ method: init ? 'POST' : 'GET', path, params });
    let body;
    if (!init) body = { status_code: states.length ? states.shift() : 'FINISHED' };
    else if (path.endsWith('media_publish') && publishErrors.length) body = { error: publishErrors.shift() };
    else body = { id: `${path.split('/').pop()}-${nextId++}` };
    return new Response(JSON.stringify(body), { status: body.error ? 400 : 200 });
  };
  return { calls, graph: createGraph('https://graph.test/v0', 'token', fetchImpl) };
}

function clock(start = 1_000_000) {
  let time = start;
  return { now: () => time, sleep: async (ms) => { time += ms; } };
}

const instagram = (graph, extra = {}) => {
  const time = extra.time || clock();
  return publishInstagramPost(graph, {
    igUserId: 'ig',
    caption: 'Hello',
    media: [image(1)],
    deadline: time.now() + 60_000,
    now: time.now,
    sleep: time.sleep,
    ...extra,
  });
};

test('Instagram waits until the file is ready before publishing', async () => {
  const { calls, graph } = fakeMeta({ states: ['IN_PROGRESS', 'IN_PROGRESS', 'FINISHED'] });
  const result = await instagram(graph, { media: [video] });
  assert.equal(result.status, 'published');
  assert.deepEqual(calls.map((c) => c.path), ['ig/media', 'media-1', 'media-1', 'media-1', 'ig/media_publish']);
  assert.equal(calls[0].params.media_type, 'REELS');
  assert.equal(calls[0].params.video_url, video.public_url);
});

test('a slow video is handed over, then picked up without a second upload', async () => {
  const first = fakeMeta({ states: Array(50).fill('IN_PROGRESS') });
  const time = clock();
  const waiting = await instagram(first.graph, { media: [video], time });
  assert.equal(waiting.status, 'processing');
  assert.equal(waiting.upload.containerId, 'media-1');
  assert.ok(!first.calls.some((c) => c.path === 'ig/media_publish'));

  const second = fakeMeta();
  const done = await instagram(second.graph, { media: [video], time, previous: waiting.upload, deadline: time.now() + 60_000 });
  assert.equal(done.status, 'published');
  assert.deepEqual(second.calls.map((c) => c.path), ['media-1', 'ig/media_publish']);
});

test('an edited post does not reuse the old upload', async () => {
  const time = clock();
  const { calls, graph } = fakeMeta();
  await instagram(graph, {
    time,
    previous: { key: 'old content', createdAt: time.now(), containerId: 'old' },
  });
  assert.equal(calls[0].path, 'ig/media');
  assert.ok(!calls.some((c) => c.path === 'old'));
});

test('carousel items are ready before the carousel is built', async () => {
  const { calls, graph } = fakeMeta({ states: ['FINISHED', 'IN_PROGRESS', 'FINISHED', 'FINISHED'] });
  const result = await instagram(graph, { media: [image(1), video] });
  assert.equal(result.status, 'published');
  const carousel = calls.find((c) => c.params.media_type === 'CAROUSEL');
  assert.equal(carousel.params.children, 'media-1,media-2');
});

test('"Media ID is not available" means try again soon, not failed', async () => {
  const { graph } = fakeMeta({ publishErrors: [{ message: 'Media ID is not available', code: 9007, error_subcode: 2207027 }] });
  assert.equal((await instagram(graph)).status, 'processing');
});

test('Instagram errors, expired uploads and very long waits are failures', async () => {
  await assert.rejects(instagram(fakeMeta({ states: ['ERROR'] }).graph), /could not process/);
  await assert.rejects(instagram(fakeMeta({ states: ['EXPIRED'] }).graph), /expired/);

  const time = clock();
  const { graph } = fakeMeta({ states: ['IN_PROGRESS'] });
  const key = JSON.stringify(['ig', 'feed', 'Hello', {}, [image(1).public_url]]);
  const previous = { key, containerId: 'c', createdAt: time.now() - UPLOAD_LIMIT_MS - 1 };
  await assert.rejects(instagram(graph, { time, previous }), /30 minutes/);
});

test('Facebook posts: text, one photo, one video, several photos', async () => {
  const send = async (media) => {
    const meta = fakeMeta();
    await publishFacebookPost(meta.graph, { pageId: 'page', caption: 'Hi', media });
    return meta.calls;
  };
  assert.deepEqual((await send([])).map((c) => c.path), ['page/feed']);
  assert.deepEqual((await send([image(1)])).map((c) => c.path), ['page/photos']);
  assert.equal((await send([video]))[0].params.file_url, video.public_url);
  const several = await send([image(1), image(2)]);
  assert.deepEqual(several.map((c) => c.path), ['page/photos', 'page/photos', 'page/feed']);
  assert.deepEqual(JSON.parse(several[2].params.attached_media), [{ media_fbid: 'photos-1' }, { media_fbid: 'photos-2' }]);
  await assert.rejects(send([image(1), video]), /not a mix/);
});

test('an answer without an id is never treated as published', async () => {
  const graph = createGraph('https://graph.test/v0', 't', async () => new Response('{}'));
  await assert.rejects(publishFacebookPost(graph, { pageId: 'p', caption: '', media: [] }), /did not return an id/);
});

test('Instagram stories send one file without a caption', async () => {
  const { calls, graph } = fakeMeta();
  const result = await instagram(graph, { placement: 'stories', options: { locationId: '9' } });
  assert.equal(result.status, 'published');
  assert.equal(calls[0].params.media_type, 'STORIES');
  assert.ok(!('caption' in calls[0].params) && !('location_id' in calls[0].params));
  await assert.rejects(instagram(graph, { placement: 'stories', media: [image(1), image(2)] }), /one file/);
  await assert.rejects(instagram(graph, { placement: 'reels' }), /needs a video/);
});

/** Facebook's video flow: start, send the file, finish, then status checks. */
function fakeFacebookVideo(statuses, uploadUrl = 'https://rupload.facebook.com/video-upload/v0/77') {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const parsed = new URL(url);
    const params = init?.body ? Object.fromEntries(init.body) : {};
    calls.push({ to: parsed.pathname, phase: params.upload_phase, headers: init?.headers });
    if (parsed.hostname === 'rupload.facebook.com') return Response.json({ success: true });
    if (!init) return Response.json({ status: statuses.length > 1 ? statuses.shift() : statuses[0] });
    if (params.upload_phase === 'start') return Response.json({ video_id: '77', upload_url: uploadUrl });
    return Response.json({ success: true, post_id: '88', id: 'photo' });
  };
  return { calls, graph: createGraph('https://graph.test/v0', 'token', fetchImpl) };
}
const DONE = { video_status: 'ready', publishing_phase: { status: 'complete' } };
const BUSY = { video_status: 'processing', publishing_phase: { status: 'not_started' } };

test('a Facebook reel counts as published only once Facebook says so', async () => {
  const { calls, graph } = fakeFacebookVideo([BUSY, DONE]);
  const time = clock();
  const args = { pageId: 'page', caption: 'Hi', media: [video], now: time.now, sleep: time.sleep };
  const result = await publishFacebookReel(graph, { ...args, deadline: time.now() + 60_000 });
  assert.deepEqual(result, { status: 'published', id: '77' });
  assert.deepEqual(calls.map((c) => c.phase || c.to), ['start', '/video-upload/v0/77', 'finish', '/v0/77', '/v0/77']);
  assert.equal(calls[1].headers.file_url, video.public_url);
});

test('a slow Facebook reel is picked up later and never sent twice', async () => {
  const time = clock();
  const args = { pageId: 'page', caption: 'Hi', media: [video], now: time.now, sleep: time.sleep };
  const waiting = await publishFacebookReel(fakeFacebookVideo([BUSY]).graph, { ...args, deadline: time.now() + 10_000 });
  assert.equal(waiting.status, 'processing');
  const later = fakeFacebookVideo([DONE]);
  const done = await publishFacebookReel(later.graph, { ...args, previous: waiting.upload, deadline: time.now() + 10_000 });
  assert.equal(done.status, 'published');
  assert.equal(later.calls.length, 1);
});

test('a reel Facebook rejects is a failure with its reason', async () => {
  const { graph } = fakeFacebookVideo([{ video_status: 'error', processing_phase: { status: 'error', error: { message: 'Too long' } } }]);
  await assert.rejects(
    publishFacebookReel(graph, { pageId: 'p', caption: '', media: [video], deadline: Date.now() + 5000 }),
    /Too long/,
  );
});

test('Facebook stories: photo and video, and the token stays with Meta', async () => {
  const photo = fakeFacebookVideo([DONE]);
  assert.equal(await publishFacebookStory(photo.graph, { pageId: 'page', media: [image(1)] }), '88');
  assert.deepEqual(photo.calls.map((c) => c.to), ['/v0/page/photos', '/v0/page/photo_stories']);
  const clip = fakeFacebookVideo([DONE]);
  assert.equal(await publishFacebookStory(clip.graph, { pageId: 'page', media: [video] }), '88');
  const evil = fakeFacebookVideo([DONE], 'https://evil.test/upload');
  await assert.rejects(publishFacebookStory(evil.graph, { pageId: 'page', media: [video] }), /unexpected upload address/);
  assert.ok(!evil.calls.some((c) => c.to === '/upload'));
});
