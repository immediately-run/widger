---
id: WID-20
title: WID-20 — Release Widger 1.0
status: available
depends_on: [WID-11, WID-14, WID-15, WID-16, WID-17, WID-18, WID-19]
order: 200
tags: [release]
---

**Depends on:** WID-11, WID-14, WID-15, WID-16, WID-17, WID-18, WID-19.

### Why

1.0 is finished when every point of the definition of done holds.

### What to build

Take the definition of done out of `spec/TOOL_SPEC.md`, start `SPEC_HISTORY.md`, tag `spec-v1.0` and publish. **This waits on the owner,** who makes the release.

### Exit criteria

- [ ] each of the 11 points is linked to its evidence in this ticket's Status
- [ ] `npm view @immediately-run/widger version` prints 1.0.0
- [ ] `git tag` lists `spec-v1.0`

## Status

_filed 2026-12-29._
