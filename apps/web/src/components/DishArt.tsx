/**
 * Original cartoon illustrations, one per dish (keyed by
 * Dish.illustration_key). Used ONLY on the home page, as clearly decorative
 * art; listing pages show real owner photos or "Photo coming soon".
 *
 * Each drawing shows the dish's real, recognisable features (for example,
 * Bubble Milk Tea is a sealed cup with a wide straw and pearls, not a bowl).
 * They are aria-hidden: the dish name is always printed next to them.
 */
import type { ReactNode } from 'react';

const O = '#2b2a26';
const S = { stroke: O, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const THIN = { stroke: O, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/* ---------------------------------------------------------------- pieces */
const Shadow = ({ cx = 120, cy = 162, rx = 72 }: { cx?: number; cy?: number; rx?: number }) => (
  <ellipse cx={cx} cy={cy} rx={rx} ry={7} fill="#000" opacity={0.1} />
);

const Plate = ({ cy = 130, rx = 88, ry = 26 }: { cy?: number; rx?: number; ry?: number }) => (
  <>
    <Shadow cy={cy + ry - 2} rx={rx - 6} />
    <ellipse cx={120} cy={cy} rx={rx} ry={ry} fill="#ffffff" {...S} />
    <ellipse cx={120} cy={cy - 2} rx={rx - 20} ry={ry - 8} fill="none" stroke="#e2e0d8" strokeWidth={2} />
  </>
);

const Steam = ({ x = 120, y = 34 }: { x?: number; y?: number }) => (
  <g fill="none" stroke="#9aa39a" strokeWidth={3} strokeLinecap="round" opacity={0.8}>
    <path d={`M${x - 18} ${y + 16} q-6 -8 0 -16 q6 -8 0 -16`} />
    <path d={`M${x} ${y + 12} q-6 -8 0 -16 q6 -8 0 -16`} />
    <path d={`M${x + 18} ${y + 16} q-6 -8 0 -16 q6 -8 0 -16`} />
  </g>
);

/** Clear takeaway cup with a sealed top. Liquid + extras are passed in. */
function Cup({ liquid, children, straw = '#4f8f62' }: { liquid: string; children?: ReactNode; straw?: string }) {
  return (
    <>
      <Shadow rx={48} />
      {/* straw behind the cup body */}
      <line x1={138} y1={14} x2={116} y2={150} stroke={O} strokeWidth={15} strokeLinecap="round" />
      <line x1={138} y1={14} x2={116} y2={150} stroke={straw} strokeWidth={10} strokeLinecap="round" />
      <path d="M81.3 64 L158.7 64 L150 155 Q120 161 90 155 Z" fill={liquid} />
      {children}
      <path d="M80 50 L160 50 L150 155 Q120 161 90 155 Z" fill="#ffffff" fillOpacity={0.18} {...S} />
      <path d="M86 70 L94 146" stroke="#ffffff" strokeWidth={5} strokeLinecap="round" opacity={0.6} />
      <path d="M76 50 Q120 36 164 50" fill="#ffffff" fillOpacity={0.7} {...S} />
      {/* straw above the seal, in front */}
      <line x1={138} y1={14} x2={134} y2={44} stroke={O} strokeWidth={15} strokeLinecap="round" />
      <line x1={138} y1={14} x2={134} y2={44} stroke={straw} strokeWidth={10} strokeLinecap="round" />
    </>
  );
}

const Pearls = ({ color = '#3a2a22' }: { color?: string }) => (
  <g>
    {[
      [100, 146], [114, 148], [128, 148], [141, 145], [106, 136], [121, 138], [135, 135], [96, 134],
    ].map(([x, y], i) => (
      <g key={i}>
        <circle cx={x} cy={y} r={6.5} fill={color} stroke={O} strokeWidth={1.5} />
        <circle cx={x - 2} cy={y - 2} r={1.6} fill="#fff" opacity={0.7} />
      </g>
    ))}
  </g>
);

function Bowl({ rim = '#4f7ca8', children }: { rim?: string; children?: ReactNode }) {
  return (
    <>
      <Shadow cy={160} rx={66} />
      {children}
      <path d="M46 98 L194 98 Q188 152 120 158 Q52 152 46 98 Z" fill="#ffffff" {...S} />
      <path d="M52 112 Q120 124 188 112" fill="none" stroke={rim} strokeWidth={6} />
      <path d="M96 156 L100 166 L140 166 L144 156" fill="#ffffff" {...S} />
    </>
  );
}

function Cube({ x, y, s, front, top, side, char }: { x: number; y: number; s: number; front: string; top: string; side: string; char?: string }) {
  const d = s * 0.32;
  return (
    <g>
      <path d={`M${x} ${y} h${s} v${s} h${-s} Z`} fill={front} {...THIN} />
      <path d={`M${x} ${y} l${d} ${-d} h${s} l${-d} ${d} Z`} fill={top} {...THIN} />
      <path d={`M${x + s} ${y} l${d} ${-d} v${s} l${-d} ${d} Z`} fill={side} {...THIN} />
      {char && <ellipse cx={x + s / 2 + d / 2} cy={y - d / 2} rx={s * 0.22} ry={d * 0.3} fill={char} opacity={0.8} />}
    </g>
  );
}

const Skewer = ({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) => (
  <>
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={O} strokeWidth={8} strokeLinecap="round" />
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#d8b47c" strokeWidth={4.5} strokeLinecap="round" />
  </>
);

/** Archimedean spiral for the scallion pancake's flaky layers. */
const SPIRAL = (() => {
  const pts: string[] = [];
  for (let t = 0; t <= Math.PI * 7; t += 0.18) {
    const r = 3 + t * 2.4;
    pts.push(`${(120 + r * Math.cos(t)).toFixed(1)},${(104 + r * Math.sin(t) * 0.62).toFixed(1)}`);
  }
  return pts.join(' ');
})();

/* ------------------------------------------------------------- the dishes */
const ART: Record<string, ReactNode> = {
  'popcorn-chicken': (
    <>
      <Shadow rx={52} />
      <Skewer x1={152} y1={30} x2={132} y2={96} />
      {[
        [92, 70, 15], [118, 62, 16], [143, 72, 14], [104, 86, 15], [132, 88, 15], [82, 88, 12], [156, 90, 12],
      ].map(([x, y, r], i) => (
        <g key={i}>
          <path
            d={`M${x - r} ${y} q${r * 0.2} ${-r * 1.1} ${r} ${-r} q${r * 1.1} ${r * 0.1} ${r} ${r} q${-r * 0.1} ${r * 1.05} ${-r} ${r} q${-r * 1.05} ${-r * 0.1} ${-r} ${-r} Z`}
            fill={i % 2 ? '#d99331' : '#e5a845'}
            {...THIN}
          />
          <circle cx={x - r * 0.3} cy={y - r * 0.3} r={1.6} fill="#9b5f1c" />
          <circle cx={x + r * 0.35} cy={y + r * 0.1} r={1.4} fill="#9b5f1c" />
        </g>
      ))}
      {[[96, 58, -30], [138, 56, 25], [120, 80, 0]].map(([x, y, a], i) => (
        <ellipse key={i} cx={x} cy={y} rx={9} ry={4.5} transform={`rotate(${a} ${x} ${y})`} fill="#3f7d3a" {...THIN} />
      ))}
      <path d="M74 96 L166 96 L154 156 L86 156 Z" fill="#ffffff" {...S} />
      <path d="M90 96 L96 156 M112 96 L114 156 M128 96 L126 156 M150 96 L144 156" stroke="#c94a3a" strokeWidth={6} />
      <path d="M74 96 L166 96 L154 156 L86 156 Z" fill="none" {...S} />
    </>
  ),
  'oyster-omelette': (
    <>
      <Plate />
      <path d="M52 124 Q54 98 92 96 Q122 86 152 96 Q188 100 186 124 Q182 144 142 146 Q110 152 84 144 Q50 138 52 124 Z" fill="#f2d58a" {...S} />
      <path d="M70 128 Q92 112 120 122 Q146 112 170 124" fill="none" stroke="#e7c06a" strokeWidth={5} />
      {[[86, 118], [112, 108], [140, 116], [158, 130], [100, 134]].map(([x, y], i) => (
        <g key={i}>
          <ellipse cx={x} cy={y} rx={9} ry={6} fill="#a19f8a" {...THIN} />
          <ellipse cx={x + 1} cy={y} rx={4} ry={2.6} fill="#6f6c5c" />
        </g>
      ))}
      <path d="M124 132 q8 -10 18 -2 q-4 10 -18 2 Z M70 112 q8 -12 18 -4 q-4 10 -18 4 Z" fill="#5f9e45" {...THIN} />
      <path d="M64 114 Q86 100 108 112 T150 108 T180 118" fill="none" stroke={O} strokeWidth={10} strokeLinecap="round" />
      <path d="M64 114 Q86 100 108 112 T150 108 T180 118" fill="none" stroke="#d9573f" strokeWidth={6.5} strokeLinecap="round" />
    </>
  ),
  'stinky-tofu': (
    <>
      <Plate cy={134} />
      <Cube x={72} y={104} s={30} front="#c98a3a" top="#e7b868" side="#a86c28" />
      <Cube x={110} y={100} s={30} front="#c98a3a" top="#e7b868" side="#a86c28" />
      <Cube x={88} y={124} s={28} front="#c48233" top="#e2b05e" side="#a36826" />
      <Cube x={126} y={122} s={28} front="#c48233" top="#e2b05e" side="#a36826" />
      <g fill="none" stroke="#bcd88c" strokeWidth={4} strokeLinecap="round">
        <path d="M100 96 q10 -10 20 0 M112 92 q8 -12 20 -2 M96 102 q14 -6 26 2" />
      </g>
      <g fill="none" stroke="#e8f2c8" strokeWidth={2} strokeLinecap="round">
        <path d="M104 94 q8 -8 16 0" />
      </g>
      <circle cx={150} cy={96} r={7} fill="#d2412e" {...THIN} />
      <circle cx={162} cy={140} r={5} fill="#d2412e" {...THIN} />
    </>
  ),
  'gua-bao': (
    <>
      <Shadow rx={70} />
      <path d="M54 110 Q62 50 120 48 Q178 50 186 110 Q150 96 120 98 Q90 96 54 110 Z" fill="#fffcf3" {...S} />
      <path d="M60 106 Q90 86 120 90 Q150 86 180 106 L176 118 Q120 108 64 118 Z" fill="#8b4a2b" {...S} />
      <path d="M66 110 Q120 98 174 110" fill="none" stroke="#f1dcc0" strokeWidth={4} />
      <g fill="#5e9e45" {...THIN}>
        <path d="M76 98 q-6 -12 6 -14 q8 4 -6 14 Z" />
        <path d="M118 90 q-4 -14 8 -14 q6 6 -8 14 Z" />
        <path d="M158 98 q2 -14 12 -10 q2 8 -12 10 Z" />
      </g>
      <g fill="#d9b27a">
        {[[92, 100], [100, 96], [108, 99], [132, 96], [140, 100], [148, 97], [124, 100], [116, 95]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={2.4} />
        ))}
      </g>
      <path d="M50 120 Q120 162 190 120 Q192 110 178 108 Q120 122 62 108 Q48 110 50 120 Z" fill="#fffdf7" {...S} />
      <path d="M78 130 Q120 146 162 130" fill="none" stroke="#ece6d6" strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  'bubble-milk-tea': (
    <Cup liquid="#d4ab82">
      <Pearls />
    </Cup>
  ),
  'scallion-pancake': (
    <>
      <Shadow cy={150} rx={70} />
      <ellipse cx={120} cy={106} rx={70} ry={44} fill="#c98b34" {...S} />
      <ellipse cx={120} cy={102} rx={64} ry={39} fill="#e8b55a" />
      <polyline points={SPIRAL} fill="none" stroke="#c48332" strokeWidth={2.5} />
      <path d="M120 63 L120 141 M58 104 L182 104" stroke="#f6d08c" strokeWidth={3} strokeLinecap="round" opacity={0.9} />
      {[[92, 90, 20], [140, 86, -30], [108, 118, 60], [150, 114, 10], [80, 110, -50], [126, 96, 80], [160, 98, 40]].map(([x, y, a], i) => (
        <rect key={i} x={x - 5} y={y - 2.5} width={10} height={5} rx={2.5} transform={`rotate(${a} ${x} ${y})`} fill="#5f9e45" />
      ))}
      <ellipse cx={120} cy={106} rx={70} ry={44} fill="none" {...S} />
    </>
  ),
  'pepper-bun': (
    <>
      <Steam x={120} y={22} />
      <Shadow cy={150} rx={66} />
      <path d="M58 132 Q56 72 120 66 Q184 72 182 132 Q120 146 58 132 Z" fill="#d48b3a" {...S} />
      <path d="M72 100 Q90 76 120 74" fill="none" stroke="#f0bb6e" strokeWidth={8} strokeLinecap="round" />
      {[[96, 86], [142, 82], [160, 108], [84, 116], [128, 110]].map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx={8} ry={4.5} fill="#8c4f1e" opacity={0.75} />
      ))}
      {[[104, 78, 20], [118, 86, -30], [136, 92, 60], [112, 100, 0], [148, 98, -40], [92, 98, 45], [126, 74, 70], [100, 112, -20], [140, 118, 30], [160, 92, 10]].map(([x, y, a], i) => (
        <ellipse key={i} cx={x} cy={y} rx={3.4} ry={1.8} transform={`rotate(${a} ${x} ${y})`} fill="#fff8e6" stroke={O} strokeWidth={0.8} />
      ))}
      <path d="M62 128 Q120 140 178 128" fill="none" stroke="#a8641f" strokeWidth={4} strokeLinecap="round" />
    </>
  ),
  'grilled-squid': (
    <>
      <Shadow rx={44} />
      <Skewer x1={120} y1={12} x2={120} y2={170} />
      <path d="M98 44 L76 64 L98 76 Z M142 44 L164 64 L142 76 Z" fill="#c26b2a" {...S} />
      <g stroke={O} strokeWidth={10} strokeLinecap="round" fill="none">
        <path d="M100 110 q-10 20 -4 44 M110 112 q-4 22 0 46 M120 114 v46 M130 112 q4 22 0 46 M140 110 q10 20 4 44" />
      </g>
      <g stroke="#c8742f" strokeWidth={6} strokeLinecap="round" fill="none">
        <path d="M100 110 q-10 20 -4 44 M110 112 q-4 22 0 46 M120 114 v46 M130 112 q4 22 0 46 M140 110 q10 20 4 44" />
      </g>
      <path d="M98 40 Q120 16 142 40 L146 104 Q120 118 94 104 Z" fill="#c8742f" {...S} />
      <path d="M100 56 L140 70 M98 74 L144 88 M98 92 L142 104" stroke="#7a3e14" strokeWidth={4} strokeLinecap="round" />
      <path d="M106 32 Q114 26 122 28" fill="none" stroke="#f0b06a" strokeWidth={4} strokeLinecap="round" />
      {[[112, 62], [130, 80], [108, 96], [134, 50]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={2.2} fill="#d2412e" />
      ))}
    </>
  ),
  'peanut-ice-cream-roll': (
    <>
      <Shadow rx={56} />
      <circle cx={98} cy={74} r={24} fill="#c9b3e6" {...S} />
      <circle cx={142} cy={72} r={24} fill="#f5e08a" {...S} />
      <g fill="#d9a55b" stroke={O} strokeWidth={1}>
        {[[90, 60, 20], [104, 56, -30], [134, 58, 40], [150, 62, -10], [120, 66, 15], [88, 76, 60], [154, 76, 30]].map(([x, y, a], i) => (
          <rect key={i} x={x - 4} y={y - 2.5} width={8} height={5} rx={1.5} transform={`rotate(${a} ${x} ${y})`} />
        ))}
      </g>
      <g fill="#4f9a42" {...THIN}>
        <path d="M112 54 q-2 -14 10 -14 q4 8 -10 14 Z" />
        <path d="M126 52 q6 -12 14 -6 q-2 8 -14 6 Z" />
      </g>
      <path d="M70 152 L56 82 Q120 98 184 82 L170 152 Q120 164 70 152 Z" fill="#f6ecd2" {...S} />
      <path d="M62 86 Q110 112 122 158" fill="none" stroke="#e1d2ae" strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  'braised-pork-rice': (
    <Bowl>
      <path d="M52 100 Q66 66 120 64 Q174 66 188 100 Z" fill="#fbfaf2" {...S} />
      <path d="M74 96 Q86 70 120 72 Q154 70 166 96 Q120 106 74 96 Z" fill="#7a3b1e" {...S} />
      {[[92, 86], [110, 80], [128, 84], [146, 88], [118, 92], [100, 94]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={3} fill="#5a2812" />
      ))}
      <path d="M96 78 Q108 72 120 74" fill="none" stroke="#b9774a" strokeWidth={3} strokeLinecap="round" />
      <ellipse cx={152} cy={80} rx={17} ry={13} fill="#9c5a2a" {...THIN} />
      <circle cx={152} cy={80} r={7.5} fill="#f2b53a" />
      <rect x={70} y={78} width={16} height={9} rx={2} transform="rotate(-18 78 82)" fill="#f2d04a" {...THIN} />
    </Bowl>
  ),
  'sweet-potato-balls': (
    <>
      <Shadow rx={52} />
      <Skewer x1={86} y1={28} x2={104} y2={100} />
      {[[100, 76], [128, 70], [154, 80], [112, 96], [142, 98], [84, 96]].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={17} fill={i % 2 ? '#ec9c34' : '#f2ac43'} {...S} />
          <ellipse cx={x - 6} cy={y - 7} rx={5} ry={3} fill="#fff4d8" opacity={0.85} />
        </g>
      ))}
      <path d="M72 102 L168 102 L156 158 L84 158 Z" fill="#d8b88a" {...S} />
      <path d="M78 116 L162 116" stroke="#c4a172" strokeWidth={3} />
    </>
  ),
  'shrimp-rolls': (
    <>
      <Plate cy={134} />
      {[[60, 96, -8], [74, 116, -4], [64, 136, 2]].map(([x, y, a], i) => (
        <g key={i} transform={`rotate(${a} ${x + 50} ${y + 10})`}>
          <rect x={x} y={y} width={100} height={22} rx={11} fill="#d98e35" {...S} />
          <path d={`M${x + 18} ${y + 6} h10 M${x + 44} ${y + 14} h12 M${x + 70} ${y + 7} h10`} stroke="#b46f22" strokeWidth={3} strokeLinecap="round" />
          <ellipse cx={x + 100} cy={y + 11} rx={8} ry={11} fill="#f5e3c4" {...THIN} />
          <circle cx={x + 100} cy={y + 9} r={4.5} fill="#f29a86" />
          <circle cx={x + 101} cy={y + 15} r={2} fill="#5f9e45" />
        </g>
      ))}
      <path d="M58 96 l-14 -10 l4 14 l-6 8 z" fill="#f2826d" {...THIN} />
      <ellipse cx={186} cy={110} rx={18} ry={9} fill="#ffffff" {...S} />
      <ellipse cx={186} cy={109} rx={12} ry={5} fill="#7a3d22" />
    </>
  ),
  'chicken-cutlet': (
    <>
      <Shadow rx={60} />
      <path d="M62 112 Q46 52 96 30 Q140 14 170 44 Q196 74 180 112 Z" fill="#d99a3e" {...S} />
      <path d="M78 96 Q72 60 102 44" fill="none" stroke="#f0c070" strokeWidth={6} strokeLinecap="round" />
      {[[100, 60], [128, 48], [150, 70], [118, 80], [88, 84], [160, 92], [138, 96]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={3} fill="#b9772a" />
      ))}
      {[[110, 54], [140, 62], [96, 72], [126, 92], [158, 80]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={2} fill="#c2402e" />
      ))}
      <path d="M58 104 L182 104 L172 162 L68 162 Z" fill="#ffffff" {...S} />
      <path d="M60 116 L180 116" stroke="#c94a3a" strokeWidth={8} />
      <path d="M58 104 L182 104 L172 162 L68 162 Z" fill="none" {...S} />
    </>
  ),
  'sausage-sticky-rice': (
    <>
      <Shadow rx={74} />
      <g transform="rotate(-14 120 100)">
        <Skewer x1={20} y1={104} x2={48} y2={104} />
        <rect x={42} y={78} width={160} height={52} rx={26} fill="#f4efe3" {...S} />
        {[[60, 90], [80, 120], [180, 92], [168, 122], [70, 108], [190, 110]].map(([x, y], i) => (
          <ellipse key={i} cx={x} cy={y} rx={3} ry={1.6} fill="#ddd5c2" />
        ))}
        <rect x={56} y={90} width={132} height={28} rx={14} fill="#b5432c" {...S} />
        <path d="M70 97 Q120 92 172 97" fill="none" stroke="#e07a5f" strokeWidth={4} strokeLinecap="round" />
        {[[92, 88], [124, 86], [154, 88]].map(([x, y], i) => (
          <ellipse key={i} cx={x} cy={y} rx={6} ry={4} fill="#fffaf0" {...THIN} />
        ))}
        <path d="M100 124 q8 -6 14 0 M136 124 q8 -6 14 0" fill="none" stroke="#5f9e45" strokeWidth={4} strokeLinecap="round" />
      </g>
    </>
  ),
  'grilled-corn': (
    <>
      <Shadow rx={48} />
      <g transform="rotate(28 120 92)">
        <Skewer x1={120} y1={140} x2={120} y2={176} />
        <rect x={94} y={18} width={52} height={128} rx={26} fill="#f2c63f" {...S} />
        <g fill="#e2a92b">
          {Array.from({ length: 9 }, (_, row) =>
            [0, 1, 2].map((col) => <rect key={`${row}-${col}`} x={101 + col * 13} y={28 + row * 12.5} width={11} height={10} rx={4} />),
          )}
        </g>
        <path d="M100 40 Q120 50 140 38 M98 78 Q120 92 142 78 M100 112 Q120 124 140 112" fill="none" stroke="#8e4a1c" strokeWidth={7} strokeLinecap="round" opacity={0.75} />
        <path d="M104 36 L104 120" stroke="#fff3c0" strokeWidth={4} strokeLinecap="round" opacity={0.7} />
        <rect x={94} y={18} width={52} height={128} rx={26} fill="none" {...S} />
      </g>
    </>
  ),
  'brown-sugar-milk': (
    <Cup liquid="#f6f0e4" straw="#8a5a3a">
      <g fill="none" stroke="#8a4b22" strokeWidth={6} strokeLinecap="round" opacity={0.85}>
        <path d="M88 66 q8 16 -2 34 q-8 18 4 36" />
        <path d="M112 64 q-8 18 4 36 q10 16 -2 34" />
        <path d="M138 66 q8 18 -4 34 q-8 18 4 34" />
        <path d="M154 70 q-6 14 2 28" />
      </g>
      <path d="M90 140 Q120 150 150 140 L150 155 Q120 161 90 155 Z" fill="#a35f2c" opacity={0.8} />
      <Pearls color="#5a2e12" />
    </Cup>
  ),
  'pickled-cabbage': (
    <>
      <Shadow cy={158} rx={60} />
      <g fill="none" strokeLinecap="round">
        <g stroke={O} strokeWidth={7}>
          <path d="M66 98 q20 -26 44 -8 M96 90 q16 -24 40 -6 M124 94 q18 -22 46 -2 M80 84 q26 -12 50 4" />
        </g>
        <g stroke="#dde9a8" strokeWidth={4}>
          <path d="M66 98 q20 -26 44 -8 M124 94 q18 -22 46 -2" />
        </g>
        <g stroke="#c7db86" strokeWidth={4}>
          <path d="M96 90 q16 -24 40 -6 M80 84 q26 -12 50 4" />
        </g>
        <g stroke="#f08a3a" strokeWidth={4}>
          <path d="M88 92 l14 -12 M140 88 l12 -14" />
        </g>
      </g>
      <circle cx={112} cy={80} r={5} fill="none" stroke="#d2412e" strokeWidth={3} />
      <circle cx={150} cy={92} r={4} fill="none" stroke="#d2412e" strokeWidth={3} />
      <path d="M52 100 L188 100 Q182 148 120 152 Q58 148 52 100 Z" fill="#ffffff" {...S} />
      <path d="M60 112 Q120 122 180 112" fill="none" stroke="#6b9bc9" strokeWidth={4} strokeDasharray="8 6" />
    </>
  ),
  'beef-cubes': (
    <>
      <Shadow rx={70} />
      <path d="M150 34 L176 22 L184 36 L158 48 Z" fill="#9aa1a8" {...THIN} />
      <path d="M150 40 q-14 4 -20 16 q10 2 22 -8 q-6 -2 -2 -8 Z" fill="#7fb6f2" {...THIN} />
      <path d="M146 46 q-8 2 -12 8 q6 0 12 -4 Z" fill="#ffd56b" />
      <Cube x={64} y={96} s={26} front="#8c3b26" top="#b0563a" side="#6f2d1c" char="#3a1a10" />
      <Cube x={96} y={92} s={26} front="#8c3b26" top="#b0563a" side="#6f2d1c" char="#3a1a10" />
      <Cube x={128} y={96} s={26} front="#8c3b26" top="#b0563a" side="#6f2d1c" char="#3a1a10" />
      <Cube x={80} y={114} s={26} front="#843622" top="#a95034" side="#692a1a" char="#3a1a10" />
      <Cube x={114} y={114} s={26} front="#843622" top="#a95034" side="#692a1a" char="#3a1a10" />
      <line x1={110} y1={92} x2={104} y2={70} stroke="#e8d3a8" strokeWidth={3} strokeLinecap="round" />
      <path d="M48 132 L192 132 L178 160 L62 160 Z" fill="#e9dcc4" {...S} />
      {[[92, 100], [130, 98], [104, 118], [146, 116]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.6} fill="#fff" />
      ))}
    </>
  ),
  'braised-pork-noodles': (
    <>
      <Steam x={108} y={14} />
      <Bowl rim="#c9503a">
        <ellipse cx={120} cy={100} rx={72} ry={14} fill="#c98a4e" {...S} />
        <g fill="none" stroke="#f2d27a" strokeWidth={4} strokeLinecap="round">
          <path d="M64 100 q10 -8 20 0 t20 0 t20 0 t20 0 t20 0 t16 0" />
          <path d="M74 106 q10 -6 20 0 t20 0 t20 0 t20 0 t18 0" />
        </g>
        <path d="M92 96 Q104 86 120 88 Q132 86 142 96 Q118 102 92 96 Z" fill="#7a3b1e" {...THIN} />
        <path d="M146 96 q10 -18 26 -10 q-6 14 -26 10 Z" fill="#5e9e45" {...THIN} />
        <path d="M150 96 L166 88" stroke="#d8ecc4" strokeWidth={3} strokeLinecap="round" />
      </Bowl>
      <g strokeLinecap="round">
        <line x1={128} y1={94} x2={196} y2={36} stroke={O} strokeWidth={7} />
        <line x1={136} y1={98} x2={204} y2={44} stroke={O} strokeWidth={7} />
        <line x1={128} y1={94} x2={196} y2={36} stroke="#c69a62" strokeWidth={4} />
        <line x1={136} y1={98} x2={204} y2={44} stroke="#c69a62" strokeWidth={4} />
      </g>
      <g fill="none" stroke="#f2d27a" strokeWidth={4} strokeLinecap="round">
        <path d="M160 70 q-4 10 2 18 q4 6 -2 12" />
        <path d="M166 66 q4 12 -2 20 q-4 8 2 14" />
      </g>
    </>
  ),
  'winter-melon-tea': (
    <>
      <Cup liquid="#c98a3e" straw="#3f7d5a">
        {[[100, 72], [128, 78], [112, 92]].map(([x, y], i) => (
          <rect key={i} x={x - 9} y={y - 9} width={18} height={18} rx={4} fill="#ffffff" opacity={0.55} stroke={O} strokeWidth={1.2} />
        ))}
      </Cup>
      <path d="M168 160 L214 160 Q214 120 190 116 Q168 120 168 160 Z" fill="#eaf2d7" {...S} />
      <path d="M168 160 Q168 120 190 116 Q214 120 214 160" fill="none" stroke="#3f7d3a" strokeWidth={6} />
      <path d="M180 146 h4 M194 140 h4 M188 152 h4" stroke="#c8d6a6" strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  'papaya-milk': (
    <>
      <Cup liquid="#f6b183" straw="#e07a5f">
        <path d="M84 74 Q120 82 156 74" fill="none" stroke="#fbd2b2" strokeWidth={4} />
      </Cup>
      <g transform="rotate(-20 46 130)">
        <ellipse cx={46} cy={130} rx={24} ry={32} fill="#b9c94a" {...S} />
        <ellipse cx={46} cy={130} rx={18} ry={26} fill="#f28c3a" />
        <ellipse cx={46} cy={134} rx={8} ry={13} fill="#f7b27a" />
        {[[42, 128], [50, 130], [45, 138], [49, 140], [43, 122]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={2.4} fill={O} />
        ))}
      </g>
    </>
  ),
  'lemon-aiyu': (
    <Cup liquid="#f2e7a2" straw="#d8b23a">
      {[[100, 112], [124, 124], [140, 104], [108, 136], [134, 142], [96, 90], [122, 96]].map(([x, y], i) => (
        <g key={i}>
          <rect x={x - 8} y={y - 7} width={16} height={14} rx={4} fill="#e3b65c" opacity={0.75} stroke={O} strokeWidth={1.2} />
          <rect x={x - 5} y={y - 4} width={4} height={3} rx={1} fill="#fff" opacity={0.6} />
        </g>
      ))}
      <g transform="translate(156 54)">
        <circle r={17} fill="#f5d33f" {...S} />
        <circle r={12} fill="#fbeb94" />
        <path d="M0 -12 V12 M-12 0 H12 M-8.5 -8.5 L8.5 8.5 M8.5 -8.5 L-8.5 8.5" stroke="#f5d33f" strokeWidth={2} />
      </g>
    </Cup>
  ),
};

/* Simple, honest fallbacks for dishes that have no drawing yet. */
const FALLBACK: Record<string, ReactNode> = {
  snack: (
    <>
      <Shadow rx={40} />
      <Skewer x1={120} y1={30} x2={120} y2={168} />
      {[56, 86, 116].map((y, i) => (
        <circle key={i} cx={120} cy={y} r={16} fill="#e5a845" {...S} />
      ))}
    </>
  ),
  'side dish': (
    <>
      <Plate cy={128} rx={70} ry={22} />
      <path d="M86 122 q14 -26 34 -6 q18 -22 34 4 q-34 14 -68 2 Z" fill="#8fbf6a" {...S} />
    </>
  ),
  'main course': (
    <>
      <Steam x={120} y={30} />
      <Bowl>
        <path d="M54 100 Q70 72 120 70 Q170 72 186 100 Z" fill="#f4ecd8" {...S} />
      </Bowl>
    </>
  ),
  drink: <Cup liquid="#d9c7a8" />,
};

export const ILLUSTRATION_KEYS = Object.keys(ART);

export function DishArt({
  illustrationKey,
  category,
  className = '',
}: {
  illustrationKey: string | null | undefined;
  category: string;
  className?: string;
}) {
  const art = (illustrationKey && ART[illustrationKey]) || FALLBACK[category] || FALLBACK.snack;
  return (
    <svg viewBox="0 0 240 180" className={className} aria-hidden="true" focusable="false" data-illustration={illustrationKey ?? `fallback-${category}`}>
      <circle cx={120} cy={92} r={80} fill="var(--tnb-accent-soft)" />
      {art}
    </svg>
  );
}
