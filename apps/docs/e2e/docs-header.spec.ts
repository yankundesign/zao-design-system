import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// The header's preferences (Dec 14): Seal and Mode use the small control size, and the header
// is one row at every width. On a phone the options keep their names and show a glyph or an icon.

const header = (page: Page) => page.locator('body > header');

const measure = (page: Page) =>
  header(page).evaluate((element) => {
    const tabs = [...element.querySelectorAll<HTMLElement>('[role="radio"]')].map((tab) =>
      tab.getBoundingClientRect(),
    );
    const brand = element.querySelector('a')!.getBoundingClientRect();
    return {
      height: element.getBoundingClientRect().height,
      tabs: tabs.map((box) => [box.width, box.height]),
      // One row: every option shares the brand's vertical band.
      oneRow: tabs.every((box) => box.top < brand.bottom && box.bottom > brand.top),
      sideways: document.documentElement.scrollWidth > window.innerWidth,
    };
  });

for (const width of [1440, 1024, 390, 320]) {
  test(`${width}px: the header is one row with small Seal and Mode switches`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/foundations/space');
    await page.evaluate(() => document.fonts.ready);
    const { height, tabs, oneRow, sideways } = await measure(page);
    expect(oneRow).toBe(true);
    expect(sideways).toBe(false);
    // 28px options in a track that stands as tall as a default control: a 59px header.
    expect(height).toBeLessThanOrEqual(60);
    expect(tabs).toHaveLength(5);
    for (const [tabWidth, tabHeight] of tabs) {
      expect(tabHeight).toBe(28);
      expect(tabWidth).toBeGreaterThanOrEqual(24);
    }
    // Every option keeps its name, shown or not.
    for (const name of ['Ink', 'Azurite']) {
      await expect(
        page.getByRole('radiogroup', { name: 'Seal' }).getByRole('radio', { name, exact: true }),
      ).toBeVisible();
    }
    for (const name of ['System', 'Light', 'Dark']) {
      await expect(
        page.getByRole('radiogroup', { name: 'Mode' }).getByRole('radio', { name, exact: true }),
      ).toBeVisible();
    }
  });
}

test('on a phone the mode icons still switch the mode', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/foundations/space');
  const dark = page.getByRole('radiogroup', { name: 'Mode' }).getByRole('radio', { name: 'Dark' });
  await dark.click();
  await expect(dark).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-zao-mode', 'dark');
});
