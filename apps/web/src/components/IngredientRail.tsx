import { useState } from 'react';
import { ChevronDown, Info, X } from 'lucide-react';
import { posterUrl } from './DishArt';
import type { Ingredient } from '../lib/types';

/** Icon group for each ingredient (unknown names fall back to the vegetable leaf). */
const GROUP: Record<string, string> = {
  beef: 'meat', chicken: 'meat', pork: 'meat',
  oyster: 'seafood', shrimp: 'seafood', squid: 'seafood',
  egg: 'egg-dairy', milk: 'egg-dairy',
  peanut: 'nut', sesame: 'nut',
  rice: 'grain', 'wheat flour': 'grain', 'sweet potato starch': 'grain', 'tapioca pearls': 'grain',
  'black pepper': 'spice', chili: 'spice', sugar: 'spice', garlic: 'spice',
  lemon: 'fruit', mango: 'fruit', papaya: 'fruit', 'passion fruit': 'fruit',
  'black tea': 'tea', 'green tea': 'tea', 'aiyu jelly': 'tea',
  tofu: 'soy', 'soy sauce': 'soy',
};

const iconFor = (name: string) => posterUrl(`ing-${GROUP[name] ?? 'vegetable'}`);
const nice = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

/**
 * "Leave out" ingredients: the existing exclude-only filter, as pills.
 * A pressed pill hides every dish whose recorded ingredients include it;
 * dishes with no recorded ingredients are hidden while any pill is pressed.
 */
export function IngredientRail({
  ingredients,
  exclude,
  onToggle,
  onClear,
  peanutId,
  headingId = 'ingredients-title',
}: {
  ingredients: Ingredient[];
  exclude: string[];
  onToggle: (id: string) => void;
  onClear: () => void;
  peanutId: string | null;
  headingId?: string;
}) {
  // Allergens (Ingredient.allergen_flag) are always shown; the rest open on
  // request, except pressed ones, which stay visible so active filters show.
  const [showAll, setShowAll] = useState(false);
  const others = ingredients.filter((i) => String(i.ingredient_id) !== peanutId);
  const allergens = others.filter((i) => Boolean(i.allergen_flag));
  const rest = others.filter((i) => !i.allergen_flag);
  const restShown = showAll ? rest : rest.filter((i) => exclude.includes(String(i.ingredient_id)));
  const pill = (i: Ingredient) => (
    <li key={i.ingredient_id}>
      <Pill
        id={String(i.ingredient_id)}
        label={nice(i.ingredient_name)}
        icon={iconFor(i.ingredient_name)}
        pressed={exclude.includes(String(i.ingredient_id))}
        onToggle={onToggle}
      />
    </li>
  );
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={headingId} className="font-display text-xl font-semibold">
          Leave out
        </h2>
        {exclude.length > 0 && (
          <button type="button" className="min-h-9 text-sm font-semibold text-accent hover:underline" onClick={onClear}>
            Clear {exclude.length}
          </button>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">Hide dishes that list these ingredients.</p>
      <ul className="mt-4 flex flex-wrap gap-2" aria-labelledby={headingId}>
        {peanutId && (
          <li className="w-full">
            <Pill id={peanutId} label="No peanuts listed" icon={iconFor('peanut')} pressed={exclude.includes(peanutId)} onToggle={onToggle} />
          </li>
        )}
      </ul>
      <p id={`${headingId}-allergens`} className="mt-4 mb-2 text-xs font-semibold text-muted">
        Common allergens
      </p>
      <ul className="flex flex-wrap gap-2" aria-labelledby={`${headingId}-allergens`}>
        {allergens.map(pill)}
      </ul>
      <div id={`${headingId}-more`} hidden={restShown.length === 0}>
        <p id={`${headingId}-other`} className="mt-4 mb-2 text-xs font-semibold text-muted">
          Other ingredients
        </p>
        <ul className="flex flex-wrap gap-2" aria-labelledby={`${headingId}-other`}>
          {restShown.map(pill)}
        </ul>
      </div>
      {rest.length > 0 && (
        <button
          type="button"
          className="mt-3 inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-accent hover:underline"
          aria-expanded={showAll}
          aria-controls={`${headingId}-more`}
          onClick={() => setShowAll((v) => !v)}
        >
          {showAll ? 'Fewer ingredients' : `More ingredients (${rest.length - restShown.length})`}
          <ChevronDown size={16} className={showAll ? 'rotate-180' : ''} aria-hidden="true" />
        </button>
      )}
      {exclude.length > 0 && (
        <p className="mt-4 flex gap-1.5 rounded-xl bg-raised p-2.5 text-xs text-muted">
          <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          Based on each dish’s recorded ingredients. Recipes may vary by stall, so always check with the seller. Dishes with unknown ingredients are hidden.
        </p>
      )}
    </div>
  );
}

function Pill({ id, label, icon, pressed, onToggle }: { id: string; label: string; icon: string; pressed: boolean; onToggle: (id: string) => void }) {
  return (
    <button type="button" className="ing-pill" aria-pressed={pressed} onClick={() => onToggle(id)}>
      <span className="ing-icon">
        {pressed ? <X size={16} strokeWidth={3} className="text-on-accent" aria-hidden="true" /> : <img src={icon} alt="" width={24} height={24} loading="lazy" />}
      </span>
      {label}
    </button>
  );
}
