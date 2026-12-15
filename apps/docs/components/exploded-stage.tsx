'use client';

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type {
  CSSProperties,
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  ReactNode,
  TransitionEvent,
} from 'react';
import { assemblySteps, closeShare, holdToEnd, seatedAt, seating } from './landing/sequence-timing';
import './exploded-stage.css';

export interface ExplodedLayer {
  id: string;
  /**
   * Short name for the tag beside the layer, such as "02 cards". Its first word is the layer's
   * number, which is all a narrow stage has room to show.
   */
  name: string;
  /** What the live caption says when the layer is picked. */
  detail: string;
  /**
   * Selectors that put an element on this layer. An element takes the layer of its own match;
   * unmatched content inherits the nearest matched ancestor.
   */
  selectors?: string[];
  /** The layer that owns the composition's root element and its unmatched content. */
  root?: boolean;
}

export type ExplodedPose = 'parts' | 'built';

/**
 * Landing sequence, WP 2.1: scrolling assembles the drawing. The drawing is in Parts at `start`
 * and Built at `end`, as offsets (0–1) of `timeline`; the layers seat from the ground up (LS2).
 */
export interface ExplodedScrub {
  timeline: AnimationTimeline;
  /** The stretch of the timeline the offsets are shares of; the whole of it when omitted. */
  range?: { rangeStart: string; rangeEnd: string };
  start: number;
  end: number;
  /** The fold-enter curve, which shapes each gap's close and the drawing's turn. */
  ease: (t: number) => number;
}

/** The fixed tilt of the drawing: how far the depth axis leans toward the reader. */
const tilt = (54 * Math.PI) / 180;

interface Fit {
  /** Translation that centers the drawing in the stage, in px. */
  x: number;
  y: number;
  /** Uniform scale, depth included, that keeps every layer inside the stage. */
  scale: number;
  /** Turn about the depth axis, in degrees: a full turn for wide work, a smaller one for tall. */
  turn: number;
  /** Narrow stages draw the parts smaller than the working window, so the stage shortens. */
  compact: boolean;
  height: number;
  /** The drawing's top and bottom inside the stage, for picking. */
  top: number;
  bottom: number;
  /** What the tags' positions are worked out from: the window's size and place, and the gap. */
  width: number;
  windowHeight: number;
  left: number;
  topInset: number;
  gap: number;
  /** A stage too narrow for whole tags beside the drawing shows each layer's number only. */
  short: boolean;
}

const px = (value: string) => Number.parseFloat(value) || 0;

/**
 * Where every layer lands in the Parts pose (orthographic: rotate, then drop depth), and the
 * scale and offset that fit them in the stage. Only layout sizes are read, so transforms do not
 * disturb the measurement.
 */
/** A box at the stage's top-left corner that the drawing and its tags keep clear of. */
export interface KeepOut {
  width: number;
  height: number;
  /** Room beside the stage's far edge that the drawing may move into. */
  spare: number;
}

function fitDrawing(
  stage: HTMLElement,
  live: HTMLElement,
  count: number,
  keepOut: KeepOut | null,
): Fit {
  const width = live.offsetWidth;
  const height = live.offsetHeight;
  const style = getComputedStyle(stage);
  const gap = px(style.getPropertyValue('--exploded-gap'));
  const pick = px(style.getPropertyValue('--exploded-pick'));
  const room = {
    full: px(style.getPropertyValue('--exploded-tag-room')),
    short: px(style.getPropertyValue('--exploded-tag-room-short')),
  };
  const pad = {
    top: px(style.paddingTop),
    right: px(style.paddingRight),
    bottom: px(style.paddingBottom),
    left: px(style.paddingLeft),
  };
  const turn = width >= height * 1.1 ? -36 : -16;
  const theta = (turn * Math.PI) / 180;
  const corners: [number, number][] = [
    [0, 0],
    [width, 0],
    [0, height],
    [width, height],
  ];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let index = 0; index < count; index++) {
    for (const depth of [index * gap, index * gap + pick]) {
      for (const [cx, cy] of corners) {
        const dx = cx - width / 2;
        const dy = cy - height / 2;
        const x = dx * Math.cos(theta) - dy * Math.sin(theta);
        const y =
          (dx * Math.sin(theta) + dy * Math.cos(theta)) * Math.cos(tilt) - depth * Math.sin(tilt);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
  }
  /*
   * Dec 14: the tags stand upright in a gutter left of the drawing, in screen space, so the
   * drawing gives them room at its own left edge (each layer's top-left corner is its leftmost
   * point). Whole tags where they cost the drawing little; the layer's number alone where they
   * would shrink it by more than a fifth, as on a phone.
   */
  const byHeight = height / (maxY - minY);
  const fitWith = (gutter: number) => Math.min(1, (width - gutter) / (maxX - minX), byHeight);
  const short = fitWith(room.full) < 0.8 * fitWith(0);
  const gutter = short ? room.short : room.full;
  let scale = fitWith(gutter);
  const frame = (drawing: number) => {
    const drawn = drawing * (maxY - minY);
    // Shorten the stage only when the drawing would leave most of it empty.
    const compact = drawn < (height * 2) / 3;
    const stageHeight = compact ? drawn + pad.top + pad.bottom : height + pad.top + pad.bottom;
    // Centers, in the live window's coordinates (its top-left sits at the stage padding).
    const centerX = (width + pad.right - pad.left) / 2;
    const centerY = stageHeight / 2 - pad.top;
    return { drawn, compact, stageHeight, centerX, centerY };
  };
  /*
   * The stage's top-left corner may be taken, as by the landing's title block. Where the highest
   * tag would stand under it, the drawing moves aside, into the room the screen leaves beside the
   * stage, and gives up size only when that room runs out.
   */
  let aside = 0;
  let held: ReturnType<typeof frame> | null = null;
  if (keepOut) {
    const taken = { x: keepOut.width - pad.left, y: keepOut.height - pad.top };
    const tagY =
      (Math.sin(theta) * (-width / 2) + Math.cos(theta) * (-height / 2)) * Math.cos(tilt) -
      (count - 1) * gap * Math.sin(tilt);
    const leftAt = (drawing: number) =>
      frame(drawing).centerX - (drawing * (maxX - minX) + gutter) / 2;
    const topAt = (drawing: number) =>
      frame(drawing).centerY + drawing * (tagY - (minY + maxY) / 2);
    if (leftAt(scale) < taken.x && topAt(scale) < taken.y) {
      const open = scale;
      scale = Math.min(scale, (width + keepOut.spare - taken.x - gutter) / (maxX - minX));
      aside = taken.x - leftAt(scale);
      // The stage keeps the height it had: whoever took the corner measured against it.
      held = frame(open);
    }
  }
  const { compact, stageHeight, centerX, centerY } = held ?? frame(scale);
  const drawn = scale * (maxY - minY);
  const x = centerX - width / 2 - (scale * (minX + maxX) - gutter) / 2 + aside;
  const y = centerY - height / 2 - (scale * (minY + maxY)) / 2;
  return {
    x,
    y,
    scale,
    turn,
    compact,
    height: stageHeight,
    top: stageHeight / 2 - drawn / 2,
    bottom: stageHeight / 2 + drawn / 2,
    width,
    windowHeight: height,
    left: pad.left,
    topInset: pad.top,
    gap,
    short,
  };
}

/**
 * Where a layer's top-left corner is painted inside the stage, at tilt `t` (1 Parts, 0 Built) and
 * depth `z`: the assembly's own transform, worked by hand, so a tag can stand beside the corner
 * without being drawn in the tilted plane.
 */
function cornerAt(fit: Fit, t: number, z: number) {
  const scale = 1 - t * (1 - fit.scale);
  const theta = (t * fit.turn * Math.PI) / 180;
  const dx = -fit.width / 2;
  const dy = -fit.windowHeight / 2;
  const x = scale * (dx * Math.cos(theta) - dy * Math.sin(theta));
  const y = scale * (dx * Math.sin(theta) + dy * Math.cos(theta));
  return {
    x: fit.left + fit.width / 2 + t * fit.x + x,
    y:
      fit.topInset +
      fit.windowHeight / 2 +
      t * fit.y +
      y * Math.cos(t * tilt) -
      scale * z * Math.sin(t * tilt),
  };
}

/** A tag ends at its layer's corner and is centred on it. */
const tagTransform = ({ x, y }: { x: number; y: number }) =>
  `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) translate(-100%, -50%)`;

const sameFit = (a: Fit | null, b: Fit) =>
  !!a &&
  a.x === b.x &&
  a.y === b.y &&
  a.scale === b.scale &&
  a.turn === b.turn &&
  a.compact === b.compact &&
  a.height === b.height &&
  a.top === b.top &&
  a.bottom === b.bottom &&
  a.width === b.width &&
  a.windowHeight === b.windowHeight &&
  a.left === b.left &&
  a.topInset === b.topInset &&
  a.gap === b.gap &&
  a.short === b.short;

/** Rounds every number in an attribute, so sub-pixel re-measurements read as no change. */
const settled = (value: string | null) =>
  value?.replace(/-?\d+\.\d+/g, (number) => String(Math.round(Number(number) * 100) / 100)) ?? null;

/**
 * Whether a batch of mutations changed what the window shows. React re-applies an input's `name`
 * and `type` on every render, Base UI re-measures the tab indicator under the stage's scale, and
 * the stage sets `inert` on the window's wrapper; none of them changes the drawing, so none
 * should make the copies stale.
 */
function changed(records: MutationRecord[], root: Node) {
  const before = new Map<Node, Map<string, string | null>>();
  for (const record of records) {
    // The wrapper's own `inert` follows the pose; the copies are cloned from inside it.
    if (record.target === root && record.type === 'attributes') continue;
    if (record.type !== 'attributes' || !record.attributeName) return true;
    const values = before.get(record.target) ?? new Map<string, string | null>();
    if (!values.has(record.attributeName)) values.set(record.attributeName, record.oldValue);
    before.set(record.target, values);
  }
  for (const [target, values] of before) {
    for (const [name, old] of values) {
      if (settled((target as Element).getAttribute(name)) !== settled(old)) return true;
    }
  }
  return false;
}

type Idle = (callback: () => void) => number;

/** Runs work when the page is idle, or soon after where idle callbacks are missing. */
const whenIdle: Idle = (callback) =>
  typeof window.requestIdleCallback === 'function'
    ? window.requestIdleCallback(callback, { timeout: 1000 })
    : window.setTimeout(callback, 120);

const cancelIdle = (handle: number) =>
  typeof window.cancelIdleCallback === 'function'
    ? window.cancelIdleCallback(handle)
    : window.clearTimeout(handle);

/** Elements that would duplicate identity or focus in a static copy. */
const scrubbed = ['id', 'name', 'for', 'aria-labelledby', 'aria-describedby', 'aria-controls'];

function snapshot(source: HTMLElement, layer: ExplodedLayer, layers: ExplodedLayer[]) {
  const copy = source.cloneNode(true) as HTMLElement;
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  copy.removeAttribute('role');
  copy.removeAttribute('aria-label');
  for (const element of [copy, ...copy.querySelectorAll<HTMLElement>('*')]) {
    for (const attribute of scrubbed) element.removeAttribute(attribute);
    if (element.tabIndex >= 0) element.setAttribute('tabindex', '-1');
  }
  // One visibility per layer: matched elements show only on their own layer, and their unmatched
  // content inherits that. The copy's root belongs to the root layer.
  copy.style.visibility = layer.root ? 'visible' : 'hidden';
  for (const other of layers) {
    for (const selector of other.selectors ?? []) {
      copy.querySelectorAll<HTMLElement>(selector).forEach((element) => {
        element.style.visibility = other.id === layer.id ? 'visible' : 'hidden';
      });
    }
  }
  // Copies are paint only: no transitions replay as they appear.
  copy.setAttribute('data-exploded-copy', '');
  return copy;
}

/**
 * The exploded view (finish plan WP 3.1): a real composition taken apart along the depth axis.
 * In the Built pose the live composition is shown and works normally. In the Parts pose it is
 * hidden and static copies of it, one per layer, separate along the axis; each copy shows only
 * its layer's parts, so the geometry is identical. Pointer height or the arrow keys pick a layer
 * and name it. Nothing moves until a person changes the pose; reduced motion switches instantly.
 */
export function ExplodedStage({
  layers,
  pose,
  label,
  extras,
  onPick,
  onFit,
  keepOut = null,
  scrub = null,
  pickable = true,
  children,
}: {
  layers: ExplodedLayer[];
  pose: ExplodedPose;
  label: string;
  /** Decorative layer content keyed by layer id, positioned over the live composition. */
  extras?: (live: HTMLElement) => Partial<Record<string, ReactNode>>;
  onPick?: (layer: ExplodedLayer | null) => void;
  /** The drawing's scale in the Parts pose, each time it is measured. */
  onFit?: (scale: number) => void;
  /** Stage pixels at the top-left corner that something else occupies, such as a title block. */
  keepOut?: KeepOut | null;
  /** Drive the assembly from a scroll timeline; pose changes then swap at once. */
  scrub?: ExplodedScrub | null;
  /** Whether layers can be picked now; the sequence allows it only at Parts' rest. */
  pickable?: boolean;
  children: ReactNode;
}) {
  const live = useRef<HTMLDivElement>(null);
  const hosts = useRef<(HTMLDivElement | null)[]>([]);
  const [shown, setShown] = useState<ExplodedPose>('built');
  const [apart, setApart] = useState(false);
  const [picked, setPicked] = useState(-1);
  const [extraNodes, setExtraNodes] = useState<Partial<Record<string, ReactNode>>>({});
  const [ready, setReady] = useState(false);
  const [fit, setFit] = useState<Fit | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);
  const descriptionId = useId();
  const pointer = useRef<string>('mouse');
  const assemblyRef = useRef<HTMLDivElement>(null);
  const layerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tagRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const inkRefs = useRef<(HTMLSpanElement | null)[]>([]);
  /**
   * Driven, the copies stay alive between swaps and are redrawn only after the window changed:
   * `version` counts the window's changes, and `drawn` is the version the copies show.
   */
  const version = useRef(0);
  const drawn = useRef(-1);
  const fitRef = useRef<Fit | null>(null);

  const pick = useCallback(
    (index: number) => {
      setPicked(index);
      onPick?.(index >= 0 ? layers[index]! : null);
    },
    [layers, onPick],
  );

  const keepOutRef = useRef(keepOut);
  const measure = useCallback(() => {
    if (!stage.current || !live.current) return null;
    const next = fitDrawing(stage.current, live.current, layers.length, keepOutRef.current);
    // An unchanged fit keeps its object, so the scroll-linked keyframes are not rebuilt.
    if (sameFit(fitRef.current, next)) return fitRef.current;
    fitRef.current = next;
    setFit(next);
    return next;
  }, [layers.length]);

  const build = useCallback(() => {
    const source = live.current?.firstElementChild as HTMLElement | null;
    if (!source) return false;
    // Every read comes before the copies are written, so building never forces a layout.
    measure();
    const nodes = extras?.(source);
    layers.forEach((layer, index) => {
      const host = hosts.current[index];
      if (!host) return;
      host.replaceChildren(snapshot(source, layer, layers));
    });
    if (nodes) setExtraNodes(nodes);
    drawn.current = version.current;
    return true;
  }, [layers, extras, measure]);

  const reduced = () =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const duration = () => {
    const value = getComputedStyle(document.documentElement).getPropertyValue(
      '--zao-motion-duration-grade-1',
    );
    return Number.parseFloat(value) || 270;
  };

  // The first pose is applied without motion: nothing plays on its own.
  useLayoutEffect(() => {
    if (pose === 'parts' && build()) {
      setShown('parts');
      setApart(true);
    }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    if (scrub) {
      // Driven by scroll: the drawing is already where the scroll put it, so swap in this frame.
      if (pose === 'parts' && shown !== 'parts') {
        // Usually the copies were already redrawn while Built was idle (below).
        if (drawn.current !== version.current && !build()) return;
        setShown('parts');
        setApart(true);
      } else if (pose === 'built' && shown === 'parts') {
        setApart(false);
        pick(-1);
        setShown('built');
      }
      return;
    }
    if (pose === 'parts' && shown !== 'parts') {
      if (!build()) return;
      setShown('parts');
      // Show the copies assembled for one frame, then take them apart.
      requestAnimationFrame(() => requestAnimationFrame(() => setApart(true)));
    } else if (pose === 'built' && shown === 'parts') {
      setApart(false);
      pick(-1);
      timer.current = window.setTimeout(
        () => {
          timer.current = null;
          setShown('built');
        },
        // A fallback: transitionend normally arrives first.
        reduced() || fit?.compact ? 0 : duration() + 400,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pose, ready]);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  // The window reflows with the page; the drawing and the positioned extras follow it.
  // The corner something else takes is measured after the stage, so the fit is worked again.
  const [keepWidth, keepHeight, spare] = [
    keepOut?.width ?? null,
    keepOut?.height ?? null,
    keepOut?.spare ?? 0,
  ];
  useEffect(() => {
    keepOutRef.current =
      keepWidth === null || keepHeight === null
        ? null
        : { width: keepWidth, height: keepHeight, spare };
    if (fitRef.current) measure();
  }, [keepWidth, keepHeight, spare, measure]);

  useEffect(() => {
    const element = live.current;
    if (!element) return;
    let first = true;
    const observer = new ResizeObserver(() => {
      if (first) {
        first = false;
        return;
      }
      measure();
      const source = element.firstElementChild as HTMLElement | null;
      if (source && extras) setExtraNodes(extras(source));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [measure, extras]);

  // Any change to the working window marks the copies for redrawing. Watched from the first
  // render, so changes that land before the sequence starts, as fonts settle, count too.
  const [changes, setChanges] = useState(0);
  useEffect(() => {
    const element = live.current;
    if (!element) return;
    const observer = new MutationObserver((records) => {
      if (!changed(records, element)) return;
      version.current++;
      setChanges((count) => count + 1);
    });
    observer.observe(element, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeOldValue: true,
      characterData: true,
    });
    return () => observer.disconnect();
  }, []);

  /*
   * Driven (Nov 12): stale copies are redrawn one layer per idle moment, in either pose, so
   * scrolling back into Parts never clones the window mid-scroll. On the first screen this
   * catches the tab marks that move once the fonts settle; at Built, what the reader changed.
   */
  useEffect(() => {
    if (!scrub || drawn.current < 0 || drawn.current === version.current) return;
    const source = live.current?.firstElementChild as HTMLElement | null;
    if (!source) return;
    const target = version.current;
    let handle = 0;
    let index = 0;
    const step = () => {
      if (version.current !== target) return;
      if (index === 0) {
        measure();
        const nodes = extras?.(source);
        if (nodes) setExtraNodes(nodes);
      }
      const host = hosts.current[index];
      host?.replaceChildren(snapshot(source, layers[index]!, layers));
      index++;
      if (index < layers.length) handle = whenIdle(step);
      else drawn.current = target;
    };
    // Wait for the window to settle before starting, so a burst of changes redraws once.
    const delay = window.setTimeout(() => {
      handle = whenIdle(step);
    }, 300);
    return () => {
      window.clearTimeout(delay);
      cancelIdle(handle);
    };
  }, [scrub, shown, changes, layers, extras, measure]);

  useEffect(() => {
    if (fit) onFit?.(fit.scale);
  }, [fit, onFit]);

  /*
   * Driven: the assembly, each layer's depth and each tag follow the scroll timeline.
   *
   * Dec 14: a tag stands upright beside its layer's corner and rides down with it. Its mark steps
   * to ink as the layer seats, and the tag retires as the next layer comes down on top of it, so
   * the seated stack carries one name: the last layer to land.
   */
  useEffect(() => {
    const assembly = assemblyRef.current;
    const stageElement = stage.current;
    if (!scrub || !fit || !assembly || !stageElement) return;
    const count = layers.length;
    const at = (a: number) => scrub.start + (scrub.end - scrub.start) * a;
    const assemblyFrames: Keyframe[] = [];
    const layerFrames: Keyframe[][] = layers.map(() => []);
    const tagFrames: Keyframe[][] = layers.map(() => []);
    for (let i = 0; i <= assemblySteps; i++) {
      const a = i / assemblySteps;
      const offset = at(a);
      const { depths, t } = seating(a, count, fit.gap, scrub.ease);
      const scale = 1 - t * (1 - fit.scale);
      assemblyFrames.push({
        offset,
        transform: `translate(${t * fit.x}px, ${t * fit.y}px) rotateX(${t * 54}deg) rotateZ(${t * fit.turn}deg) scale3d(${scale}, ${scale}, ${scale})`,
      });
      depths.forEach((z, j) => {
        layerFrames[j]!.push({ offset, translate: `0 0 ${z}px` });
        tagFrames[j]!.push({ offset, transform: tagTransform(cornerAt(fit, t, z)) });
      });
    }
    const options = { timeline: scrub.timeline, fill: 'both' as const, ...scrub.range };
    const running = [assembly.animate(holdToEnd(assemblyFrames), options)];
    /*
     * Two tags never touch: the tag below hands over at the last of the fold's facets that
     * still leaves the descending tag most of a line away, which keeps their glyphs apart.
     */
    const line = (tagRefs.current[0]?.offsetHeight ?? 16) * 0.85;
    const drop = fit.gap * Math.sin(tilt) * fit.scale;
    const width = closeShare / Math.max(1, count - 1);
    const facets = 5;
    const handover = (j: number) => {
      let facet = 0;
      while (facet < facets && (1 - scrub.ease((facet + 1) / facets)) * drop > line) facet++;
      return (j - 1) * width + (facet / facets) * width;
    };
    // Opacity in whole steps, so the tags and their marks run on the compositor too.
    const step = (from: number, to: number, a: number): Keyframe[] => [
      { offset: 0, opacity: from, easing: 'step-end' },
      { offset: at(a), opacity: to },
    ];
    layers.forEach((_, j) => {
      const layer = layerRefs.current[j];
      const tag = tagRefs.current[j];
      const ink = inkRefs.current[j];
      if (layer) running.push(layer.animate(holdToEnd(layerFrames[j]!), options));
      if (tag) {
        running.push(tag.animate(holdToEnd(tagFrames[j]!), options));
        // The last tag leaves at the turn's first purlin, as its corner swings away.
        const retire = j < count - 1 ? handover(j + 1) : closeShare + (1 - closeShare) / 5;
        const retiring = tag.firstElementChild;
        if (retiring) running.push(retiring.animate(holdToEnd(step(1, 0, retire)), options));
      }
      if (ink) running.push(ink.animate(holdToEnd(step(0, 1, seatedAt(j, count))), options));
    });
    return () => {
      for (const animation of running) animation.cancel();
    };
  }, [scrub, fit, layers]);

  // Picking stops the moment the sequence leaves Parts' rest.
  useEffect(() => {
    if (!pickable && picked >= 0) pick(-1);
  }, [pickable, picked, pick]);

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (shown !== 'parts' || !pickable || event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    const top = fit?.top ?? 0;
    const bottom = fit?.bottom ?? box.height;
    const share = (event.clientY - box.top - top) / (bottom - top);
    const exact = share * layers.length;
    // Higher layers rise up the screen, so the top band picks the highest layer.
    let band = Math.min(layers.length - 1, Math.max(0, Math.floor(exact)));
    // Hold the picked layer until the pointer is a quarter band past its edge, so a pointer
    // resting on a boundary never flickers between two layers.
    if (picked >= 0) {
      const current = layers.length - 1 - picked;
      if (exact > current - 0.25 && exact < current + 1.25) band = current;
    }
    const index = layers.length - 1 - band;
    if (index !== picked) pick(index);
  }

  function onClick(event: MouseEvent<HTMLDivElement>) {
    if (shown !== 'parts' || !pickable || pointer.current === 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    const top = fit?.top ?? 0;
    const bottom = fit?.bottom ?? box.height;
    const share = (event.clientY - box.top - top) / (bottom - top);
    if (share < 0 || share > 1) return pick(-1);
    const band = Math.min(layers.length - 1, Math.floor(share * layers.length));
    const index = layers.length - 1 - band;
    pick(index === picked ? -1 : index);
  }

  // The working window returns once the assembly has actually closed, not on a guessed timer.
  function onTransitionEnd(event: TransitionEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || event.propertyName !== '--exploded-x') return;
    if (pose !== 'built' || apart || shown !== 'parts') return;
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    setShown('built');
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (shown !== 'parts' || !pickable) return;
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      pick(picked < 0 ? 0 : Math.min(layers.length - 1, picked + 1));
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      pick(picked < 0 ? layers.length - 1 : Math.max(0, picked - 1));
    } else if (event.key === 'Escape' && picked >= 0) {
      event.preventDefault();
      pick(-1);
    }
  }

  return (
    <div
      ref={stage}
      className="exploded-stage"
      style={
        fit
          ? ({
              '--exploded-fit-x': `${fit.x}px`,
              '--exploded-fit-y': `${fit.y}px`,
              '--exploded-fit-scale': fit.scale,
              '--exploded-turn': `${fit.turn}deg`,
              '--exploded-fit-height': `${fit.height}px`,
            } as CSSProperties)
          : undefined
      }
      data-compact={fit?.compact ? 'true' : 'false'}
      data-tags={fit?.short ? 'short' : 'full'}
      data-pose={shown}
      data-apart={apart ? 'true' : 'false'}
      data-picking={picked >= 0 ? 'true' : 'false'}
      data-ready={ready ? 'true' : 'false'}
      data-scrub={scrub ? '' : undefined}
      tabIndex={shown === 'parts' ? 0 : -1}
      role={shown === 'parts' ? 'group' : undefined}
      aria-label={shown === 'parts' ? label : undefined}
      aria-describedby={shown === 'parts' ? descriptionId : undefined}
      onPointerDown={(event) => {
        pointer.current = event.pointerType;
      }}
      onPointerMove={onPointerMove}
      onClick={onClick}
      onTransitionEnd={onTransitionEnd}
      onPointerLeave={() => shown === 'parts' && picked >= 0 && pick(-1)}
      onKeyDown={onKeyDown}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null) && picked >= 0)
          pick(-1);
      }}
    >
      <p id={descriptionId} className="sr-only">
        Up and Down pick a layer; Escape clears the pick.
      </p>
      <div className="exploded-assembly" ref={assemblyRef}>
        <div className="exploded-live" ref={live} inert={shown === 'parts'}>
          {children}
        </div>
        {layers.map((layer, index) => (
          <div
            key={layer.id}
            ref={(node) => {
              layerRefs.current[index] = node;
            }}
            className="exploded-layer"
            data-layer={layer.id}
            data-picked={picked === index ? 'true' : 'false'}
            data-ghost={picked >= 0 && picked !== index ? '' : undefined}
            style={{ '--exploded-index': index } as CSSProperties}
            aria-hidden="true"
          >
            <div
              className="exploded-copy"
              ref={(node) => {
                hosts.current[index] = node;
              }}
            />
            {extraNodes[layer.id] ? (
              <div className="exploded-extra">{extraNodes[layer.id]}</div>
            ) : null}
          </div>
        ))}
      </div>
      {/* Upright, in screen space, in the gutter left of the drawing (Dec 14). */}
      <div className="exploded-tags" aria-hidden="true">
        {layers.map((layer, index) => {
          const [number, ...rest] = layer.name.split(' ');
          const full = fit ? cornerAt(fit, 1, index * fit.gap) : null;
          return (
            <span
              key={layer.id}
              ref={(node) => {
                tagRefs.current[index] = node;
              }}
              className="exploded-tag type-caption figures-id"
              data-layer={layer.id}
              data-picked={picked === index ? 'true' : 'false'}
              data-ghost={picked >= 0 && picked !== index ? '' : undefined}
              style={full ? { transform: tagTransform(full) } : { visibility: 'hidden' }}
            >
              <span className="exploded-tag-step">
                <span className="exploded-tag-body">
                  <span className="exploded-tag-name">
                    {number}
                    {rest.length > 0 ? (
                      <span className="exploded-tag-rest"> {rest.join(' ')}</span>
                    ) : null}
                  </span>
                  <span className="exploded-tag-mark">
                    <span
                      className="exploded-tag-ink"
                      ref={(node) => {
                        inkRefs.current[index] = node;
                      }}
                    />
                  </span>
                </span>
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
