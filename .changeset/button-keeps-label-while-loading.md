---
'@zao/react': minor
---

Button: a loading Button with no icon keeps its label. The eight ticks run as one hairline row, a fen apart, on the lower edge of the face, in `steps(8, start)` over `motion.duration.loading`. Every loading Button stays seated in its pressed fill until the host answers. Width does not change; reduced motion shows the ticks still, forced colors draw them in `ButtonText`. A leading icon, trailing icon or trailing action still gives its place to the mark. The `loading-overlay` slot now holds the row.
