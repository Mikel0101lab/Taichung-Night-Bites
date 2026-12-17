import { expect, test, type Page } from '@playwright/test';

/**
 * Round 2: the photo hero, market photos, the Top 10 story panel and the
 * Price Comparison redesign (dropdowns, cards, states). Needs the seeded
 * development database. The plan test registers an account: run it against
 * the demo database only.
 */

async function api<T = any>(page: Page, path: string): Promise<T> {
  return (await page.request.get(`/api${path}`)).json();
}

/** Waits for a dropdown's 180ms opening animation to finish. */
const opened = (page: Page, id: string) =>
  page.waitForFunction((boxId) => {
    const popup = document.getElementById(boxId)?.parentElement?.querySelector('.dd-popup');
    return !!popup && getComputedStyle(popup).opacity === '1' && getComputedStyle(popup).transform === 'none';
  }, id);

const cards = (page: Page) => page.locator('.cmp-offers .offer-card:not(.offer-end)');

/**
 * Rewrites one API response. In dev mode React starts some requests twice and
 * aborts the first, so a request the page already gave up on is ignored.
 */
async function rewrite(page: Page, pathname: string, edit: (body: any) => void) {
  await page.route(
    (u) => u.pathname === pathname,
    async (route) => {
      try {
        const res = await route.fetch();
        const body = await res.json();
        edit(body);
        await route.fulfill({ response: res, json: body });
      } catch {
        // aborted by the page: nothing to answer
      }
    },
  );
}

test.describe('Home (round 2)', () => {
  test('the hero is the fried chicken photo over the blurred market, loaded the fast way', async ({ page }) => {
    await page.goto('/');
    const bg = page.locator('img.hero-bg');
    await expect(bg).toHaveAttribute('fetchpriority', 'high');
    await expect(bg).toHaveAttribute('srcset', /night-market-blur-960\.jpg 960w.*night-market-blur-1920\.jpg 1920w/);
    const chicken = page.locator('img.hero-chicken');
    await expect.poll(() => chicken.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await expect(chicken).toHaveAttribute('data-ready', 'true');
    await expect(chicken).not.toHaveAttribute('fetchpriority', 'high');
  });

  test('a missing chicken photo leaves no broken image; headline and search stay', async ({ page }) => {
    await page.route('**/images/hero/chicken-cutout.webp', (r) => r.abort());
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Find your next favorite bite');
    await expect(page.getByRole('search', { name: 'Search dishes' })).toBeVisible();
    await expect(page.locator('img.hero-chicken')).toHaveCount(0);
  });

  test('market cards show the real photos, and a failed photo falls back to the poster scene', async ({ page }) => {
    await page.route('**/images/markets/fengjia.webp', (r) => r.abort());
    await page.goto('/');
    const tunghai = page.getByRole('link', { name: /Tunghai Night Market/ }).first();
    await tunghai.scrollIntoViewIfNeeded();
    await expect(tunghai.locator('img.market-art')).toHaveAttribute('src', '/images/markets/tunghai.webp');
    await expect(tunghai.locator('img.market-art')).toHaveAttribute('loading', 'lazy');
    const fengjia = page.getByRole('link', { name: /Fengjia Night Market/ }).first();
    await expect(fengjia.locator('img.market-art')).toHaveAttribute('src', /posters\/market-fengjia\.svg/);
  });

  test('Top 10: the story is read with the card, and hovering slides it out without moving the cards', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Touch devices use the About this dish button.');
    const { bites } = await api<{ bites: { dish_id: number; dish_name: string; description: string | null }[] }>(page, '/top-bites');
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const items = page.getByRole('list', { name: 'Top rated dishes' }).locator('> li');
      await expect(items).toHaveCount(10);
      const item = items.nth(1);
      await item.scrollIntoViewIfNeeded();
      const link = item.getByRole('link', { name: bites[1].dish_name, exact: true });
      await expect(link).toHaveAccessibleDescription(new RegExp(bites[1].description!.slice(0, 24).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

      const before = await items.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
      await item.hover();
      const panel = item.locator('.story-panel');
      await expect(panel).toBeVisible();
      await expect(panel.getByRole('link', { name: /Compare prices/ })).toHaveAttribute('href', `/compare?dish=${bites[1].dish_id}`);
      expect(await items.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))).toEqual(before);
      // It may cover the neighbour's photo, never its name (D18).
      const p = (await panel.boundingBox())!;
      const nextName = (await items.nth(2).locator('.poster-title').boundingBox())!;
      expect(p.y + p.height).toBeLessThanOrEqual(nextName.y);

      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
    }
  });

  test('Top 10: the last two columns open their story to the left', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Desktop layout only.');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const item = page.getByRole('list', { name: 'Top rated dishes' }).locator('> li').nth(3);
    await item.scrollIntoViewIfNeeded();
    await item.hover();
    const panel = item.locator('.story-panel');
    await expect(panel).toBeVisible();
    expect((await panel.boundingBox())!.x).toBeLessThan((await item.boundingBox())!.x);
  });

  test('Top 10 below 1024px with a mouse uses the About this dish button, not the panel', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Covered by the phone test.');
    await page.setViewportSize({ width: 800, height: 900 });
    await page.goto('/');
    const item = page.getByRole('list', { name: 'Top rated dishes' }).locator('> li').first();
    await item.scrollIntoViewIfNeeded();
    await item.hover();
    await expect(item.locator('.story-panel')).toBeHidden();
    await expect(item.getByRole('button', { name: /^About / })).toBeVisible();
  });

  test('Top 10 on a phone: About this dish opens the story inside the card', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Phones only.');
    await page.goto('/');
    const item = page.getByRole('list', { name: 'Top rated dishes' }).locator('> li').first();
    const about = item.getByRole('button', { name: /^About / });
    await about.scrollIntoViewIfNeeded();
    const size = (await about.boundingBox())!;
    // Rounded: while the card is still easing in, Chrome can report 43.99997 for a 44 px button.
    expect(Math.round(Math.min(size.width, size.height))).toBeGreaterThanOrEqual(44);
    await about.click();
    await expect(about).toHaveAttribute('aria-expanded', 'true');
    await expect(item.getByText('About this dish')).toBeVisible();
    await expect(item.getByRole('link', { name: /Compare prices/ })).toBeVisible();
    await about.click();
    await expect(about).toHaveAttribute('aria-expanded', 'false');
  });

  // D22 on the page: "Sold by N stalls" must say what Compare says, even when a listing is unavailable.
  test('Top 10: the story read with a card names its ingredients and the stall count Compare shows', async ({ page }) => {
    const { bites } = await api<{ bites: { dish_id: number; dish_name: string; listing_count: number; stall_count: number; ingredients: string[] }[] }>(page, '/top-bites');
    const top = bites.slice(0, 10).filter((b) => b.stall_count > 0 && b.ingredients.length);
    const dish = top.find((b) => b.listing_count !== b.stall_count) ?? top[0];
    const cmp = await api<{ stats: { stall_count: number }; markets: { name: string; stall_count: number }[] }>(page, `/compare/dishes/${dish.dish_id}`);
    const list = new Intl.ListFormat('en', { type: 'conjunction' });
    const esc = (s: string) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const n = cmp.stats.stall_count;
    const where = `Sold by ${n} ${n === 1 ? 'stall' : 'stalls'} in ${list.format(cmp.markets.filter((m) => m.stall_count > 0).map((m) => m.name.replace(' Night Market', '')))}`;
    await page.goto('/');
    const link = page.getByRole('list', { name: 'Top rated dishes' }).getByRole('link', { name: dish.dish_name, exact: true });
    await expect(link).toHaveAccessibleDescription(esc(`Main ingredients: ${list.format(dish.ingredients)}`));
    await expect(link).toHaveAccessibleDescription(esc(where));
  });

  test('Top 10 by keyboard: focus opens the story, Tab reaches its links, Escape returns to the card', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Touch devices use the About this dish button.');
    await page.goto('/');
    const item = page.getByRole('list', { name: 'Top rated dishes' }).locator('> li').first();
    const card = item.locator('.poster-title a');
    const panel = item.locator('.story-panel');
    await card.focus();
    await expect(panel).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(panel.getByRole('link', { name: /^Open the dish page/ })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(card).toBeFocused();
    await expect(panel).toBeHidden();
  });
});

test.describe('Price Comparison (round 2)', () => {
  test('Market box: arrows, Home/End, typeahead, Enter and Escape, with focus back on the box', async ({ page }) => {
    const { markets } = await api<{ markets: { market_id: number; name: string }[] }>(page, '/markets');
    await page.goto('/compare?dish=13');
    await expect(page.locator('.cmp-summary')).toBeVisible();
    const box = page.locator('#cmp-market');
    await box.focus();
    await page.keyboard.press('ArrowDown');
    await expect(box).toHaveAttribute('aria-expanded', 'true');
    await expect(box).toHaveAttribute('aria-activedescendant', 'cmp-market-opt-all');
    await page.keyboard.press('ArrowDown');
    await expect(box).toHaveAttribute('aria-activedescendant', `cmp-market-opt-${markets[0].market_id}`);
    await page.keyboard.press('End');
    await expect(box).toHaveAttribute('aria-activedescendant', `cmp-market-opt-${markets[markets.length - 1].market_id}`);
    await page.keyboard.press('Home');
    await expect(box).toHaveAttribute('aria-activedescendant', 'cmp-market-opt-all');
    await page.keyboard.press('Escape');
    await expect(box).toHaveAttribute('aria-expanded', 'false');
    await expect(box).toBeFocused();
    await expect(page).not.toHaveURL(/market=/);

    const yizhong = markets.find((m) => m.name.startsWith('Yizhong'))!;
    await page.keyboard.type('Yiz');
    await expect(box).toHaveAttribute('aria-activedescendant', `cmp-market-opt-${yizhong.market_id}`);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`market=${yizhong.market_id}`));
    await expect(box).toBeFocused();
    await expect(box).toContainText(yizhong.name);
  });

  test('Dish box: type to filter, Enter picks, and every option says how many stalls', async ({ page }) => {
    const { dishes } = await api<{ dishes: { dish_id: number; dish_name: string; stall_count: number }[] }>(page, '/compare/dishes');
    const matches = dishes.filter((d) => d.dish_name.toLowerCase().includes('braised'));
    await page.goto('/compare?dish=13');
    await expect(page.locator('.cmp-summary')).toBeVisible();
    await page.locator('#cmp-dish').click();
    const search = page.getByRole('combobox', { name: 'Find a dish' });
    await expect(search).toBeFocused();
    await search.fill('braised');
    const options = page.locator('[id^="cmp-dish-opt-"]');
    await expect(options).toHaveCount(matches.length);
    expect(await options.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).toEqual(
      matches.map((d) => `${d.dish_name}, ${d.stall_count} ${d.stall_count === 1 ? 'stall' : 'stalls'}`),
    );
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`dish=${matches[0].dish_id}`));
    await expect(page.locator('#cmp-dish')).toBeFocused();
    await expect(page.getByRole('heading', { level: 2, name: matches[0].dish_name, exact: true })).toBeVisible();
  });

  test('the highlight stays on the same dish when the list refreshes', async ({ page }) => {
    let refreshed = false;
    await rewrite(page, '/api/compare/dishes', (body) => {
      if (refreshed) body.dishes.unshift({ ...body.dishes[0], dish_id: 9999, dish_name: 'Aaa Brand New Dish' });
    });
    await page.clock.install();
    await page.goto('/compare?dish=13');
    await expect(page.locator('.cmp-summary')).toBeVisible();
    await page.locator('#cmp-dish').click();
    await opened(page, 'cmp-dish');
    const search = page.getByRole('combobox', { name: 'Find a dish' });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    const active = await search.getAttribute('aria-activedescendant');
    expect(active).toBeTruthy();
    refreshed = true;
    await page.clock.fastForward(10_500);
    await expect(page.getByRole('option', { name: 'Aaa Brand New Dish' })).toBeVisible();
    await expect(search).toHaveAttribute('aria-activedescendant', active!);
  });

  test('View more shows every stall with focus on the first new one; Show fewer goes back', async ({ page }) => {
    const { offers } = await api<{ offers: { menu_item_id: number }[] }>(page, '/compare/dishes/13');
    expect(offers.length).toBeGreaterThan(3);
    await page.goto('/compare?dish=13');
    await expect(cards(page)).toHaveCount(3);
    await expect(page.locator('.offer-more')).toContainText(`+${offers.length - 3}`);
    await page.getByRole('button', { name: /View more/ }).click();
    await expect(cards(page)).toHaveCount(offers.length);
    await expect(page.locator(`[data-offer="${offers[3].menu_item_id}"] .offer-title a`)).toBeFocused();
    await page.getByRole('button', { name: 'Show fewer stalls' }).click();
    await expect(cards(page)).toHaveCount(3);
    await expect(page.getByRole('button', { name: /View more/ })).toBeFocused();
  });

  // The fake clock stops Motion's exit animations after a jump, so this test only checks the refresh.
  test('View more stays open through a live refresh that changes a price', async ({ page }) => {
    const { offers } = await api<{ offers: { menu_item_id: number; price_ntd: number }[] }>(page, '/compare/dishes/13');
    let refreshed = false;
    await rewrite(page, '/api/compare/dishes/13', (body) => {
      if (refreshed) body.offers[0].price_ntd += 1; // a stall changes its price
    });
    await page.clock.install();
    await page.goto('/compare?dish=13');
    await page.getByRole('button', { name: /View more/ }).click();
    await expect(cards(page)).toHaveCount(offers.length);
    refreshed = true;
    await page.clock.fastForward(10_500);
    await expect(cards(page).first()).toContainText(`NT$${offers[0].price_ntd + 1}`);
    await expect(cards(page)).toHaveCount(offers.length);
    await expect(page.getByRole('button', { name: 'Show fewer stalls' })).toBeVisible();
  });

  test('a dish with three listings or fewer ends with "That’s every stall"', async ({ page }) => {
    const { dishes } = await api<{ dishes: { dish_id: number; total_stall_count: number }[] }>(page, '/compare/dishes');
    let id = 0;
    for (const d of dishes.filter((x) => x.total_stall_count > 0 && x.total_stall_count <= 3)) {
      if ((await api<{ offers: unknown[] }>(page, `/compare/dishes/${d.dish_id}`)).offers.length <= 3) {
        id = d.dish_id;
        break;
      }
    }
    expect(id).toBeGreaterThan(0);
    await page.goto(`/compare?dish=${id}`);
    await expect(page.getByRole('heading', { name: 'That’s every stall' })).toBeVisible();
    await expect(page.getByRole('button', { name: /View more/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Try another market' }).click();
    await expect(page.locator('#cmp-market')).toBeFocused();
    await expect(page.locator('#cmp-market')).toHaveAttribute('aria-expanded', 'true');
  });

  test('chips: every lowest-price tie is marked, and Best rated needs a rating', async ({ page }) => {
    await rewrite(page, '/api/compare/dishes/13', (body) => {
      body.offers = body.offers.slice(0, 3).map((o: object, i: number) => ({ ...o, price_ntd: i < 2 ? 50 : 70, avg_rating: null, review_count: 0 }));
    });
    await page.goto('/compare?dish=13');
    await expect(cards(page)).toHaveCount(3);
    await expect(cards(page).nth(0).getByText('Lowest price')).toBeVisible();
    await expect(cards(page).nth(1).getByText('Lowest price')).toBeVisible();
    await expect(cards(page).nth(2).getByText('Lowest price')).toHaveCount(0);
    await expect(page.getByText('Best rated')).toHaveCount(0);
  });

  test('stall photo, name and Stall details all open the listing', async ({ page }) => {
    const { offers } = await api<{ offers: { menu_item_id: number; stall_name: string }[] }>(page, '/compare/dishes/13');
    await page.goto('/compare?dish=13');
    const card = cards(page).first();
    for (const el of [card.locator('.offer-photo'), card.getByRole('link', { name: offers[0].stall_name, exact: true }), card.getByRole('link', { name: /^Stall details/ })]) {
      await expect(el).toHaveAttribute('href', `/menu-items/${offers[0].menu_item_id}`);
    }
    await card.getByRole('link', { name: /^Stall details/ }).click();
    await expect(page).toHaveURL(new RegExp(`/menu-items/${offers[0].menu_item_id}$`));
  });

  test('errors keep the dish and market and offer a retry', async ({ page }) => {
    let fail = true;
    const maybeFail = async (route: import('@playwright/test').Route) => (fail ? route.fulfill({ status: 500, json: { error: { message: 'Server error' } } }) : route.continue());
    await page.route((u) => u.pathname === '/api/compare/dishes', maybeFail);
    await page.route((u) => u.pathname === '/api/compare/dishes/13', maybeFail);
    await page.goto('/compare?dish=13&market=2');
    await expect(page.getByText('Couldn’t load dishes')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    fail = false;
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.locator('#cmp-dish')).toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.locator('.cmp-summary')).toBeVisible();
    await expect(page).toHaveURL(/dish=13&market=2/);
  });

  test('phones get compact rows that fit four stalls on one screen', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Phones only.');
    await page.goto('/compare?dish=13');
    const rows = page.locator('.cmp-offers > li');
    await expect(rows).toHaveCount(4);
    const heights = await rows.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    expect(heights.reduce((a, b) => a + b, 0)).toBeLessThan(page.viewportSize()!.height);
  });

  test('new controls have 44px targets', async ({ page }) => {
    await page.goto('/compare?dish=13');
    await page.locator('#cmp-market').click();
    await opened(page, 'cmp-market');
    const heights = await page.locator('[id^="cmp-market-opt-"]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    expect(heights.length).toBeGreaterThan(1);
    for (const h of heights) expect(h).toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Escape');
    await page.goto('/explore');
    const guide = page.getByRole('button', { name: 'Visiting guide' }).first();
    expect((await guide.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });

  test('Add to plan on a stall card turns into Remove from plan, and removing works', async ({ page }) => {
    const id = `cmp${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
    await page.goto('/register?next=%2Fplan');
    await page.getByLabel('First name').fill('E2E');
    await page.getByLabel('Last name').fill('Tester');
    await page.getByLabel('Nickname').fill(`e2e_${id}`);
    await page.getByRole('button', { name: 'Continue', exact: true }).click(); // step 2: Login details
    await page.getByLabel('Email').fill(`e2e_${id}@example.test`);
    await page.getByLabel('Password', { exact: true }).fill('E2ePassword123');
    await page.getByRole('button', { name: 'Create User account' }).click();
    await expect(page).toHaveURL(/\/plan$/);
    await page.getByLabel('Or enter your own (NT$)').fill('500');
    await page.getByRole('button', { name: 'Start plan' }).click();

    await page.goto('/compare?dish=13');
    const card = cards(page).first();
    await card.getByRole('button', { name: /Add .* to your snack plan/ }).click();
    const remove = card.getByRole('button', { name: /Remove .* from your snack plan/ });
    await expect(remove).toBeVisible();
    expect((await api<{ lines: unknown[] }>(page, '/cart')).lines).toHaveLength(1);
    await remove.click();
    await expect(card.getByRole('button', { name: /Add .* to your snack plan/ })).toBeVisible();
    expect((await api<{ lines: unknown[] }>(page, '/cart')).lines).toHaveLength(0);
  });

  test('Best rated marks every top-rated tie, and never a lone stall', async ({ page }) => {
    let keep = 3;
    await rewrite(page, '/api/compare/dishes/13', (body) => {
      body.offers = body.offers.slice(0, keep).map((o: object, i: number) => ({ ...o, avg_rating: [4.5, 3.9, 4.5][i], review_count: 6 }));
    });
    await page.goto('/compare?dish=13');
    await expect(cards(page)).toHaveCount(3);
    await expect(cards(page).nth(0).getByText('Best rated')).toBeVisible();
    await expect(cards(page).nth(1).getByText('Best rated')).toHaveCount(0);
    await expect(cards(page).nth(2).getByText('Best rated')).toBeVisible();
    keep = 1;
    await page.reload();
    await expect(cards(page)).toHaveCount(1);
    await expect(page.getByText('Best rated')).toHaveCount(0);
  });

  // Update 3 (replaces D19): a stall card shows the stall's own photo, else its stall front, never the
  // dish's general photo (ref_own 0). Master prompt, Task 2: the summary shows the cartoon, no photo.
  test('a stall card without its own photo shows its stall front, never the repeated reference photo', async ({ page }) => {
    await rewrite(page, '/api/compare/dishes/13', (body) => {
      body.offers = body.offers.slice(0, 2);
      // The dish's general photo, whatever its file is called (replacement photos get new names).
      Object.assign(body.offers[0], { cover_key: null, ref_photo: body.dish.ref_photo, ref_own: 0 });
      Object.assign(body.offers[1], { cover_key: null, ref_photo: null, ref_credit: null, ref_own: 0 });
    });
    await page.goto('/compare?dish=13');
    for (const card of [cards(page).nth(0), cards(page).nth(1)]) {
      await expect(card.locator('.offer-photo .stall-banner')).toBeVisible();
      await expect(card.locator('.offer-photo img')).toHaveCount(0);
      await expect(card.getByText('Reference photo', { exact: true })).toHaveCount(0);
    }
    await expect(page.locator('main img[src*="/images/dishes/"]')).toHaveCount(0);
  });

  // Update 3 follow-up: a stall's listing can have its own reference photo (a different photo of the
  // same dish), so stalls selling one dish show different photos. It is still labelled.
  test('a stall card with its own reference photo shows it, labelled, next to the stall fronts', async ({ page, isMobile }) => {
    let dishPhoto = '';
    await rewrite(page, '/api/compare/dishes/13', (body) => {
      body.offers = body.offers.slice(0, 2);
      dishPhoto = body.dish.ref_photo;
      // popcorn-chicken is simply another photo file the site ships; any file other than the dish's works.
      Object.assign(body.offers[0], { cover_key: null, ref_photo: 'popcorn-chicken', ref_credit: 'Photo: Test, CC0', ref_own: 1 });
      Object.assign(body.offers[1], { cover_key: null, ref_photo: body.dish.ref_photo, ref_own: 0 });
    });
    await page.goto('/compare?dish=13');
    const own = cards(page).nth(0);
    await expect(own.locator('.offer-photo img')).toHaveAttribute('src', /\/images\/dishes\/popcorn-chicken-/);
    // Phone rows have a 72 px thumbnail, so the badge shrinks to a short "Ref. photo" tag there.
    await expect(own.locator('.offer-photo [title^="Reference photo"]')).toHaveCount(1);
    if (isMobile) {
      await expect(own.getByText('Ref. photo', { exact: true })).toBeVisible();
    } else {
      await expect(own.getByText('Reference photo', { exact: true })).toBeVisible();
      await expect(own.getByText('Ref. photo', { exact: true })).toBeHidden();
    }
    await expect(cards(page).nth(1).locator('.offer-photo .stall-banner')).toBeVisible();
    expect(dishPhoto).not.toBe('popcorn-chicken');
    // Only the stall's own photo: the summary shows the dish's cartoon (master prompt, Task 2).
    await expect(page.locator('main img[src*="/images/dishes/"]')).toHaveCount(1);
  });

  test('the Dish box and the summary show the dish poster, and the summary its description', async ({ page }) => {
    const { dish } = await api<{ dish: { description: string; illustration_key: string } }>(page, '/compare/dishes/13');
    await page.goto('/compare?dish=13');
    const summary = page.locator('.cmp-summary');
    await expect(summary).toContainText(dish.description);
    await expect(summary.locator('.cmp-summary-art img[data-illustration]')).toHaveAttribute('data-illustration', dish.illustration_key);
    await expect(page.locator('#cmp-dish img.dd-thumb')).toHaveAttribute('src', `/images/posters/${dish.illustration_key}.svg`);
    // Master prompt, Task 2: the summary shows the cartoon alone, never the dish's photo or its sticker.
    await expect(summary.locator('.cmp-summary-art img[src*="/images/dishes/"]')).toHaveCount(0);
    await expect(summary.locator('.dish-sticker')).toHaveCount(0);
  });

  test('a click outside an open box closes it without choosing', async ({ page }) => {
    await page.goto('/compare?dish=13');
    await expect(page.locator('.cmp-summary')).toBeVisible();
    const box = page.locator('#cmp-market');
    await box.click();
    await opened(page, 'cmp-market');
    await page.getByRole('heading', { level: 1 }).click();
    await expect(box).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(page).not.toHaveURL(/market=/);
  });
});

// Master prompt, Task 2: the dish page hero is the dish's cartoon, large, for every dish; the real
// photos (with their badge and credit) stay on the stall cards under "Where to get it".
test.describe('Dish page hero (master prompt)', () => {
  test('shows the cartoon, with no photo, badge, sticker or credit', async ({ page }) => {
    const { dish, offers } = await api<{ dish: { dish_name: string; illustration_key: string; ref_photo: string | null }; offers: { ref_own?: number }[] }>(page, '/dishes/13');
    expect(dish.ref_photo).toBeTruthy(); // a dish that has a photo, so the test proves it is not shown
    await page.goto('/dishes/13');
    const hero = page.locator('.dish-hero-art');
    await expect(hero).toBeVisible();
    await expect(hero).toHaveAttribute('aria-label', `Illustration of ${dish.dish_name}`);
    const art = hero.locator(`img[data-illustration="${dish.illustration_key}"]`);
    await expect(art).toBeVisible();
    await expect.poll(() => art.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await expect(hero.locator('img')).toHaveCount(1);
    await expect(hero.locator('.dish-sticker')).toHaveCount(0);
    await expect(hero.getByText(/Ref(erence|\.) photo/)).toHaveCount(0);
    await expect(page.getByText('A reference photo of the dish, not from a stall')).toHaveCount(0);
    // The stall cards still show the stalls' own photos.
    const own = offers.filter((o) => Number(o.ref_own) === 1).length;
    if (own) await expect(page.locator('.offer-photo img[src*="/images/dishes/"]').first()).toBeVisible();
  });

  test('a dish without its own drawing shows its category emblem there, never a photo', async ({ page }) => {
    await rewrite(page, '/api/dishes/13', (body) => {
      body.dish.illustration_key = null;
    });
    await page.goto('/dishes/13');
    const hero = page.locator('.dish-hero-art');
    await expect(hero.locator('img.dish-art-fallback')).toBeVisible();
    await expect(hero.locator('img[src*="/images/dishes/"]')).toHaveCount(0);
  });
});

test.describe('round 2 with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('no float, no card scaling and no sliding panel', async ({ page, isMobile }) => {
    await page.goto('/');
    expect(await page.locator('.hero-float').evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
    if (isMobile) return;
    const item = page.getByRole('list', { name: 'Top rated dishes' }).locator('> li').nth(1);
    await item.scrollIntoViewIfNeeded();
    await item.hover();
    await expect(item.locator('.story-panel')).toBeVisible();
    expect(await item.locator('.poster').evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    expect(await item.locator('.story-panel').evaluate((el) => getComputedStyle(el).translate)).toBe('none');
  });
});
