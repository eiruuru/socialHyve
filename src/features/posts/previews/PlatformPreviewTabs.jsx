import { useEffect, useState } from 'react';
import { Facebook, Instagram } from 'lucide-react';
import { useOptionalClient } from '@/lib/clientContext';
import { getPlatformPlacement } from '@/features/posts/platformOverrides';
import { FacebookFeedPreview } from './FacebookFeedPreview';
import { FacebookReelsPreview } from './FacebookReelsPreview';
import { FacebookStoriesPreview } from './FacebookStoriesPreview';
import { InstagramPreviewPanel } from './InstagramPreviewPanel';
import { PreviewFrame } from './PreviewFrame';
import { cn } from '@/lib/utils';

export function PlatformPreviewTabs({
  caption,
  media,
  publishFacebook = true,
  publishInstagram = true,
  scheduledAt,
  scheduleTimezone,
  clientId: clientIdProp,
  currentPostId,
  facebookCaption,
  instagramCaption,
  facebookAccountId = null,
  instagramAccountId = null,
  platformOverrides = {},
  platform = null,
  onPlatformChange,
}) {
  const clientCtx = useOptionalClient();
  const clientId = clientIdProp || clientCtx?.activeClient?.id;

  const facebookPlacement = getPlatformPlacement(platformOverrides, 'facebook');
  const instagramPlacement = getPlatformPlacement(platformOverrides, 'instagram');

  const showFacebook = publishFacebook;
  const showInstagram = publishInstagram;
  const showTabs = showFacebook && showInstagram;

  const [ownTab, setOwnTab] = useState(showFacebook ? 'facebook' : 'instagram');
  const tab = platform || ownTab;
  const setTab = (next) => {
    setOwnTab(next);
    onPlatformChange?.(next);
  };

  useEffect(() => {
    if (ownTab === 'facebook' && !showFacebook) setOwnTab('instagram');
    if (ownTab === 'instagram' && !showInstagram) setOwnTab('facebook');
  }, [showFacebook, showInstagram, ownTab]);

  if (!showFacebook && !showInstagram) {
    return (
      <p className="text-sm text-muted-foreground">
        Turn on Facebook or Instagram to see the preview.
      </p>
    );
  }

  const renderFacebookPreview = () => {
    const captionText = facebookCaption ?? caption;
    if (facebookPlacement === 'reels') {
      return (
        <PreviewFrame
          platform="facebook"
          scheduledAt={scheduledAt}
          scheduleTimezone={scheduleTimezone}
          layout="vertical"
        >
          <FacebookReelsPreview
            caption={captionText}
            media={media}
            facebookAccountId={facebookAccountId}
          />
        </PreviewFrame>
      );
    }
    if (facebookPlacement === 'stories') {
      return (
        <PreviewFrame
          platform="facebook"
          scheduledAt={scheduledAt}
          scheduleTimezone={scheduleTimezone}
          layout="vertical"
        >
          <FacebookStoriesPreview
            caption={captionText}
            media={media}
            facebookAccountId={facebookAccountId}
          />
        </PreviewFrame>
      );
    }
    return (
      <PreviewFrame platform="facebook" scheduledAt={scheduledAt} scheduleTimezone={scheduleTimezone}>
        <FacebookFeedPreview
          caption={captionText}
          media={media}
          embedded
          facebookAccountId={facebookAccountId}
        />
      </PreviewFrame>
    );
  };

  const renderPreview = (which) => {
    if (which === 'facebook') {
      return renderFacebookPreview();
    }
    return (
      <InstagramPreviewPanel
        caption={instagramCaption ?? caption}
        media={media}
        scheduledAt={scheduledAt}
        scheduleTimezone={scheduleTimezone}
        clientId={clientId}
        currentPostId={currentPostId}
        publishInstagram={publishInstagram}
        instagramAccountId={instagramAccountId}
        placement={instagramPlacement}
        locationName={platformOverrides?.instagram?.location_name || platformOverrides?.instagram?.location || ''}
      />
    );
  };

  if (!showTabs) return renderPreview(showFacebook ? 'facebook' : 'instagram');

  return (
    <div className="min-w-0">
      <div role="group" aria-label="Preview for" className="mb-3 inline-flex gap-1 rounded-full border border-neutral-200 bg-white p-1">
        {[['facebook', 'Facebook', Facebook], ['instagram', 'Instagram', Instagram]].map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors md:h-9',
              tab === id ? 'bg-ink text-white' : 'text-neutral-600 hover:text-ink',
            )}
          >
            <Icon className="h-4 w-4" aria-hidden /> {label}
          </button>
        ))}
      </div>
      {renderPreview(tab)}
    </div>
  );
}
