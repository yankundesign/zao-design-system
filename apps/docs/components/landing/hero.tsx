'use client';

import { memo, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowDown } from 'iconoir-react';
import { Button, Tabs } from '@zao/react';
import { DepthScaleControl, useDepthScale } from '../depth-scale';
import { ExplodedStage } from '../exploded-stage';
import type { ExplodedLayer, ExplodedPose, KeepOut } from '../exploded-stage';
import { BracketSetInstrument } from './bracket-instrument';
import { ButtonLink } from './button-link';
import { footLeaves, titleGone, titleHolds, useSequenceStage } from './landing-sequence';
import type { SequenceScene } from './landing-sequence';
import { closeShare, holdToEnd, lerp, linearStops, seatedAt } from './sequence-timing';
import { ShowcaseWindow, showcaseParts } from './showcase';

/** The workspace's layers, back to front. Selectors name the published parts on each layer. */
const layers: ExplodedLayer[] = [
  {
    id: 'canvas',
    name: '00 canvas',
    detail: '00 Canvas: the ground every part stands on.',
  },
  {
    id: 'surface',
    name: '01 surface · 三等 · 4px',
    detail: '01 Surface: the window, its bar and the assistant panel, 4px above the canvas.',
    root: true,
  },
  {
    id: 'card',
    name: '02 cards · 三等 · 4px',
    detail:
      '02 Cards: Storage, Seats and Requests, third-grade timber resting 4px above their base.',
    selectors: [
      '[data-zao-component="card"]',
      '[data-zao-component="table"]',
      '[data-zao-component="composer"]',
      '[data-zao-component="message"][data-zao-kind="user"]',
    ],
  },
  {
    id: 'control',
    name: '03 controls · 七等 · 3px',
    detail:
      '03 Controls: Tabs, Buttons, the Switch, Progress and the Composer, seventh grade, 3px above their base.',
    selectors: [
      '[data-zao-component="button"]',
      '[data-zao-component="icon-button"]',
      '[data-zao-component="switch"]',
      '[data-zao-component="progress"]',
      '[data-zao-component="menu"]',
      '.tabs-list',
    ],
  },
  {
    id: 'overlay',
    name: '04 overlay · 五等',
    detail: '04 Overlay: the View menu, a floating plane owned by its trigger.',
  },
  {
    id: 'focus',
    name: '05 focus · ink',
    detail: '05 Focus: ink brackets mark where the keyboard is.',
  },
];

/** Layout position inside the window. Offsets ignore transforms, so the drawing can be tilted. */
function relative(element: Element | null, root: HTMLElement) {
  if (!(element instanceof HTMLElement)) return null;
  let left = 0;
  let top = 0;
  let node: HTMLElement | null = element;
  while (node && node !== root && node !== root.offsetParent) {
    left += node.offsetLeft;
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  if (node === root.offsetParent) {
    left -= root.offsetLeft;
    top -= root.offsetTop;
  }
  return { left, top, width: element.offsetWidth, height: element.offsetHeight };
}

/** Decorative content for the layers that the resting window does not show. */
function extras(root: HTMLElement) {
  const trigger = relative(root.querySelector('[data-zao-component="menu"] button'), root);
  const action = relative(
    root.querySelector('[data-zao-component="button"][data-zao-variant="primary"]'),
    root,
  );
  const gap = 6;
  return {
    canvas: <div className="exploded-plate" />,
    overlay: trigger ? (
      <div
        data-zao-slot="popup"
        className="exploded-overlay construction-shading material-overlay popup-construction construction-planes p-1 text-default"
        style={{ left: trigger.left, top: trigger.top + trigger.height + 4, minWidth: 176 }}
      >
        {['All requests', 'Members', 'Reset example'].map((item, index) => (
          <div
            key={item}
            className={`menu-item-construction flex min-h-control items-center px-3 type-body${index === 1 ? ' bg-hover' : ''}`}
          >
            {item}
          </div>
        ))}
      </div>
    ) : null,
    focus: action ? (
      <div
        className="exploded-focus"
        style={{
          left: action.left - gap,
          top: action.top - gap,
          width: action.width + gap * 2,
          height: action.height + gap * 2,
        }}
      />
    ) : null,
  };
}

/*
 * Nov 12: the drawing has to stay at 60 FPS while a person points at it. A pick used to re-render
 * the whole hero, the working window included. The picked layer now lives in a small store that
 * only the captions read, and the window and the bracket set skip renders that change nothing.
 */
const Workspace = memo(ShowcaseWindow);
const BracketSet = memo(BracketSetInstrument);

function createPickStore() {
  let current: ExplodedLayer | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set: (layer: ExplodedLayer | null) => {
      if (layer === current) return;
      current = layer;
      for (const listener of listeners) listener();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

type PickStore = ReturnType<typeof createPickStore>;

const usePicked = (store: PickStore) => useSyncExternalStore(store.subscribe, store.get, store.get);

/** The fallback's caption: Built's note, or the picked layer, or how to pick one. */
function HeroCaption({ store, pose }: { store: PickStore; pose: ExplodedPose }) {
  const picked = usePicked(store);
  return (
    <p className="landing-hero-caption type-caption text-muted" aria-live="polite">
      {pose === 'built'
        ? `Built: a working workspace and its assistant, made from ${showcaseParts.length} ZAO components. Approve the waiting requests.`
        : (picked?.detail ??
          'One workspace, built from shared parts: six layers along the depth axis. Point at a layer, or focus the drawing and use the arrow keys.')}
    </p>
  );
}

const headline = 'ZAO is the foundation for how we build.';

/** Where assembly progress `a` (0 Parts, 1 Built) falls on the scene's timeline. */
const during = (scene: SequenceScene, a: number) =>
  scene.build[0] + (scene.build[1] - scene.build[0]) * a;

/**
 * A reading that steps: its values stand in one column behind a one-line window, and the column
 * moves a whole line at each step. One transform on the scroll timeline, so the page is never
 * written while the reader scrolls.
 */
function Stepped({
  values,
  steps,
  scene,
}: {
  values: string[];
  /** Assembly progress at which each value after the first arrives. */
  steps: number[];
  scene: SequenceScene | null;
}) {
  const strip = useRef<HTMLSpanElement>(null);
  const key = `${values.join(' ')}|${steps.join(' ')}`;
  useEffect(() => {
    const element = strip.current;
    if (!element || !scene) return;
    const at = (index: number) => `translateY(${(-100 * index) / values.length}%)`;
    const frames: Keyframe[] = [{ offset: 0, transform: at(0), easing: 'step-end' }];
    steps.forEach((a, index) =>
      frames.push({ offset: during(scene, a), transform: at(index + 1), easing: 'step-end' }),
    );
    const animation = element.animate(holdToEnd(frames), {
      timeline: scene.timeline,
      fill: 'both',
      ...scene.range,
    });
    return () => animation.cancel();
    // `key` stands for the values and their steps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, key]);
  return (
    <span className="landing-title-window">
      <span ref={strip} className="landing-title-strip">
        {values.map((value, index) => (
          <span key={index}>{value}</span>
        ))}
      </span>
    </span>
  );
}

/**
 * The first screen's title block (Dec 14, Yankun; reopens LS1): the sheet names itself before
 * anything is built. ZAO 造, the headline, and two readings that step with the scroll: how many
 * of the six layers have seated, and the drawing's scale against the built window. It holds its
 * finished readings over the built window, then fades before the window steps back, where the
 * page's own heading takes over.
 */
function SequenceTitle({
  scene,
  fitScale,
  onTaken,
}: {
  scene: SequenceScene | null;
  fitScale: number | null;
  onTaken: (box: KeepOut | null) => void;
}) {
  const block = useRef<HTMLDivElement>(null);
  const count = layers.length;

  /*
   * The corner of the stage the block takes, in the stage's own pixels, with the block's margin
   * again on its far sides: the drawing's fit keeps its tags clear of it. The block is laid out
   * in the screen box, so its offsets are the screen's and no scroll position enters.
   */
  useEffect(() => {
    const element = block.current;
    if (!element || !scene) return;
    const margin = element.offsetLeft;
    onTaken({
      width: (element.offsetLeft + element.offsetWidth + margin - scene.origin.left) / scene.parts,
      height: (element.offsetTop + element.offsetHeight + margin - scene.origin.top) / scene.parts,
      // The stage is centred on the screen, so the room past its far edge is its near offset.
      spare: Math.max(0, scene.origin.left - margin) / scene.parts,
    });
    return () => onTaken(null);
  }, [scene, onTaken]);

  useEffect(() => {
    const element = block.current;
    if (!element || !scene) return;
    const [built, back] = [scene.build[1], scene.back[0]];
    const animation = element.animate(
      holdToEnd([
        { offset: 0, opacity: 1 },
        { offset: built + (back - built) * titleHolds, opacity: 1 },
        { offset: built + (back - built) * titleGone, opacity: 0 },
      ]),
      { timeline: scene.timeline, fill: 'both', ...scene.range },
    );
    return () => animation.cancel();
  }, [scene]);

  // The turn follows the fold's facets, so the scale is read at each of its purlins.
  const facets = 5;
  const purlins = Array.from({ length: facets + 1 }, (_, index) => index / facets);
  const scales = purlins.map((u) => {
    if (!scene || fitScale === null) return '–';
    const q = scene.ease(u);
    const drawn = lerp(scene.parts, scene.built, q) * (1 - (1 - q) * (1 - fitScale));
    return (drawn / scene.built).toFixed(2);
  });

  return (
    <div className="landing-sequence-screen landing-sequence-head">
      <div ref={block} className="landing-title-block">
        <p className="landing-title-name type-display">
          ZAO <span className="text-muted">造</span>
        </p>
        <p className="landing-title-line type-body text-default text-pretty">{headline}</p>
        <dl
          className="landing-title-readings docs-leaders type-code figures-tabular"
          aria-hidden="true"
        >
          <div>
            <dt>layers seated</dt>
            <dd>
              <Stepped
                values={Array.from({ length: count + 1 }, (_, index) => String(index))}
                steps={layers.map((_, index) => seatedAt(index, count))}
                scene={scene}
              />
              /{count}
            </dd>
          </div>
          <div>
            <dt>scale</dt>
            <dd>
              <Stepped
                values={scales}
                steps={purlins.slice(1).map((u) => closeShare + (1 - closeShare) * u)}
                scene={scene}
              />
            </dd>
          </div>
        </dl>
        <p className="sr-only">
          One workspace, drawn in {count} layers. Scrolling seats them one at a time and brings the
          drawing to full scale.
        </p>
      </div>
    </div>
  );
}

/**
 * The first screen's foot (Dec 14, Yankun; replaces the Nov 12 hint plate): the 举折 roof profile
 * the motion curves come from, as the scroll's own mark. A dot climbs its five facets while the
 * five gaps close, and each node takes ink as its layer seats: the eave is the canvas, the ridge
 * the focus layer. A picked layer's note keeps its own line above. Still until the reader scrolls.
 */
function SequenceFoot({ store, scene }: { store: PickStore; scene: SequenceScene | null }) {
  const picked = usePicked(store);
  const foot = useRef<HTMLDivElement>(null);
  const run = useRef<HTMLSpanElement>(null);
  const inks = useRef<(HTMLSpanElement | null)[]>([]);
  // The roof as built: the published exit curve's points, eave to ridge.
  const [profile] = useState(() =>
    linearStops(
      getComputedStyle(document.documentElement).getPropertyValue('--zao-motion-easing-fold-exit'),
    ),
  );
  const count = layers.length;

  useEffect(() => {
    const footElement = foot.current;
    const runElement = run.current;
    if (!scene || !footElement || !runElement || profile.length < 2) return;
    const options = { timeline: scene.timeline, fill: 'both' as const, ...scene.range };
    const facets = profile.length - 1;
    const running = [
      // The dot reaches a node as that node's layer seats; the ridge when the last gap closes.
      runElement.animate(
        holdToEnd(
          profile.map((point, index) => ({
            offset: during(scene, (index / facets) * closeShare),
            transform: `translate(${point.x * 100}%, ${(1 - point.y) * 100}%)`,
          })),
        ),
        options,
      ),
      footElement.animate(
        holdToEnd([
          { offset: 0, opacity: 1 },
          { offset: during(scene, closeShare), opacity: 1 },
          { offset: during(scene, footLeaves), opacity: 0 },
        ]),
        options,
      ),
    ];
    inks.current.forEach((ink, index) => {
      if (!ink) return;
      // Nodes and layers pair off from the ground up; a roof with fewer nodes shares them out.
      const layer = Math.round((index / facets) * (count - 1));
      running.push(
        ink.animate(
          holdToEnd([
            { offset: 0, opacity: 0, easing: 'step-end' },
            { offset: during(scene, seatedAt(layer, count)), opacity: 1 },
          ]),
          options,
        ),
      );
    });
    return () => {
      for (const animation of running) animation.cancel();
    };
  }, [scene, profile, count]);

  // The mark's plot is 18 by 12 fen; the profile is drawn in that box.
  const plot = { width: 72, height: 48 };
  const px = (point: { x: number; y: number }) =>
    `${(point.x * plot.width).toFixed(2)},${((1 - point.y) * plot.height).toFixed(2)}`;

  return (
    <div ref={foot} className="landing-sequence-screen landing-sequence-foot">
      <p className="landing-sequence-pick type-caption text-muted" aria-live="polite">
        {picked?.detail}
      </p>
      <div className="landing-sequence-hint">
        <span className="landing-roofline" aria-hidden="true">
          <svg
            className="landing-roofline-drawing"
            viewBox={`0 0 ${plot.width} ${plot.height}`}
            focusable="false"
          >
            <path className="landing-roofline-ground" d={`M0 ${plot.height}H${plot.width}`} />
            <polyline className="landing-roofline-profile" points={profile.map(px).join(' ')} />
          </svg>
          {profile.map((point, index) => (
            <span
              key={index}
              className="landing-roofline-node"
              style={{ left: `${point.x * 100}%`, top: `${(1 - point.y) * 100}%` }}
            >
              <span
                className="landing-roofline-ink"
                ref={(node) => {
                  inks.current[index] = node;
                }}
              />
            </span>
          ))}
          <span ref={run} className="landing-roofline-run">
            <span className="landing-roofline-dot" />
          </span>
        </span>
        <p className="landing-sequence-words type-body font-medium text-default">Scroll to build</p>
      </div>
    </div>
  );
}

/**
 * Section 1 (finish plan WP 3.2; landing sequence, Nov 2026). On desktop with motion allowed,
 * the sequence opens on the workspace taken apart across the whole screen, builds it as the
 * reader scrolls, and sets it into the page under this copy (LS1–LS7). Otherwise this is the
 * Oct 11 hero: the copy, then the drawing at rest on Parts with its Parts/Built switch (LS10,
 * LS12). Nothing moves on its own.
 */
export function LandingHero({ contact, lift }: { contact: number; lift: number }) {
  const sequence = useSequenceStage();
  const { active, phase } = sequence;
  const [switched, setSwitched] = useState<ExplodedPose>('parts');
  const [pickStore] = useState(createPickStore);
  const { scale, setScale, style } = useDepthScale(contact, lift);
  const reset = useRef<(() => void) | null>(null);
  const [fitScale, setFitScale] = useState<number | null>(null);
  const onFit = useCallback((value: number) => setFitScale(value), []);
  const [taken, setTaken] = useState<KeepOut | null>(null);
  // Done, the workspace rests built in its slot, as the sequence left it.
  const pose = active ? sequence.pose : phase === 'done' ? 'built' : switched;

  return (
    <section
      ref={sequence.section}
      aria-labelledby="landing-title"
      className="landing-hero"
      data-landing-section="hero"
      data-sequence={active ? '' : undefined}
    >
      <div className="landing-hero-copy">
        <div className="landing-hero-head flex flex-col gap-4">
          <p className="type-caption text-muted">v0.1 · Su 素 · In progress</p>
          <h1 id="landing-title" className="landing-hero-title type-display text-balance">
            {headline}
          </h1>
        </div>
        <div className="landing-hero-lede flex flex-col gap-5">
          <p className="landing-hero-subline type-body text-muted text-pretty">
            An experimental design system at the boundary of 2D clarity and 3D presence, built for
            people and agents.
          </p>
          <div className="landing-hero-actions flex flex-wrap items-center gap-3">
            <ButtonLink
              href="https://github.com/yankundesign/zao-design-system"
              variant="secondary"
              external
            >
              View on GitHub
            </ButtonLink>
            {/* LS7: a hint down the page to the room, not an action. */}
            <a href="#components" className="landing-hint-link">
              Browse components
              <ArrowDown className="landing-hint-icon" aria-hidden="true" focusable="false" />
            </a>
          </div>
        </div>
        {/* Oct 11 (A): the bracket set returns beside the headline. */}
        <div className="landing-hero-mark">
          <BracketSet />
        </div>
      </div>

      {phase === 'done' ? null : active ? (
        // The whole screen's ground behind Parts; Built covers the screen by itself.
        <div
          className="landing-sequence-screen landing-sequence-ground"
          hidden={pose !== 'parts'}
          aria-hidden="true"
        />
      ) : (
        <div className="landing-hero-controls">
          <Tabs.Root
            className="shrink-0 [&>.tabs-viewport]:max-w-none"
            value={switched}
            onValueChange={(value) => {
              if (value === 'parts' || value === 'built') {
                pickStore.set(null);
                setSwitched(value);
              }
            }}
          >
            <Tabs.List variant="secondary" role="radiogroup" aria-label="Workspace view">
              <Tabs.Tab
                value="parts"
                role="radio"
                aria-checked={switched === 'parts'}
                aria-selected={undefined}
              >
                Parts
              </Tabs.Tab>
              <Tabs.Tab
                value="built"
                role="radio"
                aria-checked={switched === 'built'}
                aria-selected={undefined}
              >
                Built
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.Root>
          <HeroCaption store={pickStore} pose={pose} />
        </div>
      )}

      <div ref={sequence.slot} className="landing-sequence-slot">
        <div
          ref={sequence.stage}
          className="landing-sequence-stage"
          data-ground={active && pose === 'parts' ? 'screen' : 'stage'}
        >
          <ExplodedStage
            // A session that has already played the sequence starts the stage at Built: the
            // server rendered the fallback's Parts, and switching would flash the copies.
            key={sequence.restored ? 'restored' : 'stage'}
            layers={layers}
            pose={pose}
            label="North workspace, taken apart into six layers"
            extras={extras}
            onPick={pickStore.set}
            onFit={onFit}
            keepOut={active ? taken : null}
            scrub={active ? sequence.scrub : null}
            pickable={active ? sequence.pickable : true}
          >
            <Workspace style={style} scale={scale} resetRef={reset} />
          </ExplodedStage>
        </div>
      </div>

      {phase === 'done' ? null : active ? (
        <>
          <SequenceTitle scene={sequence.scene} fitScale={fitScale} onTaken={setTaken} />
          <SequenceFoot store={pickStore} scene={sequence.scene} />
        </>
      ) : (
        <div className="landing-hero-tools">
          <DepthScaleControl scale={scale} onScaleChange={setScale} />
          <Button
            variant="quiet"
            size="small"
            disabled={pose !== 'built'}
            onClick={() => reset.current?.()}
          >
            Reset example
          </Button>
        </div>
      )}
    </section>
  );
}
