---
id: WID-18
title: WID-18 — Check and move pages in an immediately.run app
status: available
depends_on: [WID-12, WID-13]
order: 180
tags: [browser]
---

**Depends on:** WID-12, WID-13.

### Why

Point 8 of the definition of done: apps get the same tools as the command line.

### What to build

The trial app from WID-12, using the published package, also moves a page and writes the result.

### Exit criteria

- [ ] a browser test on immediately.run: after the app moves a page, `widger check` on the written files gives no new findings

## Status

_filed 2026-12-29._
