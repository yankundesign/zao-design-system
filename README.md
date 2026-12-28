<!-- Pictures come from the running docs: node apps/docs/scripts/readme-images.ts -->

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/mark-dark.svg" />
  <img src=".github/assets/mark-light.svg" width="168" alt="A Song dynasty bracket set, drawn in outline: a bearing block, two arms and a beam" />
</picture>

<h1>ZAO 造</h1>

<p><b>ZAO is the foundation for how we build.</b></p>

<p>An experimental design system at the boundary of 2D clarity and 3D presence,<br />built for people and agents.</p>

<p>
  <a href="https://zaoui.dev">Live docs</a>
  ·
  <a href="docs/components/README.md">Components</a>
  ·
  <a href="BRIEF.md">Design brief</a>
  ·
  <a href="AGENTS.md">Rules for agents</a>
</p>

</div>

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset=".github/assets/build-still.webp" />
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/build-dark.webp" />
  <img src=".github/assets/build-light.webp" width="100%" alt="A workspace app taken apart into six floating layers, which seat one at a time and turn flat into the finished screen" />
</picture>

<p align="center"><i>One workspace in six layers, from the canvas up to keyboard focus. Scroll <a href="https://zaoui.dev">zaoui.dev</a> to build it yourself.</i></p>

## A building manual from 1103

In 1103 the Song court published _Yingzao Fashi_ (营造法式), a building manual compiled by Li Jie. It named every part and wrote every dimension in one unit, so any crew could follow it at any scale. It also kept the timber frame separate from the paint. The same hall could be finished plain or lavish.

That is most of what a design system does, nine centuries early. ZAO borrows the rules as well as the idea. 造 (zào) means to build.

| In the manual                                             | In ZAO                                                                                 |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **材分** Every dimension is counted in _fen_              | Spacing and control sizes are counted in a 4px fen                                     |
| **材分八等** Timber comes in eight grades                 | Motion comes in eight durations, 135ms to 270ms. Heavier parts take longer to arrive   |
| **举折** A rule for folding a roof from ridge to eave     | The same fold, drawn as an easing curve                                                |
| **释名** One standard name for each part                  | [One name for each part](docs/parts.md), the same in the code and the docs             |
| **彩画** One frame, painted anywhere from plain to lavish | Structure is shared and finish is chosen. The first finish is **Su 素**, the plain one |

## Depth is drawn, motion is derived

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/depth-dark.png" />
        <img src=".github/assets/depth-light.png" alt="A Button pulled apart along its depth axis, showing its face, two side planes and fixed base" />
      </picture><br />
      <sub><i>A Button with its 3px depth stretched 18 times</i></sub>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/motion-dark.png" />
        <img src=".github/assets/motion-light.png" alt="A roof profile from eave to ridge in five straight segments, with each fold marked as a fraction of the rise" />
      </picture><br />
      <sub><i>The roof fold behind the enter and exit curves</i></sub>
    </td>
  </tr>
</table>

A raised part has a face, two side planes and a fixed base. Hover lifts the face 2px. Press seats it on the base. Depth is never blurred, and only paint moves. The hit target, the focus mark and the layout around the part stay where they are.

The curves come from the manual's roof rule. Raise the ridge, then drop each joint below the line to the one above it, each drop half the last. Read from eave to ridge, that roofline is the exit curve. Turn it upside down and it is the enter curve.

The direction is called [Quiet construction](BRIEF.md#current-design-direction-quiet-construction). Care for every detail, and keep the number of details small. Whether solid-looking parts make an interface easier to use, or only nicer to press, is the open question behind the experiment.

## Parts you can press

These are recordings of the real components, driven by pointer and keyboard.

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset=".github/assets/button-still.png" />
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/button-dark.gif" />
        <img src=".github/assets/button-light.gif" alt="Two Buttons lifting on hover, seating on press, and showing corner brackets on keyboard focus" />
      </picture><br />
      <sub><i>Button lifts on hover and seats on press</i></sub>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset=".github/assets/switch-still.png" />
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/switch-dark.gif" />
        <img src=".github/assets/switch-light.gif" alt="Switches in a notifications card, their square faces sliding between off and on" />
      </picture><br />
      <sub><i>Switch reverses from wherever its face is</i></sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset=".github/assets/tabs-still.png" />
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/tabs-dark.gif" />
        <img src=".github/assets/tabs-light.gif" alt="Primary tabs on a ruled rail above secondary tabs in a recessed track" />
      </picture><br />
      <sub><i>Tabs run on a ruler or in a recessed track</i></sub>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset=".github/assets/menu-still.png" />
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/menu-dark.gif" />
        <img src=".github/assets/menu-light.gif" alt="A menu opening downward from its trigger like a drawer, then closing after a choice" />
      </picture><br />
      <sub><i>Menu opens from the joint with its trigger</i></sub>
    </td>
  </tr>
</table>

Some parts are for work an agent does on your behalf. It says what it plans to do, and it asks before it does it.

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset=".github/assets/plan-still.png" />
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/plan-dark.gif" />
        <img src=".github/assets/plan-light.gif" alt="A four-step plan drawing itself in, its rail filling as each step finishes" />
      </picture><br />
      <sub><i>Plan fills its rail as each step finishes</i></sub>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset=".github/assets/approval-gate-still.png" />
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/approval-gate-dark.gif" />
        <img src=".github/assets/approval-gate-light.gif" alt="A request to remove 38 seats. The Approve removal button closes into a square seal when pressed" />
      </picture><br />
      <sub><i>ApprovalGate stamps your approval with a seal</i></sub>
    </td>
  </tr>
</table>

`@zao/react` has 18 components, each with [a written contract](docs/components/README.md): [Button](docs/components/button.md), [IconButton](docs/components/icon-button.md), [Card](docs/components/card.md), [Table](docs/components/table.md), [TextField](docs/components/text-field.md), [Select](docs/components/select.md), [Combobox](docs/components/combobox.md), [Menu](docs/components/menu.md), [Dialog](docs/components/dialog.md), [Switch](docs/components/switch.md), [Tabs](docs/components/tabs.md), [Progress](docs/components/progress.md), [Composer](docs/components/composer.md), [ComposerContextChip](docs/components/composer-context-chip.md), [Conversation](docs/components/conversation.md), [Message](docs/components/message.md), [Plan](docs/components/plan.md) and [ApprovalGate](docs/components/approval-gate.md).

## Charts you can count

Every chart draws one mark for each datum. Solid lines are structure, and dashed lines are references. The ring has 100 marks, so 68% is 68 of them.

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/bar-prism-dark.png" />
        <img src=".github/assets/bar-prism-light.png" alt="Calls by region as six outlined bars, the largest filled with ink, against a dashed average line" />
      </picture><br />
      <sub><i>Bar, with the leader in ink and a dashed average</i></sub>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/ring-dark.png" />
        <img src=".github/assets/ring-light.png" alt="A ring of 100 marks, 68 of them long and dark, beside the reading 68% storage used" />
      </picture><br />
      <sub><i>Ring, one mark for each part of the whole</i></sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/line-dark.png" />
        <img src=".github/assets/line-light.png" alt="Latency over 24 hours as a solid trace above one faint stroke per sample, beside yesterday as a dashed line" />
      </picture><br />
      <sub><i>Line, a trace over one stroke per sample</i></sub>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/heatmap-dark.png" />
        <img src=".github/assets/heatmap-light.png" alt="Events per hour as a week of squares in five shades, with dots for hours that have no data yet" />
      </picture><br />
      <sub><i>Heatmap, one square per hour of the week</i></sub>
    </td>
  </tr>
</table>

The charts live in the docs for now and are not in the package. The data is illustrative, and [the guideline](docs/data-visualization.md) has the rules.

## Fewer choices, on purpose

Agents produce slop when a design system gives them too many choices and too little reasoning. People do too, on a deadline. So ZAO removes Tailwind's default palette, type sizes, radii and shadows, and puts back a short list of names.

```tsx
// These classes produce no CSS.
<div className="rounded-lg bg-blue-500 text-sm shadow-md" />

// These do. Each one names a job.
<div className="rounded-surface border border-subtle bg-surface p-4 type-body text-default" />
```

A text or border color that promises a contrast says so in its token, and tests check the promise in light and dark. Another test fails if a finish ever changes a size.

Arbitrary values such as `p-[13px]` still compile. [AGENTS.md](AGENTS.md) forbids them, but the validator that would catch them is not built yet.

## How it fits together

```text
┌────────────────────────┐   ┌────────────────────────┐   ┌────────────────────────┐
│  Structure             │   │  Finish                │   │  Mode                  │
│  fen, spacing, type,   │ + │  palette, radius,      │ + │  which palette step    │
│  control heights       │   │  depth, motion         │   │  each color role uses  │
│                        │   │                        │   │                        │
│  the same everywhere   │   │  Su, the plain one     │   │  light or dark         │
└───────────┬────────────┘   └───────────┬────────────┘   └───────────┬────────────┘
            └────────────────────────────┼────────────────────────────┘
                                         ▼
            @zao/tokens    W3C design tokens, built to CSS and JSON
                                         ▼
            @zao/react     Tailwind v4 theme, fonts, components on Base UI
                                         ▼
                             your app, and zaoui.dev
```

## Quick start

The packages are not on npm yet, so start from the repo. You need Node 24 and pnpm 10.

```sh
git clone https://github.com/yankundesign/zao-design-system.git
cd zao-design-system
corepack enable   # uses the pnpm version pinned in package.json
pnpm install
pnpm dev          # builds the packages and serves the docs
```

Then open http://localhost:3000.

An app in the workspace imports the theme in its main CSS file:

```css
@import 'tailwindcss';
@import '@zao/react/fonts.css';
@import '@zao/react/theme.css';

/* The path from this file to the package, so Tailwind sees its class names. */
@source '../../../packages/react/src';
```

Then it picks a finish on `<html>`, or on any element:

```tsx
import { Button, finish } from '@zao/react';

export default function App() {
  return (
    <html {...finish('su')}>
      <body className="bg-canvas text-default">
        <Button>Approve 3 changes</Button>
      </body>
    </html>
  );
}
```

`finish('su')` follows the system's light or dark setting. `finish('su', 'dark')` pins it.

## What's in the repo

| Path                                 | What it is                                                         |
| ------------------------------------ | ------------------------------------------------------------------ |
| [`packages/tokens`](packages/tokens) | `@zao/tokens`. The source of every published value                 |
| [`packages/react`](packages/react)   | `@zao/react`. The Tailwind theme, self-hosted fonts and components |
| [`packages/engine`](packages/engine) | Private. Generates palettes and checks contrast                    |
| [`packages/agent`](packages/agent)   | Planned. Component manifests, an MCP server and a validator        |
| [`apps/docs`](apps/docs)             | The docs site, including the charts                                |
| [`apps/lab`](apps/lab)               | A private workbench for trying styles before they become tokens    |
| [`explorations`](explorations)       | Saved styles, snapshots and the study journal                      |
| [`evals`](evals)                     | Planned. The same prompts, built by agents with and without ZAO    |

<details>
<summary><b>Commands</b></summary>
<br />

| Command              | What it does                                                          |
| -------------------- | --------------------------------------------------------------------- |
| `pnpm dev`           | Build the packages, then run the docs with live token rebuilding      |
| `pnpm build`         | Build `@zao/engine`, `@zao/tokens` and `@zao/react`                   |
| `pnpm test`          | Run the token, engine, lab and component browser tests                |
| `pnpm typecheck`     | Check TypeScript across the workspace                                 |
| `pnpm format`        | Format with Prettier                                                  |
| `pnpm tokens`        | Rebuild tokens after editing `packages/tokens/src`                    |
| `pnpm palette`       | Regenerate palettes after editing `packages/tokens/palette.config.ts` |
| `pnpm docs:build`    | Export the static docs to `apps/docs/out`                             |
| `pnpm changeset`     | Describe a change to a published package                              |
| `pnpm lab`           | Run the style lab at localhost:3001                                   |
| `pnpm lab:style`     | Inspect, edit and compare saved styles                                |
| `pnpm lab:reference` | Collect references and draft styles from them                         |
| `pnpm lab:journal`   | List and write journal notes                                          |
| `pnpm lab:check`     | Validate saved styles and their inheritance                           |
| `pnpm lab:snap`      | Capture saved styles as PNGs                                          |
| `pnpm lab:promote`   | Promote a chosen style into the token sources, on Yankun's decision   |

The lab commands print their options with `help`, as in `pnpm lab:style help`.

</details>

## Status

v0.1, in progress. The tokens, the 18 components, the docs and seven charts are built, in Su light and dark.

The agent layer and the evals are not. Until the evals run, "agents build better with ZAO" is a claim, not a result. **Yu 玉**, a second finish named for jade, may come after Su is polished.

The [brief](BRIEF.md) has the reasoning and the decision log. There are also working notes on [motion](docs/motion.md), [part names](docs/parts.md), [the Su study](docs/style-studies.md) and [hosting the docs](docs/hosting.md).

## License

[MIT](LICENSE). The bundled fonts, Geist, Geist Mono and Newsreader, are under the SIL Open Font License 1.1. Components are built on [Base UI](https://base-ui.com), and the icons are [Iconoir](https://iconoir.com).
