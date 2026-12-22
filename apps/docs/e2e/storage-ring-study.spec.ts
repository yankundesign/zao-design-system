import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const finishes = [
  { name: 'Su light', theme: 'su', mode: 'light' },
  { name: 'Su dark', theme: 'su', mode: 'dark' },
] as const;

async function openRing(page: Page, theme: 'su' = 'su', mode: 'light' | 'dark' = 'light') {
  await page.goto('/components/card');

  await page.getByRole('radio', { name: mode === 'light' ? 'Light' : 'Dark', exact: true }).click();
  await page.addStyleTag({
    content: await readFile(
      new URL('../../../explorations/su-studies/quiet-instrument/style.css', import.meta.url),
      'utf8',
    ),
  });
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('[data-anatomy-kind="card"]')).toHaveAttribute(
    'data-anatomy-ready',
    'true',
  );
  const ring = page.locator('[data-zao-slot="storage-study"]').first();
  await ring.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  // The reading arrives once, growing from zero, when the ring is first seen.
  await expect(ring).not.toHaveAttribute('data-arrival');
  return ring;
}

/** A registered number on the ring's root: the parts drawn so far. */
async function drawnParts(ring: Locator, name: string) {
  return ring.evaluate((node, property) => {
    return Number(getComputedStyle(node).getPropertyValue(property));
  }, `--storage-${name}`);
}

async function coordinates(ring: Locator) {
  return ring
    .locator('[data-zao-slot="storage-mark"]')
    .evaluateAll((marks) =>
      marks.map((mark) => ['x1', 'y1', 'x2', 'y2'].map((name) => mark.getAttribute(name))),
    );
}

async function expectReading(ring: Locator, used: number) {
  await expect(
    ring.getByRole('img', { name: `Storage use at ${used} percent`, exact: true }),
  ).toBeVisible();
  await expect(ring.locator('.figure-mark').getByText(`${used}%`, { exact: true })).toBeVisible();
  await expect(ring.getByText(`${100 - used}% available`, { exact: true })).toBeVisible();
  await expect(ring.locator('[data-zao-slot="storage-mark"][data-state="used"]')).toHaveCount(used);
  await expect(ring.locator('[data-zao-slot="storage-mark"][data-state="available"]')).toHaveCount(
    100 - used,
  );
}

for (const finish of finishes) {
  test(`${finish.name}: inspect and select meaningful storage regions without moving the data`, async ({
    page,
  }) => {
    const ring = await openRing(page, finish.theme, finish.mode);
    const chart = ring.locator('[data-zao-slot="storage-chart"]');
    const originalCoordinates = await coordinates(ring);
    const detail = ring.locator('[data-zao-slot="storage-detail"]');
    await expectReading(ring, 68);
    await expect(ring.getByText('Illustrative data', { exact: true })).toHaveCount(0);
    await expect(ring.getByRole('button', { name: 'Simulate increase', exact: true })).toHaveCount(
      0,
    );
    await expect(ring.getByRole('checkbox', { name: 'Particle feedback' })).toHaveCount(0);

    await chart.hover({ position: { x: 115, y: 64 } });
    await expect(ring).toHaveAttribute('data-inspection', 'used');
    await expect(detail).toHaveText('Used capacity: 68 of 100 parts.');
    await chart.hover({ position: { x: 13, y: 64 } });
    await expect(ring).toHaveAttribute('data-inspection', 'available');
    await expect(detail).toHaveText('Available capacity: 32 of 100 parts.');

    const used = ring.getByRole('button', { name: 'Inspect used capacity', exact: true });
    const available = ring.getByRole('button', { name: 'Inspect available capacity', exact: true });
    await used.focus();
    await expect(used).toBeFocused();
    await expect(ring).toHaveAttribute('data-inspection', 'used');
    await page.keyboard.press('Enter');
    await expect(used).toHaveAttribute('aria-pressed', 'true');
    await expect(ring.getByRole('status')).toHaveText('Selected used capacity: 68%.');
    await page.mouse.move(0, 0);
    await page.getByRole('radio', { name: 'Light', exact: true }).focus();
    await expect(ring).toHaveAttribute('data-inspection', 'used');

    await available.focus();
    await page.keyboard.press('Space');
    await expect(available).toHaveAttribute('aria-pressed', 'true');
    await expect(used).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Escape');
    await expect(available).toBeFocused();
    await expect(available).toHaveAttribute('aria-pressed', 'false');
    await expect(ring).toHaveAttribute('data-inspection', 'none');
    await expect(detail).toHaveText('Total capacity: 100 parts.');
    expect(await coordinates(ring)).toEqual(originalCoordinates);

    for (const control of [used, available]) {
      const box = await control.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(24);
      expect(box!.height).toBeGreaterThanOrEqual(24);
    }
    const accessibility = await new AxeBuilder({ page })
      .include('[data-zao-slot="storage-study"]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    expect(accessibility.violations).toEqual([]);
  });
}

test('inspecting a region never changes the card height, at any width', async ({ page }) => {
  for (const path of ['/components/card', '/charts/ring']) {
    for (const width of [1280, 375, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const rings = page.locator('[data-zao-slot="storage-study"]:visible');
      for (const ring of await rings.all()) {
        await ring.scrollIntoViewIfNeeded();
        const height = () => ring.evaluate((node) => node.getBoundingClientRect().height);
        const resting = await height();
        for (const region of ['used', 'available'] as const) {
          await ring.getByRole('button', { name: `Inspect ${region} capacity` }).hover();
          await expect(ring).toHaveAttribute('data-inspection', region);
          expect(await height()).toBe(resting);
        }
      }
    }
  }
});

test('changing region moves one trace to the other without passing through rest', async ({
  page,
}) => {
  const ring = await openRing(page);
  const used = ring.getByRole('button', { name: 'Inspect used capacity', exact: true });
  const available = ring.getByRole('button', { name: 'Inspect available capacity', exact: true });
  await used.hover();
  await expect.poll(() => drawnParts(ring, 'traced-used')).toBe(68);
  expect(await drawnParts(ring, 'traced-available')).toBe(0);

  await ring.evaluate((node) => {
    const seen: string[] = [];
    Object.assign(window, { seenRegions: seen });
    new MutationObserver(() => seen.push(node.getAttribute('data-inspection')!)).observe(node, {
      attributeFilter: ['data-inspection'],
    });
  });
  const from = (await used.boundingBox())!;
  const to = (await available.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 40 });
  await expect.poll(() => drawnParts(ring, 'traced-available')).toBe(32);
  expect(await drawnParts(ring, 'traced-used')).toBe(0);
  expect(
    await page.evaluate(() => (window as unknown as { seenRegions: string[] }).seenRegions),
  ).toEqual(['available']);
});

test('each trace covers its region exactly, at both ring sizes', async ({ page }) => {
  for (const path of ['/components/card', '/charts/ring']) {
    await page.goto(path);
    const ring = page.locator('[data-zao-slot="storage-study"]').first();
    for (const [region, parts] of [
      ['used', 68],
      ['available', 32],
    ] as const) {
      const trace = ring
        .locator(`[data-zao-slot="storage-inspection-guide"]`)
        .and(page.locator(`[data-region="${region}"]`));
      await ring.getByRole('button', { name: `Inspect ${region} capacity` }).focus();
      await expect.poll(() => drawnParts(ring, `traced-${region}`)).toBe(parts);
      // A non-scaling stroke would measure this dash in screen pixels and stop short.
      await expect(trace).toHaveCSS('vector-effect', 'none');
      await expect(trace).toHaveAttribute('pathLength', `${parts}`);
      const stroke = await trace.evaluate(
        (node) =>
          parseFloat(getComputedStyle(node).strokeWidth) *
          (node as SVGPathElement).getScreenCTM()!.a,
      );
      expect(stroke).toBeCloseTo(1, 2);
    }
  }
});

test('the reading grows from zero once, with the count and the marks in step', async ({ page }) => {
  await page.goto('/charts/ring');
  const ring = page.locator('[data-zao-slot="storage-study"]');
  await expect(ring).not.toHaveAttribute('data-arrival');
  await page.getByRole('button', { name: 'Reload readings', exact: true }).click();
  await expect(ring).toHaveAttribute('data-zao-drawing', '');
  await expect(ring).toHaveAttribute('data-arrival', 'growing');

  /** Hold the arrival at a share of its sweep and read what it shows. */
  const at = (share: number) =>
    ring.evaluate((node, progress) => {
      const arrival = node
        .getAnimations()
        .find((item) => (item as CSSAnimation).animationName === 'storage-arrival')!;
      const { delay, duration } = arrival.effect!.getComputedTiming();
      arrival.pause();
      arrival.currentTime = delay! + Number(duration) * progress;
      const marks = [...node.querySelectorAll<SVGElement>('[data-state="used"]')];
      return {
        count: Number(getComputedStyle(node).getPropertyValue('--storage-count')),
        full: marks.filter((mark) => new DOMMatrix(getComputedStyle(mark).transform).a > 0.999)
          .length,
      };
    }, share);
  expect(await at(0)).toEqual({ count: 0, full: 0 });
  const middle = await at(0.5);
  expect(middle.count).toBeGreaterThan(10);
  expect(middle.count).toBeLessThan(68);
  // The front is six marks deep, so the count always falls inside it.
  expect(middle.count).toBeGreaterThanOrEqual(middle.full);
  expect(middle.count).toBeLessThanOrEqual(middle.full + 7);

  await ring.evaluate((node) => node.getAnimations().forEach((item) => item.play()));
  await expect(ring).not.toHaveAttribute('data-arrival');
  await expectReading(ring, 68);

  // Scrolling away and back does not replay it.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(ring).not.toHaveAttribute('data-arrival');
});

test('a ring out of view waits to be seen before its reading arrives', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 320 });
  await page.goto('/components/card');
  // The drawing above the ring sets its height late, and could push the ring out of view again.
  await expect(page.locator('[data-anatomy-kind="card"]')).toHaveAttribute(
    'data-anatomy-ready',
    'true',
  );
  const ring = page.locator('[data-zao-slot="storage-study"]').first();
  await expect(ring).toHaveAttribute('data-arrival', 'waiting');
  expect(await drawnParts(ring, 'count')).toBe(0);
  // Its written value and its name are true throughout.
  await expect(ring.locator('.storage-reading')).toHaveText('68%');
  await ring.locator('[data-zao-slot="storage-chart"]').scrollIntoViewIfNeeded();
  await expect(ring).not.toHaveAttribute('data-arrival');
  expect(await drawnParts(ring, 'count')).toBe(68);
});

test('reduced motion shows the reading and each trace complete', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const ring = await openRing(page);
  await ring.getByRole('button', { name: 'Inspect available capacity', exact: true }).focus();
  await expect(ring.locator('[data-zao-slot="storage-detail"]')).toHaveText(
    'Available capacity: 32 of 100 parts.',
  );
  expect(await drawnParts(ring, 'count')).toBe(68);
  expect(await drawnParts(ring, 'traced-available')).toBe(32);
  await expect(ring).toHaveCSS('animation-name', 'none');
  await expectReading(ring, 68);
  await expect(ring.locator('[data-zao-slot="storage-mark"]').first()).toHaveCSS(
    'transition-property',
    'none',
  );
  // Global reduced-motion control transitions finish on the next browser frame.
  await expect
    .poll(() => ring.evaluate((node) => node.getAnimations({ subtree: true }).length))
    .toBe(0);
});

test('touch inspection works on a small screen and the guideline is reachable from Card', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 320, height: 800 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  try {
    await page.goto('/components/card');
    await expect(page.locator('[data-anatomy-kind="card"]')).toHaveAttribute(
      'data-anatomy-ready',
      'true',
    );
    // The docs comparison keeps fixed sample widths in its named scroll regions.
    const ring = page.locator('[data-zao-slot="storage-study"]').first();
    const available = ring.getByRole('button', { name: 'Inspect available capacity', exact: true });
    await available.tap();
    await expect(available).toHaveAttribute('aria-pressed', 'true');
    await expect(ring.locator('[data-zao-slot="storage-detail"]')).toHaveText(
      'Available capacity: 32 of 100 parts.',
    );
    expect(await ring.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.getByRole('link', { name: 'Read the data visualization guideline' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Data visualization', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Ring: one share of a whole', exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  } finally {
    await context.close();
  }
});
