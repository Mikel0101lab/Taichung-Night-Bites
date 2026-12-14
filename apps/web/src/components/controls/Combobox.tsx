import { useEffect, useId, useRef, useState, type CSSProperties, type InputHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { DUR, EASE } from '../../lib/motion';

export interface ComboOption {
  value: string;
  label: string;
  /** Second line, e.g. "Snack · from NT$60". */
  sub?: string;
  /** Short text at the end of the row. */
  detail?: string;
  thumb?: string;
  /** What a screen reader hears; defaults to the label and second line. */
  name?: string;
}

/**
 * Search with suggestions (Update 3): an editable WAI-ARIA combobox. Typing
 * filters (the caller supplies the suggestions); ↑/↓ move through them,
 * Enter opens the highlighted one or submits the text, Escape closes the
 * list and then clears the field. The list uses the Dropdown's styles, so
 * its rows arrive one after another. `footer` is a last row such as
 * "See all results for …".
 */
export function Combobox({
  id,
  label,
  query,
  onQueryChange,
  options,
  onPick,
  onSubmit,
  heading,
  footer,
  loading = false,
  emptyText,
  before,
  inputProps,
  className = '',
}: {
  id: string;
  /** The field's accessible name. */
  label: string;
  query: string;
  onQueryChange: (query: string) => void;
  options: ComboOption[];
  onPick: (option: ComboOption) => void;
  /** Enter with no highlighted suggestion; without it the surrounding form submits. */
  onSubmit?: (query: string) => void;
  /** A heading over the list, e.g. "Popular tonight". */
  heading?: string;
  footer?: ComboOption | null;
  loading?: boolean;
  /** Shown when the text matches nothing. */
  emptyText?: string;
  /** Shown inside the field before the input, e.g. a search icon. */
  before?: ReactNode;
  inputProps?: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'id' | 'role' | 'onKeyDown'>;
  className?: string;
}) {
  const uid = useId();
  const listId = `${uid}-list`;
  const optId = (v: string) => `${id}-opt-${v}`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const rows = footer ? [...options, footer] : options;
  const message = !rows.length ? (loading ? 'Looking…' : query.trim() ? emptyText : undefined) : undefined;
  const showList = open && (rows.length > 0 || !!message);
  const activeId = showList && active !== null && rows.some((o) => o.value === active) ? optId(active) : undefined;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  // Keep the highlighted row visible by scrolling the list only.
  useEffect(() => {
    const el = activeId ? document.getElementById(activeId) : null;
    const list = el?.parentElement;
    if (!el || !list) return;
    if (el.offsetTop < list.scrollTop) list.scrollTop = el.offsetTop;
    else if (el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = el.offsetTop + el.offsetHeight - list.clientHeight;
  }, [activeId]);

  const pick = (o: ComboOption) => {
    setOpen(false);
    setActive(null);
    onPick(o);
  };
  const move = (step: 1 | -1) => {
    setOpen(true);
    if (!rows.length) return;
    const i = rows.findIndex((o) => o.value === active);
    const next = i < 0 ? (step === 1 ? 0 : rows.length - 1) : (i + step + rows.length) % rows.length;
    setActive(rows[next].value);
  };
  const keys = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        move(1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        move(-1);
        break;
      case 'Enter': {
        const chosen = activeId ? rows.find((o) => o.value === active) : undefined;
        setOpen(false);
        if (chosen) {
          e.preventDefault();
          pick(chosen);
        } else if (onSubmit) {
          e.preventDefault();
          onSubmit(query);
        }
        break;
      }
      case 'Escape':
        if (showList) {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
          setActive(null);
        } else if (query) {
          e.preventDefault();
          onQueryChange('');
        }
        break;
      case 'Tab':
        setOpen(false);
        break;
    }
  };
  const row = (o: ComboOption, i: number, extra = '') => (
    <li
      key={o.value}
      id={optId(o.value)}
      role="option"
      aria-selected={optId(o.value) === activeId}
      aria-label={o.name ?? (o.sub ? `${o.label}, ${o.sub}` : o.label)}
      data-active={optId(o.value) === activeId || undefined}
      className={`dd-option ${extra}`}
      style={{ '--i': i } as CSSProperties}
      onMouseDown={(e) => e.preventDefault()}
      onMouseMove={() => setActive(o.value)}
      onClick={() => pick(o)}
    >
      {o.thumb && <img src={o.thumb} alt="" width={38} height={38} loading="lazy" decoding="async" />}
      <span className="dd-option-label">
        {o.label}
        {o.sub && <small className="combo-sub">{o.sub}</small>}
      </span>
      {o.detail && <small>{o.detail}</small>}
      {extra && <ArrowRight size={16} className="combo-arrow" aria-hidden="true" />}
    </li>
  );

  return (
    <div className={`combo ${className}`} ref={wrap}>
      {before}
      <input
        {...inputProps}
        id={id}
        role="combobox"
        aria-label={label}
        aria-expanded={showList}
        aria-controls={showList ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        autoComplete="off"
        value={query}
        onChange={(e) => {
          onQueryChange(e.target.value);
          setActive(null);
          setOpen(true);
        }}
        onFocus={(e) => {
          setOpen(true);
          inputProps?.onFocus?.(e);
        }}
        onClick={() => setOpen(true)}
        onKeyDown={keys}
      />
      <AnimatePresence>
        {showList && (
          <motion.div
            className="dd-popup combo-popup"
            style={{ transformOrigin: 'top center' }}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: DUR.control, ease: EASE } }}
            exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: DUR.pageOut, ease: EASE } }}
          >
            {heading && rows.length > 0 && (
              <p className="combo-heading" aria-hidden="true">
                {heading}
              </p>
            )}
            {rows.length > 0 && (
              <ul id={listId} role="listbox" aria-label={heading ?? label} className="dd-list">
                {options.map((o, i) => row(o, i))}
                {footer && row(footer, options.length, 'combo-footer')}
              </ul>
            )}
            {message && (
              <p className="dd-none" role="status">
                {message}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
