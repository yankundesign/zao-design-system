import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';

/**
 * Next's webpack build merges the root page's client manifest into every route's, and where the
 * landing and a layout reference the same client module, the landing's chunk list wins. Every docs
 * route then loaded the whole landing (components/landing/shared-client.tsx explains the fix).
 * The root page's own chunk is the clearest sign: only `/` should load it. It appears as a script
 * tag in the static export and in the RSC payload's client references when rendered on demand.
 */
const rootPageChunk = /static\/chunks\/app\/page-[0-9a-f]+\.js/;

const docsRoutes = [
  '/foundations/space',
  '/components/button',
  '/components/plan',
  '/charts/ring',
  '/anatomy-source/button',
  '/no-such-page',
];

for (const route of docsRoutes) {
  test(`${route} loads none of the landing's chunks`, async ({ request }) => {
    const html = await (await request.get(route)).text();
    expect(html).toContain('/_next/static/chunks/');
    expect(html).not.toMatch(rootPageChunk);
  });
}

test('the landing still loads its own chunk', async ({ request }) => {
  const html = await (await request.get('/')).text();
  expect(html).toMatch(rootPageChunk);
});

test('the study stylesheet is versioned by its content', async ({ request }) => {
  // public/_headers caches the exported stylesheet for good, which holds only while its URL
  // changes whenever its content does.
  const html = await (await request.get('/components/button')).text();
  const href = html.match(/\/api\/style-studies\/quiet-instrument\/css\?v=([^"&]+)/)?.[1];
  expect(href).toMatch(/^[0-9a-f]{12}$/);
});

test('a static docs page paints its nav before hydration', async ({ request }) => {
  // On narrow screens the nav's disclosure sits above the page; drawn only after hydration, it
  // pushed the content down.
  // React separates interpolated text with empty comments.
  const html = (await (await request.get('/foundations/space')).text()).replaceAll('<!-- -->', '');
  expect(html).toContain('Browse docs · Foundations / Space');
  expect(html.match(/<nav aria-label="Docs"/g)).toHaveLength(2);
  expect(html).toContain('href="/components/button"');
});

/**
 * The most elements one style recalculation visits when an empty div is appended to `host`.
 * Chromium's trace reports the count; durations vary with the machine, and counts do not.
 * Two marks bound the appends, so a restyle the page owes to its own loading is left out.
 */
async function restyledByAppend(browser: Browser, page: Page, host: 'body' | 'main') {
  await browser.startTracing(page, { categories: ['devtools.timeline', 'blink.user_timing'] });
  await page.evaluate((selector) => {
    const parent = document.querySelector(selector)!;
    void document.body.offsetHeight;
    performance.mark('zao-append-start');
    for (let index = 0; index < 3; index += 1) {
      const node = document.createElement('div');
      parent.append(node);
      void document.body.offsetHeight;
      node.remove();
      void document.body.offsetHeight;
    }
    performance.mark('zao-append-end');
  }, host);
  const trace = JSON.parse((await browser.stopTracing()).toString()) as {
    traceEvents: { name: string; ts: number; args?: { elementCount?: number } }[];
  };
  const at = (name: string) => trace.traceEvents.find((event) => event.name === name)?.ts;
  const from = at('zao-append-start');
  const to = at('zao-append-end');
  expect(from).toBeDefined();
  expect(to).toBeDefined();
  const counts = trace.traceEvents
    .filter((event) => event.name === 'UpdateLayoutTree' && event.ts >= from! && event.ts <= to!)
    .map((event) => event.args?.elementCount)
    .filter((count): count is number => typeof count === 'number');
  expect(counts.length).toBeGreaterThan(0);
  return Math.max(...counts);
}

for (const host of ['body', 'main'] as const) {
  test(`an insertion into the landing's ${host} restyles a small part of the page`, async ({
    browser,
    page,
  }) => {
    // Two kinds of published rule once made an insertion restyle thousands of parts here: a
    // :has() on an ancestor (any insertion below body), and a :last-child on an ancestor (an
    // append to a page-level container). Each restyles whatever its last compound could match,
    // so that compound names a class, never a bare attribute such as data-zao-slot.
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    // The guard means something only once the workspace's parts are on the page.
    await expect
      .poll(() => page.evaluate(() => document.querySelectorAll('[data-zao-slot]').length))
      .toBeGreaterThan(1000);
    await expect(page.locator('.zao-message').first()).toBeAttached();
    expect(await restyledByAppend(browser, page, host)).toBeLessThan(500);
  });
}

test('the landing shows its first scene before the fonts arrive', async ({ page }) => {
  // The first scene used to wait for every font on the page, so a slow font file kept the whole
  // page blank. It is measured and shown at once, and measured again when the fonts are in.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/*.woff2', async (route) => {
    await held;
    await route.continue();
  });
  // The load event waits for the fonts; the page does not.
  await page.goto('/', { waitUntil: 'commit' });
  const sequence = page.locator('[data-landing-sequence]');
  await expect(sequence).toHaveAttribute('data-shown', '');
  expect(await page.evaluate(() => document.fonts.status)).toBe('loading');
  await expect(sequence).not.toHaveAttribute('data-ready');
  await expect(page.locator('[data-landing-section="hero"] .exploded-stage')).toBeVisible();
  release();
  await expect(sequence).toHaveAttribute('data-ready', '');
});

test('the landing writes its measurements only on the parts that use them', async ({ page }) => {
  // Custom properties are inherited. Set on the hero or the landing root, the screen's offsets
  // and the field's tile restyled the drawing's six copies, or every element of the page, to
  // reach three boxes and three grounds.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.locator('[data-landing-sequence][data-ready]').waitFor({ state: 'attached' });
  const hero = page.locator('[data-landing-section="hero"]');
  const inline = (locator: typeof hero, name: string) =>
    locator.evaluateAll(
      (nodes, property) =>
        nodes.map((node) => (node as HTMLElement).style.getPropertyValue(property)),
      name,
    );
  expect(await inline(hero, '--landing-screen-top')).toEqual(['']);
  const screens = await inline(
    hero.locator(':scope > .landing-sequence-screen'),
    '--landing-screen-top',
  );
  // The ground, the title block and the foot (Dec 14 added the title block).
  expect(screens).toHaveLength(3);
  for (const value of screens) expect(value).toMatch(/px$/);
  await expect
    .poll(() =>
      page.evaluate(() =>
        getComputedStyle(
          document.querySelector('[data-landing-section="hero"] .exploded-stage')!,
          '::before',
        ).maskImage.includes('blob:'),
      ),
    )
    .toBe(true);
  expect(await inline(page.locator('[data-landing]'), '--landing-field')).toEqual(['']);
});

test('a reader who asked for less data fetches a page only when they reach for its link', async ({
  page,
}) => {
  // Next fetches every linked page once its link is in view: about 350 KB behind each page view.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: Object.assign(new EventTarget(), { saveData: true, effectiveType: '4g' }),
    });
  });
  const fetched: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.searchParams.has('_rsc')) fetched.push(url.pathname);
  });
  await page.goto('/foundations/space');
  const nav = page.locator('nav.docs-nav-desktop');
  await expect(nav.getByRole('link', { name: 'Tabs', exact: true })).toBeVisible();
  await page.waitForTimeout(1000);
  expect(fetched).toEqual([]);

  await nav.getByRole('link', { name: 'Tabs', exact: true }).hover();
  await expect.poll(() => fetched.some((path) => path.startsWith('/components/tabs'))).toBe(true);
  expect(fetched.every((path) => path.startsWith('/components/tabs'))).toBe(true);
  await nav.getByRole('link', { name: 'Tabs', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tabs' })).toBeVisible();
});

test('by default every page linked in the nav is fetched ahead, so a switch never waits', async ({
  page,
}) => {
  const fetched = new Set<string>();
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.searchParams.has('_rsc')) fetched.add(url.pathname.split('/__next')[0]!);
  });
  await page.goto('/foundations/space');
  await expect.poll(() => fetched.has('/components/button')).toBe(true);
});

test('switching to a component page uses its plain path and never loads the page twice', async ({
  page,
}) => {
  // The study's `?style=` suffix used to ride on every nav link and was restored by a router
  // navigation on arrival. A link with a query cannot use the page Next has prefetched, so
  // each switch waited on the network, and each arrival fetched and rendered the page again.
  await page.goto('/components/button');
  await expect(page).toHaveURL(/\/components\/button\?style=quiet-instrument$/);
  const nav = page.locator('nav.docs-nav-desktop');
  for (const href of await nav
    .getByRole('link')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')))) {
    expect(href).not.toContain('?');
  }

  const styled: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.searchParams.has('_rsc') && url.searchParams.has('style')) styled.push(url.pathname);
  });
  await nav.getByRole('link', { name: 'Tabs', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tabs' })).toBeVisible();
  // The address still gains the suffix, without a navigation.
  await expect(page).toHaveURL(/\/components\/tabs\?style=quiet-instrument$/);
  await page.waitForTimeout(500);
  expect(styled).toEqual([]);

  // Back and forward still work across the rewritten addresses.
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Button' })).toBeVisible();
  await page.goForward();
  await expect(page.getByRole('heading', { level: 1, name: 'Tabs' })).toBeVisible();
});
