import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import { errorResponse, HttpError, userCan } from '../_shared/access.ts';
import { verifyCronSecret } from '../_shared/cronAuth.ts';
import { readToken, writeToken } from '../_shared/accountTokens.ts';
import { notifyPublishFailed, notifyPublishSuccess } from '../_shared/workflowNotify.ts';
import { debugTokenInfo, isPageGrantedToUser, isValidPageTokenFor, resolvePageAccessToken } from '../_shared/metaPages.ts';
import {
  createGraph,
  type InstagramUpload,
  type MediaItem,
  publishFacebookPost,
  publishInstagramPost,
} from '../_shared/metaPublish.ts';
import {
  earliestIso,
  gaveUpMarker,
  gaveUpPlatforms,
  type Platform,
  type PlatformOutcome,
  planPlatforms,
  summarizeOutcomes,
} from '../_shared/publishPlan.ts';
import { getServiceClient, META_GRAPH, requireUser } from '../_shared/supabase.ts';
import { buildPostEntityLabel, logWorkspaceEvent } from '../_shared/workspaceEvents.ts';
import { shortenCaptionUrls } from '../_shared/shortLinks.ts';
import {
  claimStatusesForSource,
  collectQueuePostIds,
  decidePublishFailure,
  findPlatformTarget,
  MAX_PUBLISH_ATTEMPTS,
  shouldSkipPublishedPlatform,
} from '../_shared/publishQueue.ts';

const META_APP_ID = Deno.env.get('META_APP_ID') || '';
const META_APP_SECRET = Deno.env.get('META_APP_SECRET') || '';
const APP_ACCESS_TOKEN = `${META_APP_ID}|${META_APP_SECRET}`;

const PLATFORM_LABELS: Record<Platform, string> = { facebook: 'Facebook', instagram: 'Instagram' };

// Edge functions are stopped after about 150 seconds, so stop well before that.
const RUN_BUDGET_MS = 110 * 1000;
const START_CUTOFF_MS = 80 * 1000;
const PROCESSING_RETRY_MS = 60 * 1000;
const STUCK_AFTER_MS = 15 * 60 * 1000;

type PlatformOverride = {
  caption?: string;
  scheduled_at?: string;
  placement?: string;
  publish_mode?: string;
  carousel_link?: string;
  shorten_urls?: boolean;
  location_id?: string;
  location_name?: string;
  collaborators?: string[] | string;
  ai_generated?: boolean;
};

type PlatformOverrides = {
  facebook?: PlatformOverride;
  instagram?: PlatformOverride;
};

function getPlatformPlacement(post: Record<string, unknown>, platform: 'facebook' | 'instagram'): string {
  const overrides = (post.platform_overrides || {}) as PlatformOverrides;
  return overrides[platform]?.placement || 'feed';
}

function getPublishMode(post: Record<string, unknown>, platform: 'facebook' | 'instagram'): string {
  const overrides = (post.platform_overrides || {}) as PlatformOverrides;
  const mode = overrides[platform]?.publish_mode || 'automatic';
  return mode === 'manual' ? 'manual' : 'automatic';
}

function assertAutomaticPlacementSupported(
  post: Record<string, unknown>,
  platform: 'facebook' | 'instagram',
): void {
  const placement = getPlatformPlacement(post, platform);
  const publishMode = getPublishMode(post, platform);
  if (publishMode === 'manual') {
    if (placement === 'reels' || placement === 'stories') {
      const label = platform === 'facebook' ? 'Facebook' : 'Instagram';
      const placementLabel = placement.charAt(0).toUpperCase() + placement.slice(1);
      throw new Error(
        `${label} ${placementLabel} is set to manual publish — publish through Meta directly.`,
      );
    }
    return;
  }
  if (placement === 'reels' || placement === 'stories') {
    const label = platform === 'facebook' ? 'Facebook' : 'Instagram';
    const placementLabel = placement.charAt(0).toUpperCase() + placement.slice(1);
    throw new Error(
      `${label} ${placementLabel} automatic publishing is not supported yet — switch to Manual or Feed in Fine tune.`,
    );
  }
}

function resolvePlatformCaption(post: Record<string, unknown>, platform: 'facebook' | 'instagram'): string {
  const overrides = (post.platform_overrides || {}) as PlatformOverrides;
  const override = overrides[platform]?.caption;
  if (override != null && String(override).trim() !== '') return String(override);
  return (post.caption as string) || '';
}

function getInstagramOverrides(post: Record<string, unknown>) {
  const overrides = (post.platform_overrides || {}) as PlatformOverrides;
  const ig = overrides.instagram || {};
  const collaborators = Array.isArray(ig.collaborators)
    ? ig.collaborators
    : typeof ig.collaborators === 'string' && ig.collaborators.trim()
    ? ig.collaborators.split(',').map((value) => value.replace(/^@/, '').trim()).filter(Boolean)
    : [];
  return {
    locationId: ig.location_id ? String(ig.location_id) : '',
    collaborators,
    aiGenerated: ig.ai_generated === true,
    shortenUrls: ig.shorten_urls === true,
  };
}

function getFacebookShortenUrls(post: Record<string, unknown>): boolean {
  const overrides = (post.platform_overrides || {}) as PlatformOverrides;
  return overrides.facebook?.shorten_urls === true;
}

async function resolveIgCollaboratorIds(
  igUserId: string,
  token: string,
  usernames: string[],
): Promise<string[]> {
  const ids: string[] = [];
  const failed: string[] = [];

  for (const username of usernames) {
    const fields = `business_discovery.username(${username}){id,username}`;
    const url = new URL(`${META_GRAPH}/${igUserId}`);
    url.searchParams.set('fields', fields);
    url.searchParams.set('access_token', token);
    const res = await fetch(url);
    const data = await res.json();
    const id = data.business_discovery?.id;
    if (id) ids.push(String(id));
    else failed.push(username);
  }

  if (failed.length) {
    throw new Error(`Could not resolve Instagram collaborator(s): ${failed.map((u) => `@${u}`).join(', ')}`);
  }
  return ids;
}

async function publishInstagramFirstComment(
  mediaId: string,
  comment: string,
  token: string,
): Promise<void> {
  const trimmed = comment.trim();
  if (!trimmed) return;

  const res = await fetch(`${META_GRAPH}/${mediaId}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ access_token: token, message: trimmed }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
}

Deno.serve(async (req) => {
  const opt = handleOptions(req);
  if (opt) return opt;

  const startedAt = Date.now();
  const deadline = startedAt + RUN_BUDGET_MS;

  try {
    const body = await req.json().catch(() => ({}));
    const service = getServiceClient();

    if (body.mode === 'queue') {
      if (!await verifyCronSecret(req)) {
        return jsonResponse({ error: 'Unauthorized' }, 401);
      }
      await releaseStuckPosts(service);

      const { data: jobs, error: jobsError } = await service
        .from('publish_jobs')
        .select('post_id')
        .lte('next_run_at', new Date().toISOString())
        .lt('attempts', MAX_PUBLISH_ATTEMPTS)
        .order('next_run_at', { ascending: true });
      if (jobsError) throw jobsError;

      const results = [];
      for (const postId of collectQueuePostIds(jobs || [])) {
        // The rest stay queued and go out on the next run, a minute later.
        if (Date.now() - startedAt > START_CUTOFF_MS) break;
        results.push(await publishPost(service, postId, { fromQueue: true, deadline }));
      }

      return jsonResponse({ processed: results.length, results });
    }

    if (body.postId) {
      const postId = String(body.postId);
      await assertCanPublish(req, service, postId);
      const result = await publishPost(service, postId, { fromQueue: false, deadline });
      return jsonResponse(result);
    }

    return jsonResponse({ error: 'postId or mode=queue required' }, 400);
  } catch (err) {
    return errorResponse(err);
  }
});

/** Only the client's team or its approvers may publish, and only once approved. */
async function assertCanPublish(
  req: Request,
  service: ReturnType<typeof getServiceClient>,
  postId: string,
) {
  const { supabase, user } = await requireUser(req);
  const { data: post, error } = await service
    .from('posts')
    .select('id, client_id, workspace_id, approval_status')
    .eq('id', postId)
    .maybeSingle();
  if (error) throw error;
  // Same answer for "missing" and "not yours", so ids cannot be probed.
  const notFound = new HttpError(404, 'Post not found.');
  if (!post?.client_id) throw notFound;

  if (!await userCan(supabase, 'user_is_org_team', { cid: post.client_id })) {
    const { data: member } = await service
      .from('client_members')
      .select('role')
      .eq('client_id', post.client_id)
      .eq('user_id', user.id)
      .maybeSingle();
    if (!member) throw notFound;
    if (!['creatives_qa', 'approver'].includes(member.role)) {
      throw new HttpError(403, 'Guests cannot publish posts.');
    }
  }

  if (post.approval_status === 'approved') return;
  const { data: org } = await service
    .from('organizations')
    .select('require_approval_before_publish')
    .eq('id', post.workspace_id)
    .maybeSingle();
  if (org?.require_approval_before_publish === false) return;
  if (await userCan(supabase, 'user_is_org_admin', { org_id: post.workspace_id })) return;
  throw new HttpError(403, 'This post needs approval before it can be published.');
}

/**
 * A run that was cut off leaves its post on "publishing", which nothing picks
 * up again. Mark it failed for a person to check, because part of it may
 * already be live and trying again by itself could post it twice.
 */
async function releaseStuckPosts(service: ReturnType<typeof getServiceClient>) {
  const message = 'Publishing was interrupted. Check the page first, then try again if the post is not there.';
  const { data: stuck } = await service
    .from('posts')
    .update({ status: 'failed', error_message: message })
    .eq('status', 'publishing')
    .lt('updated_at', new Date(Date.now() - STUCK_AFTER_MS).toISOString())
    .select('*');
  for (const post of stuck || []) {
    await service.from('publish_jobs').delete().eq('post_id', post.id);
    await notifyPublishFailed(service, post);
  }
}

async function getMetaSessionUserToken(
  service: ReturnType<typeof getServiceClient>,
  metaSessionId: string,
): Promise<string | null> {
  const { data: session } = await service
    .from('workspace_meta_sessions')
    .select('user_access_token')
    .eq('id', metaSessionId)
    .maybeSingle();

  if (!session?.user_access_token) return null;
  return readToken(session.user_access_token as string);
}

async function loadClientAssignedAccounts(
  service: ReturnType<typeof getServiceClient>,
  clientId: string,
): Promise<Record<string, unknown>[]> {
  const { data: rows, error } = await service
    .from('client_social_account_assignments')
    .select('is_primary, social_account_id, social_accounts(*)')
    .eq('client_id', clientId);

  if (error) throw error;

  return (rows || []).map((row) => {
    const account = row.social_accounts as unknown as Record<string, unknown>;
    return {
      ...account,
      is_primary: row.is_primary,
    };
  });
}

async function ensurePageAccessToken(
  service: ReturnType<typeof getServiceClient>,
  account: Record<string, unknown>,
  options: { forceRefresh?: boolean } = {},
): Promise<string> {
  const pageId = String(account.page_id || account.external_id || '');
  const metaSessionId = String(account.meta_session_id || '');

  if (!pageId) {
    throw new Error('Missing Page credentials. Reconnect Meta in Account → Meta Accounts.');
  }

  const stored = await readToken((account.page_access_token || account.access_token) as string);
  if (!stored) {
    throw new Error('Missing Page credentials. Reconnect Meta in Account → Meta Accounts.');
  }

  const storedInfo = await debugTokenInfo(stored, APP_ACCESS_TOKEN);

  if (storedInfo.type === 'PAGE' && storedInfo.profileId && storedInfo.profileId !== pageId) {
    throw new Error(
      `Stored token belongs to a different Facebook Page (${storedInfo.profileId}). ` +
      'Reconnect Meta in Account → Meta Accounts.',
    );
  }

  if (!options.forceRefresh && isValidPageTokenFor(storedInfo, pageId)) {
    return stored;
  }

  if (storedInfo.type === 'USER') {
    throw new Error(
      'Page token is missing or outdated. Reconnect Meta in Account → Meta Accounts.',
    );
  }

  if (!metaSessionId) {
    throw new Error(
      'Facebook Page token expired. Reconnect Meta in Account → Meta Accounts.',
    );
  }

  const userToken = await getMetaSessionUserToken(service, metaSessionId);
  if (!userToken) {
    throw new Error(
      'Facebook Page token expired. Reconnect Meta in Account → Meta Accounts.',
    );
  }

  const pageGranted = await isPageGrantedToUser(userToken, pageId);
  if (!pageGranted) {
    throw new Error(
      `Facebook Page ${pageId} is not authorized for this Meta login. ` +
      'Reconnect that Facebook account in Account → Meta Accounts.',
    );
  }

  const pageToken = await resolvePageAccessToken(pageId, userToken, APP_ACCESS_TOKEN);
  const resolvedInfo = await debugTokenInfo(pageToken, APP_ACCESS_TOKEN);
  if (!isValidPageTokenFor(resolvedInfo, pageId)) {
    throw new Error(
      'Facebook returned an invalid Page token. Reconnect Meta in Account → Meta Accounts.',
    );
  }

  if (account.id) {
    const encrypted = await writeToken(pageToken);
    await service.from('social_accounts').update({
      access_token: encrypted,
      page_access_token: encrypted,
    }).eq('id', account.id);
  }
  return pageToken;
}

function isImpersonationError(message: string): boolean {
  return message.includes('impersonating a user\'s page')
    || message.includes('pages_show_list');
}

async function publishWithPageToken<T>(
  service: ReturnType<typeof getServiceClient>,
  account: Record<string, unknown>,
  publish: (token: string) => Promise<T>,
): Promise<{ result: T; pageToken: string }> {
  let pageToken = await ensurePageAccessToken(service, account);
  try {
    const result = await publish(pageToken);
    return { result, pageToken };
  } catch (err) {
    const message = (err as Error).message;
    if (!isImpersonationError(message)) throw err;
    pageToken = await ensurePageAccessToken(service, account, { forceRefresh: true });
    const result = await publish(pageToken);
    return { result, pageToken };
  }
}

function accountCandidates(
  accounts: Record<string, unknown>[],
  platform: string,
  preferredId?: string | null,
) {
  const rows = accounts.filter((a) => a.platform === platform);
  const ordered: Record<string, unknown>[] = [];
  const add = (row: Record<string, unknown> | null | undefined) => {
    if (!row || ordered.some((item) => item.id === row.id)) return;
    ordered.push(row);
  };

  add(rows.find((a) => a.id === preferredId));
  add(rows.find((a) => a.is_primary) || null);
  for (const row of rows) add(row);
  return ordered;
}

async function resolveWorkingAccount(
  service: ReturnType<typeof getServiceClient>,
  accounts: Record<string, unknown>[],
  platform: string,
  preferredId?: string | null,
): Promise<{ account: Record<string, unknown> | null; error: string | null }> {
  let lastError: string | null = null;
  for (const account of accountCandidates(accounts, platform, preferredId)) {
    try {
      await ensurePageAccessToken(service, account);
      return { account, error: null };
    } catch (err) {
      lastError = (err as Error).message;
    }
  }
  return { account: null, error: lastError };
}

async function claimPostForPublish(
  service: ReturnType<typeof getServiceClient>,
  postId: string,
  fromQueue: boolean,
) {
  const allowed = [...claimStatusesForSource(fromQueue)];
  const { data: claimed, error } = await service
    .from('posts')
    .update({ status: 'publishing' })
    .eq('id', postId)
    .in('status', allowed)
    .select('*, post_media(*), post_targets(*)')
    .maybeSingle();

  if (error) {
    const noRows = error.code === 'PGRST116' || /0 rows/i.test(error.message || '');
    if (!noRows) return { error: error.message };
  }
  if (claimed) return { post: claimed };

  const { data: current } = await service
    .from('posts')
    .select('id, status')
    .eq('id', postId)
    .maybeSingle();

  if (current?.status === 'published' || current?.status === 'draft') {
    await service.from('publish_jobs').delete().eq('post_id', postId);
  }

  return { skipped: true, reason: current?.status || 'not_claimable' };
}

async function saveTarget(
  service: ReturnType<typeof getServiceClient>,
  postId: string,
  platform: Platform,
  fields: Record<string, unknown>,
) {
  const { error } = await service.from('post_targets').upsert(
    { post_id: postId, platform, ...fields },
    { onConflict: 'post_id,platform' },
  );
  if (error) throw error;
}

/** The post is already live here, so a failed save must never lead to a retry. */
async function recordPublished(
  service: ReturnType<typeof getServiceClient>,
  postId: string,
  platform: Platform,
  fields: Record<string, unknown>,
): Promise<void> {
  const row = { ...fields, status: 'published', publish_state: null };
  try {
    await saveTarget(service, postId, platform, row);
  } catch {
    await saveTarget(service, postId, platform, row).catch((err) => {
      console.error(`Post ${postId} is live on ${platform} but could not be recorded:`, err);
    });
  }
}

type PlatformResult = { outcome: PlatformOutcome; error?: string };

async function publishPlatform(
  service: ReturnType<typeof getServiceClient>,
  post: Record<string, unknown>,
  platform: Platform,
  accounts: Record<string, unknown>[],
  previous: InstagramUpload | null,
  deadline: number,
): Promise<PlatformResult> {
  const postId = post.id as string;
  const label = PLATFORM_LABELS[platform];
  let accountId: unknown = null;

  try {
    const { account, error } = await resolveWorkingAccount(
      service,
      accounts,
      platform,
      post[`${platform}_account_id`] as string | null,
    );
    if (!account) {
      throw new Error(error || `No ${label} account is linked to this client. Link one in Social Links, then try again.`);
    }
    accountId = account.id;
    assertAutomaticPlacementSupported(post, platform);

    const media = [...((post.post_media || []) as MediaItem[])]
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    let caption = resolvePlatformCaption(post, platform);

    if (platform === 'facebook') {
      if (getFacebookShortenUrls(post)) {
        caption = await shortenCaptionUrls(service, caption, post.workspace_id as string, postId);
      }
      const pageId = String(account.page_id || account.external_id || '');
      const { result: externalId, pageToken } = await publishWithPageToken(
        service,
        account,
        (token) => publishFacebookPost(createGraph(META_GRAPH, token), { pageId, caption, media }),
      );
      await recordPublished(service, postId, platform, {
        external_post_id: externalId,
        permalink: await fetchMetaPermalink(externalId, pageToken),
        error_message: null,
        social_account_id: accountId,
      });
      return { outcome: 'published' };
    }

    const overrides = getInstagramOverrides(post);
    const igUserId = String(account.ig_user_id || account.external_id || '');
    const { result, pageToken } = await publishWithPageToken(service, account, async (token) =>
      publishInstagramPost(createGraph(META_GRAPH, token), {
        igUserId,
        caption,
        media,
        options: {
          locationId: overrides.locationId,
          collaboratorIds: overrides.collaborators.length
            ? await resolveIgCollaboratorIds(igUserId, token, overrides.collaborators)
            : [],
          aiGenerated: overrides.aiGenerated,
        },
        previous,
        deadline,
      }));

    if (result.status === 'processing') {
      await saveTarget(service, postId, platform, {
        status: 'publishing',
        error_message: null,
        publish_state: result.upload,
        social_account_id: accountId,
      });
      return { outcome: 'processing' };
    }

    // The post is live. A comment that fails must not send it out again.
    let commentError: string | null = null;
    const firstComment = String(post.first_comment || '');
    if (firstComment.trim()) {
      try {
        await publishInstagramFirstComment(result.id, firstComment, pageToken);
      } catch (err) {
        commentError = `Posted, but the first comment could not be added: ${(err as Error).message}`;
      }
    }
    await recordPublished(service, postId, platform, {
      external_post_id: result.id,
      permalink: await fetchMetaPermalink(result.id, pageToken),
      error_message: commentError,
      social_account_id: accountId,
    });
    return { outcome: 'published' };
  } catch (err) {
    const message = (err as Error).message;
    await saveTarget(service, postId, platform, {
      status: 'failed',
      error_message: message,
      publish_state: null,
      social_account_id: accountId,
    }).catch(() => {});
    return { outcome: 'failed', error: `${label}: ${message}` };
  }
}

async function publishPost(
  service: ReturnType<typeof getServiceClient>,
  postId: string,
  { fromQueue, deadline }: { fromQueue: boolean; deadline: number },
) {
  const claimed = await claimPostForPublish(service, postId, fromQueue);
  if (claimed.error) return { postId, status: 'failed', errors: [claimed.error] };
  if (claimed.skipped) return { postId, skipped: true, reason: claimed.reason };

  const post = claimed.post;
  try {
    return await publishClaimedPost(service, post, fromQueue, deadline);
  } catch (err) {
    // Never leave a post stuck on "publishing".
    const message = (err as Error).message;
    await service.from('posts').update({ status: 'failed', error_message: message }).eq('id', postId);
    await service.from('publish_jobs').delete().eq('post_id', postId);
    await notifyPublishFailed(service, { ...post, error_message: message });
    return { postId, status: 'failed', errors: [message] };
  }
}

async function publishClaimedPost(
  service: ReturnType<typeof getServiceClient>,
  post: Record<string, unknown>,
  fromQueue: boolean,
  deadline: number,
) {
  const postId = post.id as string;
  // "Publish now" on a post planned for later, or with no date, moves it to now.
  const planned = Date.parse(String(post.scheduled_at || ''));
  if (!fromQueue && !(planned <= Date.now())) post.scheduled_at = new Date().toISOString();

  const { data: job } = await service
    .from('publish_jobs')
    .select('*')
    .eq('post_id', postId)
    .maybeSingle();

  const accounts = post.client_id
    ? await loadClientAssignedAccounts(service, post.client_id as string)
    : [];
  const targets = (post.post_targets || []) as Array<{
    platform?: string;
    status?: string | null;
    external_post_id?: string | null;
    error_message?: string | null;
    publish_state?: InstagramUpload | null;
  }>;
  const plan = planPlatforms(post, { fromQueue });
  const abandoned = fromQueue ? gaveUpPlatforms(job?.last_error) : [];

  const outcomes: PlatformOutcome[] = [];
  const errors: string[] = [];
  const givenUpErrors: string[] = [];
  const failedNow: Platform[] = [];
  const laterTimes: string[] = [];

  for (const { platform, at } of plan.later) {
    const target = findPlatformTarget(targets, platform);
    if (shouldSkipPublishedPlatform(target)) {
      outcomes.push('published');
      continue;
    }
    outcomes.push('later');
    laterTimes.push(at);
  }

  for (const platform of plan.due) {
    const target = findPlatformTarget(targets, platform);
    if (shouldSkipPublishedPlatform(target)) {
      outcomes.push('published');
      continue;
    }
    if (abandoned.includes(platform)) {
      outcomes.push('failed');
      givenUpErrors.push(`${PLATFORM_LABELS[platform]}: ${target?.error_message || 'Could not be published'}`);
      continue;
    }
    const result = await publishPlatform(
      service,
      post,
      platform,
      accounts,
      target?.publish_state || null,
      deadline,
    );
    outcomes.push(result.outcome);
    if (result.error) {
      errors.push(result.error);
      failedNow.push(platform);
    }
  }

  if (!outcomes.length) errors.push('Choose Facebook or Instagram before publishing.');

  let status = summarizeOutcomes(outcomes);
  const processing = outcomes.includes('processing');
  const nextPlannedRun = earliestIso([
    ...laterTimes,
    processing ? new Date(Date.now() + PROCESSING_RETRY_MS).toISOString() : null,
  ]);
  const allErrors = [...givenUpErrors, ...errors];
  const errorMessage = allErrors.length ? allErrors.join('; ') : null;
  let notifyFailure = false;
  let nextJob: Record<string, unknown> | null = null;

  if (errors.length) {
    const failure = decidePublishFailure({
      errors,
      attempts: job?.attempts || 0,
      scheduledAt: (post.scheduled_at as string | null) || null,
      lastError: (job?.last_error as string | null) || null,
    });
    notifyFailure = failure.notify;
    if (failure.action !== 'give_up') {
      nextJob = {
        attempts: failure.attempts,
        next_run_at: earliestIso([failure.nextRunAt, nextPlannedRun]),
        last_error: errorMessage,
      };
    } else if (nextPlannedRun) {
      nextJob = {
        attempts: 0,
        next_run_at: nextPlannedRun,
        last_error: gaveUpMarker([...abandoned, ...failedNow]),
      };
    }
  } else if (nextPlannedRun) {
    nextJob = {
      attempts: job?.attempts || 0,
      next_run_at: nextPlannedRun,
      last_error: abandoned.length ? gaveUpMarker(abandoned) : null,
    };
  }
  // A platform that is still waiting keeps the post on the schedule.
  if (status === 'failed' && nextPlannedRun && !errors.length) status = 'scheduled';

  const publishedAt = status === 'published' ? new Date().toISOString() : null;
  const postUpdate: Record<string, unknown> = {
    status,
    published_at: publishedAt,
    error_message: errorMessage,
    scheduled_at: post.scheduled_at || publishedAt,
  };

  // Queue first: if the next write fails, the post is still picked up again.
  if (nextJob) {
    const { error } = await service
      .from('publish_jobs')
      .upsert({ post_id: postId, ...nextJob }, { onConflict: 'post_id' });
    if (error) throw error;
  } else {
    await service.from('publish_jobs').delete().eq('post_id', postId);
  }
  const { error: updateError } = await service.from('posts').update(postUpdate).eq('id', postId);
  if (updateError) throw updateError;

  if (status !== 'scheduled') {
    await logWorkspaceEvent(service, {
      organizationId: post.workspace_id as string,
      clientId: post.client_id as string | null,
      entityType: 'post',
      entityId: postId,
      entityLabel: buildPostEntityLabel(post),
      action: status === 'failed' ? 'publish_failed' : 'published',
      detail: status === 'failed' ? errorMessage || '' : 'Post published to connected platforms',
      metadata: {
        status,
        published_at: publishedAt,
        errors: allErrors.length ? allErrors : undefined,
      },
    });
  }

  if (notifyFailure) await notifyPublishFailed(service, { ...post, error_message: errorMessage });
  if (status === 'published') await notifyPublishSuccess(service, post);

  return { postId, status, processing, nextRunAt: nextJob?.next_run_at || null, errors: allErrors };
}

async function fetchMetaPermalink(externalPostId: string, token: string): Promise<string | null> {
  try {
    const url = new URL(`${META_GRAPH}/${externalPostId}`);
    url.searchParams.set('fields', 'permalink,permalink_url');
    url.searchParams.set('access_token', token);
    const res = await fetch(url);
    const data = await res.json();
    if (data.error) return null;
    return (data.permalink || data.permalink_url || null) as string | null;
  } catch {
    return null;
  }
}
