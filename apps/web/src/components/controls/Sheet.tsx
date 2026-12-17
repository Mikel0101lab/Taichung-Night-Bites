import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useReturnFocus } from '../../lib/returnFocus';

/**
 * A panel that slides in over the page (Update 3): from the right on
 * tablets and computers, up from the bottom on phones. Used for editing in
 * place (Admin forms, your review from the Account page) so the page
 * underneath never jumps. Focus moves into the panel, stays there, and
 * returns to the button that opened it (lib/returnFocus.ts).
 *
 * While a sheet is open, screen readers cannot reach the toast area, so
 * show errors inside the sheet and the success toast after it closes.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const onCloseAutoFocus = useReturnFocus(open);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay fixed inset-0 z-50 bg-night/60" />
        <Dialog.Content
          onCloseAutoFocus={onCloseAutoFocus}
          className={`sheet-auto safe-bottom fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-[24px] border border-line bg-surface shadow-2xl md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:rounded-none md:rounded-l-[24px] ${
            wide ? 'md:w-[min(94vw,640px)]' : 'md:w-[min(92vw,480px)]'
          }`}
          // Radix links the description itself; with none, say so to keep its console quiet.
          {...(description ? {} : { 'aria-describedby': undefined })}
        >
          <div className="flex items-start justify-between gap-3 border-b border-line px-5 pt-5 pb-4">
            <div className="min-w-0">
              <Dialog.Title className="text-xl">{title}</Dialog.Title>
              {description && <Dialog.Description className="mt-1 text-sm text-muted">{description}</Dialog.Description>}
            </div>
            <Dialog.Close className="icon-btn -mt-1 -mr-2 shrink-0" aria-label="Close">
              <X size={22} aria-hidden="true" />
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
          {footer && <div className="border-t border-line px-5 py-4">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
