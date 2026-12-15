---
'@zao/react': patch
---

Combobox: the empty slot adds no padding while the list has matches. The padding moved to the "No matches found." message, so a list with matches starts and ends one fen from its frame, as Select's does.
