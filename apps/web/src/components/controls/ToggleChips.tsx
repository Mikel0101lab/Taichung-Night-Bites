import { useId, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { AnimatedNumber } from './AnimatedNumber';

export interface ChipOption {
  value: string;
  label: string;
  /** A small picture before the label (an ingredient icon). */
  icon?: string;
  /** A short tag after the label, e.g. "Allergen". */
  note?: string;
}

/**
 * A set of on/off chips (Update 3), built from the Food page's ingredient
 * pills: each chip is a toggle button (aria-pressed), the mark pops in when
 * it is pressed, and an optional search narrows a long list. `mark` is
 * "check" for choosing (a dish's ingredients) or "cross" for leaving out.
 */
export function ToggleChips({
  label,
  options,
  selected,
  onToggle,
  mark = 'check',
  searchable = false,
  hideLabel = false,
  showCount = true,
}: {
  label: string;
  options: ChipOption[];
  selected: string[];
  onToggle: (value: string) => void;
  mark?: 'check' | 'cross';
  searchable?: boolean;
  hideLabel?: boolean;
  showCount?: boolean;
}) {
  const uid = useId();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  const Mark = mark === 'check' ? Check : X;
  return (
    <div className="toggle-chips">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p id={`${uid}-label`} className={hideLabel ? 'sr-only' : 'text-sm font-semibold'}>
          {label}
        </p>
        {showCount && (
          <p className="text-xs font-semibold text-muted">
            <AnimatedNumber value={selected.length} /> selected
          </p>
        )}
      </div>
      {searchable && (
        <label className="chips-search">
          <Search size={16} aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type to narrow the list" aria-label={`Find in ${label.toLowerCase()}`} />
        </label>
      )}
      <ul className="mt-2 flex flex-wrap gap-2" aria-labelledby={`${uid}-label`}>
        {shown.map((o) => {
          const pressed = selected.includes(o.value);
          return (
            <li key={o.value}>
              <button type="button" className="ing-pill" aria-pressed={pressed} onClick={() => onToggle(o.value)}>
                <span className="ing-icon">
                  {pressed ? (
                    <Mark size={16} strokeWidth={3} className="text-on-accent" aria-hidden="true" />
                  ) : o.icon ? (
                    <img src={o.icon} alt="" width={24} height={24} loading="lazy" />
                  ) : (
                    <span className="chip-dot" aria-hidden="true" />
                  )}
                </span>
                {o.label}
                {o.note && <span className="chip-note">{o.note}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {!shown.length && <p className="mt-2 text-sm text-muted">Nothing matches “{query.trim()}”.</p>}
    </div>
  );
}
