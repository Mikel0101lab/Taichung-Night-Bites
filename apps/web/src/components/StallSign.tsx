import type { CSSProperties } from 'react';

/** Awning colour pairs (stripe, cream). A stall keeps its colour: it comes from the stall id. */
const PALETTE: Array<[string, string]> = [
  ['#c8402f', '#fff3df'], // lantern red
  ['#1f7a74', '#f3eee0'], // teal
  ['#c98a12', '#fff5dc'], // mustard
  ['#3d4f9e', '#f1eee8'], // indigo
  ['#4e8a3e', '#f4f0e1'], // leaf green
  ['#d1652a', '#fff0e0'], // tangerine
  ['#8e3b76', '#f8ebf2'], // plum
  ['#b8405e', '#fdecef'], // berry
  ['#1d6fa3', '#eaf2f8'], // ocean
  ['#6b7a2a', '#f4f2e0'], // olive
  ['#8c4a2f', '#f8ede4'], // brick
  ['#5b4b9a', '#f0ecf8'], // violet
];

/**
 * A stall's awning colours. They come from its id and its name together, so
 * a stall always keeps its colour while stalls listed side by side rarely
 * share one (the id alone made every seventh stall match).
 */
function paletteFor(stallId: number, name: string) {
  let h = Math.imul(Math.abs(Math.trunc(stallId)) + 1, 2654435761);
  for (const ch of name) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  // Final mix (MurmurHash3's), so similar names still land on different colours.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return PALETTE[(h >>> 0) % PALETTE.length];
}

export const stallColour = (stallId: number, name = '') => paletteFor(stallId, name)[0];

/** The same colours for any name (review avatars, the account passport). */
export const nameColours = (name: string) => paletteFor(0, name);

/** Up to two initials: "Uncle Lin's Popcorn Chicken" → "UL"; a Chinese name keeps its first character. */
export function stallInitials(name: string) {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return '?';
  if (/[㐀-鿿]/.test(words[0][0])) return words[0][0];
  return (words[0][0] + (words[1]?.[0] ?? '')).toUpperCase();
}

const STRIPES = 8;
const STRIPE_W = 18;
const LEFT = 8;

/**
 * The stall's picture when it has no photo of its own (Update 3): a little
 * night-market stall front with a striped awning in the stall's colour,
 * lanterns and a hanging sign with its initials. Decorative unless a
 * `label` is given (then it is an image with that name).
 */
export function StallSign({ stallId, name, label, className = '' }: { stallId: number; name: string; label?: string; className?: string }) {
  const [a, b] = paletteFor(stallId, name);
  const initials = stallInitials(name);
  return (
    <svg
      viewBox="0 0 160 120"
      preserveAspectRatio="xMidYMid slice"
      className={`stall-sign ${className}`}
      style={{ '--sign-a': a, '--sign-b': b } as CSSProperties}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <rect className="ss-sky" width="160" height="120" />
      <path className="ss-string" d="M-4 9 Q40 22 80 13 T164 10" />
      {[22, 62, 102, 142].map((x, i) => (
        <g key={x} className="ss-lantern-group" style={{ '--n': i } as CSSProperties}>
          <circle className="ss-glow" cx={x} cy={19 - (i % 2) * 2} r="10" />
          <rect className="ss-lantern" x={x - 5} y={12 - (i % 2) * 2} width="10" height="13" rx="4.5" />
        </g>
      ))}
      <rect className="ss-a ss-roof" x="4" y="27" width="152" height="6" rx="2" />
      {Array.from({ length: STRIPES }, (_, i) => (
        <rect key={`s${i}`} className={i % 2 ? 'ss-b' : 'ss-a'} x={LEFT + i * STRIPE_W} y="32" width={STRIPE_W} height="18" />
      ))}
      {Array.from({ length: STRIPES }, (_, i) => (
        <circle key={`c${i}`} className={i % 2 ? 'ss-b' : 'ss-a'} cx={LEFT + i * STRIPE_W + STRIPE_W / 2} cy="50" r={STRIPE_W / 2} />
      ))}
      <rect className="ss-wood-dark" x="13" y="56" width="5" height="60" />
      <rect className="ss-wood-dark" x="142" y="56" width="5" height="60" />
      <line className="ss-rope" x1="64" y1="56" x2="66" y2="63" />
      <line className="ss-rope" x1="96" y1="56" x2="94" y2="63" />
      <rect className="ss-board" x="50" y="62" width="60" height="26" rx="6" />
      <text className="ss-text" x="80" y="80.5">
        {initials}
      </text>
      <rect className="ss-wood" x="6" y="94" width="148" height="26" rx="3" />
      <rect className="ss-wood-dark" x="6" y="94" width="148" height="5" rx="2" />
    </svg>
  );
}

/** Where the lanterns hang along the banner's string, as fractions of its width. */
const BANNER_LANTERNS = [0.05, 0.19, 0.34, 0.5, 0.66, 0.81, 0.95];
/** The string's sag (path "M0 2 Q50 14 100 2" in a 10-unit box): its height at x, as a fraction of the box. */
const sagAt = (x: number) => (2 + 24 * x * (1 - x)) / 10;

/**
 * The wide stall front (Update 3): the same stall as StallSign, laid out
 * for a banner of any width (stall cards, the stall page header). Heights
 * scale with the banner (container units), so give it a height; the awning
 * and the lantern string simply run on sideways. Decorative unless a
 * `label` is given.
 */
export function StallBanner({ stallId, name, label, className = '' }: { stallId: number; name: string; label?: string; className?: string }) {
  const [a, b] = paletteFor(stallId, name);
  return (
    <div
      className={`stall-banner ${className}`}
      style={{ '--sign-a': a, '--sign-b': b } as CSSProperties}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg className="sb-string" viewBox="0 0 100 10" preserveAspectRatio="none" focusable="false" aria-hidden="true">
        <path d="M0 2 Q50 14 100 2" />
      </svg>
      {BANNER_LANTERNS.map((x, i) => (
        <span key={x} className="sb-lantern" style={{ left: `${x * 100}%`, '--sag': sagAt(x), '--n': i } as CSSProperties} />
      ))}
      <span className="sb-roof" />
      <span className="sb-awning" />
      <span className="sb-scallops" />
      <span className="sb-post sb-post-start" />
      <span className="sb-post sb-post-end" />
      <span className="sb-counter" />
      <span className="sb-board">{stallInitials(name)}</span>
    </div>
  );
}
