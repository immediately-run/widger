---
id: WID-16
title: WID-16 — Use Widger in Vitrina
status: available
depends_on: [WID-13]
order: 160
tags: [adoption]
---

**Depends on:** WID-13.

### Why

Vitrina has nested IDs, extra path fields and one knowledge base inside another, so it tests the settings hardest.

### What to build

In the `vitrina` repository, by pull request: settings with `idKey` set to `x-vitrina.id` and the editions as `pathFields`, and `check` in CI. Its upload code stays as it is. **The CI change needs the owner's approval.**

### Exit criteria

- [ ] CI in `vitrina` runs `widger check` with no errors, on settings only
- [ ] the move test from WID-8 passes on every page

## Status

_filed 2026-12-29._
