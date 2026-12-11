import { Link } from 'react-router';
import { Check } from 'lucide-react';
import { categoryEmblemUrl } from './DishArt';
import { categoryLabel } from '../lib/format';
import { CATEGORIES } from '../lib/types';

const OPTIONS = ['', ...CATEGORIES] as const;
const ROW = 'grid grid-cols-3 gap-x-2 gap-y-4 sm:max-w-3xl sm:grid-cols-6';
const text = (c: string) => (c ? categoryLabel(c) : 'All');

/**
 * Category selector: round food icons with the label underneath.
 * mode "link" (Home) opens Explore Food with that category;
 * mode "radio" (Explore) filters in place and keeps every other filter.
 */
export function CategoryPicker({
  mode,
  value = '',
  onChange,
  name = 'category',
  label = 'Category',
}: {
  mode: 'link' | 'radio';
  value?: string;
  onChange?: (category: string) => void;
  name?: string;
  label?: string;
}) {
  if (mode === 'link') {
    return (
      <nav aria-label={label}>
        <ul className={ROW}>
          {OPTIONS.map((c) => (
            <li key={c || 'all'} className="flex justify-center">
              <Link to={c ? `/explore?category=${encodeURIComponent(c)}` : '/explore'} className="cat-option">
                <Icon category={c} selected={false} />
                <span>{text(c)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    );
  }

  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      <div className={ROW} role="radiogroup" aria-label={label}>
        {OPTIONS.map((c) => {
          const id = `${name}-${c || 'all'}`.replace(/\s+/g, '-');
          const selected = value === c;
          return (
            <div key={c || 'all'} className="flex justify-center">
              <input id={id} type="radio" name={name} className="peer sr-only" checked={selected} onChange={() => onChange?.(c)} />
              <label htmlFor={id} className="cat-option">
                <Icon category={c} selected={selected} />
                <span>{text(c)}</span>
              </label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

function Icon({ category, selected }: { category: string; selected: boolean }) {
  return (
    <span className="cat-icon">
      <img src={categoryEmblemUrl(category || null)} alt="" width={56} height={56} loading="lazy" decoding="async" />
      {selected && (
        <span className="choice-mark" aria-hidden="true">
          <Check size={13} strokeWidth={3} />
        </span>
      )}
    </span>
  );
}
