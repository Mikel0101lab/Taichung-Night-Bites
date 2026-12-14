import { nameColours } from './StallSign';

/** "lin_foodie" → "L", "Mei Chen" → "MC". */
export function initials(name: string) {
  const words = name
    .replace(/[_.\-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return ((words[0]?.[0] ?? '?') + (words.length > 1 ? words[1][0] : '')).toUpperCase();
}

/**
 * A round initials badge (Update 3) in one of the stall awning colours,
 * chosen from the name so a person keeps their colour everywhere. Purely
 * decorative: the name is always written next to it.
 */
export function Avatar({ name, size = 42, className = '' }: { name: string; size?: number; className?: string }) {
  const [colour] = nameColours(name);
  return (
    <span className={`avatar ${className}`} style={{ background: colour, width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
