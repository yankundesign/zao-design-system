import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Two readers, linked (Dec 14): pointing at, focusing or picking an agent rule brackets the part
// it governs in the people card, with the focus-brackets drawing as a mark. Rule 01 governs the
// primary Button, rule 02 its label. One at a time; Escape or leaving clears. Paint only.

/** The landing past its sequence, which is one-time per tab session. */
async function open(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem('zao-landing-sequence', 'played'));
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await page.locator('[data-landing-section="readers"]').scrollIntoViewIfNeeded();
}

const readers = (page: Page) => page.locator('[data-landing-section="readers"]');
const rule = (page: Page, index: number) =>
  readers(page).locator('.landing-reader-rule').nth(index);
const save = (page: Page) =>
  readers(page).getByRole('button', { name: 'Save changes', exact: true });
const label = (page: Page) => readers(page).locator('.landing-reader-label');
const caption = (page: Page) => readers(page).locator('[data-landing-reader-caption]');

/** Whether an element's bracket drawing is shown: 1 once drawn, 0 at rest. */
const brackets = (page: Page, part: 'button' | 'label') =>
  (part === 'button' ? save(page) : label(page)).evaluate((element) =>
    Number(getComputedStyle(element, '::after').opacity),
  );

const boxes = (page: Page) =>
  readers(page).evaluate((section) =>
    [
      section,
      ...section.querySelectorAll('button, .landing-reader-label, [data-zao-component="card"]'),
    ].map((element) => {
      const box = element.getBoundingClientRect();
      return [box.left, box.top + scrollY, box.width, box.height].map(
        (value) => Math.round(value * 100) / 100,
      );
    }),
  );

test('pointing at a rule brackets the part it governs, one at a time, and nothing moves', async ({
  page,
}) => {
  await open(page);
  const rest = await boxes(page);
  expect(await brackets(page, 'button')).toBe(0);
  expect(await brackets(page, 'label')).toBe(0);
  await expect(caption(page)).toHaveText('Pick a rule to bracket the part it governs.');

  await rule(page, 0).hover();
  await expect.poll(() => brackets(page, 'button')).toBe(1);
  expect(await brackets(page, 'label')).toBe(0);
  await expect(caption(page)).toHaveText('Rule 01 governs the primary Button.');
  // A mark, not focus: the Button is not focused, and the page's focus has not moved.
  await expect(save(page)).not.toBeFocused();
  expect(await boxes(page)).toEqual(rest);

  await rule(page, 1).hover();
  await expect.poll(() => brackets(page, 'label')).toBe(1);
  await expect.poll(() => brackets(page, 'button')).toBe(0);
  await expect(caption(page)).toHaveText('Rule 02 governs the Button’s label.');
  expect(await boxes(page)).toEqual(rest);

  // Leaving clears.
  await readers(page).getByRole('heading', { name: 'Written for two readers.' }).hover();
  await expect.poll(() => brackets(page, 'label')).toBe(0);
  await expect(caption(page)).toHaveText('Pick a rule to bracket the part it governs.');
});

test('the keyboard reaches each rule, Escape clears, and the rules stay a described list', async ({
  page,
}) => {
  await open(page);
  // To assistive technology the rules are an ordered list of two buttons, each described.
  await expect(readers(page).getByRole('list').getByRole('listitem')).toHaveCount(2);
  for (const index of [0, 1]) {
    const described = await rule(page, index).getAttribute('aria-describedby');
    await expect(page.locator(`[id="${described}"]`)).toContainText('Brackets the');
  }

  await save(page).focus();
  await page.keyboard.press('Tab');
  await expect(rule(page, 0)).toBeFocused();
  await expect.poll(() => brackets(page, 'button')).toBe(1);
  // The rule shows real focus; the Button shows only the mark.
  expect(await rule(page, 0).evaluate((element) => getComputedStyle(element).outlineStyle)).toBe(
    'solid',
  );

  await page.keyboard.press('Tab');
  await expect(rule(page, 1)).toBeFocused();
  await expect.poll(() => brackets(page, 'label')).toBe(1);
  await expect.poll(() => brackets(page, 'button')).toBe(0);

  await page.keyboard.press('Escape');
  await expect.poll(() => brackets(page, 'label')).toBe(0);
  await expect(rule(page, 1)).toBeFocused();

  // Enter picks a rule; leaving the list releases it.
  await page.keyboard.press('Enter');
  await expect(rule(page, 1)).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => brackets(page, 'label')).toBe(1);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(rule(page, 1)).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => brackets(page, 'label')).toBe(0);
});

test('a tap picks a rule and a tap elsewhere releases it', async ({ browser }) => {
  const context = await browser.newContext({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await open(page);
  await rule(page, 0).tap();
  await expect(rule(page, 0)).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => brackets(page, 'button')).toBe(1);
  await rule(page, 1).tap();
  await expect(rule(page, 0)).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => brackets(page, 'label')).toBe(1);
  await expect.poll(() => brackets(page, 'button')).toBe(0);
  await readers(page).getByRole('heading', { name: 'Written for two readers.' }).tap();
  await expect.poll(() => brackets(page, 'label')).toBe(0);
  await context.close();
});

test('with reduced motion the brackets appear at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  // Effectively none: the reduced-motion rules leave at most a nominal duration.
  const durations = await save(page).evaluate((element) =>
    getComputedStyle(element, '::after').transitionDuration.split(',').map(parseFloat),
  );
  expect(Math.max(...durations)).toBeLessThan(0.001);
  await rule(page, 0).hover();
  await expect(rule(page, 0)).toHaveAttribute('data-active', '');
  // No poll: the first frame after the state lands already shows them in full.
  expect(await brackets(page, 'button')).toBe(1);
});

test('forced colors mark the governed part with a system outline', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await open(page);
  await rule(page, 1).hover();
  await expect(rule(page, 1)).toHaveAttribute('data-active', '');
  const outline = await label(page).evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.outlineStyle, style.outlineWidth, getComputedStyle(element, '::after').display];
  });
  expect(outline).toEqual(['solid', '2px', 'none']);
});
