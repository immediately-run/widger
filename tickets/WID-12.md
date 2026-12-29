---
id: WID-12
title: WID-12 — Run check in an immediately.run app, as an early trial
status: available
depends_on: [WID-3]
order: 120
tags: [browser]
---

**Depends on:** WID-3.

### Why

Working in browser apps is a main reason for choosing TypeScript. So far only OKForest was tried, in a sandboxed frame and not on immediately.run. A problem here is cheaper to find now than at 1.0.

### What to build

A small app that loads this library from a pinned commit and shows the findings for a knowledge base. Record what had to change under Status.

### Exit criteria

- [ ] a browser test on immediately.run: the app lists the same findings as `widger check --json` for the same files

## Status

_filed 2026-12-29._
