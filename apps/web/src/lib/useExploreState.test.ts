import { describe, expect, it } from 'vitest';
import { DEFAULTS, readFilters, toParams } from './useExploreState';

const read = (search: string) => readFilters(new URLSearchParams(search));

describe('readFilters', () => {
  it('gives the defaults for an empty URL', () => {
    expect(read('')).toEqual(DEFAULTS);
  });

  it('splits the exclude list and skips empty entries', () => {
    expect(read('exclude=').exclude).toEqual([]);
    expect(read('exclude=3,,7,').exclude).toEqual(['3', '7']);
    expect(read('exclude=3%2C7').exclude).toEqual(['3', '7']);
  });

  // Hand-edited links never reach the API with a value it refuses (400); the hook resets an unknown market id later.
  it('cleans values the API would refuse', () => {
    expect(read('market=abc&category=pizza&min=-5&max=abc&sort=cheapest')).toEqual(DEFAULTS);
    expect(read('market=999&min=12.5&max=100000&sort=')).toEqual({ ...DEFAULTS, market: '999', min: '12.5', max: '100000' });
    expect(read('min=100001').min).toBe('');
    expect(read(`q=${'x'.repeat(90)}`).q).toHaveLength(80);
  });
});

describe('toParams', () => {
  it('leaves the URL empty for the defaults and adds the page only after the first', () => {
    expect(toParams(DEFAULTS).toString()).toBe('');
    expect(toParams(DEFAULTS, 0).toString()).toBe('');
    expect(toParams(DEFAULTS, -3).toString()).toBe('');
    expect(toParams(DEFAULTS, 3).toString()).toBe('page=3');
  });

  it('trims the search text and drops a blank one', () => {
    expect(toParams({ ...DEFAULTS, q: '  stinky tofu  ' }).get('q')).toBe('stinky tofu');
    expect(toParams({ ...DEFAULTS, q: '   ' }).has('q')).toBe(false);
  });

  it('restores the same filters from a shared link', () => {
    const f = {
      q: '珍珠奶茶 & tofu',
      market: '2',
      category: 'dessert',
      min: '40',
      max: '120',
      exclude: ['3', '7'],
      sort: 'price_asc',
    };
    const link = toParams(f, 2).toString();
    expect(read(link)).toEqual(f);
    expect(new URLSearchParams(link).get('page')).toBe('2');
  });
});
