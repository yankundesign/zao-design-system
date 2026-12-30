import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { parseSpecGuidance } from '../lib/component-specs';

// A component page opens on its live examples, then says when to use the part and when to avoid
// it, read from the specs, before it explains how the part is built.

const pages: Record<string, readonly string[]> = {
  'approval-gate': ['approval-gate'],
  button: ['button'],
  card: ['card'],
  combobox: ['combobox'],
  composer: ['composer', 'composer-context-chip'],
  conversation: ['conversation', 'message'],
  dialog: ['dialog'],
  'icon-button': ['icon-button'],
  menu: ['menu'],
  plan: ['plan'],
  progress: ['progress'],
  select: ['select'],
  switch: ['switch'],
  table: ['table'],
  tabs: ['tabs'],
  'text-field': ['text-field'],
};

const spec = async (name: string) =>
  parseSpecGuidance(
    await readFile(new URL(`../../../docs/components/${name}.md`, import.meta.url), 'utf8'),
    name,
  );

for (const [component, specs] of Object.entries(pages)) {
  test(`${component}: examples come first, then when to use it and when to avoid it`, async ({
    page,
  }) => {
    await page.goto(`/components/${component}`);
    const main = page.getByRole('main');
    const headings = await main.getByRole('heading', { level: 2 }).allTextContents();
    expect(headings.slice(0, 2)).toEqual(['Preview', 'Usage']);
    expect(headings.indexOf('Example')).toBeLessThan(headings.indexOf('API'));
    expect(headings.at(-1)).toBe('Accessibility');

    for (const name of specs) {
      const guidance = await spec(name);
      const criteria = main.locator(`[data-spec-guidance="${guidance.name}"]`);
      const suffix = specs.length > 1 ? ` ${guidance.name}` : '';
      for (const [heading, items] of [
        [`When to use${suffix}`, guidance.useWhen],
        [`When to avoid${suffix}`, guidance.avoidWhen],
      ] as const) {
        const group = criteria
          .locator(':scope > div')
          .filter({ has: page.getByRole('heading', { level: 3, name: heading, exact: true }) });
        await expect(group.getByRole('listitem')).toHaveText([...items]);
      }
    }
    await expect(main.locator('[data-spec-guidance]')).toHaveCount(specs.length);
  });
}

test('a spec without avoid-when, or without front matter, is an error rather than a gap', () => {
  const lines = ['---', 'name: Part', 'use-when:', '  - A task.', '---', ''];
  expect(() => parseSpecGuidance(lines.join('\n'), 'part.md')).toThrow(/part\.md needs/);
  expect(() => parseSpecGuidance('# Part', 'part.md')).toThrow(/no front matter/);
  lines.splice(4, 0, 'avoid-when:', '  - Another task.', '  - A third: with a colon.');
  expect(parseSpecGuidance(lines.join('\n'), 'part.md')).toEqual({
    name: 'Part',
    useWhen: ['A task.'],
    avoidWhen: ['Another task.', 'A third: with a colon.'],
  });
});

test('the Color page says when to use every semantic color', async ({ page }) => {
  await page.goto('/foundations/color');
  const uses = page.locator('main table tbody tr td:last-child');
  expect(await uses.count()).toBeGreaterThan(30);
  for (const use of await uses.allTextContents()) expect(use.trim()).not.toBe('');
});
