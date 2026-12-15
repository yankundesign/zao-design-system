/**
 * Draws the site's share image as a drawing sheet's title block: the brand, the headline, the
 * bracket set and three cells, inside the landing sheet's rails.
 *
 *   node apps/docs/scripts/share-image.ts [--base http://localhost:3000]
 *
 * Needs the docs server running (`pnpm dev`). It composes the image on the landing page itself,
 * so every color comes from the semantic tokens, the type from the type roles, and the figure
 * from the hero's own drawing; nothing here names a color. The display face and the glyph 造 are
 * the reason this is a screenshot rather than `next/og`: its renderer reads neither the variable
 * WOFF2 files ZAO ships nor a system CJK face. Writes `app/opengraph-image.png` and
 * `app/twitter-image.png` (1200 by 630); run it again when the tokens, the headline or the
 * bracket set change.
 */
import { copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const flag = process.argv.indexOf('--base');
const base = flag > 0 ? process.argv[flag + 1]! : 'http://localhost:3000';
const app = new URL('../app/', import.meta.url);
const target = fileURLToPath(new URL('opengraph-image.png', app));

const browser = await chromium.launch({ channel: 'chromium', headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  colorScheme: 'light',
  reducedMotion: 'reduce',
});
const page = await context.newPage();
await page.goto(`${base}/`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);

await page.evaluate(() => {
  const root = document.querySelector<HTMLElement>('[data-landing]');
  const figure = document.querySelector<SVGSVGElement>('[data-landing-bracket] svg');
  const headline = document.querySelector<HTMLElement>('#landing-title');
  if (!root || !figure || !headline) throw new Error('The landing hero was not found.');

  const fen = (count: number) => `calc(var(--zao-space-1) * ${count})`;
  const line = 'var(--zao-color-border-default)';
  const mark = 'var(--zao-color-border-strong)';
  const hair = 'var(--zao-stroke-hairline)';
  const element = (
    tag: string,
    style: Partial<CSSStyleDeclaration>,
    text?: string,
    parent?: HTMLElement,
  ) => {
    const node = document.createElement(tag);
    Object.assign(node.style, style);
    if (text) node.textContent = text;
    parent?.append(node);
    return node;
  };

  const sheet = element('div', {
    position: 'fixed',
    inset: '0 auto auto 0',
    zIndex: '2147483647',
    boxSizing: 'border-box',
    inlineSize: fen(300),
    blockSize: '630px',
    padding: `${fen(10)} ${fen(10)}`,
    backgroundColor: 'var(--zao-color-bg-canvas)',
    color: 'var(--zao-color-fg-default)',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    gridTemplateRows: 'auto minmax(0, 1fr) auto',
    columnGap: fen(12),
  });
  sheet.id = 'share-image';

  // The sheet: two rails, a head and a foot rule, and a + on every crossing.
  const inset = fen(10);
  for (const side of ['left', 'right'] as const) {
    element(
      'div',
      {
        position: 'absolute',
        insetBlock: '0',
        [side]: inset,
        inlineSize: hair,
        backgroundColor: line,
      },
      undefined,
      sheet,
    );
  }
  for (const side of ['top', 'bottom'] as const) {
    element(
      'div',
      {
        position: 'absolute',
        insetInline: '0',
        [side]: inset,
        blockSize: hair,
        backgroundColor: line,
      },
      undefined,
      sheet,
    );
    for (const across of ['left', 'right'] as const) {
      const clear = element(
        'div',
        {
          position: 'absolute',
          [side]: `calc(${inset} - ${fen(3)})`,
          [across]: `calc(${inset} - ${fen(3)})`,
          inlineSize: `calc(${fen(6)} + ${hair})`,
          blockSize: `calc(${fen(6)} + ${hair})`,
          backgroundColor: 'var(--zao-color-bg-canvas)',
        },
        undefined,
        sheet,
      );
      element(
        'div',
        { position: 'absolute', inset: `${fen(1)} calc(50% - ${hair} / 2)`, backgroundColor: mark },
        undefined,
        clear,
      );
      element(
        'div',
        { position: 'absolute', inset: `calc(50% - ${hair} / 2) ${fen(1)}`, backgroundColor: mark },
        undefined,
        clear,
      );
    }
  }

  const body = { paddingInline: fen(8) } as const;
  const brand = element(
    'p',
    {
      ...body,
      gridColumn: '1 / -1',
      paddingBlockStart: fen(8),
      margin: '0',
      display: 'flex',
      alignItems: 'baseline',
      gap: fen(3),
    },
    undefined,
    sheet,
  );
  element(
    'span',
    { font: 'var(--zao-type-heading-font-weight) 28px / 1 var(--zao-type-heading-font-family)' },
    'ZAO',
    brand,
  );
  element(
    'span',
    {
      font: '400 28px / 1 var(--zao-type-display-font-family)',
      color: 'var(--zao-color-fg-muted)',
    },
    '造',
    brand,
  );

  element(
    'p',
    {
      ...body,
      alignSelf: 'center',
      margin: '0',
      font: 'var(--zao-type-display-font-weight) 76px / 1.08 var(--zao-type-display-font-family)',
      letterSpacing: 'var(--zao-type-display-letter-spacing)',
      textWrap: 'balance',
    },
    headline.textContent ?? '',
    sheet,
  );

  const drawing = figure.cloneNode(true) as SVGSVGElement;
  drawing.removeAttribute('id');
  Object.assign(drawing.style, {
    inlineSize: fen(84),
    blockSize: 'auto',
    alignSelf: 'center',
    marginInlineEnd: fen(8),
  });
  sheet.append(drawing);

  // The title block: three cells on one rule.
  const block = element(
    'div',
    {
      gridColumn: '1 / -1',
      marginInline: fen(8),
      marginBlockEnd: fen(8),
      borderBlockStart: `${hair} solid ${mark}`,
      display: 'grid',
      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      font: '400 20px / 1 var(--zao-type-code-font-family)',
    },
    undefined,
    sheet,
  );
  const cells = [
    ['System', 'Su 素'],
    ['Readers', 'People and agents'],
    [
      'Site',
      location.host.startsWith('localhost') || location.host.startsWith('127.')
        ? 'zaoui.dev'
        : location.host,
    ],
  ];
  cells.forEach(([label, value], index) => {
    const cell = element(
      'div',
      {
        display: 'flex',
        flexDirection: 'column',
        gap: fen(3),
        paddingBlockStart: fen(4),
        paddingInlineStart: index ? fen(5) : '0',
        borderInlineStart: index ? `${hair} solid ${line}` : '0',
      },
      undefined,
      block,
    );
    element('span', { color: 'var(--zao-color-fg-muted)', fontSize: '16px' }, label, cell);
    element('span', {}, value, cell);
  });

  root.append(sheet);
});

await page.locator('#share-image').screenshot({ path: target });
await copyFile(target, fileURLToPath(new URL('twitter-image.png', app)));
await browser.close();
console.log(`Wrote ${target} and twitter-image.png`);
