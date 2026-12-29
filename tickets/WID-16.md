---
id: WID-16
title: WID-16 — Use Widger in Vitrina
status: done
depends_on: [WID-13]
order: 160
tags: [adoption]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** WID-13.

### Why

Vitrina has nested IDs, extra path fields and one knowledge base inside another, so it tests the settings hardest.

### What to build

In the `vitrina` repository, by pull request: settings with `idKey` set to `x-vitrina.id` and the editions as `pathFields`, and `check` in CI. Its upload code stays as it is. **The CI change needs the owner's approval.**

### Exit criteria

- [x] CI in `vitrina` runs `widger check` with no errors, on settings only
- [x] the move test from WID-8 passes on every page

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: [vitrina #8](https://github.com/neumark/vitrina/pull/8) has the settings and a new workflow, which the owner approved.
`link-broken` is off for the demo library, whose `resource` names a file of the media library. The move test passes on all
3 pages. Left: the owner's merge._

_2026-12-29: merged. The workflow passes on `main`._

_2026-12-29: done._
