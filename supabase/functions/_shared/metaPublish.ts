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

/** Uploads Instagram has accepted but may still be processing. */
export type InstagramUpload = {
  key: string;
  createdAt: number;
  childIds?: string[];
  containerId?: string;
};

export type InstagramResult =
  | { status: 'published'; id: string }
  | { status: 'processing'; upload: InstagramUpload };

export const INSTAGRAM_UPLOAD_LIMIT_MS = 30 * 60 * 1000;
const POLL_MS = 4000;

export type InstagramOptions = {
  locationId?: string;
  collaboratorIds?: string[];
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
    previous = null,
    deadline,
    now = Date.now,
    sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
  }: {
    igUserId: string;
    caption: string;
    media: MediaItem[];
    options?: InstagramOptions;
    previous?: InstagramUpload | null;
    /** Stop waiting at this time and report "processing" instead. */
    deadline: number;
    now?: () => number;
    sleep?: (ms: number) => Promise<unknown>;
  },
): Promise<InstagramResult> {
  if (!media.length) throw new Error('Instagram requires media');

  // An edited post must not reuse an upload made from the old content.
  const key = JSON.stringify([igUserId, caption, options, media.map((item) => item.public_url)]);
  let upload: InstagramUpload = previous?.key === key && previous.createdAt
    ? { ...previous }
    : { key, createdAt: now() };

  const checkAge = () => {
    if (now() - upload.createdAt > INSTAGRAM_UPLOAD_LIMIT_MS) {
      throw new Error('Instagram took more than 30 minutes to process this file. Try a smaller or shorter video.');
    }
  };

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
  if (options.collaboratorIds?.length) extra.collaborators = options.collaboratorIds.join(',');
  if (options.aiGenerated) extra.is_ai_generated = 'true';

  if (!upload.containerId) {
    if (media.length === 1) {
      const url = requireUrl(media[0]);
      const data = await graph.post(`${igUserId}/media`, {
        caption,
        // Instagram only takes single videos as reels, shown in the feed too.
        ...(isVideo(media[0])
          ? { media_type: 'REELS', video_url: url, share_to_feed: 'true' }
          : { image_url: url }),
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
