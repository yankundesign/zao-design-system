import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// An address with no page keeps the docs frame (Dec 14): the header, the nav and one way on.

test('an unknown address answers 404 inside the docs frame', async ({ page }) => {
  const response = await page.goto('/no-such-page');
  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle('No page at this address · ZAO');
  await expect(
    page.getByRole('heading', { level: 1, name: 'No page at this address' }),
  ).toBeVisible();
  await expect(page.getByText('Check the address, or start from the overview.')).toBeVisible();
  // The frame: the header, and the same nav as every docs page.
  await expect(page.locator('body > header').getByRole('link', { name: 'ZAO 造' })).toBeVisible();
  await expect(
    page.locator('.docs-nav-desktop').getByRole('link', { name: 'Button', exact: true }),
  ).toBeVisible();

  const link = page.getByRole('main').getByRole('link', { name: 'Open the overview' });
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(24);
  await page.keyboard.press('Tab');
  await link.focus();
  await link.press('Enter');
  await expect(page).toHaveURL(/\/$/);
});

for (const mode of ['light', 'dark'] as const) {
  test(`the 404 has no accessibility violations in ${mode}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: mode });
    await page.goto('/no-such-page');
    await page.evaluate(() => document.fonts.ready);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}

test('a phone keeps the 404 in one column with no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/no-such-page');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
