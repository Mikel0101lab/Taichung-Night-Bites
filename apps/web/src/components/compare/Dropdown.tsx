import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, RotateCw, Search } from 'lucide-react';
import { DUR, EASE } from '../../lib/motion';

export interface DropdownOption {
  value: string;
  label: string;
  /** Second line in the button, e.g. "Main course, 5 stalls". */
  sub?: string;
  /** Short text at the end of a list row, e.g. "5 stalls". */
  detail?: string;
  /** What a screen reader hears for the option; defaults to the label. */
  name?: string;
  thumb?: string;
}

const matches = (options: DropdownOption[], query: string) => {
  const q = query.trim().toLowerCase();
  return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
};

/**
 * Compare's Dish and Market boxes (round 2: B5a, D15, C4), no new dependency.
 * Without `searchable` it is the WAI-ARIA select-only combobox: focus stays
 * on the button; arrows, Home/End, Enter/Space, Escape and typeahead. With
 * `searchable` the button opens a popup whose search field is the combobox:
 * type to filter, arrows, Enter, Escape. Option ids are `${id}-opt-${value}`,
 * so a live refresh of the list never moves the highlight. Focus returns to
 * the button after a choice or Escape.
 */
export function Dropdown({
  id,
  label,
  options,
  value,
  onChange,
  searchable = false,
  status = 'ready',
  emptyText = 'Nothing listed yet',
  errorText = 'Couldn’t load the list',
  onRetry,
}: {
  id: string;
  label: string;
  options: DropdownOption[];
  value: string;
  onChange: (value: string) => void;
  searchable?: boolean;
  status?: 'loading' | 'error' | 'ready';
  emptyText?: string;
  errorText?: string;
  onRetry?: () => void;
}) {
  const uid = useId();
  const labelId = `${uid}-label`;
  const listId = `${uid}-list`;
  const optId = (v: string) => `${id}-opt-${v || 'all'}`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const typed = useRef({ text: '', at: 0 });

  const shown = matches(options, query);
  const current = options.find((o) => o.value === value);
  const activeId = open && active !== null && shown.some((o) => o.value === active) ? optId(active) : undefined;

  // Keep the highlighted option visible by scrolling the list only (scrollIntoView would move the page too).
  useEffect(() => {
    const el = activeId ? document.getElementById(activeId) : null;
    const list = el?.parentElement;
    if (!el || !list) return;
    const top = el.offsetTop;
    const bottom = top + el.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }, [activeId]);

  useEffect(() => {
    if (!open) return;
    if (searchable) input.current?.focus();
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open, searchable]);

  const show = (start?: string) => {
    setQuery('');
    setActive(start ?? current?.value ?? options[0]?.value ?? null);
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };
  const pick = (v: string) => {
    close();
    if (v !== value) onChange(v);
  };
  const move = (to: 'next' | 'prev' | 'first' | 'last') => {
    if (!shown.length) return;
    const i = shown.findIndex((o) => o.value === active);
    const n = to === 'first' ? 0 : to === 'last' ? shown.length - 1 : i < 0 ? 0 : to === 'next' ? Math.min(shown.length - 1, i + 1) : Math.max(0, i - 1);
    setActive(shown[n].value);
  };
  // Typeahead: one letter cycles through options starting with it; a quick word jumps to the match.
  const typeahead = (ch: string) => {
    const t = typed.current;
    const now = Date.now();
    t.text = now - t.at < 600 ? t.text + ch.toLowerCase() : ch.toLowerCase();
    t.at = now;
    const from = shown.findIndex((o) => o.value === (open ? active : value));
    const order = t.text.length === 1 ? [...shown.slice(from + 1), ...shown.slice(0, from + 1)] : shown;
    const hit = order.find((o) => o.label.toLowerCase().startsWith(t.text));
    if (!hit) return;
    if (open) setActive(hit.value);
    else show(hit.value);
  };
  const printable = (e: KeyboardEvent) => e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;

  const listKeys = (e: KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        move('next');
        break;
      case 'ArrowUp':
        e.preventDefault();
        move('prev');
        break;
      case 'Home':
      case 'End':
        if (searchable) break; // the search field keeps its caret keys
        e.preventDefault();
        move(e.key === 'Home' ? 'first' : 'last');
        break;
      case 'Enter':
        e.preventDefault();
        if (activeId) pick(active!);
        break;
      case ' ':
        if (searchable) break;
        e.preventDefault();
        if (activeId) pick(active!);
        break;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        close();
        break;
      case 'Tab':
        close(false);
        break;
      default:
        if (!searchable && printable(e)) typeahead(e.key);
    }
  };
  const buttonKeys = (e: KeyboardEvent) => {
    if (open) return searchable ? undefined : listKeys(e);
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      show();
    } else if (!searchable && (e.key === 'Home' || e.key === 'End')) {
      e.preventDefault();
      show(e.key === 'Home' ? options[0]?.value : options[options.length - 1]?.value);
    } else if (!searchable && printable(e)) typeahead(e.key);
  };

  return (
    <div className="dd" ref={wrap}>
      <span id={labelId} className="dd-label">
        {label}
      </span>
      {status === 'error' ? (
        <div className="dd-error" role="alert">
          <span>{errorText}</span>
          {onRetry && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
              <RotateCw size={15} aria-hidden="true" /> Retry
            </button>
          )}
        </div>
      ) : (
        <div className="dd-control">
          <button
            ref={button}
            id={id}
            type="button"
            className="dd-trigger"
            role={searchable ? undefined : 'combobox'}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-labelledby={searchable ? `${labelId} ${id}` : labelId}
            aria-activedescendant={searchable ? undefined : activeId}
            disabled={status === 'loading' || !options.length}
            onClick={() => (open ? close(false) : show())}
            onKeyDown={buttonKeys}
          >
            {status === 'loading' ? (
              <span className="dd-loading" aria-hidden="true">
                <span className="skeleton dd-thumb" />
                <span className="skeleton dd-skel-line" />
              </span>
            ) : (
              <>
                {current?.thumb ? <img className="dd-thumb" src={current.thumb} alt="" width={52} height={52} decoding="async" /> : <span className="dd-thumb" aria-hidden="true" />}
                <span className="dd-main">
                  <b>{current?.label ?? (options.length ? 'Choose one' : emptyText)}</b>
                  {current?.sub && <small>{current.sub}</small>}
                </span>
                <ChevronDown className="dd-chev" size={22} aria-hidden="true" />
              </>
            )}
            {status === 'loading' && <span className="sr-only">Loading {label.toLowerCase()} choices</span>}
          </button>
          <AnimatePresence>
            {open && (
              <motion.div
                className="dd-popup"
                style={{ transformOrigin: 'top center' }}
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: DUR.control, ease: EASE } }}
                exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.14, ease: EASE } }}
              >
                {searchable && (
                  <label className="dd-search">
                    <Search size={18} aria-hidden="true" />
                    <input
                      ref={input}
                      role="combobox"
                      aria-expanded="true"
                      aria-controls={listId}
                      aria-autocomplete="list"
                      aria-activedescendant={activeId}
                      aria-label={`Find a ${label.toLowerCase()}`}
                      placeholder={`Type to find a ${label.toLowerCase()}`}
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setActive(matches(options, e.target.value)[0]?.value ?? null);
                      }}
                      onKeyDown={listKeys}
                    />
                  </label>
                )}
                <ul id={listId} role="listbox" aria-labelledby={labelId} className="dd-list">
                  {shown.map((o) => (
                    <li
                      key={o.value || 'all'}
                      id={optId(o.value)}
                      role="option"
                      aria-selected={o.value === value}
                      aria-label={o.name ?? o.label}
                      data-active={optId(o.value) === activeId || undefined}
                      className="dd-option"
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseMove={() => setActive(o.value)}
                      onClick={() => pick(o.value)}
                    >
                      {o.thumb && <img src={o.thumb} alt="" width={38} height={38} loading="lazy" decoding="async" />}
                      <span className="dd-option-label">{o.label}</span>
                      {o.detail && <small>{o.detail}</small>}
                      {o.value === value && <Check className="dd-tick" size={18} aria-hidden="true" />}
                    </li>
                  ))}
                </ul>
                {!shown.length && <p className="dd-none">No {label.toLowerCase()} matches “{query.trim()}”.</p>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
