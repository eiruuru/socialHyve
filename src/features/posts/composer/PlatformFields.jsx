import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FB_CAPTION_LIMIT, getPlatformPlacement, IG_CAPTION_LIMIT } from '@/features/posts/platformOverrides';
import { AccountSelect } from './AccountSelect';
import { CaptionBox } from './CaptionBox';
import { Field } from './Field';
import { AiGeneratedCheckbox } from './fineTune/AiGeneratedCheckbox';
import { CollaboratorTagField } from './fineTune/CollaboratorTagField';
import { LocationSearchField } from './fineTune/LocationSearchField';
import { PlacementPicker } from './PlacementPicker';

/** What is different for one platform. Everything left alone follows the main post. */
export function PlatformFields({
  platform, form, setOverride, set, accounts, accountId, onAccountChange, clientId, context, postId,
}) {
  const name = platform === 'facebook' ? 'Facebook' : 'Instagram';
  const data = form.platformOverrides[platform] || {};
  const placement = getPlatformPlacement(form.platformOverrides, platform);
  const isStory = placement === 'stories';
  const [captionOpen, setCaptionOpen] = useState(!!data.caption);
  const [timeOpen, setTimeOpen] = useState(!!data.scheduled_at);

  return (
    <div className="space-y-6">
      <Field label={`Post it on ${name} as`}>
        <PlacementPicker value={placement} onChange={(value) => setOverride(platform, { placement: value })} />
      </Field>

      <AccountSelect accounts={accounts} value={accountId} onChange={onAccountChange} platform={platform} />

      {isStory ? <p className="rounded-[14px] bg-neutral-100 px-4 py-3 text-sm">Stories show only the photo or video, so the caption is left out.</p> : (
        <Field label="Caption" htmlFor={`caption-${platform}`}>
          {captionOpen ? (
            <>
              <CaptionBox
                id={`caption-${platform}`}
                value={data.caption || ''}
                onChange={(caption) => setOverride(platform, { caption })}
                limit={platform === 'instagram' ? IG_CAPTION_LIMIT : FB_CAPTION_LIMIT}
                platform={platform}
                clientId={clientId}
                context={context}
                postId={postId}
              />
              <Button size="sm" variant="ghost" className="mt-1" onClick={() => { setCaptionOpen(false); setOverride(platform, { caption: '' }); }}>Use the main caption instead</Button>
            </>
          ) : (
            <div className="rounded-[16px] bg-neutral-100 p-4">
              <p className="line-clamp-3 whitespace-pre-wrap text-sm text-neutral-600">{form.caption || 'The main caption is empty so far.'}</p>
              <Button size="sm" variant="outline" className="mt-3" onClick={() => { setCaptionOpen(true); setOverride(platform, { caption: form.caption }); }}>Write a different one for {name}</Button>
            </div>
          )}
        </Field>
      )}

      <Field label="Time" htmlFor={`time-${platform}`}>
        {timeOpen ? (
          <div className="flex flex-wrap items-center gap-2">
            <Input id={`time-${platform}`} type="datetime-local" className="w-auto" value={data.scheduled_at || ''} onChange={(event) => setOverride(platform, { scheduled_at: event.target.value })} />
            <Button size="sm" variant="ghost" onClick={() => { setTimeOpen(false); setOverride(platform, { scheduled_at: '' }); }}>Same as the main time</Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-neutral-600">Same as the main time</p>
            <Button size="sm" variant="outline" disabled={!form.scheduledAt} onClick={() => { setTimeOpen(true); setOverride(platform, { scheduled_at: form.scheduledAt }); }}>Pick a different time</Button>
          </div>
        )}
      </Field>

      {platform === 'instagram' && !isStory ? (
        <>
          <Field label="First comment" htmlFor="first-comment" hint="Posted right after the post goes out. Handy for hashtags.">
            <Textarea id="first-comment" rows={2} className="min-h-[72px]" value={form.firstComment} onChange={(event) => set({ firstComment: event.target.value })} />
          </Field>
          <LocationSearchField
            locationId={data.location_id ?? ''}
            locationName={data.location_name ?? data.location ?? ''}
            instagramAccountId={accountId}
            onChange={(location) => setOverride('instagram', location)}
          />
          <CollaboratorTagField value={data.collaborators ?? []} onChange={(collaborators) => setOverride('instagram', { collaborators: collaborators.slice(0, 3) })} />
          <AiGeneratedCheckbox checked={!!data.ai_generated} onChange={(value) => setOverride('instagram', { ai_generated: value })} />
        </>
      ) : null}
    </div>
  );
}
