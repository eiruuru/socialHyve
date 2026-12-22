/**
 * Works out when each platform of a post should go out and what the post's
 * overall status is afterwards. No Deno or browser APIs, so the app, the edge
 * function and the tests all use this one file.
 */

export type Platform = 'facebook' | 'instagram';
export const PLATFORMS: Platform[] = ['facebook', 'instagram'];

type PostLike = {
  scheduled_at?: string | null;
  schedule_timezone?: string | null;
  publish_facebook?: boolean | null;
  publish_instagram?: boolean | null;
  platform_overrides?: Record<string, { scheduled_at?: string | null } | undefined> | null;
};

/** Cron ticks once a minute, so a platform due within the minute counts as due. */
export const DUE_TOLERANCE_MS = 60 * 1000;

function zonedPartsAsUtcMs(ms: number, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(ms)).map((part) => [part.type, part.value]),
  );
  return Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
  );
}

/**
 * The composer stores a per-platform time as typed ("2026-12-24T18:30") in the
 * post's timezone. Values that already carry an offset are read as they are.
 */
export function platformTimeToIso(value?: string | null, timeZone?: string | null): string | null {
  const text = String(value || '').trim();
  if (!text) return null;

  if (/(z|[+-]\d{2}:?\d{2})$/i.test(text)) {
    const ms = Date.parse(text);
    return Number.isNaN(ms) ? null : new Date(ms).toISOString();
  }

  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);

  let zone = timeZone || 'UTC';
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: zone });
  } catch {
    zone = 'UTC';
  }

  let ms = target;
  for (let i = 0; i < 4; i += 1) ms += target - zonedPartsAsUtcMs(ms, zone);
  return new Date(ms).toISOString();
}

export function selectedPlatforms(post: PostLike): Platform[] {
  return PLATFORMS.filter((platform) => Boolean(post[`publish_${platform}`]));
}

/** The time a platform was given of its own, or null when it follows the post. */
export function ownPlatformTime(post: PostLike, platform: Platform): string | null {
  return platformTimeToIso(
    post.platform_overrides?.[platform]?.scheduled_at,
    post.schedule_timezone,
  );
}

/**
 * Split the selected platforms into the ones to publish now and the ones that
 * wait. "Publish now" ignores the post's main time, but a platform with its own
 * later time still waits for it.
 */
export function planPlatforms(
  post: PostLike,
  { fromQueue = false, now = Date.now() }: { fromQueue?: boolean; now?: number } = {},
): { due: Platform[]; later: Array<{ platform: Platform; at: string }> } {
  const due: Platform[] = [];
  const later: Array<{ platform: Platform; at: string }> = [];

  for (const platform of selectedPlatforms(post)) {
    const at = ownPlatformTime(post, platform) || (fromQueue ? post.scheduled_at || null : null);
    if (at && Date.parse(at) > now + DUE_TOLERANCE_MS) later.push({ platform, at });
    else due.push(platform);
  }
  return { due, later };
}

export function earliestIso(values: Array<string | null | undefined>): string | null {
  const times = values
    .map((value) => (value ? Date.parse(value) : NaN))
    .filter((value) => Number.isFinite(value));
  return times.length ? new Date(Math.min(...times)).toISOString() : null;
}

/** When the queue should first look at a scheduled post. */
export function firstRunAt(post: PostLike): string | null {
  const times = selectedPlatforms(post)
    .map((platform) => ownPlatformTime(post, platform) || post.scheduled_at || null);
  return earliestIso(times) || post.scheduled_at || null;
}

/** Platforms whose own time has already passed. Used before scheduling. */
export function platformsWithPastTime(post: PostLike, now = Date.now()): Platform[] {
  return selectedPlatforms(post).filter((platform) => {
    const own = ownPlatformTime(post, platform);
    return own != null && Date.parse(own) < now;
  });
}

export type PlatformOutcome = 'published' | 'failed' | 'processing' | 'later';

/** A post is only "published" when every selected platform is really live. */
export function summarizeOutcomes(outcomes: PlatformOutcome[]): 'published' | 'failed' | 'scheduled' {
  if (!outcomes.length || outcomes.includes('failed')) return 'failed';
  if (outcomes.every((outcome) => outcome === 'published')) return 'published';
  return 'scheduled';
}

const GAVE_UP_PREFIX = 'gave_up:';

/**
 * One queue row covers both platforms. When one has run out of tries while the
 * other still has a later time, the row notes which one to leave alone.
 */
export function gaveUpMarker(platforms: Platform[]): string {
  return `${GAVE_UP_PREFIX}${platforms.join(',')}`;
}

export function gaveUpPlatforms(lastError?: string | null): Platform[] {
  if (!lastError?.startsWith(GAVE_UP_PREFIX)) return [];
  const names = lastError.slice(GAVE_UP_PREFIX.length).split(',');
  return PLATFORMS.filter((platform) => names.includes(platform));
}
