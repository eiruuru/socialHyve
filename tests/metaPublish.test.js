/* global Response */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGraph,
  INSTAGRAM_UPLOAD_LIMIT_MS,
  publishFacebookPost,
  publishInstagramPost,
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
  const key = JSON.stringify(['ig', 'Hello', {}, [image(1).public_url]]);
  const previous = { key, containerId: 'c', createdAt: time.now() - INSTAGRAM_UPLOAD_LIMIT_MS - 1 };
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
