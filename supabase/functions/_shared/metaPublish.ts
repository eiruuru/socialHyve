/**
 * Sends one post to a Facebook Page or Instagram account through the Graph API.
 * No Deno APIs: the network, clock and storage are passed in so tests can run
 * it without touching Meta.
 */

export type MediaItem = {
  public_url?: string | null;
  mime_type?: string | null;
  sort_order?: number | null;
};

type GraphData = Record<string, unknown> & { id?: string };

export class GraphError extends Error {
  code: number | null;
  subcode: number | null;

  constructor(message: string, code: number | null = null, subcode: number | null = null) {
    super(message);
    this.name = 'GraphError';
    this.code = code;
    this.subcode = subcode;
  }
}

export type Graph = {
  get: (path: string, params?: Record<string, string>) => Promise<GraphData>;
  post: (path: string, params?: Record<string, string>) => Promise<GraphData>;
  /** Hands Facebook a public file URL to fetch for a video upload. */
  sendFile: (uploadUrl: string, fileUrl: string) => Promise<GraphData>;
};

export function createGraph(
  baseUrl: string,
  token: string,
  fetchImpl: typeof fetch = fetch,
): Graph {
  const read = async (res: Response): Promise<GraphData> => {
    const data = await res.json().catch(() => null);
    if (data?.error) {
      throw new GraphError(
        data.error.error_user_msg || data.error.message || 'Meta returned an error',
        data.error.code ?? null,
        data.error.error_subcode ?? null,
      );
    }
    if (!data || !res.ok) throw new GraphError(`Meta did not answer properly (${res.status})`);
    return data;
  };

  return {
    get: async (path, params = {}) => {
      const query = new URLSearchParams({ ...params, access_token: token });
      return read(await fetchImpl(`${baseUrl}/${path}?${query}`));
    },
    post: async (path, params = {}) => read(
      await fetchImpl(`${baseUrl}/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ ...params, access_token: token }),
      }),
    ),
    sendFile: async (uploadUrl, fileUrl) => {
      // The token goes in a header here, so only ever to Meta's upload host.
      if (new URL(uploadUrl).hostname !== 'rupload.facebook.com') {
        throw new GraphError('Facebook gave an unexpected upload address.');
      }
      return read(await fetchImpl(uploadUrl, {
        method: 'POST',
        headers: { Authorization: `OAuth ${token}`, file_url: fileUrl },
      }));
    },
  };
}

export function isVideo(item: MediaItem): boolean {
  return (item.mime_type || '').startsWith('video/');
}

function requireUrl(item: MediaItem): string {
  if (!item.public_url) throw new Error('Media URL missing');
  return item.public_url;
}

function requireId(value: unknown, what: string): string {
  if (!value) throw new Error(`${what} did not return an id, so nothing was confirmed as published.`);
  return String(value);
}

export type Placement = 'feed' | 'reels' | 'stories';

/** A story or reel is always exactly one file. */
function singleItem(media: MediaItem[], label: string): MediaItem {
  if (media.length !== 1) throw new Error(`${label} takes one file. Make a separate post for each one.`);
  return media[0];
}

function requireVideo(item: MediaItem, label: string): MediaItem {
  if (!isVideo(item)) throw new Error(`${label} needs a video.`);
  return item;
}

export async function publishFacebookPost(
  graph: Graph,
  { pageId, caption, media }: { pageId: string; caption: string; media: MediaItem[] },
): Promise<string> {
  if (!media.length) {
    const data = await graph.post(`${pageId}/feed`, { message: caption });
    return requireId(data.id, 'Facebook');
  }

  if (media.length === 1) {
    const url = requireUrl(media[0]);
    if (isVideo(media[0])) {
      const data = await graph.post(`${pageId}/videos`, {
        file_url: url,
        ...(caption ? { description: caption } : {}),
      });
      return requireId(data.id || data.post_id, 'Facebook');
    }
    const data = await graph.post(`${pageId}/photos`, { url, ...(caption ? { caption } : {}) });
    return requireId(data.id || data.post_id, 'Facebook');
  }

  if (media.some(isVideo)) {
    throw new Error('Facebook posts can have several photos or one video, not a mix. Remove the video or post it alone.');
  }

  const photoIds: string[] = [];
  for (const item of media) {
    const data = await graph.post(`${pageId}/photos`, {
      url: requireUrl(item),
      published: 'false',
      temporary: 'true',
    });
    photoIds.push(requireId(data.id, 'Facebook'));
  }
  const data = await graph.post(`${pageId}/feed`, {
    message: caption || '',
    attached_media: JSON.stringify(photoIds.map((id) => ({ media_fbid: id }))),
  });
  return requireId(data.id, 'Facebook');
}

/** Files Meta has accepted but may still be processing. */
export type PendingUpload = {
  key: string;
  createdAt: number;
  /** Instagram */
  childIds?: string[];
  containerId?: string;
  /** Facebook reels */
  videoId?: string;
};

export type PublishResult =
  | { status: 'published'; id: string }
  | { status: 'processing'; upload: PendingUpload };

type Waiting = {
  previous?: PendingUpload | null;
  /** Stop waiting at this time and report "processing" instead. */
  deadline: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<unknown>;
};

export const UPLOAD_LIMIT_MS = 30 * 60 * 1000;
const POLL_MS = 4000;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function assertNotTooOld(upload: PendingUpload, now: number, platform: string) {
  if (now - upload.createdAt > UPLOAD_LIMIT_MS) {
    throw new Error(`${platform} took more than 30 minutes to process this file. Try a smaller or shorter video.`);
  }
}

export async function publishFacebookStory(
  graph: Graph,
  { pageId, media }: { pageId: string; media: MediaItem[] },
): Promise<string> {
  const item = singleItem(media, 'A Facebook story');
  const url = requireUrl(item);

  if (!isVideo(item)) {
    const photo = await graph.post(`${pageId}/photos`, { url, published: 'false' });
    const data = await graph.post(`${pageId}/photo_stories`, { photo_id: requireId(photo.id, 'Facebook') });
    return requireId(data.post_id || data.id, 'Facebook');
  }

  const start = await graph.post(`${pageId}/video_stories`, { upload_phase: 'start' });
  const videoId = requireId(start.video_id, 'Facebook');
  await graph.sendFile(requireId(start.upload_url, 'Facebook'), url);
  const data = await graph.post(`${pageId}/video_stories`, { upload_phase: 'finish', video_id: videoId });
  return requireId(data.post_id || data.id, 'Facebook');
}

type VideoStatus = {
  video_status?: string;
  publishing_phase?: { status?: string; error?: { message?: string } };
  processing_phase?: { status?: string; error?: { message?: string } };
  uploading_phase?: { status?: string; error?: { message?: string } };
};

export async function publishFacebookReel(
  graph: Graph,
  {
    pageId,
    caption,
    media,
    previous = null,
    deadline,
    now = Date.now,
    sleep = pause,
  }: { pageId: string; caption: string; media: MediaItem[] } & Waiting,
): Promise<PublishResult> {
  const item = requireVideo(singleItem(media, 'A Facebook reel'), 'A Facebook reel');
  const url = requireUrl(item);
  const key = JSON.stringify([pageId, 'reels', caption, url]);

  let upload = previous?.key === key && previous.videoId ? previous : null;
  if (!upload) {
    const start = await graph.post(`${pageId}/video_reels`, { upload_phase: 'start' });
    const videoId = requireId(start.video_id, 'Facebook');
    await graph.sendFile(requireId(start.upload_url, 'Facebook'), url);
    await graph.post(`${pageId}/video_reels`, {
      upload_phase: 'finish',
      video_id: videoId,
      video_state: 'PUBLISHED',
      description: caption,
    });
    upload = { key, createdAt: now(), videoId };
  }

  // Facebook publishes the reel by itself once it is processed. Only the
  // status says whether that worked.
  while (true) {
    const data = await graph.get(upload.videoId!, { fields: 'status' });
    const status = (data.status || {}) as VideoStatus;
    const phases = [status.uploading_phase, status.processing_phase, status.publishing_phase];
    const failed = phases.find((phase) => phase?.status === 'error');
    if (failed || status.video_status === 'error') {
      throw new Error(`Facebook could not process this reel. ${failed?.error?.message || 'Check its length (3 to 90 seconds), shape (9:16) and format (MP4).'}`);
    }
    if (status.publishing_phase?.status === 'complete') return { status: 'published', id: upload.videoId! };
    if (now() + POLL_MS >= deadline) {
      assertNotTooOld(upload, now(), 'Facebook');
      return { status: 'processing', upload };
    }
    await sleep(POLL_MS);
  }
}

export type InstagramOptions = {
  locationId?: string;
  collaborators?: string[];
  aiGenerated?: boolean;
};

type ContainerState = 'ready' | 'waiting' | 'expired';

async function containerState(graph: Graph, id: string): Promise<ContainerState> {
  const data = await graph.get(id, { fields: 'status_code,status' });
  if (data.status_code === 'FINISHED' || data.status_code === 'PUBLISHED') return 'ready';
  if (data.status_code === 'EXPIRED') return 'expired';
  if (data.status_code === 'ERROR') {
    throw new Error(`Instagram could not process this file. ${data.status || 'Check its format and size.'}`);
  }
  return 'waiting';
}

/** Media ID is not available: Instagram has the file but it is not ready yet. */
function isNotReadyError(err: unknown): boolean {
  return err instanceof GraphError && (err.code === 9007 || err.subcode === 2207027);
}

export async function publishInstagramPost(
  graph: Graph,
  {
    igUserId,
    caption,
    media,
    options = {},
    placement = 'feed',
    previous = null,
    deadline,
    now = Date.now,
    sleep = pause,
  }: {
    igUserId: string;
    caption: string;
    media: MediaItem[];
    options?: InstagramOptions;
    placement?: Placement;
  } & Waiting,
): Promise<PublishResult> {
  if (!media.length) throw new Error('Instagram requires media');
  if (placement === 'stories') singleItem(media, 'An Instagram story');
  if (placement === 'reels') requireVideo(singleItem(media, 'An Instagram reel'), 'An Instagram reel');

  // An edited post must not reuse an upload made from the old content.
  const key = JSON.stringify([igUserId, placement, caption, options, media.map((item) => item.public_url)]);
  let upload: PendingUpload = previous?.key === key && previous.createdAt
    ? { ...previous }
    : { key, createdAt: now() };

  const checkAge = () => assertNotTooOld(upload, now(), 'Instagram');

  /** True when every container is ready, false when time ran out first. */
  const waitFor = async (ids: string[]): Promise<boolean> => {
    let waiting = ids;
    while (true) {
      const next: string[] = [];
      for (const id of waiting) {
        const state = await containerState(graph, id);
        if (state === 'expired') throw new Error('The Instagram upload expired before it was published.');
        if (state === 'waiting') next.push(id);
      }
      if (!next.length) return true;
      checkAge();
      if (now() + POLL_MS >= deadline) return false;
      waiting = next;
      await sleep(POLL_MS);
    }
  };

  const extra: Record<string, string> = {};
  if (options.locationId) extra.location_id = options.locationId;
  // Instagram takes usernames here, three at most.
  if (options.collaborators?.length) extra.collaborators = JSON.stringify(options.collaborators.slice(0, 3));
  if (options.aiGenerated) extra.is_ai_generated = 'true';

  if (!upload.containerId) {
    if (media.length === 1) {
      const url = requireUrl(media[0]);
      const file: Record<string, string> = isVideo(media[0]) ? { video_url: url } : { image_url: url };
      const data = await graph.post(`${igUserId}/media`, placement === 'stories'
        // Stories have no caption, location or collaborators.
        ? { media_type: 'STORIES', ...file }
        : {
          caption,
          ...file,
          // Instagram only takes single videos as reels, shown in the feed too.
          ...(isVideo(media[0]) ? { media_type: 'REELS', share_to_feed: 'true' } : {}),
          ...extra,
        });
      upload = { ...upload, containerId: requireId(data.id, 'Instagram') };
    } else {
      if (!upload.childIds) {
        const childIds: string[] = [];
        for (const item of media) {
          const url = requireUrl(item);
          const data = await graph.post(`${igUserId}/media`, {
            is_carousel_item: 'true',
            ...(isVideo(item) ? { media_type: 'VIDEO', video_url: url } : { image_url: url }),
          });
          childIds.push(requireId(data.id, 'Instagram'));
        }
        upload = { ...upload, childIds };
      }
      if (!await waitFor(upload.childIds!)) return { status: 'processing', upload };
      const data = await graph.post(`${igUserId}/media`, {
        media_type: 'CAROUSEL',
        children: upload.childIds!.join(','),
        caption,
        ...extra,
      });
      upload = { ...upload, containerId: requireId(data.id, 'Instagram') };
    }
  }

  if (!await waitFor([upload.containerId!])) return { status: 'processing', upload };

  try {
    const data = await graph.post(`${igUserId}/media_publish`, { creation_id: upload.containerId! });
    return { status: 'published', id: requireId(data.id, 'Instagram') };
  } catch (err) {
    if (!isNotReadyError(err)) throw err;
    checkAge();
    return { status: 'processing', upload };
  }
}
