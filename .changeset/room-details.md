---
'@zao/react': minor
---

Four details from the Dec 18 craft pass.

- **Switch** prints two position marks on its channel: a stroke at the leading end and an open square at the trailing end. The face covers one of them, so the stroke shows when the switch is on and the square when it is off. Paint only; mirrored in RTL.
- **Tabs.Tab** takes `count`: how many items the tab's view holds, shown after the label in tabular figures and read as part of the tab's name.
- **Menu** draws each key of an item's `shortcut` as its own keycap. "⌘⇧C" is three caps, "Ctrl+K" two, "Esc" one. The new `keycap` utility styles a `kbd` the same way elsewhere.
- **Plan.Step** takes `reading`: a measured reading for the step, such as how long it took, shown under its status.
