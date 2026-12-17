import { expect, test, type Page } from '@playwright/test';

/**
 * Final redesign: shared header, Home section order, cartoon posters,
 * Explore Food market selection, visiting guides and combined filters.
 * Needs a freshly seeded development database (`npm run db:reset`).
 */

async function ids(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((els) => els.map((e) => (e as HTMLElement).innerText.trim()));
}

test.describe('header', () => {
  test('brand left, Home, Food, Price Comparison in the middle, then mode, cart, role, account', async ({ page, isMobile }) => {
    await page.goto('/');
    const main = page.getByRole('navigation', { name: 'Main' });
    const home = isMobile ? page.getByRole('list', { name: 'Main sections' }).getByRole('link', { name: 'Home', exact: true }) : main.getByRole('link', { name: 'Home', exact: true });
    await expect(home).toHaveAttribute('aria-current', 'page');
    await page.goto('/explore');
    const food = isMobile ? page.getByRole('list', { name: 'Main sections' }).getByRole('link', { name: 'Food' }) : main.getByRole('link', { name: 'Food' });
    await expect(food).toHaveAttribute('aria-current', 'page');
    test.skip(isMobile, 'Desktop layout only.');
    const x = async (loc: ReturnType<Page['locator']>) => (await loc.boundingBox())!.x;
    const order = [
      await x(page.getByRole('button', { name: 'Dark theme' })),
      await x(page.getByRole('link', { name: 'Snack plan' }).first()),
      await x(page.getByTestId('role-badge')),
      await x(page.getByRole('link', { name: 'Sign in' }).first()),
    ];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    const nav = (await main.getByRole('list').first().boundingBox())!;
    const width = page.viewportSize()!.width;
    expect(Math.abs(nav.x + nav.width / 2 - width / 2)).toBeLessThan(24);
  });
});

test.describe('Home', () => {
  test('sections follow the brief, with 10 top dishes, the plan, then 5 more and See more', async ({ page }) => {
    await page.goto('/');
    const headings = await ids(page, 'main h2');
    const wanted = ['Browse by category', 'Top Rated Dishes', 'Build a snack plan that fits', 'More to Explore', 'Three night markets', 'Three steps from curious to full'];
    expect(headings.filter((h) => wanted.includes(h))).toEqual(wanted);
    await expect(page.getByRole('list', { name: 'Top rated dishes' }).getByTestId('poster-card')).toHaveCount(10);
    await expect(page.getByRole('list', { name: 'More to explore' }).getByTestId('poster-card')).toHaveCount(5);
    await expect(page.getByText(/First visit to/)).toHaveCount(0);
    await page.getByRole('link', { name: 'See more dishes' }).click();
    await expect(page).toHaveURL(/\/explore$/);
  });

  test('a market card opens Explore Food with that market selected', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /Fengjia Night Market/ }).first().click();
    await expect(page).toHaveURL(/\/explore\?market=2$/);
    await expect(page.locator('#results-title')).toContainText('Fengjia');
    await expect(page.getByRole('button', { name: /Fengjia Night Market selected/ })).toHaveAttribute('aria-pressed', 'true');
  });

  // Round 2: the hero and the market cards are photos now; dish cards stay cartoon posters.
  test('dish cards show cartoon posters, never dish photos', async ({ page }) => {
    for (const path of ['/', '/explore']) {
      await page.goto(path);
      await expect(page.getByTestId('poster-card').first()).toBeVisible();
      await expect(page.locator('main img[src*="/images/dishes/"]')).toHaveCount(0);
      await expect(page.locator('main img.photo-img')).toHaveCount(0);
    }
  });
});

test.describe('Explore Food', () => {
  test('choosing a market filters in place, survives refresh and Back, and All Markets keeps other filters', async ({ page }) => {
    await page.goto('/explore?category=snack');
    await page.getByRole('button', { name: 'Show food from Tunghai Night Market' }).click();
    await expect(page).toHaveURL(/market=1/);
    await expect(page).toHaveURL(/category=snack/);
    await expect(page.locator('#results-title')).toContainText('Tunghai');
    await page.reload();
    await expect(page.getByRole('button', { name: /Tunghai Night Market selected/ })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Show food from all markets' }).click();
    await expect(page).not.toHaveURL(/market=/);
    await expect(page).toHaveURL(/category=snack/);
    await page.goBack();
    await expect(page).toHaveURL(/market=1/);
  });

  test('typing and then picking a market keeps both', async ({ page }) => {
    await page.goto('/explore');
    await page.getByPlaceholder('Search dishes, descriptions, or stall names').fill('tea');
    await page.getByRole('button', { name: 'Show food from Yizhong Street Night Market' }).click();
    await expect(page).toHaveURL(/q=tea/);
    await expect(page).toHaveURL(/market=3/);
  });

  test('keyword, average price, Dessert, ingredients and market match the API', async ({ page }) => {
    const query = 'market=1&category=dessert&min=40&max=300&exclude=8';
    await page.goto(`/explore?${query}`);
    const api = await (await page.request.get(`/api/dishes?${query}&pageSize=20`)).json();
    await expect(page.locator('#results-title')).toContainText(`${api.total} dish`);
    await expect(page.getByRole('radio', { name: 'Dessert' })).toBeChecked();
    for (const d of api.dishes as { dish_name: string }[]) {
      await expect(page.getByRole('link', { name: d.dish_name, exact: true })).toBeVisible();
    }
  });

  test('Dessert shows the dessert dishes', async ({ page }) => {
    await page.goto('/explore?category=dessert');
    await expect(page.getByRole('link', { name: 'Mango Shaved Ice' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Peanut Ice Cream Roll' })).toBeVisible();
  });

  test('the visiting guide opens from its button and closes with Escape', async ({ page }) => {
    await page.goto('/explore');
    const toggle = page.getByRole('button', { name: 'Visiting guide' }).first();
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const guide = page.getByRole('region', { name: /visiting guide/ });
    await expect(guide).toContainText('Getting there');
    await page.keyboard.press('Escape');
    await expect(guide).toHaveCount(0);
  });

  test('hovering a market shows its guide without moving the other cards', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Touch devices use the Visiting guide button.');
    await page.goto('/explore');
    const cards = page.getByRole('list', { name: 'Markets', exact: true }).locator('> li');
    await expect(cards).toHaveCount(4);
    const before = await cards.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    await cards.nth(2).hover();
    await expect(page.getByRole('region', { name: /Fengjia Night Market visiting guide/ })).toBeVisible();
    const after = await cards.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    expect(after).toEqual(before);
  });

  test('five dishes per row at 1280 and 1440 pixels', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Desktop widths only.');
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/explore');
      const list = page.getByRole('list', { name: /Dishes in/ });
      await expect(list.getByTestId('poster-card').nth(5)).toBeVisible();
      // Update 3: the cards fall in one by one; measure once they have landed.
      await list.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => null))));
      const tops = await list.getByTestId('poster-card').evaluateAll((els) => els.slice(0, 6).map((e) => Math.round(e.getBoundingClientRect().top)));
      expect(tops.slice(0, 5).every((t) => t === tops[0])).toBe(true);
      expect(tops[5]).toBeGreaterThan(tops[0]);
    }
  });

  test('old market pages lead to Explore Food', async ({ page }) => {
    await page.goto('/markets');
    await expect(page).toHaveURL(/\/explore$/);
    await page.goto('/markets/2');
    await expect(page).toHaveURL(/\/explore\?market=2$/);
  });
});
