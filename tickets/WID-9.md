---
id: WID-9
title: WID-9 — Generate index files
status: done
depends_on: [WID-5]
order: 90
tags: [commands]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** WID-5.

### Why

Some knowledge bases want a complete index without writing it by hand. Others must keep the one they wrote.

### What to build

`widger index` for knowledge bases set to `generated`, and the rule `index-stale` (R-WID-16).

### Exit criteria

- [x] `npm test`: each new rule has an example that passes and one that it reports
- [x] `npm test`: the frontmatter of the root `index.md` is kept
- [x] `npm test`: `index` never writes in a knowledge base set to `manual`

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: done._
