---
'@zao/react': patch
---

`construction-planes`: the two planes meet in a square join, so their anti-aliased edges no longer cross at the corner. Button and IconButton also draw their planes from a box under the face (`--zao-plane-inset`) and run them a hairline under it (`--zao-plane-under`), which removes the light seam between face and planes at 1.25× and 1.5×. Paint only: no box, target or neighbor changes.
