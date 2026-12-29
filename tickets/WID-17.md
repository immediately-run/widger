---
id: WID-17
title: WID-17 — Use Widger in the private repository with two knowledge bases
status: done
depends_on: [WID-13]
order: 170
tags: [adoption]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** WID-13.

### Why

It is the case that needs several knowledge bases in one repository.

### What to build

In that repository, by pull request: settings for both knowledge bases, and `check` in CI. This repository is public, so nothing from the private one is quoted here. **The CI change needs the owner's approval.**

### Exit criteria

- [x] its CI runs `widger check` with no errors on both knowledge bases, on settings only
- [x] the move test from WID-8 passes on every page

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: a pull request there has the settings and the CI step, which the owner approved. Left: the owner's merge._

_2026-12-29: the move test passes on all 48 pages._

_2026-12-29: merged. The repository had meanwhile got settings and the check from another change, so the pull request only added
the comparison with the main branch. The move test passes on all 69 pages that it has now._

_2026-12-29: done._
