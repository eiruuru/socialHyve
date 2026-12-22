import { MoreHorizontal } from 'lucide-react';
import { Menu, menuItemClass } from '@/components/shell/Menu';
import { Button } from '@/components/ui/button';
import { PublishNowButton } from '@/features/posts/PublishNowButton';

/**
 * Bar that stays at the bottom while writing. One honey button for the likely next
 * step, one quiet one beside it, the rest in the menu.
 */
export function ComposerActions({
  busy, note, noteIsError, scheduled, approved, canPublish, hasTime, where, onSave, onReview, onSchedule, onPublish,
}) {
  const review = !approved && !scheduled;
  const publishButton = (variant) => (
    <PublishNowButton key="publish" variant={variant} disabled={busy} where={where} onConfirm={onPublish} />
  );

  let buttons;
  if (scheduled) {
    buttons = [
      publishButton('outline'),
      <Button key="save" disabled={busy} onClick={onSchedule}>Save changes</Button>,
    ];
  } else if (canPublish) {
    buttons = [
      review ? <Button key="review" variant="outline" disabled={busy} onClick={onReview}>Send for review</Button> : null,
      hasTime ? <Button key="schedule" disabled={busy} onClick={onSchedule}>Schedule</Button> : publishButton('default'),
    ];
  } else {
    buttons = [<Button key="review" disabled={busy} onClick={onReview}>Send for review</Button>];
  }

  return (
    <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] z-30 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-[20px] border border-neutral-200 bg-white p-3 shadow-hyve-lg md:bottom-4 md:px-5">
      <p className={noteIsError ? 'min-w-0 flex-1 basis-56 text-sm text-rust' : 'min-w-0 flex-1 basis-56 text-sm text-neutral-600'}>{note}</p>
      <div className="flex flex-1 items-center justify-end gap-2 md:flex-none">
        <Menu
          side="top"
          align="right"
          label="More ways to save"
          trigger={(props) => (
            <Button {...props} size="icon" variant="ghost" disabled={busy} aria-label="More ways to save"><MoreHorizontal className="h-5 w-5" /></Button>
          )}
        >
          {(close) => (
            <>
              <button type="button" className={menuItemClass} onClick={() => { close(); onSave(); }}>{scheduled || approved ? 'Save and close' : 'Save as draft and close'}</button>
              {canPublish && !scheduled && hasTime ? (
                <PublishNowButton variant="ghost" className="w-full justify-start rounded-[12px] px-3 font-medium" where={where} onConfirm={() => { close(); onPublish(); }} />
              ) : null}
            </>
          )}
        </Menu>
        {buttons}
      </div>
    </div>
  );
}
