import { expect, test } from '@playwright/test';

test('Plan and ApprovalGate are linked after Conversation in the component navigation', async ({
  page,
}) => {
  await page.goto('/components/plan');
  await expect(page.getByRole('heading', { level: 1, name: 'Plan' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'ApprovalGate' })).toBeVisible();
  await page.getByRole('link', { name: 'ApprovalGate' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'ApprovalGate' })).toBeVisible();
});

test('Plan draws each status on its rail and announces changed steps only inside Conversation', async ({
  page,
}) => {
  await page.goto('/components/plan');
  const plan = page.locator('[data-zao-component="plan"]').first();
  const steps = plan.locator('[data-zao-slot="step"]');
  await expect(steps).toHaveCount(7);
  for (const status of ['planned', 'running', 'waiting', 'done', 'declined', 'failed', 'skipped']) {
    await expect(plan.locator(`[data-zao-status="${status}"]`)).toHaveCount(1);
  }
  await expect(plan.locator('[aria-current="step"]')).toHaveCount(2);
  await expect(plan.locator('[data-zao-slot="summary"]')).toContainText('2 of 7 done');
  for (const status of ['done', 'declined']) {
    const fill = await plan
      .locator(`[data-zao-status="${status}"]`)
      .evaluate((node) =>
        getComputedStyle(node, '::after').getPropertyValue('--zao-plan-fill').trim(),
      );
    expect(fill).toBe('100%');
  }

  const conversation = page.getByRole('region', { name: 'Seat cleanup conversation' });
  await expect(conversation.locator('[data-zao-component="plan"][data-zao-entering]')).toHaveCount(
    0,
  );
  await page.getByRole('switch', { name: 'Fail step 2' }).click();
  await expect(conversation.locator('[data-zao-status="failed"]')).toHaveCount(1);
  await expect(conversation.locator('[aria-live="polite"]')).toHaveText('Step 2 Failed.');
  await expect(plan.getByText('Step 2 Failed.')).toHaveCount(0);

  await page.getByRole('button', { name: 'Propose again' }).click();
  const arrivingPlan = conversation.locator('[data-zao-component="plan"][data-zao-entering]');
  await expect(arrivingPlan).toBeVisible();
  await expect(conversation.locator('[data-zao-plan-initial]')).toHaveCount(3);
  const boxBefore = await arrivingPlan.boundingBox();
  await page.waitForTimeout(120);
  const boxDuring = await arrivingPlan.boundingBox();
  expect(
    boxDuring && boxBefore && [boxDuring.x, boxDuring.y, boxDuring.width, boxDuring.height],
  ).toEqual(boxBefore && [boxBefore.x, boxBefore.y, boxBefore.width, boxBefore.height]);
});

test('Plan rail follows inline start across light/dark, LTR/RTL, and reduced motion', async ({
  page,
}) => {
  await page.goto('/components/plan');
  for (const mode of ['light', 'dark'] as const) {
    await page
      .getByRole('radiogroup', { name: 'Mode' })
      .getByRole('radio', { name: mode === 'light' ? 'Light' : 'Dark' })
      .click();
    for (const direction of ['ltr', 'rtl'] as const) {
      await page.evaluate((dir) => {
        document.documentElement.dir = dir;
      }, direction);
      const step = page
        .locator('[data-zao-component="plan"]')
        .first()
        .locator('[data-zao-slot="step"]')
        .first();
      const sides = await step.evaluate((element) => {
        const style = getComputedStyle(element, '::before');
        return { left: style.left, right: style.right };
      });
      if (direction === 'ltr') expect(sides.left).not.toBe('auto');
      else expect(sides.right).not.toBe('auto');
    }
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Propose again' }).click();
  const reducedPlan = page.locator('[data-zao-component="plan"][data-zao-entering]');
  await expect(reducedPlan).toBeVisible();
  const pens = reducedPlan.locator('[data-zao-slot="pen"]');
  await expect(pens).toHaveCount(3);
  for (let index = 0; index < (await pens.count()); index += 1) {
    await expect(pens.nth(index)).toHaveCSS('display', 'none');
  }
});

test('ApprovalGate loading resolves into a focused record and impressions follow the seal', async ({
  page,
}) => {
  await page.goto('/components/approval-gate');
  const gate = page.locator('[data-zao-component="approval-gate"]').first();
  const approve = gate.getByRole('button', { name: 'Approve removal' });
  const decline = gate.getByRole('button', { name: 'Decline' });
  await approve.click();
  await expect(approve).toHaveAttribute('aria-busy', 'true');
  await expect(decline).toBeDisabled();
  const record = gate.getByRole('status');
  await expect(record).toContainText('Approved removal');
  await expect(record).toBeFocused();
  await expect(gate.locator('[data-zao-slot="impression"]')).toBeVisible();
  await expect(gate.locator('[data-zao-slot="actions"]')).toHaveCSS('min-height', /34px|35px/);

  const records = page.locator('[data-zao-component="approval-gate"] [data-zao-slot="record"]');
  await expect(records).toHaveCount(5);
  const impressionCount = await page.locator('[data-zao-slot="impression"]').count();
  expect(impressionCount).toBe(3);
  await expect(page.locator('[data-zao-seal="azurite"] [data-zao-slot="impression"]')).toHaveCount(
    1,
  );
  const sealPaint = await page
    .locator('[data-zao-seal="azurite"] [data-zao-slot="impression"]')
    .evaluate((node) => getComputedStyle(node).backgroundColor);
  const inkPaint = await page
    .locator('[data-zao-component="approval-gate"] [data-zao-slot="impression"]')
    .first()
    .evaluate((node) => getComputedStyle(node).backgroundColor);
  expect(sealPaint).not.toBe(inkPaint);
});

test('Card and Table drawing states keep native geometry, disable content, and finish on Build', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/components/table');
  const demo = page.locator('section[aria-labelledby="table-drawing-heading"]');
  const root = page
    .locator('[data-zao-component="table"]')
    .filter({ has: page.locator('table[aria-label="Storage records"]') });
  const before = await root.boundingBox();
  await demo.getByRole('button', { name: 'Load' }).click();
  await expect(root).toHaveAttribute('aria-busy', 'true');
  await expect(root).toHaveAttribute('inert', '');
  await expect(root).toHaveAttribute('aria-hidden', 'true');
  await expect(demo.getByRole('status')).toHaveText('Loading storage records');
  await expect(root).toHaveAttribute('data-zao-drawing', '');
  await expect(root).toHaveCSS('transition-duration', '0s');
  expect(
    await root.evaluate((node) =>
      getComputedStyle(node).getPropertyValue('--zao-plane-rest').trim(),
    ),
  ).toBe('0px');
  const during = await root.boundingBox();
  expect(during && before && [during.x, during.width, during.height]).toEqual(
    before && [before.x, before.width, before.height],
  );
  await demo.getByRole('button', { name: 'Build' }).click();
  await expect(root).not.toHaveAttribute('aria-busy');
  await expect(root).not.toHaveAttribute('data-zao-drawing');
  await expect(root).toHaveAttribute('data-zao-building', '');
  await expect(root).not.toHaveAttribute('data-zao-building');
  expect(
    await root.evaluate((node) =>
      getComputedStyle(node).getPropertyValue('--zao-plane-rest').trim(),
    ),
  ).toBe('4px');

  await page.goto('/components/card');
  const cardDemo = page.locator('.construction-states');
  const card = page.locator('[data-zao-component="card"]').last();
  const cardBox = await card.boundingBox();
  await cardDemo.getByRole('button', { name: 'Load' }).click();
  await expect(card).toHaveAttribute('data-zao-drawing', '');
  await expect(card).toHaveAttribute('aria-busy', 'true');
  const drawingCardBox = await card.boundingBox();
  expect(drawingCardBox && cardBox && [drawingCardBox.width, drawingCardBox.height]).toEqual(
    cardBox && [cardBox.width, cardBox.height],
  );
  const horizontal = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(horizontal.scroll).toBeLessThanOrEqual(horizontal.client);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await cardDemo.getByRole('button', { name: 'Build' }).click();
  await expect(card).not.toHaveAttribute('data-zao-building');
});

test('Plan and approval records fit a narrow canvas and retain their construction in forced colors', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ['plan', 'approval-gate']) {
    await page.goto(`/components/${route}`);
    for (const mode of ['Light', 'Dark']) {
      await page
        .getByRole('radiogroup', { name: 'Mode' })
        .getByRole('radio', { name: mode, exact: true })
        .click();
      for (const direction of ['ltr', 'rtl']) {
        await page.evaluate((dir) => {
          document.documentElement.dir = dir;
        }, direction);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
          ),
        ).toBe(true);
      }
    }
  }
  const impressions = page.locator('[data-zao-slot="impression"]');
  await expect(impressions).toHaveCount(2);
  await expect(page.locator('[data-zao-slot="record"][data-zao-new]')).toHaveCount(0);
  await page.emulateMedia({ forcedColors: 'active' });
  for (const impression of await impressions.all()) {
    await expect(impression).toHaveCSS('forced-color-adjust', 'none');
    const paint = await impression.evaluate((node) => ({
      fill: getComputedStyle(node).backgroundColor,
      mark: getComputedStyle(node.firstElementChild!).color,
    }));
    expect(paint.fill).not.toBe(paint.mark);
  }
  await page.goto('/components/plan');
  const step = page
    .locator('[data-zao-component="plan"]')
    .first()
    .locator('[data-zao-slot="step"]')
    .first();
  const segment = await step.evaluate((node) => getComputedStyle(node, '::after').backgroundColor);
  expect(segment).not.toBe('rgba(0, 0, 0, 0)');
});

test('Plan draws its count as a gauge: one tick per step, finished steps long and in ink', async ({
  page,
}) => {
  await page.goto('/components/plan');
  const plan = page.locator('[data-zao-component="plan"]').first();
  const gauge = plan.locator('[data-zao-slot="gauge"]');
  await expect(gauge).toHaveAttribute('aria-hidden', 'true');
  const ticks = gauge.locator('.zao-plan-tick');
  await expect(ticks).toHaveCount(await plan.locator('[data-zao-slot="step"]').count());
  // The sentence still carries the count; the gauge only draws it.
  await expect(plan.locator('[data-zao-slot="summary"]')).toContainText('2 of 7 done');

  const reading = await gauge.evaluate((node) => {
    const sample = (token: string) => {
      const probe = document.createElement('span');
      probe.style.color = `var(${token})`;
      node.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    };
    return {
      ink: sample('--zao-color-fg-default'),
      muted: sample('--zao-color-fg-muted'),
      danger: sample('--zao-color-danger-text'),
      ticks: Array.from(node.querySelectorAll<HTMLElement>('.zao-plan-tick'), (tick) => ({
        status: tick.dataset.zaoTick,
        height: tick.getBoundingClientRect().height,
        width: getComputedStyle(tick).borderInlineStartWidth,
        color: getComputedStyle(tick).borderInlineStartColor,
      })),
    };
  });
  // The order of the ticks is the order of the steps.
  expect(reading.ticks.map((tick) => tick.status)).toEqual(
    await plan
      .locator('[data-zao-slot="step"]')
      .evaluateAll((steps) => steps.map((step) => (step as HTMLElement).dataset.zaoStatus)),
  );
  for (const tick of reading.ticks) {
    expect(tick.width).toBe('1px');
    if (tick.status === 'done' || tick.status === 'declined') {
      expect(tick).toMatchObject({ height: 8, color: reading.ink });
    } else if (tick.status === 'failed') {
      expect(tick).toMatchObject({ height: 8, color: reading.danger });
    } else {
      expect(tick).toMatchObject({ height: 4, color: reading.muted });
    }
  }
});

test('a held approval records only a completed hold, by pointer or keyboard', async ({ page }) => {
  await page.goto('/components/approval-gate');
  const specimen = page.locator('.study [data-zao-specimen="approval-gate-hold"]');
  const gate = specimen.locator('[data-zao-component="approval-gate"]').first();
  const action = gate.getByRole('button', { name: 'Hold to delete workspace', exact: true });
  await action.scrollIntoViewIfNeeded();
  const row = gate.locator('.approval-gate-actions');
  const record = gate.locator('[data-zao-slot="record"]');
  const well = gate.locator('[data-zao-slot="seal-well"]');
  await expect(well).toHaveAttribute('aria-hidden', 'true');
  // The label names the action in its own words, so the hint says only how to hold.
  await expect(action).toHaveAccessibleDescription('Press and hold to confirm. Release to cancel.');
  const rowBox = await row.boundingBox();

  // A short press approves nothing and opens nothing.
  await action.hover();
  await page.mouse.down();
  await expect(row).toHaveAttribute('data-zao-holding', '');
  // The row does not move under a held pointer.
  expect(await row.boundingBox()).toEqual(rowBox);
  await page.mouse.up();
  await expect(row).not.toHaveAttribute('data-zao-holding', '');
  await expect(record).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // A completed hold records the decision once and moves focus to the record.
  await page.mouse.down();
  await expect(record).toContainText('Deleted workspace');
  await page.mouse.up();
  await expect(record).toBeFocused();
  await expect(record.locator('[data-zao-slot="impression"]')).toHaveCount(1);

  // Keyboard: a tap does nothing; a held Space approves.
  await specimen.getByRole('button', { name: 'Reset both requests', exact: true }).click();
  await action.focus();
  await page.keyboard.press('Enter');
  await expect(record).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.down('Space');
  await expect(record).toContainText('Deleted workspace');
  await page.keyboard.up('Space');
});

test('an approval that cannot be held is confirmed in a Dialog', async ({ page }) => {
  await page.goto('/components/approval-gate');
  const specimen = page.locator('.study [data-zao-specimen="approval-gate-hold"]');
  const gates = specimen.locator('[data-zao-component="approval-gate"]');
  const held = gates.first();
  await held.scrollIntoViewIfNeeded();

  // An activation with no hold behind it, as a screen reader sends.
  await held
    .getByRole('button', { name: 'Hold to delete workspace', exact: true })
    .evaluate((node) => (node as HTMLElement).click());
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading')).toHaveText('Delete workspace?');
  await expect(dialog.getByRole('button')).toHaveText(['Cancel', 'Delete workspace']);
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(held.locator('[data-zao-slot="record"]')).toHaveCount(0);

  // `confirm="dialog"`: a press asks once more, and approving there records it.
  const asked = gates.nth(1);
  await asked.getByRole('button', { name: 'Delete workspace', exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Delete workspace', exact: true }).click();
  await expect(asked.locator('[data-zao-slot="record"]')).toContainText('Deleted workspace');
});

test('with reduced motion a hold becomes the confirming Dialog', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/components/approval-gate');
  const gate = page
    .locator('.study [data-zao-specimen="approval-gate-hold"] [data-zao-component="approval-gate"]')
    .first();
  const action = gate.getByRole('button', { name: 'Hold to delete workspace', exact: true });
  await action.scrollIntoViewIfNeeded();
  await action.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(gate.locator('.approval-gate-actions')).not.toHaveAttribute('data-zao-holding', '');
});

// The strike (Dec 14): the pressed face becomes the seal. The record takes the row's place in
// one frame, so the strike is read from its transitions, held at their first and last frames.
async function holdStrike(page: import('@playwright/test').Page) {
  await page.evaluate(() => {
    const held = window as unknown as { strike?: Animation[] };
    new MutationObserver(() => {
      const record = document.querySelector('[data-zao-slot="record"][data-zao-new]');
      if (!record || held.strike) return;
      held.strike = document
        .getAnimations()
        .filter((animation) =>
          record.contains((animation.effect as KeyframeEffect | null)?.target ?? null),
        );
      for (const animation of held.strike) {
        animation.pause();
        animation.currentTime = 0;
      }
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
  });
}

function box(locator: import('@playwright/test').Locator) {
  return locator.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    const round = (value: number) => Number(value.toFixed(2));
    return [round(rect.left), round(rect.top), round(rect.width), round(rect.height)] as [
      number,
      number,
      number,
      number,
    ];
  });
}

for (const direction of ['ltr', 'rtl'] as const) {
  test(`${direction}: the approving press stays down, then closes into the seal`, async ({
    page,
  }) => {
    await page.goto('/components/approval-gate');
    if (direction === 'rtl') await page.evaluate(() => (document.documentElement.dir = 'rtl'));
    const gate = page.locator('[data-zao-component="approval-gate"]').first();
    const approve = gate.getByRole('button', { name: 'Approve removal', exact: true });
    await approve.scrollIntoViewIfNeeded();
    const gateBox = await box(gate);
    await holdStrike(page);
    await approve.focus();
    // Enter and Space are one press.
    await page.keyboard.press(direction === 'ltr' ? 'Enter' : 'Space');

    // Pending: the label stays, the ticks run under it, and the face rests on its base.
    await expect(approve).toHaveAttribute('aria-busy', 'true');
    await expect(approve.locator('[data-zao-slot="button-label"]')).toHaveCSS('opacity', '1');
    await expect(approve.locator('[data-zao-slot="loading-overlay"]')).toHaveCount(1);
    const face = approve.locator(':scope > [data-zao-slot="face"]');
    await expect
      .poll(() =>
        approve.evaluate((node) => {
          const style = getComputedStyle(node);
          const read = (name: string) => Number.parseFloat(style.getPropertyValue(name));
          return (
            read('--zao-plane-rest') > 0 && read('--zao-face-offset') === -read('--zao-plane-rest')
          );
        }),
      )
      .toBe(true);
    await expect.poll(() => face.evaluate((node) => node.getAnimations().length)).toBe(0);
    const seated = await box(face);
    const label = await approve.locator('[data-zao-slot="button-label"]').evaluate((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const rect = range.getBoundingClientRect();
      return [rect.left, rect.top].map((value) => Number(value.toFixed(2)));
    });

    // The record: in its final layout from the first frame, with the face where it sat.
    const record = gate.locator('[data-zao-slot="record"]');
    await expect(record).toHaveAttribute('data-zao-strike', 'press');
    await expect(record).toBeFocused();
    const strike = record.locator('.approval-gate-strike');
    const impression = record.locator('[data-zao-slot="impression"]');
    await page.waitForFunction(() => Boolean((window as unknown as { strike?: unknown }).strike));
    expect(await box(gate)).toEqual(gateBox);
    expect(await box(strike)).toEqual(seated);
    expect(
      await strike.locator('span').evaluate((node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        return [rect.left, rect.top].map((value) => Number(value.toFixed(2)));
      }),
    ).toEqual(label);
    await expect(impression.locator(':scope > span').last()).toHaveCSS('opacity', '0');
    await expect(record.locator('[data-zao-slot="record-text"]')).toHaveCSS('opacity', '0');

    // Roles only: Slide closes the face, Reveal brings the line, one Impress follows the close.
    const timing = await page.evaluate(() => {
      const root = getComputedStyle(document.querySelector('[data-zao-slot="record"]')!);
      const ms = (name: string) => {
        const value = root.getPropertyValue(name).trim();
        return value.endsWith('ms') ? Number.parseFloat(value) : Number.parseFloat(value) * 1000;
      };
      const held = (window as unknown as { strike: Animation[] }).strike;
      return {
        roles: {
          slide: ms('--zao-motion-duration-slide'),
          reveal: ms('--zao-motion-duration-reveal'),
          impress: ms('--zao-motion-duration-impress'),
        },
        parts: held.map((animation) => {
          const effect = animation.effect as KeyframeEffect;
          const computed = effect.getComputedTiming();
          const target = effect.target as HTMLElement;
          return {
            part: target.classList.contains('approval-gate-strike')
              ? 'face'
              : target.getAttribute('data-zao-slot') === 'record-text'
                ? 'line'
                : target.parentElement?.classList.contains('approval-gate-strike')
                  ? 'label'
                  : 'glyph',
            duration: Number(computed.duration),
            delay: Number(computed.delay),
            easing: getComputedStyle(target).transitionTimingFunction,
          };
        }),
      };
    });
    const { slide, reveal, impress } = timing.roles;
    for (const part of timing.parts) {
      if (part.part === 'face' || part.part === 'label') {
        expect(part).toMatchObject({ duration: slide, delay: 0 });
        expect(part.easing).toMatch(/^linear\(/);
      } else if (part.part === 'line') {
        expect(part).toMatchObject({ duration: reveal, delay: 0 });
      } else {
        expect(part).toMatchObject({ duration: impress, delay: slide });
        expect(part.easing).toBe('steps(3, jump-start)');
      }
    }
    expect(new Set(timing.parts.map((part) => part.part))).toEqual(
      new Set(['face', 'label', 'line', 'glyph']),
    );

    // A frame before the end the face is the seal's square; then the record is at rest, as it
    // has always been drawn, and nothing is left to replay.
    await page.evaluate(() => {
      for (const animation of (window as unknown as { strike: Animation[] }).strike) {
        animation.currentTime = Number(animation.effect!.getComputedTiming().endTime) - 1;
      }
    });
    const closing = await box(strike);
    const square = await box(impression);
    for (const [index, value] of closing.entries()) expect(value).toBeCloseTo(square[index]!, 0);
    await page.evaluate(() => {
      for (const animation of (window as unknown as { strike: Animation[] }).strike) {
        animation.finish();
      }
    });
    await expect(record).not.toHaveAttribute('data-zao-strike');
    await expect(strike).toHaveCount(0);
    expect(await impression.evaluate((node) => getComputedStyle(node).backgroundColor)).not.toBe(
      'rgba(0, 0, 0, 0)',
    );
    const sealed = await box(impression);
    expect(sealed.slice(2)).toEqual([34, 34]);
    const recordBox = await box(record);
    // The seal sits at the record's trailing edge: the right in LTR, the left in RTL.
    if (direction === 'ltr')
      expect(sealed[0] + sealed[2]).toBeCloseTo(recordBox[0] + recordBox[2], 1);
    else expect(sealed[0]).toBeCloseTo(recordBox[0], 1);
    await expect(impression.locator(':scope > span').last()).toHaveCSS('opacity', '1');
    expect(await box(gate)).toEqual(gateBox);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(
      false,
    );
  });
}

test('a declined record has no seal and no strike; reduced motion shows an approval at once', async ({
  page,
}) => {
  await page.goto('/components/approval-gate');
  const gate = page.locator('[data-zao-component="approval-gate"]').first();
  await gate.getByRole('button', { name: 'Decline', exact: true }).click();
  const record = gate.locator('[data-zao-slot="record"]');
  await expect(record).toContainText('Declined removal');
  await expect(record).toHaveAttribute('data-zao-decision', 'declined');
  await expect(record).not.toHaveAttribute('data-zao-strike');
  await expect(record.locator('[data-zao-slot="impression"]')).toHaveCount(0);
  await expect(record.locator('.approval-gate-strike')).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await gate.getByRole('button', { name: 'Approve removal', exact: true }).click();
  await expect(record).toContainText('Approved removal');
  await expect(record.locator('.approval-gate-strike')).toHaveCSS('display', 'none');
  expect(await record.evaluate((node) => node.getAnimations({ subtree: true }).length)).toBe(0);
  const impression = record.locator('[data-zao-slot="impression"]');
  await expect(impression.locator(':scope > span').last()).toHaveCSS('opacity', '1');
  expect(await impression.evaluate((node) => getComputedStyle(node).backgroundColor)).not.toBe(
    'rgba(0, 0, 0, 0)',
  );
});

test('a completed hold closes into the seal it filled, and a confirming Dialog keeps the press down', async ({
  page,
}) => {
  await page.goto('/components/approval-gate');
  const specimen = page.locator('.study [data-zao-specimen="approval-gate-hold"]');
  const gates = specimen.locator('[data-zao-component="approval-gate"]');
  const held = gates.first();
  const action = held.getByRole('button', { name: 'Hold to delete workspace', exact: true });
  await action.scrollIntoViewIfNeeded();
  await holdStrike(page);
  await action.hover();
  await page.mouse.down();
  const record = held.locator('[data-zao-slot="record"]');
  await expect(record).toHaveAttribute('data-zao-strike', 'held');
  await page.mouse.up();
  // The hold inked the glyph; only the face is left to close.
  const impression = record.locator('[data-zao-slot="impression"]');
  await expect(impression.locator(':scope > span').last()).toHaveCSS('opacity', '1');
  expect(await impression.evaluate((node) => getComputedStyle(node).backgroundColor)).not.toBe(
    'rgba(0, 0, 0, 0)',
  );
  await expect(record.locator('.approval-gate-strike > span')).toHaveText(
    'Hold to delete workspace',
  );

  const asked = gates.nth(1);
  // Named by its place: while the Dialog is open its own action carries the same name.
  const press = asked.locator('.approval-gate-actions [data-zao-variant="primary"]');
  await expect(press).toHaveAccessibleName('Delete workspace');
  const rest = await press.evaluate((node) =>
    Number.parseFloat(getComputedStyle(node).getPropertyValue('--zao-plane-rest')),
  );
  await press.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(asked.locator('.approval-gate-actions')).toHaveAttribute('data-zao-confirming', '');
  await expect
    .poll(() =>
      press.evaluate((node) =>
        Number.parseFloat(getComputedStyle(node).getPropertyValue('--zao-face-offset')),
      ),
    )
    .toBe(-rest);
  // Cancelled, the press lifts and nothing is recorded.
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(asked.locator('.approval-gate-actions')).not.toHaveAttribute('data-zao-confirming');
  await expect(asked.locator('[data-zao-slot="record"]')).toHaveCount(0);
  await press.click();
  await dialog.getByRole('button', { name: 'Delete workspace', exact: true }).click();
  // Once the last part has landed the record is at rest: nothing is left to replay.
  await page.evaluate(() => {
    for (const animation of (window as unknown as { strike: Animation[] }).strike) {
      animation.finish();
    }
  });
  await expect(record).not.toHaveAttribute('data-zao-strike');
  await expect(record.locator('.approval-gate-strike')).toHaveCount(0);
  await expect(asked.locator('[data-zao-slot="record"]')).toContainText('Deleted workspace');
  await expect(asked.locator('[data-zao-slot="record"] [data-zao-slot="impression"]')).toHaveCount(
    1,
  );
});
