import { describe, expect, it } from 'vitest';
import { homeSelections, soldWhere, storyText, topBadges } from './homeData';
import type { RatedBite, TopDish } from './types';

const bite = (id: number, rank: number, rating = 4): RatedBite => ({
  dish_id: id,
  dish_name: `Dish ${id}`,
  category: 'snack',
  illustration_key: null,
  avg_rating: rating,
  review_count: 5,
  rating_rank: rank,
  avg_price: 60,
  min_price: 50,
  listing_count: 2,
  photo_key: null,
  photo_stall: null,
});

describe('homeSelections', () => {
  it('shows the first ten ranked dishes', () => {
    const bites = Array.from({ length: 14 }, (_, i) => bite(i + 1, i + 1));
    expect(homeSelections(bites, []).top.map((b) => b.dish_id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('fills More to Explore with under-reviewed dishes first, then ranks 11 onward, up to five', () => {
    const bites = Array.from({ length: 14 }, (_, i) => bite(i + 1, i + 1));
    const under = [bite(90, 0), bite(91, 0), bite(92, 0)];
    expect(homeSelections(bites, under).more.map((b) => b.dish_id)).toEqual([90, 91, 92, 11, 12]);
  });

  it('counts dishes after the tenth that tie with it', () => {
    const ranks = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 10, 11];
    const bites = ranks.map((r, i) => bite(i + 1, r));
    const result = homeSelections(bites, []);
    expect(result.tiedOut).toBe(2);
  });

  it('works with fewer than ten ranked dishes', () => {
    const result = homeSelections([bite(1, 1), bite(2, 2)], [bite(3, 0)]);
    expect(result.top).toHaveLength(2);
    expect(result.more.map((b) => b.dish_id)).toEqual([3]);
    expect(result.tiedOut).toBe(0);
  });
});

describe('topBadges', () => {
  const top = (dish_id: number, market_name: string) => ({ dish_id, market_name }) as TopDish;

  it('names one or two markets in full and shortens three', () => {
    const labels = topBadges([
      top(1, 'Fengjia Night Market'),
      top(2, 'Tunghai Night Market'),
      top(2, 'Yizhong Street Night Market'),
      top(3, 'Fengjia Night Market'),
      top(3, 'Tunghai Night Market'),
      top(3, 'Yizhong Street Night Market'),
    ]);
    expect(labels.get(1)).toBe('Top at Fengjia');
    expect(labels.get(2)).toBe('Top at Tunghai and Yizhong');
    expect(labels.get(3)).toBe('Top at Fengjia +2');
  });
});

describe('Top 10 story text (round 2)', () => {
  const story = (extra: Partial<RatedBite>) => storyText({ ...bite(1, 1), ...extra });

  it('reads one sentence per part, counted like Compare, with no doubled full stop', () => {
    expect(story({ description: 'Crispy and hot.', ingredients: ['chicken', 'pepper'], stall_count: 2, market_names: ['Tunghai Night Market', 'Fengjia Night Market'] })).toBe(
      'Crispy and hot. Main ingredients: chicken and pepper. Sold by 2 stalls in Tunghai and Fengjia.',
    );
  });

  it('keeps an ending ellipsis or a closing quote, and ends a bare part with a full stop', () => {
    expect(story({ description: 'Locals call it "the king."', stall_count: 1, market_names: ['Yizhong Street Night Market'] })).toBe(
      'Locals call it "the king." Sold by 1 stall in Yizhong Street.',
    );
    expect(story({ description: 'Sweet, cold, and more…' })).toBe('Sweet, cold, and more…');
    expect(story({ description: 'Sweet and cold' })).toBe('Sweet and cold.');
  });

  it('says nothing about stalls when none sells it now', () => {
    expect(soldWhere({ ...bite(1, 1), stall_count: 0, market_names: [] })).toBe('');
    expect(story({ description: null, ingredients: ['tofu'] })).toBe('Main ingredients: tofu.');
  });
});
