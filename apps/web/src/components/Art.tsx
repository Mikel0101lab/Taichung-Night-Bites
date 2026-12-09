/**
 * Original vector illustrations, generated in code. They are the local
 * fallback artwork listed in src/content/assets.ts until licensed
 * photography is added. Each illustration is deterministic (same id =
 * same picture) and is decorative (aria-hidden), because the visible
 * text next to it already names the dish or market.
 */
import { useId } from 'react';
import type { Category } from '../lib/types';

function rng(seed: number) {
  let a = seed * 2654435761;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FOOD_PALETTES = [
  { bg1: '#3b1d12', bg2: '#7a3518', food: ['#e9a54b', '#c96b2c', '#f3cf7a'], garnish: '#5f8f3a' },
  { bg1: '#1f2a24', bg2: '#3e5a44', food: ['#e8c07a', '#b9773a', '#f5e3b5'], garnish: '#9cc25a' },
  { bg1: '#2b1a24', bg2: '#6b2e3c', food: ['#d98b5f', '#a24a2a', '#f0c49a'], garnish: '#6fa34a' },
  { bg1: '#1d2233', bg2: '#3a4466', food: ['#f0b860', '#d0803a', '#fae2a8'], garnish: '#7cb35a' },
  { bg1: '#33220f', bg2: '#8a5a1c', food: ['#7a4a2a', '#b07040', '#e9c79a'], garnish: '#4f8a3a' },
  { bg1: '#2a1612', bg2: '#a52d0d', food: ['#f4d79c', '#e09a52', '#fff2d4'], garnish: '#86b84f' },
];

export function FoodArt({ seed, category, className = '' }: { seed: number; category: Category | string; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const r = rng(seed + 11);
  const p = FOOD_PALETTES[seed % FOOD_PALETTES.length];
  const pieces = Array.from({ length: category === 'snack' ? 11 : 8 }, () => ({
    x: 150 + r() * 100,
    y: category === 'main course' ? 150 + r() * 26 : 150 + r() * 34,
    rad: 9 + r() * 12,
    c: p.food[Math.floor(r() * p.food.length)],
  }));
  const garnish = Array.from({ length: 7 }, () => ({ x: 150 + r() * 100, y: 145 + r() * 40, rot: r() * 180 }));
  const tilt = (r() - 0.5) * 8;

  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`bg${uid}`} cx="50%" cy="38%" r="75%">
          <stop offset="0%" stopColor={p.bg2} />
          <stop offset="100%" stopColor={p.bg1} />
        </radialGradient>
        <radialGradient id={`glow${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffb36b" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#ffb36b" stopOpacity="0" />
        </radialGradient>
        <pattern id={`table${uid}`} width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <rect width="18" height="18" fill="transparent" />
          <rect width="2" height="18" fill="#ffffff" opacity="0.04" />
        </pattern>
      </defs>
      <rect width="400" height="300" fill={`url(#bg${uid})`} />
      <rect width="400" height="300" fill={`url(#table${uid})`} />
      <ellipse cx="200" cy="140" rx="190" ry="120" fill={`url(#glow${uid})`} />
      {/* bokeh lanterns */}
      {[0, 1, 2, 3, 4].map((i) => (
        <circle key={i} cx={30 + i * 85 + r() * 20} cy={22 + r() * 30} r={6 + r() * 8} fill="#ff6b35" opacity={0.18 + r() * 0.2} />
      ))}
      <g transform={`rotate(${tilt} 200 170)`}>
        {category === 'main course' && (
          <>
            <ellipse cx="200" cy="232" rx="118" ry="16" fill="#000" opacity="0.28" />
            <path d="M88 160 h224 c0 50 -48 80 -112 80 s-112 -30 -112 -80z" fill="#f5efe6" />
            <path d="M88 160 h224 c0 8 -4 14 -10 18 H98 c-6 -4 -10 -10 -10 -18z" fill="#e3d8c8" />
            <path d="M120 196 h160" stroke="#a52d0d" strokeWidth="5" strokeLinecap="round" opacity="0.8" />
            <ellipse cx="200" cy="160" rx="112" ry="22" fill="#d9cdbb" />
          </>
        )}
        {category === 'side dish' && (
          <>
            <ellipse cx="200" cy="214" rx="128" ry="22" fill="#000" opacity="0.25" />
            <ellipse cx="200" cy="190" rx="126" ry="38" fill="#f7f1e8" />
            <ellipse cx="200" cy="186" rx="98" ry="27" fill="#eae0d2" />
          </>
        )}
        {category !== 'main course' && category !== 'side dish' && (
          <>
            <ellipse cx="200" cy="232" rx="96" ry="14" fill="#000" opacity="0.28" />
            <path d="M118 150 L282 150 L262 232 L138 232 Z" fill="#fff8ef" />
            <path d="M118 150 L282 150 L278 166 L122 166 Z" fill="#ff6b35" />
            <path d="M150 196 h100" stroke="#e8dcce" strokeWidth="4" strokeDasharray="8 6" />
          </>
        )}
        {pieces.map((pc, i) => (
          <g key={i}>
            <circle cx={pc.x} cy={pc.y} r={pc.rad} fill={pc.c} />
            <circle cx={pc.x - pc.rad * 0.3} cy={pc.y - pc.rad * 0.35} r={pc.rad * 0.35} fill="#fff" opacity="0.22" />
          </g>
        ))}
        {garnish.map((g, i) => (
          <rect key={i} x={g.x} y={g.y} width="9" height="4" rx="2" fill={p.garnish} transform={`rotate(${g.rot} ${g.x} ${g.y})`} />
        ))}
      </g>
      {/* steam */}
      <g fill="none" stroke="#fff8ef" strokeWidth="3" strokeLinecap="round" opacity="0.35">
        <path d="M176 120 c-10 -14 10 -22 0 -38" />
        <path d="M202 114 c-10 -14 10 -22 0 -40" />
        <path d="M228 120 c-10 -14 10 -22 0 -36" />
      </g>
    </svg>
  );
}

const MARKET_STYLES: Record<number, { sky: [string, string]; accent: string; sign: string[] }> = {
  1: { sky: ['#0f1a2a', '#3a2a3c'], accent: '#ffb347', sign: ['#ff6b35', '#ffd27a', '#7fd1b9'] },
  2: { sky: ['#140f1f', '#4a1f2e'], accent: '#ff6b35', sign: ['#ff4f6d', '#ffcf5c', '#5cc8ff', '#ff6b35'] },
  3: { sky: ['#111a1a', '#2e3a2a'], accent: '#ffd27a', sign: ['#ff8a4c', '#f5e27a', '#9be08a'] },
};

/** A stylised night street. Used for market panels and the hero. */
export function NightStreet({ seed, className = '', dense = false }: { seed: number; className?: string; dense?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const style = MARKET_STYLES[seed] ?? MARKET_STYLES[((seed - 1) % 3) + 1];
  const r = rng(seed * 97);
  const buildings = Array.from({ length: dense ? 11 : 8 }, (_, i) => {
    const w = 70 + r() * 70;
    return { i, w, h: 120 + r() * 150 };
  });
  let x = -20;
  const placed = buildings.map((b) => {
    const out = { ...b, x };
    x += b.w - 6;
    return out;
  });
  const lanterns = Array.from({ length: dense ? 16 : 11 }, (_, i) => ({ x: 20 + i * (dense ? 52 : 74) + r() * 10, sag: r() * 10 }));

  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`sky${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={style.sky[0]} />
          <stop offset="100%" stopColor={style.sky[1]} />
        </linearGradient>
        <radialGradient id={`lg${uid}`}>
          <stop offset="0%" stopColor={style.accent} stopOpacity="0.9" />
          <stop offset="100%" stopColor={style.accent} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`street${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3a2418" />
          <stop offset="100%" stopColor="#120c09" />
        </linearGradient>
      </defs>
      <rect width="800" height="500" fill={`url(#sky${uid})`} />
      {placed.map((b) => (
        <g key={b.i}>
          <rect x={b.x} y={360 - b.h} width={b.w} height={b.h + 20} fill="#120d0b" opacity="0.92" />
          {Array.from({ length: Math.floor(b.h / 34) }, (_, row) =>
            Array.from({ length: Math.floor(b.w / 26) }, (_, col) =>
              r() > 0.55 ? (
                <rect key={`${row}-${col}`} x={b.x + 10 + col * 24} y={360 - b.h + 14 + row * 30} width="10" height="13" fill={style.accent} opacity={0.25 + r() * 0.35} />
              ) : null,
            ),
          )}
          {r() > 0.35 && (
            <rect x={b.x + 12} y={300 - r() * 90} width={18 + r() * 10} height={60 + r() * 40} rx="3" fill={style.sign[b.i % style.sign.length]} opacity="0.85" />
          )}
        </g>
      ))}
      {/* string of lanterns */}
      <path d={`M0 ${120} Q 400 ${170} 800 ${118}`} stroke="#2b1e18" strokeWidth="2" fill="none" />
      {lanterns.map((l, i) => {
        const t = l.x / 800;
        const y = 120 + 4 * t * (1 - t) * 50 + l.sag * 0.2;
        return (
          <g key={i}>
            <circle cx={l.x} cy={y + 18} r="34" fill={`url(#lg${uid})`} opacity="0.55" />
            <rect x={l.x - 10} y={y + 4} width="20" height="28" rx="9" fill={i % 3 === 0 ? '#ff6b35' : '#e8452b'} />
            <rect x={l.x - 6} y={y + 2} width="12" height="4" fill="#3b1a0e" />
          </g>
        );
      })}
      {/* stalls */}
      <rect x="0" y="360" width="800" height="140" fill={`url(#street${uid})`} />
      {Array.from({ length: 5 }, (_, i) => {
        const sx = 20 + i * 165;
        const color = style.sign[i % style.sign.length];
        return (
          <g key={i}>
            <rect x={sx} y="338" width="140" height="70" fill="#1d1410" />
            <path d={`M${sx - 8} 338 h156 l-10 -26 h-136 z`} fill={color} />
            {Array.from({ length: 6 }, (_, k) => (
              <path key={k} d={`M${sx - 8 + k * 26} 338 h13 l-1.5 -26 h-12z`} fill="#fff8ef" opacity="0.25" />
            ))}
            <rect x={sx + 10} y="352" width="120" height="8" fill={style.accent} opacity="0.6" />
            <ellipse cx={sx + 70} cy="356" rx="80" ry="22" fill={style.accent} opacity="0.12" />
          </g>
        );
      })}
      {/* people silhouettes */}
      {Array.from({ length: dense ? 18 : 12 }, (_, i) => {
        const px = 10 + r() * 780;
        const ph = 50 + r() * 26;
        return (
          <g key={i} fill="#0b0807" opacity="0.92">
            <circle cx={px} cy={500 - ph - 8} r="8" />
            <rect x={px - 10} y={500 - ph} width="20" height={ph} rx="8" />
          </g>
        );
      })}
    </svg>
  );
}
