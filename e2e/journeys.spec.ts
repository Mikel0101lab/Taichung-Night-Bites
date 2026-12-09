import { expect, test } from '@playwright/test';

const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'NightBites!2026';

test('guest can browse, filter, compare, and read reviews', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('after dark');
  await expect(page.getByText('Top-rated dishes in this market')).toBeVisible();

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
  await page.getByRole('link', { name: /^Details/ }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('at');
  await expect(page.getByText('Reviews of this stall’s version')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in to review' })).toBeVisible();
});

test('deep links load directly', async ({ page }) => {
  for (const path of ['/markets/2', '/stalls/1', '/dishes/1?market=1', '/menu-items/1', '/compare?dish=5']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
});

test('register, review, edit, and delete', async ({ page }) => {
  const id = Date.now().toString(36);
  await page.goto('/menu-items/36'); // unrated item
  await expect(page.getByText('No reviews yet').first()).toBeVisible();
  await page.getByRole('link', { name: 'Create account' }).first().click();

  await page.getByLabel('First name').fill('E2E');
  await page.getByLabel('Last name').fill('Tester');
  await page.getByLabel('Nickname').fill(`e2e_${id}`);
  await page.getByLabel('Email').fill(`e2e_${id}@example.test`);
  await page.getByLabel('Password', { exact: true }).fill('E2ePassword123');
  await page.getByRole('button', { name: 'Create account' }).click();

  // Returned to the review form.
  await expect(page).toHaveURL(/menu-items\/36/);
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

test('non-admins cannot use the admin area', async ({ page }) => {
  const res = await page.request.get('/api/admin/summary');
  expect(res.status()).toBe(401);
  await page.goto('/signin');
  await page.getByLabel('Email').fill('mei@nightbites.test');
  await page.getByLabel('Password', { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/signin'));
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Administrators only' })).toBeVisible();
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('content is visible immediately', async ({ page }) => {
    await page.goto('/');
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toBeVisible();
    expect(Number(await h1.evaluate((el) => getComputedStyle(el).opacity))).toBe(1);
  });
});
