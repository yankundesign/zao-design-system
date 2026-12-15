import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// The landing sequence (docs/plans/2026-11-landing-sequence, WP 5.1). On a desktop with motion
// allowed, `/` opens on Parts across the whole screen, builds the workspace as the reader
// scrolls, holds it, and sets it into the docs page; reduced motion, phones and short windows
// keep the Oct 11 hero (LS10, LS12).

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });

interface Scenes {
  A: number;
  H: number;
  total: number;
}

async function openSequence(page: Page): Promise<Scenes> {
  await page.goto('/');
  await page.locator('[data-landing-sequence][data-ready]').waitFor({ state: 'attached' });
  await page.evaluate(() => document.fonts.ready);
  const { header, total } = await page.evaluate(() => ({
    header: document.querySelector<HTMLElement>('body > header')!.offsetHeight,
    total: document.querySelector<HTMLElement>('.landing-sequence-spacer')!.offsetHeight,
  }));
  const V = 900 - header;
  // LS3: assembly over 1.5 screens, Built held for half a screen, the step back over one.
  expect(total).toBeCloseTo(3 * V, 0);
  return { A: 1.5 * V, H: 0.5 * V, total };
}

/** Scrolls natively and waits for two frames, so the scroll timeline and the state follow. */
async function at(page: Page, top: number) {
  await page.evaluate(async (y) => {
    window.scrollTo(0, y);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, top);
}

const stage = (page: Page) => page.locator('[data-landing-section="hero"] .exploded-stage');
const header = (page: Page) => page.locator('body > header');
const live = (page: Page) => page.locator('.exploded-live [data-landing-window]');

/** What the reader sees at a point: the header or what covers it. */
const topAt = (page: Page, x: number, y: number) =>
  page.evaluate(
    ([px, py]) =>
      document.elementFromPoint(px!, py!)?.closest('body > header') ? 'header' : 'other',
    [x, y],
  );

const headlineTop = (page: Page) =>
  page.locator('#landing-title').evaluate((node) => Math.round(node.getBoundingClientRect().top));

/** A title block reading: the line of its stepped column that shows through the window. */
const reading = (page: Page, row: 'layers' | 'scale') =>
  page
    .locator('.landing-title-window')
    .nth(row === 'layers' ? 0 : 1)
    .evaluate((node) => {
      const strip = node.firstElementChild!;
      const line = node.getBoundingClientRect();
      const index = Math.round(
        (line.top - strip.getBoundingClientRect().top) / Math.max(1, line.height),
      );
      return strip.children[index]?.textContent ?? null;
    });

type Rect = { left: number; top: number; right: number; bottom: number };
const rects = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((nodes) =>
    nodes.map((node) => {
      const { left, top, right, bottom } = node.getBoundingClientRect();
      return { left, top, right, bottom };
    }),
  ) as Promise<Rect[]>;
const meet = (a: Rect, b: Rect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const overflowX = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('opens on Parts across the whole screen, the header covered, with a still mark', async ({
  page,
}) => {
  await openSequence(page);
  await expect(stage(page)).toHaveAttribute('data-pose', 'parts');
  await expect(stage(page)).toHaveAttribute('data-scrub', '');
  // LS1, revised: no header first. It, the nav and the copy wait under the window, inert.
  await expect(header(page)).toHaveAttribute('inert', '');
  expect(await topAt(page, 720, 30)).toBe('other');
  for (const selector of ['.docs-nav-aside', '.landing-hero-copy']) {
    await expect(page.locator(selector)).toHaveAttribute('inert', '');
  }
  await expect(page.locator('.landing-sequence-ground')).toBeVisible();
  const hint = page.locator('.landing-sequence-hint');
  await expect(hint).toHaveText('Scroll to build');
  await expect(hint).toBeInViewport();
  // Dec 14: the roofline stands beside the words, one purlin for each layer, the dot on its eave.
  const roofline = hint.locator('.landing-roofline');
  await expect(roofline).toHaveAttribute('aria-hidden', 'true');
  await expect(roofline.locator('.landing-roofline-node')).toHaveCount(6);
  const [eave] = await rects(page, '.landing-roofline-node');
  const [dot] = await rects(page, '.landing-roofline-dot');
  expect((dot!.left + dot!.right) / 2).toBeCloseTo((eave!.left + eave!.right) / 2, 0);
  expect((dot!.top + dot!.bottom) / 2).toBeCloseTo((eave!.top + eave!.bottom) / 2, 0);
  // The mark is still: nothing on the first screen runs on its own. (Plates further down may run
  // their own arrivals; they replay when they come into view.)
  const running = await page.evaluate(
    () =>
      document.getAnimations().filter((animation) => {
        if (!(animation.timeline instanceof DocumentTimeline)) return false;
        if (animation.playState !== 'running') return false;
        const target = (animation.effect as KeyframeEffect | null)?.target;
        if (!target) return true;
        const box = target.getBoundingClientRect();
        return box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
      }).length,
  );
  expect(running).toBe(0);
  expect(await overflowX(page)).toBeLessThanOrEqual(0);
});

test('the title block names the sheet and reads the build in steps', async ({ page }) => {
  const { A, H } = await openSequence(page);
  const block = page.locator('.landing-title-block');
  await expect(block).toBeInViewport();
  await expect(block.locator('.landing-title-name')).toHaveText('ZAO 造');
  // It repeats the headline as a line of text; the page keeps one heading, the hero's own.
  await expect(block.locator('.landing-title-line')).toHaveText(
    'ZAO is the foundation for how we build.',
  );
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(block.locator('h1, h2, h3')).toHaveCount(0);
  // The stepped figures are a drawing; assistive technology gets one sentence instead.
  await expect(block.locator('.landing-title-readings')).toHaveAttribute('aria-hidden', 'true');
  await expect(block.locator('.sr-only')).toHaveText(/drawn in 6 layers/);

  expect(await reading(page, 'layers')).toBe('0');
  const parts = Number(await reading(page, 'scale'));
  expect(parts).toBeGreaterThan(0.3);
  expect(parts).toBeLessThan(0.9);

  // A reading changes only when a layer lands: between two seatings it holds.
  await at(page, A * 0.33);
  expect(await reading(page, 'layers')).toBe('4');
  await at(page, A * 0.38);
  expect(await reading(page, 'layers')).toBe('4');
  expect(Number(await reading(page, 'scale'))).toBe(parts);
  await at(page, A * 0.52);
  expect(await reading(page, 'layers')).toBe('6');
  // The scale steps at the turn's purlins and reads 1.00 once the window is built.
  await at(page, A * 0.85);
  const turning = Number(await reading(page, 'scale'));
  expect(turning).toBeGreaterThan(parts);
  expect(turning).toBeLessThan(1);
  await at(page, A + H * 0.2);
  expect(await reading(page, 'scale')).toBe('1.00');
  await expect(block).toHaveCSS('opacity', '1');
  // It leaves during the hold, before the window steps back and the header is uncovered.
  await at(page, A + H * 0.75);
  await expect(page.locator('.landing-sequence-head')).toBeHidden();
});

test('tags stand upright in the gutter, clear of every label', async ({ page }) => {
  const { A } = await openSequence(page);
  const tags = await rects(page, '.exploded-tag-body');
  expect(tags).toHaveLength(6);
  await expect(page.locator('.exploded-tag-name')).toHaveText([
    /^00 canvas/,
    /^01 surface/,
    /^02 cards/,
    /^03 controls/,
    /^04 overlay/,
    /^05 focus/,
  ]);
  // Upright, in screen space: the tags are not children of the tilted drawing.
  await expect(page.locator('.exploded-assembly .exploded-tag')).toHaveCount(0);
  // No tag meets another, the title block or the foot.
  for (const [index, tag] of tags.entries()) {
    for (const other of tags.slice(index + 1)) expect(meet(tag, other)).toBe(false);
  }
  const [title] = await rects(page, '.landing-title-block');
  const [mark] = await rects(page, '.landing-sequence-hint');
  for (const tag of tags) {
    expect(meet(tag, title!)).toBe(false);
    expect(meet(tag, mark!)).toBe(false);
  }
  // Every tag ends at or before the drawing's leading edge, so none overprints a part's label.
  const layers = await rects(page, '.exploded-assembly .exploded-layer');
  const edge = Math.min(...layers.map((layer) => layer.left));
  for (const tag of tags) expect(tag.right).toBeLessThanOrEqual(edge + 1);

  // Each tag's mark steps to ink as its layer seats; a seated layer's tag retires for the next.
  const ink = () =>
    page
      .locator('.exploded-tag-ink')
      .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).opacity));
  expect(await ink()).toEqual(['0', '0', '0', '0', '0', '0']);
  await at(page, A * 0.33);
  expect(await ink()).toEqual(['1', '1', '1', '1', '0', '0']);
  // Still clear of one another while they ride down with their layers.
  const riding = (await rects(page, '.exploded-tag-step')).filter((_, index) => index >= 3);
  for (const [index, tag] of riding.entries()) {
    for (const other of riding.slice(index + 1)) expect(meet(tag, other)).toBe(false);
  }
  // The roofline's purlins ink with the same layers, and its dot has climbed from the eave.
  const purlins = await page
    .locator('.landing-roofline-ink')
    .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).opacity));
  expect(purlins).toEqual(['1', '1', '1', '1', '0', '0']);
  const nodes = await rects(page, '.landing-roofline-node');
  const [dot] = await rects(page, '.landing-roofline-dot');
  expect(dot!.left).toBeGreaterThan(nodes[3]!.left - 1);
  expect(dot!.right).toBeLessThan(nodes[4]!.right + 1);
});

test('a narrow desktop keeps the drawing clear of the title block and holds Built still', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/');
  await page.locator('[data-landing-sequence][data-ready]').waitFor({ state: 'attached' });
  await page.evaluate(() => document.fonts.ready);
  await expect(stage(page)).toHaveAttribute('data-tags', 'short');
  const [title] = await rects(page, '.landing-title-block');
  await expect
    .poll(async () => (await rects(page, '.exploded-tag-body')).some((tag) => meet(tag, title!)))
    .toBe(false);
  expect(await overflowX(page)).toBeLessThanOrEqual(0);
  // The stage grows by its tall window when it is built. The sequence runs over its own pixels
  // of scroll, so the growing document does not slide the held window up the screen.
  const total = await page
    .locator('.landing-sequence-spacer')
    .evaluate((node) => (node as HTMLElement).offsetHeight);
  const V = total / 3;
  await at(page, 1.5 * V + 0.25 * V);
  await expect(stage(page)).toHaveAttribute('data-pose', 'built');
  const built = (await page.locator('.landing-sequence-stage').boundingBox())!;
  expect(Math.abs(built.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(built.x)).toBeLessThanOrEqual(1);
});

test('scrolling builds the workspace, holds it full width, then sets it into the page', async ({
  page,
}) => {
  const { A, H, total } = await openSequence(page);

  // Mid-assembly (Dec 14: the layers seat over the first half): still the drawing; the lower
  // gaps have closed, so their tags have retired. The mark stays until the drawing turns.
  await at(page, A * 0.35);
  await expect(stage(page)).toHaveAttribute('data-pose', 'parts');
  await expect(page.locator('.landing-sequence-hint')).toBeVisible();
  // Tags step in opacity, so they run on the compositor with the rest of the drawing.
  const tags = await stage(page)
    .locator('.exploded-tag-step')
    .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).opacity));
  expect(tags[1]).toBe('0');
  expect(tags[5]).toBe('1');
  await at(page, A * 0.7);
  await expect(stage(page)).toHaveAttribute('data-pose', 'parts');
  await expect(page.locator('.landing-sequence-hint')).toBeHidden();

  // Built: the working window across the screen's width (LS4, revised), usable.
  await at(page, A + H * 0.5);
  await expect(stage(page)).toHaveAttribute('data-pose', 'built');
  await expect(live(page)).toBeVisible();
  const built = (await live(page).boundingBox())!;
  expect(built.width).toBeGreaterThan(1300);
  expect(await overflowX(page)).toBeLessThanOrEqual(0);
  const status = page.locator('[data-request-status="REQ-0137"]').first();
  await expect(status).toHaveText('Needs review');
  // The window's bottom waits below the fold while Built fills the width (LS4), so only what
  // is in view is used here; landing.spec.ts covers the rest of the workspace.
  await page.getByRole('button', { name: 'Approve 2 requests' }).click();
  await expect(status).toHaveText('Ready');

  // Dec 14, the step back: whatever the window still overlaps waits at opacity 0, so its edge
  // never slices a nav label, the kicker or the headline mid-glyph.
  for (const share of [0.1, 0.25, 0.4, 0.55, 0.7, 0.85]) {
    await at(page, A + H + (total - A - H) * share);
    const sliced = await page.evaluate(() => {
      const window = document.querySelector('.landing-sequence-stage')!.getBoundingClientRect();
      return ['body > header', '.docs-nav-aside', '.landing-hero-head', '.landing-hero-lede']
        .filter((selector) => {
          const node = document.querySelector(selector);
          if (!node) return false;
          const box = node.getBoundingClientRect();
          const under =
            box.left < window.right &&
            window.left < box.right &&
            box.top < window.bottom &&
            window.top < box.bottom;
          return under && getComputedStyle(node).opacity !== '0';
        })
        .join(', ');
    });
    expect(sliced, `at ${share} of the step back`).toBe('');
  }
  for (const selector of ['body > header', '.docs-nav-aside', '.landing-hero-head']) {
    await at(page, total - 2);
    await expect(page.locator(selector)).toHaveCSS('opacity', '1');
  }

  // Stepping back: the docs are held still around the window, the header uncovered.
  const resting = await headlineTop(page);
  await at(page, A + H + (total - A - H) * 0.6);
  expect(await headlineTop(page)).toBe(resting);
  const headerBottom = (await header(page).boundingBox())!.height;
  expect((await page.locator('.landing-sequence-stage').boundingBox())!.y).toBeGreaterThan(
    headerBottom,
  );

  // Nearly docked, the copy, nav and header are already uncovered, so they are usable: covering
  // follows the window's painted box, not the scroll position.
  await at(page, total - 30);
  for (const selector of ['body > header', '.docs-nav-aside', '.landing-hero-copy']) {
    await expect(page.locator(selector)).not.toHaveAttribute('inert');
  }

  // Docked: the window rests at 1:1 in its slot. The sequence is done for the session: the
  // spacer goes and the scroll moves back by its height in the same frame, so nothing moves.
  await at(page, total);
  await expect(page.locator('.landing-sequence-spacer')).toHaveCount(0);
  await expect(page.locator('[data-landing-sequence]')).toHaveAttribute('data-phase', 'done');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await headlineTop(page)).toBe(resting);
  await expect(stage(page)).toHaveAttribute('data-pose', 'built');
  await expect(header(page)).not.toHaveAttribute('inert');
  await expect(page.locator('.docs-nav-aside')).not.toHaveAttribute('inert');
  await expect(page.locator('.landing-hero-copy')).not.toHaveAttribute('inert');
  const slot = (await page.locator('.landing-sequence-slot').boundingBox())!;
  const workspace = (await page.locator('.landing-sequence-stage').boundingBox())!;
  expect(workspace.x).toBeCloseTo(slot.x, 0);
  expect(workspace.y).toBeCloseTo(slot.y, 0);
  expect(workspace.width).toBeCloseTo(slot.width, 0);
  // The header is on top and can be used: its mode switch is what a pointer reaches.
  const dark = page
    .getByRole('radiogroup', { name: 'Mode' })
    .getByRole('radio', { name: 'Dark', exact: true });
  const point = (await dark.boundingBox())!;
  expect(
    await page.evaluate(
      ([x, y]) => document.elementFromPoint(x!, y!)?.closest('[role="radio"]')?.textContent,
      [point.x + point.width / 2, point.y + point.height / 2],
    ),
  ).toBe('Dark');

  // The page scrolls normally, and scrolling up stops at the docs' top: nothing replays.
  await at(page, 100);
  expect(await headlineTop(page)).toBe(resting - 100);
  await at(page, 0);
  expect(await headlineTop(page)).toBe(resting);
  await expect(stage(page)).toHaveAttribute('data-pose', 'built');
  await expect(header(page)).not.toHaveAttribute('inert');
});

test('once docked, it is done for the session; a new session plays it again', async ({
  page,
  browser,
}) => {
  const { total } = await openSequence(page);
  await at(page, total);
  await expect(page.locator('[data-landing-sequence]')).toHaveAttribute('data-phase', 'done');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.reload();
  await page.locator('[data-landing-sequence][data-ready]').waitFor({ state: 'attached' });
  // From the first visible frame the workspace is the live window, never the drawing's copies.
  expect(
    await page.evaluate(() => {
      const drawing = document.querySelector<HTMLElement>(
        '[data-landing-section="hero"] .exploded-stage',
      )!;
      return [
        drawing.dataset.pose,
        document.querySelectorAll('.exploded-layer[data-layer]').length
          ? getComputedStyle(document.querySelector('.exploded-layer')!).display
          : 'none',
      ];
    }),
  ).toEqual(['built', 'none']);
  await expect(page.locator('[data-landing-sequence]')).toHaveAttribute('data-phase', 'done');
  await expect(page.locator('.landing-sequence-spacer')).toHaveCount(0);
  await expect(stage(page)).toHaveAttribute('data-pose', 'built');
  await expect(header(page)).not.toHaveAttribute('inert');
  await expect(page.getByRole('radiogroup', { name: 'Workspace view' })).toHaveCount(0);

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const fresh = await context.newPage();
  await fresh.goto('/');
  await fresh.locator('[data-landing-sequence][data-ready]').waitFor({ state: 'attached' });
  await expect(fresh.locator('[data-landing-sequence]')).toHaveAttribute('data-phase', 'sequence');
  await expect(fresh.locator('.landing-sequence-spacer')).toHaveCount(1);
  await context.close();
});

test('before docking it reverses, and picking works only at rest', async ({ page }) => {
  const { A, H } = await openSequence(page);
  await at(page, A + H);
  await expect(stage(page)).toHaveAttribute('data-pose', 'built');
  await at(page, 0);
  await expect(stage(page)).toHaveAttribute('data-pose', 'parts');
  await expect(header(page)).toHaveAttribute('inert', '');
  await expect(page.locator('.landing-sequence-hint')).toHaveText('Scroll to build');

  // Pointing at the drawing picks a layer: it rises, the others stay at half strength. Its note
  // appears above the mark and its words, which stay where they were (Nov 12, Dec 14).
  const hintBox = (await page.locator('.landing-sequence-hint').boundingBox())!;
  const box = (await stage(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 20);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
  await expect(stage(page)).toHaveAttribute('data-picking', 'true');
  await expect(page.locator('.landing-sequence-pick')).toHaveText(/^0\d [A-Z]/);
  await expect(page.locator('.landing-sequence-hint')).toHaveText('Scroll to build');
  expect(await page.locator('.landing-sequence-hint').boundingBox()).toEqual(hintBox);
  await expect
    .poll(() =>
      stage(page)
        .locator('.exploded-layer:not([data-picked="true"])')
        .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).opacity)),
    )
    .toEqual(['0.5', '0.5', '0.5', '0.5', '0.5']);
  // Scrolling clears the pick.
  await at(page, 20);
  await expect(stage(page)).toHaveAttribute('data-picking', 'false');
});

test('picking changes only the drawing, never the working window', async ({ page }) => {
  // Nov 12: a pick used to re-render the whole hero, and React re-applied attributes across the
  // working window on every one. Picking now touches the layers and the caption alone.
  await openSequence(page);
  await page.evaluate(() => {
    const target = window as unknown as { windowChanges: number };
    target.windowChanges = 0;
    new MutationObserver((records) => {
      target.windowChanges += records.length;
    }).observe(document.querySelector('.exploded-live')!.firstElementChild!, {
      subtree: true,
      attributes: true,
      childList: true,
      characterData: true,
    });
  });
  const windowChanges = () =>
    page.evaluate(() => (window as unknown as { windowChanges: number }).windowChanges);
  // The window settles on its own first, as the fonts land and the tab marks move.
  let last = -1;
  await expect
    .poll(
      async () => {
        const count = await windowChanges();
        const settled = count === last;
        last = count;
        return settled;
      },
      { intervals: [600], timeout: 10_000 },
    )
    .toBe(true);
  await page.evaluate(() => {
    (window as unknown as { windowChanges: number }).windowChanges = 0;
  });
  const box = (await stage(page).boundingBox())!;
  for (const share of [0.2, 0.4, 0.6, 0.8, 0.5]) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * share, { steps: 3 });
  }
  await expect(stage(page)).toHaveAttribute('data-picking', 'true');
  expect(await windowChanges()).toBe(0);
});

test('scrolling back into Parts reuses the drawn copies', async ({ page }) => {
  // Nov 12: the copies stay laid out through Built and are redrawn while it is idle, so the
  // return to Parts shows them in the same frame instead of cloning the window mid-scroll.
  const { A, H } = await openSequence(page);
  await at(page, A + H * 0.5);
  await expect(stage(page)).toHaveAttribute('data-pose', 'built');
  await expect(stage(page).locator('.exploded-layer').first()).toHaveCSS('opacity', '0');
  await expect(stage(page).locator('.exploded-layer').first()).toHaveCSS('display', 'block');
  // Approving changes the window; the copies catch up while Built is idle.
  await page.getByRole('button', { name: 'Approve 2 requests' }).click();
  const copied = stage(page)
    .locator(
      '.exploded-layer[data-layer="card"] [data-exploded-copy] [data-request-status="REQ-0137"]',
    )
    .first();
  const copyChanges = () =>
    page.evaluate(() => (window as unknown as { copyChanges: number }).copyChanges);
  await page.evaluate(() => {
    const target = window as unknown as { copyChanges: number };
    target.copyChanges = 0;
    for (const host of document.querySelectorAll('.exploded-copy'))
      new MutationObserver((records) => {
        target.copyChanges += records.length;
      }).observe(host, { childList: true });
  });
  await expect(copied).toHaveText('Ready');
  // Wait until the redrawing has settled, then go back.
  let last = -1;
  await expect
    .poll(
      async () => {
        const count = await copyChanges();
        const settled = count === last;
        last = count;
        return settled;
      },
      { intervals: [800], timeout: 10_000 },
    )
    .toBe(true);
  await page.evaluate(() => {
    (window as unknown as { copyChanges: number }).copyChanges = 0;
  });
  await at(page, A * 0.5);
  await expect(stage(page)).toHaveAttribute('data-pose', 'parts');
  await expect(stage(page).locator('.exploded-layer').first()).toHaveCSS('opacity', '1');
  await expect(copied).toHaveText('Ready');
  expect(await copyChanges()).toBe(0);
});

test('never takes over scrolling', async ({ page }) => {
  await openSequence(page);
  await page.evaluate(() => {
    (window as unknown as { prevented: number }).prevented = 0;
    for (const type of ['wheel', 'touchmove', 'keydown']) {
      window.addEventListener(
        type,
        (event) => {
          // Runs after every other listener on the target's path.
          queueMicrotask(() => {
            if (event.defaultPrevented) (window as unknown as { prevented: number }).prevented++;
          });
        },
        { capture: true },
      );
    }
  });
  await page.mouse.move(720, 450);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 120);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(600);
  await page.keyboard.press('PageDown');
  expect(await page.evaluate(() => (window as unknown as { prevented: number }).prevented)).toBe(0);
});

test('reloading mid-sequence renders that scene, and layout never shifts', async ({ page }) => {
  const { A, H } = await openSequence(page);
  await page.evaluate(() => {
    (window as unknown as { shift: number }).shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number })[])
        (window as unknown as { shift: number }).shift += entry.value;
    }).observe({ type: 'layout-shift', buffered: false });
  });
  for (let y = 0; y <= A + H; y += 200) await at(page, y);
  expect(await page.evaluate(() => (window as unknown as { shift: number }).shift)).toBeLessThan(
    0.01,
  );
  await page.reload();
  await page.locator('[data-landing-sequence][data-ready]').waitFor({ state: 'attached' });
  const scroll = await page.evaluate(() => window.scrollY);
  await expect(stage(page)).toHaveAttribute('data-pose', scroll >= A ? 'built' : 'parts');
});

test('focus starts on the drawing, never under the window', async ({ page }) => {
  await openSequence(page);
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('group', { name: 'North workspace, taken apart into six layers' }),
  ).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('.landing-sequence-pick')).toHaveText(
    '00 Canvas: the ground every part stands on.',
  );
  await expect(page.locator('.landing-sequence-hint')).toHaveText('Scroll to build');
});

for (const [name, options] of [
  ['reduced motion', { reducedMotion: 'reduce' as const, viewport: { width: 1440, height: 900 } }],
  [
    'a short window',
    { reducedMotion: 'no-preference' as const, viewport: { width: 1280, height: 600 } },
  ],
  ['a phone', { reducedMotion: 'no-preference' as const, viewport: { width: 375, height: 812 } }],
] as const) {
  test.describe(name, () => {
    test.use(options);

    test('keeps the Oct 11 hero with its Parts/Built switch', async ({ page }) => {
      await page.goto('/');
      await page.locator('[data-landing-sequence][data-ready]').waitFor({ state: 'attached' });
      await expect(page.locator('.landing-sequence-spacer')).toHaveCount(0);
      await expect(header(page)).not.toHaveAttribute('inert');
      await expect(page.locator('#landing-title')).toBeVisible();
      const radios = page.getByRole('radiogroup', { name: 'Workspace view' });
      await radios.getByRole('radio', { name: 'Built' }).click();
      await expect(stage(page)).toHaveAttribute('data-pose', 'built');
      expect(await overflowX(page)).toBeLessThanOrEqual(0);
    });
  });
}

for (const mode of ['light', 'dark'] as const) {
  test(`${mode}: axe finds no violations at Parts and when docked`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: mode });
    const { total } = await openSequence(page);
    await expect(page.locator('[data-landing]')).toHaveAttribute('data-zao-mode', mode);
    expect((await new AxeBuilder({ page }).include('main').analyze()).violations).toEqual([]);
    await at(page, total);
    await expect(page.locator('[data-landing-sequence]')).toHaveAttribute('data-phase', 'done');
    expect((await new AxeBuilder({ page }).include('main').analyze()).violations).toEqual([]);
  });
}
