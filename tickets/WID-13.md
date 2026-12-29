---
id: WID-13
title: WID-13 — Publish a 1.0 release candidate to npm
status: available
depends_on: [WID-8, WID-9, WID-10]
order: 130
tags: [release]
---

**Depends on:** WID-8, WID-9, WID-10.

### Why

Other repositories need a pinned version to use in CI.

### What to build

The package `@immediately-run/widger`, published from a GitHub Release in the way Dibber is. **This waits on the owner:** the npm trusted publisher, the workflow file and the release itself are the owner's to set up or approve.

### Exit criteria

- [ ] `npx -y @immediately-run/widger@next --help` prints the usage in an empty folder

## Status

_filed 2026-12-29._
