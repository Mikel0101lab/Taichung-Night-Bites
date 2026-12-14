import { useLayoutEffect, useRef } from 'react';

const pageHeading = () => document.querySelector<HTMLElement>('main [data-page-heading]');

/**
 * Focus return for dialogs and sheets opened from state (Update 3).
 *
 * A Radix dialog with no Dialog.Trigger sends focus to the page body when
 * it closes, which drops keyboard and screen-reader users at the top of the
 * page. This remembers what had focus when `open` turned true and returns
 * there. If that element is gone, or is about to go (its row was just
 * deleted), focus moves to the page heading instead, without scrolling.
 *
 * Pass the returned handler to Dialog.Content's onCloseAutoFocus.
 */
export function useReturnFocus(open: boolean) {
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const el = document.activeElement;
    opener.current = el instanceof HTMLElement && el !== document.body ? el : null;
  }, [open]);

  return (event: Event) => {
    event.preventDefault();
    const el = opener.current;
    opener.current = null;
    if (el && el.isConnected && !el.closest('.row-leaving')) {
      el.focus({ preventScroll: true });
      rescueIfRemoved(el);
      return;
    }
    // The opener is gone. If something already has focus (a sheet closing together with
    // this dialog put it back on its own opener), leave it there.
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    pageHeading()?.focus({ preventScroll: true });
  };
}

/** If `el` leaves the page within a few seconds while it still has focus (a list reloaded without it), focus the page heading. */
function rescueIfRemoved(el: HTMLElement) {
  const watcher = new MutationObserver(() => {
    if (el.isConnected) return;
    stop();
    const active = document.activeElement;
    if (!active || active === document.body) pageHeading()?.focus({ preventScroll: true });
  });
  const timer = window.setTimeout(() => stop(), 3000);
  const stop = () => {
    watcher.disconnect();
    window.clearTimeout(timer);
  };
  watcher.observe(document.body, { childList: true, subtree: true });
}
