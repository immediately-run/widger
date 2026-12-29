---
id: WID-2
title: WID-2 — Set up the TypeScript package, and read settings and pages
status: done
depends_on: []
order: 20
tags: [library]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** none.

### Why

Every command needs the same first step: find the knowledge bases, then read their pages.

### What to build

The package and its tests, and library functions that take files and settings and return the knowledge bases and their pages (SPEC.md R-WID-1 to R-WID-4, R-WID-12 and R-WID-25). OKForest is pinned to an exact version and used only behind Widger's own functions.

### Exit criteria

- [x] `npm test`: finds several knowledge bases in one repository, one inside another, and those listed in `bases`
- [x] `npm test`: reads `.md` and `.mdx` pages, leaves out `exclude`, and treats `index` and `log` as reserved in both extensions
- [x] `npm test`: the library bundles for the browser with no Node module in it

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: done._
