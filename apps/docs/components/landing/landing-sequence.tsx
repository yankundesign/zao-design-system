'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ReactNode, RefObject } from 'react';
import { flushSync } from 'react-dom';
import type { ExplodedPose, ExplodedScrub } from '../exploded-stage';
import {
  assemblySteps,
  clamp,
  closeShare,
  foldEnter,
  holdToEnd,
  lerp,
  tiltAt,
} from './sequence-timing';

/*
 * The landing sequence (docs/plans/2026-11-landing-sequence): Parts across the whole screen,
 * built by scrolling, then set into the docs page. Native scrolling drives it through one
 * `ScrollTimeline`; script only measures, keyframes and switches discrete state. It never
 * intercepts or sets scrolling, except to keep the reader's place when the layout changes.
 *
 * One-time (Yankun, Nov 3): until the window docks, every scene reverses. Once it docks, the
 * sequence is done for the tab's session: the spacer goes and the scroll moves by the same
 * distance in one frame, so nothing visibly moves and the docs' top is the page's real top.
 */

/** LS10, LS12: motion allowed, and a window at least 64rem wide and 40rem tall. */
export const sequenceQuery =
  '(prefers-reduced-motion: no-preference) and (min-width: 64rem) and (min-height: 40rem)';

/** Set when a media change, not hydration, switches the mode. */
let switchedByMedia = false;

function subscribe(callback: () => void) {
  const media = window.matchMedia(sequenceQuery);
  const onChange = () => {
    switchedByMedia = true;
    callback();
  };
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

const clientSnapshot = () =>
  window.matchMedia(sequenceQuery).matches && typeof window.ScrollTimeline === 'function';
const serverSnapshot = () => false;

/** Remembers, for the tab's session, that the reader has been through the sequence. */
const playedKey = 'zao-landing-sequence';

function readPlayed() {
  try {
    return window.sessionStorage.getItem(playedKey) === 'played';
  } catch {
    return false;
  }
}

/**
 * `sequence` runs it; `done` is the docked page after it, with no spacer; `fallback` is the
 * Oct 11 hero with its Parts/Built switch, for reduced motion, small windows and browsers
 * without scroll timelines (LS10, LS12).
 */
export type SequencePhase = 'sequence' | 'done' | 'fallback';

/**
 * The first scene shows as soon as it is measured (`'shown'`), without waiting for the fonts: on a
 * slow connection they arrive seconds after the page can be drawn. `true` follows once the scene
 * has been measured with the fonts in, which is what the tests wait for.
 */
export type SequenceReady = boolean | 'shown';

interface SequenceContextValue {
  phase: SequencePhase;
  /** The tab's session had already been through the sequence when this page loaded. */
  restored: boolean;
  /** Whether the sequence runs now. */
  active: boolean;
  spacer: RefObject<HTMLDivElement | null>;
  /** `'shown'`: the first scene is in place. `true`: it was also measured with the fonts in. */
  setReady: (ready: SequenceReady) => void;
  /** Ends the sequence for this session; the caller moves the scroll in the same frame. */
  finish: () => void;
  /** A fallback scroll position to carry into the sequence after a mode switch. */
  restore: RefObject<number | null>;
}

const SequenceContext = createContext<SequenceContextValue>({
  phase: 'fallback',
  restored: false,
  active: false,
  spacer: { current: null },
  setReady: () => {},
  finish: () => {},
  restore: { current: null },
});

export const useSequence = () => useContext(SequenceContext);

/**
 * Wraps the docs frame on `/`. The spacer comes before the frame, so scrolling through it
 * builds the workspace while the frame is held still beneath (WP 1.2, WP 2.2).
 */
export function LandingSequence({ children }: { children: ReactNode }) {
  const eligible = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const spacer = useRef<HTMLDivElement>(null);
  const restore = useRef<number | null>(null);
  const [mounted, setMounted] = useState(false);
  const [played, setPlayed] = useState(false);
  const [restored, setRestored] = useState(false);
  const [sequenceReady, setReady] = useState<SequenceReady>(false);
  const last = useRef({ scroll: 0, spacer: 0 });
  const phase: SequencePhase = !eligible ? 'fallback' : played ? 'done' : 'sequence';
  const active = phase === 'sequence';

  useEffect(() => {
    const already = readPlayed();
    setPlayed(already);
    setRestored(already);
    setMounted(true);
  }, []);

  // Remember where the reader is, so a mode switch can keep their place.
  useEffect(() => {
    // The spacer's height is read from its style, so a scroll never forces a layout.
    const record = () => {
      last.current.scroll = window.scrollY;
      last.current.spacer = Number.parseFloat(spacer.current?.style.blockSize ?? '') || 0;
    };
    record();
    window.addEventListener('scroll', record, { passive: true });
    return () => window.removeEventListener('scroll', record);
  }, [active]);

  useLayoutEffect(() => {
    if (!switchedByMedia) return;
    switchedByMedia = false;
    const { scroll, spacer: height } = last.current;
    if (active) {
      restore.current = scroll;
    } else if (height) {
      setReady(false);
      window.scrollTo(0, Math.max(0, scroll - height));
    }
  }, [active]);

  const finish = useCallback(() => {
    try {
      window.sessionStorage.setItem(playedKey, 'played');
    } catch {
      // Without storage it is still done for this page.
    }
    flushSync(() => setPlayed(true));
  }, []);

  // Hidden on desktop until the first scene is in place, so it never flashes the docs first.
  const shown = mounted && (!active || sequenceReady !== false);
  const ready = mounted && (!active || sequenceReady === true);
  return (
    <div
      data-landing-sequence=""
      data-active={active ? '' : undefined}
      data-phase={mounted ? phase : undefined}
      data-shown={shown ? '' : undefined}
      data-ready={ready ? '' : undefined}
      style={{ display: 'contents' }}
    >
      {active ? <div ref={spacer} className="landing-sequence-spacer" aria-hidden="true" /> : null}
      <SequenceContext.Provider
        value={{ phase, restored, active, spacer, setReady, finish, restore }}
      >
        {children}
      </SequenceContext.Provider>
    </div>
  );
}

interface Geometry {
  /** Scroll lengths: the assembly, Built's hold and the step back (LS3). */
  A: number;
  H: number;
  B: number;
  total: number;
  /** The slot's viewport rect while held and once docked. */
  slotLeft: number;
  dockTop: number;
  /** Built fills the width (LS4, revised); Parts is the whole stage, contained. */
  k: number;
  kp: number;
  partsLeft: number;
  partsTop: number;
  /** The stage's size at rest, and the held rects of what it can cover, in viewport px. */
  Ws: number;
  Hs: number;
  covers: { header: Box; aside: Box | null; copy: Box | null };
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * What the first screen's own marks need to follow the scroll (Dec 14): the timeline, the
 * assembly's and the step back's spans as offsets of it, the fold curve, and the stage's scale
 * at Parts and at Built.
 */
export interface SequenceScene {
  timeline: AnimationTimeline;
  /** The sequence's stretch of the scroll; every offset is a share of it. */
  range: { rangeStart: string; rangeEnd: string };
  build: [number, number];
  back: [number, number];
  ease: (t: number) => number;
  parts: number;
  built: number;
  /** Where the stage's own top-left corner is painted on the screen at Parts. */
  origin: { left: number; top: number };
}

/** The foot leaves over the turn's first purlin, as a share of the assembly. */
export const footLeaves = closeShare + (1 - closeShare) / 5;
/**
 * The title block stays for this share of Built's hold, showing the finished readings, and is
 * gone a tenth of the hold later: a short fade, because it leaves from over the window's own
 * text. From there the window is clear to use, and the block never stands over the docs header,
 * which names ZAO in the same corner.
 */
export const titleHolds = 0.4;
export const titleGone = 0.5;

const overlaps = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Where the stage is painted at scroll `s`, in viewport px, and at what scale. */
function paintedBox(s: number, g: Geometry, ease: (t: number) => number) {
  let left: number;
  let top: number;
  let scale: number;
  if (s <= g.A) {
    // Parts grows to Built as the drawing turns flat.
    const q = 1 - tiltAt(clamp(s / g.A), ease);
    left = lerp(g.partsLeft, 0, q);
    top = lerp(g.partsTop, 0, q);
    scale = lerp(g.kp, g.k, q);
  } else if (s <= g.A + g.H) {
    left = 0;
    top = 0;
    scale = g.k;
  } else {
    const q = ease(clamp((s - g.A - g.H) / g.B));
    left = lerp(0, g.slotLeft, q);
    top = lerp(0, g.dockTop, q);
    scale = lerp(g.k, 1, q);
  }
  return { left, top, scale };
}

/** The stage's transform at scroll `s`: its painted box, as an offset from its slot. */
function painted(s: number, g: Geometry, ease: (t: number) => number) {
  const { left, top, scale } = paintedBox(s, g, ease);
  return `translate(${left - g.slotLeft}px, ${top - g.dockTop}px) scale(${scale})`;
}

/**
 * The hero's half of the sequence: measures, keyframes the frame and the stage on the scroll
 * timeline, and switches the pose, picking, cover and marks as the reader crosses each scene.
 *
 * Nov 12, 60 FPS: everything that moves with the scroll runs on the compositor, and the scroll
 * listener writes to the page only when a scene changes, never on every frame.
 */
export function useSequenceStage() {
  const { phase, restored, active, spacer, setReady, finish, restore } = useSequence();
  const section = useRef<HTMLElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [pose, setPose] = useState<ExplodedPose>('parts');
  const [pickable, setPickable] = useState(true);
  const [scrub, setScrub] = useState<ExplodedScrub | null>(null);
  const [scene, setScene] = useState<SequenceScene | null>(null);

  useEffect(() => {
    if (!active) return;
    let live = true;
    let frame = 0;
    let running: Animation[] = [];
    let geometry: Geometry | null = null;
    const header = document.querySelector<HTMLElement>('body > header');
    const grid = () => spacer.current?.nextElementSibling as HTMLElement | null;

    let ease: (t: number) => number = (t) => t;

    let lastCover = '';
    /**
     * A part is inert exactly while the window or the first screen's ground covers it, so focus
     * never lands under the window (rule 7), and a small scroll back from the dock, such as the
     * browser bringing a focused part out from under the sticky header, leaves it usable.
     *
     * Nov 12: written only when it changes. Setting `inert` restyles the whole subtree, even to
     * the same value, and doing it on every scroll frame restyled the nav and the copy each time.
     */
    const cover = (covered: { header: boolean; aside: boolean; copy: boolean }) => {
      const key = `${covered.header}${covered.aside}${covered.copy}`;
      if (key === lastCover) return;
      lastCover = key;
      const frameElement = grid();
      if (frameElement) {
        frameElement.style.position = covered.header ? 'relative' : '';
        frameElement.style.zIndex = covered.header ? '20' : '';
      }
      if (header) header.inert = covered.header;
      const aside = frameElement?.querySelector<HTMLElement>('.docs-nav-aside');
      const copy = section.current?.querySelector<HTMLElement>('.landing-hero-copy');
      if (aside) aside.inert = covered.aside;
      if (copy) copy.inert = covered.copy;
    };

    let finished = false;
    /** Measured with every font in; a later resize never takes that back. */
    let settled = false;
    let waiting = false;
    const measure = () => requestAnimationFrame(() => requestAnimationFrame(() => setup()));

    /**
     * The window has docked: the sequence is done for this session. Stop every scroll-linked
     * animation, drop the spacer and move the scroll back by its height, all before the next
     * paint, so the page looks exactly as it did and its top is now the docs' top.
     */
    const collapse = (s: number, total: number) => {
      if (finished) return;
      finished = true;
      for (const animation of document.getAnimations()) {
        if (animation.timeline instanceof ScrollTimeline) animation.cancel();
      }
      running = [];
      cover({ header: false, aside: false, copy: false });
      finish();
      window.scrollTo(0, Math.max(0, s - total));
    };

    let lastPose: ExplodedPose | null = null;
    let lastPickable: boolean | null = null;

    /**
     * The first screen's marks fade on the timeline; once one has gone, it is taken off the
     * page too, so nothing invisible is left to be read out. Written only when it changes.
     */
    const away = { foot: false, head: false };
    const leave = (mark: 'foot' | 'head', gone: boolean) => {
      if (away[mark] === gone) return;
      away[mark] = gone;
      section.current
        ?.querySelector(`.landing-sequence-${mark}`)
        ?.toggleAttribute('data-away', gone);
    };

    const apply = (s: number) => {
      const g = geometry;
      if (!g) return;
      if (s >= g.total) return collapse(s, g.total);
      // Only a change reaches React: the hero re-renders as the reader crosses a scene.
      const nextPose = s >= g.A ? 'built' : 'parts';
      if (nextPose !== lastPose) setPose((lastPose = nextPose));
      if (s < 1 !== lastPickable) setPickable((lastPickable = s < 1));
      leave('foot', s >= g.A * footLeaves);
      leave('head', s >= g.A + g.H * titleGone);
      if (s < g.A) return cover({ header: true, aside: true, copy: true });
      const { left, top, scale } = paintedBox(s, g, ease);
      const box = { left, top, right: left + g.Ws * scale, bottom: top + g.Hs * scale };
      cover({
        header: overlaps(box, g.covers.header),
        aside: g.covers.aside ? overlaps(box, g.covers.aside) : false,
        copy: g.covers.copy ? overlaps(box, g.covers.copy) : false,
      });
    };

    const setup = () => {
      const spacerElement = spacer.current;
      const frameElement = grid();
      const sectionElement = section.current;
      const slotElement = slot.current;
      const stageElement = stage.current;
      // A hidden pane reports a 0 × 0 window; wait for the resize that gives it a real size.
      if (!live || window.innerHeight === 0) return;
      if (!spacerElement || !frameElement || !sectionElement || !slotElement || !stageElement)
        return;
      for (const animation of running) animation.cancel();
      running = [];
      const before = window.scrollY;
      const previous = geometry?.total ?? 0;

      ease = foldEnter();
      const headerHeight = header?.offsetHeight ?? 0;
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const V = vh - headerHeight;
      const A = 1.5 * V;
      const H = 0.5 * V;
      const B = V;
      const total = A + H + B;
      spacerElement.style.blockSize = `${total}px`;

      // Measured at rest: the frame sits after the spacer, and nothing is transformed.
      const Ws = stageElement.offsetWidth;
      const Hs = stageElement.offsetHeight;
      const slotBox = slotElement.getBoundingClientRect();
      const sectionBox = sectionElement.getBoundingClientRect();
      const dockTop = slotBox.top + window.scrollY - total;
      const sectionTop = sectionBox.top + window.scrollY - total;
      const kp = Math.min(vw / Ws, vh / Hs);
      // Held, the frame shows its docked layout, so each rect is its layout rect less the spacer.
      const held = (element: Element | null | undefined): Box | null => {
        if (!element) return null;
        const box = element.getBoundingClientRect();
        const shift = window.scrollY - total;
        return {
          left: box.left,
          right: box.right,
          top: box.top + shift,
          bottom: box.bottom + shift,
        };
      };
      const covers = {
        header: { left: 0, right: vw, top: 0, bottom: headerHeight },
        aside: held(frameElement.querySelector('.docs-nav-aside')),
        copy: held(sectionElement.querySelector('.landing-hero-copy')),
      };
      // Written after every read, and only on the screen boxes that use them. On the hero they were
      // inherited by the whole drawing, and the next read restyled its six copies (about 3,400
      // elements) in the middle of the measuring.
      for (const screen of sectionElement.querySelectorAll<HTMLElement>(
        ':scope > .landing-sequence-screen',
      )) {
        screen.style.setProperty('--landing-screen-top', `${-sectionTop}px`);
        screen.style.setProperty('--landing-screen-left', `${-sectionBox.left}px`);
        screen.style.setProperty('--landing-screen-width', `${vw}px`);
        screen.style.setProperty('--landing-screen-height', `${vh}px`);
      }
      geometry = {
        Ws,
        Hs,
        covers,
        A,
        H,
        B,
        total,
        slotLeft: slotBox.left,
        dockTop,
        k: vw / Ws,
        kp,
        partsLeft: (vw - kp * Ws) / 2,
        partsTop: (vh - kp * Hs) / 2,
      };

      /*
       * Dec 14: every animation runs over the sequence's own stretch of the scroll, in pixels,
       * so an offset is a share of that stretch. They used to be shares of the whole document's
       * scroll, and a narrow stage grows by its tall window when it is built: the document grew,
       * and the held frame and the window slid up the screen during the hold.
       */
      const offset = (s: number) => Math.min(1, s / total);
      const timeline = new ScrollTimeline({ source: document.documentElement, axis: 'block' });
      const range = { rangeStart: '0px', rangeEnd: `${total}px` };
      const options = { timeline, fill: 'both' as const, ...range };
      const run = (element: Element, frames: Keyframe[]) =>
        running.push(element.animate(holdToEnd(frames), options));

      // The frame is held still under the window until it docks (spike finding 2).
      run(frameElement, [
        { offset: 0, transform: `translateY(${-total}px)` },
        { offset: offset(total), transform: 'translateY(0px)' },
      ]);

      // The stage stays in its slot and is painted over the screen until it docks.
      const outer: Keyframe[] = [];
      const at = (s: number) =>
        outer.push({ offset: offset(s), transform: painted(s, geometry!, ease) });
      for (let i = 0; i <= assemblySteps; i++) at((i / assemblySteps) * A);
      const back = 48;
      for (let i = 0; i <= back; i++) at(A + H + (i / back) * B);
      run(stageElement, outer);

      /*
       * Dec 14, the step back: the window's edge used to draw back across the header, the nav and
       * the copy, slicing their text mid-glyph. Each now waits, transparent, until the edge has
       * cleared it, and then arrives over a short stretch of the same scroll.
       */
      const clears = (box: Box | null) => {
        if (!box) return null;
        const samples = 240;
        let cleared = A + H + B;
        for (let i = samples; i >= 0; i--) {
          const s = A + H + (i / samples) * B;
          const { left, top, scale } = paintedBox(s, geometry!, ease);
          if (overlaps({ left, top, right: left + Ws * scale, bottom: top + Hs * scale }, box))
            break;
          cleared = s;
        }
        return cleared;
      };
      const arrive = (element: Element | null | undefined, box: Box | null = held(element)) => {
        const cleared = clears(box);
        if (!element || cleared === null) return;
        run(element, [
          { offset: 0, opacity: 0 },
          { offset: offset(cleared), opacity: 0 },
          { offset: offset(Math.min(total, cleared + 0.08 * B)), opacity: 1 },
        ]);
      };
      arrive(header, covers.header);
      arrive(frameElement.querySelector('.docs-nav-aside'), covers.aside);
      for (const part of ['head', 'lede', 'mark'])
        arrive(sectionElement.querySelector(`.landing-hero-${part}`));

      setScrub({ timeline, range, start: 0, end: offset(A), ease });
      setScene({
        timeline,
        range,
        build: [0, offset(A)],
        back: [offset(A + H), offset(total)],
        ease,
        parts: kp,
        built: vw / Ws,
        origin: { left: (vw - kp * Ws) / 2, top: (vh - kp * Hs) / 2 },
      });
      if (restore.current !== null) {
        // Coming from the fallback: the same place in the docs, past the sequence.
        window.scrollTo(0, restore.current + total);
        restore.current = null;
      } else if (previous && before > 0 && previous !== total) {
        // A resize changed the scenes' lengths: keep the reader in the same scene.
        window.scrollTo(
          0,
          before >= previous ? before - previous + total : (before / previous) * total,
        );
      }
      apply(window.scrollY);
      settled ||= document.fonts.status === 'loaded';
      setReady(settled ? true : 'shown');
      // Fonts can start loading after the effect ran and before this measure; wait for those too.
      if (!settled && !waiting) {
        waiting = true;
        void document.fonts.ready.then(() => {
          waiting = false;
          measure();
        });
      }
    };

    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        apply(window.scrollY);
      });
    };

    // The first scene is measured and shown at once. If the fonts are still arriving, it is
    // measured again when they are in, since they can move the slot the window docks into.
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', setup);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', setup);
      for (const animation of running) animation.cancel();
      cover({ header: false, aside: false, copy: false });
      setScrub(null);
      setScene(null);
      setPose('parts');
      setPickable(true);
    };
  }, [active, spacer, setReady, finish, restore]);

  return { phase, restored, active, section, slot, stage, pose, pickable, scrub, scene };
}
