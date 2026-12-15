---
'@zao/react': patch
---

TextField, Select and Combobox keep `border-field` on hover. The hover edge was `border-strong`, a lighter step than the resting 3:1 field edge, so pointing at a field made its boundary fainter.
