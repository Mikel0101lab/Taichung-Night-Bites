import { expect, test, type Page } from '@playwright/test';

/**
 * Price Comparison contract (round 2, eng review D24): what Compare does
 * today must survive the redesign. Written and run green on the old page
 * first. Selectors work on the old native selects and on the new dropdowns,
 * which keep the ids #cmp-dish and #cmp-market.
 * Needs the seeded development database.
 */

interface Opt {
  dish_id: number;
  dish_name: string;
  stall_count: number;
  total_stall_count: number;
}
interface Cmp {
  dish: { dish_id: number; dish_name: string };
  stats: { stall_count: number; listing_count: number; min_price: number; max_price: number; avg_price: number };
  markets: { market_id: number; name: string; stall_count: number }[];
}
interface Mkt {
  market_id: number;
  name: string;
}

const nt = (v: number) => `NT$${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(v)}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const short = (name: string) => name.replace(' Night Market', '');

async function api<T>(page: Page, path: string): Promise<T> {
  return (await page.request.get(`/api${path}`)).json();
}

const isNative = (page: Page, id: string) => page.locator(`#${id}`).evaluate((e) => e.tagName === 'SELECT');

/** Waits for a dropdown's 180ms opening animation (Playwright may scroll the page to reach a moving target). */
const opened = (page: Page, id: string) =>
  page.waitForFunction((boxId) => {
    const popup = document.getElementById(boxId)?.parentElement?.querySelector('.dd-popup');
    return !!popup && getComputedStyle(popup).opacity === '1' && getComputedStyle(popup).transform === 'none';
  }, id);

/** Picks a value in a Compare control: native select or the new dropdown. */
async function choose(page: Page, id: 'cmp-dish' | 'cmp-market', value: string) {
  if (await isNative(page, id)) return void (await page.locator(`#${id}`).selectOption(value));
  await page.locator(`#${id}`).click();
  await opened(page, id);
  await page.locator(`#${id}-opt-${value || 'all'}`).click();
}

/** Option names as a screen reader hears them. */
async function optionNames(page: Page, id: 'cmp-dish' | 'cmp-market') {
  if (await isNative(page, id)) return page.locator(`#${id} option`).allTextContents();
  await page.locator(`#${id}`).click();
  // The box's own list (another box's list may still be fading out).
  const list = page.locator(`[role="listbox"][id="${await page.locator(`#${id}`).getAttribute('aria-controls')}"]`);
  await list.waitFor();
  const names = await list.getByRole('option').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? e.textContent ?? ''));
  await page.keyboard.press('Escape');
  return names;
}

async function selectedLabel(page: Page, id: 'cmp-dish' | 'cmp-market') {
  if (await isNative(page, id)) return page.locator(`#${id}`).evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.textContent ?? '');
  return page.locator(`#${id}`).innerText();
}

const dishHeading = (page: Page, name: string) => page.getByRole('heading', { level: 2, name, exact: true });

/** The innermost box holding the dish heading and the price note. */
const results = (page: Page, name: string) =>
  page
    .locator('div, section')
    .filter({ has: dishHeading(page, name) })
    .filter({ hasText: 'Reviews do not affect prices' })
    .last();

/** Holds a matching request until release() is called. */
async function hold(page: Page, match: (url: URL) => boolean) {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route(match, async (route) => {
    await gate;
    await route.continue().catch(() => {});
  });
  return release;
}

let markets: Mkt[] = [];
test.beforeAll(async ({ request }) => {
  markets = (await (await request.get('/api/markets')).json()).markets;
});

test.describe('Price Comparison contract', () => {
  test('dish and market come from the address and are written back in place', async ({ page }) => {
    const [m1, m2] = markets;
    const cmp = await api<Cmp>(page, `/compare/dishes/5?market=${m2.market_id}`);
    await page.goto(`/compare?dish=5&market=${m2.market_id}`);
    await expect(dishHeading(page, cmp.dish.dish_name)).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: m2.name })).toBeVisible();

    const length = await page.evaluate(() => history.length);
    await choose(page, 'cmp-market', String(m1.market_id));
    await expect(page).toHaveURL(new RegExp(`dish=5`));
    await expect(page).toHaveURL(new RegExp(`market=${m1.market_id}`));
    await expect(page.getByRole('status').filter({ hasText: m1.name })).toBeVisible();
    expect(await page.evaluate(() => history.length)).toBe(length); // replaced, not pushed

    await page.evaluate(() => window.scrollTo(0, 100));
    await choose(page, 'cmp-market', '');
    await expect(page).not.toHaveURL(/market=/);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0); // no jump to the top
  });

  test('with no dish in the address, the first dish sold by more than one stall is shown', async ({ page }) => {
    const { dishes } = await api<{ dishes: Opt[] }>(page, '/compare/dishes');
    const expected = dishes.find((d) => d.total_stall_count > 1) ?? dishes[0];
    await page.goto('/compare');
    await expect(dishHeading(page, expected.dish_name)).toBeVisible();
  });

  test('dish options show stall counts only for the market chosen right now', async ({ page }) => {
    const [m1, m2] = markets;
    await page.goto(`/compare?dish=5&market=${m1.market_id}`);
    await expect.poll(async () => (await optionNames(page, 'cmp-dish')).some((n) => /stall/.test(n))).toBe(true);

    const release = await hold(page, (u) => u.pathname === '/api/compare/dishes' && u.searchParams.get('market') === String(m2.market_id));
    await choose(page, 'cmp-market', String(m2.market_id));
    expect((await optionNames(page, 'cmp-dish')).filter((n) => /stall/.test(n))).toEqual([]);
    release();

    const { dishes } = await api<{ dishes: Opt[] }>(page, `/compare/dishes?market=${m2.market_id}`);
    const sample = dishes.find((d) => d.stall_count > 0)!;
    await expect
      .poll(async () => (await optionNames(page, 'cmp-dish')).find((n) => n.startsWith(sample.dish_name)) ?? '')
      .toContain(plural(sample.stall_count, 'stall'));
  });

  test('a dish that is not listed right now stays selected', async ({ page }) => {
    const cmp = await api<Cmp>(page, '/compare/dishes/5');
    await page.route(
      (u) => u.pathname === '/api/compare/dishes',
      async (route) => {
        try {
          const res = await route.fetch();
          const body = await res.json();
          body.dishes = body.dishes.filter((d: Opt) => d.dish_id !== 5);
          await route.fulfill({ response: res, json: body });
        } catch {
          // dev-mode React aborted this request: nothing to answer
        }
      },
    );
    await page.goto('/compare?dish=5');
    await expect(dishHeading(page, cmp.dish.dish_name)).toBeVisible();
    await expect.poll(() => selectedLabel(page, 'cmp-dish')).toContain('Selected dish (not listed right now)');
  });

  test('while another dish loads, the previous dish never shows', async ({ page }) => {
    const { dishes } = await api<{ dishes: Opt[] }>(page, '/compare/dishes');
    const [a, b] = dishes.filter((d) => d.total_stall_count > 0);
    await page.goto(`/compare?dish=${a.dish_id}`);
    await expect(dishHeading(page, a.dish_name)).toBeVisible();

    const release = await hold(page, (u) => u.pathname === `/api/compare/dishes/${b.dish_id}`);
    await choose(page, 'cmp-dish', String(b.dish_id));
    await expect(dishHeading(page, a.dish_name)).toHaveCount(0);
    release();
    await expect(dishHeading(page, b.dish_name)).toBeVisible();
  });

  test('the status line and the per-market counts match the data', async ({ page }) => {
    for (const market of ['', String(markets[0].market_id)]) {
      const cmp = await api<Cmp>(page, `/compare/dishes/5${market ? `?market=${market}` : ''}`);
      await page.goto(`/compare?dish=5${market ? `&market=${market}` : ''}`);
      const scope = market ? cmp.markets.find((m) => String(m.market_id) === market)!.name : 'All markets';
      const n = cmp.stats.stall_count;
      const line =
        n === 0
          ? market
            ? `No stalls in ${scope} sell this dish right now`
            : 'No stalls sell this dish right now'
          : `${plural(n, 'stall')}${market ? ` in ${scope}` : ' across all markets'}`;
      await expect(page.getByRole('status').filter({ hasText: line })).toBeVisible();

      const items = page.getByRole('list', { name: 'Stalls per market' }).getByRole('listitem');
      await expect(items).toHaveCount(cmp.markets.length);
      for (const [i, m] of cmp.markets.entries()) await expect(items.nth(i)).toContainText(new RegExp(`${short(m.name)}\\D*${m.stall_count}`));
    }
  });

  test('a market without the dish says so and offers all markets', async ({ page }) => {
    const { dishes } = await api<{ dishes: Opt[] }>(page, '/compare/dishes');
    let found: { dish: Opt; market: Cmp['markets'][number] } | undefined;
    for (const dish of dishes) {
      const market = (await api<Cmp>(page, `/compare/dishes/${dish.dish_id}`)).markets.find((m) => m.stall_count === 0);
      if (market) {
        found = { dish, market };
        break;
      }
    }
    expect(found, 'a dish missing from one market').toBeTruthy();
    await page.goto(`/compare?dish=${found!.dish.dish_id}&market=${found!.market.market_id}`);
    await expect(page.getByText(`No stalls in ${found!.market.name} sell this dish right now`)).toBeVisible();
    await page.getByRole('button', { name: 'Compare across all markets' }).click();
    await expect(page).not.toHaveURL(/market=/);
    await expect(page.getByRole('status').filter({ hasText: 'across all markets' })).toBeVisible();
  });

  test('Query C: lowest, highest and mean listing price match the API', async ({ page }) => {
    for (const market of ['', String(markets[1].market_id)]) {
      const cmp = await api<Cmp>(page, `/compare/dishes/5${market ? `?market=${market}` : ''}`);
      expect(cmp.stats.stall_count).toBeGreaterThan(0);
      await page.goto(`/compare?dish=5${market ? `&market=${market}` : ''}`);
      const scope = market ? cmp.markets.find((m) => String(m.market_id) === market)!.name : 'All markets';
      const box = results(page, cmp.dish.dish_name);
      await expect(box).toContainText(nt(cmp.stats.min_price));
      await expect(box).toContainText(nt(cmp.stats.max_price));
      await expect(box).toContainText(nt(cmp.stats.avg_price));
      await expect(box).toContainText(
        `Mean of ${plural(cmp.stats.listing_count, 'listing')} from ${plural(cmp.stats.stall_count, 'stall')} in ${scope}. Reviews do not affect prices.`,
      );
    }
  });

  test('"Open the full dish page" keeps the chosen market', async ({ page }) => {
    const m = markets[1];
    await page.goto(`/compare?dish=5&market=${m.market_id}`);
    await expect(page.getByRole('link', { name: 'Open the full dish page' })).toHaveAttribute('href', `/dishes/5?market=${m.market_id}`);
    await page.goto('/compare?dish=5');
    await expect(page.getByRole('link', { name: 'Open the full dish page' })).toHaveAttribute('href', '/dishes/5');
  });

  test('prices refresh every 10 seconds without a loading flash, and pause in a hidden tab', async ({ page }) => {
    const cmp = await api<Cmp>(page, '/compare/dishes/5');
    await page.clock.install();
    const hits: string[] = [];
    page.on('request', (r) => {
      if (new URL(r.url()).pathname === '/api/compare/dishes/5') hits.push(r.url());
    });
    await page.goto('/compare?dish=5');
    const heading = dishHeading(page, cmp.dish.dish_name);
    await expect(heading).toBeVisible();

    const seen = hits.length;
    await page.clock.fastForward(10_500);
    await expect.poll(() => hits.length).toBeGreaterThan(seen);
    await expect(heading).toBeVisible();
    await expect(page.getByRole('main').locator('[aria-busy="true"]')).toHaveCount(0);

    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const hidden = hits.length;
    await page.clock.fastForward(30_000);
    await page.waitForTimeout(400);
    expect(hits.length).toBe(hidden);
  });

  // Update 3: the finder applies by itself (typed amounts on Enter or leaving the box, the market
  // at once), so there is no "Show dishes" button; the market is a row of radio buttons.
  test('the budget finder starts at NT$40–70 and writes its choices to the address', async ({ page }) => {
    const m = markets[1];
    await page.goto('/compare');
    await expect(page.locator('#bmin')).toHaveValue('40');
    await expect(page.locator('#bmax')).toHaveValue('70');

    const length = await page.evaluate(() => history.length);
    await page.locator('#bmin').fill('40');
    await page.locator('#bmax').fill('80');
    await page.locator('#budget').getByRole('radio', { name: m.name }).check();
    await expect(page).toHaveURL(/bmin=40/);
    await expect(page).toHaveURL(/bmax=80/);
    await expect(page).toHaveURL(new RegExp(`bmarket=${m.market_id}`));
    expect(await page.evaluate(() => history.length)).toBe(length);
    await expect(page.locator('#budget').getByRole('radio', { name: m.name })).toBeChecked();

    const data = await api<{ dishes: { dish_name: string }[] }>(page, `/compare/budget?min=40&max=80&market=${m.market_id}`);
    expect(data.dishes.length).toBeGreaterThan(0);
    const budget = page.locator('#budget');
    await expect(budget).toContainText(`${plural(data.dishes.length, 'dish', 'dishes')} with an average price from NT$40 to NT$80 · ${m.name}`);
    const rows = budget.getByRole('listitem');
    await expect(rows).toHaveCount(data.dishes.length);
    expect(await rows.evaluateAll((els) => els.map((e) => (e as HTMLElement).innerText.split('\n')[0].trim()))).toEqual(data.dishes.map((d) => d.dish_name));
  });
});
