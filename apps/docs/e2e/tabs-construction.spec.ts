import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { smallSeat } from './construction-values';

async function openTabs(page: Page, theme: 'su' = 'su', mode: 'light' | 'dark' = 'light') {
  await page.goto('/components/tabs');
  await page
    .getByRole('radiogroup', { name: 'Mode' })
    .getByRole('radio', {
      name: mode === 'light' ? 'Light' : 'Dark',
    })
    .click();
  const css = await readFile(
    new URL('../../../explorations/su-studies/quiet-instrument/style.css', import.meta.url),
    'utf8',
  );
  await page.addStyleTag({ content: css });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await expect(page.locator('[data-anatomy-kind="tabs"]')).toHaveAttribute(
    'data-anatomy-ready',
    'true',
  );
  return page.locator('[data-zao-specimen="tabs"]').first();
}

async function settle(element: Locator) {
  await element.evaluate(async (node) => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await Promise.all(
      node
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished.catch(() => undefined)),
    );
  });
}

async function bounds(element: Locator) {
  const box = await element.boundingBox();
  expect(box).not.toBeNull();
  return box!;
}

for (const finish of [
  { theme: 'su', mode: 'light' },
  { theme: 'su', mode: 'dark' },
] as const) {
  test(`${finish.theme} ${finish.mode}: centered ruler feedback keeps targets and selection steady`, async ({
    page,
  }) => {
    const preview = await openTabs(page, finish.theme, finish.mode);
    const list = preview.getByRole('tablist', { name: 'Workspace views' });
    const overview = list.getByRole('tab', { name: 'Overview' });
    const activity = list.getByRole('tab', { name: 'Activity' });
    const line = list.locator('[data-zao-slot="selection-line"]');
    const rail = list.locator(':scope > [data-zao-slot="rail"]');
    await list.scrollIntoViewIfNeeded();
    await settle(list);
    const rest = await bounds(overview);
    const marker = await bounds(line);
    const guide = await bounds(rail);
    expect(marker.height).toBe(2);
    expect(marker.y + marker.height / 2).toBeCloseTo(guide.y + guide.height / 2, 2);
    expect(marker.x + marker.width / 2).toBeCloseTo(rest.x + rest.width / 2, 2);

    await activity.hover();
    await settle(list);
    expect(await bounds(line)).toEqual(marker);
    expect((await bounds(activity.locator('[data-zao-slot="tick"]'))).height).toBe(8);
    await expect(overview).toHaveAttribute('aria-selected', 'true');

    await overview.hover();
    await page.mouse.down();
    await settle(list);
    const pressed = await bounds(line);
    expect(pressed.height).toBe(1);
    expect(pressed.y + pressed.height / 2).toBeCloseTo(guide.y + guide.height / 2, 2);
    expect(await bounds(overview)).toEqual(rest);
    await page.mouse.up();

    await activity.click();
    await settle(list);
    const active = await bounds(activity);
    const moved = await bounds(line);
    expect(moved.x + moved.width / 2).toBeCloseTo(active.x + active.width / 2, 2);
    expect(moved.y + moved.height / 2).toBeCloseTo(guide.y + guide.height / 2, 2);
    await expect(preview.getByRole('tabpanel', { name: 'Activity', exact: true })).toContainText(
      'Recent activity',
    );
  });
}

test('the primary selection ends in two fishtails and the rail marks each tab boundary', async ({
  page,
}) => {
  // Oct 15, top nav A: 鱼尾 fishtails in the selection's seal, notches facing the tab.
  const preview = await openTabs(page);
  const list = preview.getByRole('tablist', { name: 'Workspace views' });
  await list.scrollIntoViewIfNeeded();
  await settle(list);
  const reading = await list.evaluate((node) => {
    const indicator = node.querySelector<HTMLElement>(':scope > [data-zao-slot="indicator"]')!;
    const line = indicator.querySelector<HTMLElement>('[data-zao-slot="selection-line"]')!;
    const ends = (['::before', '::after'] as const).map((pseudo) => {
      const css = getComputedStyle(indicator, pseudo);
      return {
        content: css.content,
        width: css.width,
        height: css.height,
        color: css.backgroundColor,
        clip: css.clipPath,
      };
    });
    return {
      ends,
      ink: getComputedStyle(line).backgroundColor,
      tabs: node.querySelectorAll(':scope > [data-zao-slot="tab"]').length,
      marks: node.querySelectorAll(':scope > [data-zao-slot="rail"] > [data-zao-slot="graduation"]')
        .length,
    };
  });
  for (const end of reading.ends) {
    expect(end.content).not.toBe('none');
    expect(end.width).toBe('6px');
    expect(end.height).toBe('8px');
    expect(end.color).toBe(reading.ink);
    expect(end.clip).toContain('polygon');
  }
  expect(reading.ends[0]!.clip, 'the two notches face each other').not.toBe(reading.ends[1]!.clip);
  expect(reading.marks).toBe(reading.tabs - 1);
});

test('a focused tab keeps its outline inside its own cell, clear of the rail and the face edge', async ({
  page,
}) => {
  const preview = await openTabs(page);
  const outline = (tab: Locator) =>
    tab.evaluate((node) => {
      const style = getComputedStyle(node);
      const box = node.getBoundingClientRect();
      // A negative offset moves the outline in; its stroke is drawn outward from there.
      const inset = -parseFloat(style.outlineOffset) - parseFloat(style.outlineWidth);
      return {
        style: style.outlineStyle,
        width: parseFloat(style.outlineWidth),
        offset: parseFloat(style.outlineOffset),
        fen: parseFloat(style.getPropertyValue('--zao-space-1')),
        outer: {
          left: box.left + inset,
          top: box.top + inset,
          right: box.right - inset,
          bottom: box.bottom - inset,
        },
      };
    });

  // Primary: the outline ends above the rail, so no tick, fishtail or guide runs through it.
  const primary = preview.getByRole('tablist', { name: 'Workspace views' });
  const overview = primary.getByRole('tab', { name: 'Overview' });
  const activity = primary.getByRole('tab', { name: 'Activity' });
  await primary.scrollIntoViewIfNeeded();
  await overview.focus();
  await page.keyboard.press('ArrowRight');
  await expect(activity).toBeFocused();
  await settle(primary);
  const target = await bounds(activity);
  const reading = await outline(activity);
  expect(reading.style).toBe('solid');
  expect(reading.width).toBe(2);
  expect(reading.offset).toBe(-reading.fen);
  const rail = await bounds(primary.locator(':scope > [data-zao-slot="rail"]'));
  const tick = await bounds(activity.locator('[data-zao-slot="tick"]'));
  expect(reading.outer.bottom).toBeLessThan(rail.y);
  expect(reading.outer.bottom).toBeLessThan(tick.y);
  expect(reading.outer.top).toBeGreaterThan(target.y);
  // The outline is paint: the native target does not move or resize under focus.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  expect(await bounds(activity)).toEqual(target);

  // Secondary: the outline sits inside the sliding face instead of boxing it over its planes.
  // Arrowing selected Activity; return to Overview, whose panel holds the secondary tabs.
  await overview.click();
  await page.mouse.move(0, 0);
  const secondary = preview.getByRole('tablist', { name: 'Overview views' });
  const summary = secondary.getByRole('tab').first();
  const members = secondary.getByRole('tab', { name: 'Members' });
  await expect(secondary).toBeVisible();
  await summary.focus();
  await page.keyboard.press('ArrowRight');
  await expect(members).toBeFocused();
  await settle(secondary);
  const face = await bounds(secondary.locator(':scope > [data-zao-slot="indicator"]'));
  const inner = await outline(members);
  expect(inner.offset).toBe(-inner.fen);
  expect(inner.outer.left).toBeGreaterThan(face.x);
  expect(inner.outer.top).toBeGreaterThan(face.y);
  expect(inner.outer.right).toBeLessThan(face.x + face.width);
  expect(inner.outer.bottom).toBeLessThan(face.y + face.height);
});

test('secondary tabs retain nested selection and seat only the decorative face on keyboard press', async ({
  page,
}) => {
  const preview = await openTabs(page);
  const secondary = preview.getByRole('tablist', { name: 'Overview views' });
  const members = secondary.getByRole('tab', { name: 'Members' });
  const indicator = secondary.locator(':scope > [data-zao-slot="indicator"]');
  await expect(
    secondary.locator('[data-zao-slot="rail"], [data-zao-slot="selection-line"]'),
  ).toHaveCount(0);
  await members.click();
  await members.focus();
  await settle(secondary);
  const target = await bounds(members);
  const face = await bounds(indicator);
  for (const key of ['x', 'y', 'width', 'height'] as const) {
    expect(face[key]).toBeCloseTo(target[key], 2);
  }
  await page.keyboard.down('Space');
  await settle(secondary);
  // The face seats onto its base, a small rest depth back along the axis.
  expect((await bounds(indicator)).y).toBeCloseTo(face.y + smallSeat, 2);
  expect(await bounds(members)).toEqual(target);
  await expect(members).toBeFocused();
  await page.keyboard.up('Space');
  await settle(secondary);
  expect(await bounds(indicator)).toEqual(face);

  const primary = preview.getByRole('tablist', { name: 'Workspace views' });
  await primary.getByRole('tab', { name: 'Activity' }).click();
  await expect(secondary).toBeHidden();
  await primary.getByRole('tab', { name: 'Overview' }).click();
  await expect(members).toHaveAttribute('aria-selected', 'true');
  await expect(preview.getByRole('tabpanel', { name: 'Members 12' })).toContainText(
    'Workspace members',
  );
});

test('vertical manual navigation, RTL, and narrow strips preserve access and marker alignment', async ({
  page,
}) => {
  const preview = await openTabs(page);
  const vertical = page.getByRole('tablist', { name: 'Account sections' });
  const profile = vertical.getByRole('tab', { name: 'Profile' });
  const security = vertical.getByRole('tab', { name: 'Security' });
  await vertical.scrollIntoViewIfNeeded();
  await profile.focus();
  await page.keyboard.press('ArrowDown');
  await expect(security).toBeFocused();
  await expect(profile).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Enter');
  await expect(security).toHaveAttribute('aria-selected', 'true');
  await settle(vertical);
  const vLine = await bounds(vertical.locator('[data-zao-slot="selection-line"]'));
  const vRail = await bounds(vertical.locator(':scope > [data-zao-slot="rail"]'));
  expect(vLine.x + vLine.width / 2).toBeCloseTo(vRail.x + vRail.width / 2, 2);

  await preview.evaluate((node) => node.setAttribute('dir', 'rtl'));
  const primary = preview.getByRole('tablist', { name: 'Workspace views' });
  const overview = primary.getByRole('tab', { name: 'Overview' });
  const activity = primary.getByRole('tab', { name: 'Activity' });
  await overview.focus();
  await activity.click();
  await expect(activity).toBeFocused();
  await expect(activity).toHaveAttribute('aria-selected', 'true');
  await settle(primary);
  const marker = await bounds(primary.locator('[data-zao-slot="selection-line"]'));
  const active = await bounds(activity);
  expect(marker.x + marker.width / 2).toBeCloseTo(active.x + active.width / 2, 2);

  await preview.evaluate((node) => node.removeAttribute('dir'));
  await page.setViewportSize({ width: 320, height: 800 });
  await overview.focus();
  await page.keyboard.press('End');
  const archive = primary.getByRole('tab', { name: 'Archive' });
  await expect(archive).toBeFocused();
  const viewport = primary.locator('..');
  const view = await bounds(viewport);
  const last = await bounds(archive);
  expect(last.x).toBeGreaterThanOrEqual(view.x);
  expect(last.x + last.width).toBeLessThanOrEqual(view.x + view.width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('reduced motion changes selection immediately, and secondary grids follow the selected row', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const preview = await openTabs(page);
  const primary = preview.getByRole('tablist', { name: 'Workspace views' });
  await primary.getByRole('tab', { name: 'Permissions' }).click();
  const durations = await primary
    .locator(
      '[data-zao-slot="indicator"], [data-zao-slot="selection-line"], [data-zao-slot="tick"]',
    )
    .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).transitionDuration));
  expect(
    durations.every((value) => value.split(',').every((part) => parseFloat(part) <= 0.00001)),
  ).toBe(true);

  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/components/card');
  await expect(page.locator('[data-anatomy-kind="card"]')).toHaveAttribute(
    'data-anatomy-ready',
    'true',
  );
  const layouts = page.getByRole('tablist', { name: 'Card layout' });
  const media = layouts.getByRole('tab', { name: 'Media' });
  await media.click();
  await settle(layouts);
  const face = await bounds(layouts.locator(':scope > [data-zao-slot="indicator"]'));
  const target = await bounds(media);
  for (const key of ['x', 'y', 'width', 'height'] as const) {
    expect(face[key]).toBeCloseTo(target[key], 2);
  }
  await expect(
    layouts.locator('[data-zao-slot="rail"], [data-zao-slot="selection-line"]'),
  ).toHaveCount(0);
});

test('initial tab panels acquire their accessible names without input', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const component of ['card', 'tabs'] as const) {
    await page.goto(`/components/${component}?style=quiet-instrument`);
    await expect(
      page.getByRole('tabpanel', {
        name: component === 'card' ? 'Split' : 'Overview',
        exact: true,
      }),
    ).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test.describe('touch feedback', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('held input and cancellation restore both treatments without moving their targets', async ({
    page,
  }) => {
    const preview = await openTabs(page);
    const touch = await page.context().newCDPSession(page);
    try {
      for (const name of ['Workspace views', 'Overview views']) {
        const list = preview.getByRole('tablist', { name });
        const selected = list.getByRole('tab', { selected: true });
        await selected.scrollIntoViewIfNeeded();
        await settle(list);
        const target = await bounds(selected);
        const indicator = list.locator(':scope > [data-zao-slot="indicator"]');
        const face = await bounds(indicator);
        await touch.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: target.x + target.width / 2, y: target.y + target.height / 2 }],
        });
        await expect(selected).toHaveAttribute('data-zao-pressed', '');
        await settle(list);
        if (name === 'Workspace views') {
          expect((await bounds(list.locator('[data-zao-slot="selection-line"]'))).height).toBe(1);
        } else {
          expect((await bounds(indicator)).y).toBeCloseTo(face.y + smallSeat, 2);
        }
        expect(await bounds(selected)).toEqual(target);
        await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
        await expect(selected).not.toHaveAttribute('data-zao-pressed');
        await settle(list);
        expect(await bounds(selected)).toEqual(target);
        await expect(selected).toHaveAttribute('aria-selected', 'true');
      }
    } finally {
      await touch.detach();
    }
  });
});

test('the primary selection line leads with one end and closes with the other', async ({
  page,
}) => {
  await page.goto('/components/tabs');
  await page.evaluate(() => document.fonts.ready);
  const list = page.locator('.study .tabs-list[data-zao-variant="primary"]').first();
  await list.scrollIntoViewIfNeeded();
  const indicator = list.locator('.tabs-indicator');
  const roles = () =>
    indicator.evaluate((node) => {
      const style = getComputedStyle(node);
      const names = style.transitionProperty.split(', ');
      const durations = style.transitionDuration
        .split(', ')
        .map((value) => Number.parseFloat(value));
      const probe = (token: string) => {
        const sample = document.createElement('span');
        sample.style.transitionDuration = `var(${token})`;
        node.append(sample);
        const value = Number.parseFloat(getComputedStyle(sample).transitionDuration);
        sample.remove();
        return value;
      };
      return {
        direction: node.getAttribute('data-activation-direction'),
        left: durations[names.indexOf('--tabs-start-x')],
        right: durations[names.indexOf('--tabs-end-x')],
        slide: probe('--zao-motion-duration-slide'),
        reveal: probe('--zao-motion-duration-reveal'),
      };
    });
  const edges = () =>
    list.evaluate((node) => {
      const line = node.querySelector('.tabs-indicator')!.getBoundingClientRect();
      const tab = node.querySelector('[role="tab"][aria-selected="true"]')!.getBoundingClientRect();
      return {
        width: line.width,
        atTab: Math.abs(line.left - tab.left) < 0.5 && Math.abs(line.right - tab.right) < 0.5,
      };
    });

  // At rest the line is exactly on its tab, as it was when it moved as one block.
  const rest = await edges();
  expect(rest.atTab).toBe(true);

  // Moving right: the right end leads on Slide, the left end closes on Reveal.
  await list.getByRole('tab').nth(2).click();
  let reading = await roles();
  expect(reading.direction).toBe('right');
  expect(reading.right).toBe(reading.slide);
  expect(reading.left).toBe(reading.reveal);
  // Slide is the shorter role, which is what makes the line stretch and then close.
  expect(reading.slide).toBeLessThan(reading.reveal);
  let widest = 0;
  for (let sample = 0; sample < 8; sample += 1) {
    widest = Math.max(widest, (await edges()).width);
    await page.waitForTimeout(20);
  }
  await expect.poll(async () => (await edges()).atTab).toBe(true);
  const settled = await edges();
  expect(widest).toBeGreaterThan(Math.max(rest.width, settled.width));

  // Moving left: the ends swap roles.
  await list.getByRole('tab').nth(0).click();
  reading = await roles();
  expect(reading.direction).toBe('left');
  expect(reading.left).toBe(reading.slide);
  expect(reading.right).toBe(reading.reveal);
  await expect.poll(async () => (await edges()).atTab).toBe(true);

  // Reduced motion: no travel at all.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await list.getByRole('tab').nth(2).click();
  expect((await edges()).atTab).toBe(true);
});
