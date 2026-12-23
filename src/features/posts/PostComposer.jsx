import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { EmptyHiveState } from '@/components/EmptyHiveState';
import { TimezoneSelect } from '@/components/schedule/TimezoneSelect';
import { AppPage, BandTabs, PageBand } from '@/components/shell/AppPage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AccountSelect } from '@/features/posts/composer/AccountSelect';
import { CaptionBox } from '@/features/posts/composer/CaptionBox';
import { ComposerActions } from '@/features/posts/composer/ComposerActions';
import { Field } from '@/features/posts/composer/Field';
import { clearLocalDraft, readLocalDraft } from '@/features/posts/composer/localDraft';
import { MediaTiles } from '@/features/posts/composer/MediaTiles';
import { PlacementPicker } from '@/features/posts/composer/PlacementPicker';
import { PlatformFields } from '@/features/posts/composer/PlatformFields';
import { getPublishPlatformLabel, PublishProgressPanel } from '@/features/posts/composer/PublishProgressPanel';
import { useComposerSave } from '@/features/posts/composer/useComposerSave';
import {
  FB_CAPTION_LIMIT, getEffectiveCaption, getPlatformPlacement, IG_CAPTION_LIMIT, validateFineTune,
} from '@/features/posts/platformOverrides';
import { PostNavigation } from '@/features/posts/PostNavigation';
import { buildPostDetailPath, buildScheduleReturnPath } from '@/features/posts/postNavUtils';
import { getPostStage, postTitle } from '@/features/posts/postStage';
import { validatePost, validatePublishPlatforms } from '@/features/posts/postValidation';
import { PlatformPreviewTabs } from '@/features/posts/previews/PlatformPreviewTabs';
import { platformNames } from '@/features/posts/PublishNowButton';
import { StageChip } from '@/features/posts/StageChip';
import { usePostNavigation } from '@/features/posts/usePostNavigation';
import { useClient } from '@/lib/clientContext';
import { useMembership } from '@/lib/membershipContext';
import { getOrganization, listWorkflowApproverUserIds } from '@/lib/organization';
import { getPost, listSocialAccounts, logPostActivity, publishPostNow, schedulePost, updatePost } from '@/lib/posts';
import { notifyWorkflowEvent } from '@/lib/profile';
import { platformsWithPastTime } from '@/lib/publishQueue';
import { resolvePublishStatus } from '@/lib/publishStatus';
import {
  formatScheduledLabel, getBrowserTimezone, isScheduleInPast, minScheduleLocalInput, resolveScheduleTimezone, utcToZonedLocalInput, zonedLocalToUtc,
} from '@/lib/scheduleTime';
import { findLinkedInstagram, pickPrimaryAccount } from '@/lib/socialAccounts';
import { showToast } from '@/lib/toast';
import { cn } from '@/lib/utils';

const LABEL_PRESETS = ['Campaign', 'Product launch', 'Evergreen', 'Promo', 'Event'];
const TEN_MINUTES = 10 * 60 * 1000;

const SAVE_TEXT = {
  clean: '',
  dirty: 'Changes not saved yet',
  saving: 'Saving…',
  saved: 'Saved',
  local: 'Kept on this device until you save it',
  error: 'Could not save. It tries again with your next change.',
};

const emptyForm = (timezone) => ({
  internalName: '',
  label: '',
  caption: '',
  firstComment: '',
  platformOverrides: {},
  publishFacebook: true,
  publishInstagram: true,
  facebookAccountId: null,
  instagramAccountId: null,
  scheduledAt: '',
  timezone,
});

function PlatformToggle({ label, on, onClick }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors md:h-10',
        on ? 'border-ink bg-ink text-white' : 'border-neutral-300 bg-white text-neutral-600 hover:border-ink',
      )}
    >
      {on ? <Check className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
      {label}
    </button>
  );
}

function Problems({ items }) {
  if (!items.length) return null;
  return (
    <ul className="space-y-1 rounded-[16px] bg-rust-pale px-4 py-3 text-sm text-rust">
      {items.map((item) => <li key={item}>{item}</li>)}
    </ul>
  );
}

export function PostComposer({ editPostId = null, onDraftSaved }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const isEdit = !!editPostId;
  const postNav = usePostNavigation(editPostId, { mode: 'edit' });
  const membership = useMembership();
  const { activeClient, clients, followClient } = useClient();

  const { data: post, isError, isFetchedAfterMount } = useQuery({
    queryKey: ['post', editPostId],
    queryFn: () => getPost(editPostId),
    enabled: isEdit,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  const clientId = isEdit ? post?.client_id : activeClient?.id;
  const client = clients.find((item) => item.id === clientId) || activeClient;
  const { data: org } = useQuery({ queryKey: ['organization'], queryFn: getOrganization });
  const { data: accounts = [], isFetched: accountsFetched } = useQuery({
    queryKey: ['social-accounts', clientId],
    queryFn: () => listSocialAccounts({ clientId }),
    enabled: !!clientId,
  });
  const facebookAccounts = accounts.filter((account) => account.platform === 'facebook');
  const instagramAccounts = accounts.filter((account) => account.platform === 'instagram');

  const defaultTimezone = client?.default_timezone || org?.default_timezone || getBrowserTimezone();
  const [form, setForm] = useState(() => emptyForm(defaultTimezone));
  const [media, setMedia] = useState([]);
  const [postId, setPostId] = useState(editPostId);
  const [loaded, setLoaded] = useState(!isEdit);
  const [approval, setApproval] = useState('draft');
  const [tab, setTab] = useState('main');
  const [preview, setPreview] = useState('facebook');
  const [phoneView, setPhoneView] = useState('write');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [recovered, setRecovered] = useState(null);
  const pickedInstagram = useRef(false);

  const set = useCallback((patch) => setForm((current) => ({ ...current, ...patch })), []);
  const setOverride = useCallback((platform, patch) => setForm((current) => ({
    ...current,
    platformOverrides: { ...current.platformOverrides, [platform]: { ...current.platformOverrides[platform], ...patch } },
  })), []);

  const scheduledAtUtc = form.scheduledAt ? zonedLocalToUtc(form.scheduledAt, form.timezone) : null;
  const accountFor = (on, chosen, list) => {
    if (!on) return null;
    if (chosen && list.some((account) => account.id === chosen)) return chosen;
    return (list.find((account) => account.is_primary) || list[0])?.id || null;
  };
  const facebookAccountId = accountFor(form.publishFacebook, form.facebookAccountId, facebookAccounts);
  const instagramAccountId = accountFor(form.publishInstagram, form.instagramAccountId, instagramAccounts);

  const buildPayload = ({ status, approvalStatus } = {}) => ({
    caption: form.caption,
    internal_name: form.internalName || null,
    label: form.label || null,
    first_comment: form.firstComment || null,
    platform_overrides: form.platformOverrides,
    status: resolvePublishStatus({ status: status ?? post?.status ?? 'draft', scheduled_at: scheduledAtUtc }),
    approval_status: approvalStatus ?? approval,
    publish_facebook: form.publishFacebook,
    publish_instagram: form.publishInstagram,
    facebook_account_id: facebookAccountId,
    instagram_account_id: instagramAccountId,
    schedule_timezone: form.timezone,
    scheduled_at: scheduledAtUtc,
  });

  const scheduled = isEdit && post?.status === 'scheduled';
  const hasContent = !!(form.caption.trim() || form.internalName.trim() || media.length);
  const keepPostId = useCallback((id) => { setPostId(id); onDraftSaved?.(); }, [onDraftSaved]);
  const { state: saveState, save, setSavedMedia } = useComposerSave({
    clientId,
    form,
    media,
    setMedia,
    postId,
    setPostId: keepPostId,
    buildPayload,
    ready: loaded && accountsFetched,
    autosave: !busy && ['draft', 'changes_requested'].includes(approval) && (!post || post.status === 'draft'),
    hasContent,
  });

  useEffect(() => { if (isEdit) followClient(post?.client_id); }, [isEdit, post?.client_id, followClient]);

  // Fill the composer once, from a fresh copy of the post.
  useEffect(() => {
    if (!isEdit || loaded || !isFetchedAfterMount || !post) return;
    const timezone = resolveScheduleTimezone({
      postTimezone: post.schedule_timezone,
      clientTimezone: client?.default_timezone,
      workspaceTimezone: org?.default_timezone,
    });
    const rows = [...(post.post_media || [])]
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map(({ id, source, canva_design_id, storage_path, public_url, mime_type, sort_order }) => (
        { id, source, canva_design_id, storage_path, public_url, mime_type, sort_order }
      ));
    setForm({
      internalName: post.internal_name || '',
      label: post.label || '',
      caption: post.caption || '',
      firstComment: post.first_comment || '',
      platformOverrides: post.platform_overrides || {},
      publishFacebook: post.publish_facebook ?? false,
      publishInstagram: post.publish_instagram ?? false,
      facebookAccountId: post.facebook_account_id || null,
      instagramAccountId: post.instagram_account_id || null,
      scheduledAt: post.scheduled_at ? utcToZonedLocalInput(post.scheduled_at, timezone) : '',
      timezone,
    });
    setMedia(rows);
    setSavedMedia(rows);
    setApproval(post.approval_status || 'draft');
    pickedInstagram.current = !!post.instagram_account_id;
    if (!post.publish_facebook) setPreview('instagram');
    setLoaded(true);
  }, [isEdit, loaded, isFetchedAfterMount, post, client?.default_timezone, org?.default_timezone, setSavedMedia]);

  // A new post follows the client: their timezone, the day clicked in the calendar, and what was left unsaved.
  const presetDate = params.get('date');
  useEffect(() => {
    if (isEdit || !clientId) return;
    setForm((current) => {
      const next = { ...current, timezone: defaultTimezone, facebookAccountId: null, instagramAccountId: null };
      const day = presetDate ? new Date(presetDate) : null;
      if (!current.scheduledAt && day && !Number.isNaN(day.getTime())) {
        day.setHours(12, 0, 0, 0);
        next.scheduledAt = utcToZonedLocalInput(day.toISOString(), defaultTimezone);
      }
      return next;
    });
    setRecovered(readLocalDraft(clientId));
  }, [isEdit, clientId, defaultTimezone, presetDate]);

  const chooseFacebook = (id) => {
    const patch = { facebookAccountId: id };
    if (!pickedInstagram.current) {
      const linked = findLinkedInstagram(instagramAccounts, facebookAccounts.find((account) => account.id === id));
      if (linked) patch.instagramAccountId = linked.id;
    }
    set(patch);
  };
  const chooseInstagram = (id) => { pickedInstagram.current = true; set({ instagramAccountId: id }); };

  const { publishFacebook, publishInstagram, platformOverrides: overrides, caption } = form;
  const check = (forPublishing) => {
    const fineTune = validateFineTune({
      caption, media, platformOverrides: overrides, publishFacebook, publishInstagram, scheduledAt: scheduledAtUtc, firstComment: form.firstComment, requireInstagramMedia: forPublishing,
    });
    return {
      errors: [...new Set([
        ...(forPublishing ? validatePublishPlatforms({ publishInstagram, publishFacebook }) : []),
        ...fineTune.errors,
        ...validatePost({ caption, media, publishInstagram, publishFacebook, requireInstagramMedia: false })
          .filter((message) => !/caption exceeds/.test(message)),
      ])],
      warnings: fineTune.warnings,
    };
  };
  const draftCheck = check(false);

  const requireApproval = org?.require_approval_before_publish !== false;
  const approved = approval === 'approved';
  const canPublish = approved || membership.canManageTeam || !requireApproval;

  const fail = (title, description) => { showToast({ title, description, variant: 'error' }); return false; };
  const checkTime = () => {
    if (!scheduledAtUtc) return fail('Pick a time first');
    if (isScheduleInPast(scheduledAtUtc, { bufferMs: TEN_MINUTES })) return fail('That is too soon', 'Pick a time at least 10 minutes from now.');
    const [late] = platformsWithPastTime(buildPayload());
    if (late) return fail(`The ${late === 'facebook' ? 'Facebook' : 'Instagram'} time has passed`, `Change it under the ${late === 'facebook' ? 'Facebook' : 'Instagram'} tab.`);
    return true;
  };

  const act = async (action, { publishing = false } = {}) => {
    const { errors } = publishing ? check(true) : draftCheck;
    if (errors.length) { fail('Something needs fixing first', errors[0]); return; }
    setBusy(true);
    try {
      await action();
    } catch (err) {
      fail('That did not work', err.message);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };
  const refresh = (id) => Promise.all([
    queryClient.invalidateQueries({ queryKey: ['posts'] }),
    queryClient.invalidateQueries({ queryKey: ['post', id] }),
  ]);

  const saveAndClose = () => act(async () => {
    if (scheduled && !checkTime()) return;
    const id = await save();
    if (scheduled) await schedulePost(id, scheduledAtUtc);
    if (isEdit) await logPostActivity(id, 'updated', 'Post content updated');
    await refresh(id);
    showToast({ title: 'Saved', variant: 'success' });
    navigate(buildPostDetailPath(id, postNav.navSearch));
  });

  const schedule = () => act(async () => {
    if (!checkTime()) return;
    const id = await save();
    await updatePost(id, buildPayload({ status: 'scheduled' }));
    await schedulePost(id, scheduledAtUtc);
    if (scheduled) await logPostActivity(id, 'updated', 'Post content updated');
    await refresh(id);
    showToast({
      title: scheduled ? 'Changes saved' : 'Post scheduled',
      description: formatScheduledLabel(scheduledAtUtc, form.timezone, org?.default_locale || null),
      variant: 'success',
    });
    navigate(buildScheduleReturnPath({
      scheduledAtUtc, nav: params.get('nav') || undefined, tab: params.get('tab') || undefined, month: params.get('month') || undefined,
    }));
  }, { publishing: true });

  const sendForReview = () => act(async () => {
    const id = await save({ status: 'draft', approvalStatus: 'pending' });
    setApproval('pending');
    await logPostActivity(id, 'approval', approval === 'changes_requested' ? 'Updated and sent back for review' : 'Submitted for review');
    await refresh(id);
    showToast({ title: 'Sent for review', variant: 'success' });
    listWorkflowApproverUserIds()
      .then((recipientUserIds) => notifyWorkflowEvent({ event: 'submitted_for_review', postId: id, recipientUserIds }))
      .catch(() => {});
    navigate(buildPostDetailPath(id, postNav.navSearch));
  });

  const publishNow = () => act(async () => {
    setProgress({ label: 'Saving the post…', value: 20 });
    const id = await save();
    setProgress({ label: getPublishPlatformLabel(publishFacebook, publishInstagram), value: 70, indeterminate: true });
    try {
      const result = await publishPostNow(id);
      showToast({ title: result.title, description: result.description, variant: 'success' });
    } catch (err) {
      showToast({ title: 'The post did not go out', description: err.message, variant: 'error' });
    }
    await refresh(id);
    navigate(buildPostDetailPath(id, postNav.navSearch));
  }, { publishing: true });

  const useRecovered = () => {
    setForm({ ...emptyForm(defaultTimezone), ...recovered.form });
    setMedia(recovered.media || []);
    setRecovered(null);
  };

  const tabs = useMemo(() => [
    { id: 'main', label: publishFacebook && publishInstagram ? 'Both' : 'Post' },
    publishFacebook && { id: 'facebook', label: 'Facebook' },
    publishInstagram && { id: 'instagram', label: 'Instagram' },
  ].filter(Boolean), [publishFacebook, publishInstagram]);
  const activeTab = tabs.some((item) => item.id === tab) ? tab : 'main';
  const chooseTab = (id) => { setTab(id); if (id !== 'main') setPreview(id); };
  const shownPreview = preview === 'facebook' && !publishFacebook ? 'instagram' : preview === 'instagram' && !publishInstagram ? 'facebook' : preview;

  if (isEdit && isFetchedAfterMount && (isError || !post)) {
    return <EmptyHiveState title="This post is gone" description="It may have been deleted, or you no longer have access to it." />;
  }
  if (!loaded) return <div className="h-56 rounded-[24px] bg-neutral-200" aria-label="Loading the post" />;
  if (isEdit && ['published', 'publishing'].includes(post?.status)) {
    return (
      <EmptyHiveState
        title={post.status === 'published' ? 'This post is already live' : 'This post is going out right now'}
        description="It cannot be edited here any more. You can copy it to a new draft from its page."
        action={<Button asChild><Link to={buildPostDetailPath(editPostId)}>Open the post</Link></Button>}
      />
    );
  }

  const placements = [publishFacebook && getPlatformPlacement(overrides, 'facebook'), publishInstagram && getPlatformPlacement(overrides, 'instagram')].filter(Boolean);
  const sharedPlacement = new Set(placements).size === 1 ? placements[0] : null;
  const context = { internalName: form.internalName, label: form.label };
  const problem = draftCheck.errors[0];
  const note = problem
    || (!canPublish && (approval === 'pending' ? 'Waiting for approval. You can still edit it.' : 'It needs a yes before it can go out.'))
    || (scheduledAtUtc ? `${scheduled ? 'Goes' : 'Set to go'} out ${formatScheduledLabel(scheduledAtUtc, form.timezone)}` : 'Pick a time to schedule it, or publish it now.');

  return (
    <AppPage>
      <PageBand
        back={(
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <Link to={isEdit ? buildPostDetailPath(editPostId, postNav.navSearch) : '/app/calendar'} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-white/75 hover:text-white">
              <ArrowLeft className="h-4 w-4" aria-hidden /> {isEdit ? 'Back to the post' : 'Calendar'}
            </Link>
            {isEdit ? <StageChip stage={getPostStage({ ...post, approval_status: approval })} className={scheduled ? 'bg-white text-ink' : undefined} /> : null}
          </div>
        )}
        title={isEdit ? postTitle({ internal_name: form.internalName, caption }) : 'New post'}
        subtitle={(
          <span aria-live="polite">
            {[client?.name, SAVE_TEXT[saveState]].filter(Boolean).join('. ')}
          </span>
        )}
        bodyClassName="lg:hidden"
        actions={isEdit ? <PostNavigation {...postNav} /> : null}
      >
        <BandTabs
          label="Write or preview"
          tabs={[{ id: 'write', label: 'Write' }, { id: 'preview', label: 'Preview' }]}
          value={phoneView}
          onChange={setPhoneView}
        />
      </PageBand>

      {recovered && !hasContent ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-honey-light p-4 md:px-5">
          <p className="text-[15px]">
            <span className="font-semibold">You left a post unfinished</span> at {format(new Date(recovered.at), 'h:mm a')}.
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => { clearLocalDraft(clientId); setRecovered(null); }}>Start fresh</Button>
            <Button size="sm" variant="dark" onClick={useRecovered}>Continue it</Button>
          </div>
        </div>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] xl:gap-6">
        <div className={cn('min-w-0 space-y-6 rounded-[20px] border border-neutral-200 bg-white p-4 md:p-6', phoneView === 'preview' && 'hidden lg:block')}>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold">Post to</span>
            <div role="group" aria-label="Post to" className="flex gap-2">
              <PlatformToggle label="Facebook" on={publishFacebook} onClick={() => set({ publishFacebook: !publishFacebook })} />
              <PlatformToggle label="Instagram" on={publishInstagram} onClick={() => set({ publishInstagram: !publishInstagram })} />
            </div>
          </div>

          {tabs.length > 1 ? (
            <div role="tablist" aria-label="Edit for" className="flex gap-5 border-b border-neutral-200">
              {tabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === item.id}
                  onClick={() => chooseTab(item.id)}
                  className={cn(
                    '-mb-px h-11 border-b-2 text-[15px] font-semibold transition-colors',
                    activeTab === item.id ? 'border-ink text-ink' : 'border-transparent text-neutral-500 hover:text-ink',
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}

          {activeTab === 'main' ? (
            <>
              <Field label="Photos and videos">
                <MediaTiles media={media} setMedia={setMedia} showCanva={membership.canUseCanva} postId={postId} />
              </Field>
              <Field label="Caption" htmlFor="caption">
                <CaptionBox
                  id="caption"
                  value={caption}
                  onChange={(value) => set({ caption: value })}
                  limit={publishInstagram ? IG_CAPTION_LIMIT : FB_CAPTION_LIMIT}
                  platform={publishInstagram ? 'instagram' : 'facebook'}
                  clientId={clientId}
                  context={context}
                  postId={postId}
                />
              </Field>
              {placements.length ? (
                <Field label="Post it as">
                  <PlacementPicker
                    value={sharedPlacement}
                    onChange={(placement) => {
                      if (publishFacebook) setOverride('facebook', { placement });
                      if (publishInstagram) setOverride('instagram', { placement });
                    }}
                  />
                </Field>
              ) : null}
              <Field label="When" htmlFor="post-time">
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input id="post-time" type="datetime-local" value={form.scheduledAt} min={minScheduleLocalInput(form.timezone)} onChange={(event) => set({ scheduledAt: event.target.value })} />
                  <TimezoneSelect value={form.timezone} onChange={(timezone) => set({ timezone })} workspaceDefault={org?.default_timezone} />
                </div>
              </Field>
              {(publishFacebook && facebookAccounts.length > 1) || (publishInstagram && instagramAccounts.length > 1) ? (
                <div className="space-y-3">
                  {publishFacebook ? <AccountSelect accounts={facebookAccounts} value={facebookAccountId} onChange={chooseFacebook} platform="facebook" /> : null}
                  {publishInstagram ? <AccountSelect accounts={instagramAccounts} value={instagramAccountId} onChange={chooseInstagram} platform="instagram" /> : null}
                </div>
              ) : null}
              <div className="grid gap-4 border-t border-neutral-200 pt-6 sm:grid-cols-2">
                <Field label="Name" htmlFor="post-name" hint="Only your team and client see this.">
                  <Input id="post-name" value={form.internalName} onChange={(event) => set({ internalName: event.target.value })} />
                </Field>
                <Field label="Label" htmlFor="post-label">
                  <Input id="post-label" list="label-presets" value={form.label} onChange={(event) => set({ label: event.target.value })} />
                  <datalist id="label-presets">{LABEL_PRESETS.map((preset) => <option key={preset} value={preset} />)}</datalist>
                </Field>
              </div>
            </>
          ) : (
            <PlatformFields
              key={activeTab}
              platform={activeTab}
              form={form}
              set={set}
              setOverride={setOverride}
              accounts={activeTab === 'facebook' ? facebookAccounts : instagramAccounts}
              accountId={activeTab === 'facebook' ? facebookAccountId : instagramAccountId}
              onAccountChange={activeTab === 'facebook' ? chooseFacebook : chooseInstagram}
              clientId={clientId}
              context={context}
              postId={postId}
            />
          )}

          <Problems items={[...draftCheck.errors, ...draftCheck.warnings]} />
        </div>

        <div className={cn('min-w-0 lg:sticky lg:top-24', phoneView === 'write' && 'hidden lg:block')}>
          <PlatformPreviewTabs
            caption={caption}
            media={media}
            scheduledAt={scheduledAtUtc}
            scheduleTimezone={form.timezone}
            publishFacebook={publishFacebook}
            publishInstagram={publishInstagram}
            facebookAccountId={facebookAccountId || pickPrimaryAccount(accounts, 'facebook')?.id}
            instagramAccountId={instagramAccountId || pickPrimaryAccount(accounts, 'instagram')?.id}
            clientId={clientId}
            currentPostId={postId}
            facebookCaption={getEffectiveCaption(caption, overrides, 'facebook')}
            instagramCaption={getEffectiveCaption(caption, overrides, 'instagram')}
            platformOverrides={overrides}
            platform={shownPreview}
            onPlatformChange={setPreview}
          />
        </div>
      </div>

      {progress ? <PublishProgressPanel {...progress} /> : null}

      <ComposerActions
        busy={busy}
        note={note}
        noteIsError={!!problem}
        scheduled={scheduled}
        approved={approved}
        canPublish={canPublish}
        hasTime={!!form.scheduledAt}
        where={platformNames({ publish_facebook: publishFacebook, publish_instagram: publishInstagram })}
        onSave={saveAndClose}
        onReview={sendForReview}
        onSchedule={schedule}
        onPublish={publishNow}
      />
    </AppPage>
  );
}
