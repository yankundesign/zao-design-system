---
'@zao/tokens': patch
---

Every semantic color now says when to use it. The 21 roles without a description have one, including `color.bg.canvas`, `color.bg.surface` and the status fills. `color.border.default` and `color.border.strong` no longer claim to be input and hover borders: both are too faint to identify an input, so their descriptions point to `color.border.field`. Status text on its matching `subtle` background is now a tested promise of at least 4.5:1. No values change.
