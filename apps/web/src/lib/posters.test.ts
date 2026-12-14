import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ILLUSTRATION_KEYS } from '../components/DishArt';

// Every cartoon name the site (and the admin's "Home-page cartoon" box) offers must have its
// drawing in public/images/posters/, or the dish would show a broken picture.
const posters = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public/images/posters');

describe('dish cartoons', () => {
  it.each(ILLUSTRATION_KEYS)('%s has its SVG drawing', (key) => {
    const file = path.join(posters, `${key}.svg`);
    expect(fs.existsSync(file)).toBe(true);
    const svg = fs.readFileSync(file, 'utf8');
    expect(svg.startsWith('<svg')).toBe(true);
    // The same 240 x 240 canvas as every other dish drawing.
    expect(svg).toContain('viewBox="0 0 240 240"');
  });

  it('Indonesian Red Fried Rice is drawn as red-orange rice with a fried egg and a spoon, no chopsticks', () => {
    const svg = fs.readFileSync(path.join(posters, 'red-fried-rice.svg'), 'utf8');
    expect(svg).toContain('#D9562B'); // the red-orange rice
    expect(svg).toContain('#F2B53A'); // the egg yolk
    // Chopsticks are drawn in this wood colour (poster_kit.py's chopsticks() and the main-course emblem); none here.
    expect(svg).not.toContain('#C98A3F');
  });
});
