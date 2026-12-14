import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { DUR } from '../../lib/motion';

/**
 * A box that eases to its new height whenever its content changes size
 * (Update 3): opening a section, swapping a review for its edit form, a list
 * growing. It measures the content with a ResizeObserver; the height is
 * only fixed while it animates and then goes back to auto, so nothing is
 * ever cut off. Reduced motion: the height changes at once.
 *
 * Swap content one piece after the other (never two copies at once), or
 * form fields and labels would be duplicated while it animates.
 */
export function AnimatedHeight({ children, className = '' }: { children: ReactNode; className?: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = outer.current;
    const content = inner.current;
    if (!box || !content || typeof ResizeObserver === 'undefined') return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let last = content.offsetHeight;
    let safety: number | undefined;

    const finish = () => {
      window.clearTimeout(safety);
      box.style.height = '';
      delete box.dataset.animating;
    };
    const onEnd = (e: TransitionEvent) => {
      if (e.target === box && e.propertyName === 'height') finish();
    };

    const observer = new ResizeObserver(() => {
      const next = content.offsetHeight;
      if (Math.abs(next - last) < 1) return;
      // Mid-animation: start from where the box is now; otherwise from the old content height.
      const from = box.style.height ? box.getBoundingClientRect().height : last;
      last = next;
      if (reduce.matches || Math.abs(next - from) < 1) {
        finish();
        return;
      }
      box.style.height = `${from}px`;
      box.dataset.animating = '';
      void box.offsetHeight; // apply the start height before the transition begins
      box.style.height = `${next}px`;
      window.clearTimeout(safety);
      // If transitionend never comes (a hidden tab draws no frames), still end on auto.
      safety = window.setTimeout(finish, DUR.reveal * 1000 + 150);
    });

    box.addEventListener('transitionend', onEnd);
    observer.observe(content);
    return () => {
      observer.disconnect();
      box.removeEventListener('transitionend', onEnd);
      window.clearTimeout(safety);
    };
  }, []);

  return (
    <div ref={outer} className={`animated-height ${className}`}>
      <div ref={inner} className="flow-root">
        {children}
      </div>
    </div>
  );
}
