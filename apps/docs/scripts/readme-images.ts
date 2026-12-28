/**
 * Draws the pictures in the repository's README from the running docs site, in light and dark.
 *
 *   node apps/docs/scripts/readme-images.ts [--only mark,build,parts,construction,charts]
 *     [--modes light,dark] [--base http://localhost:3000] [--out .github/assets]
 *
 * Needs the docs server running (`pnpm dev`) and ffmpeg on the PATH. Run it again when the
 * tokens, the landing sequence, a shown component or a shown chart changes. Sets and modes are
 * independent, so separate runs can share one server.
 *
 * Animated pictures also get a light `-still` for readers who ask for reduced motion.
 *
 * - `mark`: the bracket set as an SVG. Its courses seat once, from the ground up, on the fold;
 *   with reduced motion they are seated from the start.
 * - `build`: the landing sequence, from Parts to Built and back. Each frame is one scroll
 *   position, so the result does not depend on how fast this machine paints. The "Scroll to
 *   build" words are left out, because a picture cannot be scrolled.
 * - `parts`: gallery plates from `record-gallery.ts`, played with real input.
 * - `construction`: Button's measured anatomy and the roof fold, each set on a plate.
 * - `charts`: chart plates, still, once their drawing is built.
 */
import { execFile, execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';

const args = new Map<string, string>();
for (let index = 2; index < process.argv.length; index += 2) {
  args.set(process.argv[index]!.replace(/^--/, ''), process.argv[index + 1] ?? '');
}
type Mode = 'light' | 'dark';
const base = args.get('base') || 'http://localhost:3000';
const out = resolve(args.get('out') || '.github/assets');
const modes = (args.get('modes') || 'light,dark').split(',') as Mode[];

const plates = ['button', 'switch', 'tabs', 'menu', 'plan', 'approval-gate'];
const charts = ['ring', 'bar-prism', 'line', 'heatmap'];

async function open(browser: Browser, mode: Mode, path: string, size: Size) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: size.scale,
    colorScheme: mode,
  });
  const page = await context.newPage();
  await page.goto(`${base}${path}`, { waitUntil: 'load' });
  await page.addStyleTag({
    content: `
      nextjs-portal { display: none !important; }
      html { scrollbar-width: none; }
      .gallery-plate-head > :first-child > .text-muted { display: none; }`,
  });
  await page.evaluate(() => document.fonts.ready);
  return page;
}
type Size = { width: number; height: number; scale: number };
const plateSize: Size = { width: 640, height: 480, scale: 2 };

async function mark(browser: Browser, mode: Mode) {
  const page = await open(browser, mode, '/', { width: 1440, height: 900, scale: 1 });
  const svg = await page.evaluate(() => {
    const figure = document.querySelector('[data-landing-bracket] svg')!;
    const hex = (name: string) => {
      const context = document.createElement('canvas').getContext('2d')!;
      context.fillStyle = getComputedStyle(figure).getPropertyValue(name);
      context.fillRect(0, 0, 1, 1);
      const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
      return `#${[r, g, b].map((value) => value!.toString(16).padStart(2, '0')).join('')}`;
    };
    const root = getComputedStyle(document.documentElement);
    const fold = root.getPropertyValue('--zao-motion-easing-fold-enter').trim();
    const grade = root.getPropertyValue('--zao-motion-duration-grade-1').trim();
    const parts = [...figure.querySelectorAll<SVGGElement>('[data-course]')].map((part) => {
      const [outline, crease] = [...part.querySelectorAll('path')].map((path) =>
        path.getAttribute('d'),
      );
      return `<g class="c${part.dataset.course}"><path d="${outline}"/><path class="crease" d="${crease}"/></g>`;
    });
    // Each course opens 4 fen above the one below it, then seats once the course below has.
    const courses = [1, 2, 3, 4, 5].map(
      (course) => `.c${course}{--open:${course * -4}px;animation-delay:${500 + course * 110}ms}`,
    );
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -20 130 115" role="img" aria-label="A Song bracket set">
<style>
path{fill:${hex('--zao-color-bg-canvas')};stroke:${hex('--zao-color-fg-default')};stroke-linejoin:round;stroke-linecap:round}
.crease{fill:none;stroke:${hex('--zao-color-border-strong')};stroke-width:.75}
@media (prefers-reduced-motion:no-preference){
g{animation:seat ${grade} ${fold} both}
${courses.join('\n')}
@keyframes seat{from{transform:translateY(var(--open,0))}}
}
</style>
${parts.join('\n')}
</svg>
`;
  });
  await writeFile(join(out, `mark-${mode}.svg`), svg);
  await page.context().close();
}

async function build(browser: Browser, mode: Mode) {
  const page = await open(browser, mode, '/', { width: 1440, height: 900, scale: 1 });
  await page.addStyleTag({ content: '.landing-sequence-words { visibility: hidden; }' });
  await page.locator('[data-landing-section="hero"][data-sequence]').waitFor();
  await page.waitForTimeout(1500);

  const frames: Buffer[] = [];
  const delay: number[] = [];
  const frame = async (screens: number, ms: number) => {
    await page.evaluate(async (top) => {
      window.scrollTo(0, top);
      for (let i = 0; i < 2; i++) await new Promise((done) => requestAnimationFrame(done));
    }, screens * 900);
    frames.push(await page.screenshot());
    delay.push(ms);
  };
  const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  const step = 60;
  // The build takes 1.5 screens; the title block has faded by 1.8, before the window steps back.
  const run = async (from: number, to: number, frames: number) => {
    for (let i = 1; i < frames; i++) await frame(from + (to - from) * ease(i / frames), step);
  };
  await frame(0, 1600);
  await run(0, 1.5, 54);
  await frame(1.5, 900);
  await run(1.5, 1.8, 8);
  await frame(1.8, 2400);
  await run(1.8, 0, 32);

  await page.context().close();

  // Next ships sharp. A GIF of these frames is three times the size.
  const sharp = createRequire(createRequire(import.meta.url).resolve('next'))('sharp');
  await sharp(frames, { join: { animated: true } })
    .webp({ quality: 72, effort: 4, loop: 0, delay })
    .toFile(join(out, `build-${mode}.webp`));
  if (mode === 'light') {
    await sharp(frames[0]).webp({ quality: 90 }).toFile(join(out, 'build-still.webp'));
  }
}

async function parts(mode: Mode) {
  const dir = await mkdtemp(join(tmpdir(), 'readme-parts-'));
  const recorder = fileURLToPath(new URL('record-gallery.ts', import.meta.url));
  // Two at a time: more recorders would compete for frames.
  const half = Math.ceil(plates.length / 2);
  const logs = await Promise.all(
    [plates.slice(0, half), plates.slice(half)].map((some) =>
      promisify(execFile)('node', [
        ...[recorder, '--plates', some.join(','), '--modes', mode],
        ...['--base', base, '--out', dir, '--unnumbered'],
      ]),
    ),
  );
  console.log(logs.map((log) => log.stdout.trim()).join('\n'));
  const order = ['button', 'switch', 'tabs', 'menu', 'composer', 'plan', 'approval-gate'];
  for (const id of plates) {
    const name = `${String(order.indexOf(id) + 1).padStart(2, '0')}-${id}`;
    const gif = join(dir, mode, `${name}.gif`);
    await copyFile(gif, join(out, `${id}-${mode}.gif`));
    // Each recording ends at rest. `-update` overwrites one file, so the last frame is kept.
    const still = ['-update', '1', join(out, `${id}-still.png`)];
    if (mode === 'light') execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', gif, ...still]);
  }
  await rm(dir, { recursive: true, force: true });
}

/** Sets a figure on a gallery plate: a recessed ground, a + in each corner, a name and a word. */
async function plate(page: Page, name: string, figure: Figure) {
  await page.locator(figure.selector).first().waitFor();
  await page.waitForTimeout(1200);
  await page.evaluate((view) => {
    const source = document.querySelector<SVGSVGElement>(view.selector)!;
    const fen = (value: number) => `calc(var(--zao-space-1) * ${value})`;
    const add = (parent: Element, style: Partial<CSSStyleDeclaration>, text = '') => {
      const node = document.createElement('div');
      Object.assign(node.style, style);
      node.textContent = text;
      parent.append(node);
      return node;
    };
    // Beside its source, so the drawing keeps the styles its page gives it.
    const sheet = add(source.parentElement!, {
      position: 'fixed',
      inset: '0',
      zIndex: '2147483647',
      display: 'grid',
      placeItems: 'center',
      paddingBlock: `${fen(12)} ${fen(10)}`,
      backgroundColor: 'var(--zao-color-bg-sunken)',
      color: 'var(--zao-color-fg-default)',
    });
    for (const block of ['top', 'bottom'] as const) {
      for (const inline of ['left', 'right'] as const) {
        const corner = add(sheet, {
          position: 'absolute',
          [block]: fen(2),
          [inline]: fen(2),
          width: '7px',
          height: '7px',
        });
        const ink = 'var(--zao-color-border-default)';
        add(corner, { position: 'absolute', inset: '3px 0', backgroundColor: ink });
        add(corner, { position: 'absolute', inset: '0 3px', backgroundColor: ink });
      }
    }
    const row = {
      position: 'absolute',
      insetInline: fen(6),
      display: 'flex',
      justifyContent: 'space-between',
      font: '400 12px / 16px var(--zao-type-code-font-family)',
    } as const;
    const muted = { color: 'var(--zao-color-fg-muted)' };
    const head = add(sheet, { ...row, top: fen(5) });
    add(head, {}, view.name);
    add(head, muted, view.verb);
    const foot = add(sheet, { ...row, bottom: fen(5), justifyContent: 'center', gap: fen(6) });
    for (const note of view.notes) add(foot, muted, note);
    const drawing = source.cloneNode(true) as SVGSVGElement;
    // The fold's fractions sit left of their drop here, clear of the profile line.
    for (const label of drawing.querySelectorAll('text')) {
      if (!label.textContent?.startsWith('1/')) continue;
      label.setAttribute('text-anchor', 'end');
      label.setAttribute('x', String(Number(label.getAttribute('x')) - 14));
    }
    Object.assign(drawing.style, { width: view.width, maxWidth: 'none', height: 'auto' });
    sheet.append(drawing);
  }, figure);
  await page.screenshot({ path: join(out, name) });
  await page.context().close();
}
type Figure = { selector: string; name: string; verb: string; width: string; notes: string[] };

async function construction(browser: Browser, mode: Mode) {
  await Promise.all([
    open(browser, mode, '/components/button', plateSize).then((page) =>
      plate(page, `depth-${mode}.png`, {
        selector: 'svg.docs-anatomy-drawing',
        name: 'Depth',
        verb: 'Drawn',
        width: '480px',
        notes: ['1 face', '2 side planes', '3 fixed base'],
      }),
    ),
    open(browser, mode, '/foundations/motion', plateSize).then((page) =>
      plate(page, `motion-${mode}.png`, {
        selector: '.docs-fold svg',
        name: 'Motion',
        verb: 'Derived',
        width: '500px',
        notes: ['each purlin folds half as far as the last'],
      }),
    ),
  ]);
}

async function chartStills(browser: Browser, mode: Mode) {
  await Promise.all(
    charts.map(async (id) => {
      const page = await open(browser, mode, `/gallery/charts?plate=${id}&record`, plateSize);
      await page.locator('[data-gallery-ready]').waitFor();
      // Every chart arrives as its drawing, builds, and the ring then grows to its reading.
      await page.waitForTimeout(3500);
      await page.locator('[data-arrival]').waitFor({ state: 'detached' });
      await page.screenshot({ path: join(out, `${id}-${mode}.png`) });
      await page.context().close();
    }),
  );
}

const sets = {
  mark,
  build,
  parts: (_: Browser, mode: Mode) => parts(mode),
  construction,
  charts: chartStills,
};
const only = (args.get('only') || Object.keys(sets).join(',')).split(',') as (keyof typeof sets)[];

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true });
try {
  for (const set of only) {
    if (!sets[set]) throw new Error(`Unknown set ${set}; use ${Object.keys(sets).join(', ')}`);
    await Promise.all(modes.map((mode) => sets[set](browser, mode)));
    console.log(`${set}: ${modes.join(', ')}`);
  }
} finally {
  await browser.close();
}
