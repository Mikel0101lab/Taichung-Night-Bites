import { expect, test, type Page } from '@playwright/test';

/**
 * Critical browser journeys. Needs a freshly seeded development database
 * (`npm run db:reset`). Every account created here is new (unique email),
 * so runs do not depend on each other.
 */
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'NightBites!2026';

async function registerUser(page: Page, tag: string) {
  const id = `${tag}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
  await page.getByLabel('First name').fill('E2E');
  await page.getByLabel('Last name').fill('Tester');
  await page.getByLabel('Nickname').fill(`e2e_${id}`);
  // Sign-up has two steps: About you, then Login details.
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Email').fill(`e2e_${id}@example.test`);
  await page.getByLabel('Password', { exact: true }).fill('E2ePassword123');
  await page.getByRole('button', { name: 'Create User account' }).click();
}

test('guest can browse, filter, compare, and read reviews', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Find your next favorite bite');
  await expect(page.getByRole('heading', { name: 'Top Rated Dishes' })).toBeVisible();

  await page.goto('/explore?market=2&exclude=1');
  await expect(page.locator('#results-title')).toContainText('Fengjia');
  // Peanut-linked dish is excluded, unknown-ingredient dish too.
  await expect(page.getByRole('link', { name: 'Gua Bao' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Grilled Corn' })).toHaveCount(0);

  // Filters survive a refresh.
  await page.reload();
  await expect(page).toHaveURL(/exclude=1/);

  await page.getByRole('link', { name: 'Oyster Omelette' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Oyster Omelette');
  // Update 3: the dish page lists stalls as cards; each opens that stall's version of the dish.
  await page.getByRole('link', { name: /^Stall details/ }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('at');
  await expect(page.getByText('Reviews of this stall’s version')).toBeVisible();

  // Writing a review asks a guest to sign in; browsing never does.
  await page.getByRole('button', { name: 'Write a review' }).click();
  const prompt = page.getByRole('dialog');
  await expect(prompt.getByRole('heading', { name: 'Sign in to share your review.' })).toBeVisible();
  await prompt.getByRole('button', { name: 'Keep browsing' }).click();
  await expect(prompt).toHaveCount(0);
});

test('deep links load directly', async ({ page }) => {
  for (const path of ['/markets/2', '/stalls/1', '/dishes/1?market=1', '/menu-items/1', '/compare?dish=5', '/plan']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
});

test('the old credits page is gone and the footer no longer links to it', async ({ page }) => {
  await page.goto('/credits');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This stall has packed up');
  await expect(page.getByRole('contentinfo').getByRole('link', { name: /credits/i })).toHaveCount(0);
});

test('guests are asked to sign in before planning, and the server agrees', async ({ page }) => {
  const res = await page.request.get('/api/cart');
  expect(res.status()).toBe(401);
  await page.goto('/menu-items/29');
  await page.getByRole('button', { name: /Add .* to your snack plan/ }).first().click();
  const prompt = page.getByRole('dialog');
  await expect(prompt.getByRole('heading', { name: 'Sign in to build your snack plan.' })).toBeVisible();
  await prompt.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/signin\?next=%2Fmenu-items%2F29/);
});

test('register, review, edit, and delete', async ({ page }) => {
  await page.goto('/menu-items/38'); // unrated item
  await expect(page.getByText('No reviews yet').first()).toBeVisible();
  await page.getByRole('button', { name: 'Write a review' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/register\?next=/);
  await registerUser(page, 'rv');

  // Returned to the review form.
  await expect(page).toHaveURL(/menu-items\/38/);
  await page.locator('label').filter({ hasText: '4 stars' }).click();
  await page.getByLabel(/Comment/).fill('Playwright review');
  await page.getByRole('button', { name: 'Post review' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'review was saved' })).toBeVisible();

  // Persists after reload and offers edit instead of a duplicate.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Edit your review' })).toBeVisible();
  await page.getByRole('button', { name: 'Edit your review' }).click();
  await page.locator('label').filter({ hasText: '2 stars' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Your review was updated.')).toBeVisible();

  await page.getByRole('button', { name: 'Edit your review' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete review' }).click();
  await expect(page.getByText('Your review was deleted.')).toBeVisible();
});

test('snack plan keeps the budget arithmetic from the brief', async ({ page }) => {
  await page.goto('/register?next=%2Fplan');
  await registerUser(page, 'pl');
  await expect(page).toHaveURL(/\/plan$/);

  // Budget NT$200, then 120 -> 80 left, 50 -> 30 left, 30 -> 0 left.
  await page.getByLabel('Or enter your own (NT$)').fill('200');
  await page.getByRole('button', { name: 'Start plan' }).click();
  await expect(page.getByText('Your plan is empty')).toBeVisible();

  const add = async (itemId: number, left: string) => {
    await page.goto(`/menu-items/${itemId}`);
    await page.getByRole('button', { name: /Add .* to your snack plan/ }).first().click();
    await expect(page.getByRole('status').filter({ hasText: `${left} left` })).toBeVisible();
  };
  await add(7, 'NT$80'); // Braised Pork Noodles, NT$120
  // Outside Compare, "Add to plan" keeps adding portions and shows the count (Compare contract, item 12).
  await expect(page.getByRole('link', { name: 'In plan ×1' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Add .* to your snack plan/ }).first()).toHaveText(/Add to plan/);
  await add(37, 'NT$30'); // Pepper Bun, NT$50
  await add(34, 'NT$0'); // Taiwanese Pickled Cabbage, NT$30

  // Anything else is now over budget and refused by the server.
  await page.goto('/menu-items/29');
  await page.getByRole('button', { name: /Add .* to your snack plan/ }).first().click();
  await expect(page.getByRole('alert').filter({ hasText: 'no budget left' })).toBeVisible();

  // Removing the NT$50 item leaves NT$50.
  await page.goto('/plan');
  await page.getByRole('button', { name: 'Remove Pepper Bun from your plan' }).click();
  await expect(page.getByRole('button', { name: 'Remove Pepper Bun from your plan' })).toHaveCount(0);
  await expect(page.getByText(/NT\$50( left)?$/).filter({ visible: true }).first()).toBeVisible();
  const cart = await (await page.request.get('/api/cart')).json();
  expect(cart).toMatchObject({ subtotal: 150, remaining: 50, over_budget: false });
});

test('non-admins cannot use the admin area', async ({ page }) => {
  const res = await page.request.get('/api/admin/summary');
  expect(res.status()).toBe(401);
  await page.goto('/signin');
  await page.getByLabel('Email').fill('mei@nightbites.test');
  await page.getByLabel('Password', { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Sign in as User' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/signin'));
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Administrators only' })).toBeVisible();
  await page.goto('/owner');
  await expect(page.getByRole('heading', { name: 'For Stall Owners' })).toBeVisible();
  expect((await page.request.get('/api/owner/overview')).status()).toBe(403);
});

test('guests are sent to sign in from the owner area', async ({ page }) => {
  await page.goto('/owner');
  await expect(page).toHaveURL(/\/signin\?next=%2Fowner/);
});

test('theme choice persists and is applied before the app loads', async ({ page }) => {
  await page.goto('/');
  const before = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.getByRole('button', { name: 'Dark theme' }).click();
  const after = await page.evaluate(() => document.documentElement.dataset.theme);
  expect(after).not.toBe(before);

  // Record the theme the moment <body> is created: theme-init.js in <head>
  // must already have set it, so there is no flash of the wrong theme.
  await page.addInitScript(() => {
    new MutationObserver((_, obs) => {
      if (document.body) {
        (window as unknown as { __firstTheme?: string }).__firstTheme = document.documentElement.dataset.theme;
        obs.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  expect(await page.evaluate(() => (window as unknown as { __firstTheme?: string }).__firstTheme)).toBe(after);
  await expect(page.locator('html')).toHaveAttribute('data-theme', after!);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('content is visible immediately', async ({ page }) => {
    await page.goto('/');
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toBeVisible();
    expect(Number(await h1.evaluate((el) => getComputedStyle(el).opacity))).toBe(1);
  });

  test('travel and scaling are dropped while fades remain', async ({ page }) => {
    await page.goto('/');
    const motion = await page.evaluate(() => ({
      art: getComputedStyle(document.querySelector('.anim-hero-art')!).animationName,
      heading: getComputedStyle(document.querySelector('h1.anim-rise')!).animationName,
      transform: getComputedStyle(document.querySelector('h1.anim-rise')!).transform,
    }));
    expect(motion).toEqual({ art: 'fade-in', heading: 'none', transform: 'none' });
  });
});

test.describe('Night Market Editorial look', () => {
  test('cream and white palette in light theme, warm dark palette in dark theme', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.addInitScript(() => localStorage.removeItem('tnb-theme'));
    await page.goto('/explore');
    const colours = () =>
      page.evaluate(() => {
        const card = [...document.querySelectorAll('.card')].find((el) => el.getBoundingClientRect().width > 0);
        const html = getComputedStyle(document.documentElement).backgroundColor;
        const body = getComputedStyle(document.body).backgroundColor;
        return { page: body === 'rgba(0, 0, 0, 0)' ? html : body, card: card ? getComputedStyle(card).backgroundColor : null };
      });
    await expect(page.locator('.card').filter({ visible: true }).first()).toBeVisible();
    expect(await colours()).toEqual({ page: 'rgb(247, 239, 227)', card: 'rgb(255, 255, 255)' });
    await page.getByRole('button', { name: 'Dark theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect.poll(colours).toEqual({ page: 'rgb(31, 25, 22)', card: 'rgb(43, 35, 31)' });
  });

  // Round 2: the Home hero is the fried chicken photo (brand print removed); the sign-in panel keeps its illustration.
  test('hero photo and sign-in panel illustration load, with real HTML text on top', async ({ page, isMobile }) => {
    await page.goto('/');
    const hero = page.locator('img.anim-hero-art');
    await expect(hero).toHaveAttribute('src', /\/images\/hero\/chicken-cutout\.webp/);
    await expect.poll(() => hero.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Find your next favorite bite');
    await page.goto('/account');
    // The side panel belongs to the wide sign-in layout; phones get the form alone.
    test.skip(isMobile, 'The sign-in illustration panel is shown from 1024px up.');
    const panel = page.locator('img[src*="night-market-review-panel"]');
    await expect(panel).toBeVisible();
    await expect.poll(() => panel.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await expect(page.getByText('so the next newcomer knows where to queue')).toBeVisible();
  });

  test('a listing without its own photo shows a labelled, credited reference photo', async ({ page }) => {
    await page.goto('/compare');
    const res = await page.request.get('/api/offers?max_price=1000&pageSize=48');
    const offer = (await res.json()).offers.find((o: { cover_key: string | null; ref_photo: string | null }) => !o.cover_key && o.ref_photo);
    expect(offer).toBeTruthy();
    await page.goto(`/menu-items/${offer.menu_item_id}`);
    const figure = page.locator('figure').filter({ hasText: 'Reference photo' }).first();
    await expect(figure).toBeVisible();
    // Reference photos come from Wikimedia Commons, and a few listing photos from Flickr.
    await expect(figure).toContainText(/via (Wikimedia Commons|Flickr)/);
    await expect(figure.getByRole('link', { name: /Source/ })).toHaveAttribute('href', /commons\.wikimedia\.org|www\.flickr\.com/);
    const img = figure.locator('img');
    await expect(img).toHaveAttribute('src', new RegExp(`/images/dishes/${offer.ref_photo}-1200\\.webp`));
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  });

  test('the account type is called Stall Owner, never Store owner', async ({ page }) => {
    await page.goto('/account');
    await expect(page.getByText('Stall Owner', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/store owner/i)).toHaveCount(0);
  });
});
