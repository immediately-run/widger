---
id: WID-4
title: WID-4 — Check page IDs, and add missing ones
status: done
depends_on: [WID-3]
order: 40
tags: [check]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** WID-3.

### Why

An ID is only worth using if it can't be duplicated or lost without anyone noticing.

### What to build

The rules `id-missing`, `id-invalid`, `id-duplicate` and `id-removed`, `check --against`, and the part of `check --fix` that adds IDs (R-WID-5 to R-WID-8, R-WID-18, R-WID-19). `idKey` may reach into nested keys.

### Exit criteria

- [x] `npm test`: each new rule has an example that passes and one that it reports
- [x] `npm test`: a branch that drops an ID, and one that copies an ID, each fail `check --against main`
- [x] `npm test`: `--fix` adds one line to each page without an ID and changes nothing else

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: done._
