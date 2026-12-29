---
id: WID-14
title: WID-14 — Use Widger in Baton
status: available
depends_on: [WID-13]
order: 140
tags: [adoption]
---

**Depends on:** WID-13.

### Why

Baton's knowledge base is one of the five that 1.0 is measured on.

### What to build

In the `baton` repository, by pull request: settings with `idKey` set to `x-baton-id`, and `check` in CI. **The CI change needs the owner's approval.**

### Exit criteria

- [ ] CI in `baton` runs `widger check --against` its main branch with no errors, on settings only
- [ ] the move test from WID-8 passes on every page

## Status

_filed 2026-12-29._
