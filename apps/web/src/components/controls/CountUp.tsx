import { useLayoutEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../lib/motion';

/**
 * A number that counts to its new value (Update 3): dashboard tiles and
 * money totals such as the snack plan's "Left to spend". The real value is
 * in the page at once for screen readers and tests (a visually hidden
 * copy); the counting copy is decoration and always ends on the real value,
 * also in a background tab where animation frames pause. The first count
 * starts at `from` (0: it counts up when the page opens). Reduced motion:
 * no counting.
 */
export function CountUp({
  value,
  format = (n: number) => String(n),
  from = 0,
  duration = 650,
  className,
}: {
  value: number;
  format?: (n: number) => string;
  from?: number;
  duration?: number;
  className?: string;
}) {
  const [shown, setShown] = useState(value);
  // The number on screen when the next count starts.
  const last = useRef(from);
  // Before paint, so the final number never flashes before the count.
  useLayoutEffect(() => {
    const start = last.current;
    if (start === value || prefersReducedMotion()) {
      last.current = value;
      setShown(value);
      return;
    }
    let frame = 0;
    const began = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - began) / duration);
      const n = Math.round(start + (value - start) * (1 - (1 - t) ** 3));
      last.current = n;
      setShown(n);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    setShown(start);
    frame = requestAnimationFrame(tick);
    const done = window.setTimeout(() => {
      cancelAnimationFrame(frame);
      last.current = value;
      setShown(value);
    }, duration + 120);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(done);
    };
  }, [value, duration]);
  return (
    <span className={className}>
      <span className="sr-only">{format(value)}</span>
      <span aria-hidden="true">{format(shown)}</span>
    </span>
  );
}
