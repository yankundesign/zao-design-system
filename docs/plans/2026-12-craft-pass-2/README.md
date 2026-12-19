# Craft pass 2: the room's parts, one by one

Dec 18, 2026. Yankun asked for the parts shown on the overview page to be improved one by one, each from a reference, with more detail in UI, visual form, motion and interaction. The references are in [the research](../../research/inspiration-sources.md). The room shows 13 plates; this records what each one gained and what is still open.

Nothing here adds a token, a dependency, a duration or a curve. Everything is paint or content: no native target, focus outline or neighboring layout moves.

## Built

| Part     | What changed                                                                                                                                                                                                                                            | Where     |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Button   | The plate's two buttons work when pressed: each stays seated with the loading ticks for about a second, then reads its result ("Saved draft", "Approved 3 changes"). No component change.                                                               | docs      |
| Switch   | **Position marks.** A stroke at the leading end of the channel and an open square at the trailing end. The face always covers one, so the stroke shows when on and the square when off. Mirrored in RTL; disabled and forced colors follow the housing. | published |
| Tabs     | **`count` on `Tabs.Tab`.** How many items the view holds, after the label in mono tabular figures. It stays muted while the label steps to ink.                                                                                                         | published |
| Menu     | **Keycaps.** Each key of an item's `shortcut` is its own cap. The legend takes the default ink on the navigated row and the disabled ink on a disabled one. The plate's items now carry shortcuts.                                                      | published |
| `keycap` | The cap is a utility of its own, for a key named in a hint.                                                                                                                                                                                             | published |
| Composer | The plate names the send key with a keycap in the `actions` slot. No component change.                                                                                                                                                                  | docs      |
| Plan     | **`reading` on `Plan.Step`.** A measured reading under the status, on the detail's line, such as how long the step took.                                                                                                                                | published |
| Line     | The inspected reading is registered on the value scale: a tick at its height and its number in ink. A printed step within a caption's height gives way while it is read.                                                                                | docs      |
| Heatmap  | The inspected cell's weekday and hour step to ink. An hour between the printed ones is written in at its column.                                                                                                                                        | docs      |

## On each component's page

The Tabs page uses `count` on its secondary Members tab, replacing a hand-drawn count; the gallery plate shows it on the primary rail. The Plan page shows a reading on its finished steps. Menu's shortcut specimen and Switch's specimens draw the new paint with no specimen change. Each page's usage, example and props name the addition, and the reference specs record it.

## Not changed

- **ApprovalGate.** The Dec 14 strike and CR18's hold already cover the reference.
- **Ring, Bar, Bar prism, Histogram.** Their inspection already writes the reading; the one reference that applies (rolling digits) needs a decision first.

## Open for Yankun

1. **Switch marks.** They add a third cue to the Oct 7 approval's "position and semantic fill identify off and on". Keep, quiet, or remove.
2. **Rolling digits in chart readouts and the Plan header.** Reopens P5 ("instant").
3. **Menu selection blink.** macOS menus blink the chosen row once before closing. It would hold the menu open about a grade longer.
4. **Scale readings on Bar and Histogram**, to match Line.
