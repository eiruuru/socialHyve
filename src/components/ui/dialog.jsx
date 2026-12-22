import { useEffect } from 'react';
import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { clearModalLocks } from '@/lib/clearModalLocks';
import { cn } from '@/lib/utils';

export function DialogRoot({ children, open, onOpenChange, ...props }) {
  useEffect(() => {
    if (open === false) clearModalLocks();
  }, [open]);

  useEffect(() => () => clearModalLocks(), []);

  const handleOpenChange = (nextOpen) => {
    if (!nextOpen) clearModalLocks();
    onOpenChange?.(nextOpen);
  };

  return (
    <RadixDialog.Root open={open} onOpenChange={handleOpenChange} {...props}>
      {children}
    </RadixDialog.Root>
  );
}

export function DialogTrigger({ className, ...props }) {
  return <RadixDialog.Trigger className={className} {...props} />;
}

export function DialogContent({ className, children, ...props }) {
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="fixed inset-0 z-50 bg-ink/50" />
      <RadixDialog.Content
        className={cn(
          'fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 max-h-[90dvh] overflow-y-auto rounded-[20px] border border-neutral-200 bg-white p-6 shadow-hyve-lg',
          className
        )}
        {...props}
      >
        {children}
        <RadixDialog.Close aria-label="Close" className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-ink">
          <X className="h-4 w-4" />
        </RadixDialog.Close>
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}

export function DialogHeader({ className, ...props }) {
  return <div className={cn('flex flex-col space-y-1.5 text-center sm:text-left', className)} {...props} />;
}

export function DialogTitle({ className, ...props }) {
  return <RadixDialog.Title className={cn('text-lg font-semibold', className)} {...props} />;
}

export function DialogDescription({ className, ...props }) {
  return <RadixDialog.Description className={cn('text-sm text-muted-foreground', className)} {...props} />;
}

export function DialogFooter({ className, ...props }) {
  return <div className={cn('flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2', className)} {...props} />;
}

/** Alias for DialogRoot — used by ConfirmDialog */
export const Dialog = DialogRoot;
