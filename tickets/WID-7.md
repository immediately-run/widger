---
id: WID-7
title: WID-7 — Add the new, set and list commands
status: available
depends_on: [WID-4]
order: 70
tags: [commands]
---

**Depends on:** WID-4.

### Why

These are the everyday edits. Rewriting the whole frontmatter for one field makes noisy diffs.

### What to build

`widger new`, `set` and `list` (R-WID-21, R-WID-22), each also a library function. `list --id` finds a page by its ID.

### Exit criteria

- [ ] `npm test`: `set` changes only the lines of the fields it was given, with comments, quoting and order kept
- [ ] `npm test`: `set` refuses to change an ID
- [ ] `npm test`: a page made by `new` has a valid ID and `check` reports no errors on it

## Status

_filed 2026-12-29._
