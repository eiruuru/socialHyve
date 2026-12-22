import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { DialogContent, DialogDescription, DialogHeader, DialogRoot, DialogTitle } from '@/components/ui/dialog';

/** Publishing cannot be taken back, so it always asks once. */
export function PublishNowButton({ where, onConfirm, children = 'Publish now', ...props }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button {...props} onClick={() => setOpen(true)}>{children}</Button>
      <DialogRoot open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish this right now?</DialogTitle>
            <DialogDescription>It goes out on {where} straight away.</DialogDescription>
          </DialogHeader>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Not yet</Button>
            <Button onClick={() => { setOpen(false); onConfirm(); }}>Publish now</Button>
          </div>
        </DialogContent>
      </DialogRoot>
    </>
  );
}

export function platformNames(post) {
  return [post.publish_facebook && 'Facebook', post.publish_instagram && 'Instagram'].filter(Boolean).join(' and ') || 'your pages';
}
