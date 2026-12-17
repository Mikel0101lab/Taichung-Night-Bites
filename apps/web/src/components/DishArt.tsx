/**
 * Cartoon dish posters. Every drawing is a static SVG made by
 * tools/illustrations/posters.py into public/images/posters/<key>.svg, so it
 * loads lazily, caches, and stays out of the JavaScript bundle.
 *
 * A dish is matched by its stable illustration_key (never by name or id).
 * A dish with no drawing yet shows its category emblem, which is styled as a
 * placeholder and never looks like another dish.
 */

export const ILLUSTRATION_KEYS = [
  'popcorn-chicken', 'oyster-omelette', 'stinky-tofu', 'gua-bao', 'bubble-milk-tea', 'scallion-pancake',
  'pepper-bun', 'grilled-squid', 'peanut-ice-cream-roll', 'braised-pork-rice', 'sweet-potato-balls',
  'shrimp-rolls', 'chicken-cutlet', 'sausage-sticky-rice', 'grilled-corn', 'brown-sugar-milk',
  'pickled-cabbage', 'beef-cubes', 'braised-pork-noodles', 'winter-melon-tea', 'papaya-milk', 'lemon-aiyu',
  'beef-noodle-soup', 'night-market-steak', 'spicy-hot-pot', 'mango-shaved-ice', 'pan-fried-buns',
  'xiaolongbao', 'grilled-sausage', 'fried-squid', 'passion-fruit-tea', 'red-fried-rice',
] as const;

const KEYS = new Set<string>(ILLUSTRATION_KEYS);

const CATEGORY_FILE: Record<string, string> = {
  snack: 'category-snack',
  'side dish': 'category-side-dish',
  'main course': 'category-main-course',
  drink: 'category-drink',
  dessert: 'category-dessert',
};

export const posterUrl = (name: string) => `/images/posters/${name}.svg`;

/** The category emblem (also the category selector's icon); 'all' when none is given. */
export const categoryEmblemUrl = (category?: string | null) => posterUrl(CATEGORY_FILE[category ?? ''] ?? 'category-all');

export const hasOwnArt = (key?: string | null) => !!key && KEYS.has(key);

export function DishArt({
  illustrationKey,
  category,
  className = '',
  eager = false,
}: {
  illustrationKey?: string | null;
  category?: string | null;
  className?: string;
  eager?: boolean;
}) {
  const own = hasOwnArt(illustrationKey);
  return (
    <img
      src={own ? posterUrl(illustrationKey!) : categoryEmblemUrl(category)}
      alt=""
      width={240}
      height={240}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      className={`${className} ${own ? '' : 'dish-art-fallback'}`}
      data-illustration={own ? illustrationKey! : `category:${category ?? 'all'}`}
    />
  );
}
