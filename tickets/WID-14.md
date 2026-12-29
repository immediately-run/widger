---
id: WID-14
title: WID-14 — Use Widger in Baton
status: done
depends_on: [WID-13]
order: 140
tags: [adoption]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** WID-13.

### Why

Baton's knowledge base is one of the five that 1.0 is measured on.

### What to build

In the `baton` repository, by pull request: settings with `idKey` set to `x-baton-id`, and `check` in CI. **The CI change needs the owner's approval.**

### Exit criteria

- [x] CI in `baton` runs `widger check --against` its main branch with no errors, on settings only
- [x] the move test from WID-8 passes on every page

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: [baton #1123](https://github.com/immediately-run/baton/pull/1123) has the settings and the CI step, which the owner
approved. CI fails there when a page loses its ID. Left: the owner's merge._

_2026-12-29: merged, with CI passing. The move test passes on all 21 pages (`node test/live/moves.ts <baton>`)._

_2026-12-29: done._
