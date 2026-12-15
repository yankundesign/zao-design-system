# Landing sequence progress

_Resume here. Update at every finished work package._

## Baseline, Nov 3

`next build` in `.next-seq-test`, then `landing.spec.ts`, `nav-construction.spec.ts` and `components.spec.ts` on port 3141. The `components.spec.ts` filter also matches `new-components.spec.ts`. 80 of 80 pass, with no existing failures.

## Work packages

All work is in the working tree on `charts/wave-2`, uncommitted; `git mv` staged WP 1.2's renames. That branch also holds unrelated uncommitted work, including the untracked gallery that Phase 3 needs. Yankun decides how to commit and split it.

| WP  | Status      | Notes                                                                                               |
| --- | ----------- | --------------------------------------------------------------------------------------------------- |
| 1.1 | Done        | Spike below. Chromium only: WebKit and Firefox need a browser download. The spike route is removed. |
| 1.2 | Done        | See below.                                                                                          |
| 2.1 | Done        | See Phase 2 below.                                                                                  |
| 2.2 | Done        | See Phase 2 below.                                                                                  |
| 2.3 | Done        | The hint points at the room (`#components`).                                                        |
| 3.1 | Done        | See Phase 3 below. The gallery was committed first (`645c1e0`).                                     |
| 3.2 | Done        | Hero, room, readers, explore.                                                                       |
| 4.1 | Mostly done | Built with Phase 2, so the sequence never ships without its fallback. See below.                    |
| 5.1 | Started     | `landing.spec.ts` updated and `landing-sequence.spec.ts` added. See below.                          |
| 5.2 | Started     | This file, the plan, `AGENTS.md` and `PLAN.md`.                                                     |

## WP 1.1 spike, Nov 3

**Where it was.** The route was `/spike/sequence`; it was removed on Nov 3 once Phase 2 landed. The measurement scripts in `output/landing-sequence-spike/` need it, so they no longer run as they are. Since Nov 3 the default is the chosen direction: `css`, the docs held still and covered, Built filling the width. The query string restores the variants the first run measured:

- `mode=raf`: the `requestAnimationFrame` reader
- `fit=contain`: Built contained instead of filling the width
- `shell=rising`: the docs page rises by scrolling instead of being held

`hero.tsx` now exports `layers` and `extras` for it.

**How it was measured.** Headless Chromium at 1440 × 900 runs a real wheel scroll of 40px every 16ms, down past docking and back to the top. A per-frame sampler records the stage's painted top and its slot's top. The script is `output/landing-sequence-spike/measure-spike.mjs`, and the screenshots are beside it.

**Provisional values, not approved.** The spike chose these, and Phase 2 needs Yankun's values:

- the gaps close over the assembly's first 70% and the drawing turns flat over the last 30%
- the full-screen fit keeps 8 fen of padding

### Findings

1. **Use `ScrollTimeline`.** Driving every transform from the root scroll timeline through the Web Animations API held the stage exactly: 0px off while pinned and 0px off at docking. A passive `requestAnimationFrame` reader with a fixed stage was one frame late at each handover: 33px at docking and 20px on the way back into the step back. Those figures are main-thread measurements; on real hardware, where scrolling runs on the compositor, the script path lags further. Chromium supports `ScrollTimeline`.
2. **Hold the docs page still.** If the docs page rises by ordinary scrolling (the plan's first mechanism), the window has to drop about 300px to its slot below the copy while the page moves up under it. The top half of the screen goes empty, and the copy stays covered until the last frame (`3a-step-back-page-rises.png`). Holding the docs grid still with a linear scroll-linked translate gives LS5's picture: the window shrinks and settles while the nav and the headline sit still around it (`3b-step-back-page-held.png`). The headline's top stayed at 225px until docking and then scrolled 1:1. In the spike only the hero section is held correctly; the nav uses a stand-in that jumps after docking. WP 1.2 holds the real grid.
3. **LS4's scale was wrong.** The docked stage is 1156 × 845, about the screen's own height. Contained, Built is 0.91× (`2a-built-contain-0.91x.png`): smaller than docked, so the window grows 10% while it "steps back". Filling the width, Built is 1.19× (`2b-built-width-1.19x.png`) and the step back shrinks it, but the bottom of the window, including the Composer, is below the fold during the hold. **Decided (Yankun, Nov 3): fill the width.**
4. **The ground is its own backdrop.** The stage's box covers only its fit, so the nav showed beside the Parts drawing (`1-parts.png`). Scene 1 needs a full-screen `bg-sunken` ground behind the stage.
5. **The swap must be instant.** `ExplodedStage` waits for its transition before showing the live window. Under scroll there is no transition, so it falls back to a 670ms timer, and the overlay and focus copies stayed visible over Built for that long. Swap frames ran up to about 50ms. WP 2.1 swaps in the same frame and keeps the copies alive.
6. **Long frames need a real GPU.** Headless Chromium renders in software. It showed 45–80ms frames while the six copies turned flat (scroll 1000–1320) in the `css` mode, and at the swaps in both modes. That is not a verdict on real hardware; take a trace in a real browser before Phase 2 closes.
7. **The spacer was undersized.** It must cover the assembly, the hold and the step back. The plan said only the first two; it is corrected.

### Not measured

- **WebKit and Firefox.** Playwright 1.63 wants `webkit-2359` and a newer Firefox than the cached `webkit-2227` and `firefox-1497`, which don't start under it. Installing them is a download, so it waits for Yankun.
- **Visual jitter on real hardware.** A headless run can't see compositor jitter; it needs a person scrolling a real browser.

## Nov 3, after Yankun tried the spike

Yankun asked for four changes. The first three are in the spike, which is the only place the sequence exists until Phase 2. The fourth is in `ExplodedStage`, so today's hero has it too.

1. **No header first (LS1, revised).** The stage and a full-screen `bg-sunken` ground with the character field cover the whole screen, header included. The header, nav and copy are inert while covered. The window uncovers them as it steps back, and they become usable at docking. The grid sits above the sticky header until docking; at that frame nothing overlaps the header, so the switch doesn't show.
2. **Scroll hint.** At the foot of the first screen, Iconoir's `ArrowDown` with "Scroll to build" in `type-caption` `text-muted`. It is still, hides once the page has scrolled 8px, and returns at the top.
3. **Smoother picking.** A layer rises and settles on grade 1 (270ms), the drawing's own grade, instead of grade 7 (157.5ms): it rises on `fold-enter` and settles on `fold-exit`. The ghosting follows the same curves instead of a linear fade. A picked layer holds until the pointer is a quarter band past its edge.
4. **Inactive layers at 50%** instead of 22%, so the workspace still reads while a layer is picked.

**Checked** in headless Chromium at 1440 × 900, light and dark (`output/landing-sequence-spike/verify-v2.mjs`):

- The hint is visible at 0, hidden from 20px, and visible again at the top.
- The header is covered and inert until docking at 2505px, then on top and usable.
- The nav and the headline stay at 113px and 225px until docking, then scroll 1:1.
- A picked layer is at opacity 1 and the other five at 0.5.

The screenshots are `v2-*.png` beside the first run's.

**Spike bug found and fixed.** A keyframe list that stops before the end of the scroll timeline gains an implicit final keyframe at the underlying value. That made the hint visible again further down and caused the nav jump in the first run. Every list now holds its last value to offset 1. Phase 2 must do the same.

**A smaller Built ground detail for Phase 2.** At the moment of build, the screen ground hands over to the stage's own ground. Their character-field tiles are at different scales, so the texture changes in that frame.

## WP 1.2, Nov 3

- **The move.** Every docs route moved into `app/(docs)/`, which renders the grid through `components/docs-grid.tsx`. The root layout keeps the header, the finish script and the footer. `/` renders the same `DocsGrid` itself; the sequence will go before it in WP 2.2. URLs, the DOM and the static export are unchanged.
- **Stale route types.** Stale `.next/types/app` files from an Oct 31 build pointed at the old paths and failed `tsc`. `next typegen` doesn't write that folder, so it was removed; typecheck passes.
- **Two side effects.** Client navigation between `/` and a docs page now remounts the nav, because the two use different layout trees. The default 404 renders without the grid.
- **Results.** In `.next-seq-test` on port 3141, the full docs browser suite passed 686 of 688. The two failures were in `motion-interruption.spec.ts` (Select and Combobox reveal reversal, timing). That spec re-run alone passes 28 of 28. The static export (`ZAO_DOCS_STATIC_EXPORT=1`, in `.next-seq-export`) succeeds.

## Phase 2, Nov 3

### WP 2.1 `ExplodedStage` driven by scroll

- **The props.** `scrub` takes `{ timeline, start, end, ease }`, and the drawing is in Parts at `start` and Built at `end`. `pickable` lets the sequence allow picking only at Parts' rest. Without `scrub`, the stage behaves exactly as before, which is the fallback's switch.
- **The animations.** The assembly's transform, each layer's depth (the `translate` property, so a layer's own `transform` keeps only the pick's lift) and each tag's visibility are keyframed on the timeline. They use LS2's ground-up seating from `components/landing/sequence-timing.ts`, which both the stage and the sequence share. Every keyframe list holds its last value to offset 1.
- **The swap.** Driven, a pose change swaps in the same frame. The copies stay alive between swaps; a `MutationObserver` marks them stale whenever the live window changes, and they are redrawn only then.

### WP 2.2 `LandingSequence`

- **Where it lives.** `components/landing/landing-sequence.tsx`. `LandingSequence` wraps the docs frame on `/` (as `display: contents`), decides the mode and renders the spacer before the frame. `useSequenceStage` in the hero measures, keyframes and switches state. Script never writes a transform per frame: the frame's hold and the stage's path run on one root `ScrollTimeline`. A passive listener only switches the pose, picking, covering and (since Nov 12) the hint.
- **Covering is geometric.** A part (the header, the nav, the copy) is inert exactly while the window's painted box, or the first screen's ground, overlaps it. The frame sits above the sticky header only while the window overlaps the header. This fixed a real problem: at the dock, a small scroll back re-enters the step back, and with all-or-nothing covering the copy went inert while still visible. The browser does this when it brings a focused part out from under the sticky header.
- **Waiting for the first scene.** On desktop the page waits, hidden, until the first scene is in place, so the docs never flash first. A 4s reveal keeps the page readable if the script never runs. **The 4s is my value, not a motion value; Yankun may set another.**
- **Resizing** keeps the reader in the same scene: proportionally inside the sequence, and by the same offset past it.

### WP 2.3 Scene 3's copy

- **The copy.** It holds the headline, the subline, View on GitHub (secondary) and the bracket set, unchanged, followed by the "Browse components" hint: a quiet text link with `ArrowDown`. It points at `#landing-explore-heading` until the room exists. **Visual values I chose:** `fg-muted`, turning `fg-default` on hover, a fen of side padding and the 34px control height, following the nav links. Yankun may revise them.
- **One more fix.** The window's name, "North", is now its `h2`, so its card titles (`h3`) no longer skip a level once the window is visible after the sequence. axe flagged this, and the old hero had the same problem in Built, untested. There is no visual change.

### WP 4.1, built early

- **When the fallback runs.** `sequenceQuery` is `(prefers-reduced-motion: no-preference) and (min-width: 64rem) and (min-height: 40rem)`. A browser without `ScrollTimeline` also gets the fallback: today's hero with its Parts/Built switch, depth control and Reset example, and no spacer. The server renders the fallback; desktop hides it until the client chooses.
- **Switching modes mid-page** (a media change) keeps the reader near the same content: the docs offset is carried across, with the spacer added or removed.
- **Not yet checked:** RTL and forced colors on the sequence itself.

### WP 5.1, so far

- **`landing.spec.ts`.**
  - `open()` docks past the sequence and sets the mode by emulating the color scheme. Clicking the sticky header's switch made Playwright scroll it "into view", back into the sequence.
  - `build()` works in both modes.
  - The Parts/Built and depth tests run under reduced motion (the fallback).
  - The bracket set and workspace tests run at 1440 × 620, a short window: the fallback with motion allowed. When a click target is briefly covered, as by a tooltip, Playwright retries with other scroll alignments, and at the dock those land back in the sequence. A person doesn't do that.
  - The keyboard order test has a docked variant and a fallback variant.
- **`landing-sequence.spec.ts`**, new, 14 cases:
  - the first screen: the header covered and inert, the hint, nothing running on its own
  - mid-assembly tags, Built at full width and usable (approve and reopen)
  - the step back holding the docs still
  - docking at 1:1 with the header reachable
  - a small scroll back keeping the copy usable
  - scrolling back and picking: a picked layer at 1 and the others at 0.5, cleared by scrolling
  - no scroll hijacking (wheel, keys)
  - a reload mid-sequence matching its scene, with no layout shift
  - focus starting on the drawing
  - the fallback under reduced motion, a short window and a phone
  - axe at Parts and docked, in light and dark
- **Results.** Both specs pass, 37 of 37.

### Still open

- **The 70/30 split** of the assembly, and Parts growing from contained to Built's width, are carried over from the spike. Yankun tried them without changing them, but never chose them.
- **The ground handover.** At the build frame, the screen's ground hands over to the stage's, and their character-field tiles are at different scales.
- **WebKit and Firefox** are unmeasured. Firefox without `ScrollTimeline` gets the fallback by design.

## Phase 3, Nov 3

- **The commit.** Yankun asked to commit the gallery first: `645c1e0` on `charts/wave-2` holds the two gallery routes, `components/gallery/`, the recorder and the three small changes they need (two exports and the Ring's `framed` layout). The 29MB of recorded GIFs in `output/gallery/` stay uncommitted. WP 1.2's staged renames were left out of that commit.
- **WP 3.1.** `Plate` moved to `components/gallery/plate.tsx`, shared by `/gallery` and the landing. `components/landing/room.tsx` is section 2: `id="components"`, the h2 "Every part, live." with LS9's draft note, and one `.gallery-wall` of 13 plates in LS8's order. Each row pairs a part with a chart, and the components wall's Storage ring is left out. Chart plates arrive as their drawing when they come into view, as on `/gallery`. `/gallery`, `/gallery/charts` and the recorder are unchanged.
- **WP 3.2.** The order is now hero, room, readers, explore, and the hint points at `#components`.
- **Fitting the plates.** On its own wall a chart gets a 38rem-wide plate. In the room's two columns, Line and Histogram spilled out of their 4:3 plates, and at phone widths several charts did. **My layout choices, which Yankun may revise:**
  - Every plate in the room has one fixed minimum height, 128 fen (512px): the built Line chart on its Card plus the plate's padding is 491px. The plates in a row match. (A first version let plates grow to fit their parts. CI caught that it moved the page as parts arrived: Plan grows as its steps arrive, and Two readers moved 152px. The fixed height replaces it.)
  - Under 30rem, the plate's side padding drops to 2 fen and parts fill its width.
  - Under 22.5rem (320px phones), the five charts on Cards draw at 0.85 zoom, because a chart on its Card needs a 320px card, as wide as the screen.
  - The plate body's grid track is pinned to the plate's width. Each chart sizes itself to its container, so a content-sized track kept whatever width the chart first measured (594px at 390).
  - The tests also scroll every plate into view, so each chart builds, then check that no part spills and that Two readers hasn't moved.
- **A gallery bug.** `/gallery/charts` itself scrolls 259px sideways at 375px. It is the committed gallery, not the room; it is not fixed here.
- **Tests.** `landing.spec.ts` checks the new order, the room's 13 plates in order, the hint landing on the room, a live Switch toggling, and at 1280, 390 and 320px that every part stays on its plate with no sideways scroll. The workspace tests now query inside the window, because the room's Tabs and Composer plates repeat names such as "Members" and "Send". Both landing specs pass, 41 of 41.

## One-time, Nov 3

**Why.** Yankun found the hero cramped under the header "at the top of the page". That was a scroll carried about 75px past the dock: docked, the headline sits at 145px at every width checked; 75px further it sits at 70px. The page had no stable top. Scrolling a little too far cropped the hero, and scrolling back a little re-entered the step back. Yankun chose one-time over adding friction.

**What it does.**

- **The phases.** `LandingSequence` has three: `sequence`, `done` and `fallback`.
- **The collapse.** When the reader reaches the dock, by scrolling, a key or focus, `collapse()` runs in one frame. It cancels every scroll-timeline animation, uncovers everything, sets `done` with `flushSync` (the spacer unmounts; the hero keeps its docked layout with the window built, and no ground, foot or Parts/Built switch), and scrolls back by the spacer's height.
- **The session.** `sessionStorage` (`zao-landing-sequence`) remembers it for the tab. A reload or a return through the logo or Back opens on `done`; a new tab plays the sequence again. Before the dock, every scene still reverses.

**Checked.**

- **Real wheel input in headless Chromium.** In the collapse frame the scroll goes from 2505 to 0 while the headline stays at 145px and the window at 415px. The next wheel step scrolls the docs normally, with momentum kept. Safari's momentum through the collapse is not checked.
- **Tests.**
  - `landing-sequence.spec.ts` checks the collapse: no spacer, scroll 0, the same headline position, scrolling up stopping at the docs' top, and reload staying `done` while a new context plays again.
  - Reversal is now checked before the dock.
  - axe runs at Parts and after the dock.
  - In `landing.spec.ts`, docking waits for `done`, and the bracket set and workspace tests are back at 1440 × 900.
  - The character field test reads the copies at Parts in a fresh sequence for each mode.
  - Both specs pass, 42 of 42.

## CI on PR #2, Nov 4

The first CI run at `87a4a0b` failed 2 of 705 on Linux; both pass locally and were mine:

- **The room moved the page** (`landing.spec.ts`, the fallback hero test): plates that grew to fit their parts pushed Two readers down 152px as Plan's steps arrived. Fixed by the room's fixed 128-fen plate height. It was 32rem at first, but this site's root font size makes that 448px, which was too short.
- **A click below the fold** (`landing-sequence.spec.ts`): during the Built hold, the window's bottom waits below the fold (LS4). After approving, "Reopen 2 requests" was out of view on CI's text wrapping, and Playwright's scroll to reach it moved the sequence. The test now only approves; `landing.spec.ts` covers reopening.

## Deployed, Nov 4

PR #2 was rebase-merged into `main` (`9884227`), and Cloudflare Pages deployed it to zaoui.dev. Checked live in a fresh session at 1440 × 900:

- the sequence opens on Parts, builds, steps back and collapses at the dock (the scroll returns to 0 with the headline unmoved)
- "Browse components" lands on the room's 13 plates
- no page errors

**Found live: a restored session flashed the drawing's copies.** After a reload in a tab that had already docked, the hero showed the flattened copies for about half a second, including the overlay layer's open View menu and the focus brackets. The server renders the fallback's Parts, and the stage's ordinary pose switch waits for a transition fallback timer before showing the live window. The fix remounts the stage when the session restores "played", so it starts at Built. The test reads the stage at the first visible frame after a reload. Fixed on `landing/restored-stage`, not yet deployed.

## 60 FPS and the hint, Nov 12

**Why.** Yankun found scrolling the Parts drawing and pointing at it laggy, and the hint to scroll too faint, with a picked layer's note replacing it.

**How it was measured.** Production builds of before and after, in headless Chromium on the M3 Pro GPU (Metal) at 1440 × 900 and 2×. A real wheel scroll of 40px every 16ms runs through the assembly and back, and through to the dock. A pointer sweeps the drawing for 6 seconds. Chromium's trace counts frames that missed the screen (`PipelineReporter`), and invalidation tracking names what restyled. The scripts are in the session scratchpad, not the repo.

**What was slow, and the fix.**

- **`inert` on every scroll frame.** `cover()` rewrote `inert` on the header, the nav and the copy each frame. Even with the same value, Chromium restyled all three subtrees: about 5,500 elements and 15–40ms a frame. It now writes only when the cover changes.
- **Re-attaching six copies.** Built hid the layers with `display: none`, so scrolling back into Parts laid out six copies of the window again, up to 217ms in one frame. Driven by scroll, the copies now stay laid out and Built makes them transparent.
- **Cloning on the way back.** The copies were marked stale by changes that change nothing: React re-applying an input's `name` and `type`, Base UI re-measuring the tab indicator under the stage's scale, and the stage's own `inert` on the window's wrapper. Those are ignored now. A real change, such as approving, redraws the copies one layer per idle moment (below). Scrolling back no longer clones anything.
- **Whole-hero renders.** Each pick, and each scene change, re-rendered the hero with the working window and the bracket set. The picked layer now lives in a small store that only the captions read, and the window and the bracket set are memoized (`useDepthScale` returns one style object per scale).
- **Main-thread motion.** The pick's lift transitioned a registered custom property, which runs on the main thread. A layer's depth is now its `translate` and the lift is its own `transform`, so the transition runs on the compositor. A layer keeps no 3D context of its own, so ghosting it never changes how it is drawn. Ghosting is marked on each layer (`data-ghost`) rather than read from the stage, which searched every copy. The tags step in opacity instead of `visibility`, so they run on the compositor too.
- **Clipping.** The transparent copies' extras reached 22px past the screen at Built, so the stage clips while driven by scroll.
- **Stale copies at first.** The tab marks move about 13px once the fonts settle, after the copies are first drawn. The window is now watched from its first render, and stale copies are redrawn one layer per idle moment in either pose. The first screen catches up, and the step back has nothing left to do.
- **The room, off screen.** The room's plates played their arrivals at load, out of view: Plan's steps over 5.2s, the charts and the ring's card at about 1.2–1.4s. Each change restyled the whole page (see Still open) while the reader was on the first screen. A plate whose motion is an arrival (`replayOnView`) now waits to be seen before its timeline runs (`PlateArmed` in `components/gallery/plates.tsx`). It still plays from the start on first view, as before. `/gallery` and the recorder behave as before.

**Results**, before → after, three runs each:

| Phase               | Dropped frames | Worst frame     | Partial frames |
| ------------------- | -------------- | --------------- | -------------- |
| Assembly and back   | 8–10 → 3–5     | 67 → 33–50ms    | 14–17 → 17–19  |
| Through to the dock | 3–8 → 1–2      | 33–67 → 33ms    | 10–12 → 14–15  |
| Pointer sweep       | 2 → 0–6        | 33–50 → 17–33ms | 47 → 1–2       |

A partial frame is one the compositor drew without the main thread's update. Everything that moves with the scroll now runs on the compositor, so a partial frame no longer holds the drawing back. The remaining partial frames come from main-thread animations elsewhere in the window. The first measurement of the old build also showed GPU raster stalls of up to 169ms, which did not recur in later runs, so they were probably one-time warm-up costs.

**The hint (my visual choices; Yankun may revise them).** It stays still and stays put. "Scroll to build" is in `type-body` medium and `fg-default` on a flat `bg-surface` plate with a `border-strong` hairline frame, 34px tall, with `ArrowDown`. Nothing on it takes the pointer, and it has no construction planes, so it does not read as a Button. A picked layer's note appears on its own line above it, with room for two lines, so the hint never moves. Forced colors draw the frame in `CanvasText`.

**Still open.**

- **One `:has()` cost in the published CSS.** Inserting any element anywhere on the landing restyles the whole page, about 12ms for an empty `div`. The main cause is `.zao-message:has([data-zao-slot='actions'][data-zao-placement='header']) > :not(…):not(…)` in `packages/react/src/styles/conversation.css`. Dropping its `:has()` guard keeps the same layout, because a message is a grid only when it has header actions. That halves the cost, and several other `:has()` rules make up the rest. Closed Nov 13: see "The `:has()` insertion cost" below.
- **Real hardware at 120Hz.** Headless Chromium runs at 60Hz. A trace in Chrome on a ProMotion display is still worth taking.

## The `:has()` insertion cost, Nov 13

This follows up "Still open" under "60 FPS and the hint, Nov 12", above.

- **Why it was the whole page.** Chromium keeps one invalidation set for every rule whose `:has()` sits on an ancestor of the styled element. It applies that set below every element a `:has()` tests. On `/` that includes `body`, through the docs' own `body:has(…)` rules. Two published rules made the set huge. Message's `grid-column` rule styled any child, so the set covered every element. The Tabs press rules styled `[data-zao-slot='selection-line']`, so the set covered every slotted part, about 3,000 on `/`.
- **The fix, in `@zao/react`.** Message drops that rule's `:has()` guard. A message is a flex column, where `grid-column` does nothing, until it has header actions and becomes a grid. The selection line gets a `tabs-selection-line` class, and the press rules use it. Every rule matches the same elements as before. Changeset: `narrow-has-invalidation` (patch).
- **Results.** These numbers are from a production build in headless Chromium on the M3 Pro GPU at 1440 × 900 and 2×. Appending an empty `div` to `body` used to restyle 5,509 elements and take 13ms. It now restyles 98 and takes 0.6ms. With no published `:has()` rules at all, it restyles 67 and takes 0.4ms. Inserting into a message, a card or a tabs viewport costs 0.5–1.1ms, down from about 12ms.
- **Still open: a `:last-child` cost.** Appending to `main` still restyles about 3,000 elements (7ms), with or without `:has()`. The three `li:not(:last-child)` rules in `conversation.css` style `[data-zao-slot='actions']`. The docs' `.landing-showcase-copy > :last-child` makes every parent sensitive to its last child. A class on Message.Actions for those rules would bring it to 0.5ms. That is a separate published change.
- **Closed Nov 13 (component review, CR14).** `Message.Actions` carries a `zao-message-actions` class and the three rules name it. Appending to `main` on `/` now restyles 109 parts in 0.6ms, down from 3,006 and 7.7ms. `performance.spec.ts` guards both insertions by restyled count. Changeset: `message-actions-class` (patch).

## The first frame, the build and the step back, Dec 14

Yankun chose the title block, the rebalanced scroll and the roofline mark on Dec 14, after a review against recent.design. This reopens LS1 (the first screen), LS2 and LS3 (how the scroll is shared) and replaces the Nov 12 hint plate. The legible drawing and the step back refine what was already approved. Everything is docs-local: no tokens, dependencies, published props or changesets.

**The performance pass's three fixes (same day, before this work).**

- **The first scene shows before the fonts.** The sequence marks itself `data-shown` as soon as its first scene is in place, and measures again when the fonts settle. The first screen no longer waits on a font download.
- **Screen offsets are written where they are read.** `--landing-screen-*` used to be set on the hero, where the drawing's six copies inherited them and restyled mid-measure. They are now set only on the screen boxes: the ground, the title block and the foot.
- **The character field's tile arrives through one stylesheet rule.** Set as a property on the landing root, it restyled every element on the page.

**What changed.**

- **A legible Parts drawing.** Each plate's outline is `border-strong`, solid on its two leading edges and dashed on the far two, and its weight is corrected for the drawing's scale so a hairline stays a hairline. The layer tags left the tilted plane. They stand upright in a gutter left of the drawing, in `fg-default`, each ending at its layer's leading corner, so no tag overprints a label. The fit gives the gutter room (168px for whole tags). Where that would cost the drawing more than a fifth of its size, as on a phone, a tag is its number alone. The focus layer draws a dashed ghost of its target's box. The fallback hero gets all of this.
- **The title block (LS1).** A drafting title block in the first screen's upper left: a hairline frame with the sheet's + on each corner, "ZAO 造" at the headline's size, the headline as a line of text, a rule, and two mono readings on dotted leaders. "Layers seated" counts 0/6 to 6/6. "Scale" reads the drawing against the built window, from 0.59 at 1440 × 900 to 1.00. No card and no planes. The page keeps one `h1`, the hero's own. The readings are hidden from assistive technology, which gets one sentence instead.
- **Readings in steps.** Each reading is a column of its values behind a one-line window, moved by `steps(1)` keyframes on the scroll timeline. A value changes only when a layer lands or the turn passes a purlin, and script writes nothing while the reader scrolls.
- **The scroll, rebalanced (LS2, LS3).** The six layers seat over the first half of the assembly instead of the first 70%, and the turn takes the second half. A tag's mark steps from hollow to ink as its layer seats. A seated layer's tag retires as the next layer comes down on it, at the last facet of the fold that still keeps the two tags apart, so the stack always carries one name.
- **The roofline mark.** The 举折 profile from Foundations → Motion, 72 × 48px, replaces the framed plate. Its six points are the six layers, eave to ridge. A dot climbs it as the layers seat and each purlin inks with its layer. "Scroll to build" stays beside it in the default ink, and a picked layer's note keeps its own lines above. The foot moved to the sheet's lower left, clear of the drawing; the plate used to sit over the canvas plate's near corner. Nothing loops, and nothing moves until the reader scrolls.
- **The step back.** The window's edge used to draw back across the header, the nav and the copy, slicing their text mid-glyph. Each now waits at opacity 0 until the window's painted box has cleared it, then arrives over 8% of the step back, on the same timeline.
- **The title block leaves during the hold.** It holds its finished readings for 40% of Built's hold and is gone by half. From there the window is clear to use, and the block never stands over the docs header, which names ZAO in the same corner. (The brief said it fades with the step back; this is earlier, for those two reasons. Yankun may prefer the later fade.)

**Two faults found on the way, both fixed.**

- **A font race.** If the fonts began loading between the sequence's check and its first measure, nothing measured again and `data-ready` never arrived. The setup now waits on `document.fonts.ready` itself.
- **Built slid up a narrow desktop.** Every keyframe offset was a share of the whole document's scroll. At 1024 × 768 the stage grows by its tall window when it is built, the document grows with it, and the held frame and the window slid 38px up the screen during the hold. Every animation now runs over the sequence's own stretch of the scroll, in pixels (`rangeStart: '0px'`, `rangeEnd` the spacer's height). On the same screen the drawing moves aside of the title block into the screen's room beside the stage, so no tag stands under it.

**Checked.** Captures at 1440 × 900 at 2× in light and dark, 1280 × 720, 1100 × 640, 1024 × 768 and 390 × 844, across the scroll, with a pick, in forced colors and with reduced motion. `landing-sequence.spec.ts` gains tests for the title block's readings, the mark, the tags (none meets another, the title block, the mark or the drawing's leading edge), the step back (nothing the window overlaps is visible) and the narrow desktop.

**Frames.** Production builds, headless Chromium on the M3 Pro GPU (Metal), 1440 × 900 at 2×, a real wheel scroll of 40px every 16ms through the assembly, back, and on to the dock; six runs of each build, alternating.

| Build                | Frames over 25ms | Frames over 40ms | Worst frame           |
| -------------------- | ---------------- | ---------------- | --------------------- |
| Before (Dec 14 base) | 1–6              | 0 (one run: 2)   | 33ms (one run: 100ms) |
| After                | 1–4              | 0                | 33ms                  |

The new parts cost nothing measurable: the tags, the dot, the purlins, the readings and the arrivals are transforms and opacity on the one timeline.

**Open for Yankun.**

- **Counting the canvas.** The reading starts at 0/6 and the canvas counts as seated with the first step of the scroll. The alternative is to open on 1/6.
- **When the title block leaves.** During the hold, as built, or with the step back, as the brief said.
- **The assistant's text behind the Seats card.** In Parts, the cards plate stands above the surface plate, so it hides part of the transcript. That is what an exploded view does, not a clipping fault, so it stays.
- **A smaller drawing.** The tag gutter makes the Parts drawing about 7% smaller at 1440 × 900.
