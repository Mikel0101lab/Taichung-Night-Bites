import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { MOTION } from '../../lib/motion';

export interface TabItem {
  id: string;
  label: ReactNode;
  /** A small number after the label, e.g. how many reviews. */
  count?: number | null;
}

/**
 * Tabs inside a page (Update 3), with the same sliding pill as the
 * segmented control. They follow the ARIA tabs pattern: ←/→ (and Home/End)
 * move to a tab and show it at once, Tab moves on into the panel. Give the
 * panel tabPanelProps(idBase, value) so the two are linked for screen readers.
 */
export function Tabs({
  label,
  items,
  value,
  onChange,
  idBase,
  className = '',
}: {
  label: string;
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  idBase: string;
  className?: string;
}) {
  const list = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    const at = items.findIndex((t) => t.id === value);
    const next =
      e.key === 'ArrowRight' ? (at + 1) % items.length : e.key === 'ArrowLeft' ? (at - 1 + items.length) % items.length : e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    onChange(items[next].id);
    list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };
  return (
    <div ref={list} role="tablist" aria-label={label} className={`seg-track tabs ${className}`} onKeyDown={onKeyDown}>
      {items.map((t) => {
        const selected = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`${idBase}-tab-${t.id}`}
            aria-selected={selected}
            aria-controls={selected ? `${idBase}-panel-${t.id}` : undefined}
            tabIndex={selected ? 0 : -1}
            className="seg-option"
            onClick={() => onChange(t.id)}
          >
            {selected && <motion.span layoutId={`${idBase}-pill`} className="seg-pill" transition={MOTION.pill} aria-hidden="true" />}
            <span className="seg-text">
              {t.label}
              {t.count != null && <span className="seg-count">{t.count}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** The props that link a panel to its tab. */
export const tabPanelProps = (idBase: string, id: string) => ({
  role: 'tabpanel' as const,
  id: `${idBase}-panel-${id}`,
  'aria-labelledby': `${idBase}-tab-${id}`,
  tabIndex: 0,
});
