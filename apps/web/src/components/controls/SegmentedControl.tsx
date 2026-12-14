import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { MOTION, prefersReducedMotion } from '../../lib/motion';

export interface SegmentOption {
  value: string;
  label: ReactNode;
  /** A small number after the label, e.g. how many listings that market has. */
  count?: number | null;
  /** What a screen reader hears, when the visible label is short or an icon. */
  ariaLabel?: string;
}

/**
 * A row of choices with a pill that slides to the one picked (Update 3).
 * Native radio buttons underneath: arrow keys move the choice, Tab leaves
 * the group, and screen readers hear a radio group with its label.
 * Reduced motion: the pill moves without sliding (MotionConfig).
 * When the choices are wider than the space (phones), the row scrolls
 * sideways, its edges fade to show there is more, and the chosen one is
 * kept in view.
 */
export function SegmentedControl({
  label,
  options,
  value,
  onChange,
  name,
  hideLabel = true,
  className = '',
  disabled = false,
}: {
  label: string;
  options: SegmentOption[];
  value: string;
  onChange: (value: string) => void;
  name?: string;
  hideLabel?: boolean;
  className?: string;
  disabled?: boolean;
}) {
  const uid = useId();
  const group = name ?? `seg-${uid}`;
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const more = el.scrollWidth - el.clientWidth > 2;
    const start = more && el.scrollLeft > 2;
    const end = more && el.scrollLeft < el.scrollWidth - el.clientWidth - 2;
    setEdges((e) => (e.start === start && e.end === end ? e : { start, end }));
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);

  // Keep the chosen option in view when the row scrolls.
  useEffect(() => {
    const el = track.current;
    const option = el?.querySelector('input:checked')?.closest<HTMLElement>('.seg-option');
    if (!el || !option || el.scrollWidth <= el.clientWidth) return;
    const box = el.getBoundingClientRect();
    const r = option.getBoundingClientRect();
    const left = r.left < box.left ? r.left - box.left - 24 : r.right > box.right ? r.right - box.right + 24 : 0;
    if (left) el.scrollBy({ left, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [value]);

  return (
    <fieldset className={`seg ${className}`} disabled={disabled}>
      <legend className={hideLabel ? 'sr-only' : 'mb-2 text-sm font-semibold'}>{label}</legend>
      <div ref={track} className="seg-track" data-more-start={edges.start || undefined} data-more-end={edges.end || undefined} onScroll={measure}>
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <label key={o.value || 'all'} className="seg-option">
              <input
                type="radio"
                className="seg-input"
                name={group}
                value={o.value}
                checked={checked}
                onChange={() => onChange(o.value)}
                aria-label={o.ariaLabel}
              />
              {checked && <motion.span layoutId={`${uid}-pill`} className="seg-pill" transition={MOTION.pill} aria-hidden="true" />}
              <span className="seg-text">
                {o.label}
                {o.count != null && <span className="seg-count">{o.count}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
