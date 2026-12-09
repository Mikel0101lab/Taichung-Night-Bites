// Render the illustration SVGs (tools/illustrations/draw.py) to the WebP
// files the site serves. Run from the repository root:
//
//   node tools/illustrations/render.mjs
//
// Outputs to apps/web/public/images/illustrations/:
//   night-market-hero-{2400,1600,1200}.webp      2.2:1 wide hero
//   night-market-hero-mobile-{900,600}.webp      portrait crop of the street
//   night-market-review-panel-{1000,700}.webp    sign-in / sign-up panel
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '../../apps/web/public/images/illustrations');
fs.mkdirSync(out, { recursive: true });

async function render(svgFile, name, widths, crop) {
  let svg = fs.readFileSync(path.join(here, svgFile), 'utf8');
  if (crop) {
    // Re-frame the same drawing: a new viewBox shows only part of it.
    svg = svg
      .replace(/viewBox="[^"]*"/, `viewBox="${crop.x} ${crop.y} ${crop.w} ${crop.h}"`)
      .replace(/width="\d+" height="\d+"/, `width="${crop.w}" height="${crop.h}"`);
  }
  for (const w of widths) {
    const file = path.join(out, `${name}-${w}.webp`);
    const info = await sharp(Buffer.from(svg), { density: 144 }).resize({ width: w }).webp({ quality: 82, effort: 5 }).toFile(file);
    console.log(`${path.relative(process.cwd(), file)}  ${info.width}x${info.height}  ${(info.size / 1024).toFixed(0)} KB`);
  }
}

await render('night-market-hero.svg', 'night-market-hero', [2400, 1600, 1200]);
await render('night-market-hero.svg', 'night-market-hero-mobile', [900, 600], { x: 1130, y: 0, w: 860, h: 1000 });
await render('night-market-review-panel.svg', 'night-market-review-panel', [1000, 700]);
